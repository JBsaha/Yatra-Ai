"use client";

import { useSyncExternalStore } from "react";
import { getAuthServerSnapshot, getAuthSnapshot, subscribeAuth, type AuthState, type AuthUser } from "./client";

/** Sign-in state from the server. Server render and first paint are "loading". */
export function useAuth(): AuthState {
  return useSyncExternalStore(subscribeAuth, getAuthSnapshot, getAuthServerSnapshot);
}

/** The signed-in user, or null (also null while loading). */
export function useAuthUser(): AuthUser | null {
  return useAuth().user;
}
