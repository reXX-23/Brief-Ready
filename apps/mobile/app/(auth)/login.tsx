import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AuthLogo, AuthShell } from "@/components/auth/AuthShell";
import { SetupButton } from "@/components/shared/setup-button";
import { AppInput } from "@/components/ui";
import { fonts } from "@/theme/tokens";

export default function EmailLoginScreen() {
  const router = useRouter();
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
    <AuthShell
      backgroundColor="#ffffff"
      contentContainerStyle={styles.content}
      innerStyle={styles.inner}
      footer={<SetupButton label="Continue" onPress={continueWithEmail} />}
    >
      <StatusBar style="dark" />
      <View style={styles.intro}>
        <AuthLogo />
        <Text style={styles.heading}>{"Let\u2019s start with your email"}</Text>
      </View>
      <View style={styles.form}>
        <Text style={styles.emailLabel}>Email</Text>
        <AppInput
          accessibilityLabel="Email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (error) setError("");
          }}
          style={styles.emailInput}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={continueWithEmail}
          maxLength={254}
          error={error}
        />
      </View>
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
  form: {
    width: "100%",
    gap: 14,
    marginTop: 20,
  },
  emailInput: {
    fontFamily: fonts.semibold,
    backgroundColor: "#ffffff",
    borderColor: "#000000",
    borderWidth: 2,
    borderRadius: 10,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: "#141413",
  },
  emailLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: "#000000",
    marginBottom: -8,
  },
  });
