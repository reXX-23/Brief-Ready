import { briefQuestions, generateId, type Brief } from '@repo/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons/Icon';
import { AppKeyboardAvoidingView } from '@/components/layout/KeyboardController';
import { AppInput, Button } from '@/components/ui';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function NewBriefDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { workspace, save } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Website');
  const [request, setRequest] = useState('');
  const [error, setError] = useState('');
  function create() {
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
    onClose();
    router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`);
  }
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <AppKeyboardAvoidingView style={styles.backdrop}>
        <Pressable
          style={styles.dismiss}
          accessibilityRole="button"
          accessibilityLabel="Close new brief dialog"
          onPress={onClose}
        />
        <View
          style={[styles.sheet, { paddingBottom: Math.max(20, insets.bottom), maxHeight: '90%' }]}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>
                New brief
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close dialog"
                hitSlop={12}
                onPress={onClose}>
                <Icon name="close" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <Text style={styles.subtitle}>Give your next project a place to start.</Text>
            <AppInput
              label="Brief name"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Shopping app brief"
              maxLength={120}
              autoFocus
            />
            <View style={styles.categories}>
              {['Website', 'App', 'Design', 'Campaign'].map((item) => (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected: category === item }}
                  onPress={() => setCategory(item)}
                  style={[styles.chip, category === item && styles.active]}>
                  <Text
                    style={[styles.chipText, category === item && { color: colors.primaryText }]}>
                    {item}
                  </Text>
                </Pressable>
              ))}
            </View>
            <AppInput
              label="Project context (optional)"
              value={request}
              onChangeText={setRequest}
              placeholder="What are you building?"
              multiline
              maxLength={10000}
            />
            {!!error && (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            )}
            <Button label="Create brief" onPress={create} />
          </ScrollView>
        </View>
      </AppKeyboardAvoidingView>
    </Modal>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: { backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    dismiss: { flex: 1 },
    sheet: {
      backgroundColor: colors.background,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
    },
    content: { gap: 18 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    title: { fontFamily: fonts.heading, fontSize: 23, color: colors.foreground },
    subtitle: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary },
    categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      borderRadius: 100,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    active: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontFamily: fonts.medium, fontSize: 13, color: colors.foreground },
    error: { fontFamily: fonts.body, color: colors.danger },
  });
