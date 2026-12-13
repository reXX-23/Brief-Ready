import {
  detailCategories,
  detailColors,
  detailStatus,
  generateId,
  getBriefQuestions,
} from '@repo/core';
import type { Brief, BriefAttachment, BriefQuestion } from '@repo/core';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Image, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { DetailSection } from '@/components/brief-details/detail-section';
import { BriefPreviewSheet } from '@/components/brief-details/brief-preview-sheet';
import { InlineBriefText } from '@/components/brief-details/inline-brief-text';
import { DetailActionsSheet } from '@/components/brief-details/detail-actions-sheet';
import { DetailStatusRow } from '@/components/brief-details/detail-status-row';
import { BriefMembersSheet } from '@/components/brief-details/brief-members-sheet';
import { AppKeyboardAwareScrollView } from '@/components/layout/KeyboardController';
import { AppBottomSheet, SheetAction, SheetInput } from '@/components/shared/app-bottom-sheet';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { Button } from '@/components/ui';
import { ActionPill } from '@/components/shared/action-pill';
import { ExpandableSearch } from '@/components/shared/expandable-search';
import { useWorkspace } from '@/store/workspace-store';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export default function BriefDetailScreen({
  previewInitiallyOpen = false,
}: { previewInitiallyOpen?: boolean } = {}) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { workspace, updateBrief, hydrated } = useWorkspace();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const brief = workspace.briefs.find((item) => item.id === id);

  if (!hydrated) {
    return (
      <SafeScreen>
        <View style={styles.center}>
          <Text style={styles.muted}>Loading your brief...</Text>
        </View>
      </SafeScreen>
    );
  }

  if (!brief) {
    return (
      <SafeScreen>
        <View style={styles.center}>
          <Icon name="brief" size={34} color={colors.textMuted} />
          <Text style={styles.missingTitle}>Brief not found</Text>
          <Text style={styles.muted}>This brief isn&apos;t saved on this device.</Text>
          <Button label="Back to briefs" onPress={() => router.replace('/(dashboard)/briefs')} />
        </View>
      </SafeScreen>
    );
  }

  return (
    <BriefEditor
      key={brief.id}
      brief={brief}
      previewInitiallyOpen={previewInitiallyOpen}
      onPersist={(next) =>
        updateBrief(brief.id, () => ({ ...next, updatedAt: new Date().toISOString() }))
      }
    />
  );
}

function BriefEditor({
  brief,
  onPersist,
  previewInitiallyOpen,
}: {
  brief: Brief;
  onPersist: (next: Brief) => boolean;
  previewInitiallyOpen: boolean;
}) {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const questions = getBriefQuestions(brief);
  const answers = brief.answers ?? {};

  const [editingDetail, setEditingDetail] = useState<{
    question: BriefQuestion;
    isNew: boolean;
  } | null>(null);
  const [detailAnswer, setDetailAnswer] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewOpen, setPreviewOpen] = useState(previewInitiallyOpen);
  const [sectionOpen, setSectionOpen] = useState(false);
  const [sectionName, setSectionName] = useState('');
  const [firstDetail, setFirstDetail] = useState('');
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [tableName, setTableName] = useState('');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const afterOptionsClose = useRef<(() => void) | null>(null);
  const [managedDetail, setManagedDetail] = useState<BriefQuestion | null>(null);
  const afterDetailActions = useRef<(() => void) | null>(null);

  function manageQuestion(question: BriefQuestion) {
    Keyboard.dismiss();
    setManagedDetail({
      ...question,
      status: detailStatus(question, answers[question.id] ?? '').value,
    });
  }

  function duplicateManagedDetail() {
    if (!managedDetail) return false;
    const index = questions.findIndex((question) => question.id === managedDetail.id);
    const original = questions[index];
    if (!original) return false;
    const duplicate = {
      ...original,
      id: generateId(),
      label: `${original.label} (Copy)`,
      attachments: original.attachments?.map((attachment) => ({ ...attachment, id: generateId() })),
    };
    return onPersist({
      ...brief,
      questions: [...questions.slice(0, index + 1), duplicate, ...questions.slice(index + 1)],
      answers: { ...answers, [duplicate.id]: answers[original.id] ?? '' },
    });
  }

  function setManagedStatus(status: NonNullable<BriefQuestion['status']>) {
    if (!managedDetail) return false;
    return onPersist({
      ...brief,
      questions: questions.map((question) =>
        question.id === managedDetail.id
          ? { ...question, status, statusLabel: undefined }
          : question
      ),
    });
  }

  function deleteManagedDetail() {
    if (!managedDetail) return false;
    const nextAnswers = { ...answers };
    delete nextAnswers[managedDetail.id];
    return onPersist({
      ...brief,
      questions: questions.filter((question) => question.id !== managedDetail.id),
      answers: nextAnswers,
    });
  }

  function addSection() {
    const section = sectionName.trim();
    const label = firstDetail.trim();
    if (!section || !label) return;
    if (sections.some((name) => name.toLowerCase() === section.toLowerCase())) {
      Alert.alert(
        'Section already exists',
        'Use Add detail in that section, or choose a different name.'
      );
      return;
    }
    const question: BriefQuestion = { id: generateId(), section, label, hint: '' };
    if (!onPersist({ ...brief, questions: [...questions, question] })) {
      Alert.alert('Could not add section', 'Free up device storage and try again.');
      return;
    }
    setSectionOpen(false);
  }

  const sections = [...new Set(questions.map((q) => q.section))];
  const search = searchQuery.trim().toLowerCase();
  const filteredQuestions = search
    ? questions.filter((question) =>
        [question.label, question.hint, question.section, answers[question.id] ?? ''].some((text) =>
          text.toLowerCase().includes(search)
        )
      )
    : questions;

  function renameTable() {
    const name = tableName.trim();
    if (!renameTarget || !name) return;
    if (
      sections.some(
        (section) => section !== renameTarget && section.toLowerCase() === name.toLowerCase()
      )
    ) {
      Alert.alert('Name already used', 'Choose a different table name.');
      return;
    }
    if (name === renameTarget) {
      setRenameTarget(null);
      return;
    }
    if (
      !onPersist({
        ...brief,
        questions: questions.map((question) =>
          question.section === renameTarget ? { ...question, section: name } : question
        ),
      })
    ) {
      Alert.alert('Could not rename table', 'Please try again.');
      return;
    }
    setRenameTarget(null);
  }

  function openQuestion(question: BriefQuestion, isNew = false) {
    Keyboard.dismiss();
    setEditingDetail({ question: { ...question }, isNew });
    setDetailAnswer(answers[question.id] ?? '');
  }

  function saveDetail() {
    if (!editingDetail) return;
    const q = editingDetail.question;
    if (!q.label.trim()) {
      Alert.alert('Label required', 'Give this detail a label before saving.');
      return;
    }
    const nextQuestions = editingDetail.isNew
      ? [...questions, q]
      : questions.map((item) => (item.id === q.id ? q : item));
    const saved = onPersist({
      ...brief,
      questions: nextQuestions,
      answers: { ...answers, [q.id]: detailAnswer },
    });
    if (!saved) {
      Alert.alert('Could not save detail', 'Free up device storage and try again.');
      return;
    }
    setEditingDetail(null);
  }

  function removeDetail() {
    if (!editingDetail) return;
    const targetId = editingDetail.question.id;
    const nextAnswers = { ...answers };
    delete nextAnswers[targetId];
    const saved = onPersist({
      ...brief,
      questions: questions.filter((item) => item.id !== targetId),
      answers: nextAnswers,
    });
    if (!saved) {
      Alert.alert('Could not remove detail', 'Please try again.');
      return;
    }
    setEditingDetail(null);
  }

  async function pickImageAttachment() {
    if (!editingDetail) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to attach an image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (!asset.base64) return;
    const mime = asset.mimeType ?? 'image/jpeg';
    const attachment: BriefAttachment = {
      id: generateId(),
      kind: 'image',
      name: asset.fileName ?? 'image.jpg',
      mimeType: mime,
      dataUrl: `data:${mime};base64,${asset.base64}`,
    };
    const existing = editingDetail.question.attachments ?? [];
    if (existing.length >= 4) {
      Alert.alert('Limit reached', 'You can attach up to 4 files per detail.');
      return;
    }
    setEditingDetail({
      ...editingDetail,
      question: { ...editingDetail.question, attachments: [...existing, attachment] },
    });
  }

  return (
    <SafeScreen backgroundColor={isDark ? colors.background : '#f8f8f6'}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => {
            Keyboard.dismiss();
            if (router.canGoBack()) router.back();
            else router.replace('/(dashboard)/briefs');
          }}
          style={styles.backButton}>
          <Icon name="back" size={22} color={colors.foreground} />
        </Pressable>
        <ExpandableSearch
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search details..."
          accessibilityLabel="Search brief details"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Brief options"
          accessibilityState={{ expanded: optionsOpen }}
          onPress={() => {
            Keyboard.dismiss();
            setOptionsOpen(true);
          }}
          style={styles.optionsButton}>
          <Icon name="more" size={24} color={colors.textSecondary} />
        </Pressable>
      </View>

      <AppKeyboardAwareScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headingBlock}>
          <InlineBriefText
            key={`title:${brief.title}`}
            value={brief.title}
            label="Brief title"
            placeholder="Untitled brief"
            maxLength={120}
            heading
            style={styles.title}
            onSave={(title) => onPersist({ ...brief, title: title || 'Untitled brief' })}
          />
          <InlineBriefText
            key={`request:${brief.request}`}
            value={brief.request}
            label="Brief subtitle and background"
            placeholder="Add a subtitle or describe your project..."
            maxLength={10000}
            style={styles.requestPreview}
            onSave={(request) => onPersist({ ...brief, request })}
          />
        </View>

        {sections.map((section) => {
          const items = filteredQuestions.filter((q) => q.section === section);
          if (items.length === 0) return null;
          return (
            <DetailSection
              key={section}
              title={section}
              questions={items}
              answers={answers}
              onEdit={openQuestion}
              onManage={manageQuestion}
              onRename={() => {
                setTableName(section);
                setRenameTarget(section);
              }}
              onAdd={() => openQuestion({ id: generateId(), section, label: '', hint: '' }, true)}
            />
          );
        })}
        {search && filteredQuestions.length === 0 ? (
          <View style={styles.searchEmpty}>
            <Text accessibilityLiveRegion="polite" style={styles.sectionHint}>
              No details match your search.
            </Text>
            <ActionPill label="Clear search" onPress={() => setSearchQuery('')} />
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            Keyboard.dismiss();
            setSectionName('');
            setFirstDetail('');
            setSectionOpen(true);
          }}
          style={styles.addSection}>
          <Icon name="plus" size={18} color={colors.foreground} />
          <Text style={styles.addSectionText}>Add section</Text>
        </Pressable>
        {brief.planning ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}/plan`)}
            style={styles.planBanner}>
            <Icon name="workflow" size={16} color={colors.textSecondary} />
            <Text style={styles.planBannerText}>Application plan</Text>
          </Pressable>
        ) : null}
      </AppKeyboardAwareScrollView>

      <AppBottomSheet
        visible={optionsOpen}
        size="compact"
        title="Brief options"
        onClose={() => setOptionsOpen(false)}
        onDismiss={() => {
          const action = afterOptionsClose.current;
          afterOptionsClose.current = null;
          action?.();
        }}>
        <SheetAction
          label="Add new details"
          icon="plus"
          onPress={() => {
            afterOptionsClose.current = () => {
              setSectionName('');
              setFirstDetail('');
              setSectionOpen(true);
            };
            setOptionsOpen(false);
          }}
        />
        <SheetAction
          label="Invite member"
          icon="person"
          onPress={() => {
            afterOptionsClose.current = () => setMembersOpen(true);
            setOptionsOpen(false);
          }}
        />
        <SheetAction
          label="Preview"
          icon="brief"
          onPress={() => {
            afterOptionsClose.current = () => setPreviewOpen(true);
            setOptionsOpen(false);
          }}
        />
      </AppBottomSheet>
      <BriefMembersSheet
        visible={membersOpen}
        brief={brief}
        onClose={() => setMembersOpen(false)}
        onPersist={onPersist}
      />
      <AppBottomSheet
        visible={renameTarget !== null}
        size="compact"
        title="Rename table"
        onClose={() => setRenameTarget(null)}
        onAction={renameTable}
        actionLabel="Save table name"
        actionDisabled={!tableName.trim()}>
        <SheetInput
          label="Table name"
          accessibilityLabel="Table name"
          value={tableName}
          onChangeText={setTableName}
          placeholder="e.g. Requirements"
          maxLength={80}
        />
      </AppBottomSheet>
      <BriefPreviewSheet
        visible={previewOpen}
        brief={brief}
        onClose={() => setPreviewOpen(false)}
        onEdit={openQuestion}
        onManage={manageQuestion}
        onAdd={(section) => openQuestion({ id: generateId(), section, label: '', hint: '' }, true)}
      />
      <DetailActionsSheet
        question={managedDetail}
        onClose={() => setManagedDetail(null)}
        onDismiss={() => {
          const action = afterDetailActions.current;
          afterDetailActions.current = null;
          action?.();
        }}
        onEdit={() => {
          if (!managedDetail) return;
          const question = managedDetail;
          afterDetailActions.current = () => openQuestion(question);
          setManagedDetail(null);
        }}
        onDuplicate={duplicateManagedDetail}
        onStatus={setManagedStatus}
        onDelete={deleteManagedDetail}
      />
      <AppBottomSheet
        visible={sectionOpen}
        title="Add section"
        onClose={() => setSectionOpen(false)}
        onAction={addSection}
        actionLabel="Create section"
        actionDisabled={!sectionName.trim() || !firstDetail.trim()}>
        <Text style={styles.sectionHint}>
          Group related details in a new section. Add its first detail below.
        </Text>
        <SheetInput
          label="Section name"
          accessibilityLabel="Section name"
          value={sectionName}
          onChangeText={setSectionName}
          placeholder="e.g. Requirements"
          maxLength={80}
        />
        <SheetInput
          label="First detail"
          accessibilityLabel="First detail name"
          value={firstDetail}
          onChangeText={setFirstDetail}
          placeholder="e.g. Key features"
          maxLength={120}
        />
      </AppBottomSheet>

      {/* Detail Writing Modal */}
      <AppBottomSheet
        visible={!!editingDetail}
        title={editingDetail?.isNew ? 'Add detail' : 'Edit detail'}
        onClose={() => setEditingDetail(null)}
        actionLabel="Save detail"
        onAction={saveDetail}
        actionDisabled={!editingDetail?.question.label.trim()}>
        {editingDetail ? (
          <View style={{ gap: 14, paddingBottom: 16 }}>
            <SheetInput
              label="Label"
              value={editingDetail.question.label}
              onChangeText={(text) =>
                setEditingDetail({
                  ...editingDetail,
                  question: { ...editingDetail.question, label: text },
                })
              }
              placeholder="e.g. Target audience"
            />
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Detail section"
              style={styles.chipWrap}>
              {[...new Set([...detailCategories, ...sections])].map((cat) => (
                <ActionPill
                  key={cat}
                  label={cat}
                  selected={editingDetail.question.section === cat}
                  accessibilityRole="radio"
                  onPress={() =>
                    setEditingDetail({
                      ...editingDetail,
                      question: { ...editingDetail.question, section: cat },
                    })
                  }
                />
              ))}
            </View>
            <DetailStatusRow
              value={detailStatus(editingDetail.question, detailAnswer).value}
              onChange={(status) =>
                setEditingDetail({
                  ...editingDetail,
                  question: { ...editingDetail.question, status, statusLabel: undefined },
                })
              }
            />
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Detail label color"
              style={styles.chipWrap}>
              {detailColors.map((c) => (
                <ActionPill
                  key={c.value}
                  label={c.label}
                  dotColor={colors.tones[c.value].dot}
                  selected={editingDetail.question.tone === c.value}
                  accessibilityRole="radio"
                  onPress={() =>
                    setEditingDetail({
                      ...editingDetail,
                      question: { ...editingDetail.question, tone: c.value },
                    })
                  }
                />
              ))}
            </View>
            <SheetInput
              label="Notes & details"
              value={detailAnswer}
              onChangeText={setDetailAnswer}
              placeholder={editingDetail.question.hint || 'Write clear details...'}
              multiline
              style={styles.notesInput}
            />
            <View style={styles.attachSection}>
              <ActionPill
                label="Attach image"
                icon="image"
                onPress={() => void pickImageAttachment()}
              />
              <View style={styles.thumbRow}>
                {(editingDetail.question.attachments ?? []).map((att) => (
                  <View key={att.id} style={styles.thumbWrap}>
                    {att.kind === 'image' ? (
                      <Image source={{ uri: att.dataUrl }} style={styles.thumb} />
                    ) : null}
                    <Pressable
                      onPress={() =>
                        setEditingDetail({
                          ...editingDetail,
                          question: {
                            ...editingDetail.question,
                            attachments: (editingDetail.question.attachments ?? []).filter(
                              (a) => a.id !== att.id
                            ),
                          },
                        })
                      }
                      style={styles.removeThumb}>
                      <Icon name="close" size={12} color={colors.primaryText} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
            {!editingDetail.isNew ? (
              <Button label="Remove detail" variant="danger" onPress={removeDetail} />
            ) : null}
          </View>
        ) : null}
      </AppBottomSheet>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
    missingTitle: {
      fontFamily: fonts.heading,
      fontSize: 20,
      fontWeight: '600',
      color: colors.foreground,
    },
    muted: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    optionsButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 22,
      backgroundColor: colors.surfaceMuted,
    },
    backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    searchEmpty: { gap: 12 },
    scroll: { paddingHorizontal: 16, paddingTop: 12, gap: 24, paddingBottom: 48 },
    headingBlock: { gap: 8 },
    title: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 36, color: colors.foreground },
    requestPreview: {
      fontFamily: fonts.medium,
      fontSize: 14,
      color: colors.foreground,
      lineHeight: 24,
    },
    addSection: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
    addSectionText: { fontFamily: fonts.medium, fontSize: 16, color: colors.foreground },
    sectionHint: {
      fontFamily: fonts.medium,
      fontSize: 16,
      lineHeight: 24,
      color: colors.textSecondary,
    },
    planBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 12,
    },
    planBannerText: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    notesInput: { minHeight: 110, textAlignVertical: 'top' },
    attachSection: { gap: 10 },
    thumbRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    thumbWrap: { position: 'relative' },
    thumb: { width: 64, height: 64, borderRadius: radii.sm },
    removeThumb: {
      position: 'absolute',
      top: -6,
      right: -6,
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: colors.foreground,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
