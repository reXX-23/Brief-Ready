export type Tone = "neutral" | "green" | "blue" | "amber" | "purple";

export type ToneTokens = Record<Tone, { bg: string; text: string; dot: string; border: string }>;

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceSubtle: string;
  foreground: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  tones: ToneTokens;
};

export const darkColors: ThemeColors = {
  background: "#000000",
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
  dangerBorder: "#5c2323",
  tones: {
    neutral: { bg: "#262624", text: "#d4d4d0", dot: "#8e8e88", border: "#3a3a36" },
    green: { bg: "#12261c", text: "#4ade80", dot: "#22c55e", border: "#1b3d2b" },
    blue: { bg: "#142238", text: "#60a5fa", dot: "#3b82f6", border: "#1e3a5f" },
    amber: { bg: "#2b2010", text: "#fbbf24", dot: "#f59e0b", border: "#453216" },
    purple: { bg: "#231936", text: "#c084fc", dot: "#a855f7", border: "#392759" },
  },
};

export const lightColors: ThemeColors = {
  background: "#ffffff",
  surface: "#f6f6f5",
  surfaceMuted: "#ededeb",
  surfaceSubtle: "#e4e4e0",
  foreground: "#141413",
  textSecondary: "#61615c",
  textMuted: "#8b8b84",
  border: "#e5e5e1",
  borderStrong: "#d1d1cc",
  primary: "#141413",
  primaryText: "#ffffff",
  accent: "#ff5c1a",
  accentSoft: "#fff1eb",
  danger: "#dc2626",
  dangerSoft: "#fef2f2",
  dangerBorder: "#fecaca",
  tones: {
    neutral: { bg: "#f4f4f2", text: "#444440", dot: "#787871", border: "#e2e2dc" },
    green: { bg: "#ecfdf3", text: "#15803d", dot: "#22c55e", border: "#bbf7d0" },
    blue: { bg: "#eff6ff", text: "#1d4ed8", dot: "#3b82f6", border: "#bfdbfe" },
    amber: { bg: "#fffbeb", text: "#b45309", dot: "#f59e0b", border: "#fde68a" },
    purple: { bg: "#f5f3ff", text: "#6d28d9", dot: "#8b5cf6", border: "#ddd6fe" },
  },
};

export type ThemeMode = "system" | "dark" | "light";

/** Default static fallback (dark) for modules outside React context. */
export const colors: ThemeColors = darkColors;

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
  semibold: "Dazzed-SemiBold",
  heading: "Dazzed-SemiBold",
  display: "Dazzed-SemiBold",
} as const;
