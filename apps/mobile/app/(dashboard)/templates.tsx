import { createTemplateBrief, generateId, templates, type Template } from '@repo/core';
import { useRouter } from 'expo-router';
import { Alert, FlatList, StyleSheet, useWindowDimensions } from 'react-native';
import { DashboardTopBar } from '@/components/dashboard/DashboardChrome';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { TemplateCard } from '@/components/templates/template-card';
import { PageHeading } from '@/components/shared/page-heading';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme } from '@/theme/ThemeProvider';

export default function TemplatesScreen() {
  const router = useRouter();
  const { workspace, save } = useWorkspace();
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const columns = width >= 700 ? 2 : 1;
  const backgroundColor = isDark ? colors.background : '#edeef0';
  function applyTemplate(template: Template) {
    const brief = createTemplateBrief(template, generateId(), new Date().toISOString());
    if (!save({ briefs: [brief, ...workspace.briefs] })) {
      Alert.alert('Could not create brief', 'Free up device storage and try again.');
      return;
    }
    router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`);
  }
  return (
    <SafeScreen backgroundColor={backgroundColor}>
      <DashboardTopBar showBrand={false} backgroundColor={backgroundColor} />
      <FlatList
        key={columns}
        numColumns={columns}
        data={templates}
        ListHeaderComponent={<PageHeading title="Templates" />}
        keyExtractor={(item) => item.name}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        columnWrapperStyle={columns > 1 ? styles.columns : undefined}
        renderItem={({ item }) => (
          <TemplateCard template={item} onPress={() => applyTemplate(item)} />
        )}
      />
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingTop: 8, paddingBottom: 32, gap: 14 },
  columns: { gap: 14, alignItems: 'stretch' },
});
