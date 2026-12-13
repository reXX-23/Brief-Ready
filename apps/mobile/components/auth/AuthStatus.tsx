import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export function AuthStatus({
  message,
  onRetry,
  onSignOut,
}: {
  message?: string;
  onRetry?: () => void;
  onSignOut?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {message ? (
        <Text accessibilityRole="alert" style={[styles.message, { color: colors.textSecondary }]}>
          {message}
        </Text>
      ) : (
        <ActivityIndicator size="large" color={colors.foreground} />
      )}
      {onRetry && (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={[styles.button, { backgroundColor: colors.primary }]}>
          <Text style={[styles.label, { color: colors.primaryText }]}>Try again</Text>
        </Pressable>
      )}
      {onSignOut && (
        <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.button}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Back to sign in</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 20 },
  message: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 24, textAlign: 'center' },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 24, borderRadius: 24 },
  label: { fontFamily: fonts.semibold, fontSize: 15 },
});
