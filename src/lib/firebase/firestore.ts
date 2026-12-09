import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Minimal server-only Firestore client over the REST API, authenticated with the
 * Firebase Admin service account. No SDK needed, nothing reaches the browser.
 *
 * Credentials, in order:
 *  - FIREBASE_SERVICE_ACCOUNT_JSON: the whole key file as one JSON string (for hosting)
 *  - FIREBASE_SERVICE_ACCOUNT_FILE: path to the key file, relative to the project root
 */
type ServiceAccount = { project_id: string; client_email: string; private_key: string; token_uri?: string };

let account: ServiceAccount | null | undefined;

function loadAccount(): ServiceAccount | null {
  if (account !== undefined) return account;
  try {
    const inline = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const file = process.env.FIREBASE_SERVICE_ACCOUNT_FILE;
    const raw = inline ?? (file ? readFileSync(path.resolve(/*turbopackIgnore: true*/ process.cwd(), file), "utf8") : null);
    const parsed = raw ? (JSON.parse(raw) as ServiceAccount) : null;
    account = parsed?.project_id && parsed.client_email && parsed.private_key ? parsed : null;
  } catch (e) {
    console.warn("[firestore] Could not read the service account:", e instanceof Error ? e.message : e);
    account = null;
  }
  return account;
}

export function firestoreConfigured(): boolean {
  return loadAccount() !== null;
}

export class FirestoreError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "FirestoreError";
  }
}

/* ---------------- access token (cached ~55 min) ---------------- */

let token: { value: string; exp: number } | null = null;

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

async function accessToken(): Promise<string> {
  const sa = loadAccount();
  if (!sa) throw new FirestoreError("Firebase is not configured", 503);
  const now = Math.floor(Date.now() / 1000);
  if (token && token.exp - 300 > now) return token.value;

  const tokenUri = sa.token_uri ?? "https://oauth2.googleapis.com/token";
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/datastore",
      aud: tokenUri,
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const jwt = `${header}.${claims}.${b64url(signer.sign(sa.private_key))}`;

  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  });
  if (!res.ok) throw new FirestoreError(`Token request failed (${res.status})`, 503);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: data.access_token, exp: now + data.expires_in };
  return token.value;
}

/* ---------------- value encoding ---------------- */

type FsValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } };

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

function encode(v: unknown): FsValue {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (typeof v === "object") return { mapValue: { fields: encodeFields(v as Record<string, unknown>) } };
  return { stringValue: String(v) };
}

function encodeFields(obj: Record<string, unknown>): Record<string, FsValue> {
  const out: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = encode(v);
  return out;
}

function decode(v: FsValue): Json {
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("stringValue" in v) return v.stringValue;
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(decode);
  if ("mapValue" in v) return decodeFields(v.mapValue.fields ?? {});
  return null;
}

function decodeFields(fields: Record<string, FsValue>): { [k: string]: Json } {
  const out: { [k: string]: Json } = {};
  for (const [k, v] of Object.entries(fields)) out[k] = decode(v);
  return out;
}

/* ---------------- documents ---------------- */

function docUrl(docPath: string, query?: URLSearchParams) {
  const sa = loadAccount();
  if (!sa) throw new FirestoreError("Firebase is not configured", 503);
  const p = docPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const q = query && [...query].length ? `?${query}` : "";
  return `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents/${p}${q}`;
}

async function call(url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  return res;
}

async function fail(res: Response): Promise<never> {
  let msg = `Firestore HTTP ${res.status}`;
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body.error?.message) msg += `: ${body.error.message}`;
  } catch {
    // keep the status-only message
  }
  throw new FirestoreError(msg, res.status);
}

/** Read one document. null when it does not exist. */
export async function getDoc<T = Record<string, Json>>(docPath: string): Promise<T | null> {
  const res = await call(docUrl(docPath));
  if (res.status === 404) return null;
  if (!res.ok) await fail(res);
  const doc = (await res.json()) as { fields?: Record<string, FsValue> };
  return decodeFields(doc.fields ?? {}) as T;
}

/** Create or fully replace a document. */
export async function setDoc(docPath: string, data: Record<string, unknown>): Promise<void> {
  const res = await call(docUrl(docPath), { method: "PATCH", body: JSON.stringify({ fields: encodeFields(data) }) });
  if (!res.ok) await fail(res);
}

/** Update only the given top-level fields; the document must exist. */
export async function updateDoc(docPath: string, data: Record<string, unknown>): Promise<void> {
  const q = new URLSearchParams();
  for (const k of Object.keys(data)) q.append("updateMask.fieldPaths", k);
  q.set("currentDocument.exists", "true");
  const res = await call(docUrl(docPath, q), { method: "PATCH", body: JSON.stringify({ fields: encodeFields(data) }) });
  if (!res.ok) await fail(res);
}

/** Create a document only if it does not exist yet. Returns false if it already exists. */
export async function createDoc(docPath: string, data: Record<string, unknown>): Promise<boolean> {
  const q = new URLSearchParams({ "currentDocument.exists": "false" });
  const res = await call(docUrl(docPath, q), { method: "PATCH", body: JSON.stringify({ fields: encodeFields(data) }) });
  if (res.status === 400 || res.status === 409 || res.status === 412) {
    // FAILED_PRECONDITION: the document already exists
    const existing = await getDoc(docPath);
    if (existing) return false;
    await fail(res);
  }
  if (!res.ok) await fail(res);
  return true;
}

export async function deleteDoc(docPath: string): Promise<void> {
  const res = await call(docUrl(docPath), { method: "DELETE" });
  if (!res.ok && res.status !== 404) await fail(res);
}

/** All documents directly inside a collection (up to 300). */
export async function listDocs<T = Record<string, Json>>(collectionPath: string): Promise<{ id: string; data: T }[]> {
  const out: { id: string; data: T }[] = [];
  let pageToken: string | undefined;
  do {
    const q = new URLSearchParams({ pageSize: "100" });
    if (pageToken) q.set("pageToken", pageToken);
    const res = await call(docUrl(collectionPath, q));
    if (res.status === 404) return out;
    if (!res.ok) await fail(res);
    const body = (await res.json()) as { documents?: { name: string; fields?: Record<string, FsValue> }[]; nextPageToken?: string };
    for (const d of body.documents ?? []) {
      out.push({ id: decodeURIComponent(d.name.split("/").pop()!), data: decodeFields(d.fields ?? {}) as T });
    }
    pageToken = body.nextPageToken;
  } while (pageToken && out.length < 300);
  return out;
}
