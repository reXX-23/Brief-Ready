import { CATEGORIES, type BriefCategory } from "../../../app/components/hero/brief-types";

const storageKey = "briefready-pending-request";
type PendingRequest = { request: string; category: BriefCategory };

export function savePendingRequest(request: string, category: BriefCategory) {
  // Keep project text in this tab, out of URLs and browser history.
  sessionStorage.setItem(storageKey, JSON.stringify({ request, category }));
}

export function readPendingRequest(): PendingRequest | null {
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return null;
    const value = JSON.parse(saved);
    if (typeof value?.request !== "string" || !value.request.trim() || value.request.length > 10000
      || !CATEGORIES.includes(value.category)) return null;
    return { request: value.request, category: value.category };
  } catch { return null; }
}

export function clearPendingRequest() {
  try { sessionStorage.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
}
