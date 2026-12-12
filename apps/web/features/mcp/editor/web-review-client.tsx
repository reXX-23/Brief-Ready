"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  readBriefOutput,
  savedBriefOutput,
  sessionFromSaved,
  type ReviewSession,
} from "../brief-contracts";
import { BriefReviewEditor } from "./brief-review-editor";
import "./dazzed.css";

async function request(path: string, method = "GET", body?: unknown) {
  const response = await fetch(`/api/auth/brief-review/briefs${path}`, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : data.message ||
            "The brief could not be saved. Reload the latest saved brief before retrying.",
    );
  return data;
}
async function load(id: string): Promise<ReviewSession> {
  const record = readBriefOutput.parse(
    await request(`/${encodeURIComponent(id)}`),
  );
  const path = `${window.location.origin}/dashboard/briefs/${record.brief_id}`;
  return sessionFromSaved({
    ...record,
    editor_url: `${path}?workspace=${record.workspace_id}`,
    preview_url: `${path}/preview?workspace=${record.workspace_id}`,
  });
}

export default function WebReviewClient({ briefId }: { briefId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["brief-review", briefId],
    queryFn: () => load(briefId),
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    retry: false,
  });
  async function save(path: string, method: string, body: unknown) {
    const result = savedBriefOutput.parse(await request(path, method, body));
    // Refresh normal dashboard caches without resetting the open review draft.
    void queryClient.invalidateQueries({
      predicate: (item) => item.queryKey[0] !== "brief-review",
    });
    return result;
  }
  if (query.isPending) return <p role="status">Opening your brief...</p>;
  if (query.isError)
    return (
      <div role="alert">
        <p>{query.error.message}</p>
        <button type="button" onClick={() => void query.refetch()}>
          Try again
        </button>
      </div>
    );
  return (
    <BriefReviewEditor
      session={query.data}
      onCreate={(draft) => save("", "POST", draft)}
      onUpdate={({ brief_id, ...update }) =>
        save(`/${encodeURIComponent(brief_id)}`, "PATCH", update)
      }
      onReload={load}
      onOpenLink={async (url) => {
        window.location.assign(url);
      }}
    />
  );
}
