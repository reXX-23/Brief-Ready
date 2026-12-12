import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuthLogo, AuthShell } from "@/components/auth/AuthShell";
import { AppInput, Button } from "@/components/ui";
import { useThemedStyles } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export default function EmailLoginScreen() {
  const router = useRouter();
  const styles = useThemedStyles(createStyles);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function continueWithEmail() {
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Enter a valid email address.");
      return;
    }
    setError("");
    router.push({ pathname: "/(auth)/otp", params: { email: trimmed } });
  }

  return (
    <AuthShell>
      <AuthLogo />
      <Text style={styles.heading}>{"What's your\nemail address?"}</Text>
      <View style={styles.form}>
        <AppInput
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (error) setError("");
          }}
          placeholder="Enter your email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={continueWithEmail}
          maxLength={254}
          error={error}
        />
        <Button label="Continue with email" onPress={continueWithEmail} />
      </View>
      <Pressable onPress={() => router.replace("/(auth)/welcome")} hitSlop={8}>
        <Text style={styles.backLink}>Back to sign in</Text>
      </Pressable>
    </AuthShell>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  heading: {
    fontFamily: fonts.heading,
    fontSize: 26,
    fontWeight: "600",
    color: colors.foreground,
    textAlign: "center",
    letterSpacing: -0.4,
    lineHeight: 32,
  },
  form: {
    width: "100%",
    gap: 14,
  },
  backLink: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
    textDecorationLine: "underline",
  },
  });
