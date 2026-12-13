import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { fonts } from '@/theme/tokens';

const messages = [
  'Setting up your profile',
  'Preparing your workspace',
  'Getting everything ready',
] as const;

const ENTER_DURATION = 600;
const ENTER_STAGGER = 80;
const READ_DURATION = 1400;
const EXIT_DURATION = 420;
const EXIT_STAGGER = 45;
const MAX_WORDS = Math.max(...messages.map((message) => message.split(' ').length));

export function ProfileSetupLoader() {
  const [messageIndex, setMessageIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const [progress] = useState(() => Array.from({ length: MAX_WORDS }, () => new Animated.Value(0)));
  const { fontScale } = useWindowDimensions();
  const words = messages[messageIndex].split(' ');
  const travel = 36 * fontScale;

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReducedMotion(enabled);
      })
      .catch(() => {
        if (mounted) setReducedMotion(true);
      });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReducedMotion
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reducedMotion === null) return;
    const lastMessage = messageIndex === messages.length - 1;
    const activeWords = progress.slice(0, messages[messageIndex].split(' ').length);
    if (reducedMotion) {
      activeWords.forEach((value) => value.setValue(1));
      if (lastMessage) return;
      const timer = setTimeout(() => setMessageIndex((index) => index + 1), 2800);
      return () => clearTimeout(timer);
    }

    activeWords.forEach((value) => value.setValue(0));
    const enter = Animated.stagger(
      ENTER_STAGGER,
      activeWords.map((value) =>
        Animated.timing(value, {
          toValue: 1,
          duration: ENTER_DURATION,
          easing: Easing.out(Easing.exp),
          useNativeDriver: true,
        })
      )
    );
    // Keep the last message readable while the backend is still working.
    const animation = lastMessage
      ? enter
      : Animated.sequence([
          enter,
          Animated.delay(READ_DURATION),
          Animated.stagger(
            EXIT_STAGGER,
            activeWords.map((value) =>
              Animated.timing(value, {
                toValue: 2,
                duration: EXIT_DURATION,
                easing: Easing.in(Easing.cubic),
                useNativeDriver: true,
              })
            )
          ),
        ]);
    animation.start(({ finished }) => {
      if (finished && !lastMessage) setMessageIndex((index) => index + 1);
    });
    return () => animation.stop();
  }, [messageIndex, progress, reducedMotion]);

  return (
    <SafeScreen backgroundColor="#ffffff" maxWidth={400}>
      <StatusBar style="dark" />
      <View style={styles.center}>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={messages[messageIndex]}
          accessibilityLiveRegion="polite"
          style={[styles.message, { columnGap: 6 * fontScale }]}>
          {words.map((word, index) => (
            <View
              key={`${messageIndex}-${index}`}
              style={styles.wordMask}
              accessible={false}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants">
              <Animated.Text
                style={[
                  styles.word,
                  reducedMotion !== true && {
                    opacity: progress[index].interpolate({
                      inputRange: [0, 1, 2],
                      outputRange: [0, 1, 0],
                      extrapolate: 'clamp',
                    }),
                    transform: [
                      {
                        translateY: progress[index].interpolate({
                          inputRange: [0, 1, 2],
                          outputRange: [travel, 0, -travel],
                          extrapolate: 'clamp',
                        }),
                      },
                    ],
                  },
                ]}>
                {word}
              </Animated.Text>
            </View>
          ))}
        </View>
      </View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  message: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  wordMask: { overflow: 'hidden', paddingVertical: 2 },
  word: {
    fontFamily: fonts.semibold,
    fontSize: 22,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: '#141413',
  },
});
