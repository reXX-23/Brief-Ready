import "server-only";

import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { AuthUser, BackendSession } from "./types";

const ACCESS_COOKIE = "briefready-access";
const REFRESH_COOKIE = "briefready-refresh";
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/auth",
};

export class AuthProxyError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfter?: number,
    public planFeature?: string,
  ) {
    super(message);
  }
}

export function backendApiUrl(path: string) {
  const base = process.env.BACKEND_API_URL || "http://127.0.0.1:8000";
  const url = new URL(base);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new AuthProxyError(
      503,
      "Authentication is not configured correctly.",
    );
  }
  return `${base.replace(/\/$/, "")}/api/v1/${path}`;
}

export async function backendAuth<T>(
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(backendApiUrl(`auth/${path}`), {
      method: path === "me" ? "GET" : path === "account" ? "DELETE" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(path === "account" ? 120_000 : 15_000),
    });
  } catch (error) {
    if (error instanceof AuthProxyError) throw error;
    throw new AuthProxyError(
      503,
      "Unable to reach the authentication service. Please try again.",
    );
  }
  if (!response.ok) {
    if (path === "account") {
      throw new AuthProxyError(
        response.status >= 500 ? 503 : response.status,
        response.status === 401
          ? "Please sign in again before deleting your account."
          : "Account deletion could not finish. Please retry or contact support.",
      );
    }
    if (response.status === 503) {
      const body = await response.json().catch(() => null);
      if (body?.detail?.code === "auth_test_not_configured") {
        throw new AuthProxyError(
          503,
          "Development test sign-in needs a server-only Supabase admin key in the backend.",
        );
      }
    }
    if (response.status === 429) {
      const body = await response.json().catch(() => null);
      const emailLimit = body?.detail?.code === "email_rate_limit";
      const rawRetry = Number(response.headers.get("Retry-After") || 60);
      const retryAfter = Number.isFinite(rawRetry)
        ? Math.max(1, Math.min(rawRetry, 3600))
        : 60;
      throw new AuthProxyError(
        429,
        emailLimit
          ? "Email delivery is temporarily limited. Please try again later."
          : "Too many code requests. Please wait before trying again.",
        retryAfter,
      );
    }
    // Use fixed messages: provider response bodies may contain submitted credentials.
    const messages: Record<number, string> = {
      400: "The code is invalid or expired, or the email request could not be completed.",
      401: "Your session has expired. Please request a new sign-in code.",
      403: "Email sign-in is not available. Please try again.",
      422:
        path === "request-code"
          ? "Enter a valid email address."
          : "Enter a valid email address and a six-digit code.",
      429: "Too many attempts. Please wait before trying again.",
    };
    throw new AuthProxyError(
      response.status >= 500 ? 503 : response.status,
      messages[response.status] ||
        "Authentication is unavailable. Please try again.",
    );
  }
  if (response.status === 204) return undefined as T;
  try {
    return (await response.json()) as T;
  } catch {
    throw new AuthProxyError(
      502,
      "The authentication service returned an invalid response.",
    );
  }
}

export function authResponse(body: unknown = null, status = 200) {
  const response =
    status === 204
      ? new NextResponse(null, { status })
      : NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Pragma", "no-cache");
  return response;
}

export function setSession(response: NextResponse, session: BackendSession) {
  validateSession(session);
  response.cookies.set(ACCESS_COOKIE, session.access_token, {
    ...cookieOptions,
    maxAge: Math.max(1, session.expires_in - 30),
  });
  response.cookies.set(REFRESH_COOKIE, session.refresh_token, {
    ...cookieOptions,
    maxAge: 60 * 60 * 24 * 30,
  });
}

function validateSession(session: BackendSession) {
  if (
    !session ||
    typeof session.access_token !== "string" ||
    typeof session.refresh_token !== "string" ||
    !session.user?.id ||
    !Number.isFinite(session.expires_in) ||
    session.expires_in <= 0
  ) {
    throw new AuthProxyError(
      502,
      "The authentication service returned an invalid session.",
    );
  }
}

type RefreshEntry = {
  promise: Promise<BackendSession>;
  expiresAt: number;
  nextKey?: string;
};
// Concurrent requests in this server process must share one refresh-token rotation.
// Briefly retain the result for requests already sent with the old cookie.
const refreshes = new Map<string, RefreshEntry>();
const refreshKey = (token: string) =>
  createHash("sha256").update(token).digest("hex");

async function refreshSession(token: string) {
  const now = Date.now();
  for (const [key, entry] of refreshes) {
    if (entry.expiresAt <= now) refreshes.delete(key);
  }
  const key = refreshKey(token);
  const existing = refreshes.get(key);
  if (existing) return existing.promise;
  if (refreshes.size >= 256) refreshes.delete(refreshes.keys().next().value!);
  const entry: RefreshEntry = {
    expiresAt: Infinity,
    promise: backendAuth<BackendSession>("refresh", { refresh_token: token })
      .then((session) => {
        validateSession(session);
        entry.expiresAt = Date.now() + 5_000;
        entry.nextKey = refreshKey(session.refresh_token);
        return session;
      })
      .catch((error: unknown) => {
        if (refreshes.get(key) === entry) refreshes.delete(key);
        throw error;
      }),
  };
  refreshes.set(key, entry);
  return entry.promise;
}

export function forgetSessionRefresh(request: NextRequest) {
  const token = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!token) return;
  const key = refreshKey(token);
  for (const [cachedKey, entry] of refreshes) {
    if (cachedKey === key || entry.nextKey === key) refreshes.delete(cachedKey);
  }
}

export function clearSession(response: NextResponse) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) {
    response.cookies.set(name, "", { ...cookieOptions, maxAge: 0 });
  }
}

export function hasAllowedOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const source = new URL(origin);
    return (
      source.host === request.headers.get("host") &&
      source.protocol === request.nextUrl.protocol
    );
  } catch {
    return false;
  }
}

export async function readUser(request: NextRequest) {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (token) {
    try {
      const user = await backendAuth<AuthUser>("me", undefined, token);
      return { user, token, session: null };
    } catch (error) {
      if (!(error instanceof AuthProxyError) || error.status !== 401)
        throw error;
    }
  }
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken)
    throw new AuthProxyError(401, "Please sign in to continue.");
  const session = await refreshSession(refreshToken);
  return { user: session.user, token: session.access_token, session };
}

export function authError(error: unknown) {
  const response = authResponse(
    {
      ...(error instanceof AuthProxyError && error.planFeature ? { code: "plan_required", feature: error.planFeature } : {}),
      message:
        error instanceof AuthProxyError
          ? error.message
          : "Authentication is unavailable.",
      ...(error instanceof AuthProxyError && error.retryAfter
        ? { retryAfter: error.retryAfter }
        : {}),
    },
    error instanceof AuthProxyError ? error.status : 503,
  );
  if (error instanceof AuthProxyError && error.retryAfter) {
    response.headers.set("Retry-After", String(error.retryAfter));
  }
  return response;
}
