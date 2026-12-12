import { generateId, type Brief } from '@repo/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons/Icon';
import { AppKeyboardAvoidingView } from '@/components/layout/KeyboardController';
import { AppInput, Button } from '@/components/ui';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function BriefActions({ brief }: { brief: Brief }) {
  const router = useRouter();
  const { workspace, save } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'menu' | 'rename' | 'delete' | null>(null);
  const [title, setTitle] = useState(brief.title);
  const [error, setError] = useState('');
  function persist(briefs: Brief[]) {
    if (!save({ briefs })) {
      setError('Your changes could not be saved. Please try again.');
      return;
    }
    setMode(null);
  }
  function navigate(suffix = '') {
    setMode(null);
    router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}${suffix}` as never);
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Modify ${brief.title}`}
        onPress={() => {
          setError('');
          setMode('menu');
        }}
        style={styles.trigger}>
        <Text style={styles.triggerText}>Modify</Text>
        <Icon name="chevron" size={14} color={colors.primaryText} />
      </Pressable>
      <Modal
        visible={mode !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setMode(null)}>
        <AppKeyboardAvoidingView style={styles.backdrop}>
          <Pressable
            style={styles.dismiss}
            accessibilityRole="button"
            accessibilityLabel="Close brief actions"
            onPress={() => setMode(null)}
          />
          <View style={[styles.sheet, { paddingBottom: Math.max(20, insets.bottom) }]}>
            <View style={styles.header}>
              <Text style={styles.title} numberOfLines={2}>
                {mode === 'delete'
                  ? 'Delete brief?'
                  : mode === 'rename'
                    ? 'Rename brief'
                    : brief.title}
              </Text>
              <Pressable
                onPress={() => setMode(null)}
                accessibilityLabel="Close actions"
                accessibilityRole="button"
                hitSlop={12}>
                <Icon name="close" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            {mode === 'menu' && (
              <>
                <Button
                  label={brief.planning ? 'Continue planning' : 'Edit brief'}
                  variant="secondary"
                  onPress={() => navigate(brief.planning ? '/plan' : '')}
                />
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
                        title: `${brief.title} (Copy)`,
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
                <AppInput
                  label="Brief name"
                  value={title}
                  onChangeText={setTitle}
                  maxLength={120}
                  autoFocus
                />
                <Button
                  label="Save name"
                  disabled={!title.trim()}
                  onPress={() =>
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
                    )
                  }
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
          </View>
        </AppKeyboardAvoidingView>
      </Modal>
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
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
    backdrop: { backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    dismiss: { flex: 1 },
    sheet: {
      backgroundColor: colors.background,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      gap: 12,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    title: { flex: 1, fontFamily: fonts.heading, fontSize: 21, color: colors.foreground },
    body: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary },
    error: { fontFamily: fonts.body, color: colors.danger },
  });
