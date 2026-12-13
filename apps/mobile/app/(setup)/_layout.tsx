import { SetupContext } from '@repo/core';
import type { SetupData } from '@repo/core';
import { Redirect, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { useAccountSetup, authErrorMessage } from '@/hooks/use-auth';
import { AuthStatus } from '@/components/auth/AuthStatus';

export default function SetupLayout() {
  const session = useAuthStore((state) => state.session);
  const account = useAccountSetup();
  if (!session) return <Redirect href="/(auth)/welcome" />;
  if (account.isError)
    return (
      <AuthStatus
        message={authErrorMessage(account.error, 'Could not load your account.')}
        onRetry={() => {
          void account.refetch();
        }}
      />
    );
  if (!account.data) return <AuthStatus />;
  if (account.data.completed_at) return <Redirect href="/" />;
  return (
    <SetupContent
      key={session.user.id}
      initialData={{
        name: account.data.name,
        dob: account.data.dob ?? '',
        role: account.data.role ?? '',
        workspace: account.data.workspace ?? '',
      }}
    />
  );
}

function SetupContent({ initialData }: { initialData: SetupData }) {
  const [data, setData] = useState<SetupData>(initialData);

  const value = useMemo(
    () => ({
      data,
      update: (values: Partial<SetupData>) => setData((current) => ({ ...current, ...values })),
    }),
    [data]
  );

  return (
    <SetupContext.Provider value={value}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#ffffff' },
          animation: 'slide_from_right',
        }}
      />
    </SetupContext.Provider>
  );
}
