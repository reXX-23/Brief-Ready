import { briefMarkdown, detailStatus, detailTone, getBriefQuestions } from "@repo/core";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { Button, Pill, SegmentedControl } from "@/components/ui";
import { useWorkspace } from "@/store/workspace-store";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export default function BriefPreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { workspace, hydrated } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const brief = workspace.briefs.find((item) => item.id === id);

  if (!hydrated) {
    return (
      <SafeScreen>
        <View style={styles.center}>
          <Text style={styles.muted}>Loading brief preview...</Text>
        </View>
      </SafeScreen>
    );
  }

  if (!brief) {
    return (
      <SafeScreen>
        <View style={styles.center}>
          <Text style={styles.missingTitle}>Brief not found</Text>
          <Button label="Back to briefs" onPress={() => router.replace("/(dashboard)/briefs")} />
        </View>
      </SafeScreen>
    );
  }

  const questions = getBriefQuestions(brief);
  const answers = brief.answers ?? {};
  const filled = questions.filter((q) => answers[q.id]?.trim() || q.attachments?.length);
  const sections = [...new Set(filled.map((q) => q.section))];

  async function exportMarkdown() {
    if (!brief) return;
    try {
      const slug =
        brief.title
          .replace(/[^a-z0-9]+/gi, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 60) || "project";
      const fileUri = `${FileSystem.cacheDirectory ?? ""}${slug}-brief.md`;
      await FileSystem.writeAsStringAsync(fileUri, briefMarkdown(brief));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: "text/markdown", dialogTitle: "Export project brief" });
      } else {
        Alert.alert("Exported", `Saved to ${fileUri}`);
      }
    } catch {
      Alert.alert("Export failed", "Could not export this brief right now.");
    }
  }

  return (
    <SafeScreen edges={["top", "left", "right"]} backgroundColor={colors.background}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.replace("/(dashboard)/briefs")} hitSlop={8} style={styles.iconBtn}>
          <Icon name="back" size={20} color={colors.foreground} />
        </Pressable>
        <SegmentedControl
          options={[
            { value: "edit", label: "Details" },
            { value: "preview", label: "Preview" },
          ]}
          value="preview"
          onChange={(val) => {
            if (val === "edit") {
              router.replace(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`);
            }
          }}
          style={styles.segControl}
        />
        <Pressable onPress={() => void exportMarkdown()} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Export markdown">
          <Icon name="download" size={18} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.docHero}>
          <View style={styles.docLabelRow}>
            <Text style={styles.kicker}>PROJECT BRIEF</Text>
            <Pill tone="blue">{brief.category}</Pill>
          </View>
          <Text style={styles.docTitle}>{brief.title}</Text>
          {brief.request ? <Text style={styles.docBody}>{brief.request}</Text> : null}
        </View>

        {sections.map((section, index) => (
          <View key={section} style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionNum}>{String(index + 1).padStart(2, "0")}</Text>
              <Text style={styles.sectionTitle}>{section}</Text>
            </View>
            {filled
              .filter((q) => q.section === section)
              .map((question) => {
                const status = detailStatus(question, answers[question.id] ?? "");
                const tone = detailTone(question);
                return (
                  <View key={question.id} style={styles.detailItem}>
                    <View style={styles.detailHeader}>
                      <Text style={styles.detailLabel}>{question.label}</Text>
                      <Pill tone={status.tone} dot>
                        {status.label}
                      </Pill>
                    </View>
                    <Pill tone={tone}>{question.pillLabel || question.section}</Pill>
                    {answers[question.id]?.trim() ? (
                      <Text style={styles.detailBody}>{answers[question.id]}</Text>
                    ) : null}
                    {question.attachments?.map((att) =>
                      att.kind === "image" ? (
                        <Image key={att.id} source={{ uri: att.dataUrl }} style={styles.previewImage} resizeMode="cover" />
                      ) : null
                    )}
                  </View>
                );
              })}
          </View>
        ))}

        <Button
          label="Export brief (.md)"
          onPress={() => void exportMarkdown()}
          icon={<Icon name="download" size={17} color={colors.primaryText} />}
        />
      </ScrollView>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  missingTitle: { fontFamily: fonts.heading, fontSize: 20, fontWeight: "600", color: colors.foreground },
  muted: { fontSize: 13, color: colors.textMuted },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  segControl: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  docHero: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 10,
  },
  docLabelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kicker: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: colors.textMuted },
  docTitle: { fontFamily: fonts.heading, fontSize: 24, fontWeight: "600", color: colors.foreground },
  docBody: { fontSize: 15, color: colors.textSecondary, lineHeight: 22 },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
  },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 8 },
  sectionNum: { fontSize: 12, fontWeight: "700", color: colors.accent },
  sectionTitle: { fontFamily: fonts.heading, fontSize: 17, fontWeight: "600", color: colors.foreground },
  detailItem: { gap: 8 },
  detailHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  detailLabel: { fontSize: 15, fontWeight: "600", color: colors.foreground, flex: 1 },
  detailBody: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  previewImage: { width: "100%", height: 180, borderRadius: radii.md, marginTop: 4 },
  });
