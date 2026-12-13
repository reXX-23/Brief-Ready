import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, ScrollView, StyleSheet, View } from 'react-native';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';

export function PlanLoading() {
  const [pulse] = useState(() => new Animated.Value(0.45));
  const styles = useThemedStyles(createStyles);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 850, useNativeDriver: true }),
      ])
    );
    let disposed = false;
    const updateMotion = (reduce: boolean) => {
      loop.stop();
      if (reduce) pulse.setValue(0.7);
      else if (!disposed) loop.start();
    };
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!disposed) updateMotion(reduce);
    });
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', updateMotion);
    return () => {
      disposed = true;
      loop.stop();
      listener.remove();
    };
  }, [pulse]);

  return (
    <ScrollView
      style={styles.card}
      contentContainerStyle={styles.content}
      accessible
      accessibilityLabel="Building your brief"
      accessibilityState={{ busy: true }}>
      <Animated.View
        style={[styles.shimmerGroup, { opacity: pulse }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <View style={[styles.bar, { width: '64%', height: 32 }]} />
        <View style={[styles.bar, { width: '94%', height: 13 }]} />
        <View style={[styles.bar, { width: '74%', height: 13 }]} />
        {[1, 2, 3].map((section) => (
          <View key={section} style={styles.section}>
            <View style={[styles.bar, { width: '42%', height: 20 }]} />
            <View style={styles.table}>
              {[0, 1, 2].map((row) => (
                <View key={row} style={styles.row}>
                  <View style={[styles.bar, { flex: 1.6, height: row === 0 ? 10 : 16 }]} />
                  <View style={[styles.bar, { flex: 1, height: row === 0 ? 10 : 16 }]} />
                  <View style={[styles.bar, { width: 48, height: row === 0 ? 10 : 24 }]} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </Animated.View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    content: { padding: 22, paddingTop: 32, paddingBottom: 40 },
    section: { gap: 16, marginTop: 24 },
    table: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 54,
      padding: 12,
      gap: 16,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    shimmerGroup: {
      gap: 10,
    },
    bar: {
      borderRadius: 4,
      backgroundColor: colors.surfaceSubtle,
    },
  });
