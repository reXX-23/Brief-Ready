import type { Brief } from '@repo/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, Text, View } from 'react-native';
import { AppBottomSheet } from '@/components/shared/app-bottom-sheet';
import { Button, SegmentedControl } from '@/components/ui';
import { sharingApi } from '@/lib/api/sharing';
import { flushWorkspace, useWorkspace } from '@/store/workspace-store';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function BriefMembersSheet({
  visible,
  brief,
  onClose,
}: {
  visible: boolean;
  brief: Brief;
  onClose: () => void;
}) {
  const { ownerId, cloudReady } = useWorkspace();
  const styles = useThemedStyles(createStyles);
  const [role, setRole] = useState<'viewer' | 'editor'>('viewer');
  const roster = useQuery({
    queryKey: ['brief-members', ownerId, brief.id],
    queryFn: async ({ signal }) => {
      await flushWorkspace();
      return sharingApi.people(brief.id, signal);
    },
    enabled: visible && cloudReady,
    staleTime: 0,
  });
  const invite = useMutation({
    mutationFn: async () => {
      await flushWorkspace();
      if (!roster.data?.canInvite)
        throw new Error('Only workspace owners and admins can invite people.');
      return sharingApi.invite(roster.data.workspaceId, brief.id, role);
    },
    onSuccess: () => {
      void roster.refetch();
    },
  });
  const error = invite.error || roster.error;
  return (
    <AppBottomSheet
      visible={visible}
      size="compact"
      title="People with access"
      onClose={onClose}
      onDismiss={() => invite.reset()}>
      {roster.isLoading && <ActivityIndicator />}
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error.message}
        </Text>
      )}
      {roster.isError && (
        <Button label="Retry" variant="secondary" onPress={() => void roster.refetch()} />
      )}
      {roster.data && (
        <View style={styles.members}>
          <Text style={styles.heading}>Members · {roster.data.count}</Text>
          {roster.data.members.map((member) => (
            <Text key={`${member.scope}-${member.userId}`} style={styles.member}>
              {member.name} · {member.role}
            </Text>
          ))}
        </View>
      )}
      {!!roster.data?.invitationBlockedReason && (
        <Text style={styles.body}>{roster.data.invitationBlockedReason}</Text>
      )}
      {roster.data?.canInvite && !roster.data.invitationBlockedReason && (
        <>
          <Text style={styles.body}>
            Create an invitation code valid for 24 hours. Share it with someone to give them access
            to this brief.
          </Text>
          <SegmentedControl
            options={[
              { value: 'viewer', label: 'Can view' },
              { value: 'editor', label: 'Can edit' },
            ]}
            value={role}
            onChange={setRole}
          />
          <Button
            label={invite.isPending ? 'Creating invitation…' : 'Create invitation code'}
            disabled={invite.isPending}
            onPress={() => invite.mutate()}
          />
          {invite.data && (
            <>
              <Text selectable style={styles.heading}>
                {invite.data.code}
              </Text>
              <Button
                label="Share code"
                variant="secondary"
                onPress={() =>
                  void Share.share({
                    message: `Join my brief “${brief.title}” in BriefReady with this invitation code: ${invite.data!.code}`,
                  }).catch(() => {})
                }
              />
            </>
          )}
        </>
      )}
    </AppBottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 23, color: colors.textSecondary },
    heading: { fontFamily: fonts.semibold, fontSize: 16, color: colors.foreground },
    members: { gap: 10 },
    member: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.foreground },
    error: { fontFamily: fonts.medium, fontSize: 15, color: colors.danger },
  });
