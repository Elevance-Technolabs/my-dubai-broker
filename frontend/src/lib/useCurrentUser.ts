"use client";

import { useSyncExternalStore } from "react";
import { useSession } from "@/lib/auth-client";
import type { AuthUser } from "@/types/auth";

const neverChanges = () => () => {};

/** False while React takes over the server's HTML, true from then on. */
const useHydrated = () =>
  useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );

/** The signed-in user with their role and company (undefined while loading or signed out). */
export function useCurrentUser() {
  const { data: session, isPending } = useSession();
  // The server never knows the user. A session that is ready early must wait,
  // or the first render differs from the server's HTML and React redraws it all.
  if (!useHydrated()) return { user: undefined, role: undefined, isPending: true };
  // The role and company come from the backend's auth configuration, which
  // the auth client's own types do not know about.
  const user = session?.user as (typeof session & { user: AuthUser })["user"] | undefined;
  return { user, role: user?.role, isPending };
}
