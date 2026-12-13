import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { useWorkspace } from '@/store/workspace-store';
import { BriefPages } from '@/components/dashboard/brief-pages';
import { DashboardTopBar } from '@/components/dashboard/DashboardChrome';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { useTheme } from '@/theme/ThemeProvider';

export default function BriefsLibraryScreen() {
  const { colors, isDark } = useTheme();
  const { cloudLoading, refresh } = useWorkspace();
  const backgroundColor = isDark ? colors.background : '#edeef0';
  return (
    <SafeScreen backgroundColor={backgroundColor}>
      <DashboardTopBar showBrand={false} backgroundColor={backgroundColor} />
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={cloudLoading}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
          />
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        <BriefPages />
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 },
});
