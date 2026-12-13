import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { StyleProp, TextStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export function InlineBriefText({
  value,
  placeholder,
  label,
  maxLength,
  heading = false,
  style,
  onSave,
  readOnly = false,
}: {
  value: string;
  placeholder: string;
  label: string;
  maxLength: number;
  heading?: boolean;
  style?: StyleProp<TextStyle>;
  onSave: (text: string) => boolean;
  readOnly?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState(false);
  const { colors } = useTheme();
  if (readOnly)
    return (
      <Text
        selectable
        accessibilityLabel={label}
        style={[styles.input, style, { color: colors.foreground }]}>
        {value || placeholder}
      </Text>
    );
  return (
    <View>
      <TextInput
        accessibilityLabel={label}
        value={draft}
        onChangeText={(text) => {
          setDraft(text);
          setError(false);
        }}
        onEndEditing={(event) => {
          const next = event.nativeEvent.text.trim();
          if (next !== value) setError(!onSave(next));
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        maxLength={maxLength}
        multiline
        returnKeyType={heading ? 'done' : 'default'}
        submitBehavior={heading ? 'blurAndSubmit' : 'newline'}
        style={[styles.input, style]}
      />
      {error && (
        <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          Could not save. Tap to edit and try again.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { paddingHorizontal: 0, paddingVertical: 4, minHeight: 44, textAlignVertical: 'top' },
  error: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 20 },
});
