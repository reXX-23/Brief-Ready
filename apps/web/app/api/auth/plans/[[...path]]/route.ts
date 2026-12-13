import { NextRequest } from "next/server";
import { AuthProxyError, authError, authResponse, backendApiUrl, clearSession, hasAllowedOrigin, readUser, setSession } from "../../../../../features/auth/server";

async function proxy(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  let refreshed: Awaited<ReturnType<typeof readUser>>["session"] = null;
  try {
    const path = (await context.params).path?.join("/") || "";
    if (!(request.method === "GET" ? path === "" : /^(?:intro|bonus|features\/(?:files|briefImages|preview|export|templates))$/.test(path))) return authResponse({ message: "Not found." }, 404);
    if (request.method !== "GET" && !hasAllowedOrigin(request)) throw new AuthProxyError(403, "Request origin is not allowed.");
    const auth = await readUser(request);
    refreshed = auth.session;
    const upstream = await fetch(backendApiUrl(`plans${path ? `/${path}` : ""}`), {
      method: request.method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(25_000),
      headers: { Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json" },
      ...(request.method === "POST" ? { body: "{}" } : {}),
    });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      if (upstream.status === 402 && data?.detail?.code === "plan_required") throw new AuthProxyError(402, data.detail.message, undefined, data.detail.feature);
      throw new AuthProxyError(upstream.status === 401 ? 401 : 503, "Your account plan could not be loaded. Please retry.");
    }
    const response = authResponse(data);
    if (refreshed) setSession(response, refreshed);
    return response;
  } catch (error) {
    const response = authError(error);
    if (error instanceof AuthProxyError && error.status === 401) clearSession(response);
    else if (refreshed) setSession(response, refreshed);
    return response;
  }
}
export { proxy as GET, proxy as POST };
