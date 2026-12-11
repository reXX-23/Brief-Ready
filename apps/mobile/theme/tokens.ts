export const colors = {
  background: "#edeef0",
  surface: "#ffffff",
  surfaceMuted: "#f6f7f9",
  surfaceSubtle: "#e4e6ea",
  foreground: "#171717",
  textSecondary: "#52525b",
  textMuted: "#71717a",
  border: "#e2e4e8",
  borderStrong: "#d0d4dc",
  primary: "#171717",
  primaryText: "#ffffff",
  accent: "#ff5c1a",
  accentSoft: "#fff0e8",
  danger: "#dc2626",
  dangerSoft: "#fef2f2",
  tones: {
    neutral: { bg: "#f1f3f5", text: "#495057", dot: "#868e96", border: "#dee2e6" },
    green: { bg: "#ecfdf3", text: "#067647", dot: "#17b26a", border: "#abefc6" },
    blue: { bg: "#eff8ff", text: "#175cd3", dot: "#2e90fa", border: "#b2ddff" },
    amber: { bg: "#fffaeb", text: "#b54708", dot: "#f79009", border: "#fedf89" },
    purple: { bg: "#f4f3ff", text: "#5925dc", dot: "#7a5af8", border: "#d9d6fe" },
  },
} as const;

export type Tone = keyof typeof colors.tones;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 9999,
} as const;

/**
 * Dazzed font family (Regular 400, Medium 500, SemiBold 600) loaded via expo-font in _layout.tsx.
 */
export const fonts = {
  body: "Dazzed-Regular",
  medium: "Dazzed-Medium",
  heading: "Dazzed-SemiBold",
  display: "Dazzed-SemiBold",
} as const;
