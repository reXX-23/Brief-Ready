import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export function DrawerItem({
  label,
  icon,
  active = false,
  expanded,
  onPress,
}: {
  label: string;
  icon: IconName;
  active?: boolean;
  expanded?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const color = active ? colors.foreground : colors.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, ...(expanded !== undefined ? { expanded } : {}) }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, active && styles.active, pressed && styles.pressed]}>
      <View style={styles.icon}>
        <Icon name={icon} size={19} color={color} />
      </View>
      <Text style={[styles.label, active && styles.activeLabel]}>{label}</Text>
      {expanded !== undefined ? (
        <View style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}>
          <Icon name="chevron" size={16} color={color} />
        </View>
      ) : null}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    row: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 12,
      borderRadius: radii.md,
    },
    icon: { width: 24, alignItems: 'center' },
    label: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.textSecondary },
    active: { backgroundColor: isDark ? '#36383c' : '#e9ebef' },
    activeLabel: { color: colors.foreground, fontFamily: fonts.heading },
    pressed: { opacity: 0.65 },
  });
