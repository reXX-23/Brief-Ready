import { SetupContext } from "@repo/core";
import type { SetupData } from "@repo/core";
import { Stack } from "expo-router";
import { useMemo, useState } from "react";
import { useTheme } from "@/theme/ThemeProvider";

export default function SetupLayout() {
  const [data, setData] = useState<SetupData>({ name: "", dob: "", role: "", workspace: "" });
  const { colors } = useTheme();

  const value = useMemo(
    () => ({
      data,
      update: (values: Partial<SetupData>) => setData((current) => ({ ...current, ...values })),
    }),
    [data]
  );

  return (
    <SetupContext.Provider value={value}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "slide_from_right",
        }}
      />
    </SetupContext.Provider>
  );
}
