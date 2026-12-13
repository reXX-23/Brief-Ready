import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { AppKeyboardAvoidingView } from '@/components/layout/KeyboardController';
import { AppInput, Button, SegmentedControl } from '@/components/ui';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors, ThemeMode } from '@/theme/tokens';

// Mount only while open so the name is refreshed from the current workspace.
export function WorkspaceSettings({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { workspace, save, resetOnboarding } = useWorkspace();
  const { colors, mode, setMode } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [name, setName] = useState(workspace.name);
  const [error, setError] = useState('');

  function saveSettings() {
    if (!name.trim()) {
      setError('Enter a workspace name.');
      return;
    }
    if (!save({ name: name.trim() })) {
      setError('Your workspace could not be saved. Please try again.');
      return;
    }
    onClose();
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <AppKeyboardAvoidingView automaticOffset>
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close workspace settings"
          />
          <View style={styles.card}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
              <View style={styles.header}>
                <Text style={styles.title}>Workspace settings</Text>
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close workspace settings"
                  style={styles.close}>
                  <Icon name="close" size={20} color={colors.textSecondary} />
                </Pressable>
              </View>
              <AppInput
                label="Workspace name"
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  setError('');
                }}
                placeholder="My workspace"
                maxLength={80}
              />
              <Text style={styles.label}>Appearance</Text>
              <SegmentedControl<ThemeMode>
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'dark', label: 'Black' },
                  { value: 'light', label: 'White' },
                ]}
                value={mode}
                onChange={setMode}
              />
              {error ? (
                <Text style={styles.error} accessibilityRole="alert">
                  {error}
                </Text>
              ) : null}
              <Button label="Save changes" onPress={saveSettings} />
              <Button
                label="Sign out / Reset onboarding"
                variant="danger"
                onPress={() => {
                  onClose();
                  resetOnboarding();
                  router.replace('/(auth)/welcome');
                }}
              />
            </ScrollView>
          </View>
        </View>
      </AppKeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(15,18,24,0.38)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    card: {
      width: '100%',
      maxWidth: 440,
      maxHeight: '90%',
      borderRadius: radii.xl,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    content: { padding: 20, gap: 14 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    title: { flex: 1, fontFamily: fonts.heading, fontSize: 19, color: colors.foreground },
    close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    label: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary },
    error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  });
