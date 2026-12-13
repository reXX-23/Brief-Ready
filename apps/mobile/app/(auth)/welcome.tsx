import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { AuthLogo, AuthShell } from '@/components/auth/AuthShell';
import { ProviderIcon } from '@/components/icons/Icon';
import { Button } from '@/components/shared/button';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export default function WelcomeScreen() {
  const router = useRouter();
  const styles = useThemedStyles(createStyles);
  const { colors, isDark } = useTheme();
  const disabledColor = isDark ? colors.textMuted : '#7b7b84';

  return (
    <AuthShell contentContainerStyle={styles.content}>
      <AuthLogo />
      <Text style={styles.heading}>Sign in to BriefReady</Text>
      <View style={styles.providers}>
        <Button
          icon={<ProviderIcon provider="email" size={24} color="#ffffff" />}
          label="Continue with email"
          onPress={() => router.push('/(auth)/login')}
        />
        <Button
          disabled
          icon={<ProviderIcon provider="google" size={24} color={disabledColor} />}
          label="Continue with Google"
        />
        <Button
          disabled
          icon={<ProviderIcon provider="apple" size={24} color={disabledColor} />}
          label="Continue with Apple"
        />
      </View>
    </AuthShell>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      paddingBottom: 64,
    },
    heading: {
      fontFamily: fonts.heading,
      fontSize: 23,
      color: colors.foreground,
      textAlign: 'center',
      letterSpacing: -0.6,
    },
    providers: {
      width: '100%',
      gap: 12,
      marginTop: 16,
    },
  });
