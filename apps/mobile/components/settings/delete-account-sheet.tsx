import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppBottomSheet, SheetInput } from '@/components/shared/app-bottom-sheet';
import { authErrorMessage, useDeleteAccount } from '@/hooks/use-auth';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const [confirmation, setConfirmation] = useState('');
  const deletion = useDeleteAccount();
  const styles = useThemedStyles(createStyles);
  const disabled = confirmation !== 'DELETE' || deletion.isPending;
  return (
    <AppBottomSheet
      visible
      title="Delete account"
      size="compact"
      dismissible={!deletion.isPending}
      onClose={onClose}>
      <View style={styles.content}>
        <Text style={styles.title}>Delete your account permanently?</Text>
        <Text style={styles.body}>
          Your account and every workspace you own will be deleted, including their briefs and files
          for all members. Your uploaded files and this account&apos;s saved data on this device
          will also be removed.
        </Text>
        <Text style={styles.body}>
          You will leave shared workspaces owned by other people. Contributions in those workspaces
          remain. This cannot be undone.
        </Text>
        <SheetInput
          label="Type DELETE to confirm"
          value={confirmation}
          onChangeText={setConfirmation}
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!deletion.isPending}
          style={styles.input}
        />
        {deletion.error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {authErrorMessage(deletion.error, 'Could not delete your account. Please try again.')}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          accessibilityState={{ disabled, busy: deletion.isPending }}
          style={[styles.button, disabled && styles.disabled]}
          onPress={() => {
            if (!disabled) deletion.mutate();
          }}>
          <Text style={styles.buttonText}>
            {deletion.isPending ? 'Deleting account…' : 'Permanently delete account'}
          </Text>
        </Pressable>
      </View>
    </AppBottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: { gap: 16 },
    title: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 28, color: colors.foreground },
    body: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 23, color: colors.textSecondary },
    input: { fontFamily: fonts.semibold },
    error: { fontFamily: fonts.semibold, fontSize: 14, color: colors.danger },
    button: {
      minHeight: 52,
      padding: 16,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#b91c1c',
    },
    buttonText: { fontFamily: fonts.semibold, fontSize: 15, color: '#ffffff' },
    disabled: { opacity: 0.45 },
  });
