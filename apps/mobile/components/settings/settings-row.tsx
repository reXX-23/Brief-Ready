import { StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '@gorhom/bottom-sheet';
import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function SettingsRow({
  title,
  subtitle,
  icon,
  onPress,
  destructive = false,
  last = false,
  selected = false,
}: {
  title: string;
  subtitle?: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean;
  last?: boolean;
  selected?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const color = destructive ? colors.danger : colors.foreground;
  return (
    <TouchableOpacity
      activeOpacity={0.55}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      onPress={onPress}
      style={[styles.row, !last && styles.divider]}>
      <Icon name={icon} size={21} color={color} />
      <View style={styles.text}>
        <Text style={[styles.title, { color }]}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {selected ? (
        <Icon name="check" size={18} color={color} />
      ) : (
        <View style={styles.chevron}>
          <Icon name="chevron" size={15} color={colors.textMuted} />
        </View>
      )}
    </TouchableOpacity>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingHorizontal: 16,
      paddingVertical: 15,
      minHeight: 62,
    },
    divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    text: { flex: 1, gap: 4 },
    title: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
    subtitle: {
      fontFamily: fonts.semibold,
      fontSize: 12,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    chevron: { transform: [{ rotate: '-90deg' }] },
  });
