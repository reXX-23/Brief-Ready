import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthLogo } from '@/components/auth/AuthShell';
import { AppBottomSheet } from '@/components/shared/app-bottom-sheet';
import { SetupButton } from '@/components/shared/setup-button';
import { createWelcomeBrief } from '@/lib/welcome-brief';
import { useWorkspace } from '@/store/workspace-store';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';
import { useAccountPlan } from '@/hooks/use-account-plan';

export function WelcomeSheet() {
  const router = useRouter();
  const account = useAccountPlan();
  const { hydrated, onboarded, welcomePending, workspace, save, dismissWelcome } = useWorkspace();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const createdId = useRef<string | null>(null);
  const styles = useThemedStyles(createStyles);
  useFocusEffect(
    useCallback(() => {
      if (!hydrated || !onboarded || !welcomePending || account.data?.introSeen !== true) return;
      const timer = setTimeout(() => setVisible(true), 350);
      return () => clearTimeout(timer);
    }, [hydrated, onboarded, welcomePending, account.data?.introSeen])
  );
  function openGuide() {
    if (createdId.current) return;
    const brief =
      workspace.briefs.find(
        (item) => item.templateName === 'Welcome guide' || item.title === 'Welcome to BriefReady'
      ) ?? createWelcomeBrief();
    if (
      !workspace.briefs.some((item) => item.id === brief.id) &&
      !save({ briefs: [brief, ...workspace.briefs] })
    ) {
      setError('Your welcome brief could not be saved. Please try again.');
      return;
    }
    createdId.current = brief.id;
    setVisible(false);
  }
  return (
    <AppBottomSheet
      visible={visible}
      title="Welcome to BriefReady"
      onClose={() => {
        setVisible(false);
        dismissWelcome();
      }}
      onAction={openGuide}
      actionLabel="Open welcome brief"
      onDismiss={() => {
        if (createdId.current)
          router.push(`/(dashboard)/briefs/${encodeURIComponent(createdId.current)}`);
      }}>
      <AuthLogo />
      <Text style={styles.heading}>Learn by trying your first brief</Text>
      <Text style={styles.body}>
        Your welcome brief is a complete, editable guide. Use it to learn the controls before
        starting your own project.
      </Text>
      {[
        [
          'Find your work',
          'Open the sidebar, revisit two recent briefs, or see everything in All briefs.',
        ],
        [
          'Choose your view',
          'Use Modify to switch a section between a compact table and readable cards.',
        ],
        [
          'Build your brief',
          'Edit notes, add details, choose colors and status, and attach images. Save with the orange button.',
        ],
        [
          'Plan and preview',
          'Describe an idea on Home, customize its demo plan, and open Preview to read your brief.',
        ],
      ].map(([title, body]) => (
        <View key={title} style={styles.lesson}>
          <Text style={styles.lessonTitle}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
        </View>
      ))}
      <Text style={styles.note}>
        Briefs are saved on this device. Close or swipe down to leave an editor without saving your
        changes.
      </Text>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <SetupButton label="Open welcome brief" onPress={openGuide} />
      <Pressable
        accessibilityRole="button"
        onPress={() => setVisible(false)}
        style={styles.explore}>
        <Text style={styles.body}>Explore first</Text>
      </Pressable>
    </AppBottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    heading: { fontFamily: fonts.semibold, fontSize: 23, lineHeight: 31, color: colors.foreground },
    body: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 25, color: colors.textSecondary },
    lesson: { gap: 5, paddingVertical: 6 },
    lessonTitle: { fontFamily: fonts.semibold, fontSize: 18, color: colors.foreground },
    note: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 22, color: colors.textMuted },
    error: { fontFamily: fonts.medium, fontSize: 15, color: colors.danger },
    explore: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
