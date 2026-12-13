import type { AuthUser, EmailCodeInput, VerifyEmailInput } from "./types";

export class AuthError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfter?: number,
  ) {
    super(message);
  }
}

async function request<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  method?: "DELETE",
): Promise<T> {
  let response: Response;
  const timeout = AbortSignal.timeout(path === "account" ? 125_000 : path === "me" ? 35_000 : 20_000);
  try {
    response = await fetch(`/api/auth/${path}`, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new AuthError(
      0,
      "Unable to connect. Check your connection and try again.",
    );
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new AuthError(
      response.status,
      error?.message || "Something went wrong. Please try again.",
      typeof error?.retryAfter === "number" ? error.retryAfter : undefined,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const authApi = {
  async me(signal?: AbortSignal): Promise<AuthUser | null> {
    try {
      return (await request<{ user: AuthUser }>("me", undefined, signal)).user;
    } catch (error) {
      if (error instanceof AuthError && error.status === 401) return null;
      throw error;
    }
  },
  requestCode: (input: EmailCodeInput) =>
    request<{ message: string; testMode: boolean }>("request-code", input),
  verifyEmail: (input: VerifyEmailInput) =>
    request<{ user: AuthUser }>("verify-email", input),
  logout: () => request<{ revoked: boolean }>("logout", {}),
  deleteAccount: () => request<void>("account", { confirmation: "DELETE" }, undefined, "DELETE"),
};
