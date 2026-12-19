import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import Icon from './Icon';
import { useTranslate } from './Translate';
import { useApp } from '../context/AppContext';

const TABS = [
  { key: 'home', label: 'Home', icon: 'home', canFill: true },
  { key: 'prelims', label: 'Prelims', icon: 'book', canFill: true },
  { key: 'mains', label: 'Mains', icon: 'edit', canFill: false },
  { key: 'news', label: 'News', icon: 'news', canFill: true },
  { key: 'analytics', label: 'Analytics', icon: 'barChart', canFill: false },
];

function TabItem({ tab, active, onSelect }) {
  const label = useTranslate(tab.label);
  const fill = active && tab.canFill ? 'rgba(251,113,36,0.14)' : 'none';
  return (
    <Pressable
      onPress={() => onSelect(tab.key)}
      style={s.item}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
    >
      <Icon
        name={tab.icon}
        size={24}
        color={active ? colors.accent : colors.tabInactive}
        fill={fill}
        strokeWidth={2}
      />
      <Text numberOfLines={1} style={[s.label, { color: active ? colors.accent : colors.tabInactive }]}>{label}</Text>
    </Pressable>
  );
}

export default function TabBar() {
  const { navKey, go } = useApp();
  const insets = useSafeAreaInsets();

  const onPress = (key) => {
    if (key === 'home') go.home();
    else if (key === 'prelims') go.prelims();
    else if (key === 'mains') go.mainsHub();
    else if (key === 'news') go.news();
    else go.analytics();
  };

  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 9) }]}>
      {TABS.map((t) => (
        <TabItem key={t.key} tab={t} active={navKey === t.key} onSelect={onPress} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 9,
    paddingHorizontal: 6,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  item: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 4 },
  label: { fontSize: 11, fontWeight: '600' },
});
