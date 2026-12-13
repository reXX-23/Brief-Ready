import { detailCategories, detailColors, generateId, getBriefQuestions } from '@repo/core';
import { detailStatus } from '@/lib/brief-status';
import type { BriefAttachment, BriefQuestion } from '@repo/core';
import type { VersionedBrief as Brief } from '@/lib/api/workspaces';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Image, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons/Icon';
import { DetailSection } from '@/components/brief-details/detail-section';
import { BriefDetailSkeleton } from '@/components/brief-details/brief-skeleton';
import { BriefAssistant } from '@/components/planning/BriefAssistant';
import { BriefSaveButton } from '@/components/planning/BriefSaveButton';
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
  const { workspace, updateBrief, hydrated, cloudLoading, cloudReady, cloudError, canEdit } =
    useWorkspace();
  const brief = workspace.briefs.find((item) => item.id === id);

  if (!hydrated || (!brief && (cloudLoading || (!cloudReady && !cloudError)))) {
    return <BriefDetailSkeleton />;
  }

  if (!brief) {
    return <Redirect href={`/(dashboard)/shared-briefs/${encodeURIComponent(id)}` as Href} />;
  }

  return (
    <BriefEditor
      readOnly={!canEdit}
      key={`${brief.id}:${canEdit ? 'edit' : 'view'}`}
      brief={brief}
      previewInitiallyOpen={previewInitiallyOpen}
      onPersist={(next) =>
        updateBrief(brief.id, () => ({ ...next, updatedAt: new Date().toISOString() }))
      }
    />
  );
}

export function BriefEditor({
  brief,
  onPersist: persistBrief,
  previewInitiallyOpen,
  readOnly = false,
}: {
  brief: Brief;
  onPersist: (next: Brief) => boolean;
  previewInitiallyOpen: boolean;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const questions = getBriefQuestions(brief);
  const answers = brief.answers ?? {};
  const [viewingDetail, setViewingDetail] = useState<BriefQuestion | null>(null);
  function onPersist(next: Brief) {
    if (readOnly) {
      Alert.alert(
        'View-only access',
        'You can view this brief, but only editors can make changes.'
      );
      return false;
    }
    return persistBrief(next);
  }

  const [editingDetail, setEditingDetail] = useState<{
    question: BriefQuestion;
    isNew: boolean;
  } | null>(null);
  const [detailAnswer, setDetailAnswer] = useState('');
  const [imagePicking, setImagePicking] = useState(false);
  const imagePickerBusy = useRef(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewOpen, setPreviewOpen] = useState(previewInitiallyOpen);
  const [sectionOpen, setSectionOpen] = useState(false);
  const [sectionName, setSectionName] = useState('');
  const [firstDetail, setFirstDetail] = useState('');
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [tableName, setTableName] = useState('');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [membersMode, setMembersMode] = useState<'members' | 'invite'>('members');
  const afterOptionsClose = useRef<(() => void) | null>(null);
  const [managedDetail, setManagedDetail] = useState<BriefQuestion | null>(null);
  const afterDetailActions = useRef<(() => void) | null>(null);

  function manageQuestion(question: BriefQuestion) {
    if (readOnly) {
      setViewingDetail(question);
      return;
    }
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
      label: `${original.label.slice(0, 293)} (Copy)`,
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
    if (
      !onPersist({
        ...brief,
        questions: [...questions, question],
        sections: [...new Set([...(brief.sections ?? sections), section])],
      })
    ) {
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
        sections: (brief.sections ?? sections).map((section) =>
          section === renameTarget ? name : section
        ),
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
    if (readOnly) {
      setViewingDetail(question);
      return;
    }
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
    if (!editingDetail || imagePickerBusy.current) return;
    if ((editingDetail.question.attachments?.length ?? 0) >= 4) {
      Alert.alert('Limit reached', 'You can attach up to 4 files per detail.');
      return;
    }
    imagePickerBusy.current = true;
    setImagePicking(true);
    try {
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
      if (!asset.base64) {
        Alert.alert('Could not read image', 'Choose this image again or select another photo.');
        return;
      }
      const mime = asset.mimeType ?? 'image/jpeg';
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(mime)) {
        Alert.alert('Unsupported image', 'Choose a PNG, JPEG, WebP, or GIF image.');
        return;
      }
      const imageBytes =
        Math.floor((asset.base64.length * 3) / 4) -
        (asset.base64.endsWith('==') ? 2 : asset.base64.endsWith('=') ? 1 : 0);
      if (imageBytes > 1_048_576) {
        Alert.alert('Image too large', 'Choose an image smaller than 1 MiB.');
        return;
      }
      const attachment: BriefAttachment = {
        id: generateId(),
        kind: 'image',
        name: asset.fileName ?? 'image.jpg',
        mimeType: mime,
        dataUrl: `data:${mime};base64,${asset.base64}`,
      };
      const existing = editingDetail.question.attachments ?? [];
      const pendingSize = existing.reduce(
        (total, file) => total + (file.dataUrl.startsWith('data:') ? file.dataUrl.length : 0),
        attachment.dataUrl.length
      );
      if (pendingSize > 2_800_000) {
        Alert.alert(
          'Attachments too large',
          'Save these attachments first, then add another image.'
        );
        return;
      }
      if (existing.length >= 4) {
        Alert.alert('Limit reached', 'You can attach up to 4 files per detail.');
        return;
      }
      setEditingDetail((current) =>
        current?.question.id === editingDetail.question.id
          ? {
              ...current,
              question: {
                ...current.question,
                attachments: [...(current.question.attachments ?? []), attachment],
              },
            }
          : current
      );
    } catch {
      Alert.alert('Could not open photos', 'Please try again or choose another image.');
    } finally {
      imagePickerBusy.current = false;
      setImagePicking(false);
    }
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
        {!readOnly && <BriefSaveButton briefId={brief.id} />}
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
            readOnly={readOnly}
            key={`title:${brief.title}`}
            value={brief.title}
            label="Brief title"
            placeholder="Untitled brief"
            maxLength={120}
            heading
            style={styles.title}
            onSave={(value) => {
              const title = value || 'Untitled brief';
              return onPersist({
                ...brief,
                title,
                ...(brief.planning?.plan
                  ? {
                      planning: {
                        ...brief.planning,
                        plan: { ...brief.planning.plan, name: title },
                      },
                    }
                  : {}),
              });
            }}
          />
          <InlineBriefText
            readOnly={readOnly}
            key={`request:${brief.request}`}
            value={brief.request}
            label="Brief subtitle and background"
            placeholder={
              readOnly
                ? 'No project background added.'
                : 'Add a subtitle or describe your project...'
            }
            maxLength={10000}
            style={styles.requestPreview}
            onSave={(request) => onPersist({ ...brief, request })}
          />
        </View>

        {readOnly && (
          <Text style={styles.sectionHint}>
            View-only access · You can read this brief. Editing is restricted to editors.
          </Text>
        )}

        {sections.map((section) => {
          const items = filteredQuestions.filter((q) => q.section === section);
          if (items.length === 0) return null;
          return (
            <DetailSection
              readOnly={readOnly}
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
        {!readOnly && (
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
        )}
      </AppKeyboardAwareScrollView>

      {!readOnly && <BriefAssistant brief={brief} />}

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
        {!readOnly && (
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
        )}
        <SheetAction
          label="Members"
          icon="person"
          onPress={() => {
            afterOptionsClose.current = () => {
              setMembersMode('members');
              setMembersOpen(true);
            };
            setOptionsOpen(false);
          }}
        />
        {!readOnly && (
          <SheetAction
            label="Invite member"
            icon="person"
            onPress={() => {
              afterOptionsClose.current = () => {
                setMembersMode('invite');
                setMembersOpen(true);
              };
              setOptionsOpen(false);
            }}
          />
        )}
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
        mode={membersMode}
        visible={membersOpen}
        brief={brief}
        onApprove={
          readOnly
            ? undefined
            : () =>
                onPersist({
                  ...brief,
                  planning: brief.planning
                    ? { ...brief.planning, ...{ approvedAt: new Date().toISOString() } }
                    : undefined,
                })
        }
        onClose={() => setMembersOpen(false)}
      />
      <AppBottomSheet
        visible={!!viewingDetail}
        title={viewingDetail?.label || 'Detail'}
        onClose={() => setViewingDetail(null)}>
        <Text style={styles.sectionHint}>View-only access</Text>
        <Text selectable style={styles.readOnlyNotes}>
          {viewingDetail ? answers[viewingDetail.id] || viewingDetail.hint || 'No notes yet.' : ''}
        </Text>
        {viewingDetail?.attachments?.map((file) => (
          <View key={file.id}>
            {file.kind === 'image' && !!file.dataUrl && (
              <Image
                source={{ uri: file.dataUrl }}
                accessibilityLabel={file.name}
                style={styles.readOnlyImage}
                resizeMode="contain"
              />
            )}
            <Text style={styles.sectionHint}>{file.name}</Text>
          </View>
        ))}
      </AppBottomSheet>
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
        readOnly={readOnly}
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
        actionDisabled={imagePicking || !editingDetail?.question.label.trim()}>
        {editingDetail ? (
          <View style={{ gap: 14, paddingBottom: 16 }}>
            <SheetInput
              label="Label"
              maxLength={300}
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
                label={imagePicking ? 'Opening photos...' : 'Attach image'}
                disabled={imagePicking || (editingDetail.question.attachments?.length ?? 0) >= 4}
                icon="image"
                onPress={() => void pickImageAttachment()}
              />
              <Text style={styles.sectionHint}>
                Images are included on Free. Up to 4 files per detail, 1 MiB each. Save this detail
                to upload them.
              </Text>
              <View style={styles.thumbRow}>
                {(editingDetail.question.attachments ?? []).map((att) => (
                  <View key={att.id} style={styles.thumbWrap}>
                    {att.kind === 'image' ? (
                      <Image
                        source={{ uri: att.dataUrl }}
                        accessibilityLabel={att.name}
                        style={styles.thumb}
                      />
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove attachment ${att.name}`}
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
    readOnlyNotes: {
      fontFamily: fonts.medium,
      fontSize: 15,
      lineHeight: 24,
      color: colors.foreground,
    },
    readOnlyImage: { width: '100%', height: 220, borderRadius: 8 },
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
