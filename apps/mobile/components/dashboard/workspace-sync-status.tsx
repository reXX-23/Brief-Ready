import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme } from '@/theme/ThemeProvider';

export function WorkspaceSyncStatus() {
  const { cloudLoading, cloudSaving, cloudError, cloudConflict, reloadSavedCopy, refresh } =
    useWorkspace();
  const { colors } = useTheme();
  if (!cloudLoading && !cloudSaving && !cloudError) return null;
  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      {(cloudLoading || cloudSaving) && <ActivityIndicator size="small" color={colors.primary} />}
      <Text
        accessibilityRole={cloudError ? 'alert' : undefined}
        style={[styles.message, { color: cloudError ? colors.danger : colors.textSecondary }]}>
        {cloudError || (cloudLoading ? 'Fetching your briefs…' : 'Saving changes…')}
      </Text>
      {!!cloudError && (
        <Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.retry}>
          <Text style={{ color: colors.primary }}>Retry</Text>
        </Pressable>
      )}
      {cloudConflict && (
        <Pressable
          accessibilityRole="button"
          style={styles.retry}
          onPress={() =>
            Alert.alert(
              'Reload saved copy?',
              'This replaces your unsaved edits with the latest brief from the server.',
              [
                { text: 'Keep edits', style: 'cancel' },
                { text: 'Reload', style: 'destructive', onPress: reloadSavedCopy },
              ]
            )
          }>
          <Text style={{ color: colors.primary }}>Reload</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  message: { flex: 1, fontSize: 13, lineHeight: 19 },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
});
