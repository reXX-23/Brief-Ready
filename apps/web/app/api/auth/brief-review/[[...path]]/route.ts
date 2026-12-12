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
} from "../../../../../features/auth/server";
import { z } from "zod";

type Context = { params: Promise<{ path?: string[] }> };
async function proxy(request: NextRequest, context: Context) {
  let refreshed: Awaited<ReturnType<typeof readUser>>["session"] = null;
  try {
    const segments = (await context.params).path ?? [];
    const method = request.method;
    const identifier =
      segments.length === 2 ? z.string().uuid().safeParse(segments[1]) : null;
    const valid =
      (segments.length === 1 &&
        segments[0] === "briefs" &&
        method === "POST") ||
      (segments[0] === "briefs" &&
        identifier?.success &&
        ["GET", "PATCH"].includes(method));
    if (!valid) return authResponse({ message: "Not found." }, 404);
    if (method !== "GET" && !hasAllowedOrigin(request))
      return authResponse({ message: "Request origin is not allowed." }, 403);
    let body: string | undefined;
    if (method !== "GET") {
      if (!request.headers.get("content-type")?.includes("application/json"))
        return authResponse({ message: "A JSON request is required." }, 415);
      body = await request.text();
      if (Buffer.byteLength(body) > 65_536)
        return authResponse(
          { message: "This brief change is too large. Save smaller changes." },
          413,
        );
      JSON.parse(body);
    }
    const { token, session } = await readUser(request);
    refreshed = session;
    const upstream = await fetch(backendApiUrl(`mcp/${segments.join("/")}`), {
      method,
      body,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    const data = await upstream.json();
    const response = authResponse(data, upstream.status);
    if (upstream.status === 401) clearSession(response);
    else if (session) setSession(response, session);
    return response;
  } catch (cause) {
    const response =
      cause instanceof SyntaxError
        ? authResponse({ message: "Invalid JSON request." }, 400)
        : authError(
            cause instanceof AuthProxyError
              ? cause
              : new AuthProxyError(
                  503,
                  "The brief editor is temporarily unavailable.",
                ),
          );
    if (cause instanceof AuthProxyError && cause.status === 401)
      clearSession(response);
    else if (refreshed) setSession(response, refreshed);
    return response;
  }
}
export { proxy as GET, proxy as POST, proxy as PATCH };
