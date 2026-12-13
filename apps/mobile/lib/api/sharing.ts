import { apiRequest } from './client';
import { authorizedRequest } from '@/lib/auth/session';
import type { VersionedBrief } from './workspaces';

export type JoinedInvitation = {
  scope: 'brief' | 'workspace';
  workspaceId: string;
  briefId: string | null;
};
export type GuestBrief = { id: string; title: string; category: string; role: 'viewer' | 'editor' };

export function invitationInput(value: string): { secret: string; method: 'code' | 'link' } {
  const input = value.trim();
  if (/^https?:\/\//i.test(input)) {
    const url = new URL(input);
    const token = new URLSearchParams(url.hash.slice(1)).get('token');
    if (
      !/\/invitations\/?$/.test(url.pathname) ||
      !token ||
      token.length < 12 ||
      token.length > 128
    )
      throw new Error('Enter a valid BriefReady invitation link.');
    return { secret: token, method: 'link' };
  }
  const code = input.replace(/[\s-]/g, '').toUpperCase();
  if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/.test(code))
    throw new Error('Enter the 16-character invitation code, or paste an invitation link.');
  return { secret: code, method: 'code' };
}

export type BriefRoster = {
  members: { userId: string; name: string; role: string; scope: string }[];
  count: number;
  workspaceId: string;
  canInvite: boolean;
  invitationBlockedReason?: string | null;
};

export const sharingApi = {
  people: (id: string, signal?: AbortSignal) =>
    authorizedRequest((token) =>
      apiRequest<BriefRoster>(`/shared-briefs/${encodeURIComponent(id)}/members`, { token, signal })
    ),
  invite: (
    workspaceId: string,
    briefId: string,
    role: 'viewer' | 'editor',
    method: 'code' | 'link' = 'code'
  ) =>
    authorizedRequest((token) =>
      apiRequest<{ code: string | null; link: string | null }>('/invitations', {
        token,
        method: 'POST',
        body: {
          workspaceId,
          briefId,
          scope: 'brief',
          role,
          method,
          expiresInHours: 24,
        },
      })
    ),
  accept: (value: string) => {
    const body = invitationInput(value);
    return authorizedRequest((token) =>
      apiRequest<JoinedInvitation>('/invitations/accept', { token, method: 'POST', body })
    );
  },
  guestBriefs: (signal?: AbortSignal) =>
    authorizedRequest((token) =>
      apiRequest<GuestBrief[]>('/shared-briefs?guest_only=true', { token, signal })
    ),
  brief: (id: string, signal?: AbortSignal) =>
    authorizedRequest((token) =>
      apiRequest<{ document: VersionedBrief; canEdit: boolean }>(
        `/shared-briefs/${encodeURIComponent(id)}`,
        { token, signal }
      )
    ),
  save: (document: VersionedBrief) =>
    authorizedRequest((token) =>
      apiRequest<VersionedBrief>(`/shared-briefs/${encodeURIComponent(document.id)}`, {
        token,
        method: 'PUT',
        body: { document, expectedVersion: document.version },
      })
    ),
};
