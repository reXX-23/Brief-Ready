import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { AuthLogo, AuthShell } from "@/components/auth/AuthShell";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

function PulsingDot({ delay, reducedMotion }: { delay: number; reducedMotion: boolean }) {
  const [anim] = useState(() => new Animated.Value(0));
  const styles = useThemedStyles(createStyles);

  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, {
          toValue: 1,
          duration: 560,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 560,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.delay(Math.max(0, 320 - delay)),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim, delay, reducedMotion]);

  const opacity = reducedMotion ? 0.65 : anim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
  const translateY = reducedMotion ? 0 : anim.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });

  return <Animated.View style={[styles.dot, { opacity, transform: [{ translateY }] }]} />;
}

export function ProfileSetupLoader() {
  const [spin] = useState(() => new Animated.Value(0));
  const [shimmer] = useState(() => new Animated.Value(0));
  const [reducedMotion, setReducedMotion] = useState(false);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1600,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    spinLoop.start();
    shimmerLoop.start();
    return () => {
      spinLoop.stop();
      shimmerLoop.stop();
    };
  }, [reducedMotion, shimmer, spin]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const headingOpacity = reducedMotion ? 1 : shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] });

  return (
    <AuthShell>
      <AuthLogo />
      <View style={styles.loader} accessibilityRole="progressbar" accessibilityLabel="Setting up your profile">
        <View style={styles.orbit}>
          <Animated.View style={[styles.ring, !reducedMotion && { transform: [{ rotate }] }]} />
          <Svg width={30} height={30} viewBox="0 0 32 32" fill="none">
            <Circle cx={16} cy={11} r={5} stroke={colors.foreground} strokeWidth={1.6} strokeLinecap="round" />
            <Path d="M6 27v-2a10 10 0 0 1 20 0v2" stroke={colors.foreground} strokeWidth={1.6} strokeLinecap="round" />
          </Svg>
        </View>

        <Animated.Text style={[styles.heading, { opacity: headingOpacity }]}>
          Setting up your profile
        </Animated.Text>
        <Text style={styles.description}>Making room for your next big idea.</Text>

        <View style={styles.dots}>
          <PulsingDot delay={0} reducedMotion={reducedMotion} />
          <PulsingDot delay={160} reducedMotion={reducedMotion} />
          <PulsingDot delay={320} reducedMotion={reducedMotion} />
        </View>
      </View>
    </AuthShell>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  loader: {
    marginTop: 18,
    alignItems: "center",
  },
  orbit: {
    position: "relative",
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
  },
  ring: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: colors.border,
    borderTopColor: colors.accent,
    borderRightColor: colors.foreground,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: 25,
    color: colors.foreground,
    lineHeight: 32,
    letterSpacing: -0.7,
    textAlign: "center",
  },
  description: {
    marginTop: 12,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 22,
    textAlign: "center",
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 26,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colors.accent,
  },
  });
