import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export function DrawerWorkspaceCard({ name, onPress }: { name: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Workspace settings for ${name}`}
      style={({ pressed }) => [styles.workspace, pressed && styles.pressed]}>
      <View style={styles.workspaceIcon}>
        <Icon name="grid" size={18} color={colors.accent} />
      </View>
      <View style={styles.details}>
        <Text style={styles.caption}>WORKSPACE</Text>
        <Text style={styles.title} numberOfLines={1}>
          {name}
        </Text>
      </View>
      <Icon name="settings" size={17} color={colors.textSecondary} />
    </Pressable>
  );
}

export function DrawerProfile({ name, onPress }: { name: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length > 1
      ? `${parts[0]![0]}${parts[parts.length - 1]![0]}`
      : parts[0]?.slice(0, 2) || 'BR';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open workspace settings"
      onPress={onPress}
      style={({ pressed }) => [styles.profile, pressed && styles.pressed]}>
      <View style={styles.avatar}>
        <Text style={styles.initials}>{initials.toUpperCase()}</Text>
      </View>
      <View style={styles.details}>
        <Text style={styles.title} numberOfLines={1}>
          {name.trim() || 'Your profile'}
        </Text>
        <Text style={styles.subtitle}>Workspace settings</Text>
      </View>
      <Icon name="settings" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    workspace: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      backgroundColor: isDark ? colors.surface : '#ffffff',
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    workspaceIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    details: { flex: 1, gap: 3 },
    caption: { fontFamily: fonts.medium, fontSize: 10, letterSpacing: 1, color: colors.textMuted },
    title: { fontFamily: fonts.medium, fontSize: 14, color: colors.foreground },
    subtitle: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
    profile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 16,
      paddingHorizontal: 4,
      minHeight: 64,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: isDark ? '#36383c' : '#e9ebef',
      justifyContent: 'center',
      alignItems: 'center',
    },
    initials: { fontFamily: fonts.heading, fontSize: 14, color: colors.foreground },
    pressed: { opacity: 0.65 },
  });
