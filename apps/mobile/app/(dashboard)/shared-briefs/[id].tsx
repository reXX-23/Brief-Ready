import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { BriefEditor } from '../briefs/[id]';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { Button } from '@/components/ui';
import { sharingApi } from '@/lib/api/sharing';
import { ApiError } from '@/lib/api/client';
import type { VersionedBrief } from '@/lib/api/workspaces';
import { useAuthStore } from '@/store/auth-store';
import { useTheme } from '@/theme/ThemeProvider';

export default function SharedBriefScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useAuthStore((state) => state.session?.user.id);
  const router = useRouter();
  const client = useQueryClient();
  const { colors } = useTheme();
  const key = ['shared-brief', userId, id];
  const busy = useRef(false);
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => sharingApi.brief(id, signal),
    enabled: !!userId && !!id,
    staleTime: 0,
  });
  const save = useMutation({
    mutationFn: sharingApi.save,
    onSuccess: (document) => {
      client.setQueryData(key, { document, canEdit: true });
      void client.invalidateQueries({ queryKey: ['guest-briefs', userId] });
      void client.invalidateQueries({ queryKey: ['brief-members', userId, id] });
    },
    onSettled: () => {
      busy.current = false;
    },
  });
  function persist(document: VersionedBrief) {
    if (!query.data?.canEdit || busy.current) return false;
    busy.current = true;
    save.mutate({
      ...document,
      version: query.data.document.version,
      updatedAt: new Date().toISOString(),
    });
    return true;
  }
  if (!query.data || (query.error instanceof ApiError && [403, 404].includes(query.error.status)))
    return (
      <SafeScreen>
        <View style={styles.center}>
          {query.isPending ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <>
              <Text accessibilityRole="alert" style={{ color: colors.danger }}>
                {query.error instanceof ApiError && [403, 404].includes(query.error.status)
                  ? 'You do not have access to this brief, or it has been removed.'
                  : query.error?.message || 'This shared brief is unavailable.'}
              </Text>
              <Button label="Try again" onPress={() => void query.refetch()} />
            </>
          )}
          <Button label="Back to briefs" onPress={() => router.replace('/(dashboard)/briefs')} />
        </View>
      </SafeScreen>
    );
  const brief = query.data.document;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <BriefEditor
        key={`${brief.id}:${query.data.canEdit ? 'edit' : 'view'}`}
        brief={brief}
        readOnly={!query.data.canEdit}
        onPersist={persist}
        previewInitiallyOpen={false}
      />
      {save.isPending && (
        <Text style={[styles.notice, { color: colors.textSecondary }]}>Saving changes...</Text>
      )}
      {!!save.error && (
        <View style={styles.notice}>
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {save.error.message}
          </Text>
          <Button
            label="Retry saving"
            variant="secondary"
            onPress={() => {
              if (!busy.current && save.variables) {
                busy.current = true;
                save.mutate(save.variables);
              }
            }}
          />
          <Button
            label="Reload saved brief"
            variant="secondary"
            onPress={() => {
              save.reset();
              void query.refetch();
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
  notice: { padding: 12, gap: 8 },
});
