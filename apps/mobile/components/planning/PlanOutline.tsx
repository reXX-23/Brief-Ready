import type { ApplicationPlan, PlanItem } from '@repo/core';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { AppKeyboardAwareScrollView } from '@/components/layout/KeyboardController';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export function PlanOutline({
  plan,
  onChange,
  disabled = false,
}: {
  plan: ApplicationPlan;
  onChange: (next: ApplicationPlan) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  function toggleItem(collection: 'pages' | 'features', id: string) {
    if (disabled) return;
    onChange({
      ...plan,
      [collection]: plan[collection].map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      ),
    });
  }

  function updateItemPurpose(collection: 'pages' | 'features', id: string, purpose: string) {
    if (disabled) return;
    onChange({
      ...plan,
      [collection]: plan[collection].map((item) => (item.id === id ? { ...item, purpose } : item)),
    });
  }

  function renderCollection(title: string, collection: 'pages' | 'features', items: PlanItem[]) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {items.map((item) => (
          <View key={item.id} style={[styles.itemCard, !item.selected && styles.itemUnselected]}>
            <Pressable
              onPress={() => toggleItem(collection, item.id)}
              style={styles.itemHeader}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.selected }}>
              <View style={[styles.checkbox, item.selected && styles.checkboxChecked]}>
                {item.selected ? <Icon name="check" size={14} color={colors.primaryText} /> : null}
              </View>
              <Text style={styles.itemName}>{item.name}</Text>
            </Pressable>
            <TextInput
              value={item.purpose}
              onChangeText={(text) => updateItemPurpose(collection, item.id, text)}
              editable={!disabled}
              multiline
              style={styles.itemPurpose}
            />
          </View>
        ))}
      </View>
    );
  }

  return (
    <AppKeyboardAwareScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.card}>
        <Text style={styles.label}>BRIEF NAME</Text>
        <TextInput
          value={plan.name}
          onChangeText={(name) => onChange({ ...plan, name })}
          editable={!disabled}
          style={styles.nameInput}
        />
        <Text style={styles.label}>SUMMARY</Text>
        <TextInput
          value={plan.summary}
          onChangeText={(summary) => onChange({ ...plan, summary })}
          editable={!disabled}
          multiline
          style={styles.summaryInput}
        />
      </View>

      {renderCollection('Pages', 'pages', plan.pages)}
      {renderCollection('Core features', 'features', plan.features)}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Clarifying questions</Text>
        {plan.questions.map((q) => (
          <View key={q.id} style={styles.card}>
            <Text style={styles.questionText}>{q.question}</Text>
            <TextInput
              value={q.answer}
              onChangeText={(answer) =>
                onChange({
                  ...plan,
                  questions: plan.questions.map((entry) =>
                    entry.id === q.id ? { ...entry, answer } : entry
                  ),
                })
              }
              editable={!disabled}
              placeholder="Write your answer..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.answerInput}
            />
          </View>
        ))}
      </View>
    </AppKeyboardAwareScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    scroll: { padding: 16, gap: 16, paddingBottom: 40 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 8,
    },
    label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: colors.textMuted },
    nameInput: {
      fontFamily: fonts.heading,
      fontSize: 20,
      fontWeight: '600',
      color: colors.foreground,
      paddingVertical: 4,
    },
    summaryInput: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    section: { gap: 10 },
    sectionTitle: {
      fontFamily: fonts.heading,
      fontSize: 16,
      fontWeight: '600',
      color: colors.foreground,
    },
    itemCard: {
      backgroundColor: colors.surface,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 6,
    },
    itemUnselected: { opacity: 0.55 },
    itemHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
    itemName: { fontSize: 15, fontWeight: '600', color: colors.foreground, flex: 1 },
    itemPurpose: { fontSize: 13, color: colors.textSecondary, lineHeight: 19, paddingLeft: 32 },
    questionText: { fontSize: 14, fontWeight: '600', color: colors.foreground },
    answerInput: {
      backgroundColor: colors.surfaceMuted,
      borderRadius: radii.sm,
      padding: 10,
      fontSize: 14,
      color: colors.foreground,
      minHeight: 56,
      textAlignVertical: 'top',
    },
  });
