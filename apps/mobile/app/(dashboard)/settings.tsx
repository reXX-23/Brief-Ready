import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/Icon';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { SettingsRow } from '@/components/settings/settings-row';
import { PageHeading } from '@/components/shared/page-heading';
import { AppBottomSheet, SheetInput } from '@/components/shared/app-bottom-sheet';
import { createWelcomeBrief } from '@/lib/welcome-brief';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors, type ThemeMode } from '@/theme/tokens';
import { useSignOut } from '@/hooks/use-auth';
import { DeleteAccountSheet } from '@/components/settings/delete-account-sheet';

type SettingItem = {
  title: string;
  subtitle?: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean;
};
const themeLabels: Record<ThemeMode, string> = {
  system: 'Use device setting',
  light: 'Light',
  dark: 'Dark',
};

export default function SettingsScreen() {
  const router = useRouter();
  const { workspace, profile, save } = useWorkspace();
  const logout = useSignOut();
  const { colors, isDark, mode, setMode } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [query, setQuery] = useState('');
  const [pane, setPane] = useState<
    'workspace' | 'appearance' | 'profile' | 'storage' | 'delete-account' | null
  >(null);
  const [name, setName] = useState(workspace.name);
  const [error, setError] = useState('');
  const initials =
    profile.name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'BR';

  function openGuide() {
    const guide =
      workspace.briefs.find(
        (brief) => brief.templateName === 'Welcome guide' || brief.title === 'Welcome to BriefReady'
      ) ?? createWelcomeBrief();
    if (
      !workspace.briefs.some((brief) => brief.id === guide.id) &&
      !save({ briefs: [guide, ...workspace.briefs] })
    ) {
      Alert.alert('Could not save guide', 'Please try again.');
      return;
    }
    router.push(`/(dashboard)/briefs/${encodeURIComponent(guide.id)}`);
  }
  function saveWorkspace() {
    if (!name.trim()) return;
    if (!save({ name: name.trim() })) {
      setError('Could not save the workspace name. Please try again.');
      return;
    }
    setPane(null);
  }
  const groups: SettingItem[][] = [
    [
      {
        title: 'Workspace',
        subtitle: workspace.name,
        icon: 'grid',
        onPress: () => {
          setName(workspace.name);
          setError('');
          setPane('workspace');
        },
      },
      {
        title: 'Appearance',
        subtitle: themeLabels[mode],
        icon: 'image',
        onPress: () => setPane('appearance'),
      },
    ],
    [
      {
        title: 'Briefs',
        subtitle: `${workspace.briefs.length} saved on this device`,
        icon: 'brief',
        onPress: () => router.push('/(dashboard)/briefs'),
      },
      {
        title: 'Templates',
        subtitle: 'Start with a ready-made brief',
        icon: 'templates',
        onPress: () => router.push('/(dashboard)/templates'),
      },
      {
        title: 'Sources',
        subtitle: 'Manage your reference material',
        icon: 'attachment',
        onPress: () => router.push('/(dashboard)/sources'),
      },
    ],
    [
      {
        title: 'Profile',
        subtitle: profile.name || 'Your profile',
        icon: 'person',
        onPress: () => setPane('profile'),
      },
      {
        title: 'Storage',
        subtitle: 'Your briefs and sources',
        icon: 'table',
        onPress: () => setPane('storage'),
      },
      {
        title: 'Help & welcome guide',
        subtitle: 'Learn how BriefReady works',
        icon: 'help',
        onPress: openGuide,
      },
    ],
    [
      {
        title: 'Delete account',
        subtitle: 'Permanently delete your account and owned workspaces',
        icon: 'trash',
        destructive: true,
        onPress: () => {
          setPane('delete-account');
        },
      },
      {
        title: 'Sign out',
        subtitle: 'Your saved briefs stay on this device',
        icon: 'back',
        destructive: true,
        onPress: () =>
          Alert.alert(
            'Sign out?',
            'You will return to the welcome screen. Your saved briefs will stay on this device.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Sign out',
                style: 'destructive',
                onPress: () => {
                  if (logout.isPending) return;
                  logout.mutate(undefined, {
                    onError: () =>
                      Alert.alert(
                        'Sign-out notice',
                        'Could not finish signing out. Please check your connection and try again.'
                      ),
                  });
                },
              },
            ]
          ),
      },
    ],
  ];
  const search = query.trim().toLowerCase();
  const filtered = groups
    .map((group) =>
      group.filter((item) => `${item.title} ${item.subtitle ?? ''}`.toLowerCase().includes(search))
    )
    .filter((group) => group.length > 0);
  const paneTitle =
    pane === 'workspace'
      ? 'Workspace'
      : pane === 'appearance'
        ? 'Appearance'
        : pane === 'profile'
          ? 'Profile'
          : pane === 'delete-account'
            ? 'Delete account'
            : 'Storage';

  return (
    <SafeScreen backgroundColor={isDark ? colors.background : '#f1f2f3'}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}>
        <View style={styles.navigation}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(dashboard)'))}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.back}>
            <Icon name="back" size={21} color={colors.foreground} />
          </Pressable>
          <Pressable
            onPress={() => setPane('profile')}
            accessibilityRole="button"
            accessibilityLabel="View profile"
            style={styles.avatar}>
            <Text style={styles.initials}>{initials}</Text>
          </Pressable>
        </View>
        <PageHeading title="Settings" />
        <View style={styles.search}>
          <Icon name="search" size={20} color={colors.textSecondary} />
          <TextInput
            accessibilityLabel="Search settings"
            placeholder="Search settings"
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={setQuery}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {!!query && (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}>
              <Icon name="close" size={17} color={colors.textSecondary} />
            </Pressable>
          )}
        </View>
        {filtered.map((group) => (
          <View key={group[0]!.title} style={styles.group}>
            {group.map((item, index) => (
              <SettingsRow key={item.title} {...item} last={index === group.length - 1} />
            ))}
          </View>
        ))}
        {filtered.length === 0 && <Text style={styles.body}>No settings match your search.</Text>}
      </ScrollView>
      <AppBottomSheet
        visible={pane !== null && pane !== 'delete-account'}
        size="compact"
        title={paneTitle}
        onClose={() => setPane(null)}
        onAction={pane === 'workspace' ? saveWorkspace : undefined}
        actionLabel="Save workspace name"
        actionDisabled={!name.trim()}>
        {pane === 'workspace' && (
          <>
            <SheetInput
              label="Workspace name"
              value={name}
              onChangeText={(text) => {
                setName(text);
                setError('');
              }}
              maxLength={80}
              style={styles.sheetInput}
            />
            {!!error && (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            )}
          </>
        )}
        {pane === 'appearance' && (
          <View style={styles.group}>
            {(['system', 'light', 'dark'] as const).map((option, index) => (
              <SettingsRow
                key={option}
                title={themeLabels[option]}
                icon="image"
                selected={mode === option}
                last={index === 2}
                onPress={() => {
                  setMode(option);
                  setPane(null);
                }}
              />
            ))}
          </View>
        )}
        {pane === 'profile' && (
          <View style={styles.info}>
            <Text style={styles.infoTitle}>{profile.name || 'Your profile'}</Text>
            <Text style={styles.body}>{profile.role || 'No role set'}</Text>
            {!!profile.dob && <Text style={styles.body}>Birthday: {profile.dob}</Text>}
          </View>
        )}
        {pane === 'storage' && (
          <View style={styles.info}>
            <Text style={styles.infoTitle}>Saved on this device</Text>
            <Text style={styles.body}>{workspace.briefs.length} briefs</Text>
            <Text style={styles.body}>{workspace.sources.length} sources</Text>
            <Text style={styles.body}>
              Your briefs, notes, and attachments are stored locally. They are not automatically
              synced to other devices.
            </Text>
          </View>
        )}
      </AppBottomSheet>
      {pane === 'delete-account' && <DeleteAccountSheet onClose={() => setPane(null)} />}
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    content: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
    navigation: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 4,
    },
    back: { width: 40, height: 40, justifyContent: 'center' },
    avatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: '#36383c',
      alignItems: 'center',
      justifyContent: 'center',
    },
    initials: { fontFamily: fonts.semibold, fontSize: 12, color: '#ffffff' },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 999,
      paddingHorizontal: 15,
      backgroundColor: isDark ? colors.surface : '#ffffff',
      marginBottom: 4,
    },
    input: {
      flex: 1,
      minWidth: 0,
      minHeight: 48,
      fontFamily: fonts.semibold,
      fontSize: 14,
      color: colors.foreground,
    },
    group: {
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: isDark ? colors.surface : '#ffffff',
    },
    body: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 23, color: colors.textSecondary },
    info: { gap: 12, paddingBottom: 10 },
    infoTitle: {
      fontFamily: fonts.semibold,
      fontSize: 20,
      lineHeight: 28,
      color: colors.foreground,
    },
    sheetInput: { fontFamily: fonts.semibold },
    error: { fontFamily: fonts.semibold, fontSize: 14, color: colors.danger },
  });
