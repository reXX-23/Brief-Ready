import type { Template } from '@repo/core';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

const categoryIcons: Record<string, IconName> = {
  Website: 'globe',
  App: 'templates',
  Design: 'image',
  Campaign: 'sparkles',
};

export function TemplateCard({
  template,
  onPress,
  locked = false,
}: {
  template: Template;
  onPress: () => void;
  locked?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        locked ? `${template.name}, paid template. View plans` : `Use ${template.name} template`
      }
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Icon
            name={categoryIcons[template.category] ?? 'brief'}
            size={25}
            color={colors.foreground}
          />
        </View>
        <View style={styles.category}>
          <Text style={styles.categoryText}>{template.category}</Text>
        </View>
      </View>
      <Text style={styles.title}>{template.name}</Text>
      <Text style={styles.description}>{template.description}</Text>
      <View style={styles.footer}>
        <Text style={styles.note}>{locked ? 'Paid template' : 'Ready to customize'}</Text>
        <View style={styles.action}>
          <Icon name={locked ? 'lock' : 'plus'} size={14} color={colors.primaryText} />
          <Text style={styles.actionText}>{locked ? 'View plans' : 'Use template'}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    card: {
      flex: 1,
      minWidth: 0,
      backgroundColor: isDark ? colors.surface : '#ffffff',
      borderWidth: 1,
      borderColor: isDark ? colors.borderStrong : 'rgba(20,20,19,0.14)',
      borderRadius: 20,
      padding: 20,
      gap: 14,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    icon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceMuted,
    },
    category: {
      borderRadius: 999,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.borderStrong,
    },
    categoryText: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary },
    title: { fontFamily: fonts.semibold, fontSize: 21, lineHeight: 28, color: colors.foreground },
    description: {
      fontFamily: fonts.medium,
      fontSize: 15,
      lineHeight: 23,
      color: colors.textSecondary,
    },
    footer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginTop: 'auto',
      paddingTop: 16,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    note: { fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted },
    action: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 36,
      paddingHorizontal: 12,
      backgroundColor: colors.primary,
      borderRadius: 999,
    },
    actionText: { fontFamily: fonts.medium, fontSize: 12, color: colors.primaryText },
    pressed: { opacity: 0.7 },
  });
