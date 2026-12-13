import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SetupStep } from '@/components/setup/SetupStep';
import { SetupInput } from '@/components/setup/SetupInput';
import { SetupButton } from '@/components/shared/setup-button';
import { useSetupStep } from '@/hooks/use-setup';
import { authErrorMessage } from '@/hooks/use-auth';
import { setupFieldError } from '@/lib/setup';

export default function NameScreen() {
  const { value: name, update, save, pending } = useSetupStep('name');
  const [error, setError] = useState('');
  const router = useRouter();

  async function submit() {
    if (pending) return;
    const validation = setupFieldError('name', name);
    if (validation) {
      setError(validation);
      return;
    }
    setError('');
    try {
      if (await save()) router.push('/(setup)/dob');
    } catch (failure) {
      setError(authErrorMessage(failure, 'Could not save your name. Please try again.'));
    }
  }

  return (
    <SetupStep
      title="What's your name?"
      step={1}
      backHref="/(auth)/welcome"
      busy={pending}
      stableKeyboard
      footerStyle={styles.footer}
      footer={
        <SetupButton
          label={pending ? 'Saving...' : 'Continue'}
          onPress={submit}
          disabled={pending || !name.trim()}
          accessibilityState={{ busy: pending }}
        />
      }>
      <View style={styles.form}>
        <SetupInput
          label="Full name"
          value={name}
          editable={!pending}
          onChangeText={(value) => {
            update(value);
            if (error) setError('');
          }}
          placeholder="Your name"
          autoCapitalize="words"
          autoComplete="name"
          autoFocus={false}
          returnKeyType="next"
          onSubmitEditing={submit}
          maxLength={80}
          error={error}
        />
      </View>
    </SetupStep>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingBottom: 16,
  },
  form: {
    gap: 14,
  },
});
