import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, lightColors, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

function parseIsoDate(iso: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
    const candidate = new Date(y, m - 1, d);
    if (!Number.isNaN(candidate.getTime())) return candidate;
  }
  return new Date(1998, 0, 1);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const date = parseIsoDate(iso);
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function DatePickerField({
  label,
  value,
  onChange,
  error,
  maximumDate = new Date(),
  minimumDate = new Date(1900, 0, 1),
  placeholder = 'Select date of birth',
  appearance = 'default',
  disabled = false,
}: {
  label?: string;
  value: string;
  onChange: (isoDate: string) => void;
  error?: string;
  maximumDate?: Date;
  minimumDate?: Date;
  placeholder?: string;
  appearance?: 'default' | 'setup';
  disabled?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const colors = appearance === 'setup' ? lightColors : theme.colors;
  const isDark = appearance === 'setup' ? false : theme.isDark;
  const themedStyles = useThemedStyles(createStyles);
  const styles = appearance === 'setup' ? setupStyles : themedStyles;
  const [iosOpen, setIosOpen] = useState(false);
  const [draftDate, setDraftDate] = useState<Date>(() => parseIsoDate(value));

  function openPicker() {
    const initial = parseIsoDate(value);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: initial,
        mode: 'date',
        display: 'default',
        maximumDate,
        minimumDate,
        onChange: (event: DateTimePickerEvent, selected?: Date) => {
          if (event.type === 'set' && selected) {
            onChange(toIsoDate(selected));
          }
        },
      });
      return;
    }

    setDraftDate(initial);
    setIosOpen(true);
  }

  const displayValue = formatDisplayDate(value);

  return (
    <View style={styles.group}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        disabled={disabled}
        accessibilityState={{ disabled }}
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel={label ?? 'Date of birth'}
        style={({ pressed }) => [
          styles.trigger,
          error ? styles.triggerError : null,
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.valueText, !displayValue && styles.placeholder]} numberOfLines={1}>
          {displayValue || placeholder}
        </Text>
        <Icon name="chevron" size={18} color={colors.textSecondary} />
      </Pressable>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {Platform.OS === 'ios' ? (
        <Modal
          visible={iosOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setIosOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setIosOpen(false)}>
            <Pressable
              style={[styles.sheet, { paddingBottom: Math.max(20, insets.bottom + 8) }]}
              onPress={() => {}}>
              <View style={styles.sheetHeader}>
                <Pressable onPress={() => setIosOpen(false)} hitSlop={10}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Text style={styles.sheetTitle}>Date of birth</Text>
                <Pressable
                  onPress={() => {
                    onChange(toIsoDate(draftDate));
                    setIosOpen(false);
                  }}
                  hitSlop={10}>
                  <Text style={styles.doneText}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={draftDate}
                mode="date"
                display="spinner"
                themeVariant={isDark ? 'dark' : 'light'}
                textColor={colors.foreground}
                maximumDate={maximumDate}
                minimumDate={minimumDate}
                onChange={(_event, selected) => {
                  if (selected) setDraftDate(selected);
                }}
              />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    group: {
      gap: 6,
    },
    label: {
      fontFamily: fonts.medium,
      fontSize: 13,
      color: colors.textSecondary,
    },
    trigger: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radii.md,
      paddingHorizontal: 14,
      paddingVertical: 14,
      gap: 10,
    },
    triggerError: {
      borderColor: colors.danger,
    },
    pressed: {
      opacity: 0.85,
    },
    valueText: {
      flex: 1,
      fontFamily: fonts.body,
      fontSize: 16,
      color: colors.foreground,
    },
    placeholder: {
      color: colors.textMuted,
    },
    errorText: {
      fontSize: 13,
      color: colors.danger,
    },
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.68)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      paddingTop: 14,
      paddingHorizontal: 16,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 4,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    sheetTitle: {
      fontFamily: fonts.heading,
      fontSize: 16,
      color: colors.foreground,
    },
    cancelText: {
      fontFamily: fonts.medium,
      fontSize: 15,
      color: colors.textSecondary,
    },
    doneText: {
      fontFamily: fonts.heading,
      fontSize: 15,
      color: colors.accent,
    },
  });

const lightStyles = createStyles(lightColors);
const setupStyles = {
  ...lightStyles,
  ...StyleSheet.create({
    label: {
      ...lightStyles.label,
      fontFamily: fonts.semibold,
      fontSize: 14,
      color: '#000000',
    },
    trigger: {
      ...lightStyles.trigger,
      minHeight: 52,
      borderWidth: 2,
      borderColor: '#000000',
      borderRadius: 10,
      backgroundColor: '#ffffff',
      paddingVertical: 13,
    },
    valueText: {
      ...lightStyles.valueText,
      fontFamily: fonts.semibold,
    },
  }),
};
