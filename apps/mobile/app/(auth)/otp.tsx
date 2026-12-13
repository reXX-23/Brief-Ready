import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuthLogo, AuthShell } from "@/components/auth/AuthShell";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import { SetupButton } from "@/components/shared/setup-button";
import { fonts } from "@/theme/tokens";

export default function OtpScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: 6 }, () => ""));
  const router = useRouter();
  const isComplete = digits.every((digit) => /^\d$/.test(digit));

  function verifyCode() {
    if (isComplete) {
      router.push("/(setup)/name");
    }
  }

  return (
    <AuthShell
      backgroundColor="#ffffff"
      contentContainerStyle={styles.content}
      innerStyle={styles.inner}
      footer={<SetupButton label="Continue" onPress={verifyCode} disabled={!isComplete} />}
    >
      <StatusBar style="dark" />
      <View style={styles.intro}>
        <AuthLogo />
        <Text style={styles.heading}>Check your email</Text>
        <Text style={styles.description}>
          Enter your 6-digit sign-in code
          {email ? <Text style={styles.email}>{`\nfor ${email}`}</Text> : null}.
        </Text>
      </View>
      <View style={styles.form}>
        <Text style={styles.codeLabel}>Verification code</Text>
        <OtpCodeInput value={digits} onChange={setDigits} />
      </View>
      <Pressable onPress={() => router.replace("/(auth)/login")} hitSlop={8}>
        <Text style={styles.backLink}>Change email address</Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: "flex-start",
  },
  inner: {
    flexGrow: 1,
    paddingTop: 48,
    gap: 20,
  },
  intro: {
    width: "100%",
    alignItems: "center",
    gap: 4,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: 22,
    fontWeight: "600",
    color: "#141413",
    width: "100%",
    textAlign: "center",
    letterSpacing: -0.4,
    lineHeight: 28,
  },
  description: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: "#61615c",
    textAlign: "center",
    lineHeight: 22,
  },
  email: {
    color: "#141413",
    fontFamily: fonts.semibold,
  },
  form: {
    width: "100%",
    gap: 14,
    marginTop: 20,
  },
  codeLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: "#000000",
    marginBottom: -8,
  },
  backLink: {
    fontSize: 14,
    fontFamily: fonts.semibold,
    color: "#61615c",
    textDecorationLine: "underline",
  },
});
