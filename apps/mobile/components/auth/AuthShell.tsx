import type { ReactNode } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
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

export function AuthShell({
  children,
  contentContainerStyle,
  innerStyle,
  backgroundColor,
  footer,
}: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
  backgroundColor?: string;
  footer?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <SafeScreen backgroundColor={backgroundColor ?? colors.background} maxWidth={400}>
      <KeyboardAvoidingView
        style={styles.flex}
        // Android already resizes the window; translating it again moves the form twice.
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          automaticallyAdjustKeyboardInsets={false}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.inner, innerStyle]}>
            {children}
          </View>
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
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
  footer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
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
