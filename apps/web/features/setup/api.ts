import { AuthError } from "../auth/api";
import type { SetupData, SetupProfile } from "./types";

async function request(path: string, method: string, body?: unknown, signal?: AbortSignal) {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      method, headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin", cache: "no-store",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(35_000)]) : AbortSignal.timeout(35_000),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new AuthError(0, "Unable to connect. Your setup is still here; please try again.");
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new AuthError(response.status, result?.message || "Unable to save your setup. Please try again.");
  }
  return response.json() as Promise<SetupProfile>;
}

export const setupApi = {
  get: (signal?: AbortSignal) => request("setup", "GET", undefined, signal),
  save: (patch: Partial<SetupData>) => request("setup", "PATCH", patch),
  complete: (data: SetupData) => request("complete-setup", "POST", data),
};
