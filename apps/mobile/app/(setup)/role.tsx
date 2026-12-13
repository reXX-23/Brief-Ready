import { ROLES, useSetup } from "@repo/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SetupStep } from "@/components/setup/SetupStep";
import { SetupButton } from "@/components/shared/setup-button";
import { fonts, radii } from "@/theme/tokens";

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
    <SetupStep
      title="What's your role?"
      step={3}
      backHref="/(setup)/dob"
      footer={<SetupButton label="Continue" onPress={submit} disabled={!role} />}
    >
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
      </View>
    </SetupStep>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
    flexShrink: 1,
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
    backgroundColor: "#ffffff",
    borderWidth: 2,
    borderColor: "#000000",
  },
  pillActive: {
    backgroundColor: "#000000",
    borderColor: "#000000",
  },
  emoji: {
    fontSize: 16,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: "#141413",
  },
  labelActive: {
    color: "#ffffff",
  },
  });
