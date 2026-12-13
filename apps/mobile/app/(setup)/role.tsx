import { ROLES } from '@repo/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SetupStep } from '@/components/setup/SetupStep';
import { SetupButton } from '@/components/shared/setup-button';
import { fonts, radii } from '@/theme/tokens';
import { useSetupStep } from '@/hooks/use-setup';
import { authErrorMessage } from '@/hooks/use-auth';
import { setupFieldError } from '@/lib/setup';

export default function RoleScreen() {
  const { value: role, update, save, pending } = useSetupStep('role');
  const [error, setError] = useState('');
  const router = useRouter();

  async function submit() {
    if (pending) return;
    const validation = setupFieldError('role', role);
    if (validation) {
      setError(validation);
      return;
    }
    setError('');
    try {
      if (await save()) router.push('/(setup)/workspace');
    } catch (failure) {
      setError(authErrorMessage(failure, 'Could not save your role. Please try again.'));
    }
  }

  return (
    <SetupStep
      title="What's your role?"
      step={3}
      backHref="/(setup)/dob"
      busy={pending}
      footer={
        <SetupButton
          label={pending ? 'Saving...' : 'Continue'}
          onPress={submit}
          disabled={pending || !role}
          accessibilityState={{ busy: pending }}
        />
      }>
      <View style={styles.container}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {ROLES.map((option) => {
            const active = role === option.label;
            return (
              <Pressable
                key={option.label}
                disabled={pending}
                onPress={() => {
                  update(option.label);
                  setError('');
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: active, disabled: pending }}
                style={[styles.pill, active && styles.pillActive]}>
                <Text style={styles.emoji}>{option.emoji}</Text>
                <Text style={[styles.label, active && styles.labelActive]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
      </View>
    </SetupStep>
  );
}

const styles = StyleSheet.create({
  error: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 21,
    color: '#dc2626',
    textAlign: 'center',
  },
  container: {
    gap: 14,
    flexShrink: 1,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#000000',
  },
  pillActive: {
    backgroundColor: '#000000',
    borderColor: '#000000',
  },
  emoji: {
    fontSize: 16,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: '#141413',
  },
  labelActive: {
    color: '#ffffff',
  },
});
