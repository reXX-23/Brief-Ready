import { useSetup } from "@repo/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SetupStep } from "@/components/setup/SetupStep";
import { AppInput, Button } from "@/components/ui";

function formatDobInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

function isValidDob(dob: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return false;
  const [y, m, d] = dob.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return false;
  }
  return date <= new Date() && y >= 1900;
}

export default function DobScreen() {
  const { data, update } = useSetup();
  const [dob, setDob] = useState(data.dob);
  const [error, setError] = useState("");
  const router = useRouter();

  function submit() {
    if (!isValidDob(dob)) {
      setError("Enter a valid date of birth (YYYY-MM-DD) that isn't in the future.");
      return;
    }
    update({ dob });
    router.push("/(setup)/role");
  }

  return (
    <SetupStep title="When's your birthday?" step={2} backHref="/(setup)/name">
      <View style={styles.form}>
        <AppInput
          label="Date of birth (YYYY-MM-DD)"
          value={dob}
          onChangeText={(value) => {
            setDob(formatDobInput(value));
            if (error) setError("");
          }}
          placeholder="1998-05-14"
          keyboardType="number-pad"
          maxLength={10}
          returnKeyType="next"
          onSubmitEditing={submit}
          error={error}
        />
        <Button label="Continue" onPress={submit} />
      </View>
    </SetupStep>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
});
