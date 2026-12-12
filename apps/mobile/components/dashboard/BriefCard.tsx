import { answeredCount } from "@repo/core";
import type { Brief } from "@repo/core";
import { useRouter } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { Pill } from "@/components/ui";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export function BriefCard({
  brief,
  compact = false,
  onDuplicate,
  onDelete,
}: {
  brief: Brief;
  compact?: boolean;
  onDuplicate?: (brief: Brief) => void;
  onDelete?: (brief: Brief) => void;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const count = answeredCount(brief);
  const hasPlan = !!brief.planning;

  function openDefault() {
    if (hasPlan) {
      router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}/plan`);
    } else {
      router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`);
    }
  }

  function openActions() {
    const buttons: { text: string; style?: "default" | "cancel" | "destructive"; onPress?: () => void }[] = [
      {
        text: "Edit brief",
        onPress: () => router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`),
      },
      {
        text: "Preview brief",
        onPress: () => router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}/preview`),
      },
    ];
    if (hasPlan) {
      buttons.unshift({
        text: "Open planning workspace",
        onPress: () => router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}/plan`),
      });
    }
    if (onDuplicate) {
      buttons.push({ text: "Duplicate", onPress: () => onDuplicate(brief) });
    }
    if (onDelete) {
      buttons.push({
        text: "Delete brief",
        style: "destructive",
        onPress: () =>
          Alert.alert("Delete brief?", `"${brief.title}" will be permanently removed.`, [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => onDelete(brief) },
          ]),
      });
    }
    buttons.push({ text: "Cancel", style: "cancel" });
    Alert.alert(brief.title, `${brief.category} brief`, buttons);
  }

  return (
    <Pressable
      onPress={openDefault}
      style={({ pressed }) => [styles.card, compact && styles.cardCompact, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.pills}>
          <Pill tone="blue">{brief.category}</Pill>
          {hasPlan ? (
            <Pill tone="purple" dot>
              {brief.planning?.status === "ready" ? "Plan ready" : "Planning"}
            </Pill>
          ) : null}
        </View>
        <Pressable onPress={openActions} hitSlop={10} accessibilityLabel="Brief actions">
          <Icon name="more" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
      <Text style={styles.title} numberOfLines={compact ? 1 : 2}>
        {brief.title}
      </Text>
      {!compact && brief.request ? (
        <Text style={styles.request} numberOfLines={2}>
          {brief.request}
        </Text>
      ) : null}
      <View style={styles.footer}>
        <Text style={styles.meta}>{count} details added</Text>
        <Text style={styles.meta}>
          {new Date(brief.updatedAt ?? brief.createdAt).toLocaleDateString()}
        </Text>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  cardCompact: {
    paddingVertical: 12,
    gap: 6,
  },
  pressed: {
    opacity: 0.85,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  pills: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    flex: 1,
    gap: 6,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 16,
    fontWeight: "600",
    color: colors.foreground,
  },
  request: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  meta: {
    fontSize: 12,
    color: colors.textMuted,
  },
  });
