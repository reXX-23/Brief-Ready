import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ProfileSetupLoader } from '@/components/setup/ProfileSetupLoader';
import { AuthStatus } from '@/components/auth/AuthStatus';
import { authErrorMessage } from '@/hooks/use-auth';
import { useCompleteSetup } from '@/hooks/use-setup';
import { useSetupStore } from '@/store/setup-store';
import { nextSetupRoute, setupFieldError, setupFields } from '@/lib/setup';

export default function CompleteScreen() {
  const data = useSetupStore((state) => state.data);
  const started = useRef(false);
  const { mutate, isError, error } = useCompleteSetup();
  const router = useRouter();
  const complete = setupFields.every((field) => !setupFieldError(field, data[field]));

  useEffect(() => {
    if (!complete || started.current) return;

    started.current = true;
    mutate(data, { onSuccess: () => router.replace('/') });
  }, [complete, data, mutate, router]);

  if (!complete) return <Redirect href={nextSetupRoute(data)} />;
  if (isError)
    return (
      <AuthStatus
        message={authErrorMessage(error, 'Could not save your account setup. Please try again.')}
        onRetry={() => mutate(data, { onSuccess: () => router.replace('/') })}
      />
    );
  return <ProfileSetupLoader />;
}
