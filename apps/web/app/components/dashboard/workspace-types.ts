import type { PlanningSession } from "../../../features/planning/types";

export type BriefAttachment = { id: string; kind: "image" | "audio" | "document"; name: string; mimeType: string; dataUrl: string; storagePath?: string };
export type BriefQuestion = { id: string; section: string; label: string; hint: string; tone?: "neutral" | "green" | "blue" | "amber" | "purple"; status?: "confirmed" | "unclear" | "missing" | "draft" | "in-progress" | "ready"; pillLabel?: string; statusLabel?: string; priorityLabel?: string; pills?: { id: string; label: string; tone: "neutral" | "green" | "blue" | "amber" | "purple" }[]; hiddenPills?: ("category" | "priority" | "status")[]; priority?: "Must-have" | "Should-have" | "Later"; milestone?: string; links?: string[]; attachments?: BriefAttachment[] };
export type BriefStatusOption = { label: string; status: NonNullable<BriefQuestion["status"]> };
export type BriefColumnLabels = Partial<Record<"detail" | "notes" | "category" | "status", string>>;
export type Brief = { id: string; title: string; request: string; category: string; createdAt: string; updatedAt?: string; answers?: Record<string, string>; questions?: BriefQuestion[]; sections?: string[]; columnLabels?: BriefColumnLabels; statusOptions?: BriefStatusOption[]; templateName?: string; members?: string[]; planning?: PlanningSession; version?: number; sharedAccess?: "editor" | "viewer"; sharedDetails?: { total: number | null; completed: number } };
export type Source = { id: string; name: string; text: string };
export type Workspace = { members?: string[]; name: string; briefs: Brief[]; sources: Source[] };
