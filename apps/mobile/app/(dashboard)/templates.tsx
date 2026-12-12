import { createTemplateBrief, generateId, templates } from "@repo/core";
import type { Template } from "@repo/core";
import { useRouter } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { DashboardBottomNav, DashboardTopBar } from "@/components/dashboard/DashboardChrome";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { Pill } from "@/components/ui";
import { useWorkspace } from "@/store/workspace-store";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export default function TemplatesScreen() {
  const router = useRouter();
  const { workspace, save } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  function applyTemplate(template: Template) {
    const brief = createTemplateBrief(template, generateId(), new Date().toISOString());
    if (save({ briefs: [brief, ...workspace.briefs] })) {
      router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`);
    }
  }

  return (
    <SafeScreen edges={["top", "left", "right"]} backgroundColor={colors.background}>
      <DashboardTopBar title="Templates" />
      <FlatList
        data={templates}
        keyExtractor={(item) => item.name}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => applyTemplate(item)}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <View style={styles.row}>
              <Pill tone="blue">{item.category}</Pill>
              <Text style={styles.cta}>Use template →</Text>
            </View>
            <Text style={styles.title}>{item.name}</Text>
            <Text style={styles.desc}>{item.description}</Text>
          </Pressable>
        )}
      />
      <DashboardBottomNav />
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  list: {
    padding: 16,
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
  },
  pressed: {
    opacity: 0.85,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cta: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.foreground,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 17,
    fontWeight: "600",
    color: colors.foreground,
  },
  desc: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  });
