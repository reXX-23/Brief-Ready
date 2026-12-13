import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { AppBottomSheet, SheetInput } from '@/components/shared/app-bottom-sheet';
import { sharingApi, type JoinedInvitation } from '@/lib/api/sharing';
import { refreshWorkspace } from '@/store/workspace-store';
import { useTheme } from '@/theme/ThemeProvider';

export function JoinBriefSheet({ onClose }: { onClose: () => void }) {
  const [visible, setVisible] = useState(true);
  const [input, setInput] = useState('');
  const accepted = useRef<JoinedInvitation | null>(null);
  const router = useRouter();
  const client = useQueryClient();
  const { colors } = useTheme();
  const join = useMutation({
    mutationFn: () => sharingApi.accept(input),
    onSuccess: (result) => {
      accepted.current = result;
      void client.invalidateQueries({ queryKey: ['guest-briefs'] });
      void client.invalidateQueries({ queryKey: ['brief-members'] });
      setVisible(false);
    },
  });
  return (
    <AppBottomSheet
      visible={visible}
      size="compact"
      title="Join a brief"
      onClose={onClose}
      actionLabel={join.isPending ? 'Joining...' : 'Join'}
      actionDisabled={!input.trim() || join.isPending}
      onAction={() => join.mutate()}
      onDismiss={() => {
        const result = accepted.current;
        accepted.current = null;
        if (!result) return;
        if (result.scope === 'brief' && result.briefId)
          router.push(`/(dashboard)/shared-briefs/${encodeURIComponent(result.briefId)}` as Href);
        else void refreshWorkspace(result.workspaceId);
      }}>
      <Text style={[styles.body, { color: colors.textSecondary }]}>
        Enter an invitation code or paste a BriefReady invitation link to join.
      </Text>
      <SheetInput
        label="Invitation code or link"
        value={input}
        onChangeText={(value) => {
          setInput(value);
          join.reset();
        }}
        placeholder="XXXX-XXXX-XXXX-XXXX"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        maxLength={2048}
        editable={!join.isPending}
      />
      {!!join.error && (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {join.error.message}
        </Text>
      )}
    </AppBottomSheet>
  );
}

const styles = StyleSheet.create({ body: { fontSize: 14, lineHeight: 21 } });
