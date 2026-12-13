import type { BriefQuestion } from '@repo/core';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { AppBottomSheet, SheetAction } from '@/components/shared/app-bottom-sheet';
import { useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, type ThemeColors } from '@/theme/tokens';
import { DetailStatusRow } from './detail-status-row';

export function DetailActionsSheet({
  question,
  onClose,
  onDismiss,
  onEdit,
  onDuplicate,
  onStatus,
  onDelete,
}: {
  question: BriefQuestion | null;
  onClose: () => void;
  onDismiss: () => void;
  onEdit: () => void;
  onDuplicate: () => boolean;
  onStatus: (status: NonNullable<BriefQuestion['status']>) => boolean;
  onDelete: () => boolean;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState(false);
  const styles = useThemedStyles(createStyles);
  function run(action: () => boolean) {
    if (action()) onClose();
    else setError(true);
  }
  return (
    <AppBottomSheet
      visible={!!question}
      title={confirmDelete ? 'Delete detail?' : 'Detail options'}
      onClose={onClose}
      onDismiss={() => {
        setConfirmDelete(false);
        setError(false);
        onDismiss();
      }}>
      <Text style={styles.title}>{question?.label}</Text>
      {confirmDelete ? (
        <>
          <Text style={styles.body}>
            This removes the detail, its notes, and its attachments from this brief.
          </Text>
          <SheetAction
            label="Delete detail"
            icon="trash"
            destructive
            onPress={() => run(onDelete)}
          />
          <SheetAction label="Keep detail" icon="back" onPress={() => setConfirmDelete(false)} />
        </>
      ) : (
        <>
          <SheetAction label="Edit details" icon="compose" onPress={onEdit} />
          <SheetAction label="Duplicate detail" icon="brief" onPress={() => run(onDuplicate)} />
          <DetailStatusRow
            value={question?.status ?? 'draft'}
            onChange={(status) => run(() => onStatus(status))}
          />
          <SheetAction
            label="Delete detail"
            icon="trash"
            destructive
            onPress={() => {
              setError(false);
              setConfirmDelete(true);
            }}
          />
        </>
      )}
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          Could not save the change. Please try again.
        </Text>
      )}
    </AppBottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    title: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 28, color: colors.foreground },
    body: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 24, color: colors.textSecondary },
    error: { fontFamily: fonts.medium, fontSize: 15, color: colors.danger },
  });
