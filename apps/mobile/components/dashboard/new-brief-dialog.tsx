import { briefQuestions, generateId, type Brief } from '@repo/core';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppBottomSheet, SheetInput } from '@/components/shared/app-bottom-sheet';
import { useWorkspace } from '@/store/workspace-store';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function NewBriefDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { workspace, save } = useWorkspace();
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(true);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Website');
  const [request, setRequest] = useState('');
  const [error, setError] = useState('');
  const createdId = useRef<string | null>(null);
  function create() {
    if (createdId.current) return;
    const brief: Brief = {
      id: generateId(),
      title: title.trim() || 'Untitled brief',
      category,
      request: request.trim(),
      createdAt: new Date().toISOString(),
      questions: briefQuestions.map((question) => ({ ...question })),
      answers: {},
    };
    if (!save({ briefs: [brief, ...workspace.briefs] })) {
      setError('Your brief could not be saved. Please try again.');
      return;
    }
    createdId.current = brief.id;
    setVisible(false);
  }
  return (
    <AppBottomSheet
      visible={visible}
      title="New brief"
      onClose={onClose}
      actionLabel="Create brief"
      onAction={create}
      onDismiss={() => {
        if (createdId.current)
          router.push(`/(dashboard)/briefs/${encodeURIComponent(createdId.current)}`);
      }}>
      <SheetInput
        label="Name"
        accessibilityLabel="Brief name"
        value={title}
        onChangeText={setTitle}
        placeholder="Untitled brief"
        maxLength={120}
      />
      <View style={styles.categories}>
        {['Website', 'App', 'Design', 'Campaign'].map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: category === item }}
            onPress={() => setCategory(item)}
            style={[styles.chip, category === item && styles.active]}>
            <Text style={[styles.chipText, category === item && styles.activeText]}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <SheetInput
        label="Project context"
        accessibilityLabel="Project context (optional)"
        value={request}
        onChangeText={setRequest}
        placeholder="What are you building?"
        multiline
        maxLength={10000}
        style={styles.context}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </AppBottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    categories: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 16,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    chip: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'transparent' },
    active: { borderBottomColor: colors.foreground },
    chipText: { fontFamily: fonts.medium, fontSize: 15, color: colors.textSecondary },
    activeText: { fontFamily: fonts.semibold, color: colors.foreground },
    context: { minHeight: 240 },
    error: { fontFamily: fonts.medium, fontSize: 15, color: colors.danger },
  });
