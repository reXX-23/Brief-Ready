export type PlanItem = {
  id: string;
  name: string;
  purpose: string;
  selected: boolean;
  section?: string | null;
};
export type Clarification = { id: string; question: string; answer: string };
export type PlanRequirement = {
  id: string;
  label: string;
  detail: string;
  kind:
    | 'deliverable'
    | 'pages'
    | 'feature'
    | 'deadline'
    | 'content'
    | 'responsibility'
    | 'acceptance'
    | 'other';
  status: 'confirmed' | 'unclear' | 'missing';
  quote: string;
  source: 'request' | 'client_answer';
  question: string;
  priority: 1 | 2 | 3;
};
export type ApplicationPlan = {
  name: string;
  summary: string;
  pages: PlanItem[];
  features: PlanItem[];
  questions: Clarification[];
  requirements?: PlanRequirement[];
  assumptions?: string[];
  stage?: 'clarifying' | 'draft';
};
export type PlanMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  briefAction?: 'available' | 'added';
  sourceMessageId?: string;
};
export type BriefEdit = {
  action:
    | 'set_brief_title'
    | 'set_brief_request'
    | 'set_brief_category'
    | 'add_detail'
    | 'duplicate_detail'
    | 'set_detail_name'
    | 'set_detail_notes'
    | 'set_detail_section'
    | 'set_category_label'
    | 'set_status_label'
    | 'set_detail_tone'
    | 'set_detail_status'
    | 'remove_detail'
    | 'remove_all_pages'
    | 'rename_section'
    | 'rename_file'
    | 'add_section'
    | 'remove_section'
    | 'clear_section'
    | 'reorder_sections'
    | 'reorder_details'
    | 'remove_file'
    | 'move_file'
    | 'set_detail_priority'
    | 'set_detail_milestone'
    | 'set_detail_links';
  targetId: string | null;
  value: string;
};
export type BriefSnapshot = Pick<
  Brief,
  'title' | 'request' | 'category' | 'questions' | 'answers' | 'sections'
> & { plan?: ApplicationPlan; hiddenDetailIds?: string[]; manualEdits?: string[] };
export type PlanningSession = {
  proposalDocument?: string;
  proposalVersion?: number;
  undoSnapshot?: BriefSnapshot;
  restoreSnapshot?: BriefSnapshot;
  status: 'generating' | 'ready' | 'error';
  plan?: ApplicationPlan;
  messages: PlanMessage[];
  error?: string;
  approvedAt?: string;
  model?: string;
  manualEdits?: string[];
  documentEdits?: BriefEdit[];
  editBatchId?: string;
  appliedEditBatchId?: string;
  hiddenDetailIds?: string[];
};
export type PlanRequest = { prompt: string; category: string };
export type PlanRevision = {
  baseDocument?: string;
  plan: ApplicationPlan;
  reply: string;
  changed: boolean;
  model?: string;
  edits?: BriefEdit[];
  editBatchId?: string;
  baseVersion?: number;
};
export interface PlanProvider {
  generate(request: PlanRequest, signal: AbortSignal): Promise<PlanRevision>;
  revise(plan: ApplicationPlan, instruction: string, signal: AbortSignal): Promise<PlanRevision>;
  cancel?(): Promise<void>;
  resume?(signal: AbortSignal, onPending?: () => void): Promise<PlanRevision | null>;
}

export type BriefQuestion = Omit<import('@repo/core').BriefQuestion, 'attachments'> & {
  priority?: 'Must-have' | 'Should-have' | 'Later';
  milestone?: string;
  links?: string[];
  attachments?: (import('@repo/core').BriefAttachment & { storagePath?: string })[];
};
export type Brief = Omit<import('@repo/core').Brief, 'planning' | 'questions'> & {
  version?: number;
  sections?: string[];
  planning?: PlanningSession;
  questions?: BriefQuestion[];
};
