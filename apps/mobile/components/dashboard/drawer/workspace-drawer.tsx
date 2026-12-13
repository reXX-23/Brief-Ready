import { usePathname, useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/Icon';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';
import { DrawerItem } from './drawer-item';
import { DrawerProfile, DrawerWorkspaceCard } from './drawer-cards';

// Add new drawer destinations here. Keep the path equal to its Expo Router route.
const RESOURCE_ITEMS: { label: string; icon: IconName; path: string; href: Href }[] = [
  { label: 'Templates', icon: 'templates', path: '/templates', href: '/(dashboard)/templates' },
  { label: 'Sources', icon: 'attachment', path: '/sources', href: '/(dashboard)/sources' },
  { label: 'Workflows', icon: 'workflow', path: '/workflows', href: '/(dashboard)/workflows' },
];

export function WorkspaceDrawer({
  visible,
  onClose,
  onOpenSettings,
}: {
  visible: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { workspace, profile } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [briefsExpanded, setBriefsExpanded] = useState(true);

  function navigate(href: Href) {
    onClose();
    router.replace(href);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent>
      <View style={styles.overlay}>
        <View
          style={[
            styles.panel,
            {
              width: Math.min(320, width * 0.86),
              paddingTop: Math.max(20, insets.top + 12),
              paddingBottom: Math.max(20, insets.bottom + 12),
            },
          ]}>
          <View style={styles.header}>
            <View style={styles.brand}>
              <Image
                source={require('../../../assets/images/brief-ready-mark.png')}
                style={styles.mark}
                resizeMode="contain"
              />
              <Text style={styles.word}>BriefReady</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close navigation menu"
              onPress={onClose}
              style={styles.close}>
              <Icon name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>
          <DrawerWorkspaceCard name={workspace.name} onPress={onOpenSettings} />
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.navigation}
            showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionLabel}>WORKSPACE</Text>
            <DrawerItem
              label="Home"
              icon="home"
              active={pathname === '/' || pathname === '/(dashboard)'}
              onPress={() => navigate('/(dashboard)')}
            />
            <DrawerItem
              label="Briefs"
              icon="grid"
              active={pathname.startsWith('/briefs')}
              expanded={briefsExpanded}
              onPress={() => setBriefsExpanded((value) => !value)}
            />
            {briefsExpanded ? (
              <View style={styles.recent}>
                {workspace.briefs.slice(0, 3).map((brief) => {
                  const path = `/briefs/${encodeURIComponent(brief.id)}`;
                  const active = pathname === path || pathname.startsWith(`${path}/`);
                  return (
                    <Pressable
                      key={brief.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => navigate(`/(dashboard)${path}` as Href)}
                      style={({ pressed }) => [
                        styles.briefRow,
                        active && styles.briefActive,
                        pressed && styles.pressed,
                      ]}>
                      <Icon
                        name="brief"
                        size={15}
                        color={active ? colors.foreground : colors.textMuted}
                      />
                      <Text
                        numberOfLines={1}
                        style={[styles.briefTitle, active && styles.briefTitleActive]}>
                        {brief.title}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => navigate('/(dashboard)/briefs')}
                  style={styles.briefRow}>
                  <Text style={styles.allBriefs}>View all briefs</Text>
                </Pressable>
              </View>
            ) : null}
            <Text style={[styles.sectionLabel, styles.resourcesLabel]}>RESOURCES</Text>
            {RESOURCE_ITEMS.map((item) => (
              <DrawerItem
                key={item.path}
                label={item.label}
                icon={item.icon}
                active={pathname === item.path || pathname.startsWith(`${item.path}/`)}
                onPress={() => navigate(item.href)}
              />
            ))}
          </ScrollView>
          <DrawerProfile name={profile.name} onPress={onOpenSettings} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close navigation menu"
          onPress={onClose}
          style={styles.backdrop}
        />
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    overlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(15, 18, 24, 0.38)' },
    panel: {
      backgroundColor: isDark ? colors.background : '#f8f9fb',
      paddingHorizontal: 16,
      borderTopRightRadius: 24,
      borderBottomRightRadius: 24,
      gap: 20,
    },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
    mark: { width: 26, height: 26 },
    word: {
      fontFamily: fonts.heading,
      fontSize: 20,
      color: colors.foreground,
      letterSpacing: -0.5,
    },
    close: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: colors.surfaceMuted,
    },
    scroll: { flex: 1 },
    navigation: { gap: 4, paddingBottom: 16 },
    sectionLabel: {
      fontFamily: fonts.medium,
      fontSize: 10,
      color: colors.textMuted,
      letterSpacing: 1.2,
      paddingHorizontal: 12,
      marginBottom: 6,
    },
    resourcesLabel: { marginTop: 22 },
    recent: {
      marginLeft: 24,
      paddingLeft: 12,
      borderLeftWidth: 1,
      borderLeftColor: colors.border,
      gap: 2,
      marginVertical: 4,
    },
    briefRow: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 8,
      borderRadius: 8,
    },
    briefTitle: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
    briefActive: { backgroundColor: colors.surfaceMuted },
    briefTitleActive: { color: colors.foreground },
    allBriefs: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary },
    backdrop: { flex: 1 },
    pressed: { opacity: 0.65 },
  });
