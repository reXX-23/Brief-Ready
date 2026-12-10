import type { BriefCategory } from "./brief-types";

export default function BriefIcon({ category }: { category: BriefCategory }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {category === "Website" && <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M3 9h18m-12 4-2 2 2 2m6-4 2 2-2 2M6.5 6.5h.01m3 0h.01" /></>}
      {category === "App" && <><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M10 6h4m-3 12h2" /></>}
      {category === "Design" && <><path d="m15 4 5 5M4 20l4.5-1 12-12a2.1 2.1 0 0 0-5-3l-12 12Z" /><path d="m4 16 4 4M5 5v4M3 7h4" /></>}
      {category === "Campaign" && <><path d="M4 10v6h5l10 4V5L9 10Zm5 6 2 5H7l-2-5M22 10v5" /></>}
    </svg>
  );
}
