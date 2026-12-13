import type { BriefQuestion } from '@repo/core';
import { detailStatus } from '@/lib/brief-status';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { TouchableOpacity } from '@gorhom/bottom-sheet';
import { Icon } from '@/components/icons/Icon';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function DetailTable({
  questions,
  answers,
  onEdit,
  onAdd,
  onManage,
  readOnly = false,
}: {
  questions: readonly BriefQuestion[];
  answers: Record<string, string>;
  onEdit: (question: BriefQuestion) => void;
  onAdd: () => void;
  onManage: (question: BriefQuestion) => void;
  readOnly?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();
  const detailWidth = Math.min(320, Math.max(240, width - 88));
  return (
    <View style={styles.frame}>
      <ScrollView
        horizontal
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator
        accessibilityLabel="Brief details table. Swipe horizontally for notes and status.">
        <View>
          <View style={[styles.row, styles.header]}>
            <View style={[styles.cell, { width: detailWidth }]}>
              <Text style={styles.columnTitle}>Detail</Text>
            </View>
            <View style={[styles.cell, styles.notes]}>
              <Text style={styles.columnTitle}>Notes & files</Text>
            </View>
            <View style={[styles.cell, styles.status]}>
              <Text style={styles.columnTitle}>Status</Text>
            </View>
          </View>
          {questions.map((question) => {
            const answer = answers[question.id] ?? '';
            const status = detailStatus(question, answer);
            const tone = colors.tones[status.tone];
            return (
              <View key={question.id} style={styles.row}>
                <TouchableOpacity
                  activeOpacity={0.6}
                  onPress={() => onEdit(question)}
                  onLongPress={() => onManage(question)}
                  delayLongPress={450}
                  accessibilityHint={readOnly ? 'Open full detail' : 'Hold for detail options'}
                  accessibilityRole="button"
                  accessibilityLabel={`${readOnly ? 'View' : 'Edit'} ${question.label}`}
                  style={[styles.cell, styles.detailCell, { width: detailWidth }]}>
                  <Icon name="brief" size={15} color={colors.textSecondary} />
                  <View style={styles.detailText}>
                    <Text numberOfLines={3} style={styles.label}>
                      {question.label}
                    </Text>
                    {!!question.hint && (
                      <Text numberOfLines={1} style={styles.hint}>
                        {question.hint}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.6}
                  onPress={() => onEdit(question)}
                  onLongPress={() => onManage(question)}
                  delayLongPress={450}
                  accessibilityHint={readOnly ? 'Open full detail' : 'Hold for detail options'}
                  accessibilityRole="button"
                  accessibilityLabel={`${readOnly ? 'View' : 'Edit'} notes for ${question.label}`}
                  style={[styles.cell, styles.notes]}>
                  <Text numberOfLines={4} style={[styles.answer, !answer.trim() && styles.hint]}>
                    {answer.trim() || (readOnly ? 'No notes yet.' : 'Add notes...')}
                  </Text>
                  {!!question.attachments?.length && (
                    <View style={styles.attachments}>
                      {question.attachments
                        .filter((file) => file.kind === 'image' && file.dataUrl)
                        .map((file) => (
                          <Image
                            key={file.id}
                            source={{ uri: file.dataUrl }}
                            accessibilityLabel={file.name}
                            style={styles.thumbnail}
                            resizeMode="cover"
                          />
                        ))}
                      <Text style={styles.fileCount}>
                        {question.attachments.length}{' '}
                        {question.attachments.length === 1 ? 'file' : 'files'} ·{' '}
                        {readOnly ? 'Tap to view' : 'Tap to edit'}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.6}
                  onPress={() => onEdit(question)}
                  onLongPress={() => onManage(question)}
                  delayLongPress={450}
                  accessibilityHint={readOnly ? 'Open full detail' : 'Hold for detail options'}
                  accessibilityRole="button"
                  accessibilityLabel={`${readOnly ? 'View' : 'Edit'} status for ${question.label}`}
                  style={[styles.cell, styles.status]}>
                  <View style={[styles.badge, { backgroundColor: tone.bg }]}>
                    <Text style={[styles.badgeText, { color: tone.text }]}>{status.label}</Text>
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </ScrollView>
      {!readOnly && (
        <View style={styles.footer}>
          <TouchableOpacity
            activeOpacity={0.6}
            onPress={onAdd}
            accessibilityRole="button"
            style={styles.addButton}>
            <Icon name="plus" size={13} color={colors.primaryText} />
            <Text style={styles.addText}>Add detail</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    frame: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: 6,
      overflow: 'hidden',
      backgroundColor: isDark ? colors.surface : '#ffffff',
    },
    row: {
      flexDirection: 'row',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      alignItems: 'stretch',
    },
    header: { backgroundColor: isDark ? colors.surfaceMuted : '#f1f1ee' },
    cell: {
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderRightColor: colors.border,
      justifyContent: 'center',
    },
    columnTitle: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
    detailCell: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, minHeight: 58 },
    detailText: { flex: 1, minWidth: 0, gap: 3 },
    label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.foreground },
    hint: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: colors.textMuted },
    notes: { width: 220 },
    attachments: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
    thumbnail: { width: 54, height: 54, borderRadius: 6, backgroundColor: colors.surfaceMuted },
    fileCount: { width: '100%', fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted },
    status: { width: 118 },
    answer: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 21, color: colors.textSecondary },
    badge: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4 },
    badgeText: { fontFamily: fonts.medium, fontSize: 12 },
    footer: { padding: 8, backgroundColor: isDark ? colors.surfaceMuted : '#fafaf8' },
    addButton: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderRadius: 20,
      backgroundColor: colors.primary,
      paddingHorizontal: 10,
      minHeight: 32,
    },
    addText: { fontFamily: fonts.medium, fontSize: 13, color: colors.primaryText },
  });
