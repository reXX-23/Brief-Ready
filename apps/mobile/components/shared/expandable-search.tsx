import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { BackHandler, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Icon } from '@/components/icons/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export function ExpandableSearch({
  value,
  onChangeText,
  placeholder = 'Search...',
  accessibilityLabel = 'Search',
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const progress = useSharedValue(0);
  const availableWidth = useSharedValue(44);
  const reducedMotion = useReducedMotion();
  const { colors } = useTheme();
  const close = useCallback(() => {
    input.current?.blur();
    setOpen(false);
    onChangeText('');
  }, [onChangeText]);

  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, {
      duration: reducedMotion ? 0 : 240,
      easing: Easing.out(Easing.cubic),
    });
    if (!open) return;
    const timer = setTimeout(() => input.current?.focus(), reducedMotion ? 0 : 180);
    return () => clearTimeout(timer);
  }, [open, progress, reducedMotion]);

  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [open, close]);

  const containerAnimation = useAnimatedStyle(() => ({
    width: 44 + Math.max(0, availableWidth.value - 44) * progress.value,
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      [colors.surfaceMuted, colors.background]
    ),
    borderWidth: StyleSheet.hairlineWidth * progress.value,
  }));
  const revealAnimation = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <View
      style={styles.slot}
      onLayout={(event) => {
        availableWidth.value = event.nativeEvent.layout.width;
      }}>
      <Animated.View
        style={[styles.container, { borderColor: colors.borderStrong }, containerAnimation]}>
        <Pressable
          onPress={() => (open ? input.current?.focus() : setOpen(true))}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ expanded: open }}
          style={styles.iconButton}>
          <Icon name="search" size={21} color={colors.textSecondary} />
        </Pressable>
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          style={[styles.reveal, revealAnimation]}>
          <TextInput
            ref={input}
            accessibilityLabel={accessibilityLabel}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            value={value}
            onChangeText={onChangeText}
            editable={open}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => input.current?.blur()}
            style={[styles.input, { color: colors.foreground }]}
          />
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close search"
            style={styles.iconButton}>
            <Icon name="close" size={18} color={colors.textSecondary} />
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, height: 44, alignItems: 'flex-end' },
  container: { height: 44, borderRadius: 22, overflow: 'hidden' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  reveal: {
    position: 'absolute',
    left: 44,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    paddingVertical: 0,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
});
