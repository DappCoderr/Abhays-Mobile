import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { useApp } from '../context/AppContext';

/** Floating Ask-AI orb matching reference 66x66 spinning-ring medallion above TabBar. */
export default function AskAiOrb({ bottom = 16 }) {
  const spin = useRef(new Animated.Value(0)).current;
  const { go } = useApp();

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 2200, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={[s.wrap, { bottom }]} pointerEvents="box-none">
      <Pressable onPress={() => go.openChat()} style={({ pressed }) => [s.orb, pressed && { transform: [{ scale: 0.96 }] }]}>
        <Animated.View style={[s.ring, { transform: [{ rotate }] }]} />
        <Image source={require('../assets/abhyas-logo.png')} style={s.logo} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', right: 18, zIndex: 15 },
  orb: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    shadowColor: colors.accentDark,
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 9,
  },
  ring: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 33,
    borderWidth: 3,
    borderColor: colors.accent,
    borderTopColor: '#FFD97A',
    borderRightColor: colors.white,
  },
  logo: {
    width: 58,
    height: 58,
    borderRadius: 29,
    resizeMode: 'contain',
    backgroundColor: colors.white,
  },
});
