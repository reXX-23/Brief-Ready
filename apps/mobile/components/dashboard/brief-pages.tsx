import type { Brief } from '@repo/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';
import { BriefActions } from './brief-actions';
import { NewBriefDialog } from './new-brief-dialog';
import { createWelcomeBrief } from '@/lib/welcome-brief';
import { PageHeading } from '@/components/shared/page-heading';
import { JoinBriefSheet } from './join-brief-sheet';
import { SharedBriefs } from './shared-briefs';
import { BriefRowsSkeleton } from '@/components/brief-details/brief-skeleton';

export function BriefPages() {
  const { workspace, save, hydrated, cloudReady, cloudLoading, workspaceList, cloudId, refresh } =
    useWorkspace();
  const router = useRouter();
  const { colors } = useTheme();
  const iconColor = colors.textSecondary;
  const styles = useThemedStyles(createStyles);
  const [newOpen, setNewOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [sortByName, setSortByName] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [listOpen, setListOpen] = useState(true);
  const briefs = [...workspace.briefs].sort((a, b) =>
    sortByName
      ? a.title.localeCompare(b.title)
      : (Date.parse(b.updatedAt ?? b.createdAt) || 0) -
        (Date.parse(a.updatedAt ?? a.createdAt) || 0)
  );

  function showBriefsMenu() {
    Alert.alert('Briefs', undefined, [
      { text: 'Recently edited', onPress: () => setSortByName(false) },
      { text: 'Name A–Z', onPress: () => setSortByName(true) },
      { text: 'Open welcome guide', onPress: openWelcomeGuide },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function openWelcomeGuide() {
    const existing = workspace.briefs.find(
      (brief) => brief.templateName === 'Welcome guide' || brief.title === 'Welcome to BriefReady'
    );
    if (existing) {
      openBrief(existing);
      return;
    }
    const guide = createWelcomeBrief();
    if (!save({ briefs: [guide, ...workspace.briefs] })) {
      Alert.alert('Could not save guide', 'Free up device storage and try again.');
      return;
    }
    openBrief(guide);
  }

  function openBrief(brief: Brief) {
    router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}`);
  }

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <PageHeading title="Briefs" />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Join a brief"
          onPress={() => setJoinOpen(true)}
          style={styles.joinButton}>
          <Text style={styles.joinText}>Join</Text>
        </Pressable>
      </View>
      <View style={styles.workspaces}>
        {workspaceList.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: item.id === cloudId }}
            disabled={cloudLoading}
            onPress={() => void refresh(item.id)}
            style={[
              styles.workspaceChip,
              item.id === cloudId && { backgroundColor: colors.surfaceMuted },
            ]}>
            <Text style={styles.description}>{item.name}</Text>
          </Pressable>
        ))}
      </View>
      <View>
        <View style={styles.sectionHeader}>
          <Pressable
            onPress={() => setListOpen((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded: listOpen }}
            style={styles.sectionToggle}>
            <Text style={styles.sectionLabel}>{workspace.name}</Text>
            <View style={{ transform: [{ rotate: listOpen ? '0deg' : '-90deg' }] }}>
              <Icon name="chevron" size={13} color={iconColor} />
            </View>
          </Pressable>
          <Pressable
            onPress={showBriefsMenu}
            accessibilityRole="button"
            accessibilityLabel="Briefs menu"
            hitSlop={5}
            style={styles.menuButton}>
            <Icon name="more" size={18} color={iconColor} />
          </Pressable>
          <Pressable
            disabled={!cloudReady || cloudLoading}
            onPress={() => setNewOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Create a new brief"
            style={styles.iconButton}>
            <Icon name="plus" size={18} color={iconColor} />
          </Pressable>
        </View>
        {listOpen && (!hydrated || (cloudLoading && briefs.length === 0)) && <BriefRowsSkeleton />}
        {listOpen &&
          briefs.map((brief) => {
            const isExpanded = expanded.includes(brief.id);
            return (
              <View key={brief.id} style={styles.briefCard}>
                <View style={styles.row}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Details for ${brief.title}`}
                    accessibilityState={{ expanded: isExpanded }}
                    style={styles.expandButton}
                    onPress={() =>
                      setExpanded((current) =>
                        isExpanded
                          ? current.filter((id) => id !== brief.id)
                          : [...current, brief.id]
                      )
                    }>
                    <View style={{ transform: [{ rotate: isExpanded ? '0deg' : '-90deg' }] }}>
                      <Icon name="chevron" size={16} color={iconColor} />
                    </View>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${brief.title}`}
                    onPress={() => openBrief(brief)}
                    style={({ pressed }) => [styles.briefLink, pressed && styles.pressed]}>
                    <Icon name="brief" size={18} color={iconColor} />
                    <View style={styles.briefText}>
                      <Text numberOfLines={1} style={styles.briefTitle}>
                        {brief.title || 'Untitled brief'}
                      </Text>
                    </View>
                  </Pressable>
                  <BriefActions brief={brief} compact />
                  <Pressable
                    onPress={() => setNewOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Create a new brief"
                    style={styles.iconButton}>
                    <Icon name="plus" size={18} color={iconColor} />
                  </Pressable>
                </View>
                {isExpanded && (
                  <View style={styles.details}>
                    {!!brief.request && (
                      <Text numberOfLines={3} style={styles.description}>
                        {brief.request}
                      </Text>
                    )}
                    <Text style={styles.description}>{brief.category}</Text>
                  </View>
                )}
              </View>
            );
          })}
        {listOpen && cloudReady && !cloudLoading && briefs.length === 0 && (
          <View style={styles.empty}>
            <Icon name="brief" size={28} color={colors.textMuted} />
            <Text style={styles.description}>Your briefs will appear here.</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setNewOpen(true)}
              style={styles.emptyAction}>
              <Text style={styles.briefTitle}>Create a brief</Text>
            </Pressable>
          </View>
        )}
      </View>
      {newOpen && <NewBriefDialog onClose={() => setNewOpen(false)} />}
      <SharedBriefs />
      {joinOpen && <JoinBriefSheet onClose={() => setJoinOpen(false)} />}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { gap: 16 },
    headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    joinButton: {
      backgroundColor: '#000000',
      minHeight: 44,
      paddingHorizontal: 22,
      borderRadius: 22,
      justifyContent: 'center',
    },
    joinText: { color: '#ffffff', fontFamily: fonts.semibold, fontSize: 14 },
    workspaces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    workspaceChip: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      minHeight: 40,
      paddingHorizontal: 12,
      justifyContent: 'center',
    },
    sectionLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary },
    sectionHeader: { flexDirection: 'row', alignItems: 'center' },
    sectionToggle: { flex: 1, minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4 },
    iconButton: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
    menuButton: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 17,
    },
    briefCard: {},
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
    briefText: { flex: 1, minWidth: 0 },
    expandButton: { width: 28, minHeight: 44, alignItems: 'flex-start', justifyContent: 'center' },
    briefLink: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 44,
    },
    briefTitle: {
      flexShrink: 1,
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 24,
      color: colors.foreground,
    },
    details: {
      marginLeft: 45,
      paddingLeft: 14,
      paddingBottom: 16,
      paddingTop: 4,
      borderLeftWidth: 1,
      borderLeftColor: colors.border,
      gap: 12,
    },
    description: {
      fontFamily: fonts.medium,
      fontSize: 12,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    empty: { alignItems: 'center', paddingVertical: 32, gap: 12 },
    emptyAction: {
      minHeight: 44,
      paddingHorizontal: 16,
      justifyContent: 'center',
      borderRadius: 10,
      backgroundColor: colors.surfaceMuted,
    },
    pressed: { opacity: 0.6 },
  });
