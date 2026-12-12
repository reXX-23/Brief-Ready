"use client";

import type { QueryClient } from "@tanstack/react-query";

export const authUserKey = ["auth", "user"] as const;
export const authSessionMutationKey = ["auth", "session-change"] as const;
export const sessionChangeKey = "briefready-session-change";

export async function discardAccountQueries(client: QueryClient) {
  await client.cancelQueries();
  client.removeQueries({
    predicate: ({ queryKey }) =>
      !(
        queryKey.length === 2 &&
        queryKey[0] === "auth" &&
        queryKey[1] === "user"
      ),
  });
}

export function notifySessionChange() {
  try {
    // Only an invalidation signal is shared. Credentials and user data stay out of storage.
    window.localStorage.setItem(sessionChangeKey, crypto.randomUUID());
  } catch {
    // Session checks on focus still work when browser storage is unavailable.
  }
}
