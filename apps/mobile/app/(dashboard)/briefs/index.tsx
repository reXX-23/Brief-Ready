import { ScrollView, StyleSheet } from 'react-native';
import { BriefLibrary } from '@/components/dashboard/brief-library';
import { DashboardTopBar } from '@/components/dashboard/DashboardChrome';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { useTheme } from '@/theme/ThemeProvider';

export default function BriefsLibraryScreen() {
  const { colors, isDark } = useTheme();
  return (
    <SafeScreen backgroundColor={isDark ? colors.background : '#f8f7f5'}>
      <DashboardTopBar title="Briefs" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <BriefLibrary title="Briefs" />
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingTop: 24, paddingBottom: 40 },
});
