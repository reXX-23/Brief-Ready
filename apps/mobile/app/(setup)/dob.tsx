import { useSetup } from "@repo/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SetupStep } from "@/components/setup/SetupStep";
import { SetupButton } from "@/components/shared/setup-button";
import { DatePickerField } from "@/components/ui/DatePickerField";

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
      setError("Select a valid date of birth that isn't in the future.");
      return;
    }
    update({ dob });
    router.push("/(setup)/role");
  }

  return (
    <SetupStep
      title="When's your birthday?"
      step={2}
      backHref="/(setup)/name"
      footer={<SetupButton label="Continue" onPress={submit} disabled={!isValidDob(dob)} />}
    >
      <View style={styles.form}>
        <DatePickerField
          appearance="setup"
          label="Date of birth"
          value={dob}
          onChange={(value) => {
            setDob(value);
            if (error) setError("");
          }}
          error={error}
        />
      </View>
    </SetupStep>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 14,
  },
});
