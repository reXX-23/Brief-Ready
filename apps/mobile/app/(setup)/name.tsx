import { useSetup } from "@repo/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SetupStep } from "@/components/setup/SetupStep";
import { SetupInput } from "@/components/setup/SetupInput";
import { SetupButton } from "@/components/shared/setup-button";

export default function NameScreen() {
  const { data, update } = useSetup();
  const [name, setName] = useState(data.name);
  const [error, setError] = useState("");
  const router = useRouter();

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter your name to continue.");
      return;
    }
    update({ name: trimmed });
    router.push("/(setup)/dob");
  }

  return (
    <SetupStep
      title="What's your name?"
      step={1}
      backHref="/(auth)/welcome"
      footer={<SetupButton label="Continue" onPress={submit} disabled={!name.trim()} />}
    >
      <View style={styles.form}>
        <SetupInput
          label="Full name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (error) setError("");
          }}
          placeholder="Your name"
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="next"
          onSubmitEditing={submit}
          maxLength={80}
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
