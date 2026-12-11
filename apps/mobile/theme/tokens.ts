export const colors = {
  background: "#141413",
  surface: "#1c1c1a",
  surfaceMuted: "#262624",
  surfaceSubtle: "#2c2c29",
  foreground: "#f5f5f4",
  textSecondary: "#a1a19a",
  textMuted: "#71716b",
  border: "#2b2b28",
  borderStrong: "#3a3a36",
  primary: "#ffffff",
  primaryText: "#141413",
  accent: "#ff5c1a",
  accentSoft: "#2e1a12",
  danger: "#f87171",
  dangerSoft: "#2c1616",
  tones: {
    neutral: { bg: "#262624", text: "#d4d4d0", dot: "#8e8e88", border: "#3a3a36" },
    green: { bg: "#12261c", text: "#4ade80", dot: "#22c55e", border: "#1b3d2b" },
    blue: { bg: "#142238", text: "#60a5fa", dot: "#3b82f6", border: "#1e3a5f" },
    amber: { bg: "#2b2010", text: "#fbbf24", dot: "#f59e0b", border: "#453216" },
    purple: { bg: "#231936", text: "#c084fc", dot: "#a855f7", border: "#392759" },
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
