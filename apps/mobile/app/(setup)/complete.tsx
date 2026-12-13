import { useSetup } from '@repo/core';
import { Redirect, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { PROFILE_SETUP_DURATION, ProfileSetupLoader } from '@/components/setup/ProfileSetupLoader';
import { AuthStatus } from '@/components/auth/AuthStatus';
import { authErrorMessage, useCompleteSetup } from '@/hooks/use-auth';

export default function CompleteScreen() {
  const { data } = useSetup();
  const { mutate, isError, error } = useCompleteSetup();
  const router = useRouter();
  const complete = !!(data.name && data.dob && data.role && data.workspace);

  useEffect(() => {
    if (!complete) return;

    const timeout = setTimeout(() => {
      mutate(data, { onSuccess: () => router.replace('/') });
    }, PROFILE_SETUP_DURATION);

    return () => clearTimeout(timeout);
  }, [complete, data, mutate, router]);

  if (!complete) return <Redirect href="/(setup)/name" />;
  if (isError)
    return (
      <AuthStatus
        message={authErrorMessage(error, 'Could not save your account setup. Please try again.')}
        onRetry={() => mutate(data, { onSuccess: () => router.replace('/') })}
      />
    );
  return <ProfileSetupLoader />;
}
