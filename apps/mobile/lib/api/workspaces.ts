import type { Brief, Source, Workspace } from '@repo/core';
import { apiRequest } from './client';
import { authorizedRequest } from '@/lib/auth/session';

export type WorkspaceSummary = { id: string; name: string };
export type VersionedBrief = Brief & { version?: number; sections?: string[] };
export type SyncedWorkspace = Omit<Workspace, 'briefs'> & { briefs: VersionedBrief[] };
export type WorkspaceSnapshot = SyncedWorkspace & {
  id: string;
  members: { userId: string; role: 'owner' | 'admin' | 'editor' | 'viewer' }[];
};

function request<T>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
  body?: unknown
) {
  return authorizedRequest((token) => apiRequest<T>(path, { method, body, token }));
}

function base64(bytes: Uint8Array) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let encoded = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const value = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    encoded +=
      alphabet[(value >>> 18) & 63] +
      alphabet[(value >>> 12) & 63] +
      (i + 1 < bytes.length ? alphabet[(value >>> 6) & 63] : '=') +
      (i + 2 < bytes.length ? alphabet[value & 63] : '=');
  }
  return encoded;
}

async function newDocument(document: Brief) {
  // A duplicate needs its own private files; storage paths are scoped to a brief ID.
  const questions = await Promise.all(
    (document.questions ?? []).map(async (question) => ({
      ...question,
      attachments: await Promise.all(
        (question.attachments ?? []).map(async (file) => {
          if (!('storagePath' in file) || !file.storagePath) return file;
          if (!file.dataUrl?.startsWith('https://') && !file.dataUrl?.startsWith('http://'))
            throw new Error('Refresh this brief to access its attachments before duplicating it.');
          const response = await fetch(file.dataUrl);
          if (!response.ok)
            throw new Error('Could not copy an attachment. Refresh the brief and retry.');
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (!bytes.length || bytes.length > 1_048_576)
            throw new Error('Attachments must be smaller than 1 MiB to duplicate.');
          const { storagePath: _storagePath, ...copy } = file;
          return { ...copy, dataUrl: `data:${file.mimeType};base64,${base64(bytes)}` };
        })
      ),
    }))
  );
  // The mobile onboarding guide predates cloud sync. Its label is not a paid template.
  const isLocalWelcomeGuide =
    document.templateName === 'Welcome guide' && document.category === 'Guide';
  return {
    ...document,
    version: undefined,
    templateName: isLocalWelcomeGuide ? undefined : document.templateName,
    questions: document.questions ? questions : undefined,
  };
}

export const workspaceApi = {
  current: () => request<WorkspaceSnapshot>('/workspaces/current', 'POST'),
  list: () => request<WorkspaceSummary[]>('/workspaces'),
  get: (id: string) => request<WorkspaceSnapshot>(`/workspaces/${encodeURIComponent(id)}`),
  rename: (id: string, name: string) =>
    request<WorkspaceSummary>(`/workspaces/${id}`, 'PATCH', { name }),
  createBrief: async (id: string, document: Brief) =>
    request<VersionedBrief>(`/workspaces/${id}/briefs`, 'POST', await newDocument(document)),
  saveBrief: (id: string, document: Brief, expectedVersion: number) =>
    request<VersionedBrief>(`/workspaces/${id}/briefs/${document.id}`, 'PUT', {
      document,
      expectedVersion,
    }),
  deleteBrief: (id: string, brief: VersionedBrief) =>
    request<void>(`/workspaces/${id}/briefs/${brief.id}?version=${brief.version}`, 'DELETE'),
  createSource: (id: string, source: Source) =>
    request<Source>(`/workspaces/${id}/sources`, 'POST', source),
};
