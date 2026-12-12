import { NextRequest } from "next/server";
import { columnUpdateRequiredMessage, rejectsColumnLabels, rejectsStatusOptions, statusUpdateRequiredMessage } from "../../../../../features/workspaces/status-errors";
import { AuthProxyError, authError, authResponse, backendApiUrl, clearSession, hasAllowedOrigin, readUser, setSession } from "../../../../../features/auth/server";

const uuid = "[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}";
const allowed: Record<string, RegExp> = {
  GET: new RegExp(`^(?:invitations|shared-briefs(?:/${uuid}(?:/(?:members|activity))?)?)$`),
  POST: new RegExp(`^(?:invitations|invitations/accept|shared-briefs/${uuid}/leave)$`),
  DELETE: new RegExp(`^invitations/${uuid}$`),
  PUT: new RegExp(`^shared-briefs/${uuid}$`),
};

async function proxy(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  let refreshed: Awaited<ReturnType<typeof readUser>>["session"] = null;
  try {
    const path = (await context.params).path?.join("/") || "";
    if (!allowed[request.method]?.test(path)) return authResponse({ message: "Not found." }, 404);
    if (request.method !== "GET" && !hasAllowedOrigin(request)) throw new AuthProxyError(403, "Request origin is not allowed.");
    const auth = await readUser(request);
    refreshed = auth.session;
    let query = "", body: string | undefined;
    if (request.method === "GET" && path === "invitations") {
      const id = request.nextUrl.searchParams.get("workspace_id") || "";
      if (!new RegExp(`^${uuid}$`).test(id)) throw new AuthProxyError(422, "Choose a workspace.");
      query = `?workspace_id=${id}`;
    }
    if (request.method === "GET" && path === "shared-briefs" && request.nextUrl.searchParams.get("guest_only") === "true") query = "?guest_only=true";
    if (["POST", "PUT"].includes(request.method)) {
      if (!request.headers.get("content-type")?.includes("application/json")) throw new AuthProxyError(415, "A JSON request is required.");
      const reader = request.body?.getReader();
      if (!reader) throw new AuthProxyError(400, "Request body is required.");
      const decoder = new TextDecoder();
      let size = 0;
      body = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > (request.method === "PUT" ? 20_000_000 : 16_384)) { await reader.cancel(); throw new AuthProxyError(413, "Request is too large."); }
        body += decoder.decode(value, { stream: true });
      }
      body += decoder.decode();
    }
    let upstream: Response;
    try {
      upstream = await fetch(backendApiUrl(`${path}${query}`), {
        method: request.method, body, cache: "no-store", redirect: "error",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` }, signal: AbortSignal.timeout(60_000),
      });
    } catch { throw new AuthProxyError(503, "Unable to reach the sharing service."); }
    if (!upstream.ok) {
      const failure = await upstream.json().catch(() => null);
      if (upstream.status === 402 && failure?.detail?.code === "plan_required") throw new AuthProxyError(402, failure.detail.message, undefined, failure.detail.feature);
      if (upstream.status === 422 && rejectsColumnLabels(failure)) throw new AuthProxyError(503, columnUpdateRequiredMessage);
      if (upstream.status === 422 && rejectsStatusOptions(failure)) throw new AuthProxyError(503, statusUpdateRequiredMessage);
      const messages: Record<number, string> = {
        400: "Invitation is invalid, expired, revoked, or already used.",
        401: "Sign in to continue.", 403: "You do not have permission to share or edit this content.",
        404: "This invitation or brief could not be found.", 409: "This brief changed. Reload before editing again.",
        413: "Choose fewer or smaller attachments.", 422: "Check the scope, role, and invitation link or code.",
        429: "Too many requests. Wait 15 minutes before trying again.",
      };
      const message = failure?.detail?.code === "workspace_schema_missing"
        ? (path.endsWith("/activity") || path.endsWith("/leave") ? "Activity and leaving need a database update. Apply the brief activity migration." : path.endsWith("/members") ? "Member names and counts need a database update. Apply the brief people migration." : "Sharing needs a database update. Apply the invitations migration.")
        : upstream.status === 409 && path.endsWith("/leave") ? "Owners must transfer ownership before leaving. Workspace members must leave their workspace instead."
        : messages[upstream.status] || "Sharing is unavailable. Please try again.";
      throw new AuthProxyError(upstream.status >= 500 ? 503 : upstream.status, message);
    }
    const response = authResponse(upstream.status === 204 ? null : await upstream.json(), upstream.status);
    if (refreshed) setSession(response, refreshed);
    return response;
  } catch (error) {
    const response = authError(error);
    if (error instanceof AuthProxyError && error.status === 401) clearSession(response);
    else if (refreshed) setSession(response, refreshed);
    return response;
  }
}
export { proxy as GET, proxy as POST, proxy as PUT, proxy as DELETE };
