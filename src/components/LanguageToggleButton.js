import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../context/LanguageContext';
import { colors } from '../theme';

/**
 * Sliding EN / हिं toggle pill ported from `fornt/src/components/common/LanguageToggleButton.jsx`.
 */
export default function LanguageToggleButton({ onPress, accessibilityLabel, style }) {
  const { language, toggleLanguage } = useLanguage();
  const isHindi = language === 'hi';
  const [innerW, setInnerW] = useState(76);
  const halfW = Math.max(36, innerW / 2);
  const slideX = useRef(new Animated.Value(isHindi ? halfW : 0)).current;

  useEffect(() => {
    Animated.timing(slideX, {
      toValue: isHindi ? halfW : 0,
      duration: 220,
      easing: Easing.bezier(0.4, 0, 0.2, 1),
      useNativeDriver: true,
    }).start();
  }, [isHindi, halfW, slideX]);

  return (
    <Pressable
      onPress={onPress || toggleLanguage}
      accessibilityRole="button"
      accessibilityState={{ checked: isHindi }}
      accessibilityLabel={accessibilityLabel || `Switch to ${isHindi ? 'English' : 'Hindi'}`}
      style={[s.container, style]}
      hitSlop={8}
      onLayout={(e) => {
        const w = e.nativeEvent?.layout?.width;
        if (w && w > 10) setInnerW(w - 6);
      }}
    >
      <View style={s.track}>
        <Animated.View style={[s.slider, { width: halfW, transform: [{ translateX: slideX }] }]} />
        <View style={s.textRow}>
          <Text style={[s.label, isHindi ? s.inactive : s.active]} numberOfLines={1}>EN</Text>
          <Text style={[s.label, isHindi ? s.active : s.inactive]} numberOfLines={1}>हिं</Text>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  container: {
    minWidth: 80,
    minHeight: 34,
    borderRadius: 17,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    padding: 2,
  },
  track: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  slider: {
    top: 0,
    bottom: 0,
    borderRadius: 14,
    backgroundColor: colors.white,
    position: 'absolute',
    left: 0,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    zIndex: 2,
  },
  label: {
    flex: 1,
    minWidth: 36,
    textAlign: 'center',
    fontSize: 12,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  active: {
    fontWeight: '700',
    color: colors.ink,
  },
  inactive: {
    fontWeight: '500',
    color: colors.muted,
  },
});
