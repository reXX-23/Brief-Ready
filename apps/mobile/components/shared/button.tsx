import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import type { PressableProps } from 'react-native';
import { fonts, radii } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  icon?: ReactNode;
};

export function Button({ label, icon, style, disabled, ...props }: ButtonProps) {
  const { colors, isDark } = useTheme();
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ ...props.accessibilityState, disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        styles.button,
        state.pressed && !disabled && styles.dimmed,
        disabled && { backgroundColor: isDark ? colors.surfaceMuted : '#f0f0f2' },
        typeof style === 'function' ? style(state) : style,
      ]}>
      {icon}
      <Text style={[styles.label, disabled && { color: isDark ? colors.textMuted : '#7b7b84' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: radii.pill,
    backgroundColor: '#000000',
  },
  label: {
    flexShrink: 1,
    fontFamily: fonts.heading,
    fontSize: 17,
    color: '#ffffff',
    textAlign: 'center',
  },
  dimmed: {
    opacity: 0.7,
  },
});
