import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../../theme';
import { TextStyleContext } from './text';

const VARIANT_STYLES = {
  default: { container: { backgroundColor: colors.accent, borderColor: 'transparent' }, text: { color: colors.white } },
  secondary: { container: { backgroundColor: colors.cream, borderColor: colors.borderSoft }, text: { color: colors.ink } },
  destructive: { container: { backgroundColor: colors.redBg, borderColor: '#F8C9C9' }, text: { color: colors.red } },
  outline: { container: { backgroundColor: colors.white, borderColor: colors.border }, text: { color: colors.ink } },
  brand: { container: { backgroundColor: colors.accentTint, borderColor: '#FBD9C4' }, text: { color: colors.accentDark } },
  success: { container: { backgroundColor: colors.greenBg, borderColor: '#BFE6CB' }, text: { color: colors.green } },
  warning: { container: { backgroundColor: colors.orangeBg, borderColor: '#FAD7A0' }, text: { color: colors.orangeDeep } },
  info: { container: { backgroundColor: colors.blueBg, borderColor: '#C8D6FF' }, text: { color: colors.blue } },
};

export function Badge({ variant = 'default', style, textStyle, ...props }) {
  const v = VARIANT_STYLES[variant] || VARIANT_STYLES.default;
  return (
    <TextStyleContext.Provider value={[s.text, v.text, textStyle]}>
      <View style={[s.base, v.container, style]} {...props} />
    </TextStyleContext.Provider>
  );
}

const s = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
