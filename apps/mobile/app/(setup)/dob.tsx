import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SetupStep } from '@/components/setup/SetupStep';
import { SetupButton } from '@/components/shared/setup-button';
import { DatePickerField } from '@/components/ui/DatePickerField';
import { useSetupStep } from '@/hooks/use-setup';
import { authErrorMessage } from '@/hooks/use-auth';
import { isValidSetupDob, setupFieldError } from '@/lib/setup';

export default function DobScreen() {
  const { value: dob, update, save, pending } = useSetupStep('dob');
  const [error, setError] = useState('');
  const router = useRouter();

  async function submit() {
    if (pending) return;
    const validation = setupFieldError('dob', dob);
    if (validation) {
      setError(validation);
      return;
    }
    setError('');
    try {
      if (await save()) router.push('/(setup)/role');
    } catch (failure) {
      setError(authErrorMessage(failure, 'Could not save your date of birth. Please try again.'));
    }
  }

  return (
    <SetupStep
      title="When's your birthday?"
      step={2}
      backHref="/(setup)/name"
      busy={pending}
      footer={
        <SetupButton
          label={pending ? 'Saving...' : 'Continue'}
          onPress={submit}
          disabled={pending || !isValidSetupDob(dob)}
          accessibilityState={{ busy: pending }}
        />
      }>
      <View style={styles.form}>
        <DatePickerField
          appearance="setup"
          label="Date of birth"
          value={dob}
          disabled={pending}
          onChange={(value) => {
            update(value);
            if (error) setError('');
          }}
          error={error}
        />
      </View>
    </SetupStep>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 14,
  },
});
