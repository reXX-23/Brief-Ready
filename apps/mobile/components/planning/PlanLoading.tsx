import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { Button } from '@/components/ui';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export function PlanLoading({ onStop }: { onStop: () => void }) {
  const [pulse] = useState(() => new Animated.Value(0.45));
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 850, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Preparing your brief...</Text>
        <Text style={styles.subtitle}>
          Mapping pages, core features, and clarifying questions from your prompt.
        </Text>
      </View>

      <Animated.View style={[styles.shimmerGroup, { opacity: pulse }]}>
        <View style={[styles.bar, { width: '65%', height: 18 }]} />
        <View style={[styles.bar, { width: '100%', height: 48 }]} />
        <View style={[styles.bar, { width: '45%', height: 14, marginTop: 8 }]} />
        <View style={[styles.bar, { width: '100%', height: 60 }]} />
        <View style={[styles.bar, { width: '100%', height: 60 }]} />
      </Animated.View>

      <Button
        label="Stop preparation"
        variant="secondary"
        onPress={onStop}
        icon={<Icon name="stop" size={16} color={colors.foreground} />}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      gap: 18,
    },
    header: {
      gap: 6,
    },
    title: {
      fontFamily: fonts.heading,
      fontSize: 18,
      fontWeight: '600',
      color: colors.foreground,
    },
    subtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    shimmerGroup: {
      gap: 10,
    },
    bar: {
      borderRadius: radii.sm,
      backgroundColor: colors.surfaceSubtle,
    },
  });
