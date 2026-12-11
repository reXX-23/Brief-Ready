import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuthLogo, AuthShell } from "@/components/auth/AuthShell";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import { Button } from "@/components/ui";
import { useThemedStyles } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export default function OtpScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: 6 }, () => ""));
  const router = useRouter();
  const styles = useThemedStyles(createStyles);
  const isComplete = digits.every((digit) => /^\d$/.test(digit));

  function verifyCode() {
    if (isComplete) {
      router.push("/(setup)/name");
    }
  }

  return (
    <AuthShell>
      <AuthLogo />
      <Text style={styles.heading}>Check your email</Text>
      <Text style={styles.description}>
        Enter your 6-digit sign-in code
        {email ? <Text style={styles.email}>{`\nfor ${email}`}</Text> : null}.
      </Text>
      <View style={styles.form}>
        <OtpCodeInput value={digits} onChange={setDigits} />
        <Button label="Continue to setup" onPress={verifyCode} disabled={!isComplete} />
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
  },
  description: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  email: {
    color: colors.foreground,
    fontWeight: "600",
  },
  form: {
    width: "100%",
    gap: 18,
  },
  backLink: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
    textDecorationLine: "underline",
  },
  });
