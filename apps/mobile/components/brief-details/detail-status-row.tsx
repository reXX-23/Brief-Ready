import { detailStatuses, type BriefQuestion } from '@repo/core';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';
import { ActionPill } from '@/components/shared/action-pill';

export function DetailStatusRow({
  value,
  onChange,
}: {
  value: NonNullable<BriefQuestion['status']>;
  onChange: (status: NonNullable<BriefQuestion['status']>) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.group}>
      <Text style={styles.label}>Status</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Detail status" style={styles.row}>
        {detailStatuses.map((status) => {
          const selected = value === status.value;
          const tone = colors.tones[status.tone];
          return (
            <ActionPill
              key={status.value}
              label={status.label}
              selected={selected}
              dotColor={tone.dot}
              compact
              accessibilityRole="radio"
              accessibilityLabel={status.label}
              onPress={() => onChange(status.value)}
              style={styles.option}
            />
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    group: {
      gap: 12,
      paddingBottom: 16,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: isDark ? '#3b3d40' : '#d9dcdf',
    },
    label: { fontFamily: fonts.medium, fontSize: 16, color: colors.textSecondary },
    row: { flexDirection: 'row', gap: 7 },
    option: { flex: 1, alignSelf: 'stretch', minHeight: 44 },
  });
