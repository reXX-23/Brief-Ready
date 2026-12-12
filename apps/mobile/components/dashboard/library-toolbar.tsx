import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export type LibraryView = 'table' | 'grid' | 'list';
export type LibrarySort = 'recent' | 'oldest' | 'name';
const sorts = [
  { value: 'recent', label: 'Last edited' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name A–Z' },
] as const;

export function LibraryToolbar({
  query,
  onQueryChange,
  sort,
  onSortChange,
  view,
  onViewChange,
  onNew,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  sort: LibrarySort;
  onSortChange: (value: LibrarySort) => void;
  view: LibraryView;
  onViewChange: (value: LibraryView) => void;
  onNew: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [sortOpen, setSortOpen] = useState(false);
  return (
    <View style={styles.toolbar}>
      <View style={styles.search}>
        <Icon name="search" size={17} color={colors.textMuted} />
        <TextInput
          accessibilityLabel="Search briefs"
          placeholder="Search briefs..."
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={onQueryChange}
          style={styles.input}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {!!query && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => onQueryChange('')}
            hitSlop={10}>
            <Icon name="close" size={16} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sort briefs: ${sorts.find((item) => item.value === sort)?.label}`}
          accessibilityState={{ expanded: sortOpen }}
          style={styles.sort}
          onPress={() => setSortOpen(!sortOpen)}>
          <Text style={styles.label}>{sorts.find((item) => item.value === sort)?.label}</Text>
          <Icon name="chevron" size={15} color={colors.foreground} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onNew} style={styles.newButton}>
          <Icon name="plus" size={17} color={colors.primaryText} />
          <Text style={styles.newText}>New brief</Text>
        </Pressable>
        <View style={styles.views} accessibilityRole="tablist" accessibilityLabel="Library view">
          {(['table', 'grid', 'list'] as const).map((item) => (
            <Pressable
              key={item}
              accessibilityRole="tab"
              accessibilityLabel={`${item} view`}
              accessibilityState={{ selected: view === item }}
              onPress={() => onViewChange(item)}
              style={[styles.viewButton, view === item && styles.selected]}>
              <Icon
                name={item}
                size={18}
                color={view === item ? colors.foreground : colors.textMuted}
              />
            </Pressable>
          ))}
        </View>
      </View>
      {sortOpen && (
        <View style={styles.sortOptions}>
          {sorts.map((item) => (
            <Pressable
              key={item.value}
              accessibilityRole="button"
              accessibilityState={{ selected: sort === item.value }}
              style={styles.option}
              onPress={() => {
                onSortChange(item.value);
                setSortOpen(false);
              }}>
              <Text style={styles.label}>{item.label}</Text>
              {sort === item.value && <Icon name="check" size={16} color={colors.foreground} />}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    toolbar: { gap: 12 },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      borderRadius: 100,
      backgroundColor: isDark ? colors.surface : '#ffffff',
      minHeight: 50,
    },
    input: {
      flex: 1,
      minWidth: 0,
      fontFamily: fonts.body,
      fontSize: 16,
      color: colors.foreground,
      paddingVertical: 12,
    },
    row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
    sort: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingHorizontal: 15,
      minHeight: 46,
      borderRadius: 100,
      backgroundColor: isDark ? colors.surface : '#ffffff',
    },
    label: { fontFamily: fonts.body, fontSize: 14, color: colors.foreground },
    newButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      borderRadius: 100,
      paddingHorizontal: 15,
      minHeight: 46,
    },
    newText: { fontFamily: fonts.medium, fontSize: 14, color: colors.primaryText },
    views: {
      marginLeft: 'auto',
      flexDirection: 'row',
      padding: 4,
      gap: 2,
      borderRadius: 100,
      backgroundColor: isDark ? colors.surfaceMuted : '#eeebe6',
    },
    viewButton: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 100,
    },
    selected: { backgroundColor: isDark ? colors.surfaceSubtle : '#ffffff' },
    sortOptions: {
      borderRadius: 16,
      padding: 6,
      backgroundColor: isDark ? colors.surface : '#ffffff',
      borderWidth: 1,
      borderColor: colors.border,
    },
    option: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
    },
  });
