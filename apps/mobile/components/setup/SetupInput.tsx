import { StyleSheet, Text, View } from "react-native";
import type { TextInputProps } from "react-native";
import { AppInput } from "@/components/ui";
import { fonts } from "@/theme/tokens";

export function SetupInput({
  label,
  style,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <AppInput
        {...props}
        accessibilityLabel={props.accessibilityLabel ?? label}
        placeholderTextColor="#8b8b84"
        style={[styles.input, props.error ? styles.inputError : null, style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: "#000000",
  },
  input: {
    fontFamily: fonts.semibold,
    backgroundColor: "#ffffff",
    borderColor: "#000000",
    borderWidth: 2,
    borderRadius: 10,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: "#141413",
  },
  inputError: {
    borderColor: "#dc2626",
  },
});
