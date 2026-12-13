import type { PlanMessage } from '@repo/core';
import { BottomSheetFlatList, BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function BriefChatContent({
  messages,
  ready,
  busy,
  error,
  onSend,
  onRetry,
  onStop,
}: {
  messages: PlanMessage[];
  ready: boolean;
  busy: boolean;
  error: string;
  onSend: (text: string) => void;
  onRetry: () => void;
  onStop: () => void;
}) {
  const [input, setInput] = useState('');
  const list = useRef<ComponentRef<typeof BottomSheetFlatList>>(null);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  function submit() {
    if (!ready || busy || !input.trim()) return;
    onSend(input.trim());
    setInput('');
  }
  return (
    <View style={styles.container}>
      <BottomSheetFlatList
        ref={list}
        style={styles.messageList}
        data={messages}
        keyExtractor={(item: PlanMessage) => item.id}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListHeaderComponent={
          <View style={styles.divider}>
            <View style={styles.rule} />
            <Text style={styles.caption}>This brief</Text>
            <View style={styles.rule} />
          </View>
        }
        ListEmptyComponent={
          !busy ? (
            <View style={styles.empty}>
              <Icon name="sparkles" size={28} color={colors.accent} />
              <Text style={styles.emptyTitle}>Make it your own.</Text>
              <Text style={styles.emptyText}>
                Ask to add a detail, refine your idea, or simplify the scope.
              </Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }: { item: PlanMessage }) => (
          <View style={item.role === 'user' ? styles.userRow : styles.assistantRow}>
            {item.role === 'assistant' && <Icon name="sparkles" size={18} color={colors.accent} />}
            <View style={item.role === 'user' ? styles.userBubble : styles.assistantBubble}>
              <Text style={styles.message}>{item.text}</Text>
            </View>
          </View>
        )}
        ListFooterComponent={
          <>
            {busy && (
              <View style={styles.thinking} accessibilityLiveRegion="polite">
                <Icon name="sparkles" size={17} color={colors.textMuted} />
                <Text style={styles.caption}>Thinking…</Text>
              </View>
            )}
            {!!error && (
              <View style={styles.error}>
                <Text style={styles.errorText}>{error}</Text>
                <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
                  <Text style={styles.message}>Try again</Text>
                </Pressable>
              </View>
            )}
          </>
        }
      />
      <View style={[styles.composerWrap, { paddingBottom: Math.max(12, insets.bottom) }]}>
        <View style={styles.composer}>
          <BottomSheetTextInput
            accessibilityLabel="Message BriefReady"
            value={input}
            maxLength={4000}
            onChangeText={setInput}
            placeholder={busy ? 'Working on your brief…' : 'Anything else you want?'}
            placeholderTextColor={colors.textMuted}
            editable={ready && !busy}
            multiline
            style={styles.input}
          />
          <View style={styles.tools}>
            <View style={styles.auto}>
              <Icon name="sparkles" size={14} color={colors.textSecondary} />
              <Text style={styles.autoText}>BriefReady AI</Text>
            </View>
            <View style={styles.spacer} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={busy ? 'Stop AI generation' : 'Send message'}
              onPress={busy ? onStop : submit}
              disabled={!busy && (!ready || !input.trim())}
              style={[styles.send, !busy && (!ready || !input.trim()) && styles.disabled]}>
              <Icon name={busy ? 'stop' : 'arrow'} size={20} color={colors.primaryText} />
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    messageList: { flex: 1 },
    messages: { flexGrow: 1, justifyContent: 'flex-end', padding: 20, gap: 20, paddingTop: 28 },
    divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
    rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
    caption: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
    userRow: { alignSelf: 'flex-end', maxWidth: '86%' },
    assistantRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', maxWidth: '96%' },
    userBubble: {
      backgroundColor: colors.surfaceMuted,
      padding: 14,
      borderRadius: 18,
      borderBottomRightRadius: 5,
    },
    assistantBubble: { flexShrink: 1, paddingTop: 1 },
    message: { fontFamily: fonts.semibold, color: colors.foreground, fontSize: 14, lineHeight: 22 },
    thinking: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
    empty: { alignItems: 'center', paddingVertical: 64, gap: 14 },
    emptyTitle: { fontFamily: fonts.semibold, color: colors.foreground, fontSize: 22 },
    emptyText: {
      fontFamily: fonts.semibold,
      fontSize: 14,
      lineHeight: 22,
      color: colors.textMuted,
      textAlign: 'center',
      maxWidth: 260,
    },
    composerWrap: { paddingHorizontal: 12, paddingTop: 8 },
    composer: {
      padding: 12,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    input: {
      fontFamily: fonts.semibold,
      color: colors.foreground,
      fontSize: 15,
      lineHeight: 22,
      minHeight: 48,
      maxHeight: 120,
      padding: 4,
      textAlignVertical: 'top',
    },
    tools: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 },
    auto: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: colors.surfaceMuted,
    },
    autoText: { fontFamily: fonts.semibold, color: colors.textSecondary, fontSize: 12 },
    spacer: { flex: 1 },
    send: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: { opacity: 0.35 },
    error: { gap: 10, padding: 14, borderRadius: 14, backgroundColor: colors.dangerSoft },
    errorText: { fontFamily: fonts.semibold, color: colors.danger, fontSize: 13 },
    retry: { alignSelf: 'flex-start', paddingVertical: 6 },
  });
