import type { ApplicationPlan, PlanRevision } from '../planning/types';
import { currentPlan, documentKey } from '../planning/current-plan';
import { apiRequest } from './client';
import { authorizedRequest } from '@/lib/auth/session';
import { flushWorkspace } from '@/store/workspace-store';
import { workspaceApi } from './workspaces';

type Job = {
  id: string;
  status: 'queued' | 'running' | 'ready' | 'failed' | 'cancelled';
  result: PlanRevision | null;
  error: string | null;
};

export async function runPlanningJob(
  workspaceId: string,
  briefId: string,
  signal: AbortSignal,
  plan?: ApplicationPlan,
  instruction = ''
) {
  if (!workspaceId || !briefId) throw new Error('Open a saved workspace before using AI.');
  if (instruction.length > 4000) throw new Error('Keep your message under 4,000 characters.');
  const path = `/workspaces/${workspaceId}/briefs/${briefId}/planning/jobs`;
  function request<T>(
    url: string,
    method: 'GET' | 'POST' | 'DELETE' = 'GET',
    body?: unknown,
    requestSignal = signal
  ) {
    return authorizedRequest((token) =>
      apiRequest<T>(url, { method, body, token, signal: requestSignal })
    );
  }
  await flushWorkspace();
  if (signal.aborted) throw new Error('Planning was stopped.');
  const workspace = await workspaceApi.get(workspaceId);
  if (signal.aborted) throw new Error('Planning was stopped.');
  const brief = workspace.briefs.find((b) => b.id === briefId);
  if (!brief?.version) throw new Error('Save your brief before preparing a plan.');
  // Resume an unfinished job after reopening the screen.
  let job = plan ? null : await request<Job | null>(path);
  if (!plan && job?.status === 'ready' && job.result)
    return {
      ...job.result,
      editBatchId: job.id,
      baseVersion: brief.version,
      baseDocument: documentKey(brief),
    };
  if (!job || !['queued', 'running'].includes(job.status)) {
    job = await request<Job>(path, 'POST', {
      operation: plan ? 'revise' : 'analyze',
      expectedVersion: brief.version,
      instruction,
      plan: plan ? currentPlan(brief, plan) : null,
    });
  }
  const jobId = job.id;
  const cancel = () => {
    // A fresh signal lets cancellation reach the server after the poll was aborted.
    void request(`${path}/${jobId}`, 'DELETE', undefined, new AbortController().signal).catch(
      () => {}
    );
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    if (signal.aborted) {
      cancel();
      throw new Error('Planning was stopped.');
    }
    while (['queued', 'running'].includes(job.status)) {
      await new Promise<void>((resolve, reject) => {
        const abort = () => {
          clearTimeout(timer);
          reject(new Error('Planning was stopped.'));
        };
        const timer = setTimeout(() => {
          signal.removeEventListener('abort', abort);
          resolve();
        }, 1500);
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) abort();
      });
      job = await request<Job>(`${path}/${jobId}`);
    }
    if (job.status !== 'ready' || !job.result)
      throw new Error(job.error || 'Planning was stopped. Your brief is saved.');
    return {
      ...job.result,
      editBatchId: job.id,
      baseVersion: job.result.baseVersion ?? brief.version,
      baseDocument: documentKey(brief),
    };
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}
