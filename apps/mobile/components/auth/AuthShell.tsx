import type { ReactNode } from "react";
import { Image, Keyboard, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AppKeyboardAvoidingView } from "@/components/layout/KeyboardController";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { useTheme } from "@/theme/ThemeProvider";

export function AuthLogo() {
  return (
    <View style={styles.logoFrame} accessibilityLabel="BriefReady">
      <Image
        source={require("../../assets/images/brief-ready-logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />
    </View>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <SafeScreen backgroundColor={colors.background} maxWidth={400}>
      <AppKeyboardAvoidingView>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <Pressable style={styles.inner} onPress={Keyboard.dismiss} accessible={false}>
            {children}
          </Pressable>
        </ScrollView>
      </AppKeyboardAvoidingView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  inner: {
    width: "100%",
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: "center",
    gap: 20,
  },
  logoFrame: {
    width: 44,
    height: 44,
    borderRadius: 6,
    overflow: "hidden",
    position: "relative",
    marginBottom: 8,
  },
  logo: {
    position: "absolute",
    width: 358,
    height: 71.4,
    left: -8,
    top: -8.7,
  },
});
