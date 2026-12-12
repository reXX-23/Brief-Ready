import type { Brief } from '@repo/core';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { DataTable, type TableColumn } from '@/components/shared/data-table';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';
import { BriefActions } from './brief-actions';
import { BriefPill, BriefProgress, BriefStatus, briefDate } from './brief-metadata';
import { LibraryToolbar, type LibrarySort, type LibraryView } from './library-toolbar';
import { NewBriefDialog } from './new-brief-dialog';

export function BriefLibrary({ title = 'Recent briefs' }: { title?: string }) {
  const { workspace } = useWorkspace();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<LibrarySort>('recent');
  const [view, setView] = useState<LibraryView>('table');
  const [newOpen, setNewOpen] = useState(false);
  const briefs = useMemo(() => {
    const search = query.trim().toLowerCase();
    const result = workspace.briefs.filter((brief) =>
      [brief.title, brief.category, brief.request].some((value) =>
        value.toLowerCase().includes(search)
      )
    );
    const timestamp = (brief: Brief) => new Date(brief.updatedAt ?? brief.createdAt).getTime() || 0;
    return result.sort((a, b) =>
      sort === 'name'
        ? a.title.localeCompare(b.title)
        : sort === 'oldest'
          ? timestamp(a) - timestamp(b)
          : timestamp(b) - timestamp(a)
    );
  }, [workspace.briefs, query, sort]);

  function openBrief(brief: Brief) {
    router.push(
      brief.planning
        ? `/(dashboard)/briefs/${encodeURIComponent(brief.id)}/plan`
        : `/(dashboard)/briefs/${encodeURIComponent(brief.id)}`
    );
  }
  function name(brief: Brief) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${brief.title || 'Untitled brief'}`}
        onPress={() => openBrief(brief)}
        style={styles.name}>
        <Icon name="brief" size={21} color={colors.foreground} />
        <Text style={styles.nameText} numberOfLines={2}>
          {brief.title || 'Untitled brief'}
        </Text>
      </Pressable>
    );
  }
  const columns: TableColumn<Brief>[] = [
    { key: 'brief', title: 'Brief', width: width < 600 ? 240 : 330, render: name },
    {
      key: 'type',
      title: 'Type',
      width: 130,
      render: (brief) => <BriefPill label={brief.category} tone="blue" />,
    },
    {
      key: 'details',
      title: 'Details',
      width: 130,
      render: (brief) => <BriefProgress brief={brief} />,
    },
    {
      key: 'status',
      title: 'Status',
      width: 165,
      render: (brief) => <BriefStatus brief={brief} />,
    },
    {
      key: 'members',
      title: 'Members',
      width: 140,
      render: (brief) => (
        <View
          accessible
          accessibilityLabel={
            brief.members?.length ? `Members: ${brief.members.join(', ')}` : 'No members added'
          }
          style={styles.members}>
          <View style={styles.memberIcon}>
            <Icon name="person" size={19} color={colors.foreground} />
          </View>
          <Text style={styles.meta}>{brief.members?.length || '—'}</Text>
        </View>
      ),
    },
    {
      key: 'date',
      title: 'Last edited',
      width: 165,
      render: (brief) => <Text style={styles.date}>{briefDate(brief)}</Text>,
    },
    {
      key: 'actions',
      title: 'Actions',
      width: 135,
      render: (brief) => <BriefActions brief={brief} />,
    },
  ];
  return (
    <View style={styles.library}>
      <View style={styles.headingRow}>
        <Text accessibilityRole="header" style={styles.heading}>
          {title}
        </Text>
        <BriefPill
          label={`${workspace.briefs.length} ${workspace.briefs.length === 1 ? 'brief' : 'briefs'}`}
        />
      </View>
      <LibraryToolbar
        query={query}
        onQueryChange={setQuery}
        sort={sort}
        onSortChange={setSort}
        view={view}
        onViewChange={setView}
        onNew={() => setNewOpen(true)}
      />
      {briefs.length === 0 ? (
        <View style={styles.empty}>
          <Icon name={query ? 'search' : 'brief'} size={30} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>
            {query ? 'No matching briefs' : 'Your next project starts here'}
          </Text>
          <Text style={styles.emptyText}>
            {query
              ? 'Try another name or project type.'
              : 'Create a brief or describe your project above.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            style={styles.emptyAction}
            onPress={() => (query ? setQuery('') : setNewOpen(true))}>
            <Text style={styles.emptyActionText}>
              {query ? 'Clear search' : 'Create your first brief'}
            </Text>
          </Pressable>
        </View>
      ) : view === 'table' ? (
        <View style={styles.tableWrap}>
          <DataTable
            columns={columns}
            data={briefs}
            keyExtractor={(brief) => brief.id}
            label="Project briefs, completion, status, members, and last update"
          />
          {width < 1100 && (
            <Text style={styles.hint}>Swipe across the table to see all details</Text>
          )}
        </View>
      ) : (
        <View style={view === 'grid' ? styles.grid : styles.list}>
          {briefs.map((brief) => (
            <View
              key={brief.id}
              style={[styles.card, view === 'grid' && { width: width >= 700 ? '48.5%' : '100%' }]}>
              {name(brief)}
              <View style={styles.cardRow}>
                <BriefPill label={brief.category} tone="blue" />
                <BriefStatus brief={brief} />
              </View>
              {view === 'grid' && !!brief.request && (
                <Text style={styles.request} numberOfLines={2}>
                  {brief.request}
                </Text>
              )}
              <View style={styles.cardRow}>
                <BriefProgress brief={brief} />
                <Text style={styles.meta}>{briefDate(brief)}</Text>
              </View>
              <View style={styles.cardFooter}>
                <Text style={styles.meta}>{brief.members?.length ?? 0} members</Text>
                <BriefActions brief={brief} />
              </View>
            </View>
          ))}
        </View>
      )}
      {newOpen && <NewBriefDialog onClose={() => setNewOpen(false)} />}
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    library: { gap: 20 },
    headingRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
    heading: {
      fontFamily: fonts.heading,
      fontSize: 23,
      letterSpacing: -0.5,
      color: colors.foreground,
    },
    name: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
    nameText: { flex: 1, fontFamily: fonts.body, fontSize: 16, color: colors.foreground },
    members: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    memberIcon: {
      width: 36,
      height: 36,
      borderRadius: 100,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? colors.surfaceMuted : '#efeeeb',
    },
    date: { fontFamily: fonts.body, fontSize: 14, color: colors.foreground },
    meta: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
    tableWrap: { gap: 10 },
    hint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
    list: { gap: 10 },
    card: {
      backgroundColor: isDark ? colors.surface : '#ffffff',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 16,
      gap: 14,
    },
    cardRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 10,
    },
    cardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 12,
    },
    request: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.textSecondary },
    empty: {
      padding: 28,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      alignItems: 'center',
      gap: 12,
      backgroundColor: isDark ? colors.surface : '#ffffff',
    },
    emptyTitle: {
      fontFamily: fonts.heading,
      fontSize: 18,
      color: colors.foreground,
      textAlign: 'center',
    },
    emptyText: {
      fontFamily: fonts.body,
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    emptyAction: {
      paddingHorizontal: 18,
      minHeight: 46,
      justifyContent: 'center',
      backgroundColor: colors.primary,
      borderRadius: 100,
      marginTop: 4,
    },
    emptyActionText: { fontFamily: fonts.medium, color: colors.primaryText, fontSize: 14 },
  });
