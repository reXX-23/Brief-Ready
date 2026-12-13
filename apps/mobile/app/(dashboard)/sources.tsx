import { generateId } from '@repo/core';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { DashboardBottomNav, DashboardTopBar } from '@/components/dashboard/DashboardChrome';
import { Icon } from '@/components/icons/Icon';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { Button } from '@/components/ui';
import { PageHeading } from '@/components/shared/page-heading';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';
import { useAccountPlan } from '@/hooks/use-account-plan';

export default function SourcesScreen() {
  const account = useAccountPlan();
  const { workspace, save } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  async function addSource() {
    if (!account.allow('files')) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'text/markdown', 'text/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const text = await FileSystem.readAsStringAsync(asset.uri);
      save({ sources: [{ id: generateId(), name: asset.name, text }, ...workspace.sources] });
    } catch {
      Alert.alert('Could not read file', 'Please choose a plain text or markdown file.');
    }
  }

  return (
    <SafeScreen edges={['top', 'left', 'right']} backgroundColor={colors.background}>
      <DashboardTopBar showBrand={false} backgroundColor={colors.background} />
      <View style={styles.topAction}>
        <PageHeading title="Sources" />
        <Button
          label="Upload text source"
          onPress={() => void addSource()}
          icon={<Icon name="plus" size={16} color={colors.primaryText} />}
        />
      </View>
      <FlatList
        data={workspace.sources}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="attachment" size={26} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No sources uploaded</Text>
            <Text style={styles.emptyBody}>
              Upload text or markdown notes to reference in your briefs.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.name} numberOfLines={1}>
                {item.name}
              </Text>
              <Pressable
                onPress={() => save({ sources: workspace.sources.filter((s) => s.id !== item.id) })}
                hitSlop={8}>
                <Icon name="trash" size={17} color={colors.danger} />
              </Pressable>
            </View>
            <Text style={styles.preview} numberOfLines={3}>
              {item.text}
            </Text>
          </View>
        )}
      />
      <DashboardBottomNav />
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    topAction: {
      padding: 16,
      paddingTop: 8,
      paddingBottom: 4,
      gap: 12,
    },
    list: {
      padding: 16,
      gap: 10,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 8,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    name: {
      fontFamily: fonts.heading,
      fontSize: 15,
      fontWeight: '600',
      color: colors.foreground,
      flex: 1,
    },
    preview: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 19,
    },
    empty: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 28,
      alignItems: 'center',
      gap: 6,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.foreground,
    },
    emptyBody: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
    },
  });
