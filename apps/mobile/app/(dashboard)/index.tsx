import { createPlanDraft, createTemplateBrief, generateId, templates } from "@repo/core";
import type { Brief, Template } from "@repo/core";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BriefCard } from "@/components/dashboard/BriefCard";
import { DashboardBottomNav, DashboardTopBar } from "@/components/dashboard/DashboardChrome";
import { Icon } from "@/components/icons/Icon";
import { AppKeyboardAwareScrollView } from "@/components/layout/KeyboardController";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { useWorkspace } from "@/store/workspace-store";
import { colors, fonts, radii } from "@/theme/tokens";

const CATEGORIES = ["Website", "App", "Design", "Campaign"] as const;

export default function DashboardHomeScreen() {
  const router = useRouter();
  const { workspace, save } = useWorkspace();
  const [request, setRequest] = useState("");
  const [category, setCategory] = useState<string>("Website");
  const [error, setError] = useState("");

  function handleCreatePlan() {
    const trimmed = request.trim();
    if (!trimmed) return;
    const brief = createPlanDraft(trimmed, category);
    if (!save({ briefs: [brief, ...workspace.briefs] })) {
      setError("Your brief could not be saved. Free up device storage and try again.");
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRequest("");
    setError("");
    router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}/plan`);
  }

  async function handleUploadSource() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/plain", "text/markdown", "text/*"],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > 500_000) {
        setError("Choose a text file smaller than 500 KB.");
        return;
      }
      const text = await FileSystem.readAsStringAsync(asset.uri);
      const saved = save({
        sources: [{ id: generateId(), name: asset.name, text }, ...workspace.sources],
      });
      if (!saved) {
        setError("This source could not be saved.");
        return;
      }
      setRequest((current) => `${current}${current ? "\n\n" : ""}${text}`.slice(0, 10_000));
      setError("");
    } catch {
      setError("We could not read that file. Please try another text file.");
    }
  }

  function applyTemplate(template: Template) {
    const brief = createTemplateBrief(template, generateId(), new Date().toISOString());
    if (!save({ briefs: [brief, ...workspace.briefs] })) {
      setError("Your template could not be saved.");
      return;
    }
    router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`);
  }

  function duplicateBrief(brief: Brief) {
    const copy: Brief = {
      ...brief,
      id: generateId(),
      title: `${brief.title} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    save({ briefs: [copy, ...workspace.briefs] });
  }

  function deleteBrief(brief: Brief) {
    save({ briefs: workspace.briefs.filter((item) => item.id !== brief.id) });
  }

  return (
    <SafeScreen edges={["top", "left", "right"]} backgroundColor={colors.background}>
      <DashboardTopBar />
      <AppKeyboardAwareScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Every project needs a clear brief</Text>
          <Text style={styles.heroSubtitle}>
            Describe your project idea below to build an interactive plan, or start from a template.
          </Text>
        </View>

        <View style={styles.composerCard}>
          <TextInput
            value={request}
            onChangeText={(value) => {
              setRequest(value);
              if (error) setError("");
            }}
            placeholder={`Describe your ${category.toLowerCase()} project. Let's make it clear.`}
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={10_000}
            style={styles.composerInput}
          />
          <View style={styles.composerFooter}>
            <Pressable
              onPress={() => void handleUploadSource()}
              accessibilityLabel="Attach text source"
              style={styles.attachBtn}
            >
              <Icon name="attachment" size={18} color={colors.textSecondary} />
              <Text style={styles.attachLabel}>Add source</Text>
            </Pressable>
            <Pressable
              onPress={handleCreatePlan}
              disabled={!request.trim()}
              accessibilityRole="button"
              accessibilityLabel="Create brief plan"
              style={[styles.submitBtn, !request.trim() && styles.submitDisabled]}
            >
              <Icon name="arrow" size={18} color={colors.primaryText} />
            </Pressable>
          </View>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          {CATEGORIES.map((item) => {
            const active = category === item;
            return (
              <Pressable
                key={item}
                onPress={() => setCategory(item)}
                style={[styles.categoryPill, active && styles.categoryPillActive]}
              >
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{item} brief</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent briefs</Text>
            <Pressable onPress={() => router.push("/(dashboard)/briefs")}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          {workspace.briefs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Icon name="brief" size={26} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No briefs yet</Text>
              <Text style={styles.emptyBody}>Write a prompt above or pick a starter template below.</Text>
            </View>
          ) : (
            <View style={styles.list}>
              {workspace.briefs.slice(0, 4).map((brief) => (
                <BriefCard
                  key={brief.id}
                  brief={brief}
                  onDuplicate={duplicateBrief}
                  onDelete={deleteBrief}
                />
              ))}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Starter templates</Text>
            <Pressable onPress={() => router.push("/(dashboard)/templates")}>
              <Text style={styles.seeAll}>Explore</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateRow}>
            {templates.slice(0, 4).map((template) => (
              <Pressable
                key={template.name}
                onPress={() => applyTemplate(template)}
                style={styles.templateCard}
              >
                <Text style={styles.templateCategory}>{template.category}</Text>
                <Text style={styles.templateName} numberOfLines={2}>
                  {template.name}
                </Text>
                <Text style={styles.templateDesc} numberOfLines={2}>
                  {template.description}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </AppKeyboardAwareScrollView>
      <DashboardBottomNav />
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    gap: 18,
    paddingBottom: 28,
  },
  hero: {
    gap: 6,
    paddingTop: 4,
  },
  heroTitle: {
    fontFamily: fonts.heading,
    fontSize: 24,
    fontWeight: "600",
    color: colors.foreground,
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  composerCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: 14,
    gap: 12,
  },
  composerInput: {
    minHeight: 88,
    maxHeight: 180,
    fontSize: 15,
    color: colors.foreground,
    textAlignVertical: "top",
    lineHeight: 22,
  },
  composerFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  attachBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  attachLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  submitBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  submitDisabled: {
    opacity: 0.35,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
  },
  categoryRow: {
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  categoryTextActive: {
    color: colors.primaryText,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontFamily: fonts.heading,
    fontSize: 17,
    fontWeight: "600",
    color: colors.foreground,
  },
  seeAll: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  list: {
    gap: 10,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.foreground,
  },
  emptyBody: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
  },
  templateRow: {
    gap: 10,
  },
  templateCard: {
    width: 210,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
  },
  templateCategory: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.accent,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  templateName: {
    fontFamily: fonts.heading,
    fontSize: 15,
    fontWeight: "600",
    color: colors.foreground,
  },
  templateDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
});
