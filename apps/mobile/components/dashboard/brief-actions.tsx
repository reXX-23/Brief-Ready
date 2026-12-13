import { generateId, type Brief } from '@repo/core';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { AppBottomSheet, SheetInput } from '@/components/shared/app-bottom-sheet';
import { Button } from '@/components/ui';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function BriefActions({ brief, compact = false }: { brief: Brief; compact?: boolean }) {
  const router = useRouter();
  const { workspace, save, cloudLoading, cloudError } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const afterDismiss = useRef<(() => void) | null>(null);
  const [mode, setMode] = useState<'menu' | 'rename' | 'delete' | null>(null);
  const [title, setTitle] = useState(brief.title);
  const [error, setError] = useState('');
  function persist(briefs: Brief[]) {
    if (!save({ briefs })) {
      setError(
        cloudLoading
          ? 'Your briefs are refreshing. Wait a moment, then try again.'
          : cloudError ||
              'Your workspace has not loaded yet. Close this sheet and retry loading your briefs.'
      );
      return;
    }
    setMode(null);
  }
  function navigate(suffix = '') {
    afterDismiss.current = () =>
      router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}${suffix}` as never);
    setMode(null);
  }
  function renameBrief() {
    if (!title.trim()) return;
    persist(
      workspace.briefs.map((item) =>
        item.id === brief.id
          ? {
              ...item,
              title: title.trim(),
              updatedAt: new Date().toISOString(),
              ...(item.planning?.plan
                ? {
                    planning: {
                      ...item.planning,
                      plan: { ...item.planning.plan, name: title.trim() },
                    },
                  }
                : {}),
            }
          : item
      )
    );
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Modify ${brief.title}`}
        hitSlop={compact ? 5 : undefined}
        onPress={() => {
          setError('');
          setMode('menu');
        }}
        style={compact ? styles.compactTrigger : styles.trigger}>
        {compact ? (
          <Icon name="more" size={18} color={colors.textSecondary} />
        ) : (
          <>
            <Text style={styles.triggerText}>Modify</Text>
            <Icon name="chevron" size={14} color={colors.primaryText} />
          </>
        )}
      </Pressable>
      <AppBottomSheet
        size="compact"
        visible={mode !== null}
        title={
          mode === 'delete' ? 'Delete brief?' : mode === 'rename' ? 'Rename brief' : brief.title
        }
        onClose={() => setMode(null)}
        onAction={mode === 'rename' ? renameBrief : undefined}
        actionLabel="Save name"
        actionDisabled={!title.trim()}
        onDismiss={() => {
          const action = afterDismiss.current;
          afterDismiss.current = null;
          action?.();
        }}>
        {mode === 'menu' && (
          <>
            <Button label="Edit brief" variant="secondary" onPress={() => navigate()} />
            <Button
              label="Preview brief"
              variant="secondary"
              onPress={() => navigate('/preview')}
            />
            <Button
              label="Rename"
              variant="secondary"
              onPress={() => {
                setTitle(brief.title);
                setMode('rename');
              }}
            />
            <Button
              label="Duplicate"
              variant="secondary"
              onPress={() => {
                const now = new Date().toISOString();
                persist([
                  {
                    ...brief,
                    id: generateId(),
                    title: `${brief.title.slice(0, 153)} (Copy)`,
                    createdAt: now,
                    updatedAt: now,
                  },
                  ...workspace.briefs,
                ]);
              }}
            />
            <Button label="Delete brief" variant="danger" onPress={() => setMode('delete')} />
          </>
        )}
        {mode === 'rename' && (
          <>
            <SheetInput
              label="Brief name"
              value={title}
              onChangeText={setTitle}
              maxLength={120}
              autoFocus
            />
          </>
        )}
        {mode === 'delete' && (
          <>
            <Text style={styles.body}>“{brief.title}” will be permanently removed.</Text>
            <Button
              label="Delete brief"
              variant="danger"
              onPress={() => persist(workspace.briefs.filter((item) => item.id !== brief.id))}
            />
            <Button label="Cancel" variant="secondary" onPress={() => setMode(null)} />
          </>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
      </AppBottomSheet>
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    compactTrigger: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 17,
    },
    trigger: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      borderRadius: 7,
      backgroundColor: colors.primary,
      paddingHorizontal: 13,
      minHeight: 44,
      alignSelf: 'flex-start',
    },
    triggerText: { fontFamily: fonts.medium, fontSize: 14, color: colors.primaryText },
    body: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 25, color: colors.textSecondary },
    error: { fontFamily: fonts.medium, color: colors.danger },
  });
