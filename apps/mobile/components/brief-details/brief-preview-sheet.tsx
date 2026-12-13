import { getBriefQuestions, type Brief, type BriefQuestion } from '@repo/core';
import { detailStatus } from '@/lib/brief-status';
import { TouchableOpacity } from '@gorhom/bottom-sheet';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { AppBottomSheet } from '@/components/shared/app-bottom-sheet';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';
import { exportBriefPdf } from '@/lib/export-brief-pdf';

export function BriefPreviewSheet({
  visible,
  brief,
  onClose,
  onEdit,
  onAdd,
  onManage,
  readOnly = false,
}: {
  visible: boolean;
  brief: Brief;
  onClose: () => void;
  onEdit: (question: BriefQuestion) => void;
  onAdd: (section: string) => void;
  onManage: (question: BriefQuestion) => void;
  readOnly?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const questions = getBriefQuestions(brief);
  const answers = brief.answers ?? {};
  const sections = [...new Set(questions.map((question) => question.section))];
  const exportingRef = useRef(false);
  const [exporting, setExporting] = useState(false);
  async function downloadPdf() {
    if (exportingRef.current) return;
    exportingRef.current = true;
    setExporting(true);
    try {
      await exportBriefPdf(brief);
    } catch {
      Alert.alert('PDF export failed', 'We could not save your PDF. Please try again.');
    } finally {
      exportingRef.current = false;
      setExporting(false);
    }
  }
  return (
    <AppBottomSheet visible={visible} title="Brief preview" onClose={onClose}>
      <View style={styles.document}>
        <View style={styles.cover}>
          <View style={styles.category}>
            <Icon name="brief" size={14} color={colors.textSecondary} />
            <Text style={styles.eyebrow}>{brief.category} brief</Text>
          </View>
          <Text selectable accessibilityRole="header" style={styles.title}>
            {brief.title || 'Untitled brief'}
          </Text>
          <Text style={styles.hint}>
            Updated{' '}
            {new Date(brief.updatedAt ?? brief.createdAt).toLocaleDateString(undefined, {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </Text>
        </View>
        {!!brief.request.trim() && (
          <View style={styles.summary}>
            <Text accessibilityRole="header" style={styles.summaryLabel}>
              Project overview
            </Text>
            <Text selectable style={styles.body}>
              {brief.request.trim()}
            </Text>
          </View>
        )}
        <View style={styles.readingHint}>
          <Icon name="compose" size={14} color={colors.textSecondary} />
          <Text style={styles.hint}>
            {readOnly
              ? 'Tap a detail to read its full notes.'
              : 'Tap a detail to edit. Hold for more options.'}
          </Text>
        </View>
        {sections.map((section, sectionIndex) => {
          const items = questions.filter((question) => question.section === section);
          return (
            <View key={section} style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionNumber}>
                  {String(sectionIndex + 1).padStart(2, '0')}
                </Text>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  {section}
                </Text>
              </View>
              {items.map((question) => {
                const answer = (answers[question.id] ?? '').trim();
                const status = detailStatus(question, answer);
                const tone = colors.tones[status.tone];
                return (
                  <View key={question.id} style={styles.detail}>
                    <TouchableOpacity
                      activeOpacity={0.65}
                      accessibilityRole="button"
                      accessibilityLabel={`${readOnly ? 'View' : 'Edit'} ${question.label}`}
                      accessibilityHint="Hold for detail options"
                      onPress={() => onEdit(question)}
                      onLongPress={() => onManage(question)}>
                      <View style={styles.detailHeader}>
                        <Text style={styles.detailTitle}>{question.label}</Text>
                        <View style={[styles.badge, { backgroundColor: tone.bg }]}>
                          <Text style={[styles.badgeText, { color: tone.text }]}>
                            {status.label}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                    {answer ? (
                      <Text selectable style={styles.body}>
                        {answer}
                      </Text>
                    ) : (
                      <TouchableOpacity
                        activeOpacity={0.65}
                        accessibilityRole="button"
                        accessibilityLabel={`${readOnly ? 'View' : 'Add'} notes for ${question.label}`}
                        onPress={() => onEdit(question)}>
                        <Text style={styles.placeholder}>
                          {readOnly ? 'No notes yet.' : 'No notes yet. Tap to add details.'}
                        </Text>
                      </TouchableOpacity>
                    )}
                    {(question.attachments ?? []).map((attachment) => (
                      <View key={attachment.id} style={styles.attachment}>
                        {attachment.kind === 'image' ? (
                          <Image
                            accessibilityLabel={attachment.name}
                            source={{ uri: attachment.dataUrl }}
                            style={styles.image}
                            resizeMode="contain"
                          />
                        ) : (
                          <Icon name="mic" size={18} color={colors.textSecondary} />
                        )}
                        <Text style={styles.caption}>{attachment.name}</Text>
                      </View>
                    ))}
                  </View>
                );
              })}
              {!readOnly && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`Add detail to ${section}`}
                  onPress={() => onAdd(section)}
                  style={styles.addDetail}>
                  <Icon name="plus" size={15} color={colors.textSecondary} />
                  <Text style={styles.addLabel}>Add detail</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
        {sections.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.detailTitle}>Your brief starts here</Text>
            <Text style={styles.hint}>
              {readOnly
                ? 'No details have been added to this brief yet.'
                : 'Add details to turn your idea into a complete project document.'}
            </Text>
            {!readOnly && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => onAdd('Project')}
                style={styles.addDetail}>
                <Icon name="plus" size={15} color={colors.textSecondary} />
                <Text style={styles.addLabel}>Add your first detail</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: exporting, busy: exporting }}
        disabled={exporting}
        onPress={() => void downloadPdf()}
        style={[styles.export, exporting && styles.exporting]}>
        {exporting ? (
          <ActivityIndicator size="small" color={colors.primaryText} />
        ) : (
          <Icon name="download" size={18} color={colors.primaryText} />
        )}
        <Text style={styles.exportText}>{exporting ? 'Preparing PDF...' : 'Download PDF'}</Text>
      </Pressable>
    </AppBottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    document: {
      width: '100%',
      maxWidth: 640,
      alignSelf: 'center',
      gap: 32,
      paddingVertical: 16,
      paddingHorizontal: 4,
    },
    cover: { gap: 12, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: colors.border },
    category: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      alignSelf: 'flex-start',
      backgroundColor: colors.surfaceMuted,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 10,
    },
    eyebrow: {
      fontFamily: fonts.semibold,
      fontSize: 13,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    title: {
      fontFamily: fonts.semibold,
      fontSize: 32,
      lineHeight: 40,
      letterSpacing: -0.6,
      color: colors.foreground,
    },
    body: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 28, color: colors.foreground },
    hint: {
      fontFamily: fonts.medium,
      fontSize: 14,
      lineHeight: 22,
      color: colors.textSecondary,
      flexShrink: 1,
    },
    summary: { gap: 12, backgroundColor: colors.surfaceMuted, padding: 20, borderRadius: 16 },
    summaryLabel: {
      fontFamily: fonts.semibold,
      fontSize: 18,
      lineHeight: 26,
      color: colors.foreground,
    },
    readingHint: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    section: { gap: 20 },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingBottom: 14,
    },
    sectionNumber: {
      fontFamily: fonts.semibold,
      fontSize: 13,
      lineHeight: 20,
      color: colors.textSecondary,
      backgroundColor: colors.surfaceMuted,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 8,
      overflow: 'hidden',
    },
    sectionTitle: {
      flex: 1,
      fontFamily: fonts.semibold,
      fontSize: 24,
      lineHeight: 32,
      color: colors.foreground,
    },
    detail: {
      gap: 12,
      paddingBottom: 24,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    detailHeader: { gap: 10, alignItems: 'flex-start', paddingVertical: 4, minHeight: 44 },
    detailTitle: {
      fontFamily: fonts.semibold,
      fontSize: 18,
      lineHeight: 26,
      color: colors.foreground,
    },
    badge: { borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 },
    badgeText: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 18 },
    placeholder: {
      fontFamily: fonts.body,
      fontSize: 16,
      lineHeight: 26,
      color: colors.textMuted,
      paddingVertical: 10,
    },
    attachment: {
      gap: 8,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
    },
    caption: {
      fontFamily: fonts.medium,
      fontSize: 13,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    image: { width: '100%', height: 220, borderRadius: 6, backgroundColor: colors.surfaceMuted },
    addDetail: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: colors.surfaceMuted,
    },
    addLabel: {
      fontFamily: fonts.semibold,
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    empty: { gap: 12, paddingVertical: 16 },
    export: {
      minHeight: 54,
      backgroundColor: colors.primary,
      borderRadius: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    exporting: { opacity: 0.65 },
    exportText: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 24,
      color: colors.primaryText,
    },
  });
