import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { briefQuestions, generateId } from '@repo/core';
import type { Brief } from '@repo/core';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthLogo } from '@/components/auth/AuthShell';
import { Icon } from '@/components/icons/Icon';
import { SetupButton } from '@/components/shared/setup-button';
import { useWorkspace } from '@/store/workspace-store';
import { fonts } from '@/theme/tokens';

function Backdrop(props: BottomSheetBackdropProps) {
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      pressBehavior="close"
    />
  );
}

export function WelcomeSheet() {
  const sheet = useRef<BottomSheetModal>(null);
  const hasOpened = useRef(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { hydrated, onboarded, welcomePending, workspace, save, dismissWelcome } = useWorkspace();
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!hydrated || !onboarded || !welcomePending) return;
      const timer = setTimeout(() => sheet.current?.present(), 350);
      return () => clearTimeout(timer);
    }, [hydrated, onboarded, welcomePending])
  );

  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      sheet.current?.dismiss();
      return true;
    });
    return () => subscription.remove();
  }, [visible]);

  function createFirstBrief() {
    const brief: Brief = {
      id: generateId(),
      title: 'Untitled brief',
      request: '',
      category: 'Website',
      createdAt: new Date().toISOString(),
      questions: briefQuestions.map((question) => ({ ...question })),
      answers: {},
    };
    if (!save({ briefs: [brief, ...workspace.briefs] })) {
      setError('Your brief could not be saved. Please try again.');
      return;
    }
    dismissWelcome();
    sheet.current?.dismiss();
    router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`);
  }

  return (
    <BottomSheetModal
      ref={sheet}
      enablePanDownToClose
      enableDynamicSizing
      backdropComponent={Backdrop}
      backgroundStyle={styles.background}
      handleIndicatorStyle={styles.handle}
      onChange={(index) => {
        if (index >= 0) hasOpened.current = true;
        setVisible(index >= 0);
      }}
      onDismiss={() => {
        setVisible(false);
        if (hasOpened.current) dismissWelcome();
      }}>
      <BottomSheetView
        style={[styles.content, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close welcome"
          hitSlop={10}
          style={styles.close}
          onPress={() => sheet.current?.dismiss()}>
          <Icon name="close" size={20} color="#61615c" />
        </Pressable>
        <View style={styles.intro}>
          <AuthLogo />
          <Text style={styles.heading} accessibilityRole="header">
            Welcome to BriefReady
          </Text>
          <Text style={styles.description}>
            A clear brief is where great work begins. Create your first one and bring your idea to
            life.
          </Text>
        </View>
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <SetupButton label="Create your first brief" onPress={createFirstBrief} />
        <Pressable accessibilityRole="button" onPress={() => sheet.current?.dismiss()} hitSlop={8}>
          <Text style={styles.later}>I’ll explore first</Text>
        </Pressable>
      </BottomSheetView>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  background: { backgroundColor: '#ffffff', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { backgroundColor: '#d1d1cc', width: 36 },
  content: { paddingHorizontal: 24, paddingTop: 32, gap: 20, alignItems: 'center' },
  close: { position: 'absolute', top: 4, right: 20, padding: 8 },
  intro: { width: '100%', alignItems: 'center', gap: 12, marginBottom: 8 },
  heading: {
    fontFamily: fonts.semibold,
    fontSize: 23,
    lineHeight: 30,
    letterSpacing: -0.4,
    textAlign: 'center',
    color: '#141413',
  },
  description: {
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    color: '#61615c',
  },
  later: { fontFamily: fonts.medium, fontSize: 14, color: '#61615c', paddingVertical: 4 },
  error: { fontFamily: fonts.medium, fontSize: 14, color: '#dc2626', textAlign: 'center' },
});
