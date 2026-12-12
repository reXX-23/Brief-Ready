import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { useThemedStyles } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export default function NotFoundScreen() {
  const styles = useThemedStyles(createStyles);
  return (
    <SafeScreen>
      <Stack.Screen options={{ title: "Oops!" }} />
      <View style={styles.container}>
        <Text style={styles.title}>This screen doesn&apos;t exist.</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Go to home screen</Text>
        </Link>
      </View>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      gap: 12,
    },
    title: {
      fontFamily: fonts.heading,
      fontSize: 20,
      fontWeight: "600",
      color: colors.foreground,
    },
    link: {
      paddingVertical: 12,
    },
    linkText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.accent,
    },
  });
