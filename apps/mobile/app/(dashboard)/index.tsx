import { createPlanDraft, generateId } from '@repo/core';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { DashboardTopBar } from '@/components/dashboard/DashboardChrome';
import { WelcomeSheet } from '@/components/dashboard/WelcomeSheet';
import { Icon } from '@/components/icons/Icon';
import { AppKeyboardAvoidingView } from '@/components/layout/KeyboardController';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export default function DashboardHomeScreen() {
  return (
    <BottomSheetModalProvider>
      <DashboardHomeContent />
      <WelcomeSheet />
    </BottomSheetModalProvider>
  );
}

function DashboardHomeContent() {
  const router = useRouter();
  const { workspace, profile, save } = useWorkspace();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [request, setRequest] = useState('');
  const [error, setError] = useState('');
  const [composerFocused, setComposerFocused] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const expansion = useSharedValue(0);

  useEffect(() => {
    expansion.value = withTiming(composerFocused ? 1 : 0, { duration: 220 });
  }, [composerFocused, expansion]);

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      inputRef.current?.blur();
      setComposerFocused(false);
    });
    return () => subscription.remove();
  }, []);

  const composerAnimation = useAnimatedStyle(() => ({
    height: 64 + expansion.value * 86,
  }));
  const inputAnimation = useAnimatedStyle(() => ({
    height: 36 + expansion.value * 34,
    marginHorizontal: (1 - expansion.value) * 44,
  }));
  const compactActionsAnimation = useAnimatedStyle(() => ({
    opacity: 1 - expansion.value,
  }));
  const toolbarAnimation = useAnimatedStyle(() => ({
    opacity: expansion.value,
    transform: [{ translateY: (1 - expansion.value) * 8 }],
  }));

  const firstName = profile.name.trim().split(/\s+/)[0] || 'there';

  async function handleUploadSource() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'text/markdown', 'text/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > 500_000) {
        setError('Choose a text file smaller than 500 KB.');
        return;
      }
      const text = await FileSystem.readAsStringAsync(asset.uri);
      if (!save({ sources: [{ id: generateId(), name: asset.name, text }, ...workspace.sources] })) {
        setError('This source could not be saved.');
        return;
      }
      setRequest((current) => `${current}${current ? '\n\n' : ''}${text}`.slice(0, 10_000));
      setError('');
    } catch {
      setError('We could not read that file. Please try another text file.');
    }
  }

  function handleCreatePlan() {
    const trimmed = request.trim();
    if (!trimmed) return;
    Keyboard.dismiss();
    const brief = createPlanDraft(trimmed, 'Website');
    if (!save({ briefs: [brief, ...workspace.briefs] })) {
      setError('Your brief could not be saved. Free up device storage and try again.');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRequest('');
    setError('');
    router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}/plan`);
  }

  const hasText = !!request.trim();

  return (
    <SafeScreen backgroundColor={isDark ? colors.background : '#edeef0'}>
      <DashboardTopBar showBrand={false} backgroundColor={isDark ? colors.background : '#edeef0'} />
      <AppKeyboardAvoidingView automaticOffset>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}>
          <Pressable onPress={Keyboard.dismiss} accessible={false} style={styles.dismissWrap}>
            {/* Personalized Greeting */}
            <View style={styles.greeting}>
              <Text style={styles.greetingLine}>
                Hi {firstName}
                <Text style={styles.greetingDot}>.</Text>
              </Text>
              <Text style={styles.greetingSub}>What will you brief next?</Text>
            </View>

            {/* Brief composer */}
            <Animated.View style={[styles.composerCard, composerAnimation]}>
              <Animated.View style={inputAnimation}>
                <TextInput
                  ref={inputRef}
                  onFocus={() => setComposerFocused(true)}
                  onBlur={() => setComposerFocused(false)}
                  accessibilityLabel="Ask BriefReady"
                  value={request}
                  onChangeText={(value) => {
                    setRequest(value);
                    if (error) setError('');
                  }}
                  placeholder="Ask BriefReady..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  maxLength={10_000}
                  style={styles.composerInput}
                />
              </Animated.View>
              <Animated.View
                pointerEvents={composerFocused ? 'none' : 'box-none'}
                accessibilityElementsHidden={composerFocused}
                importantForAccessibility={composerFocused ? 'no-hide-descendants' : 'auto'}
                style={[styles.compactActions, compactActionsAnimation]}>
                <Pressable
                  onPress={() => void handleUploadSource()}
                  accessibilityRole="button"
                  accessibilityLabel="Attach text source"
                  style={styles.compactAttachmentBtn}>
                  <Icon name="attachment" size={20} color={isDark ? '#edf0f5' : '#414956'} />
                </Pressable>
                <Pressable
                  onPress={handleCreatePlan}
                  disabled={!hasText}
                  accessibilityRole="button"
                  accessibilityLabel="Create brief plan"
                  accessibilityState={{ disabled: !hasText }}
                  style={[styles.submitBtn, !hasText && styles.submitDisabled]}>
                  <Icon name="arrow" size={20} color="#ffffff" />
                </Pressable>
              </Animated.View>
              <Animated.View
                pointerEvents={composerFocused ? 'auto' : 'none'}
                accessibilityElementsHidden={!composerFocused}
                importantForAccessibility={composerFocused ? 'auto' : 'no-hide-descendants'}
                style={[styles.composerToolbar, toolbarAnimation]}>
                <Pressable
                  onPress={() => void handleUploadSource()}
                  accessibilityRole="button"
                  accessibilityLabel="Attach text source"
                  style={styles.attachmentBtn}>
                  <Icon name="attachment" size={20} color={isDark ? '#edf0f5' : '#414956'} />
                </Pressable>

                <Pressable
                  onPress={() => router.push('/(dashboard)/briefs')}
                  accessibilityRole="button"
                  style={styles.toolPill}>
                  <Text style={styles.toolLabel}>Plan</Text>
                </Pressable>

                <Pressable
                  onPress={() => router.push('/(dashboard)/templates')}
                  accessibilityRole="button"
                  style={[styles.toolPill, styles.templatesPill]}>
                  <Text style={[styles.toolLabel, styles.templatesLabel]}>Templates</Text>
                </Pressable>

                <Pressable
                  onPress={handleCreatePlan}
                  disabled={!hasText}
                  accessibilityRole="button"
                  accessibilityLabel="Create brief plan"
                  accessibilityState={{ disabled: !hasText }}
                  style={[styles.submitBtn, !hasText && styles.submitDisabled]}>
                  <Icon
                    name="arrow"
                    size={20}
                    color="#ffffff"
                  />
                </Pressable>
              </Animated.View>
            </Animated.View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </Pressable>
        </ScrollView>
      </AppKeyboardAvoidingView>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    scroll: {
      flexGrow: 1,
      padding: 16,
      paddingBottom: 12,
    },
    dismissWrap: {
      flex: 1,
      gap: 22,
    },
    greeting: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 24,
      gap: 2,
    },
    greetingLine: {
      fontFamily: fonts.heading,
      fontSize: 30,
      color: colors.foreground,
      letterSpacing: -0.6,
      textAlign: 'center',
    },
    greetingDot: {
      color: colors.accent,
    },
    greetingSub: {
      fontFamily: fonts.heading,
      fontSize: 28,
      color: colors.foreground,
      letterSpacing: -0.6,
      textAlign: 'center',
    },
    composerCard: {
      backgroundColor: isDark ? colors.surface : '#ffffff',
      borderRadius: radii.xl,
      borderWidth: 1,
      borderColor: isDark ? colors.borderStrong : '#ffffff',
      padding: 14,
      overflow: 'hidden',
    },
    composerInput: {
      flex: 1,
      paddingHorizontal: 0,
      paddingVertical: 6,
      fontFamily: fonts.body,
      fontSize: 16,
      color: colors.foreground,
      textAlignVertical: 'top',
      lineHeight: 22,
    },
    composerToolbar: {
      position: 'absolute',
      left: 14,
      right: 14,
      bottom: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    compactActions: {
      position: 'absolute',
      left: 8,
      right: 8,
      top: 9,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    compactAttachmentBtn: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    attachmentBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: isDark ? '#36383c' : '#e9ebef',
      borderWidth: 1,
      borderColor: isDark ? '#50545b' : '#cdd2da',
      alignItems: 'center',
      justifyContent: 'center',
    },
    toolPill: {
      height: 34,
      paddingHorizontal: 10,
      borderRadius: radii.pill,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toolLabel: {
      fontFamily: fonts.medium,
      fontSize: 13,
      color: colors.foreground,
    },
    templatesPill: {
      backgroundColor: isDark ? '#36383c' : '#e9ebef',
      borderColor: isDark ? '#50545b' : '#cdd2da',
      paddingHorizontal: 12,
    },
    templatesLabel: {
      color: isDark ? '#edf0f5' : '#414956',
    },
    submitBtn: {
      marginLeft: 'auto',
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#ff7a38',
      alignItems: 'center',
      justifyContent: 'center',
    },
    submitDisabled: {
      opacity: 0.45,
    },
    errorText: {
      fontSize: 13,
      color: colors.danger,
    },
  });
