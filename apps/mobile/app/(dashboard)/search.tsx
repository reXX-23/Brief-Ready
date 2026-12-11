import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { BriefCard } from "@/components/dashboard/BriefCard";
import { Icon } from "@/components/icons/Icon";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { useWorkspace } from "@/store/workspace-store";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export default function SearchScreen() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return workspace.briefs;
    return workspace.briefs.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.request.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [query, workspace.briefs]);

  return (
    <SafeScreen backgroundColor={colors.background}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
          <Icon name="back" size={20} color={colors.foreground} />
        </Pressable>
        <View style={styles.searchBox}>
          <Icon name="search" size={18} color={colors.textMuted} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder="Search briefs and ideas..."
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} hitSlop={8}>
              <Icon name="close" size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No briefs match &ldquo;{query}&rdquo;.</Text>
          </View>
        }
        renderItem={({ item }) => <BriefCard brief={item} compact />}
      />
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
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.foreground,
    fontFamily: fonts.body,
  },
  list: {
    padding: 16,
    gap: 10,
  },
  empty: {
    padding: 32,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  });
