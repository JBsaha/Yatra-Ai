"use client";

import { resetTripCache } from "@/lib/storage";
import type { AuthUser, UserPreferences } from "./shared";

export { maskPhone, normalizePhone, phoneError, pinError } from "./shared";
export type { AuthUser, UserPreferences } from "./shared";

/**
 * Browser side of sign-in. The server (Firestore) holds accounts and sessions;
 * this module keeps the current user in a tiny store for useSyncExternalStore.
 */
export type AuthState = { status: "loading" | "ready" | "error"; user: AuthUser | null };

const LOADING: AuthState = { status: "loading", user: null };
let state: AuthState = LOADING;
let started = false;
const listeners = new Set<() => void>();

function set(next: AuthState) {
  // A different (or no) user: never show the previous account's cached trips.
  if (next.user?.phone !== state.user?.phone) resetTripCache();
  state = next;
  listeners.forEach((l) => l());
}

async function post<T>(body: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

export async function refreshAuth(): Promise<void> {
  try {
    const res = await fetch("/api/auth", { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { user: AuthUser | null };
    set({ status: "ready", user: data.user });
  } catch {
    set({ status: "error", user: null });
  }
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  if (!started) {
    started = true;
    void refreshAuth();
  }
  return () => listeners.delete(listener);
}

export const getAuthSnapshot = () => state;
export const getAuthServerSnapshot = () => LOADING;

/* ---------------- actions ---------------- */

type ErrorBody = { error?: string; attemptsLeft?: number; lockedForMs?: number };

/** true = account exists, false = new number. Throws with a readable message on failure. */
export async function checkPhone(phone: string): Promise<boolean> {
  const r = await post<{ exists?: boolean } & ErrorBody>({ action: "check", phone });
  if (!r.ok) throw new Error(r.data.error ?? "Couldn't reach the account service");
  return Boolean(r.data.exists);
}

export type SignInResult = { ok: true } | { ok: false; error: string; attemptsLeft?: number; lockedForMs?: number };

async function authAction(action: "signin" | "signup", phone: string, pin: string): Promise<SignInResult> {
  try {
    const r = await post<{ user?: AuthUser } & ErrorBody>({ action, phone, pin });
    if (r.ok && r.data.user) {
      set({ status: "ready", user: r.data.user });
      return { ok: true };
    }
    return { ok: false, error: r.data.error ?? "Something went wrong", attemptsLeft: r.data.attemptsLeft, lockedForMs: r.data.lockedForMs };
  } catch {
    return { ok: false, error: "Couldn't reach the account service. Check your connection." };
  }
}

export const signIn = (phone: string, pin: string) => authAction("signin", phone, pin);
export const createAccount = (phone: string, pin: string) => authAction("signup", phone, pin);

export async function signOut(): Promise<void> {
  set({ status: "ready", user: null });
  await post({ action: "signout" }).catch(() => undefined);
}

/** Remember planner choices for next time. Best effort: failures are silent. */
export async function savePreferences(prefs: UserPreferences): Promise<void> {
  try {
    const res = await fetch("/api/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prefs),
    });
    if (res.ok && state.user) set({ ...state, user: { ...state.user, preferences: { ...prefs, updatedAt: new Date().toISOString() } } });
  } catch {
    // preferences are a convenience; never block planning on them
  }
}
