import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { AppKeyboardAvoidingView } from '@/components/layout/KeyboardController';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { fonts } from '@/theme/tokens';

export function SetupStep({
  title,
  step,
  totalSteps = 4,
  backHref,
  children,
  footer,
  busy = false,
  stableKeyboard = false,
  footerStyle,
}: {
  title: string;
  step: number;
  totalSteps?: number;
  backHref?: string;
  children: ReactNode;
  footer?: ReactNode;
  busy?: boolean;
  stableKeyboard?: boolean;
  footerStyle?: StyleProp<ViewStyle>;
}) {
  const router = useRouter();

  return (
    <SafeScreen backgroundColor="#ffffff" maxWidth={400}>
      <StatusBar style="dark" />
      <AppKeyboardAvoidingView automaticOffset nativeBehavior="padding">
        <View style={styles.header}>
          <Pressable
            disabled={busy}
            accessibilityState={{ disabled: busy }}
            onPress={() => {
              Keyboard.dismiss();
              if (backHref) router.replace(backHref as never);
              else router.back();
            }}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={10}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
            <Icon name="back" size={20} color="#141413" />
          </Pressable>
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityLabel="Setup progress"
            accessibilityValue={{ min: 0, max: totalSteps, now: step }}>
            <View style={[styles.progressFill, { width: `${(step / totalSteps) * 100}%` }]} />
          </View>
        </View>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={stableKeyboard ? 'none' : 'on-drag'}
          automaticallyAdjustKeyboardInsets={stableKeyboard ? false : undefined}
          showsVerticalScrollIndicator={false}>
          {stableKeyboard ? (
            <View style={styles.content}>
              <Text style={styles.title}>{title}</Text>
              {children}
            </View>
          ) : (
            <Pressable style={styles.content} onPress={Keyboard.dismiss} accessible={false}>
              <Text style={styles.title}>{title}</Text>
              {children}
            </Pressable>
          )}
        </ScrollView>
        {footer ? (
          <View style={[styles.footer, footerStyle, styles.footerClearance]}>{footer}</View>
        ) : null}
      </AppKeyboardAvoidingView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 24,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f0f0ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  progressTrack: {
    width: '100%',
    height: 2,
    backgroundColor: '#d1d1cc',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#141413',
  },
  scrollContent: {
    flexGrow: 1,
  },
  scroll: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },
  footerClearance: {
    paddingBottom: 48,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 64,
    paddingBottom: 32,
    gap: 40,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 22,
    lineHeight: 28,
    color: '#141413',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
});
