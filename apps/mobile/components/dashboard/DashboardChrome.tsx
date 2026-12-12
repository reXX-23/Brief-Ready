import { usePathname, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Dimensions, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icons/Icon";
import { AppInput, Button, SegmentedControl } from "@/components/ui";
import { useWorkspace } from "@/store/workspace-store";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors, ThemeMode } from "@/theme/tokens";

const DRAWER_WIDTH = Math.min(310, Dimensions.get("window").width * 0.82);

function initials(name?: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BR";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
}

export function DashboardTopBar({ title, backgroundColor, showBrand = true }: { title?: string; backgroundColor?: string; showBrand?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { workspace, profile, save, resetOnboarding } = useWorkspace();
  const { colors, mode, setMode } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [briefsExpanded, setBriefsExpanded] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState(workspace.name);
  const [slideAnim] = useState(() => new Animated.Value(-DRAWER_WIDTH));

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: drawerOpen ? 0 : -DRAWER_WIDTH,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [drawerOpen, slideAnim]);

  function navigateTo(href: string) {
    setDrawerOpen(false);
    router.replace(href as never);
  }

  function saveSettings() {
    const trimmed = workspaceName.trim();
    if (trimmed) save({ name: trimmed });
    setSettingsOpen(false);
  }

  const isHome = pathname === "/" || pathname === "/(dashboard)";
  const isBriefs = pathname.startsWith("/briefs");

  return (
    <>
      <View style={[styles.topBar, backgroundColor ? { backgroundColor } : undefined]}>
        <Pressable
          onPress={() => setDrawerOpen(true)}
          accessibilityLabel="Open navigation menu"
          style={styles.circleBtn}
        >
          <Icon name="menu" size={18} color={colors.foreground} />
        </Pressable>

        {showBrand ? <Pressable onPress={() => router.replace("/(dashboard)")} style={styles.brandCenter}>
          <Image
            source={require("../../assets/images/brief-ready-mark.png")}
            style={styles.brandMark}
            resizeMode="contain"
          />
          <Text style={styles.brandWord} numberOfLines={1}>
            {title ?? "BriefReady"}
          </Text>
        </Pressable> : null}

        <Pressable
          onPress={() => router.push("/(dashboard)/search")}
          accessibilityLabel="Search briefs"
          style={styles.circleBtn}
        >
          <Icon name="search" size={18} color={colors.foreground} />
        </Pressable>
      </View>

      {/* Base44-style Slide-Out Left Drawer */}
      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <Animated.View
            style={[
              styles.drawerPanel,
              {
                width: DRAWER_WIDTH,
                paddingTop: Math.max(16, insets.top + 8),
                paddingBottom: Math.max(16, insets.bottom + 8),
                transform: [{ translateX: slideAnim }],
              },
            ]}
          >
            {/* Drawer Header */}
            <View style={styles.drawerHeader}>
              <View style={styles.drawerBrand}>
                <Image
                  source={require("../../assets/images/brief-ready-mark.png")}
                  style={styles.drawerMark}
                  resizeMode="contain"
                />
                <Text style={styles.drawerWord}>BriefReady</Text>
              </View>
              <Pressable
                onPress={() => {
                  setDrawerOpen(false);
                  router.push("/(dashboard)/workflows");
                }}
                accessibilityLabel="Activity and workflows"
                style={styles.bellBtn}
              >
                <Icon name="bell" size={18} color={colors.foreground} />
                <View style={styles.bellDot} />
              </Pressable>
            </View>

            {/* Workspace Switcher */}
            <Pressable
              onPress={() => {
                setDrawerOpen(false);
                setWorkspaceName(workspace.name);
                setSettingsOpen(true);
              }}
              style={styles.workspaceCard}
            >
              <View style={styles.workspaceLeft}>
                <View style={styles.workspaceBadge}>
                  <Icon name="grid" size={14} color="#ffffff" />
                </View>
                <Text style={styles.workspaceLabel} numberOfLines={1}>
                  {workspace.name}
                </Text>
              </View>
              <Icon name="chevron" size={16} color={colors.textSecondary} />
            </Pressable>

            {/* Nav Items */}
            <ScrollView style={styles.navScroll} showsVerticalScrollIndicator={false}>
              <Pressable
                onPress={() => navigateTo("/(dashboard)")}
                style={[styles.navRow, isHome && styles.navRowActive]}
              >
                <Icon name="home" size={18} color={isHome ? colors.foreground : colors.textSecondary} />
                <Text style={[styles.navText, isHome && styles.navTextActive]}>Home</Text>
              </Pressable>

              <Pressable
                onPress={() => setBriefsExpanded((v) => !v)}
                style={[styles.navRow, isBriefs && styles.navRowActive]}
              >
                <Icon name="grid" size={18} color={isBriefs ? colors.foreground : colors.textSecondary} />
                <Text style={[styles.navText, isBriefs && styles.navTextActive, { flex: 1 }]}>Briefs</Text>
                <Icon name="chevron" size={15} color={colors.textSecondary} />
              </Pressable>

              {briefsExpanded ? (
                <View style={styles.subTree}>
                  {workspace.briefs.slice(0, 3).map((b) => (
                    <Pressable
                      key={b.id}
                      onPress={() => {
                        setDrawerOpen(false);
                        router.push(
                          b.planning
                            ? `/(dashboard)/briefs/${encodeURIComponent(b.id)}/plan`
                            : `/(dashboard)/briefs/${encodeURIComponent(b.id)}`
                        );
                      }}
                      style={styles.subRow}
                    >
                      <Text style={styles.subText} numberOfLines={1}>
                        {b.title}
                      </Text>
                    </Pressable>
                  ))}
                  <Pressable onPress={() => navigateTo("/(dashboard)/briefs")} style={styles.subRow}>
                    <Text style={styles.subTextAll}>All briefs</Text>
                  </Pressable>
                </View>
              ) : null}

              <View style={styles.divider} />

              <Pressable
                onPress={() => navigateTo("/(dashboard)/templates")}
                style={[styles.navRow, pathname === "/templates" && styles.navRowActive]}
              >
                <Icon name="templates" size={18} color={colors.textSecondary} />
                <Text style={styles.navText}>Templates</Text>
              </Pressable>

              <Pressable
                onPress={() => navigateTo("/(dashboard)/sources")}
                style={[styles.navRow, pathname === "/sources" && styles.navRowActive]}
              >
                <Icon name="attachment" size={18} color={colors.textSecondary} />
                <Text style={styles.navText}>Sources</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setDrawerOpen(false);
                  router.push("/(dashboard)/workflows");
                }}
                style={styles.navRow}
              >
                <Icon name="workflow" size={18} color={colors.textSecondary} />
                <Text style={styles.navText}>Workflows</Text>
              </Pressable>
            </ScrollView>

            {/* Drawer Footer */}
            <View style={styles.drawerFooter}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{initials(profile.name)}</Text>
              </View>
              <Pressable
                onPress={() => {
                  setDrawerOpen(false);
                  setWorkspaceName(workspace.name);
                  setSettingsOpen(true);
                }}
                accessibilityLabel="Workspace settings"
                style={styles.orangeFab}
              >
                <Icon name="settings" size={18} color="#141413" />
              </Pressable>
            </View>
          </Animated.View>

          <Pressable style={styles.backdropDismiss} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>

      {/* Workspace Settings Modal */}
      <Modal visible={settingsOpen} transparent animationType="fade" onRequestClose={() => setSettingsOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setSettingsOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Workspace settings</Text>
              <Pressable onPress={() => setSettingsOpen(false)} hitSlop={8}>
                <Icon name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <AppInput
              label="Workspace name"
              value={workspaceName}
              onChangeText={setWorkspaceName}
              placeholder="My workspace"
              maxLength={80}
            />
            <View style={{ gap: 6 }}>
              <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary }}>
                Appearance
              </Text>
              <SegmentedControl<ThemeMode>
                options={[
                  { value: "system", label: "System" },
                  { value: "dark", label: "Black" },
                  { value: "light", label: "White" },
                ]}
                value={mode}
                onChange={setMode}
              />
            </View>
            <View style={styles.modalActions}>
              <Button label="Save changes" onPress={saveSettings} />
              <Button
                label="Sign out / Reset onboarding"
                variant="danger"
                onPress={() => {
                  setSettingsOpen(false);
                  resetOnboarding();
                  router.replace("/(auth)/welcome");
                }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
    alignItems: "center",
    justifyContent: "center",
  },
  brandCenter: {
    flexDirection: "row",
    alignItems: "center",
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
  drawerOverlay: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  backdropDismiss: {
    flex: 1,
  },
  drawerPanel: {
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    paddingHorizontal: 16,
    gap: 16,
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  drawerBrand: {
    flexDirection: "row",
    alignItems: "center",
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
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  bellDot: {
    position: "absolute",
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  workspaceCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 10,
  },
  workspaceLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  workspaceBadge: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  workspaceLabel: {
    fontFamily: fonts.heading,
    fontSize: 15,
    color: colors.foreground,
    flex: 1,
  },
  navScroll: {
    flex: 1,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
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
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  subText: {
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fonts.heading,
    fontSize: 14,
    color: colors.foreground,
  },
  orangeFab: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    padding: 20,
    gap: 16,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    fontFamily: fonts.heading,
    fontSize: 18,
    color: colors.foreground,
  },
  modalActions: {
    gap: 10,
  },
  });
