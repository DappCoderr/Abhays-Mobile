import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius } from '../../theme';

export function Skeleton({ style, ...props }) {
  return <View style={[s.base, style]} {...props} />;
}

const s = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    backgroundColor: colors.cream,
    opacity: 0.85,
  },
});
