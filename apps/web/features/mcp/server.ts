import "server-only";

import { backendApiUrl, AuthProxyError } from "../auth/server";

export type ResourceMetadata = {
  resource: string;
  authorization_servers: string[];
  bearer_methods_supported: string[];
  scopes_supported: string[];
  resource_name: string;
};

export async function mcpBackend<T>(path: string, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(backendApiUrl(`oauth/${path}`), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new AuthProxyError(503, "MCP authentication service is unavailable.");
  }
  if (!response.ok) {
    throw new AuthProxyError(response.status === 401 ? 401 : 503,
      response.status === 401 ? "Valid OAuth access token required." : "MCP authentication service is unavailable.");
  }
  return response.json() as Promise<T>;
}

export function metadataUrl(metadata: ResourceMetadata) {
  return new URL("/.well-known/oauth-protected-resource/api/mcp", metadata.resource).href;
}

export async function discovery() {
  try {
    return Response.json(await mcpBackend<ResourceMetadata>("resource"), {
      headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
    });
  } catch {
    return Response.json({ error: "MCP discovery service is unavailable." }, { status: 503 });
  }
}
