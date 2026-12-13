import { createTemplateBrief, generateId, templates, type Template } from '@repo/core';
import { useRouter } from 'expo-router';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useAccountPlan, planAllows } from '@/hooks/use-account-plan';
import { usePlanModal } from '@/store/plan-store';
import { DashboardTopBar } from '@/components/dashboard/DashboardChrome';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { TemplateCard } from '@/components/templates/template-card';
import { PageHeading } from '@/components/shared/page-heading';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme } from '@/theme/ThemeProvider';

export default function TemplatesScreen() {
  const router = useRouter();
  const account = useAccountPlan();
  const { workspace, save } = useWorkspace();
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const columns = width >= 700 ? 2 : 1;
  const backgroundColor = isDark ? colors.background : '#edeef0';
  function applyTemplate(template: Template) {
    if (!account.allow('templates', template.name) || !account.allow('briefs')) return;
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
        ListHeaderComponent={
          <View style={styles.header}>
            <PageHeading title="Templates" />
            <Pressable
              accessibilityRole="button"
              onPress={() => usePlanModal.getState().show('plans')}
              style={styles.plansButton}>
              <Text style={styles.plansText}>View plans</Text>
            </Pressable>
          </View>
        }
        keyExtractor={(item) => item.name}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        columnWrapperStyle={columns > 1 ? styles.columns : undefined}
        renderItem={({ item }) => (
          <TemplateCard
            template={item}
            locked={!planAllows(account.data, 'templates', item.name)}
            onPress={() => applyTemplate(item)}
          />
        )}
      />
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingTop: 8, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  plansButton: {
    backgroundColor: '#111111',
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    justifyContent: 'center',
  },
  plansText: { color: '#ffffff', fontSize: 13 },
  columns: { gap: 14, alignItems: 'stretch' },
});
