import type { ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";
import { AppKeyboardAvoidingView } from "@/components/layout/KeyboardController";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { colors } from "@/theme/tokens";

export function AuthLogo() {
  return (
    <View style={styles.logoWrap}>
      <Image source={require("../../assets/images/logo.png")} style={styles.logo} resizeMode="contain" />
    </View>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <SafeScreen backgroundColor={colors.background} maxWidth={440}>
      <AppKeyboardAvoidingView style={styles.avoiding}>
        <View style={styles.inner}>{children}</View>
      </AppKeyboardAvoidingView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  avoiding: {
    justifyContent: "center",
  },
  inner: {
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: "center",
    gap: 20,
  },
  logoWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  logo: {
    width: 32,
    height: 32,
  },
});
