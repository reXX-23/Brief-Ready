import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { authErrorMessage } from '@/hooks/use-auth';
import { useAccountSetup } from '@/hooks/use-setup';
import { useSetupStore } from '@/store/setup-store';
import { AuthStatus } from '@/components/auth/AuthStatus';

export default function SetupLayout() {
  const session = useAuthStore((state) => state.session);
  const account = useAccountSetup();
  const draftOwner = useSetupStore((state) => state.userId);
  const receive = useSetupStore((state) => state.receive);
  useEffect(() => {
    if (account.data && account.data.user_id === session?.user.id) receive(account.data);
  }, [account.data, session?.user.id, receive]);
  if (!session) return <Redirect href="/(auth)/welcome" />;
  if (account.isError && !account.data)
    return (
      <AuthStatus
        message={authErrorMessage(account.error, 'Could not load your account.')}
        onRetry={() => {
          void account.refetch();
        }}
      />
    );
  if (!account.data || draftOwner !== session.user.id) return <AuthStatus />;
  if (account.data.completed_at) return <Redirect href="/" />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#ffffff' },
        animation: 'slide_from_right',
      }}
    />
  );
}
