import React from 'react';
import { TextInput, StyleSheet } from 'react-native';
import { colors, radius } from '../../theme';

export const Input = React.forwardRef(function Input(
  { style, placeholderTextColor = colors.mutedLight, editable = true, ...props },
  ref
) {
  return (
    <TextInput
      ref={ref}
      editable={editable}
      placeholderTextColor={placeholderTextColor}
      style={[s.input, !editable && s.disabled, style]}
      {...props}
    />
  );
});

const s = StyleSheet.create({
  input: {
    minHeight: 48,
    width: '100%',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '500',
    color: colors.ink,
  },
  disabled: { opacity: 0.5 },
});
