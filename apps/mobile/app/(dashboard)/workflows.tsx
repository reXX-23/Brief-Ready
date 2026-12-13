import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { DashboardTopBar } from '@/components/dashboard/DashboardChrome';
import { PageHeading } from '@/components/shared/page-heading';
import { Icon } from '@/components/icons/Icon';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { Button, Pill } from '@/components/ui';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export default function WorkflowsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const backgroundColor = isDark ? colors.background : '#edeef0';
  const styles = useThemedStyles(createStyles);

  return (
    <SafeScreen backgroundColor={backgroundColor}>
      <DashboardTopBar showBrand={false} backgroundColor={backgroundColor} />
      <View style={styles.header}>
        <PageHeading title="Workflows" />
      </View>
      <View style={styles.center}>
        <View style={styles.lockWrap}>
          <Icon name="lock" size={28} color={colors.foreground} />
        </View>
        <Pill tone="amber">Coming soon</Pill>
        <Text style={styles.title}>A smoother way to work is on its way</Text>
        <Text style={styles.subtitle}>
          Workflows are coming soon. Keep creating and refining your project briefs in the meantime.
        </Text>
        <Button label="Back to briefs" onPress={() => router.replace('/(dashboard)/briefs')} />
      </View>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: {
      paddingHorizontal: 16,
      paddingTop: 8,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 32,
      gap: 14,
    },
    lockWrap: {
      width: 64,
      height: 64,
      borderRadius: radii.xl,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontFamily: fonts.heading,
      fontSize: 21,
      fontWeight: '600',
      color: colors.foreground,
      textAlign: 'center',
    },
    subtitle: {
      fontFamily: fonts.medium,
      fontSize: 15,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 23,
    },
  });
