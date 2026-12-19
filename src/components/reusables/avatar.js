import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../../theme';

export function Avatar({ style, ...props }) {
  return <View style={[s.root, style]} {...props} />;
}

export function AvatarFallback({ style, ...props }) {
  return <View style={[s.fallback, style]} {...props} />;
}

const s = StyleSheet.create({
  root: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(232,89,12,0.14)',
    backgroundColor: colors.accentTint,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentTint,
  },
});
