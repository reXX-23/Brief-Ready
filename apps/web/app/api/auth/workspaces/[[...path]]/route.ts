import { NextRequest } from "next/server";
import { columnUpdateRequiredMessage, rejectsColumnLabels, rejectsStatusOptions, statusUpdateRequiredMessage } from "../../../../../features/workspaces/status-errors";
import { AuthProxyError, authError, authResponse, backendApiUrl, clearSession, hasAllowedOrigin, readUser, setSession } from "../../../../../features/auth/server";

const uuid = "[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}";
const allowed: Record<string, RegExp> = {
  GET: new RegExp(`^(?:${uuid}(?:/briefs/${uuid}/planning/jobs(?:/${uuid})?)?)?$`),
  POST: new RegExp(`^(?:current|${uuid}/(?:briefs|sources)|${uuid}/briefs/${uuid}/planning/jobs)?$`),
  PATCH: new RegExp(`^${uuid}$`),
  PUT: new RegExp(`^${uuid}/briefs/${uuid}$`),
  DELETE: new RegExp(`^${uuid}/briefs/${uuid}(?:/planning/jobs/${uuid})?$`),
};

async function readBody(request: NextRequest) {
  if (!request.headers.get("content-type")?.includes("application/json")) throw new AuthProxyError(415, "A JSON request is required.");
  const reader = request.body?.getReader();
  if (!reader) throw new AuthProxyError(400, "A request body is required.");
  const decoder = new TextDecoder();
  let size = 0, body = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 20_000_000) { await reader.cancel(); throw new AuthProxyError(413, "Choose fewer or smaller attachments."); }
    body += decoder.decode(value, { stream: true });
  }
  body += decoder.decode();
  try { const parsed = JSON.parse(body); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(); }
  catch { throw new AuthProxyError(400, "Invalid workspace request."); }
  return body;
}

async function proxy(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  let refreshed: Awaited<ReturnType<typeof readUser>>["session"] = null;
  try {
    const path = (await context.params).path?.join("/") || "";
    if (!allowed[request.method]?.test(path)) return authResponse({ message: "Not found." }, 404);
    if (request.method !== "GET" && !hasAllowedOrigin(request)) return authResponse({ message: "Request origin is not allowed." }, 403);
    const auth = await readUser(request);
    refreshed = auth.session;
    const body = ["PUT", "PATCH"].includes(request.method) || (request.method === "POST" && path !== "current") ? await readBody(request) : undefined;
    let query = "";
    if (request.method === "DELETE" && !path.includes("/planning/")) {
      const version = request.nextUrl.searchParams.get("version");
      if (!version || !/^[1-9]\d{0,9}$/.test(version)) throw new AuthProxyError(422, "Reload the saved brief before deleting it.");
      query = `?version=${version}`;
    }
    let upstream: Response;
    try {
      upstream = await fetch(backendApiUrl(`workspaces${path ? `/${path}` : ""}${query}`), {
        method: request.method, body, cache: "no-store", redirect: "error",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.token}` }, signal: AbortSignal.timeout(60_000),
      });
    } catch { throw new AuthProxyError(503, "Unable to reach workspace storage. Please try again."); }
    if (!upstream.ok) {
      const failure = await upstream.json().catch(() => null);
      if (upstream.status === 402 && failure?.detail?.code === "plan_required") throw new AuthProxyError(402, failure.detail.message, undefined, failure.detail.feature);
      if (upstream.status === 422 && rejectsColumnLabels(failure)) throw new AuthProxyError(503, columnUpdateRequiredMessage);
      if (upstream.status === 422 && rejectsStatusOptions(failure)) throw new AuthProxyError(503, statusUpdateRequiredMessage);
      const storageMessages: Record<string, string> = {
        workspace_schema_missing: "Workspace storage needs a database update. Contact your workspace administrator.",
        workspace_file_policy_denied: "Attachments could not be uploaded because workspace storage permissions need an update. Your edits are still here; contact your workspace administrator.",
      };
      const messages: Record<number, string> = {
        401: "Your session expired. Please sign in again.", 403: "You do not have permission to make this change.",
        404: "This workspace or brief could not be found.",
        409: "This brief changed. Reload the saved version before trying again.",
        413: "Choose fewer or smaller attachments.", 422: "Check the names, details, and attachment limits, then try again.",
      };
      const storageMessage = typeof failure?.detail?.code === "string" ? storageMessages[failure.detail.code] : undefined;
      const aiMessage = path.includes("/planning/") && typeof failure?.detail === "string" ? failure.detail : undefined;
      throw new AuthProxyError(upstream.status >= 500 ? 503 : upstream.status, aiMessage || storageMessage || messages[upstream.status] || "Workspace storage is unavailable. Please try again.");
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
export { proxy as GET, proxy as POST, proxy as PATCH, proxy as PUT, proxy as DELETE };
