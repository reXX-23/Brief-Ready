import type { BriefAttachment } from "../../../app/components/dashboard/workspace-types";

const documents: Record<string, string> = { json: "application/json", pdf: "application/pdf", txt: "text/plain", md: "text/markdown", csv: "text/csv", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
export const attachmentAccept = ".pdf,.docx,.txt,.md,.csv,.json,image/png,image/jpeg,image/webp,image/gif,audio/webm,audio/ogg,audio/wav,audio/mpeg,audio/mp4,audio/x-wav";

export async function readAttachmentFile(file: File): Promise<BriefAttachment> {
  const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  const mimeType = documents[extension] ?? file.type;
  const kind = /^image\/(png|jpeg|webp|gif)$/.test(mimeType) ? "image" : /^audio\/(webm|ogg|wav|mpeg|mp4|x-wav)(;codecs=[^;,]+)?$/.test(mimeType) ? "audio" : documents[extension] ? "document" : null;
  if (!kind) throw new Error("Choose PDF, DOCX, TXT, Markdown, CSV, JSON, image or audio files.");
  if (!file.size || file.size > 1_048_576) throw new Error("Choose non-empty files up to 1 MB each.");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(`data:${mimeType};base64,${String(reader.result).split(",")[1]}`);
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.readAsDataURL(file);
  });
  return { id: crypto.randomUUID(), kind, name: file.name, mimeType, dataUrl };
}
