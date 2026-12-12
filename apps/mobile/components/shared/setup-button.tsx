import { Pressable, StyleSheet, Text } from "react-native";
import type { PressableProps } from "react-native";
import { fonts, radii } from "@/theme/tokens";

type SetupButtonProps = Omit<PressableProps, "children"> & {
  label: string;
};

export function SetupButton({ label, style, disabled, ...props }: SetupButtonProps) {
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ ...props.accessibilityState, disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        styles.button,
        state.pressed && !disabled && styles.dimmed,
        disabled && styles.disabled,
        typeof style === "function" ? style(state) : style,
      ]}
    >
      <Text style={[styles.label, disabled && styles.disabledLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: "100%",
    minHeight: 55,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: radii.pill,
    backgroundColor: "#000000",
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: "#ffffff",
    textAlign: "center",
  },
  dimmed: {
    opacity: 0.7,
  },
  disabled: {
    backgroundColor: "#f4f4f2",
  },
  disabledLabel: {
    color: "#a1a19a",
  },
});
