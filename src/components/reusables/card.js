import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius, shadow } from '../../theme';
import { Text, TextStyleContext } from './text';

export function Card({ style, ...props }) {
  return (
    <TextStyleContext.Provider value={{ color: colors.ink }}>
      <View style={[s.card, style]} {...props} />
    </TextStyleContext.Provider>
  );
}

export function CardHeader({ style, ...props }) {
  return <View style={[s.header, style]} {...props} />;
}

export function CardTitle({ style, ...props }) {
  return <Text accessibilityRole="header" style={[s.title, style]} {...props} />;
}

export function CardDescription({ style, ...props }) {
  return <Text style={[s.description, style]} {...props} />;
}

export function CardContent({ style, ...props }) {
  return <View style={[s.content, style]} {...props} />;
}

export function CardFooter({ style, ...props }) {
  return <View style={[s.footer, style]} {...props} />;
}

const s = StyleSheet.create({
  card: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    ...shadow.card,
  },
  header: { flexDirection: 'column', gap: 4, padding: 20, paddingBottom: 12 },
  title: { fontSize: 17, fontWeight: '700', lineHeight: 24, letterSpacing: -0.2, color: colors.ink },
  description: { fontSize: 13, lineHeight: 20, color: colors.grey },
  content: { padding: 20, paddingTop: 0 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 20, paddingTop: 0 },
});
