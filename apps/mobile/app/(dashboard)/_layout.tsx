import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '@/store/auth-store';
import { useTheme } from '@/theme/ThemeProvider';
import { WorkspaceSyncStatus } from '@/components/dashboard/workspace-sync-status';
import { View } from 'react-native';
import { PlanModal } from '@/components/dashboard/plan-modal';

export default function DashboardLayout() {
  const { colors } = useTheme();
  const session = useAuthStore((state) => state.session);
  if (!session) return <Redirect href="/(auth)/welcome" />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'fade',
        }}
      />
      <WorkspaceSyncStatus />
      <PlanModal />
    </View>
  );
}
