// Reconstruct a single known destination; never accept an arbitrary return URL.
export function validAuthorizationId(value: unknown): string | undefined {
  return typeof value === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(value)
    ? value : undefined;
}

export function oauthPath(path: "/login" | "/otp" | "/oauth/consent", authorizationId?: string) {
  const id = validAuthorizationId(authorizationId);
  return id ? `${path}?authorization_id=${encodeURIComponent(id)}` : path;
}
