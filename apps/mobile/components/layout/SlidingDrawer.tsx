import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Keyboard, Modal, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ReanimatedDrawerLayout, {
  DrawerType,
} from 'react-native-gesture-handler/ReanimatedDrawerLayout';
import type { DrawerLayoutMethods } from 'react-native-gesture-handler/ReanimatedDrawerLayout';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';

export function SlidingDrawer({
  visible,
  onClose,
  onDismiss,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  onDismiss?: () => void;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(visible);
  const drawerRef = useRef<DrawerLayoutMethods>(null);
  const { width } = useWindowDimensions();
  const { colors } = useTheme();

  useEffect(() => {
    if (visible) {
      Keyboard.dismiss();
      drawerRef.current?.openDrawer();
    } else {
      drawerRef.current?.closeDrawer();
    }
  }, [visible]);

  return (
    <Modal
      visible={visible || mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onShow={() => {
        setMounted(true);
        drawerRef.current?.openDrawer();
      }}
      onDismiss={() => {
        if (Platform.OS === 'ios') onDismiss?.();
      }}
      onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaProvider style={styles.root}>
          <ReanimatedDrawerLayout
            ref={drawerRef}
            drawerWidth={Math.min(320, width * 0.86)}
            drawerType={DrawerType.FRONT}
            drawerBackgroundColor={colors.surface}
            drawerContainerStyle={styles.panel}
            overlayColor="rgba(15, 18, 24, 0.38)"
            minSwipeDistance={8}
            enableTrackpadTwoFingerGesture
            onDrawerClose={() => {
              setMounted(false);
              onClose();
              if (Platform.OS !== 'ios') onDismiss?.();
            }}
            renderNavigationView={() => (
              <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
                {children}
              </SafeAreaView>
            )}>
            <View style={styles.root} />
          </ReanimatedDrawerLayout>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  panel: {
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
  },
});
