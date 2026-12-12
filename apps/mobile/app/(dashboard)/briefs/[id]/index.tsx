import {
  answeredCount,
  demoPeople,
  detailCategories,
  detailColors,
  detailStatus,
  detailStatuses,
  detailTone,
  generateId,
  getBriefQuestions,
} from "@repo/core";
import type { Brief, BriefAttachment, BriefQuestion } from "@repo/core";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppKeyboardAvoidingView, AppKeyboardAwareScrollView } from "@/components/layout/KeyboardController";
import { SafeScreen } from "@/components/layout/SafeScreen";
import { AppInput, Button, Pill, SegmentedControl } from "@/components/ui";
import { useWorkspace } from "@/store/workspace-store";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export default function BriefDetailScreen() {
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
          <Button label="Back to briefs" onPress={() => router.replace("/(dashboard)/briefs")} />
        </View>
      </SafeScreen>
    );
  }

  return (
    <BriefEditor
      brief={brief}
      onPersist={(next) => updateBrief(brief.id, () => ({ ...next, updatedAt: new Date().toISOString() }))}
    />
  );
}

function BriefEditor({ brief, onPersist }: { brief: Brief; onPersist: (next: Brief) => boolean }) {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const questions = getBriefQuestions(brief);
  const answers = brief.answers ?? {};
  const completed = answeredCount(brief);

  const [editingDetail, setEditingDetail] = useState<{ question: BriefQuestion; isNew: boolean } | null>(null);
  const [detailAnswer, setDetailAnswer] = useState("");
  const [projectOpen, setProjectOpen] = useState(false);
  const [projTitle, setProjTitle] = useState(brief.title);
  const [projRequest, setProjRequest] = useState(brief.request);
  const [membersOpen, setMembersOpen] = useState(false);
  const [memberInput, setMemberInput] = useState("");

  const sections = useMemo(() => [...new Set(questions.map((q) => q.section))], [questions]);

  function openQuestion(question: BriefQuestion, isNew = false) {
    setEditingDetail({ question: { ...question }, isNew });
    setDetailAnswer(answers[question.id] ?? "");
  }

  function saveDetail() {
    if (!editingDetail) return;
    const q = editingDetail.question;
    if (!q.label.trim()) {
      Alert.alert("Label required", "Give this detail a label before saving.");
      return;
    }
    const nextQuestions = editingDetail.isNew
      ? [...questions, q]
      : questions.map((item) => (item.id === q.id ? q : item));
    onPersist({
      ...brief,
      questions: nextQuestions,
      answers: { ...answers, [q.id]: detailAnswer },
    });
    setEditingDetail(null);
  }

  function removeDetail() {
    if (!editingDetail) return;
    const targetId = editingDetail.question.id;
    const nextAnswers = { ...answers };
    delete nextAnswers[targetId];
    onPersist({
      ...brief,
      questions: questions.filter((item) => item.id !== targetId),
      answers: nextAnswers,
    });
    setEditingDetail(null);
  }

  async function pickImageAttachment() {
    if (!editingDetail) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Allow photo library access to attach an image.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (!asset.base64) return;
    const mime = asset.mimeType ?? "image/jpeg";
    const attachment: BriefAttachment = {
      id: generateId(),
      kind: "image",
      name: asset.fileName ?? "image.jpg",
      mimeType: mime,
      dataUrl: `data:${mime};base64,${asset.base64}`,
    };
    const existing = editingDetail.question.attachments ?? [];
    if (existing.length >= 4) {
      Alert.alert("Limit reached", "You can attach up to 4 files per detail.");
      return;
    }
    setEditingDetail({
      ...editingDetail,
      question: { ...editingDetail.question, attachments: [...existing, attachment] },
    });
  }

  function addMember() {
    const trimmed = memberInput.trim();
    if (!trimmed) return;
    const next = [...new Set([...(brief.members ?? []), trimmed])].slice(0, 20);
    onPersist({ ...brief, members: next });
    setMemberInput("");
  }

  return (
    <SafeScreen edges={["top", "left", "right"]} backgroundColor={colors.background}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.replace("/(dashboard)/briefs")} hitSlop={8} style={styles.iconBtn}>
          <Icon name="back" size={20} color={colors.foreground} />
        </Pressable>
        <SegmentedControl
          options={[
            { value: "edit", label: "Details" },
            { value: "preview", label: "Preview" },
          ]}
          value="edit"
          onChange={(val) => {
            if (val === "preview") {
              router.replace(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}/preview`);
            }
          }}
          style={styles.segControl}
        />
        <Pressable onPress={() => setMembersOpen(true)} hitSlop={8} style={styles.iconBtn}>
          <Icon name="person" size={18} color={colors.foreground} />
        </Pressable>
      </View>

      <AppKeyboardAwareScrollView contentContainerStyle={styles.scroll}>
        <Pressable
          onPress={() => {
            setProjTitle(brief.title);
            setProjRequest(brief.request);
            setProjectOpen(true);
          }}
          style={styles.titleCard}
        >
          <View style={styles.metaRow}>
            <Pill tone="blue">{brief.category}</Pill>
            {brief.templateName ? <Pill tone="purple">Template</Pill> : null}
            <Text style={styles.countText}>{completed} details added</Text>
          </View>
          <Text style={styles.title}>{brief.title || "Untitled brief"}</Text>
          {brief.request ? (
            <Text style={styles.requestPreview} numberOfLines={2}>
              {brief.request}
            </Text>
          ) : (
            <Text style={styles.muted}>Tap to edit project title & background</Text>
          )}
        </Pressable>

        {brief.planning ? (
          <Pressable
            onPress={() => router.push(`/(dashboard)/briefs/${encodeURIComponent(brief.id)}/plan`)}
            style={styles.planBanner}
          >
            <Icon name="workflow" size={18} color={colors.tones.purple.text} />
            <Text style={styles.planBannerText}>Open interactive application plan →</Text>
          </Pressable>
        ) : null}

        {sections.map((section) => {
          const items = questions.filter((q) => q.section === section);
          return (
            <View key={section} style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{section}</Text>
                <Pressable
                  onPress={() =>
                    openQuestion({ id: generateId(), section, label: "", hint: "" }, true)
                  }
                  style={styles.addBtn}
                >
                  <Icon name="plus" size={14} color={colors.foreground} />
                  <Text style={styles.addBtnText}>Add</Text>
                </Pressable>
              </View>

              {items.map((question) => {
                const answer = answers[question.id] ?? "";
                const status = detailStatus(question, answer);
                const tone = detailTone(question);
                return (
                  <Pressable
                    key={question.id}
                    onPress={() => openQuestion(question)}
                    style={({ pressed }) => [styles.detailCard, pressed && styles.pressed]}
                  >
                    <View style={styles.detailTop}>
                      <Text style={styles.detailLabel}>{question.label}</Text>
                      <Pill tone={status.tone} dot>
                        {status.label}
                      </Pill>
                    </View>
                    {answer.trim() ? (
                      <Text style={styles.detailAnswer} numberOfLines={3}>
                        {answer}
                      </Text>
                    ) : (
                      <Text style={styles.detailHint}>{question.hint || "Tap to add details..."}</Text>
                    )}
                    <View style={styles.detailFooter}>
                      <Pill tone={tone}>{question.pillLabel || question.section}</Pill>
                      {question.attachments?.length ? (
                        <Text style={styles.attachCount}>{question.attachments.length} attachment(s)</Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </AppKeyboardAwareScrollView>

      {/* Detail Writing Modal */}
      <Modal
        visible={!!editingDetail}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingDetail(null)}
      >
        <AppKeyboardAvoidingView style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingDetail?.isNew ? "Add detail" : "Edit detail"}</Text>
              <Pressable onPress={() => setEditingDetail(null)} hitSlop={8}>
                <Icon name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            {editingDetail ? (
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 500 }}>
                <View style={{ gap: 14, paddingBottom: 16 }}>
                  <AppInput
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
                  <View style={styles.chipWrap}>
                    {detailCategories.map((cat) => (
                      <Pressable
                        key={cat}
                        onPress={() =>
                          setEditingDetail({
                            ...editingDetail,
                            question: { ...editingDetail.question, section: cat },
                          })
                        }
                        style={[
                          styles.chip,
                          editingDetail.question.section === cat && styles.chipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            editingDetail.question.section === cat && styles.chipTextActive,
                          ]}
                        >
                          {cat}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.chipWrap}>
                    {detailStatuses.map((st) => (
                      <Pressable
                        key={st.value}
                        onPress={() =>
                          setEditingDetail({
                            ...editingDetail,
                            question: { ...editingDetail.question, status: st.value },
                          })
                        }
                        style={[
                          styles.chip,
                          editingDetail.question.status === st.value && styles.chipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            editingDetail.question.status === st.value && styles.chipTextActive,
                          ]}
                        >
                          {st.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.chipWrap}>
                    {detailColors.map((c) => (
                      <Pressable
                        key={c.value}
                        onPress={() =>
                          setEditingDetail({
                            ...editingDetail,
                            question: { ...editingDetail.question, tone: c.value },
                          })
                        }
                        style={[
                          styles.chip,
                          editingDetail.question.tone === c.value && styles.chipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            editingDetail.question.tone === c.value && styles.chipTextActive,
                          ]}
                        >
                          {c.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <AppInput
                    label="Notes & details"
                    value={detailAnswer}
                    onChangeText={setDetailAnswer}
                    placeholder={editingDetail.question.hint || "Write clear details..."}
                    multiline
                    style={styles.notesInput}
                  />
                  <View style={styles.attachSection}>
                    <Pressable onPress={() => void pickImageAttachment()} style={styles.attachBtn}>
                      <Icon name="image" size={16} color={colors.foreground} />
                      <Text style={styles.attachBtnText}>Attach image</Text>
                    </Pressable>
                    <View style={styles.thumbRow}>
                      {(editingDetail.question.attachments ?? []).map((att) => (
                        <View key={att.id} style={styles.thumbWrap}>
                          {att.kind === "image" ? (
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
                            style={styles.removeThumb}
                          >
                            <Icon name="close" size={12} color={colors.primaryText} />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  </View>
                  <Button label="Save detail" onPress={saveDetail} />
                  {!editingDetail.isNew ? (
                    <Button label="Remove detail" variant="danger" onPress={removeDetail} />
                  ) : null}
                </View>
              </ScrollView>
            ) : null}
          </View>
        </AppKeyboardAvoidingView>
      </Modal>

      {/* Project Title & Background Modal */}
      <Modal visible={projectOpen} transparent animationType="slide" onRequestClose={() => setProjectOpen(false)}>
        <AppKeyboardAvoidingView style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Project title & background</Text>
              <Pressable onPress={() => setProjectOpen(false)} hitSlop={8}>
                <Icon name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <AppInput label="Title" value={projTitle} onChangeText={setProjTitle} maxLength={120} />
            <AppInput
              label="Original request / background"
              value={projRequest}
              onChangeText={setProjRequest}
              multiline
              style={styles.notesInput}
            />
            <Button
              label="Save project info"
              onPress={() => {
                if (!projTitle.trim()) return;
                onPersist({ ...brief, title: projTitle.trim(), request: projRequest.trim() });
                setProjectOpen(false);
              }}
            />
          </View>
        </AppKeyboardAvoidingView>
      </Modal>

      {/* Members Modal */}
      <Modal visible={membersOpen} transparent animationType="slide" onRequestClose={() => setMembersOpen(false)}>
        <AppKeyboardAvoidingView style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Members</Text>
              <Pressable onPress={() => setMembersOpen(false)} hitSlop={8}>
                <Icon name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.memberAddRow}>
              <TextInput
                value={memberInput}
                onChangeText={setMemberInput}
                placeholder="Add collaborator name or email"
                placeholderTextColor={colors.textMuted}
                style={styles.memberInput}
                onSubmitEditing={addMember}
              />
              <Button label="Add" onPress={addMember} />
            </View>
            {(brief.members ?? []).map((member) => (
              <View key={member} style={styles.memberRow}>
                <Text style={styles.memberName}>{member}</Text>
                <Pressable
                  onPress={() =>
                    onPersist({ ...brief, members: (brief.members ?? []).filter((m) => m !== member) })
                  }
                >
                  <Icon name="trash" size={16} color={colors.danger} />
                </Pressable>
              </View>
            ))}
            <Text style={styles.demoLabel}>Demo collaborators</Text>
            {demoPeople.map((person) => (
              <View key={person.detail} style={styles.memberRow}>
                <View>
                  <Text style={styles.memberName}>{person.name}</Text>
                  <Text style={styles.muted}>
                    {person.role} · {person.detail}
                  </Text>
                </View>
                <Pill tone={person.online ? "green" : "neutral"} dot>
                  {person.online ? "Online" : "Offline"}
                </Pill>
              </View>
            ))}
          </View>
        </AppKeyboardAvoidingView>
      </Modal>
    </SafeScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  missingTitle: { fontFamily: fonts.heading, fontSize: 20, fontWeight: "600", color: colors.foreground },
  muted: { fontSize: 13, color: colors.textMuted },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  segControl: { flex: 1 },
  scroll: { padding: 16, gap: 16, paddingBottom: 40 },
  titleCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  countText: { fontSize: 12, color: colors.textMuted, marginLeft: "auto" },
  title: { fontFamily: fonts.heading, fontSize: 22, fontWeight: "600", color: colors.foreground },
  requestPreview: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  planBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.tones.purple.bg,
    borderColor: colors.tones.purple.border,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: 12,
  },
  planBannerText: { fontSize: 14, fontWeight: "600", color: colors.tones.purple.text },
  sectionBlock: { gap: 10 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { fontFamily: fonts.heading, fontSize: 16, fontWeight: "600", color: colors.foreground },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  addBtnText: { fontSize: 12, fontWeight: "600", color: colors.foreground },
  detailCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  pressed: { opacity: 0.85 },
  detailTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  detailLabel: { fontSize: 15, fontWeight: "600", color: colors.foreground, flex: 1 },
  detailAnswer: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  detailHint: { fontSize: 13, color: colors.textMuted, fontStyle: "italic" },
  detailFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  attachCount: { fontSize: 12, color: colors.textMuted },
  modalBackdrop: { backgroundColor: "rgba(0,0,0,0.68)", justifyContent: "flex-end" },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 14,
  },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  modalTitle: { fontFamily: fonts.heading, fontSize: 18, fontWeight: "600", color: colors.foreground },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  chipTextActive: { color: colors.primaryText },
  notesInput: { minHeight: 110, textAlignVertical: "top" },
  attachSection: { gap: 10 },
  attachBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  attachBtnText: { fontSize: 13, fontWeight: "600", color: colors.foreground },
  thumbRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  thumbWrap: { position: "relative" },
  thumb: { width: 64, height: 64, borderRadius: radii.sm },
  removeThumb: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.foreground,
    alignItems: "center",
    justifyContent: "center",
  },
  memberAddRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  memberInput: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.foreground,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  memberName: { fontSize: 14, fontWeight: "600", color: colors.foreground },
  demoLabel: { fontSize: 12, fontWeight: "700", color: colors.textMuted, marginTop: 6, textTransform: "uppercase" },
  });
