import { BottomSheetBackdrop, BottomSheetModal } from '@gorhom/bottom-sheet';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PlanMessage } from '@repo/core';
import { Icon } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';
import { BriefChatContent } from './BriefChatContent';
import { BriefSaveButton } from './BriefSaveButton';

export function BriefChatDock({
  title,
  messages,
  ready,
  busy,
  error,
  onSend,
  onRetry,
  onStop,
}: {
  title: string;
  messages: PlanMessage[];
  ready: boolean;
  busy: boolean;
  error: string;
  onSend: (text: string) => void;
  onRetry: () => void;
  onStop: () => void;
}) {
  const sheet = useRef<BottomSheetModal>(null);
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!open) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      sheet.current?.dismiss();
      return true;
    });
    return () => listener.remove();
  }, [open]);
  return (
    <>
      <View style={styles.dock}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open AI chat"
          accessibilityState={{ expanded: open }}
          onPress={() => sheet.current?.present()}
          style={styles.open}>
          <View style={styles.mark}>
            <Icon name="sparkles" size={20} color={colors.accent} />
          </View>
          <Text style={styles.status}>{busy ? 'Planning…' : 'Ask BriefReady'}</Text>
          <Text style={styles.hint}>Open chat</Text>
          <View style={styles.up}>
            <Icon name="chevron" size={16} color={colors.textMuted} />
          </View>
        </Pressable>
        {busy && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Stop AI generation"
            onPress={onStop}
            style={styles.stop}>
            <Icon name="stop" size={19} color={colors.primaryText} />
          </Pressable>
        )}
      </View>
      <BottomSheetModal
        ref={sheet}
        snapPoints={['96%']}
        enableDynamicSizing={false}
        topInset={insets.top}
        enablePanDownToClose
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        backgroundStyle={styles.sheet}
        handleIndicatorStyle={styles.handle}
        onChange={(index) => setOpen(index >= 0)}
        onDismiss={() => setOpen(false)}
        backdropComponent={(props) => (
          <BottomSheetBackdrop
            {...props}
            appearsOnIndex={0}
            disappearsOnIndex={-1}
            opacity={0.25}
          />
        )}>
        <View style={styles.header}>
          <BriefSaveButton disabled={busy} />
          <Text numberOfLines={1} style={styles.title}>
            {title || 'Untitled brief'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Minimize AI chat"
            onPress={() => sheet.current?.dismiss()}
            style={styles.close}>
            <Icon name="chevron" size={20} color={colors.foreground} />
          </Pressable>
        </View>
        <BriefChatContent
          messages={messages}
          ready={ready}
          busy={busy}
          error={error}
          onSend={onSend}
          onRetry={onRetry}
          onStop={onStop}
        />
      </BottomSheetModal>
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    dock: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 12,
      marginBottom: 8,
      padding: 7,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      boxShadow: '0 3px 10px #0000000c',
    },
    open: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      minHeight: 42,
      paddingHorizontal: 5,
    },
    mark: { width: 26, alignItems: 'center' },
    status: { flex: 1, fontFamily: fonts.semibold, color: colors.foreground, fontSize: 13 },
    hint: { fontFamily: fonts.semibold, color: colors.textMuted, fontSize: 12 },
    up: { transform: [{ rotate: '180deg' }] },
    stop: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
    },
    sheet: {
      backgroundColor: colors.background,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
    },
    handle: { backgroundColor: colors.borderStrong, width: 34, height: 4 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingBottom: 16,
      paddingTop: 4,
      gap: 12,
    },
    headerSpacer: { width: 40 },
    title: {
      flex: 1,
      textAlign: 'center',
      fontFamily: fonts.semibold,
      fontSize: 16,
      color: colors.foreground,
    },
    close: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
  });
