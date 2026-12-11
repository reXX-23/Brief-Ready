import Constants, { ExecutionEnvironment } from "expo-constants";
import type { ReactNode } from "react";
import {
  KeyboardAvoidingView as RNKeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type KeyboardControllerModule = typeof import("react-native-keyboard-controller");

let nativeModule: KeyboardControllerModule | null = null;
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

if (!isExpoGo) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    nativeModule = require("react-native-keyboard-controller") as KeyboardControllerModule;
  } catch {
    nativeModule = null;
  }
}

export function AppKeyboardProvider({ children }: { children: ReactNode }) {
  if (nativeModule?.KeyboardProvider) {
    const NativeProvider = nativeModule.KeyboardProvider;
    return <NativeProvider>{children}</NativeProvider>;
  }
  return <>{children}</>;
}

type AvoidingProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  keyboardVerticalOffset?: number;
};

/**
 * Custom KeyboardAvoidingView: uses react-native-keyboard-controller in dev/prod builds
 * and falls back cleanly to React Native's KeyboardAvoidingView inside Expo Go.
 */
export function AppKeyboardAvoidingView({ children, style, keyboardVerticalOffset = 0 }: AvoidingProps) {
  if (nativeModule?.KeyboardAvoidingView) {
    const NativeAvoiding = nativeModule.KeyboardAvoidingView;
    return (
      <NativeAvoiding
        behavior={Platform.OS === "ios" ? "padding" : "translate-with-padding"}
        keyboardVerticalOffset={keyboardVerticalOffset}
        style={[styles.flex, style]}
      >
        {children}
      </NativeAvoiding>
    );
  }

  return (
    <RNKeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={keyboardVerticalOffset}
      style={[styles.flex, style]}
    >
      {children}
    </RNKeyboardAvoidingView>
  );
}

type AwareScrollProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  bottomOffset?: number;
};

/**
 * ScrollView that keeps focused inputs visible above the keyboard across Expo Go & Dev Builds.
 */
export function AppKeyboardAwareScrollView({
  children,
  style,
  contentContainerStyle,
  bottomOffset = 24,
}: AwareScrollProps) {
  const insets = useSafeAreaInsets();

  if (nativeModule?.KeyboardAwareScrollView) {
    const NativeAwareScroll = nativeModule.KeyboardAwareScrollView;
    return (
      <NativeAwareScroll
        bottomOffset={bottomOffset + insets.bottom}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={[styles.flex, style]}
        contentContainerStyle={contentContainerStyle}
      >
        {children}
      </NativeAwareScroll>
    );
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
      style={[styles.flex, style]}
      contentContainerStyle={contentContainerStyle}
    >
      {children}
    </ScrollView>
  );
}

type StickyBarProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Pins bottom composers (chat input, quick brief prompt) above the software keyboard.
 */
export function StickyKeyboardBar({ children, style }: StickyBarProps) {
  const insets = useSafeAreaInsets();

  if (nativeModule?.KeyboardStickyView) {
    const NativeSticky = nativeModule.KeyboardStickyView;
    return (
      <NativeSticky
        offset={{ closed: 0, opened: Math.max(0, insets.bottom - 8) }}
        style={[styles.sticky, { paddingBottom: Math.max(12, insets.bottom) }, style]}
      >
        {children}
      </NativeSticky>
    );
  }

  return (
    <RNKeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.sticky, { paddingBottom: Math.max(12, insets.bottom) }, style]}>{children}</View>
    </RNKeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  sticky: {
    width: "100%",
  },
});
