import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { Alert } from 'react-native';
import { AuthStatus } from '@/components/auth/AuthStatus';
import { authErrorMessage, useSignOut } from '@/hooks/use-auth';
import { useAccountSetup } from '@/hooks/use-setup';
import { nextSetupRoute, setupProfileData } from '@/lib/setup';
import { useAuthStore } from '@/store/auth-store';
import { syncWorkspaceProfile, useWorkspace } from '@/store/workspace-store';

function AccountEntry() {
  const account = useAccountSetup();
  const logout = useSignOut();
  const { profile, onboarded } = useWorkspace();
  const data = account.data;
  const nextProfile = data
    ? {
        name: data.name,
        dob: data.dob ?? '',
        role: data.role ?? '',
        workspace: data.workspace ?? '',
      }
    : null;
  useEffect(() => {
    if (data)
      syncWorkspaceProfile(
        {
          name: data.name,
          dob: data.dob ?? '',
          role: data.role ?? '',
          workspace: data.workspace ?? '',
        },
        !!data.completed_at
      );
  }, [data]);
  if (account.isError)
    return (
      <AuthStatus
        message={authErrorMessage(account.error, 'Could not load your account.')}
        onRetry={() => {
          void account.refetch();
        }}
        onSignOut={() =>
          logout.mutate(undefined, {
            onError: () =>
              Alert.alert('Sign-out notice', 'Could not finish signing out. Please try again.'),
          })
        }
      />
    );
  if (
    !data ||
    JSON.stringify(profile) !== JSON.stringify(nextProfile) ||
    onboarded !== !!data.completed_at
  )
    return <AuthStatus />;
  return (
    <Redirect href={data.completed_at ? '/(dashboard)' : nextSetupRoute(setupProfileData(data))} />
  );
}

export default function Index() {
  const session = useAuthStore((state) => state.session);
  return session ? <AccountEntry /> : <Redirect href="/(auth)/welcome" />;
}
