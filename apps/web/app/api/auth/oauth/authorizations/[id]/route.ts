import { NextRequest } from "next/server";
import {
  AuthProxyError,
  authError,
  authResponse,
  backendApiUrl,
  hasAllowedOrigin,
  readUser,
  setSession,
  clearSession,
} from "../../../../../../features/auth/server";
import { validAuthorizationId } from "../../../../../../features/auth/oauth-return";

type Context = { params: Promise<{ id: string }> };

async function proxy(request: NextRequest, context: Context, decide: boolean) {
  let refreshed: Awaited<ReturnType<typeof readUser>>["session"] = null;
  try {
    const id = validAuthorizationId((await context.params).id);
    if (!id)
      return authResponse(
        {
          message:
            "Invalid authorization request. Start again from your client.",
        },
        400,
      );
    if (decide && !hasAllowedOrigin(request)) {
      return authResponse({ message: "Request origin is not allowed." }, 403);
    }
    let body: { decision: "approve" | "deny" } | undefined;
    if (decide) {
      if (!request.headers.get("content-type")?.includes("application/json")) {
        return authResponse({ message: "A JSON request is required." }, 415);
      }
      const text = await request.text();
      if (text.length > 1024)
        return authResponse({ message: "Request is too large." }, 413);
      const parsed = JSON.parse(text);
      if (
        !parsed ||
        !["approve", "deny"].includes(parsed.decision) ||
        Object.keys(parsed).length !== 1
      ) {
        return authResponse({ message: "Choose Allow or Deny." }, 400);
      }
      body = { decision: parsed.decision };
    }
    const { token, session } = await readUser(request);
    refreshed = session;
    const upstream = await fetch(
      backendApiUrl(`oauth/authorizations/${id}${decide ? "/consent" : ""}`),
      {
        method: decide ? "POST" : "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!upstream.ok) {
      throw new AuthProxyError(
        upstream.status === 401 ? 401 : upstream.status >= 500 ? 503 : 400,
        upstream.status === 401
          ? "Please sign in again."
          : upstream.status >= 500
            ? "Authorization is unavailable. Please try again."
            : "This authorization request is invalid or expired. Start again from your client.",
      );
    }
    const data = await upstream.json();
    if (data.redirect_url) {
      const url = new URL(data.redirect_url);
      if (
        !["https:", "http:"].includes(url.protocol) ||
        url.username ||
        url.password
      ) {
        throw new AuthProxyError(502, "Invalid authorization response.");
      }
    }
    const response = authResponse(data);
    if (session) setSession(response, session);
    return response;
  } catch (error) {
    const response =
      error instanceof SyntaxError
        ? authResponse({ message: "Invalid JSON request." }, 400)
        : authError(error);
    if (error instanceof AuthProxyError && error.status === 401)
      clearSession(response);
    else if (refreshed) setSession(response, refreshed);
    return response;
  }
}

export function GET(request: NextRequest, context: Context) {
  return proxy(request, context, false);
}
export function POST(request: NextRequest, context: Context) {
  return proxy(request, context, true);
}
