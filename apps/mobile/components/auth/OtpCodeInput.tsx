import { useRef } from "react";
import type { ComponentRef } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useThemedStyles } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";

export function OtpCodeInput({
  value,
  onChange,
}: {
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  const styles = useThemedStyles(createStyles);

  function handleChange(index: number, text: string) {
    const cleaned = text.replace(/\D/g, "");
    if (cleaned.length > 1) {
      // Handle paste / SMS autofill of multiple digits
      const next = [...value];
      for (let i = 0; i < 6 && index + i < 6; i++) {
        next[index + i] = cleaned[i] ?? "";
      }
      onChange(next);
      const focusIdx = Math.min(5, index + cleaned.length - 1);
      inputs.current[focusIdx]?.focus();
      return;
    }

    const next = [...value];
    next[index] = cleaned;
    onChange(next);
    if (cleaned && index < 5) {
      inputs.current[index + 1]?.focus();
    }
  }

  function handleKeyPress(index: number, key: string) {
    if (key === "Backspace" && !value[index] && index > 0) {
      const next = [...value];
      next[index - 1] = "";
      onChange(next);
      inputs.current[index - 1]?.focus();
    }
  }

  return (
    <View style={styles.row}>
      {value.map((digit, index) => (
        <TextInput
          key={index}
          ref={(el) => {
            inputs.current[index] = el;
          }}
          value={digit}
          onChangeText={(text) => handleChange(index, text)}
          onKeyPress={({ nativeEvent }) => handleKeyPress(index, nativeEvent.key)}
          keyboardType="number-pad"
          maxLength={6}
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          selectTextOnFocus
          accessibilityLabel={`Digit ${index + 1}`}
          style={[styles.box, digit ? styles.boxFilled : null]}
        />
      ))}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    width: "100%",
  },
  box: {
    flex: 1,
    maxWidth: 48,
    minWidth: 0,
    height: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "600",
    fontFamily: fonts.medium,
    color: colors.foreground,
  },
  boxFilled: {
    borderColor: colors.foreground,
  },
  });
