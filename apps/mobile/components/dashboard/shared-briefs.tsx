import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { BriefRowsSkeleton } from '@/components/brief-details/brief-skeleton';
import { sharingApi } from '@/lib/api/sharing';
import { useAuthStore } from '@/store/auth-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function SharedBriefs() {
  const userId = useAuthStore((state) => state.session?.user.id);
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [listOpen, setListOpen] = useState(true);
  const [expanded, setExpanded] = useState<string[]>([]);
  const query = useQuery({
    queryKey: ['guest-briefs', userId],
    enabled: !!userId,
    queryFn: ({ signal }) => sharingApi.guestBriefs(signal),
    staleTime: 0,
  });
  if (!query.data?.length && !query.error && !query.isPending) return null;
  if (!userId) return null;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: listOpen }}
        onPress={() => setListOpen((current) => !current)}
        style={styles.sectionToggle}>
        <Text style={styles.sectionLabel}>Shared with you</Text>
        <View style={{ transform: [{ rotate: listOpen ? '0deg' : '-90deg' }] }}>
          <Icon name="chevron" size={13} color={colors.textSecondary} />
        </View>
      </Pressable>
      {listOpen && query.isPending && <BriefRowsSkeleton count={2} />}
      {query.error && (
        <Pressable
          accessibilityRole="button"
          onPress={() => void query.refetch()}
          style={styles.error}>
          <Text style={{ color: colors.danger }}>{query.error.message} Tap to retry.</Text>
        </Pressable>
      )}
      {listOpen &&
        query.data?.map((brief) => {
          const isExpanded = expanded.includes(brief.id);
          return (
            <View key={brief.id}>
              <View style={styles.row}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Details for ${brief.title}`}
                  accessibilityState={{ expanded: isExpanded }}
                  style={styles.expandButton}
                  onPress={() =>
                    setExpanded((current) =>
                      current.includes(brief.id)
                        ? current.filter((id) => id !== brief.id)
                        : [...current, brief.id]
                    )
                  }>
                  <View style={{ transform: [{ rotate: isExpanded ? '0deg' : '-90deg' }] }}>
                    <Icon name="chevron" size={16} color={colors.textSecondary} />
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open shared brief ${brief.title}`}
                  onPress={() =>
                    router.push(
                      `/(dashboard)/shared-briefs/${encodeURIComponent(brief.id)}` as Href
                    )
                  }
                  style={({ pressed }) => [styles.briefLink, pressed && styles.pressed]}>
                  <Icon name="brief" size={18} color={colors.textSecondary} />
                  <View style={styles.briefText}>
                    <Text numberOfLines={1} style={styles.title}>
                      {brief.title || 'Untitled brief'}
                    </Text>
                  </View>
                </Pressable>
              </View>
              {isExpanded && (
                <View style={styles.details}>
                  <Text style={styles.description}>{brief.category}</Text>
                </View>
              )}
            </View>
          );
        })}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    sectionToggle: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4 },
    sectionLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
    expandButton: { width: 28, minHeight: 44, alignItems: 'flex-start', justifyContent: 'center' },
    briefLink: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 44,
    },
    briefText: { flex: 1, minWidth: 0 },
    title: {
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
    error: { minHeight: 44, justifyContent: 'center' },
    pressed: { opacity: 0.6 },
  });
