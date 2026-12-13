import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { AppKeyboardAvoidingView } from '@/components/layout/KeyboardController';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export default function SearchScreen() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const hasQuery = !!query.trim();
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workspace.briefs
      .filter(
        (brief) =>
          !q ||
          brief.title.toLowerCase().includes(q) ||
          brief.request.toLowerCase().includes(q) ||
          brief.category.toLowerCase().includes(q)
      )
      .sort(
        (a, b) =>
          (Date.parse(b.updatedAt ?? b.createdAt) || 0) -
          (Date.parse(a.updatedAt ?? a.createdAt) || 0)
      );
  }, [query, workspace.briefs]);

  function clearSearch() {
    setQuery('');
    input.current?.focus();
  }

  return (
    <SafeScreen>
      <AppKeyboardAvoidingView>
        <View style={styles.header}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(dashboard)'))}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
            <Icon name="back" size={22} color={colors.foreground} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.heading}>
            Search
          </Text>
        </View>
        <View style={styles.searchArea}>
          <View style={[styles.searchBox, focused && styles.searchBoxFocused]}>
            <Icon name="search" size={20} color={colors.textSecondary} />
            <TextInput
              ref={input}
              autoFocus
              accessibilityLabel="Search briefs and ideas"
              value={query}
              onChangeText={setQuery}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onSubmitEditing={Keyboard.dismiss}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              placeholder="Search briefs and ideas..."
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            {!!query && (
              <Pressable
                onPress={clearSearch}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={styles.clearButton}>
                <Icon name="close" size={18} color={colors.textSecondary} />
              </Pressable>
            )}
          </View>
        </View>
        <View style={styles.resultsHeader}>
          <Text style={styles.sectionLabel}>{hasQuery ? 'Search results' : 'Recently edited'}</Text>
          <Text accessibilityLiveRegion="polite" style={styles.resultCount}>
            {results.length} {results.length === 1 ? 'brief' : 'briefs'}
          </Text>
        </View>
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          style={styles.resultList}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Icon name={hasQuery ? 'search' : 'brief'} size={28} color={colors.textSecondary} />
              </View>
              <Text style={styles.emptyTitle}>
                {hasQuery ? 'No briefs found' : 'No briefs yet'}
              </Text>
              <Text style={styles.emptyText}>
                {hasQuery
                  ? 'Try a different title, keyword, or category.'
                  : 'Your briefs will appear here when you create one.'}
              </Text>
              {hasQuery && (
                <Pressable
                  onPress={clearSearch}
                  accessibilityRole="button"
                  style={styles.emptyAction}>
                  <Text style={styles.actionText}>Clear search</Text>
                </Pressable>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.title || 'Untitled brief'}, ${item.category}`}
              onPress={() => {
                Keyboard.dismiss();
                router.push(
                  item.planning
                    ? `/(dashboard)/briefs/${encodeURIComponent(item.id)}/plan`
                    : `/(dashboard)/briefs/${encodeURIComponent(item.id)}`
                );
              }}
              style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
              <View style={styles.briefIcon}>
                <Icon name="brief" size={21} color={colors.textSecondary} />
              </View>
              <View style={styles.resultContent}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title || 'Untitled brief'}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {item.category} ·{' '}
                  {new Date(item.updatedAt ?? item.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
                {!!item.request && (
                  <Text style={styles.description} numberOfLines={1}>
                    {item.request}
                  </Text>
                )}
              </View>
              <View style={styles.openIcon}>
                <Icon name="chevron" size={16} color={colors.textMuted} />
              </View>
            </Pressable>
          )}
        />
      </AppKeyboardAvoidingView>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 16,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heading: {
      fontFamily: fonts.semibold,
      fontSize: 28,
      lineHeight: 36,
      letterSpacing: -0.5,
      color: colors.foreground,
    },
    searchArea: { paddingHorizontal: 24, paddingBottom: 24 },
    searchBox: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      paddingLeft: 16,
      paddingRight: 4,
    },
    searchBoxFocused: { borderColor: colors.borderStrong },
    input: {
      flex: 1,
      minWidth: 0,
      minHeight: 50,
      paddingVertical: 12,
      fontSize: 16,
      color: colors.foreground,
      fontFamily: fonts.body,
    },
    clearButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    resultsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingHorizontal: 24,
      paddingBottom: 12,
    },
    sectionLabel: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
    resultCount: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
    resultList: { flex: 1 },
    list: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 24 },
    result: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 18,
      minHeight: 88,
    },
    briefIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resultContent: { flex: 1, minWidth: 0, gap: 5 },
    title: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.foreground },
    meta: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.textSecondary },
    description: {
      fontFamily: fonts.body,
      fontSize: 13,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    openIcon: { transform: [{ rotate: '-90deg' }] },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 56 },
    pressed: { opacity: 0.6 },
    empty: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 40,
      gap: 12,
    },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 20,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    emptyTitle: {
      fontFamily: fonts.semibold,
      fontSize: 20,
      color: colors.foreground,
      textAlign: 'center',
    },
    emptyText: {
      fontFamily: fonts.body,
      fontSize: 15,
      lineHeight: 22,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    emptyAction: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 20,
      borderRadius: 22,
      backgroundColor: colors.surfaceMuted,
      marginTop: 4,
    },
    actionText: { fontFamily: fonts.medium, fontSize: 14, color: colors.foreground },
  });
