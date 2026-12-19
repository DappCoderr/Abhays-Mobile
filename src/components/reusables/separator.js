import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../../theme';

export function Separator({ orientation = 'horizontal', style, ...props }) {
  return (
    <View
      style={[orientation === 'horizontal' ? s.h : s.v, style]}
      {...props}
    />
  );
}

const s = StyleSheet.create({
  h: { height: 1, width: '100%', backgroundColor: colors.border },
  v: { width: 1, height: '100%', backgroundColor: colors.border },
});
