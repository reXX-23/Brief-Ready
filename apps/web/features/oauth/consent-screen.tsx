"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AuthError } from "../auth/api";
import { oauthPath } from "../auth/oauth-return";
import AuthLogo from "../../app/components/auth/auth-logo";
import styles from "./consent.module.css";

type Details = {
  authorization_id: string;
  client: { id?: string; name: string; uri?: string | null };
  redirect_uri: string;
  scope: string;
};
type Redirect = { redirect_url: string };

const permissions: Record<string, string> = {
  openid: "Identify you using your account ID",
  email: "View your email address",
  profile: "View your profile information",
  phone: "View your phone number",
};

async function authorizationRequest(id: string, decision?: "approve" | "deny"): Promise<Details | Redirect> {
  const response = await fetch(`/api/auth/oauth/authorizations/${encodeURIComponent(id)}`, {
    method: decision ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
    headers: decision ? { "Content-Type": "application/json" } : undefined,
    body: decision ? JSON.stringify({ decision }) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  const data = await response.json();
  if (!response.ok) throw new AuthError(response.status, data.message || "Unable to load this authorization request.");
  return data;
}

function followRedirect(data: Details | Redirect) {
  if (!("redirect_url" in data)) throw new Error("Invalid authorization response. Please try again.");
  // Use only the provider response; never construct a callback from query parameters.
  const url = new URL(data.redirect_url);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Invalid authorization redirect.");
  }
  window.location.assign(url.href);
}

export default function ConsentScreen({ authorizationId }: { authorizationId?: string }) {
  const router = useRouter();
  const details = useQuery({
    queryKey: ["oauth", "authorization", authorizationId],
    queryFn: () => authorizationRequest(authorizationId!), enabled: !!authorizationId,
    retry: false, staleTime: 0, gcTime: 0, refetchOnWindowFocus: false,
  });
  const decision = useMutation({
    mutationFn: (value: "approve" | "deny") => authorizationRequest(authorizationId!, value),
    onSuccess: followRedirect, retry: false, gcTime: 0,
  });
  const error = decision.error || details.error;
  useEffect(() => {
    if (error instanceof AuthError && error.status === 401) {
      router.replace(oauthPath("/login", authorizationId));
    }
  }, [error, router, authorizationId]);
  useEffect(() => {
    if (details.data && "redirect_url" in details.data) followRedirect(details.data);
  }, [details.data]);

  const data = details.data && "authorization_id" in details.data ? details.data : undefined;
  const scopes = [...new Set(data?.scope?.split(/\s+/).filter(Boolean) ?? [])];
  return <main className={styles.screen}><section className={styles.card} aria-labelledby="consent-heading">
    <AuthLogo />
    <h1 id="consent-heading">{data ? `Connect ${data.client.name}?` : "Authorize an app"}</h1>
    {!authorizationId ? <p role="alert">Missing or invalid authorization request. Start again from the app you want to connect.</p>
      : !data && !error ? <p role="status">Checking your session and authorization request…</p> : null}
    {error && <div role="alert" className={styles.error}>
      <p>{error instanceof AuthError && error.status === 401 ? "Returning to sign in…" : error.message}</p>
      {!(error instanceof AuthError && error.status === 401) && <button type="button" onClick={() => { decision.reset(); void details.refetch(); }} disabled={details.isFetching}>Try again</button>}
    </div>}
    {data && <>
      <p>This app is requesting access to your BriefReady account.</p>
      <dl className={styles.details}>
        <div><dt>Requesting app</dt><dd>{data.client.name}</dd></div>
        {data.client.uri && <div><dt>App website</dt><dd>{data.client.uri}</dd></div>}
        <div><dt>Return address</dt><dd>{data.redirect_uri}</dd></div>
      </dl>
      <h2>Requested permissions</h2>
      {scopes.length ? <ul className={styles.permissions}>{scopes.map((scope) => <li key={scope}>
        {permissions[scope] || `Access requested: ${scope}`} <span>({scope})</span>
      </li>)}</ul> : <p>No additional identity permissions requested.</p>}
      <p>Connected apps can read your accessible briefs and create or edit briefs wherever you have edit access.</p>
      <p className={styles.note}>Allow this connection only if you trust this app. Your existing account permissions apply to its actions.</p>
      <div className={styles.actions} aria-busy={decision.isPending || decision.isSuccess}>
        <button type="button" onClick={() => decision.mutate("deny")} disabled={decision.isPending || decision.isSuccess}>Deny</button>
        <button type="button" className={styles.allow} onClick={() => decision.mutate("approve")} disabled={decision.isPending || decision.isSuccess}>Allow</button>
      </div>
      {(decision.isPending || decision.isSuccess) && <p role="status">{decision.isSuccess ? "Returning to the app…" : "Saving your decision…"}</p>}
    </>}
  </section></main>;
}
