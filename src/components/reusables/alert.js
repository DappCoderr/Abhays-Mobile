import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius } from '../../theme';
import { Text } from './text';

const VARIANT_STYLES = {
  default: { backgroundColor: colors.white, borderColor: colors.border },
  destructive: { backgroundColor: colors.redBg, borderColor: '#F8C9C9' },
  warning: { backgroundColor: colors.accentSoft, borderColor: '#FBD9C4' },
  success: { backgroundColor: colors.greenBg, borderColor: '#BFE6CB' },
};

export function Alert({ variant = 'default', style, children, ...props }) {
  return (
    <View
      accessibilityRole="alert"
      style={[s.base, VARIANT_STYLES[variant] || VARIANT_STYLES.default, style]}
      {...props}
    >
      {children}
    </View>
  );
}

export function AlertTitle({ style, ...props }) {
  return <Text style={[s.title, style]} {...props} />;
}

export function AlertDescription({ style, ...props }) {
  return <Text style={[s.description, style]} {...props} />;
}

const s = StyleSheet.create({
  base: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 14,
  },
  title: { fontSize: 13.5, fontWeight: '700', lineHeight: 20, color: colors.ink },
  description: { fontSize: 12.5, lineHeight: 18, color: colors.grey },
});
