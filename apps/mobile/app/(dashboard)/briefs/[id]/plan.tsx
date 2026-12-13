import { applyPlanningSession } from '@/lib/planning/plan-brief';
import { useBriefPlanner } from '@/hooks/use-brief-planner';
import type { Brief, PlanningSession } from '@/lib/planning/types';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { BriefChatDock } from '@/components/planning/BriefChatDock';
import { PlanLoading } from '@/components/planning/PlanLoading';
import { PlanOutline } from '@/components/planning/PlanOutline';
import { Button } from '@/components/ui';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export default function PlanningScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { workspace, updateBrief, hydrated, cloudLoading, cloudReady, cloudError, refresh } =
    useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const brief = workspace.briefs.find((entry) => entry.id === id);

  if (brief?.planning?.status === 'ready' && brief.planning.plan) {
    return <Redirect href={`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`} />;
  }

  if (!hydrated || (!cloudReady && (cloudLoading || !cloudError))) {
    return (
      <SafeScreen>
        <View style={styles.workspace}>
          <PlanLoading />
        </View>
      </SafeScreen>
    );
  }

  if (!brief || !cloudReady) {
    return (
      <SafeScreen>
        <View style={styles.center}>
          <Icon name="brief" size={32} color={colors.textMuted} />
          <Text style={styles.missingTitle}>Plan not found</Text>
          <Text style={styles.muted}>
            {cloudError || 'Open a saved brief or start with a new idea.'}
          </Text>
          {!!cloudError && <Button label="Try again" onPress={() => void refresh()} />}
          <Button label="Back to briefs" onPress={() => router.replace('/(dashboard)/briefs')} />
        </View>
      </SafeScreen>
    );
  }

  return (
    <PlanningWorkspace
      key={brief.id}
      brief={brief}
      onPersist={(session) =>
        updateBrief(brief.id, (current) => {
          return applyPlanningSession(current, session);
        })
      }
    />
  );
}

function PlanningWorkspace({
  brief,
  onPersist,
}: {
  brief: Brief;
  onPersist: (session: PlanningSession) => boolean;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { cloudId } = useWorkspace();
  const planner = useBriefPlanner(brief, cloudId || '', onPersist);
  const { session } = planner;
  const ready = session.status === 'ready' && !!session.plan;

  return (
    <SafeScreen backgroundColor={colors.background}>
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to briefs"
          onPress={() => router.replace('/(dashboard)/briefs')}
          hitSlop={8}
          style={styles.iconBtn}>
          <Icon name="back" size={20} color={colors.foreground} />
        </Pressable>
        <View style={styles.toolbarTitleWrap}>
          <Text numberOfLines={1} style={styles.toolbarTitle}>
            {brief.title || 'Untitled brief'}
          </Text>
          <Text style={styles.toolbarSubtitle}>Main</Text>
        </View>
        {ready ? (
          <Pressable
            onPress={() => router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`)}
            disabled={!!planner.saveError}
            style={styles.viewBriefBtn}>
            <Text style={styles.viewBriefText}>View brief</Text>
          </Pressable>
        ) : (
          <View style={{ width: 38 }} />
        )}
      </View>

      {planner.saveError ? (
        <View style={styles.saveError}>
          <Text style={styles.saveErrorText}>{planner.saveError}</Text>
          <Button label="Retry saving" variant="secondary" onPress={planner.retrySave} />
        </View>
      ) : null}

      <View style={styles.workspace}>
        {session.status === 'generating' ? (
          <PlanLoading />
        ) : session.status === 'error' ? (
          <View style={styles.pad}>
            <View style={styles.errorCard}>
              <Icon name="brief" size={26} color={colors.danger} />
              <Text style={styles.errorTitle}>Let&apos;s try that again</Text>
              <Text style={styles.muted}>
                {session.error || 'Your plan could not be prepared.'}
              </Text>
              <View style={styles.preserved}>
                <Text style={styles.preservedLabel}>YOUR ORIGINAL IDEA</Text>
                <Text style={styles.preservedText}>{brief.request}</Text>
              </View>
              <Button label="Try again" onPress={planner.retry} />
            </View>
          </View>
        ) : session.plan ? (
          <PlanOutline plan={session.plan} onChange={planner.edit} disabled={planner.chatPending} />
        ) : null}
      </View>
      <BriefChatDock
        title={brief.title}
        messages={session.messages}
        ready={ready}
        busy={session.status === 'generating' || planner.chatPending}
        error={planner.chatError}
        onSend={(text) => void planner.send(text)}
        onRetry={planner.retryChat}
        onStop={planner.stop}
      />
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
    missingTitle: {
      fontFamily: fonts.heading,
      fontSize: 20,
      fontWeight: '600',
      color: colors.foreground,
    },
    muted: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 10,
      gap: 10,
    },
    iconBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toolbarTitleWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 46,
      paddingHorizontal: 12,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    toolbarSubtitle: {
      fontFamily: fonts.semibold,
      fontSize: 10,
      color: colors.textMuted,
      marginTop: 2,
    },
    workspace: { flex: 1, marginHorizontal: 12, marginBottom: 12 },
    toolbarTitle: {
      fontFamily: fonts.heading,
      fontSize: 14,
      fontWeight: '600',
      color: colors.foreground,
    },
    viewBriefBtn: {
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radii.pill,
    },
    viewBriefText: { color: colors.primaryText, fontSize: 13, fontWeight: '600' },
    switcherWrap: { paddingHorizontal: 16, paddingTop: 10, gap: 6 },
    metaLine: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
    saveError: {
      margin: 16,
      padding: 12,
      borderRadius: radii.md,
      backgroundColor: colors.dangerSoft,
      gap: 8,
    },
    saveErrorText: { fontSize: 13, color: colors.danger },
    pad: { padding: 16 },
    errorCard: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      alignItems: 'center',
      gap: 12,
    },
    errorTitle: {
      fontFamily: fonts.heading,
      fontSize: 18,
      fontWeight: '600',
      color: colors.foreground,
    },
    preserved: {
      width: '100%',
      backgroundColor: colors.surfaceMuted,
      borderRadius: radii.md,
      padding: 12,
      gap: 4,
    },
    preservedLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.textMuted,
      letterSpacing: 0.6,
    },
    preservedText: { fontSize: 13, color: colors.foreground, lineHeight: 19 },
  });
