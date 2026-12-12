import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export type TableColumn<T> = {
  key: string;
  title: string;
  width: number;
  render: (item: T) => ReactNode;
};

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  label,
}: {
  columns: TableColumn<T>[];
  data: T[];
  keyExtractor: (item: T) => string;
  label: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.frame}>
      <ScrollView
        horizontal
        accessibilityLabel={label}
        showsHorizontalScrollIndicator
        nestedScrollEnabled>
        <View>
          <View style={[styles.row, styles.header]}>
            {columns.map((column, index) => (
              <View
                key={column.key}
                style={[
                  styles.cell,
                  { width: column.width },
                  index === columns.length - 1 && styles.lastCell,
                ]}>
                <Text accessibilityRole="header" style={styles.heading}>
                  {column.title}
                </Text>
              </View>
            ))}
          </View>
          {data.map((item, rowIndex) => (
            <View
              key={keyExtractor(item)}
              style={[styles.row, rowIndex < data.length - 1 && styles.divider]}>
              {columns.map((column, index) => (
                <View
                  key={column.key}
                  style={[
                    styles.cell,
                    { width: column.width },
                    index === columns.length - 1 && styles.lastCell,
                  ]}>
                  {column.render(item)}
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    frame: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: isDark ? colors.surface : '#ffffff',
    },
    row: { flexDirection: 'row', minHeight: 68 },
    header: {
      minHeight: 44,
      backgroundColor: isDark ? colors.surfaceMuted : '#faf9f7',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    cell: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      justifyContent: 'center',
      borderRightWidth: 1,
      borderRightColor: colors.border,
    },
    lastCell: { borderRightWidth: 0 },
    divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
    heading: { fontFamily: fonts.medium, fontSize: 14, color: colors.foreground },
  });
