import { NextRequest } from "next/server";
import {
  AuthProxyError,
  authError,
  authResponse,
  backendAuth,
  clearSession,
  readUser,
  setSession,
  hasAllowedOrigin,
  forgetSessionRefresh,
} from "../../../../features/auth/server";
import type { BackendSession } from "../../../../features/auth/types";
import { proxySetup } from "../../../../features/setup/server";

type Context = { params: Promise<{ action: string }> };

export async function GET(request: NextRequest, context: Context) {
  const { action } = await context.params;
  if (action === "setup") return proxySetup(request, "GET");
  if (action !== "me") return authResponse({ message: "Not found." }, 404);
  try {
    const { user, session } = await readUser(request);
    const response = authResponse({ user });
    if (session) setSession(response, session);
    return response;
  } catch (error) {
    const response = authError(error);
    if (error instanceof AuthProxyError && error.status === 401)
      clearSession(response);
    return response;
  }
}

export async function POST(request: NextRequest, context: Context) {
  const { action } = await context.params;
  if (
    !["request-code", "verify-email", "logout", "complete-setup"].includes(
      action,
    )
  ) {
    return authResponse({ message: "Not found." }, 404);
  }
  // Same-origin requests only. The session is carried by HTTP-only cookies.
  if (!hasAllowedOrigin(request)) {
    return authResponse({ message: "Request origin is not allowed." }, 403);
  }
  if (action === "complete-setup") return proxySetup(request, "POST");
  try {
    if (action === "logout") {
      let revoked = true;
      try {
        const { token } = await readUser(request);
        await backendAuth("logout", undefined, token);
      } catch (error) {
        revoked = error instanceof AuthProxyError && error.status === 401;
      }
      forgetSessionRefresh(request);
      const response = authResponse({ revoked });
      clearSession(response);
      return response;
    }
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return authResponse({ message: "A JSON request is required." }, 415);
    }
    const text = await request.text();
    if (text.length > 16_384)
      return authResponse({ message: "Request is too large." }, 413);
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
      const result = await backendAuth<{ test_mode?: boolean }>(
        "request-code",
        body,
      );
      const testMode = result.test_mode === true;
      return authResponse(
        {
          message: testMode
            ? "Development test sign-in is ready."
            : "Check your email for a sign-in code.",
          testMode,
        },
        202,
      );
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

export async function PATCH(request: NextRequest, context: Context) {
  const { action } = await context.params;
  if (action !== "setup") return authResponse({ message: "Not found." }, 404);
  return proxySetup(request, "PATCH");
}
