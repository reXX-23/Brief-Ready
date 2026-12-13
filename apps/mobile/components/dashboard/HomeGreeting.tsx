import { usePathname } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { homeHeadings } from './home-headings';

const MAX_WORDS = Math.max(...homeHeadings.map((heading) => heading.split(' ').length));
const LAST_HEADING_KEY = 'briefready-home-heading-v1';

export function HomeGreeting() {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [headingIndex, setHeadingIndex] = useState<number | null>(null);
  const previousIndex = useRef<number | null>(null);
  const [foreground, setForeground] = useState(
    () => AppState.currentState !== 'background' && AppState.currentState !== 'inactive'
  );
  const [progress] = useState(() => Array.from({ length: MAX_WORDS }, () => new Animated.Value(0)));
  const active = pathname === '/' && foreground;
  const words = headingIndex === null ? [] : homeHeadings[headingIndex].split(' ');
  const travel = 42 * fontScale;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setForeground(state === 'active')
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    async function chooseHeading() {
      const stored =
        previousIndex.current === null
          ? await AsyncStorage.getItem(LAST_HEADING_KEY).catch(() => null)
          : String(previousIndex.current);
      if (cancelled) return;
      const previous = stored === null ? -1 : Number(stored);
      const validPrevious =
        Number.isInteger(previous) && previous >= 0 && previous < homeHeadings.length;
      let next = Math.floor(Math.random() * (homeHeadings.length - (validPrevious ? 1 : 0)));
      if (validPrevious && next >= previous) next++;
      previousIndex.current = next;
      progress.forEach((value) => {
        value.stopAnimation();
        value.setValue(0);
      });
      setHeadingIndex(next);
      void AsyncStorage.setItem(LAST_HEADING_KEY, String(next)).catch(() => {});
    }
    void chooseHeading();
    return () => {
      cancelled = true;
    };
  }, [active, progress]);

  useEffect(() => {
    if (headingIndex === null) return;
    const activeWords = progress.slice(0, homeHeadings[headingIndex].split(' ').length);
    if (reducedMotion) {
      activeWords.forEach((value) => value.setValue(1));
      return;
    }
    activeWords.forEach((value) => value.setValue(0));
    const animation = Animated.stagger(
      80,
      activeWords.map((value) =>
        Animated.timing(value, {
          toValue: 1,
          duration: 600,
          easing: Easing.out(Easing.exp),
          useNativeDriver: true,
        })
      )
    );
    animation.start();
    return () => animation.stop();
  }, [headingIndex, reducedMotion, progress]);

  return (
    <View style={[styles.container, { minHeight: 132 * fontScale }]}>
      {headingIndex !== null && (
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={homeHeadings[headingIndex]}
          style={[styles.line, { columnGap: 7 * fontScale }]}>
          {words.map((word, index) => (
            <View
              key={`${headingIndex}-${index}`}
              style={styles.mask}
              accessible={false}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants">
              <Animated.Text
                style={[
                  styles.word,
                  { color: colors.foreground },
                  {
                    opacity: progress[index].interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, 1],
                      extrapolate: 'clamp',
                    }),
                    transform: [
                      {
                        translateY: progress[index].interpolate({
                          inputRange: [0, 1],
                          outputRange: [travel, 0],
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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', maxWidth: 360, justifyContent: 'center', alignSelf: 'center' },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  mask: { overflow: 'hidden', maxWidth: '100%', paddingVertical: 2 },
  word: {
    fontFamily: fonts.semibold,
    fontSize: 30,
    lineHeight: 40,
    letterSpacing: -0.6,
    textAlign: 'center',
  },
});
