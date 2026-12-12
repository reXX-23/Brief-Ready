import { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { ClipPath, Defs, LinearGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { fonts } from "@/theme/tokens";

const messages = [
  "Setting up your profile",
  "Preparing your workspace",
  "Getting everything ready",
] as const;

const MESSAGE_DURATION = 2800;
export const PROFILE_SETUP_DURATION = messages.length * MESSAGE_DURATION;
const AnimatedRect = Animated.createAnimatedComponent(Rect);

export function ProfileSetupLoader() {
  const [messageIndex, setMessageIndex] = useState(0);
  const [width, setWidth] = useState(320);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const [slide] = useState(() => new Animated.Value(0));
  const [shimmer] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReducedMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReducedMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setMessageIndex((index) => Math.min(index + 1, messages.length - 1));
    }, MESSAGE_DURATION);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    slide.setValue(0);
    shimmer.setValue(0);
    if (reducedMotion !== false) return;

    const movement = Animated.sequence([
      Animated.timing(slide, {
        toValue: 1,
        duration: 850,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.delay(1450),
      Animated.timing(slide, {
        toValue: 2,
        duration: 500,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    const highlight = Animated.sequence([
      Animated.delay(650),
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1750,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      }),
    ]);
    movement.start();
    highlight.start();
    return () => {
      movement.stop();
      highlight.stop();
    };
  }, [messageIndex, reducedMotion, shimmer, slide]);

  const textProps = {
    x: width / 2,
    y: 32,
    textAnchor: "middle" as const,
    fontFamily: fonts.semibold,
    fontSize: 22,
    letterSpacing: -0.4,
  };

  return (
    <SafeScreen backgroundColor="#ffffff" maxWidth={400}>
      <StatusBar style="dark" />
      <View style={styles.center}>
        <Animated.View
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={messages[messageIndex]}
          accessibilityLiveRegion="polite"
          style={[
            styles.message,
            reducedMotion === false && {
              opacity: slide.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 0] }),
              transform: [{
                translateY: slide.interpolate({ inputRange: [0, 1, 2], outputRange: [-18, 0, 14] }),
              }],
            },
          ]}
        >
          <Svg width="100%" height={48} accessible={false}>
            <Defs>
              <ClipPath id="loaderText">
                <SvgText {...textProps}>{messages[messageIndex]}</SvgText>
              </ClipPath>
              <LinearGradient id="loaderShimmer" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0" stopColor="#ffffff" stopOpacity={0} />
                <Stop offset="0.5" stopColor="#ffffff" stopOpacity={0.65} />
                <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <SvgText {...textProps} fill="#141413">{messages[messageIndex]}</SvgText>
            {reducedMotion === false && (
              <AnimatedRect
                x={shimmer.interpolate({ inputRange: [0, 1], outputRange: [-100, width] })}
                y={0}
                width={100}
                height={48}
                fill="url(#loaderShimmer)"
                clipPath="url(#loaderText)"
              />
            )}
          </Svg>
        </Animated.View>
      </View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  message: {
    width: "100%",
    height: 48,
  },
});
