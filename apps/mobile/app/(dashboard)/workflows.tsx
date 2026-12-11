import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { Button, Pill } from "@/components/ui";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export default function WorkflowsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <SafeScreen backgroundColor={colors.background}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
          <Icon name="back" size={20} color={colors.foreground} />
        </Pressable>
        <Text style={styles.headerTitle}>Workflows</Text>
        <Pill tone="amber">Coming soon</Pill>
      </View>
      <View style={styles.center}>
        <View style={styles.lockWrap}>
          <Icon name="lock" size={28} color={colors.foreground} />
        </View>
        <Text style={styles.title}>A smoother way to work is on its way</Text>
        <Text style={styles.subtitle}>
          Workflows are coming soon. Keep creating and refining your project briefs in the meantime.
        </Text>
        <Button label="Back to briefs" onPress={() => router.replace("/(dashboard)/briefs")} />
      </View>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: fonts.heading,
    fontSize: 18,
    fontWeight: "600",
    color: colors.foreground,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 14,
  },
  lockWrap: {
    width: 64,
    height: 64,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 21,
    fontWeight: "600",
    color: colors.foreground,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 21,
  },
  });
