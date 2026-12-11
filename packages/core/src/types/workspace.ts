import type { PlanningSession } from "./planning";

export type BriefAttachment = {
  id: string;
  kind: "image" | "audio";
  name: string;
  mimeType: string;
  dataUrl: string;
};

export type BriefQuestion = {
  id: string;
  section: string;
  label: string;
  hint: string;
  tone?: "neutral" | "green" | "blue" | "amber" | "purple";
  status?: "draft" | "in-progress" | "ready";
  pillLabel?: string;
  statusLabel?: string;
  attachments?: BriefAttachment[];
};

export type Brief = {
  id: string;
  title: string;
  request: string;
  category: string;
  createdAt: string;
  updatedAt?: string;
  answers?: Record<string, string>;
  questions?: BriefQuestion[];
  templateName?: string;
  members?: string[];
  planning?: PlanningSession;
};

export type Source = {
  id: string;
  name: string;
  text: string;
};

export type Workspace = {
  name: string;
  briefs: Brief[];
  sources: Source[];
};
