import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  TouchableOpacity,
} from '@gorhom/bottom-sheet';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  BackHandler,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type { TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

function Backdrop({ dismissible, ...props }: BottomSheetBackdropProps & { dismissible: boolean }) {
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      opacity={0.28}
      pressBehavior={dismissible ? 'close' : 'none'}
    />
  );
}

export function AppBottomSheet({
  visible,
  title,
  onClose,
  onDismiss,
  actionLabel,
  onAction,
  actionDisabled = false,
  size = 'full',
  dismissible = true,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onDismiss?: () => void;
  actionLabel?: string;
  onAction?: () => void;
  actionDisabled?: boolean;
  size?: 'full' | 'compact' | 'medium';
  dismissible?: boolean;
  children: ReactNode;
}) {
  const sheet = useRef<BottomSheetModal>(null);
  const presentationRequested = useRef(false);
  const [active, setActive] = useState(false);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const styles = useThemedStyles(createStyles);
  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => <Backdrop {...props} dismissible={dismissible} />,
    [dismissible]
  );
  useEffect(() => {
    if (visible) {
      presentationRequested.current = true;
      Keyboard.dismiss();
      sheet.current?.present();
    } else if (presentationRequested.current) {
      presentationRequested.current = false;
      sheet.current?.dismiss();
    }
  }, [visible]);
  useEffect(() => {
    if (!active) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dismissible) sheet.current?.dismiss();
      return true;
    });
    return () => subscription.remove();
  }, [active, dismissible]);
  const header = (
    <View style={styles.header}>
      <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Close ${title}`}
        disabled={!dismissible}
        style={styles.close}
        onPress={() => sheet.current?.dismiss()}>
        <Text style={styles.closeText}>Close</Text>
      </Pressable>
      {onAction && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel || 'Save changes'}
          accessibilityState={{ disabled: actionDisabled }}
          disabled={actionDisabled}
          onPress={onAction}
          style={[styles.action, actionDisabled && styles.disabled]}>
          <Icon name="arrowUpRight" size={25} color="#ffffff" />
        </Pressable>
      )}
    </View>
  );
  return (
    <BottomSheetModal
      ref={sheet}
      snapPoints={size === 'compact' ? undefined : [size === 'medium' ? '55%' : '96%']}
      topInset={insets.top + 8}
      enableDynamicSizing={size === 'compact'}
      maxDynamicContentSize={Math.max(1, (height - insets.top) * 0.8)}
      enablePanDownToClose={dismissible}
      handleComponent={null}
      backdropComponent={backdrop}
      backgroundStyle={styles.sheet}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      onChange={(index) => setActive(index >= 0)}
      onDismiss={() => {
        presentationRequested.current = false;
        setActive(false);
        onClose();
        onDismiss?.();
      }}>
      {size === 'compact' ? (
        <BottomSheetScrollView keyboardShouldPersistTaps="handled">
          {header}
          <View
            style={[styles.compactContent, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
            {children}
          </View>
        </BottomSheetScrollView>
      ) : (
        <>
          {header}
          <BottomSheetScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(24, insets.bottom + 16) },
            ]}>
            {children}
          </BottomSheetScrollView>
        </>
      )}
    </BottomSheetModal>
  );
}

export function SheetInput({ label, style, ...props }: TextInputProps & { label?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      {label && <Text style={styles.label}>{label}</Text>}
      <BottomSheetTextInput
        {...props}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, props.multiline && styles.multiline, style]}
      />
    </View>
  );
}

export function SheetAction({
  label,
  icon,
  onPress,
  destructive = false,
  selected = false,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean;
  selected?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const color = destructive ? colors.danger : colors.foreground;
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.actionRow}>
      <Icon name={icon} size={20} color={color} />
      <Text style={[styles.actionText, { color }]}>{label}</Text>
      {selected && <Icon name="check" size={18} color={color} />}
    </TouchableOpacity>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    sheet: {
      backgroundColor: isDark ? colors.surface : '#ffffff',
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 20,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: isDark ? '#3b3d40' : '#d9dcdf',
    },
    title: {
      flex: 1,
      fontFamily: fonts.semibold,
      fontSize: 22,
      lineHeight: 28,
      color: colors.foreground,
    },
    close: { minHeight: 44, paddingHorizontal: 5, justifyContent: 'center' },
    closeText: { fontFamily: fonts.medium, fontSize: 15, color: colors.textSecondary },
    action: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: '#ff7a38',
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: { opacity: 0.4 },
    content: { paddingHorizontal: 20, paddingTop: 16, gap: 18, flexGrow: 1 },
    compactContent: { paddingHorizontal: 20, paddingTop: 16, gap: 14 },
    field: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: isDark ? '#3b3d40' : '#d9dcdf',
      paddingVertical: 4,
      gap: 3,
    },
    label: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
    input: {
      fontFamily: fonts.medium,
      fontSize: 17,
      lineHeight: 25,
      minHeight: 44,
      paddingVertical: 10,
      color: colors.foreground,
    },
    multiline: { minHeight: 160, textAlignVertical: 'top' },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 56,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: isDark ? '#3b3d40' : '#d9dcdf',
    },
    actionText: { flex: 1, fontFamily: fonts.medium, fontSize: 17 },
  });
