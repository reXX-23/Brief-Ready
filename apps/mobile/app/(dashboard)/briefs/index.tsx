import { briefQuestions, generateId } from "@repo/core";
import type { Brief } from "@repo/core";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Keyboard, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BriefCard } from "@/components/dashboard/BriefCard";
import { DashboardBottomNav, DashboardTopBar } from "@/components/dashboard/DashboardChrome";
import { Icon } from "@/components/icons/Icon";
import { AppKeyboardAvoidingView } from "@/components/layout/KeyboardController";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { AppInput, Button, SegmentedControl } from "@/components/ui";
import { useWorkspace } from "@/store/workspace-store";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

const CATEGORIES = ["Website", "App", "Design", "Campaign"] as const;

export default function BriefsLibraryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { workspace, save } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [view, setView] = useState<"grid" | "compact">("grid");
  const [query, setQuery] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Website");
  const [request, setRequest] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return workspace.briefs;
    return workspace.briefs.filter(
      (brief) =>
        brief.title.toLowerCase().includes(q) ||
        brief.category.toLowerCase().includes(q) ||
        brief.request.toLowerCase().includes(q)
    );
  }, [query, workspace.briefs]);

  function createBlankBrief() {
    const trimmedTitle = title.trim() || "Untitled brief";
    const brief: Brief = {
      id: generateId(),
      title: trimmedTitle,
      request: request.trim(),
      category,
      createdAt: new Date().toISOString(),
      questions: briefQuestions.map((q) => ({ ...q })),
      answers: {},
    };
    if (save({ briefs: [brief, ...workspace.briefs] })) {
      setNewOpen(false);
      setTitle("");
      setRequest("");
      router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`);
    }
  }

  return (
    <SafeScreen edges={["top", "left", "right"]} backgroundColor={colors.background}>
      <DashboardTopBar title="Briefs" />
      <View style={styles.controls}>
        <View style={styles.searchRow}>
          <Icon name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Filter briefs..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          <Pressable onPress={() => setNewOpen(true)} style={styles.newBtn} accessibilityLabel="New brief">
            <Icon name="plus" size={18} color={colors.primaryText} />
            <Text style={styles.newBtnText}>New</Text>
          </Pressable>
        </View>
        <SegmentedControl
          options={[
            { value: "grid", label: "Cards" },
            { value: "compact", label: "Compact" },
          ]}
          value={view}
          onChange={setView}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="brief" size={28} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No matching briefs</Text>
            <Text style={styles.emptySubtitle}>Create a new brief or adjust your search filter.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <BriefCard
            brief={item}
            compact={view === "compact"}
            onDuplicate={(brief) =>
              save({
                briefs: [
                  {
                    ...brief,
                    id: generateId(),
                    title: `${brief.title} (Copy)`,
                    createdAt: new Date().toISOString(),
                  },
                  ...workspace.briefs,
                ],
              })
            }
            onDelete={(brief) => save({ briefs: workspace.briefs.filter((b) => b.id !== brief.id) })}
          />
        )}
      />

      <Modal visible={newOpen} transparent animationType="slide" onRequestClose={() => setNewOpen(false)}>
        <AppKeyboardAvoidingView style={styles.modalBackdrop}>
          <Pressable style={styles.modalDismissArea} onPress={() => Keyboard.dismiss()} accessible={false}>
            <View style={[styles.modalSheet, { paddingBottom: Math.max(20, insets.bottom + 8) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create manual brief</Text>
              <Pressable onPress={() => setNewOpen(false)} hitSlop={8}>
                <Icon name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <AppInput label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Brand Refresh" />
            <View style={styles.catRow}>
              {CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[styles.catChip, category === cat && styles.catChipActive]}
                >
                  <Text style={[styles.catChipText, category === cat && styles.catChipTextActive]}>{cat}</Text>
                </Pressable>
              ))}
            </View>
            <AppInput
              label="Background / request (optional)"
              value={request}
              onChangeText={setRequest}
              placeholder="Any initial context..."
              multiline
              style={styles.multiline}
            />
            <Button label="Create brief" onPress={createBlankBrief} />
            </View>
          </Pressable>
        </AppKeyboardAvoidingView>
      </Modal>
      <DashboardBottomNav />
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  controls: {
    padding: 16,
    gap: 10,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.foreground,
  },
  newBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  newBtnText: {
    color: colors.primaryText,
    fontSize: 13,
    fontWeight: "600",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.foreground,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
  },
  modalBackdrop: {
    backgroundColor: "rgba(0,0,0,0.68)",
    justifyContent: "flex-end",
  },
  modalDismissArea: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    fontFamily: fonts.heading,
    fontSize: 18,
    fontWeight: "600",
    color: colors.foreground,
  },
  catRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  catChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  catChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  catChipTextActive: {
    color: colors.primaryText,
  },
  multiline: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  });
