import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppKeyboardAvoidingView } from "@/components/layout/KeyboardController";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { fonts } from "@/theme/tokens";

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

  return (
    <SafeScreen backgroundColor="#ffffff" maxWidth={400}>
      <StatusBar style="dark" />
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
            <Icon name="back" size={20} color="#141413" />
          </Pressable>
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityLabel="Setup progress"
            accessibilityValue={{ min: 0, max: totalSteps, now: step }}
          >
            <View style={[styles.progressFill, { width: `${(step / totalSteps) * 100}%` }]} />
          </View>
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
    backgroundColor: "#f0f0ee",
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.7,
  },
  progressTrack: {
    width: "100%",
    height: 2,
    backgroundColor: "#d1d1cc",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#141413",
  },
  scrollContent: {
    flexGrow: 1,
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
    color: "#141413",
    letterSpacing: -0.4,
    textAlign: "center",
  },
});
