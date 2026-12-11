import { useSetup } from "@repo/core";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { useWorkspace } from "@/store/workspace-store";
import { colors, fonts } from "@/theme/tokens";

export default function CompleteScreen() {
  const { data } = useSetup();
  const { completeOnboarding } = useWorkspace();
  const router = useRouter();
  const complete = !!(data.name && data.dob && data.role && data.workspace);

  useEffect(() => {
    if (!complete) {
      router.replace("/(setup)/name");
      return;
    }

    const timeout = setTimeout(() => {
      completeOnboarding(data);
      router.replace("/(dashboard)");
    }, 2200);

    return () => clearTimeout(timeout);
  }, [complete, completeOnboarding, data, router]);

  if (!complete) return null;

  return (
    <SafeScreen backgroundColor={colors.background}>
      <View style={styles.center}>
        <View style={styles.logoWrap}>
          <Image source={require("../../assets/images/logo.png")} style={styles.logo} resizeMode="contain" />
        </View>
        <ActivityIndicator size="large" color={colors.foreground} />
        <Text style={styles.title}>Setting up {data.workspace}...</Text>
        <Text style={styles.subtitle}>Preparing your briefs, templates, and planning workspace.</Text>
      </View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 14,
  },
  logoWrap: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  logo: {
    width: 36,
    height: 36,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 22,
    fontWeight: "600",
    color: colors.foreground,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
});
