import { Redirect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthLogo, AuthShell } from '@/components/auth/AuthShell';
import { OtpCodeInput } from '@/components/auth/OtpCodeInput';
import { SetupButton } from '@/components/shared/setup-button';
import { fonts } from '@/theme/tokens';
import { authErrorMessage, useRequestEmailCode, useVerifyEmailCode } from '@/hooks/use-auth';
import { ApiError } from '@/lib/api/client';
import { useAuthStore } from '@/store/auth-store';

export default function OtpScreen() {
  const email = useAuthStore((state) => state.pendingEmail);
  const resendAt = useAuthStore((state) => state.resendAt);
  const testMode = useAuthStore((state) => state.testMode);
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: 6 }, () => ''));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const verify = useVerifyEmailCode();
  const resend = useRequestEmailCode();
  const router = useRouter();
  const isComplete = digits.every((digit) => /^\d$/.test(digit));
  const busy = verify.isPending || resend.isPending;
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (resendAt <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  function verifyCode() {
    if (!isComplete || busy) return;
    setError('');
    setNotice('');
    verify.mutate(
      { email, token: digits.join('') },
      {
        onError: (failure) =>
          setError(
            failure instanceof ApiError && failure.status === 400
              ? 'That code is invalid or expired. Check the code or request a new one.'
              : authErrorMessage(failure, 'Could not verify your code. Please try again.')
          ),
      }
    );
  }

  function resendCode() {
    if (wait || busy) return;
    setError('');
    setNotice('');
    resend.mutate(email, {
      onSuccess: () => {
        setDigits(Array.from({ length: 6 }, () => ''));
        setNow(Date.now());
        setNotice('A new code has been sent.');
      },
      onError: (failure) => {
        setNow(Date.now());
        setError(authErrorMessage(failure, 'Could not resend your code. Please try again.'));
      },
    });
  }

  if (!email) return <Redirect href="/(auth)/login" />;

  return (
    <AuthShell
      backgroundColor="#ffffff"
      contentContainerStyle={styles.content}
      innerStyle={styles.inner}
      footer={
        <SetupButton
          label={verify.isPending ? 'Verifying...' : 'Continue'}
          onPress={verifyCode}
          disabled={!isComplete || busy}
          accessibilityState={{ busy: verify.isPending }}
        />
      }>
      <StatusBar style="dark" />
      <View style={styles.intro}>
        <AuthLogo />
        <Text style={styles.heading}>Check your email</Text>
        <Text style={styles.description}>
          Enter your 6-digit sign-in code
          {email ? <Text style={styles.email}>{`\nfor ${email}`}</Text> : null}.
        </Text>
      </View>
      <View style={styles.form}>
        <Text style={styles.codeLabel}>Verification code</Text>
        <OtpCodeInput
          value={digits}
          editable={!busy}
          onChange={(next) => {
            setDigits(next);
            setError('');
          }}
        />
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {!!notice && (
          <Text accessibilityLiveRegion="polite" style={styles.description}>
            {notice}
          </Text>
        )}
        {testMode && (
          <Text style={styles.description}>Development test sign-in: use code 123456.</Text>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy || wait > 0}
        accessibilityState={{ disabled: busy || wait > 0 }}
        onPress={resendCode}
        style={styles.linkButton}>
        <Text style={[styles.backLink, (busy || wait > 0) && styles.mutedLink]}>
          {resend.isPending
            ? 'Sending code...'
            : wait > 0
              ? `Resend code in ${wait}s`
              : 'Resend code'}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => router.replace('/(auth)/login')}
        style={styles.linkButton}>
        <Text style={styles.backLink}>Change email address</Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: 'flex-start',
  },
  inner: {
    flexGrow: 1,
    paddingTop: 48,
    gap: 20,
  },
  intro: {
    width: '100%',
    alignItems: 'center',
    gap: 4,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: 22,
    fontWeight: '600',
    color: '#141413',
    width: '100%',
    textAlign: 'center',
    letterSpacing: -0.4,
    lineHeight: 28,
  },
  description: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: '#61615c',
    textAlign: 'center',
    lineHeight: 22,
  },
  email: {
    color: '#141413',
    fontFamily: fonts.semibold,
  },
  form: {
    width: '100%',
    gap: 14,
    marginTop: 20,
  },
  codeLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: '#000000',
    marginBottom: -8,
  },
  backLink: {
    fontSize: 14,
    fontFamily: fonts.semibold,
    color: '#61615c',
    textDecorationLine: 'underline',
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 21,
    color: '#dc2626',
    textAlign: 'center',
  },
  linkButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  mutedLink: { color: '#8b8b84', textDecorationLine: 'none' },
});
