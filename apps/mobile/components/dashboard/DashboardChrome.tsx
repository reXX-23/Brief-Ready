import { usePathname, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { Icon } from '@/components/icons/Icon';
import { SlidingDrawer } from '@/components/layout/SlidingDrawer';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

function initials(name?: string): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BR';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
}

export function DashboardTopBar({
  title,
  backgroundColor,
  showBrand = true,
}: {
  title?: string;
  backgroundColor?: string;
  showBrand?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { workspace, profile } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [briefsExpanded, setBriefsExpanded] = useState(false);
  const afterClose = useRef<(() => void) | null>(null);
  const openFromEdge = usePanGesture({
    enabled: !drawerOpen,
    activeOffsetX: 12,
    failOffsetY: [-16, 16],
    maxPointers: 1,
    runOnJS: true,
    onDeactivate: (event) => {
      if (event.canceled) return;
      if (event.translationX > 40 || (event.translationX > 12 && event.velocityX > 450)) {
        setDrawerOpen(true);
      }
    },
  });

  function closeDrawer(action?: () => void) {
    afterClose.current = action ?? null;
    setDrawerOpen(false);
  }

  function openSettings() {
    closeDrawer(() => router.push('/(dashboard)/settings'));
  }

  function navigateTo(href: string) {
    closeDrawer(() => router.replace(href as never));
  }

  const isHome = pathname === '/' || pathname === '/(dashboard)';
  const isBriefs = pathname.startsWith('/briefs');
  const recentBriefs = [...workspace.briefs]
    .sort(
      (a, b) =>
        (Date.parse(b.updatedAt ?? b.createdAt) || 0) -
        (Date.parse(a.updatedAt ?? a.createdAt) || 0)
    )
    .slice(0, 2);

  return (
    <>
      <View style={[styles.topBar, backgroundColor ? { backgroundColor } : undefined]}>
        <Pressable
          onPress={() => setDrawerOpen(true)}
          accessibilityRole="button"
          accessibilityState={{ expanded: drawerOpen }}
          accessibilityLabel="Open navigation menu"
          style={styles.circleBtn}>
          <Icon name="menu" size={18} color={colors.foreground} />
        </Pressable>

        {showBrand ? (
          <Pressable onPress={() => router.replace('/(dashboard)')} style={styles.brandCenter}>
            <Image
              source={require('../../assets/images/brief-ready-mark.png')}
              style={styles.brandMark}
              resizeMode="contain"
            />
            <Text style={styles.brandWord} numberOfLines={1}>
              {title ?? 'BriefReady'}
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => router.push('/(dashboard)/search')}
          accessibilityLabel="Search briefs"
          style={styles.circleBtn}>
          <Icon name="search" size={18} color={colors.foreground} />
        </Pressable>
      </View>

      <GestureDetector gesture={openFromEdge}>
        <View
          collapsable={false}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={styles.drawerEdge}
        />
      </GestureDetector>

      <SlidingDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onDismiss={() => {
          const action = afterClose.current;
          afterClose.current = null;
          action?.();
        }}>
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={() => closeDrawer()}
          style={styles.drawerPanel}>
          {/* Drawer Header */}
          <View style={styles.drawerHeader}>
            <View style={styles.drawerBrand}>
              <Image
                source={require('../../assets/images/brief-ready-mark.png')}
                style={styles.drawerMark}
                resizeMode="contain"
              />
              <Text style={styles.drawerWord}>BriefReady</Text>
            </View>
            <Pressable
              onPress={() => closeDrawer()}
              accessibilityRole="button"
              accessibilityLabel="Close navigation menu"
              style={styles.bellBtn}>
              <Icon name="close" size={20} color={colors.foreground} />
            </Pressable>
          </View>

          {/* Nav Items */}
          <ScrollView style={styles.navScroll} showsVerticalScrollIndicator={false}>
            <Pressable
              onPress={() => navigateTo('/(dashboard)')}
              style={[styles.navRow, isHome && styles.navRowActive]}>
              <Icon
                name="home"
                size={18}
                color={isHome ? colors.foreground : colors.textSecondary}
              />
              <Text style={[styles.navText, isHome && styles.navTextActive]}>Home</Text>
            </Pressable>

            <Pressable
              onPress={() => setBriefsExpanded((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: briefsExpanded }}
              style={[styles.navRow, isBriefs && styles.navRowActive]}>
              <Icon
                name="grid"
                size={18}
                color={isBriefs ? colors.foreground : colors.textSecondary}
              />
              <Text style={[styles.navText, isBriefs && styles.navTextActive, { flex: 1 }]}>
                Briefs
              </Text>
              <View style={{ transform: [{ rotate: briefsExpanded ? '0deg' : '-90deg' }] }}>
                <Icon name="chevron" size={15} color={colors.textSecondary} />
              </View>
            </Pressable>

            {briefsExpanded ? (
              <View style={styles.subTree}>
                {recentBriefs.map((b) => (
                  <Pressable
                    key={b.id}
                    onPress={() => {
                      closeDrawer(() =>
                        router.push(
                          b.planning
                            ? `/(dashboard)/briefs/${encodeURIComponent(b.id)}/plan`
                            : `/(dashboard)/briefs/${encodeURIComponent(b.id)}`
                        )
                      );
                    }}
                    style={styles.subRow}
                    accessibilityRole="button">
                    <Icon name="brief" size={15} color={colors.textMuted} />
                    <Text style={styles.subText} numberOfLines={1}>
                      {b.title}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => navigateTo('/(dashboard)/briefs')}
                  style={styles.subRow}>
                  <Icon name="list" size={15} color={colors.textMuted} />
                  <Text style={styles.subTextAll}>All briefs</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.divider} />

            <Pressable
              onPress={() => navigateTo('/(dashboard)/templates')}
              style={[styles.navRow, pathname === '/templates' && styles.navRowActive]}>
              <Icon name="templates" size={18} color={colors.textSecondary} />
              <Text style={styles.navText}>Templates</Text>
            </Pressable>

            <Pressable
              onPress={() => navigateTo('/(dashboard)/sources')}
              style={[styles.navRow, pathname === '/sources' && styles.navRowActive]}>
              <Icon name="attachment" size={18} color={colors.textSecondary} />
              <Text style={styles.navText}>Sources</Text>
            </Pressable>

            <Pressable
              onPress={() => closeDrawer(() => router.push('/(dashboard)/workflows'))}
              style={styles.navRow}>
              <Icon name="workflow" size={18} color={colors.textSecondary} />
              <Text style={styles.navText}>Workflows</Text>
            </Pressable>
          </ScrollView>

          {/* Drawer Footer */}
          <View style={styles.drawerFooter}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{initials(profile.name)}</Text>
            </View>
            <Text style={styles.profileName} numberOfLines={1}>
              {profile.name || 'Your workspace'}
            </Text>
            <Pressable
              onPress={openSettings}
              accessibilityLabel="Workspace settings"
              style={styles.settingsButton}>
              <Icon name="settings" size={18} color="#626973" />
            </Pressable>
          </View>
        </View>
      </SlidingDrawer>
    </>
  );
}

/**
 * Kept as a no-op export so existing sub-screens compile cleanly while drawer handles navigation.
 */
export function DashboardBottomNav() {
  return null;
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    drawerEdge: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: 24,
      zIndex: 10,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: colors.background,
    },
    circleBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandCenter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexShrink: 1,
      paddingHorizontal: 10,
    },
    brandMark: {
      width: 22,
      height: 22,
    },
    brandWord: {
      fontFamily: fonts.heading,
      fontSize: 18,
      color: colors.foreground,
      letterSpacing: -0.3,
    },
    drawerPanel: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRightWidth: 1,
      borderRightColor: colors.border,
      paddingHorizontal: 16,
      paddingVertical: 16,
      gap: 16,
    },
    drawerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    drawerBrand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    drawerMark: {
      width: 24,
      height: 24,
    },
    drawerWord: {
      fontFamily: fonts.heading,
      fontSize: 20,
      color: colors.foreground,
      letterSpacing: -0.4,
    },
    bellBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    navScroll: {
      flex: 1,
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 12,
      borderRadius: radii.md,
    },
    navRowActive: {
      backgroundColor: colors.surfaceSubtle,
    },
    navText: {
      fontFamily: fonts.medium,
      fontSize: 15,
      color: colors.textSecondary,
    },
    navTextActive: {
      fontFamily: fonts.heading,
      color: colors.foreground,
    },
    subTree: {
      marginLeft: 20,
      paddingLeft: 14,
      borderLeftWidth: 1,
      borderLeftColor: colors.borderStrong,
      marginVertical: 4,
      gap: 2,
    },
    subRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 9,
      paddingHorizontal: 8,
    },
    subText: {
      flex: 1,
      fontFamily: fonts.body,
      fontSize: 14,
      color: colors.textSecondary,
    },
    subTextAll: {
      fontFamily: fonts.medium,
      fontSize: 14,
      color: colors.foreground,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 10,
    },
    drawerFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 8,
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    profileName: {
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: 14,
      color: colors.foreground,
    },
    avatarCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      fontFamily: fonts.heading,
      fontSize: 14,
      color: colors.foreground,
    },
    settingsButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: '#e5e7eb',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
