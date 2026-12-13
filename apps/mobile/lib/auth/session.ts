import { authApi, type AuthSession } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { refreshTokenStorage } from './refresh-token-storage';
import { useAuthStore } from '@/store/auth-store';

let revision = 0;
let restoring: Promise<void> | null = null;
let refreshing: Promise<AuthSession> | null = null;
let storageQueue: Promise<unknown> = Promise.resolve();
function persist(operation: () => Promise<void>) {
  const next = storageQueue.then(operation, operation);
  storageQueue = next.catch(() => {});
  return next;
}

export async function establishSession(session: AuthSession) {
  const current = ++revision;
  await persist(() => refreshTokenStorage.set(session.refresh_token));
  if (current !== revision) throw new Error('Sign-in was cancelled.');
  useAuthStore.setState({
    session,
    restored: true,
    pendingEmail: '',
    resendAt: 0,
    testMode: false,
  });
}

export async function clearSession() {
  revision++;
  useAuthStore.setState({
    session: null,
    restored: true,
    pendingEmail: '',
    resendAt: 0,
    testMode: false,
  });
  await persist(() => refreshTokenStorage.remove());
}

export function restoreSession(): Promise<void> {
  if (useAuthStore.getState().restored) return Promise.resolve();
  if (restoring) return restoring;
  const current = revision;
  restoring = (async () => {
    const token = await refreshTokenStorage.get();
    if (current !== revision) return;
    if (!token) {
      useAuthStore.setState({ restored: true });
      return;
    }
    try {
      const session = await authApi.refresh(token);
      if (current === revision) await establishSession(session);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && current === revision) {
        await clearSession();
        return;
      }
      throw error;
    }
  })().finally(() => {
    restoring = null;
  });
  return restoring;
}

export async function freshSession(): Promise<AuthSession> {
  const session = useAuthStore.getState().session;
  if (!session) throw new ApiError(401, 'Please sign in again.');
  if (session.expiresAt > Date.now() + 60_000) return session;
  if (refreshing) return refreshing;
  const current = revision;
  refreshing = (async () => {
    try {
      const updated = await authApi.refresh(session.refresh_token);
      if (current !== revision) throw new ApiError(401, 'Please sign in again.');
      await establishSession(updated);
      return updated;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && current === revision)
        await clearSession();
      throw error;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function authorizedRequest<T>(request: (token: string) => Promise<T>): Promise<T> {
  let session = await freshSession();
  const userId = session.user.id;
  const requireSameAccount = () => {
    if (useAuthStore.getState().session?.user.id !== userId)
      throw new ApiError(401, 'The signed-in account changed. Please try again.');
  };
  try {
    const result = await request(session.access_token);
    requireSameAccount();
    return result;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    requireSameAccount();
    // A server can reject a token before its client-side expiry. Refresh once.
    if (useAuthStore.getState().session?.access_token === session.access_token) {
      useAuthStore.setState({ session: { ...session, expiresAt: 0 } });
    }
    session = await freshSession();
    requireSameAccount();
    try {
      const result = await request(session.access_token);
      requireSameAccount();
      return result;
    } catch (retryError) {
      if (
        retryError instanceof ApiError &&
        retryError.status === 401 &&
        useAuthStore.getState().session?.access_token === session.access_token
      )
        await clearSession();
      throw retryError;
    }
  }
}

export async function signOut() {
  const token = useAuthStore.getState().session?.access_token;
  try {
    if (token) await authApi.logout(token);
  } finally {
    await clearSession();
  }
}
