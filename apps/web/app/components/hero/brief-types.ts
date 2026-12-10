export const CATEGORIES = ["Website", "App", "Design", "Campaign"] as const;


export type BriefCategory = (typeof CATEGORIES)[number];
