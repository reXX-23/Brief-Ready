import type { Brief } from '@repo/core';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppBottomSheet, SheetInput } from '@/components/shared/app-bottom-sheet';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function BriefMembersSheet({
  visible,
  brief,
  onClose,
  onPersist,
}: {
  visible: boolean;
  brief: Brief;
  onClose: () => void;
  onPersist: (next: Brief) => boolean;
}) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const styles = useThemedStyles(createStyles);
  const members = brief.members ?? [];
  function addMember() {
    const trimmed = email.trim();
    setMessage('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid email address.');
      return;
    }
    if (members.some((member) => member.toLowerCase() === trimmed.toLowerCase())) {
      setError('This member is already listed.');
      return;
    }
    if (members.length >= 20) {
      setError('This brief can list up to 20 members.');
      return;
    }
    if (!onPersist({ ...brief, members: [...members, trimmed] })) {
      setError('Could not save the member. Please try again.');
      return;
    }
    setEmail('');
    setError('');
    setMessage('Member added to this brief.');
  }
  return (
    <AppBottomSheet
      visible={visible}
      size="compact"
      title="Invite member"
      onClose={onClose}
      actionLabel="Add member to brief"
      onAction={addMember}
      actionDisabled={!email.trim()}
      onDismiss={() => {
        setEmail('');
        setError('');
        setMessage('');
      }}>
      <Text style={styles.body}>
        Add someone to this brief’s member list. Email invitations and shared access aren’t
        available yet.
      </Text>
      <SheetInput
        label="Email address"
        accessibilityLabel="Member email address"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setError('');
          setMessage('');
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        maxLength={80}
        placeholder="name@example.com"
        returnKeyType="done"
        onSubmitEditing={addMember}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={styles.body}>
          {message}
        </Text>
      )}
      {members.length > 0 && (
        <View style={styles.members}>
          <Text style={styles.heading}>Members · {members.length}</Text>
          {members.map((member) => (
            <Text key={member} style={styles.member}>
              {member}
            </Text>
          ))}
        </View>
      )}
    </AppBottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 23, color: colors.textSecondary },
    heading: { fontFamily: fonts.semibold, fontSize: 16, color: colors.foreground },
    members: { gap: 10 },
    member: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.foreground },
    error: { fontFamily: fonts.medium, fontSize: 15, color: colors.danger },
  });
