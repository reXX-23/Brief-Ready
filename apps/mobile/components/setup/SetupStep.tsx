import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppKeyboardAvoidingView } from "@/components/layout/KeyboardController";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export function SetupStep({
  title,
  step,
  totalSteps = 4,
  backHref,
  children,
}: {
  title: string;
  step: number;
  totalSteps?: number;
  backHref?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <SafeScreen backgroundColor={colors.background} maxWidth={480}>
      <AppKeyboardAvoidingView>
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              if (backHref) router.replace(backHref as never);
              else router.back();
            }}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={10}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <Icon name="back" size={20} color={colors.foreground} />
          </Pressable>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${(step / totalSteps) * 100}%` }]} />
          </View>
          <Text style={styles.stepText}>
            {step}/{totalSteps}
          </Text>
        </View>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <Pressable style={styles.content} onPress={Keyboard.dismiss} accessible={false}>
            <Text style={styles.title}>{title}</Text>
            {children}
          </Pressable>
        </ScrollView>
      </AppKeyboardAvoidingView>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.7,
  },
  progressTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.surfaceSubtle,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.foreground,
    borderRadius: 3,
  },
  stepText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textMuted,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 24,
    paddingVertical: 24,
    gap: 20,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 28,
    color: colors.foreground,
    letterSpacing: -0.5,
  },
  });
