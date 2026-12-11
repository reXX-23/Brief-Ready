import { ROLES, useSetup } from "@repo/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SetupStep } from "@/components/setup/SetupStep";
import { Button } from "@/components/ui";
import { colors, fonts, radii } from "@/theme/tokens";

export default function RoleScreen() {
  const { data, update } = useSetup();
  const [role, setRole] = useState(data.role);
  const router = useRouter();

  function submit() {
    if (!ROLES.some((option) => option.label === role)) return;
    update({ role });
    router.push("/(setup)/workspace");
  }

  return (
    <SetupStep title="What's your role?" step={3} backHref="/(setup)/dob">
      <View style={styles.container}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {ROLES.map((option) => {
            const active = role === option.label;
            return (
              <Pressable
                key={option.label}
                onPress={() => setRole(option.label)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={styles.emoji}>{option.emoji}</Text>
                <Text style={[styles.label, active && styles.labelActive]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Button label="Continue" onPress={submit} disabled={!role} />
      </View>
    </SetupStep>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 20,
    maxHeight: 420,
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  pillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  emoji: {
    fontSize: 16,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 14,
    fontWeight: "600",
    color: colors.foreground,
  },
  labelActive: {
    color: colors.primaryText,
  },
});
