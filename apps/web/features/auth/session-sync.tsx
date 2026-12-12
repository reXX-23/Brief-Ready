"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  authUserKey,
  discardAccountQueries,
  sessionChangeKey,
} from "./session-cache";

export function SessionSync() {
  const client = useQueryClient();
  useEffect(() => {
    let active = true;
    let generation = 0;
    async function synchronize() {
      const current = ++generation;
      await discardAccountQueries(client);
      if (!active || generation !== current) return;
      // Recheck HTTP-only cookies instead of trusting another tab's claimed identity.
      await client.resetQueries({ queryKey: authUserKey, exact: true });
    }
    function onStorage(event: StorageEvent) {
      if (event.key === sessionChangeKey) void synchronize();
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted)
        void client.invalidateQueries({ queryKey: authUserKey, exact: true });
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [client]);
  return null;
}
