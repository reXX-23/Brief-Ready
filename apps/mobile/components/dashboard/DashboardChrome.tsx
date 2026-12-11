import { usePathname, useRouter } from "expo-router";
import { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icons/Icon";
import type { IconName } from "@/components/icons/Icon";
import { AppInput, Button } from "@/components/ui";
import { useWorkspace } from "@/store/workspace-store";
import { colors, fonts, radii } from "@/theme/tokens";

const NAV_ITEMS: readonly { label: string; href: string; icon: IconName }[] = [
  { label: "Home", href: "/(dashboard)", icon: "home" },
  { label: "Briefs", href: "/(dashboard)/briefs", icon: "brief" },
  { label: "Templates", href: "/(dashboard)/templates", icon: "templates" },
  { label: "Sources", href: "/(dashboard)/sources", icon: "attachment" },
];

export function DashboardTopBar({ title }: { title?: string }) {
  const router = useRouter();
  const { workspace, save, resetOnboarding } = useWorkspace();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState(workspace.name);

  function saveSettings() {
    const trimmed = workspaceName.trim();
    if (trimmed) save({ name: trimmed });
    setSettingsOpen(false);
  }

  return (
    <>
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image source={require("../../assets/images/logo.png")} style={styles.logo} resizeMode="contain" />
          <View>
            <Text style={styles.workspaceName} numberOfLines={1}>
              {title ?? workspace.name}
            </Text>
            <Text style={styles.workspaceMeta}>{workspace.briefs.length} briefs</Text>
          </View>
        </View>
        <View style={styles.topActions}>
          <Pressable
            onPress={() => router.push("/(dashboard)/workflows")}
            accessibilityLabel="Workflows"
            style={styles.iconBtn}
          >
            <Icon name="workflow" size={18} color={colors.foreground} />
          </Pressable>
          <Pressable
            onPress={() => router.push("/(dashboard)/search")}
            accessibilityLabel="Search"
            style={styles.iconBtn}
          >
            <Icon name="search" size={18} color={colors.foreground} />
          </Pressable>
          <Pressable
            onPress={() => {
              setWorkspaceName(workspace.name);
              setSettingsOpen(true);
            }}
            accessibilityLabel="Workspace settings"
            style={styles.iconBtn}
          >
            <Icon name="settings" size={18} color={colors.foreground} />
          </Pressable>
        </View>
      </View>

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

export function DashboardBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bottomNav, { paddingBottom: Math.max(10, insets.bottom) }]}>
      {NAV_ITEMS.map((item) => {
        const active =
          item.href === "/(dashboard)"
            ? pathname === "/" || pathname === "/(dashboard)"
            : pathname.startsWith(item.href.replace("/(dashboard)", ""));
        return (
          <Pressable
            key={item.href}
            onPress={() => router.replace(item.href as never)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={styles.navItem}
          >
            <Icon name={item.icon} size={20} color={active ? colors.foreground : colors.textMuted} />
            <Text style={[styles.navLabel, active && styles.navLabelActive]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  logo: {
    width: 28,
    height: 28,
  },
  workspaceName: {
    fontFamily: fonts.heading,
    fontSize: 16,
    fontWeight: "600",
    color: colors.foreground,
  },
  workspaceMeta: {
    fontSize: 12,
    color: colors.textMuted,
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomNav: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    paddingHorizontal: 8,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.textMuted,
  },
  navLabelActive: {
    color: colors.foreground,
    fontWeight: "600",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.surface,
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
    fontWeight: "600",
    color: colors.foreground,
  },
  modalActions: {
    gap: 10,
  },
});
