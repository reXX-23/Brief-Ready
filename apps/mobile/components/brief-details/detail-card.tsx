import { detailTone, type BriefQuestion } from '@repo/core';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function DetailCard({
  question,
  answer,
  onEdit,
  readOnly = false,
}: {
  question: BriefQuestion;
  answer: string;
  onEdit: () => void;
  readOnly?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const tone = colors.tones[detailTone(question)];
  return (
    <View style={styles.card}>
      <View style={[styles.badge, { backgroundColor: tone.bg }]}>
        <Text style={[styles.badgeText, { color: tone.text }]}>
          {question.pillLabel || question.section}
        </Text>
      </View>
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`${readOnly ? 'View' : 'Edit'} ${question.label}`}>
        <Text style={styles.title}>{question.label}</Text>
      </Pressable>
      <Text
        style={[styles.body, !answer.trim() && styles.hint]}
        numberOfLines={expanded ? undefined : 3}>
        {answer.trim() ||
          question.hint ||
          (readOnly ? 'No notes yet.' : 'Add the details for this part of your project.')}
      </Text>
      <View style={styles.footer}>
        <Pressable onPress={onEdit} accessibilityRole="button" style={styles.link}>
          <Text style={styles.linkText}>{readOnly ? 'View details' : 'Edit details'}</Text>
        </Pressable>
        {!!answer.trim() && (
          <Pressable
            onPress={() => setExpanded((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            style={styles.link}>
            <Text style={styles.linkText}>{expanded ? 'Collapse' : 'Expand'}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    card: {
      backgroundColor: isDark ? colors.surface : '#ffffff',
      padding: 16,
      borderRadius: 6,
      gap: 10,
    },
    badge: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4 },
    badgeText: { fontFamily: fonts.medium, fontSize: 12 },
    title: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 25, color: colors.foreground },
    body: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 24, color: colors.textSecondary },
    hint: { color: colors.textMuted },
    footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    link: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 5 },
    linkText: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary },
  });
