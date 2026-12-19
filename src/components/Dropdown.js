import React from 'react';
import { View, Text, Pressable, Modal, ScrollView, StyleSheet } from 'react-native';
import { colors } from '../theme';
import Icon from './Icon';
import { Card } from './ui';

/** Small pill dropdown rendered in a transparent Modal so Android elevation never clips it. */
export default function Dropdown({ label, open, onToggle, items, onSelect }) {
  return (
    <View>
      <Pressable onPress={onToggle} hitSlop={6} style={s.pill} accessibilityRole="button" accessibilityLabel={String(label)}>
        <Text style={s.pillText} numberOfLines={1}>{label}</Text>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={13} color={colors.ink} strokeWidth={2.5} />
      </Pressable>
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={onToggle} statusBarTranslucent>
        <View style={s.modalCenter}>
          <Pressable style={s.backdrop} onPress={onToggle} />
          <Card style={s.menu}>
            <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
              {(items || []).map((it, idx) => {
                const on = it === label;
                return (
                  <Pressable
                    key={`${String(it)}-${idx}`}
                    onPress={() => onSelect(it)}
                    style={[s.item, on && { backgroundColor: colors.accentTint }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[s.itemText, on && { color: colors.accentDark }]}>{it}</Text>
                    {on ? <Icon name="checkBold" size={14} color={colors.accentDark} strokeWidth={3} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Card>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 8, paddingHorizontal: 12,
    borderRadius: 11, backgroundColor: colors.cream, minHeight: 36,
  },
  pillText: { fontSize: 12.5, fontWeight: '700', color: colors.ink },
  modalCenter: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(20,20,30,0.28)',
  },
  menu: { width: '100%', maxWidth: 320, padding: 8, borderRadius: 16, elevation: 14 },
  item: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10,
  },
  itemText: { fontSize: 14, fontWeight: '600', color: colors.body },
});
