import { answeredCount, getBriefQuestions, type Brief } from '@repo/core';
import { StyleSheet, Text, View } from 'react-native';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';

export function briefCompletion(brief: Brief) {
  const count = answeredCount(brief);
  const total = getBriefQuestions(brief).length;
  return {
    count,
    total,
    status: total > 0 && count >= total ? 'Ready' : count > 0 ? 'In progress' : 'Draft',
  };
}

export function briefDate(brief: Brief) {
  const date = new Date(brief.updatedAt ?? brief.createdAt);
  return Number.isNaN(date.getTime())
    ? 'Unknown'
    : date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      });
}

export function BriefPill({
  label,
  tone = 'neutral',
  dot = false,
}: {
  label: string;
  tone?: 'neutral' | 'blue' | 'green';
  dot?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.pill, styles[tone]]}>
      {dot && <View style={styles.dot} />}
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

export function BriefStatus({ brief }: { brief: Brief }) {
  const { status } = briefCompletion(brief);
  return (
    <BriefPill
      label={status}
      tone={status === 'Ready' ? 'green' : status === 'In progress' ? 'blue' : 'neutral'}
      dot
    />
  );
}

export function BriefProgress({ brief }: { brief: Brief }) {
  const styles = useThemedStyles(createStyles);
  const { count, total } = briefCompletion(brief);
  return (
    <View
      style={styles.progress}
      accessibilityRole="progressbar"
      accessibilityLabel={`${brief.title}: details completed`}
      accessibilityValue={{
        min: 0,
        max: total || 1,
        now: count,
        text: `${count} of ${total} details completed`,
      }}>
      <Text style={styles.text}>
        {count}/{total}
      </Text>
      <View style={styles.track}>
        <View
          style={[styles.fill, { width: `${total ? Math.min(count / total, 1) * 100 : 0}%` }]}
        />
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    pill: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 100,
    },
    neutral: { backgroundColor: isDark ? colors.tones.neutral.bg : '#efeeeb' },
    blue: { backgroundColor: isDark ? colors.tones.blue.bg : '#e6eff7' },
    green: { backgroundColor: isDark ? colors.tones.green.bg : '#e5f2e9' },
    text: { fontFamily: fonts.body, fontSize: 14, color: colors.foreground },
    dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.foreground },
    progress: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    track: {
      width: 52,
      height: 5,
      borderRadius: 8,
      backgroundColor: colors.surfaceSubtle,
      overflow: 'hidden',
    },
    fill: { height: '100%', borderRadius: 8, backgroundColor: '#568b6c' },
  });
