import { useSetup } from "@repo/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SetupStep } from "@/components/setup/SetupStep";
import { SetupInput } from "@/components/setup/SetupInput";
import { SetupButton } from "@/components/shared/setup-button";

export default function WorkspaceScreen() {
  const { data, update } = useSetup();
  const [workspace, setWorkspace] = useState(data.workspace);
  const [error, setError] = useState("");
  const router = useRouter();

  function submit() {
    const trimmed = workspace.trim();
    if (!trimmed) {
      setError("Give your workspace a name.");
      return;
    }
    update({ workspace: trimmed });
    router.push("/(setup)/complete");
  }

  return (
    <SetupStep
      title="Name your workspace"
      step={4}
      backHref="/(setup)/role"
      footer={<SetupButton label="Finish setup" onPress={submit} disabled={!workspace.trim()} />}
    >
      <View style={styles.form}>
        <SetupInput
          label="Workspace name"
          value={workspace}
          onChangeText={(value) => {
            setWorkspace(value);
            if (error) setError("");
          }}
          placeholder="Studio or team name"
          autoCapitalize="words"
          returnKeyType="done"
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
