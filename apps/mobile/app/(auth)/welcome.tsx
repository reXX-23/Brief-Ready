import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { AuthLogo, AuthShell } from "@/components/auth/AuthShell";
import { ProviderIcon } from "@/components/icons/Icon";
import { Button } from "@/components/shared/button";
import { useThemedStyles } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export default function WelcomeScreen() {
  const router = useRouter();
  const styles = useThemedStyles(createStyles);

  return (
    <AuthShell contentContainerStyle={styles.content}>
      <AuthLogo />
      <Text style={styles.heading}>Sign in to BriefReady</Text>
      <View style={styles.providers}>
        <Button
          icon={<ProviderIcon provider="email" size={24} color="#ffffff" />}
          label="Continue with email"
          onPress={() => router.push("/(auth)/login")}
        />
        <Button
          icon={<ProviderIcon provider="google" size={24} />}
          label="Continue with Google"
          onPress={() => router.push("/(setup)/name")}
        />
        <Button
          icon={<ProviderIcon provider="apple" size={24} color="#ffffff" />}
          label="Continue with Apple"
          onPress={() => router.push("/(setup)/name")}
        />
      </View>
    </AuthShell>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      paddingBottom: 80,
    },
    heading: {
      fontFamily: fonts.heading,
      fontSize: 23,
      color: colors.foreground,
      textAlign: "center",
      letterSpacing: -0.6,
    },
    providers: {
      width: "100%",
      gap: 12,
      marginTop: 28,
    },
  });
