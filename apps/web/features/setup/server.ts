import "server-only";

import { NextRequest } from "next/server";
import {
  AuthProxyError, authError, authResponse, backendApiUrl, clearSession, hasAllowedOrigin,
  readUser, setSession,
} from "../auth/server";
import type { SetupProfile } from "./types";

export async function proxySetup(request: NextRequest, method: "GET" | "PATCH" | "POST") {
  if (method !== "GET" && !hasAllowedOrigin(request)) {
    return authResponse({ message: "Request origin is not allowed." }, 403);
  }
  let refreshed: Awaited<ReturnType<typeof readUser>>["session"] = null;
  try {
    const auth = await readUser(request);
    refreshed = auth.session;
    let body: string | undefined;
    if (method !== "GET") {
      if (!request.headers.get("content-type")?.includes("application/json")) {
        throw new AuthProxyError(415, "A JSON request is required.");
      }
      body = await request.text();
      if (body.length > 16_384) throw new AuthProxyError(413, "Request is too large.");
      try {
        const parsed = JSON.parse(body);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      } catch {
        throw new AuthProxyError(400, "Invalid setup request.");
      }
    }
    let upstream: Response;
    try {
      upstream = await fetch(backendApiUrl(method === "POST" ? "setup/complete" : "setup"), {
        method, body, headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` },
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new AuthProxyError(503, "Unable to reach account setup. Please try again.");
    }
    if (!upstream.ok) {
      const message = upstream.status === 401 ? "Your session expired. Please sign in again."
        : upstream.status === 422 ? "Check your setup details and try again."
        : "Unable to load or save your account setup. Please try again.";
      throw new AuthProxyError(upstream.status >= 500 ? 503 : upstream.status, message);
    }
    const profile = await upstream.json() as SetupProfile;
    if (profile.user_id !== auth.user.id) throw new AuthProxyError(502, "Invalid account setup response.");
    const response = authResponse(profile);
    if (refreshed) setSession(response, refreshed);
    return response;
  } catch (error) {
    const response = authError(error);
    if (error instanceof AuthProxyError && error.status === 401) clearSession(response);
    else if (refreshed) setSession(response, refreshed);
    return response;
  }
}
