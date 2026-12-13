import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SetupStep } from '@/components/setup/SetupStep';
import { SetupInput } from '@/components/setup/SetupInput';
import { SetupButton } from '@/components/shared/setup-button';
import { useSetupStep } from '@/hooks/use-setup';
import { authErrorMessage } from '@/hooks/use-auth';
import { setupFieldError } from '@/lib/setup';

export default function WorkspaceScreen() {
  const { value: workspace, update, save, pending } = useSetupStep('workspace');
  const [error, setError] = useState('');
  const router = useRouter();

  async function submit() {
    if (pending) return;
    const validation = setupFieldError('workspace', workspace);
    if (validation) {
      setError(validation);
      return;
    }
    setError('');
    try {
      if (await save()) router.push('/(setup)/complete');
    } catch (failure) {
      setError(authErrorMessage(failure, 'Could not save your workspace. Please try again.'));
    }
  }

  return (
    <SetupStep
      title="Name your workspace"
      step={4}
      backHref="/(setup)/role"
      busy={pending}
      stableKeyboard
      footerStyle={styles.footer}
      footer={
        <SetupButton
          label={pending ? 'Saving...' : 'Finish setup'}
          onPress={submit}
          disabled={pending || !workspace.trim()}
          accessibilityState={{ busy: pending }}
        />
      }>
      <View style={styles.form}>
        <SetupInput
          label="Workspace name"
          value={workspace}
          editable={!pending}
          onChangeText={(value) => {
            update(value);
            if (error) setError('');
          }}
          placeholder="Studio or team name"
          autoCapitalize="words"
          autoFocus={false}
          returnKeyType="done"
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
