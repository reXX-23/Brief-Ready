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
  mode = 'members',
  onApprove,
}: {
  visible: boolean;
  brief: Brief;
  onClose: () => void;
  mode?: 'members' | 'invite';
  onApprove?: () => boolean;
}) {
  const { ownerId, cloudReady } = useWorkspace();
  const styles = useThemedStyles(createStyles);
  const [role, setRole] = useState<'viewer' | 'editor'>('viewer');
  const [method, setMethod] = useState<'code' | 'link'>('code');
  const roster = useQuery({
    queryKey: ['brief-members', ownerId, brief.id],
    queryFn: async ({ signal }) => {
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
      return sharingApi.invite(roster.data.workspaceId, brief.id, role, method);
    },
    onSuccess: () => {
      void roster.refetch();
    },
  });
  const approve = useMutation({
    mutationFn: async () => {
      if (!onApprove?.()) throw new Error('Could not approve this brief. Please try again.');
      await flushWorkspace();
      await roster.refetch();
    },
  });
  const error = invite.error || approve.error || roster.error;
  return (
    <AppBottomSheet
      visible={visible}
      size="compact"
      title={mode === 'members' ? 'Members' : 'Invite member'}
      onClose={onClose}
      onDismiss={() => {
        invite.reset();
        approve.reset();
      }}>
      {roster.isLoading && <ActivityIndicator />}
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error.message}
        </Text>
      )}
      {roster.isError && (
        <Button label="Retry" variant="secondary" onPress={() => void roster.refetch()} />
      )}
      {mode === 'members' && roster.data && (
        <View style={styles.members}>
          <Text style={styles.heading}>Members · {roster.data.count}</Text>
          {roster.data.members.map((member) => (
            <Text key={`${member.scope}-${member.userId}`} style={styles.member}>
              {member.name} · {member.role}
            </Text>
          ))}
        </View>
      )}
      {mode === 'invite' && !!roster.data?.invitationBlockedReason && (
        <View style={styles.members}>
          <Text style={styles.body}>{roster.data.invitationBlockedReason}</Text>
          {roster.data.canInvite && onApprove && brief.planning?.status === 'ready' && (
            <Button
              label={approve.isPending ? 'Approving...' : 'Approve brief to invite'}
              disabled={approve.isPending}
              onPress={() => approve.mutate()}
            />
          )}
        </View>
      )}
      {mode === 'invite' && roster.data && !roster.data.canInvite && (
        <Text style={styles.body}>Only workspace owners and admins can invite members.</Text>
      )}
      {mode === 'invite' && roster.data?.canInvite && !roster.data.invitationBlockedReason && (
        <>
          <Text style={styles.body}>
            Create a code or link valid for 24 hours. Share it with someone so they can join. No
            email invitation is sent.
          </Text>
          <SegmentedControl
            options={[
              { value: 'code', label: 'Code' },
              { value: 'link', label: 'Link' },
            ]}
            value={method}
            onChange={(value) => {
              if (invite.isPending) return;
              setMethod(value);
              invite.reset();
            }}
          />
          <SegmentedControl
            options={[
              { value: 'viewer', label: 'Can view' },
              { value: 'editor', label: 'Can edit' },
            ]}
            value={role}
            onChange={(value) => {
              if (!invite.isPending) {
                setRole(value);
                invite.reset();
              }
            }}
          />
          <Button
            label={
              invite.isPending
                ? 'Creating...'
                : method === 'code'
                  ? 'Create invitation code'
                  : 'Create invitation link'
            }
            disabled={invite.isPending}
            onPress={() => invite.mutate()}
          />
          {invite.data && (
            <>
              <Text selectable style={styles.heading}>
                {invite.data.code || invite.data.link}
              </Text>
              <Button
                label={invite.data.code ? 'Share code' : 'Share link'}
                variant="secondary"
                onPress={() =>
                  void Share.share({
                    message: `Join my brief “${brief.title}” in BriefReady. Open Join on the Briefs page and paste this ${invite.data!.code ? 'code' : 'link'}: ${invite.data!.code || invite.data!.link}`,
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
