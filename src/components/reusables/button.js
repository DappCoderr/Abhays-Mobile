import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { colors, radius, shadow } from '../../theme';
import { TextStyleContext } from './text';

const VARIANT_STYLES = {
  default: {
    container: {
      backgroundColor: colors.accent,
      borderColor: 'rgba(232,89,12,0.25)',
      ...shadow.button,
    },
    text: { color: colors.white },
  },
  destructive: {
    container: {
      backgroundColor: colors.red,
      borderColor: 'rgba(224,49,49,0.25)',
    },
    text: { color: colors.white },
  },
  outline: {
    container: {
      backgroundColor: colors.white,
      borderColor: colors.border,
    },
    text: { color: colors.ink },
  },
  secondary: {
    container: {
      backgroundColor: colors.cream,
      borderColor: colors.borderSoft,
    },
    text: { color: colors.ink },
  },
  ghost: {
    container: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    },
    text: { color: colors.ink },
  },
  link: {
    container: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    },
    text: { color: colors.accentDark, textDecorationLine: 'underline' },
  },
};

const SIZE_STYLES = {
  default: {
    container: { minHeight: 48, paddingHorizontal: 20, paddingVertical: 12, borderRadius: radius.xl },
    text: { fontSize: 15 },
  },
  sm: {
    container: { minHeight: 40, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.md },
    text: { fontSize: 13.5 },
  },
  lg: {
    container: { minHeight: 54, paddingHorizontal: 24, paddingVertical: 14, borderRadius: radius.pill },
    text: { fontSize: 16.5 },
  },
  icon: {
    container: { width: 40, height: 40, paddingHorizontal: 0, paddingVertical: 0, borderRadius: 12 },
    text: { fontSize: 15 },
  },
};

export const Button = React.forwardRef(function Button(
  { variant = 'default', size = 'default', disabled, style, textStyle, ...props },
  ref
) {
  const v = VARIANT_STYLES[variant] || VARIANT_STYLES.default;
  const sz = SIZE_STYLES[size] || SIZE_STYLES.default;

  return (
    <TextStyleContext.Provider value={[s.textBase, v.text, sz.text, textStyle]}>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        disabled={disabled}
        accessibilityState={{ disabled: !!disabled }}
        style={({ pressed }) => [
          s.base,
          sz.container,
          v.container,
          disabled && s.disabled,
          pressed && !disabled && s.pressed,
          style,
        ]}
        {...props}
      />
    </TextStyleContext.Provider>
  );
});

const s = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
  },
  textBase: {
    fontWeight: '600',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.5,
  },
});
