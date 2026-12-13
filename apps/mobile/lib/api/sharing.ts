import { apiRequest } from './client';
import { authorizedRequest } from '@/lib/auth/session';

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
  invite: (workspaceId: string, briefId: string, role: 'viewer' | 'editor') =>
    authorizedRequest((token) =>
      apiRequest<{ code: string; link: string | null }>('/invitations', {
        token,
        method: 'POST',
        body: {
          workspaceId,
          briefId,
          scope: 'brief',
          role,
          method: 'code',
          expiresInHours: 24,
        },
      })
    ),
};
