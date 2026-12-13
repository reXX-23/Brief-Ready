import { useState } from 'react';
import { Alert, Keyboard, Pressable, StyleSheet, Text } from 'react-native';
import { flushWorkspace, useWorkspace } from '@/store/workspace-store';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export function BriefSaveButton({
  disabled = false,
  briefId,
}: {
  disabled?: boolean;
  briefId?: string;
}) {
  const { cloudReady, cloudId, cloudSaving, workspace, canEdit } = useWorkspace();
  const [saving, setSaving] = useState(false);
  const { colors } = useTheme();
  const blocked = disabled || saving || cloudSaving || !cloudReady || !cloudId || !canEdit;
  if (briefId && !workspace.briefs.some((brief) => brief.id === briefId)) return null;
  async function save() {
    if (blocked) return;
    Keyboard.dismiss();
    setSaving(true);
    try {
      // Let focused fields finish their onEndEditing save before flushing the queue.
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      await flushWorkspace();
      Alert.alert('Brief saved', 'Your latest changes are saved to your workspace.');
    } catch (error) {
      Alert.alert(
        'Could not save brief',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Save brief"
      accessibilityState={{ disabled: blocked, busy: saving || cloudSaving }}
      disabled={blocked}
      onPress={save}
      style={[styles.button, { backgroundColor: colors.primary, opacity: blocked ? 0.5 : 1 }]}>
      <Text style={[styles.label, { color: colors.primaryText }]}>
        {saving || cloudSaving ? 'Saving…' : 'Save brief'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: fonts.semibold, fontSize: 12 },
});
