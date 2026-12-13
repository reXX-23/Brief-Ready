import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Edge } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';

export type SafeScreenProps = {
  children: ReactNode;
  edges?: readonly Edge[];
  backgroundColor?: string;
  scrollable?: boolean;
  maxWidth?: number;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
};

/**
 * Cross-platform Safe Area container for iOS (notch/Dynamic Island/home indicator)
 * and Android edge-to-edge system bars.
 */
export function SafeScreen({
  children,
  edges = ['top', 'bottom', 'left', 'right'],
  backgroundColor,
  scrollable = false,
  maxWidth = 720,
  style,
  contentContainerStyle,
}: SafeScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const bg = backgroundColor ?? colors.background;

  if (scrollable) {
    return (
      <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: bg }, style]}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(24, insets.bottom + 16) },
            contentContainerStyle,
          ]}>
          <View style={[styles.centered, { maxWidth }]}>{children}</View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: bg }, style]}>
      <View style={[styles.flex, styles.centered, { maxWidth }, contentContainerStyle]}>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  centered: {
    width: '100%',
    alignSelf: 'center',
  },
});
