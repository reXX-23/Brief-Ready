import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuthLogo, AuthShell } from "@/components/auth/AuthShell";
import { ProviderIcon } from "@/components/icons/Icon";
import { useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

function ProviderButton({
  provider,
  label,
  onPress,
}: {
  provider: "google" | "email" | "apple";
  label: string;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.providerBtn, pressed && styles.pressed]}
    >
      <ProviderIcon provider={provider} />
      <Text style={styles.providerLabel}>{label}</Text>
    </Pressable>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const styles = useThemedStyles(createStyles);

  return (
    <AuthShell>
      <AuthLogo />
      <Text style={styles.heading}>Sign in to BriefReady</Text>
      <View style={styles.providers}>
        <ProviderButton
          provider="google"
          label="Continue with Google"
          onPress={() => router.push("/(setup)/name")}
        />
        <ProviderButton
          provider="email"
          label="Continue with email"
          onPress={() => router.push("/(auth)/login")}
        />
        <ProviderButton
          provider="apple"
          label="Continue with Apple"
          onPress={() => router.push("/(setup)/name")}
        />
      </View>
      <View style={styles.statusRow}>
        <Text style={styles.statusText}>Already have an account? </Text>
        <Pressable onPress={() => router.push("/(auth)/login")} hitSlop={8}>
          <Text style={styles.loginLink}>Log in</Text>
        </Pressable>
      </View>
    </AuthShell>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  heading: {
    fontFamily: fonts.heading,
    fontSize: 27,
    color: colors.foreground,
    textAlign: "center",
    letterSpacing: -0.6,
  },
  providers: {
    width: "100%",
    gap: 14,
    marginTop: 8,
  },
  providerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  pressed: {
    opacity: 0.8,
  },
  providerLabel: {
    fontFamily: fonts.heading,
    fontSize: 15,
    color: colors.foreground,
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  statusText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  loginLink: {
    fontFamily: fonts.heading,
    fontSize: 14,
    color: colors.foreground,
    textDecorationLine: "underline",
  },
  });
