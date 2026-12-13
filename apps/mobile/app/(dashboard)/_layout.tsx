import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '@/store/auth-store';
import { useTheme } from '@/theme/ThemeProvider';

export default function DashboardLayout() {
  const { colors } = useTheme();
  const session = useAuthStore((state) => state.session);
  if (!session) return <Redirect href="/(auth)/welcome" />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'fade',
      }}
    />
  );
}
