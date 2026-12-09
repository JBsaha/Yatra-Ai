import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { createDoc, deleteDoc, getDoc, setDoc, updateDoc } from "@/lib/firebase/firestore";
import { maskPhone, pinError, type AuthUser, type UserPreferences } from "./shared";

/**
 * Phone + PIN accounts stored in Firestore.
 *  users/{uid}         phone, PIN hash (scrypt + salt), lockout counters, preferences
 *  sessions/{sha256}   uid, expiry. The browser only holds the random token in an httpOnly cookie.
 * uid = the phone number's digits (e.g. 919876543210).
 */
const SESSION_COOKIE = "yatra_session";
const SESSION_DAYS = 30;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 30_000;

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, keylen: number) => Promise<Buffer>;

type UserDoc = {
  phone: string;
  salt: string;
  pinHash: string;
  createdAt: string;
  failed: number;
  lockedUntil: number;
  preferences: UserPreferences | null;
};
type SessionDoc = { uid: string; createdAt: string; expiresAt: number };

export const uidOf = (phone: string) => phone.replace(/\D/g, "");
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

async function hashPin(phone: string, pin: string, salt: Buffer) {
  return (await scryptAsync(`${phone}:${pin}`, salt, 32)).toString("base64");
}

function toAuthUser(u: UserDoc): AuthUser {
  return { phone: maskPhone(u.phone), tag: u.phone.slice(-2), since: u.createdAt, preferences: u.preferences ?? null };
}

async function startSession(uid: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + SESSION_DAYS * 86_400_000;
  await setDoc(`sessions/${sha256(token)}`, { uid, createdAt: new Date().toISOString(), expiresAt } satisfies SessionDoc);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

/* ---------------- actions ---------------- */

export async function accountExists(phone: string): Promise<boolean> {
  return (await getDoc<UserDoc>(`users/${uidOf(phone)}`)) !== null;
}

export type AuthResult = { ok: true; user: AuthUser } | { ok: false; error: string; status: number; attemptsLeft?: number; lockedForMs?: number };

export async function createAccount(phone: string, pin: string): Promise<AuthResult> {
  const err = pinError(pin);
  if (err) return { ok: false, error: err, status: 400 };
  const salt = randomBytes(16);
  const doc: UserDoc = {
    phone,
    salt: salt.toString("base64"),
    pinHash: await hashPin(phone, pin, salt),
    createdAt: new Date().toISOString(),
    failed: 0,
    lockedUntil: 0,
    preferences: null,
  };
  const created = await createDoc(`users/${uidOf(phone)}`, doc);
  if (!created) return { ok: false, error: "This number already has an account. Sign in with your PIN.", status: 409 };
  await startSession(uidOf(phone));
  return { ok: true, user: toAuthUser(doc) };
}

export async function signIn(phone: string, pin: string): Promise<AuthResult> {
  const uid = uidOf(phone);
  const user = await getDoc<UserDoc>(`users/${uid}`);
  if (!user) return { ok: false, error: "No account for this number yet.", status: 404 };
  const now = Date.now();
  if (user.lockedUntil > now) {
    return { ok: false, error: "Too many wrong PINs. Try again shortly.", status: 429, lockedForMs: user.lockedUntil - now };
  }
  const hash = Buffer.from(await hashPin(phone, pin, Buffer.from(user.salt, "base64")), "base64");
  const stored = Buffer.from(user.pinHash, "base64");
  if (hash.length === stored.length && timingSafeEqual(hash, stored)) {
    if (user.failed || user.lockedUntil) await updateDoc(`users/${uid}`, { failed: 0, lockedUntil: 0 });
    await startSession(uid);
    return { ok: true, user: toAuthUser(user) };
  }
  const failed = user.failed + 1;
  if (failed >= MAX_ATTEMPTS) {
    await updateDoc(`users/${uid}`, { failed: 0, lockedUntil: now + LOCK_MS });
    return { ok: false, error: "Too many wrong PINs. Locked for 30 seconds.", status: 429, lockedForMs: LOCK_MS };
  }
  await updateDoc(`users/${uid}`, { failed });
  const left = MAX_ATTEMPTS - failed;
  return { ok: false, error: `Wrong PIN. ${left} ${left === 1 ? "try" : "tries"} left.`, status: 401, attemptsLeft: left };
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    sessionCache.delete(sha256(token));
    await deleteDoc(`sessions/${sha256(token)}`).catch(() => undefined);
  }
  jar.delete(SESSION_COOKIE);
}

/* ---------------- current user ---------------- */

// Short in-memory cache so every API call doesn't cost two Firestore reads.
const sessionCache = new Map<string, { uid: string; at: number; expiresAt: number }>();
const SESSION_CACHE_MS = 60_000;

/** The signed-in user's uid, or null. */
export async function currentUid(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const key = sha256(token);
  const now = Date.now();
  const hit = sessionCache.get(key);
  if (hit && now - hit.at < SESSION_CACHE_MS && hit.expiresAt > now) return hit.uid;
  const s = await getDoc<SessionDoc>(`sessions/${key}`);
  if (!s || s.expiresAt <= now) {
    sessionCache.delete(key);
    return null;
  }
  sessionCache.set(key, { uid: s.uid, at: now, expiresAt: s.expiresAt });
  return s.uid;
}

export async function currentUser(): Promise<AuthUser | null> {
  const uid = await currentUid();
  if (!uid) return null;
  const u = await getDoc<UserDoc>(`users/${uid}`);
  return u ? toAuthUser(u) : null;
}

export async function savePreferences(uid: string, prefs: UserPreferences): Promise<void> {
  await updateDoc(`users/${uid}`, { preferences: { ...prefs, updatedAt: new Date().toISOString() } });
}
