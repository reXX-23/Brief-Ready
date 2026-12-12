import { workspaceApi } from "../workspaces/api";
import type { ApplicationPlan, PlanProvider, PlanRevision } from "./types";
import { reportPlanError, usePlanDialog } from "../plans/store";

type Job = { id: string; status: "queued" | "running" | "ready" | "failed" | "cancelled"; result: PlanRevision | null; error: string | null };

export function backendPlanProvider(workspaceId: string, briefId: string): PlanProvider {
  const path = `/api/auth/workspaces/${workspaceId}/briefs/${briefId}/planning/jobs`;
  let activeJob = "";
  async function request<T>(url: string, method: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const response = await fetch(url, { method, signal, cache: "no-store", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) { reportPlanError(data); throw new Error(data.message || "The AI request failed. Your draft is saved."); }
    if (method === "POST" || data?.status === "failed" || data?.status === "ready") usePlanDialog.getState().refresh();
    return data;
  }
  async function run(operation: "analyze" | "revise", signal: AbortSignal, plan?: ApplicationPlan, instruction = "") {
    const workspace = await workspaceApi.get(workspaceId, signal);
    const brief = workspace.briefs.find((item) => item.id === briefId);
    if (!brief?.version) throw new Error("Reload your saved brief before generating a plan.");
    const job = await request<Job>(path, "POST", { operation, expectedVersion: brief.version, instruction, plan: plan ? { ...plan, stage: plan.stage ?? "draft", assumptions: plan.assumptions ?? [] } : null }, signal);
    return poll(job, signal);
  }
  async function poll(initial: Job, signal: AbortSignal) {
    let job = initial;
    activeJob = job.id;
    while (["queued", "running"].includes(job.status)) {
      await new Promise<void>((resolve, reject) => {
        const abort = () => { clearTimeout(timer); reject(new DOMException("Cancelled", "AbortError")); };
        const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, 1500);
        if (signal.aborted) abort(); else signal.addEventListener("abort", abort, { once: true });
      });
      job = await request<Job>(`${path}/${job.id}`, "GET", undefined, signal);
    }
    if (job.status !== "ready" || !job.result) throw new Error(job.error || "Generation was cancelled. Your draft is saved.");
    return { ...job.result, editBatchId: job.id };
  }
  return {
    generate: (_input, signal) => run("analyze", signal),
    revise: (plan, instruction, signal) => run("revise", signal, plan, instruction),
    cancel: async () => { if (activeJob) await request(`${path}/${activeJob}`, "DELETE"); },
    resume: async (signal, onPending) => {
      const job = await request<Job | null>(path, "GET", undefined, signal);
      if (job && ["queued", "running"].includes(job.status)) onPending?.();
      return job ? poll(job, signal) : null;
    },
  };
}
