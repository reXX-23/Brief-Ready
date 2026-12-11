import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useWorkspace } from "@/store/workspace-store";
import { useTheme } from "@/theme/ThemeProvider";

export default function Index() {
  const { hydrated, onboarded } = useWorkspace();
  const { colors } = useTheme();

  if (!hydrated) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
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
  },
});
