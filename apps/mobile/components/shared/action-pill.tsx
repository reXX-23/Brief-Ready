import { TouchableOpacity } from '@gorhom/bottom-sheet';
import { StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/Icon';
import { fonts } from '@/theme/tokens';

export function ActionPill({
  label,
  onPress,
  selected = false,
  disabled = false,
  icon,
  dotColor,
  compact = false,
  accessibilityLabel,
  accessibilityRole = 'button',
  style,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  icon?: IconName;
  dotColor?: string;
  compact?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'radio';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={onPress}
      disabled={disabled}
      hitSlop={2}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ selected, disabled }}
      style={[
        styles.pill,
        selected && styles.selectedPill,
        compact && styles.compact,
        disabled && styles.disabled,
        style,
      ]}>
      {icon && <Icon name={icon} size={16} color={selected ? '#ffffff' : '#141413'} />}
      {dotColor && <View style={[styles.dot, { backgroundColor: dotColor }]} />}
      <Text style={[styles.label, compact && styles.compactLabel, selected && styles.selected]}>
        {label}
      </Text>
      {selected && <Icon name="check" size={13} color="#ffffff" />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#141413',
    backgroundColor: '#ffffff',
  },
  compact: { paddingHorizontal: 7, gap: 4 },
  label: {
    flexShrink: 1,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#141413',
    textAlign: 'center',
  },
  compactLabel: { fontSize: 13, lineHeight: 18 },
  selectedPill: { backgroundColor: '#000000', borderColor: '#000000' },
  selected: { fontFamily: fonts.semibold, color: '#ffffff' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  disabled: { opacity: 0.4 },
});
