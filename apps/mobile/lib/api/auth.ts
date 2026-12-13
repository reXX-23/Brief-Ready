import { apiRequest, ApiError } from './client';

export type AuthUser = {
  id: string;
  email: string | null;
  email_confirmed_at?: string | null;
  created_at?: string | null;
};
export type AuthSession = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  expiresAt: number;
  user: AuthUser;
};
export type CodeResponse = { message: string; test_mode: boolean };

async function sessionRequest(path: string, body: unknown): Promise<AuthSession> {
  const result = await apiRequest<Omit<AuthSession, 'expiresAt'>>(path, { method: 'POST', body });
  if (
    !result ||
    typeof result.access_token !== 'string' ||
    !result.access_token ||
    typeof result.refresh_token !== 'string' ||
    !result.refresh_token ||
    !Number.isFinite(result.expires_in) ||
    result.expires_in <= 0 ||
    typeof result.user?.id !== 'string' ||
    !result.user.id
  ) {
    throw new ApiError(502, 'The server returned an invalid sign-in session.');
  }
  return { ...result, expiresAt: Date.now() + result.expires_in * 1000 };
}

export const authApi = {
  requestCode: (email: string) =>
    apiRequest<CodeResponse>('/auth/request-code', { method: 'POST', body: { email } }),
  verifyEmail: (email: string, token: string) =>
    sessionRequest('/auth/verify-email', { email, token }),
  refresh: (refresh_token: string) => sessionRequest('/auth/refresh', { refresh_token }),
  me: (token: string, signal?: AbortSignal) => apiRequest<AuthUser>('/auth/me', { token, signal }),
  logout: (token: string) => apiRequest<void>('/auth/logout', { method: 'POST', token }),
  deleteAccount: (token: string) =>
    apiRequest<void>('/auth/account', {
      method: 'DELETE',
      token,
      body: { confirmation: 'DELETE' },
    }),
};
