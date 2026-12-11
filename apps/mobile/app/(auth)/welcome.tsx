import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuthLogo, AuthShell } from "@/components/auth/AuthShell";
import { ProviderIcon } from "@/components/icons/Icon";
import { fonts, radii } from "@/theme/tokens";

function ProviderButton({
  provider,
  label,
  onPress,
}: {
  provider: "google" | "email" | "apple";
  label: string;
  onPress: () => void;
}) {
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

const styles = StyleSheet.create({
  heading: {
    fontFamily: fonts.heading,
    fontSize: 27,
    color: "#20201f",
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
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#d5d2dc",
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
    color: "#343240",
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
    color: "#96949c",
  },
  loginLink: {
    fontFamily: fonts.heading,
    fontSize: 14,
    color: "#343240",
    textDecorationLine: "underline",
  },
});
