import type { PlanMessage } from '@repo/core';
import { useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { StickyKeyboardBar } from '@/components/layout/KeyboardController';
import { Button } from '@/components/ui';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

const SUGGESTIONS = [
  'Add a wishlist page',
  'Add product reviews',
  'Simplify for MVP',
  'Remove customer account',
] as const;

export function PlanChat({
  messages,
  ready,
  busy,
  error,
  onSend,
  onRetry,
}: {
  messages: PlanMessage[];
  ready: boolean;
  busy: boolean;
  error: string;
  onSend: (text: string) => void;
  onRetry: () => void;
}) {
  const [input, setInput] = useState('');
  const listRef = useRef<FlatList<PlanMessage>>(null);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  function submit() {
    const trimmed = input.trim();
    if (!trimmed || !ready || busy) return;
    setInput('');
    onSend(trimmed);
  }

  return (
    <View style={styles.container}>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messages}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => (
          <View
            style={[
              styles.bubble,
              item.role === 'user' ? styles.userBubble : styles.assistantBubble,
            ]}>
            <Text
              style={[
                styles.bubbleText,
                item.role === 'user' ? styles.userText : styles.assistantText,
              ]}>
              {item.text}
            </Text>
          </View>
        )}
        ListFooterComponent={
          <>
            {busy ? (
              <View style={[styles.bubble, styles.assistantBubble]}>
                <Text style={styles.assistantText}>Applying your change...</Text>
              </View>
            ) : null}
            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                <Button label="Retry" variant="secondary" onPress={onRetry} />
              </View>
            ) : null}
          </>
        }
      />

      <StickyKeyboardBar style={styles.composerBar}>
        {ready ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.suggestions}
            keyboardShouldPersistTaps="handled">
            {SUGGESTIONS.map((chip) => (
              <Pressable
                key={chip}
                onPress={() => onSend(chip)}
                disabled={busy}
                style={styles.chip}>
                <Text style={styles.chipText}>{chip}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.inputRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={
              ready ? 'Ask to add pages, simplify, or rename...' : 'Wait for plan preparation...'
            }
            placeholderTextColor={colors.textMuted}
            editable={ready && !busy}
            multiline
            style={styles.input}
          />
          <Pressable
            onPress={submit}
            disabled={!ready || busy || !input.trim()}
            style={[styles.sendBtn, (!ready || busy || !input.trim()) && styles.sendDisabled]}>
            <Icon name="arrow" size={18} color={colors.primaryText} />
          </Pressable>
        </View>
      </StickyKeyboardBar>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    messages: { padding: 16, gap: 10 },
    bubble: { maxWidth: '86%', borderRadius: radii.lg, padding: 12 },
    userBubble: { alignSelf: 'flex-end', backgroundColor: colors.primary },
    assistantBubble: {
      alignSelf: 'flex-start',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    bubbleText: { fontSize: 14, lineHeight: 20 },
    userText: { color: colors.primaryText },
    assistantText: { color: colors.foreground },
    errorBox: {
      gap: 8,
      padding: 12,
      backgroundColor: colors.dangerSoft,
      borderRadius: radii.md,
      marginTop: 6,
    },
    errorText: { fontSize: 13, color: colors.danger },
    composerBar: {
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 8,
      paddingHorizontal: 12,
      gap: 8,
    },
    suggestions: { gap: 6 },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radii.pill,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
    inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
    input: {
      flex: 1,
      backgroundColor: colors.surfaceMuted,
      borderRadius: radii.lg,
      paddingHorizontal: 14,
      paddingVertical: 10,
      fontSize: 15,
      color: colors.foreground,
      maxHeight: 110,
    },
    sendBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendDisabled: { opacity: 0.35 },
  });
