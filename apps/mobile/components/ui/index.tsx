import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { StyleProp, TextInputProps, ViewStyle } from 'react-native';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors, Tone } from '@/theme/tokens';

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 18,
      paddingVertical: 13,
      borderRadius: radii.pill,
    },
    btnPrimary: {
      backgroundColor: colors.primary,
    },
    btnSecondary: {
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    btnGhost: {
      backgroundColor: 'transparent',
    },
    btnDanger: {
      backgroundColor: colors.dangerSoft,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
    },
    btnDisabled: {
      opacity: 0.4,
    },
    pressed: {
      opacity: 0.85,
    },
    btnText: {
      fontFamily: fonts.heading,
      fontSize: 15,
    },
    btnPrimaryText: {
      color: colors.primaryText,
    },
    btnSecondaryText: {
      color: colors.foreground,
    },
    btnDangerText: {
      color: colors.danger,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radii.pill,
      borderWidth: 1,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    pillText: {
      fontFamily: fonts.medium,
      fontSize: 12,
    },
    segmented: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 4,
      borderRadius: radii.pill,
      gap: 4,
    },
    segmentItem: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: radii.pill,
      alignItems: 'center',
    },
    segmentActive: {
      backgroundColor: colors.surfaceSubtle,
    },
    segmentText: {
      fontFamily: fonts.medium,
      fontSize: 14,
      color: colors.textSecondary,
    },
    segmentActiveText: {
      color: colors.foreground,
      fontFamily: fonts.heading,
    },
    inputGroup: {
      gap: 6,
    },
    inputLabel: {
      fontFamily: fonts.medium,
      fontSize: 13,
      color: colors.textSecondary,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radii.md,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontSize: 16,
      color: colors.foreground,
      fontFamily: fonts.body,
    },
    inputError: {
      borderColor: colors.danger,
    },
    errorText: {
      fontSize: 13,
      color: colors.danger,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
    },
  });

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  icon,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.btnPrimary,
        variant === 'secondary' && styles.btnSecondary,
        variant === 'ghost' && styles.btnGhost,
        variant === 'danger' && styles.btnDanger,
        disabled && styles.btnDisabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}>
      {icon}
      <Text
        style={[
          styles.btnText,
          variant === 'primary' && styles.btnPrimaryText,
          variant === 'secondary' && styles.btnSecondaryText,
          variant === 'ghost' && styles.btnSecondaryText,
          variant === 'danger' && styles.btnDangerText,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Pill({
  children,
  tone = 'neutral',
  dot = false,
  style,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const palette = colors.tones[tone];
  return (
    <View
      style={[styles.pill, { backgroundColor: palette.bg, borderColor: palette.border }, style]}>
      {dot && <View style={[styles.dot, { backgroundColor: palette.dot }]} />}
      <Text style={[styles.pillText, { color: palette.text }]} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.segmented, style]} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segmentItem, active && styles.segmentActive]}>
            <Text style={[styles.segmentText, active && styles.segmentActiveText]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function AppInput({
  label,
  error,
  style,
  ...props
}: TextInputProps & {
  label?: string;
  error?: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.inputGroup}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[styles.input, error ? styles.inputError : null, style]}
        {...props}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useThemedStyles(createStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}
