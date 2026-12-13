import { applyPlanningSession } from '@repo/core';
import { useBriefPlanner } from '@/hooks/use-brief-planner';
import type { Brief, PlanningSession } from '@repo/core';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { PlanChat } from '@/components/planning/PlanChat';
import { PlanLoading } from '@/components/planning/PlanLoading';
import { PlanOutline } from '@/components/planning/PlanOutline';
import { Button, SegmentedControl } from '@/components/ui';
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
        <View style={styles.center}>
          <Text style={styles.muted}>Opening your planning workspace...</Text>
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
          const updated = applyPlanningSession(current, { ...current.planning, ...session });
          // Preserve reviewed requirements and other web-only rows when editing a mobile outline.
          const reviewed = (current.questions ?? []).filter(
            (q) =>
              q.id.startsWith('plan-') &&
              !['plan-page-', 'plan-feature-', 'plan-question-'].some((prefix) =>
                q.id.startsWith(prefix)
              )
          );
          return {
            ...updated,
            questions: [...(updated.questions ?? []), ...reviewed],
            answers: {
              ...updated.answers,
              ...Object.fromEntries(reviewed.map((q) => [q.id, current.answers?.[q.id] ?? ''])),
            },
          };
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
  const [pane, setPane] = useState<'details' | 'chat'>('details');
  const { session } = planner;
  const ready = session.status === 'ready' && !!session.plan;
  const selectedPages = session.plan?.pages.filter((entry) => entry.selected).length ?? 0;
  const selectedFeatures = session.plan?.features.filter((entry) => entry.selected).length ?? 0;

  return (
    <SafeScreen edges={['top', 'left', 'right']} backgroundColor={colors.background}>
      <View style={styles.toolbar}>
        <Pressable
          onPress={() => router.replace('/(dashboard)/briefs')}
          hitSlop={8}
          style={styles.iconBtn}>
          <Icon name="back" size={20} color={colors.foreground} />
        </Pressable>
        <View style={styles.toolbarTitleWrap}>
          <Text style={styles.toolbarTitle}>Brief draft</Text>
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

      <View style={styles.switcherWrap}>
        <SegmentedControl
          options={[
            { value: 'details', label: 'Brief details' },
            { value: 'chat', label: 'Customize chat' },
          ]}
          value={pane}
          onChange={setPane}
        />
        {ready ? (
          <Text style={styles.metaLine}>
            {selectedPages} pages · {selectedFeatures} features
          </Text>
        ) : null}
      </View>

      {planner.saveError ? (
        <View style={styles.saveError}>
          <Text style={styles.saveErrorText}>{planner.saveError}</Text>
          <Button label="Retry saving" variant="secondary" onPress={planner.retrySave} />
        </View>
      ) : null}

      {pane === 'details' ? (
        session.status === 'generating' ? (
          <View style={styles.pad}>
            <PlanLoading onStop={planner.stop} />
          </View>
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
        ) : null
      ) : (
        <PlanChat
          messages={session.messages}
          ready={ready}
          busy={planner.chatPending}
          error={planner.chatError}
          onSend={(text) => void planner.send(text)}
          onRetry={planner.retryChat}
        />
      )}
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
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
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
    toolbarTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    toolbarTitle: {
      fontFamily: fonts.heading,
      fontSize: 16,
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
