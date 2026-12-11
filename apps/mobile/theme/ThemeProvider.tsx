import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useColorScheme } from "react-native";
import { darkColors, lightColors } from "@/theme/tokens";
import type { ThemeColors, ThemeMode } from "@/theme/tokens";

const THEME_STORAGE_KEY = "briefready_theme_mode";

type ThemeContextValue = {
  mode: ThemeMode;
  resolved: "dark" | "light";
  isDark: boolean;
  colors: ThemeColors;
  setMode: (next: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  mode: "system",
  resolved: "dark",
  isDark: true,
  colors: darkColors,
  setMode: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");

  useEffect(() => {
    void AsyncStorage.getItem(THEME_STORAGE_KEY).then((stored) => {
      if (stored === "system" || stored === "dark" || stored === "light") {
        setModeState(stored);
      }
    });
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, next);
  }, []);

  const resolved: "dark" | "light" =
    mode === "system" ? (systemScheme === "light" ? "light" : "dark") : mode;
  const isDark = resolved === "dark";
  const colors = isDark ? darkColors : lightColors;

  const value = useMemo(
    () => ({ mode, resolved, isDark, colors, setMode }),
    [mode, resolved, isDark, colors, setMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function useThemedStyles<T>(factory: (colors: ThemeColors, isDark: boolean) => T): T {
  const { colors, isDark } = useTheme();
  return useMemo(() => factory(colors, isDark), [factory, colors, isDark]);
}
