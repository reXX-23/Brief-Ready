import type { BriefQuestion } from '@repo/core';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { AppBottomSheet, SheetAction } from '@/components/shared/app-bottom-sheet';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';
import { DetailCard } from './detail-card';
import { DetailTable } from './detail-table';

export function DetailSection({
  title,
  questions,
  answers,
  onEdit,
  onAdd,
  onManage,
  onRename,
  readOnly = false,
}: {
  title: string;
  questions: readonly BriefQuestion[];
  answers: Record<string, string>;
  onEdit: (question: BriefQuestion) => void;
  onAdd: () => void;
  onManage: (question: BriefQuestion) => void;
  onRename: () => void;
  readOnly?: boolean;
}) {
  const [view, setView] = useState<'table' | 'cards'>('table');
  const [menuOpen, setMenuOpen] = useState(false);
  const afterDismiss = useRef<(() => void) | null>(null);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Icon name="brief" size={17} color={colors.textSecondary} />
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.count}>
          {questions.length} {questions.length === 1 ? 'detail' : 'details'}
        </Text>
        <Pressable
          onPress={() => setMenuOpen((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={`Modify ${title} view`}
          accessibilityState={{ expanded: menuOpen }}
          style={styles.modify}>
          <Text style={styles.modifyText}>{readOnly ? 'View' : 'Modify'}</Text>
          <Icon name="chevron" size={12} color={colors.primaryText} />
        </Pressable>
      </View>
      <AppBottomSheet
        size="compact"
        visible={menuOpen}
        title={`Modify ${title}`}
        onClose={() => setMenuOpen(false)}
        onDismiss={() => {
          const action = afterDismiss.current;
          afterDismiss.current = null;
          action?.();
        }}>
        <Text style={styles.menuDescription}>
          {readOnly
            ? 'Choose how to view this section.'
            : 'Choose a view, rename this table, or add a new detail.'}
        </Text>
        {(['table', 'cards'] as const).map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected: view === option }}
            onPress={() => {
              setView(option);
              setMenuOpen(false);
            }}
            style={styles.menuItem}>
            <Icon
              name={option === 'table' ? 'table' : 'grid'}
              size={16}
              color={colors.foreground}
            />
            <Text style={styles.menuText}>{option === 'table' ? 'Table' : 'Cards'}</Text>
            {view === option && <Icon name="check" size={15} color={colors.foreground} />}
          </Pressable>
        ))}
        {!readOnly && (
          <>
            <SheetAction
              label="Rename table"
              icon="compose"
              onPress={() => {
                afterDismiss.current = onRename;
                setMenuOpen(false);
              }}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                afterDismiss.current = onAdd;
                setMenuOpen(false);
              }}
              style={styles.menuItem}>
              <Icon name="plus" size={16} color={colors.foreground} />
              <Text style={styles.menuText}>Add detail</Text>
            </Pressable>
          </>
        )}
      </AppBottomSheet>
      <View style={styles.viewLabel}>
        <Icon name={view === 'table' ? 'table' : 'grid'} size={12} color={colors.textSecondary} />
        <Text style={styles.viewText}>{view === 'table' ? 'Table' : 'Cards'}</Text>
      </View>
      {view === 'table' ? (
        <DetailTable
          readOnly={readOnly}
          questions={questions}
          answers={answers}
          onEdit={onEdit}
          onAdd={onAdd}
          onManage={onManage}
        />
      ) : (
        <View style={styles.cards}>
          {questions.map((question) => (
            <DetailCard
              readOnly={readOnly}
              key={question.id}
              question={question}
              answer={answers[question.id] ?? ''}
              onEdit={() => onEdit(question)}
            />
          ))}
          {!readOnly && (
            <Pressable onPress={onAdd} accessibilityRole="button" style={styles.addCard}>
              <Icon name="plus" size={14} color={colors.textSecondary} />
              <Text style={styles.viewText}>Add detail</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    section: { gap: 10 },
    heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 },
    title: { fontFamily: fonts.semibold, fontSize: 17, color: colors.foreground, flexShrink: 1 },
    count: {
      fontFamily: fonts.medium,
      fontSize: 12,
      color: colors.textSecondary,
      backgroundColor: colors.surfaceMuted,
      paddingHorizontal: 7,
      paddingVertical: 4,
      borderRadius: 16,
    },
    modify: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      backgroundColor: colors.primary,
      borderRadius: 5,
      paddingHorizontal: 10,
      minHeight: 34,
    },
    modifyText: { fontFamily: fonts.medium, fontSize: 13, color: colors.primaryText },
    viewLabel: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.surfaceMuted,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 5,
    },
    viewText: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary },
    menuDescription: {
      fontFamily: fonts.medium,
      fontSize: 16,
      lineHeight: 24,
      color: colors.textSecondary,
    },
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 10,
      minHeight: 52,
    },
    menuText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.foreground },
    cards: { gap: 12 },
    addCard: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  });
