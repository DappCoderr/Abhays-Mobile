import React from 'react';
import { Text as RNText, StyleSheet } from 'react-native';
import { colors } from '../../theme';

export const TextStyleContext = React.createContext(undefined);

export const Text = React.forwardRef(function Text({ style, ...props }, ref) {
  const ctxStyle = React.useContext(TextStyleContext);
  return <RNText ref={ref} style={[s.base, ctxStyle, style]} {...props} />;
});

const s = StyleSheet.create({
  base: {
    fontSize: 15,
    color: colors.ink,
  },
});
