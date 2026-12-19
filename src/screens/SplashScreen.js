import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, StyleSheet, Pressable, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, shadow } from '../theme';
import Icon from '../components/Icon';
import { Card } from '../components/ui';
import { contentApi } from '../api/services/content';

/** Splash — auto-advances after 2.8s, or tap anywhere. */
export default function SplashScreen({ onDone }) {
  const insets = useSafeAreaInsets();
  const float = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0.18)).current;
  const [featuredQuote, setFeaturedQuote] = useState(null);

  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    let active = true;
    contentApi.getFeaturedTestimonials()
      .then((res) => {
        const list = res?.data?.testimonials || res?.data?.rows || res?.data;
        const first = Array.isArray(list) ? list[0] : null;
        const text = first?.quote || first?.content || first?.message || first?.testimonial;
        if (active && text) setFeaturedQuote(String(text));
      })
      .catch(() => {});

    const t = setTimeout(() => onDoneRef.current?.(), 2800);
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    const spinLoop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 2200, easing: Easing.linear, useNativeDriver: true })
    );
    const progressAnim = Animated.timing(progress, {
      toValue: 1,
      duration: 2600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    floatLoop.start();
    spinLoop.start();
    progressAnim.start();
    return () => {
      active = false;
      clearTimeout(t);
      floatLoop.stop();
      spinLoop.stop();
      progressAnim.stop();
    };
  }, [float, spin, progress]);

  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const loaderWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Pressable style={{ flex: 1 }} onPress={onDone}>
      <LinearGradient
        colors={[colors.splashTop, colors.splashMid, colors.splashBottom]}
        locations={[0, 0.45, 1]}
        style={[s.wrap, { paddingTop: Math.max(insets.top + 16, 34), paddingBottom: Math.max(insets.bottom, 16) }]}
      >
        <View style={s.brandRow}>
          <Image source={require('../assets/TheAbhyaas-icon.png')} style={s.brandIcon} />
          <Text style={s.brandText}>The Abhyas</Text>
        </View>

        <View style={s.middle}>
          <View style={s.halo} />
          <Animated.View style={[s.logoCard, { transform: [{ translateY }] }]}>
            <View style={s.logoRing}>
              <Animated.View style={[s.ring, { transform: [{ rotate }] }]} />
              <Image source={require('../assets/abhyas-logo.png')} style={s.logoImg} />
            </View>
            <View style={[s.floatBadge, { top: -16, right: -16 }]}>
              <Icon name="book" size={22} color={colors.blue} />
            </View>
            <View style={[s.floatBadge, { bottom: -14, left: -18 }]}>
              <Icon name="check" size={22} color={colors.green} strokeWidth={2} />
            </View>
          </Animated.View>
        </View>

        <View style={{ alignItems: 'center', marginBottom: 14 }}>
          <Text style={s.title}>The Abhyas</Text>
          <Text style={s.tagline}>Read · Write · Test · Improve</Text>
        </View>

        {featuredQuote ? (
          <Card style={s.thought}>
            <Text style={s.thoughtLabel}>ASPIRANT NOTE</Text>
            <Text style={s.thoughtText} numberOfLines={3}>{featuredQuote}</Text>
          </Card>
        ) : null}

        <View style={s.loaderTrack}>
          <Animated.View style={[s.loaderFill, { width: loaderWidth }]} />
        </View>
        <Text style={s.hint}>Tap anywhere to continue</Text>
      </LinearGradient>
    </Pressable>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 28 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  brandIcon: {
    width: 42, height: 42, borderRadius: 11, resizeMode: 'contain',
    shadowColor: '#FB7124', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
  },
  brandText: { fontSize: 21, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute', width: 210, height: 210, borderRadius: 105,
    backgroundColor: '#FFD9A6', opacity: 0.55,
  },
  logoCard: {
    width: 150, height: 150, borderRadius: 40, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#E8590C', shadowOpacity: 0.35, shadowRadius: 22,
    shadowOffset: { width: 0, height: 16 }, elevation: 8,
  },
  logoRing: { width: 128, height: 128, alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute', width: 128, height: 128, borderRadius: 64,
    borderWidth: 4, borderColor: colors.accent,
    borderLeftColor: 'transparent', borderBottomColor: 'transparent',
  },
  logoImg: { width: 118, height: 118, borderRadius: 59, resizeMode: 'contain' },
  floatBadge: {
    position: 'absolute', width: 44, height: 44, borderRadius: 14, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center', ...shadow.raised,
  },
  title: { fontSize: 34, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  tagline: { fontSize: 15, fontWeight: '500', color: colors.accentBrown, marginTop: 2 },
  thought: {
    paddingVertical: 16, paddingHorizontal: 18, marginBottom: 26,
    backgroundColor: 'rgba(255,255,255,0.72)', borderColor: 'rgba(255,255,255,0.6)',
  },
  thoughtLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.accent },
  thoughtText: { fontSize: 18, fontWeight: '500', lineHeight: 25, marginTop: 6, color: colors.ink },
  loaderTrack: {
    height: 5, width: 130, borderRadius: 5, backgroundColor: 'rgba(178,90,26,0.2)',
    alignSelf: 'center', marginBottom: 22, overflow: 'hidden',
  },
  loaderFill: { height: '100%', borderRadius: 5, backgroundColor: colors.accent },
  hint: { textAlign: 'center', fontSize: 12.5, color: 'rgba(0,0,0,0.4)', fontWeight: '500', marginBottom: 4 },
});
