import { QueryClientProvider, focusManager, useQuery } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { authErrorMessage, validateCurrentUser } from '@/hooks/use-auth';
import { clearSession, freshSession, restoreSession } from '@/lib/auth/session';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth-store';
import { bindWorkspaceUser, refreshWorkspace, useWorkspace } from '@/store/workspace-store';
import { useSetupStore } from '@/store/setup-store';
import { AuthStatus } from './AuthStatus';

function AuthRuntime({ children }: { children: ReactNode }) {
  const session = useAuthStore((state) => state.session);
  const restored = useAuthStore((state) => state.restored);
  const workspace = useWorkspace();
  const userId = session?.user.id ?? null;
  const bootstrap = useQuery({
    queryKey: ['auth-bootstrap'],
    queryFn: async () => {
      await restoreSession();
      return true;
    },
    enabled: !restored,
    staleTime: 0,
    gcTime: Infinity,
  });

  useQuery({
    queryKey: ['auth-user', userId],
    queryFn: ({ signal }) => validateCurrentUser(signal),
    enabled: restored && !!userId,
    refetchInterval: 5 * 60_000,
  });

  useEffect(() => {
    if (useSetupStore.getState().userId !== userId) useSetupStore.getState().reset();
    void bindWorkspaceUser(userId).then(() => {
      if (userId && useAuthStore.getState().session?.user.id === userId) void refreshWorkspace();
    });
    void queryClient.cancelQueries({
      predicate: (query) =>
        ['account', 'auth-user'].includes(String(query.queryKey[0])) &&
        query.queryKey[1] !== userId,
    });
    queryClient.removeQueries({
      predicate: (query) =>
        ['account', 'auth-user'].includes(String(query.queryKey[0])) &&
        query.queryKey[1] !== userId,
    });
  }, [userId]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    focusManager.setFocused(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', (status) => {
      focusManager.setFocused(status === 'active');
      if (status === 'active' && useAuthStore.getState().session)
        void freshSession().catch(() => {});
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(
      () => {
        void freshSession().catch(() => {});
      },
      Math.max(1000, session.expiresAt - Date.now() - 60_000)
    );
    return () => clearTimeout(timer);
  }, [session]);

  if (!restored && bootstrap.isError)
    return (
      <AuthStatus
        message={authErrorMessage(
          bootstrap.error,
          'Could not restore your session. Please try again.'
        )}
        onRetry={() => {
          void bootstrap.refetch();
        }}
        onSignOut={() => {
          void clearSession().catch(() => Alert.alert('Could not sign out', 'Please try again.'));
        }}
      />
    );
  if (!restored || !workspace.hydrated || workspace.ownerId !== userId) return <AuthStatus />;
  return children;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthRuntime>{children}</AuthRuntime>
    </QueryClientProvider>
  );
}
