import { createPlanDraft, createTemplateBrief, generateId, templates } from "@repo/core";
import type { Brief, Template } from "@repo/core";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { DashboardTopBar } from "@/components/dashboard/DashboardChrome";
import { Icon } from "@/components/icons/Icon";
import { AppKeyboardAwareScrollView } from "@/components/layout/KeyboardController";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { useWorkspace } from "@/store/workspace-store";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

const CATEGORIES = ["Website", "App", "Design", "Campaign"] as const;

function monogram(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "BR";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0]}${words[1]![0]}`.toUpperCase();
}

function monogramColor(category: string): string {
  switch (category) {
    case "App":
      return "#1d4ed8";
    case "Design":
      return "#7c3aed";
    case "Campaign":
      return "#ea580c";
    default:
      return "#0f766e";
  }
}

export default function DashboardHomeScreen() {
  const router = useRouter();
  const { workspace, profile, save } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [request, setRequest] = useState("");
  const [categoryIndex, setCategoryIndex] = useState(0);
  const [error, setError] = useState("");

  const category = CATEGORIES[categoryIndex] ?? "Website";
  const firstName = profile.name.trim().split(/\s+/)[0] || "there";
  const featuredBrief: Brief | undefined = workspace.briefs[0];

  function cycleCategory() {
    void Haptics.selectionAsync();
    setCategoryIndex((current) => (current + 1) % CATEGORIES.length);
  }

  function handleCreatePlan() {
    const trimmed = request.trim();
    if (!trimmed) return;
    Keyboard.dismiss();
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

  const hasText = !!request.trim();

  return (
    <SafeScreen backgroundColor={colors.background}>
      <DashboardTopBar />
      <AppKeyboardAwareScrollView contentContainerStyle={styles.scroll}>
        <Pressable onPress={Keyboard.dismiss} accessible={false} style={styles.dismissWrap}>
          {/* Personalized Greeting */}
          <View style={styles.greeting}>
            <Text style={styles.greetingLine}>
              Hi {firstName}
              <Text style={styles.greetingDot}>.</Text>
            </Text>
            <Text style={styles.greetingSub}>What will you brief next?</Text>
          </View>

          {/* Base44 Dark Composer Card */}
          <View style={styles.composerCard}>
            <TextInput
              value={request}
              onChangeText={(value) => {
                setRequest(value);
                if (error) setError("");
              }}
              placeholder="Describe the brief you want to create..."
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={10_000}
              style={styles.composerInput}
            />
            <View style={styles.composerToolbar}>
              <Pressable
                onPress={() => void handleUploadSource()}
                accessibilityLabel="Attach text source"
                style={styles.toolSquare}
              >
                <Icon name="plus" size={18} color={colors.foreground} />
              </Pressable>

              <Pressable onPress={cycleCategory} style={styles.toolPill}>
                <Icon name="sparkles" size={15} color={colors.foreground} />
                <Text style={styles.toolLabel}>{category}</Text>
              </Pressable>

              <Pressable
                onPress={() => router.push("/(dashboard)/briefs")}
                style={styles.toolPill}
              >
                <Text style={styles.toolLabel}>Plan</Text>
              </Pressable>

              <Pressable
                onPress={() => router.push("/(dashboard)/templates")}
                accessibilityLabel="Browse templates"
                style={styles.toolSquare}
              >
                <Icon name="templates" size={16} color={colors.foreground} />
              </Pressable>

              <Pressable
                onPress={handleCreatePlan}
                disabled={!hasText}
                accessibilityRole="button"
                accessibilityLabel="Create brief plan"
                style={[styles.submitBtn, hasText && styles.submitActive]}
              >
                <Icon name="arrow" size={18} color={hasText ? colors.primaryText : colors.textMuted} />
              </Pressable>
            </View>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {/* Jump back in Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Jump back in</Text>
              {workspace.briefs.length > 0 ? (
                <Pressable onPress={() => router.push("/(dashboard)/briefs")}>
                  <Text style={styles.seeAll}>All briefs</Text>
                </Pressable>
              ) : null}
            </View>

            {featuredBrief ? (
              <View style={styles.jumpCard}>
                {/* Embedded White Mini-Preview */}
                <View style={styles.miniPreview}>
                  <View style={styles.miniTop}>
                    <View style={styles.miniBadge}>
                      <Text style={styles.miniBadgeText}>{featuredBrief.category}</Text>
                    </View>
                    <Text style={styles.miniDate}>
                      {new Date(featuredBrief.updatedAt ?? featuredBrief.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <Text style={styles.miniTitle} numberOfLines={1}>
                    {featuredBrief.title}
                  </Text>
                  <Text style={styles.miniBody} numberOfLines={3}>
                    {featuredBrief.answers?.overview || featuredBrief.request || "Ready to review and refine."}
                  </Text>
                </View>

                {/* Monogram & Metadata */}
                <View style={styles.jumpMetaRow}>
                  <View style={[styles.monogramBox, { backgroundColor: monogramColor(featuredBrief.category) }]}>
                    <Text style={styles.monogramText}>{monogram(featuredBrief.title)}</Text>
                  </View>
                  <View style={styles.jumpTextCol}>
                    <Text style={styles.jumpTitle} numberOfLines={1}>
                      {featuredBrief.title}
                    </Text>
                    <Text style={styles.jumpSubtitle}>
                      {featuredBrief.planning?.status === "ready" ? "Plan ready" : "Draft"} ·{" "}
                      {featuredBrief.category}
                    </Text>
                  </View>
                </View>

                {/* Crisp White Pill CTA */}
                <Pressable
                  onPress={() =>
                    router.push(
                      featuredBrief.planning
                        ? `/(dashboard)/briefs/${encodeURIComponent(featuredBrief.id)}/plan`
                        : `/(dashboard)/briefs/${encodeURIComponent(featuredBrief.id)}`
                    )
                  }
                  style={({ pressed }) => [styles.continueBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.continueText}>
                    {featuredBrief.planning ? "Continue planning" : "Continue editing"}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No briefs yet</Text>
                <Text style={styles.emptyBody}>
                  Describe your project above or start from a curated template below.
                </Text>
                <Pressable
                  onPress={() => router.push("/(dashboard)/templates")}
                  style={styles.continueBtn}
                >
                  <Text style={styles.continueText}>Browse templates</Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* Starter Templates Strip */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Templates</Text>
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
        </Pressable>
      </AppKeyboardAwareScrollView>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  dismissWrap: {
    gap: 22,
  },
  greeting: {
    alignItems: "center",
    paddingTop: 10,
    gap: 2,
  },
  greetingLine: {
    fontFamily: fonts.heading,
    fontSize: 30,
    color: colors.foreground,
    letterSpacing: -0.6,
    textAlign: "center",
  },
  greetingDot: {
    color: colors.accent,
  },
  greetingSub: {
    fontFamily: fonts.heading,
    fontSize: 28,
    color: colors.foreground,
    letterSpacing: -0.6,
    textAlign: "center",
  },
  composerCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: 14,
    gap: 14,
  },
  composerInput: {
    minHeight: 82,
    maxHeight: 160,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.foreground,
    textAlignVertical: "top",
    lineHeight: 22,
  },
  composerToolbar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  toolSquare: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  toolPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toolLabel: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.foreground,
  },
  submitBtn: {
    marginLeft: "auto",
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surfaceSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  submitActive: {
    backgroundColor: colors.primary,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontFamily: fonts.heading,
    fontSize: 18,
    color: colors.foreground,
  },
  seeAll: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  jumpCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 14,
  },
  miniPreview: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    gap: 8,
    minHeight: 136,
  },
  miniTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  miniBadge: {
    backgroundColor: "#eff8ff",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  miniBadgeText: {
    fontFamily: fonts.heading,
    fontSize: 11,
    color: "#175cd3",
  },
  miniDate: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: "#71717a",
  },
  miniTitle: {
    fontFamily: fonts.heading,
    fontSize: 17,
    color: "#171717",
  },
  miniBody: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: "#52525b",
    lineHeight: 19,
  },
  jumpMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  monogramBox: {
    width: 42,
    height: 42,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  monogramText: {
    fontFamily: fonts.heading,
    fontSize: 14,
    color: "#ffffff",
  },
  jumpTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  jumpTitle: {
    fontFamily: fonts.heading,
    fontSize: 16,
    color: colors.foreground,
  },
  jumpSubtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textSecondary,
  },
  continueBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.85,
  },
  continueText: {
    fontFamily: fonts.heading,
    fontSize: 15,
    color: colors.primaryText,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 12,
  },
  emptyTitle: {
    fontFamily: fonts.heading,
    fontSize: 17,
    color: colors.foreground,
  },
  emptyBody: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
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
    fontFamily: fonts.heading,
    fontSize: 11,
    color: colors.accent,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  templateName: {
    fontFamily: fonts.heading,
    fontSize: 15,
    color: colors.foreground,
  },
  templateDesc: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  });
