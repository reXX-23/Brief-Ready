import { NextRequest } from "next/server";
import {
  AuthProxyError, authError, authResponse, backendAuth, clearSession, readUser, setSession,
} from "../../../../features/auth/server";
import type { BackendSession } from "../../../../features/auth/types";

type Context = { params: Promise<{ action: string }> };

export async function GET(request: NextRequest, context: Context) {
  const { action } = await context.params;
  if (action !== "me") return authResponse({ message: "Not found." }, 404);
  try {
    const { user, session } = await readUser(request);
    const response = authResponse({ user });
    if (session) setSession(response, session);
    return response;
  } catch (error) {
    const response = authError(error);
    if (error instanceof AuthProxyError && error.status === 401) clearSession(response);
    return response;
  }
}

export async function POST(request: NextRequest, context: Context) {
  const { action } = await context.params;
  if (!["request-code", "verify-email", "logout"].includes(action)) {
    return authResponse({ message: "Not found." }, 404);
  }
  // Same-origin requests only. The session is carried by HTTP-only cookies.
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      // Next.js can normalize nextUrl's hostname to localhost in development.
      // Host retains the actual browser-facing host, including its port.
      const source = new URL(origin);
      if (source.host !== request.headers.get("host") || source.protocol !== request.nextUrl.protocol) {
        return authResponse({ message: "Request origin is not allowed." }, 403);
      }
    } catch {
      return authResponse({ message: "Request origin is not allowed." }, 403);
    }
  }
  try {
    if (action === "logout") {
      try {
        const { token } = await readUser(request);
        await backendAuth("logout", undefined, token);
      } catch (error) {
        if (!(error instanceof AuthProxyError) || error.status !== 401) throw error;
      }
      const response = authResponse(null, 204);
      clearSession(response);
      return response;
    }
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return authResponse({ message: "A JSON request is required." }, 415);
    }
    const text = await request.text();
    if (text.length > 16_384) return authResponse({ message: "Request is too large." }, 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return authResponse({ message: "Invalid JSON request." }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return authResponse({ message: "Invalid request." }, 400);
    }
    if (action === "request-code") {
      const result = await backendAuth<{ test_mode?: boolean }>("request-code", body);
      const testMode = result.test_mode === true;
      return authResponse({ message: testMode ? "Development test sign-in is ready."
        : "Check your email for a sign-in code.", testMode }, 202);
    }
    const session = await backendAuth<BackendSession>(action, body);
    const response = authResponse({ user: session.user });
    setSession(response, session);
    return response;
  } catch (error) {
    const response = authError(error);
    if (action === "logout") clearSession(response);
    return response;
  }
}
