import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useWorkspace } from "@/store/workspace-store";
import { colors } from "@/theme/tokens";

export default function Index() {
  const { hydrated, onboarded } = useWorkspace();

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.foreground} />
      </View>
    );
  }

  return <Redirect href={onboarded ? "/(dashboard)" : "/(auth)/welcome"} />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
});
