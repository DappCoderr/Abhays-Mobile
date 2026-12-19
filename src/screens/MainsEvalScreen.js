import React, { useEffect, useRef } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, shadow } from '../theme';
import { Card, Btn, GhostBtn } from '../components/ui';
import Icon from '../components/Icon';
import Translate from '../components/Translate';
import { useApp } from '../context/AppContext';
import { useAiEvaluationStats } from '../hooks/useAi';

/** Mains → Answer Evaluation landing. The flow itself lives in MainsEvalOverlay. */
export default function MainsEvalScreen() {
  const { set, go } = useApp();
  const statsQ = useAiEvaluationStats();
  const totalChecked = statsQ.data?.total_evaluations ?? statsQ.data?.totalEvaluations ?? statsQ.data?.total ?? 0;
  const float = useRef(new Animated.Value(0)).current;
  const scan = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const floatLoop = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    const scanLoop = Animated.loop(Animated.sequence([
      Animated.timing(scan, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(scan, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    floatLoop.start();
    scanLoop.start();
    return () => {
      floatLoop.stop();
      scanLoop.stop();
    };
  }, [float, scan]);

  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });
  const scanY = scan.interpolate({ inputRange: [0, 1], outputRange: [18, 110] });

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
      <Pressable onPress={go.mainsHub} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back to Mains" style={s.crumb}>
        <Icon name="arrowLeft" size={16} color={colors.muted} strokeWidth={2.4} />
        <Text style={s.crumbText}>Mains</Text>
      </Pressable>

      <Text style={s.h1}><Translate>Mains Answer Evaluation</Translate></Text>
      <Text style={s.sub}><Translate>Upload your handwritten answer and get section-wise examiner feedback in seconds.</Translate></Text>

      <LinearGradient colors={['#1F2430', '#2b2f3a']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.showcase}>
        <View style={s.stageWrap}>
          <Animated.View style={[s.sheetMock, { transform: [{ translateY }] }]}>
            {[16, 32, 48, 64, 80, 96].map((top, i) => (
              <View key={top} style={[s.line, { top, right: [12, 22, 14, 30, 18, 38][i] }]} />
            ))}
            <Animated.View style={[s.scanBar, { transform: [{ translateY: scanY }] }]} />
          </Animated.View>
          <View style={s.scoreBadge}>
            <Icon name="checkBold" size={14} color={colors.green} strokeWidth={3} />
            <Text style={s.scoreBadgeText}>6.5/10</Text>
          </View>
          <LinearGradient colors={['#FFD97A', '#FB7124']} style={s.sparkBadge}>
            <Icon name="sparkle" size={22} color="#fff" fill="#fff" strokeWidth={1.2} />
          </LinearGradient>
        </View>
        <Text style={s.showcaseText}>AI examiner · section-wise scoring</Text>
      </LinearGradient>

      <Btn
        label="Evaluate answer"
        icon="edit"
        height={54}
        style={{ marginTop: 16 }}
        textStyle={{ fontSize: 16 }}
        onPress={() => set({
          mainsOpen: true,
          mainsStage: 'setup',
          mOpenedFromPyq: false,
          mQuestionId: null,
          mQtext: '',
          mExtract: '',
          mSrc: '',
          mAsset: null,
          mEvalResult: null,
          mEvalId: null,
          mModelAnswer: null,
          mEvalError: null,
          mEvalErrorCode: null,
          mEvalPending: false,
          mUploadSheet: false,
        })}
      />
      <GhostBtn
        label="View sample answer"
        icon="image"
        height={52}
        style={{ marginTop: 11 }}
        onPress={() => set({ mSampleOpen: true })}
      />

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
        <Card onPress={() => set({ mainsOpen: true, mainsStage: 'myeval' })} style={s.half}>
          <View style={[s.tile44, { backgroundColor: colors.blueBg }]}>
            <Icon name="clipboardCheck" size={23} color={colors.blue} />
          </View>
          <Text style={s.halfTitle} numberOfLines={1}>My evaluations</Text>
          <Text style={s.halfSub} numberOfLines={1}>
            {statsQ.error && !statsQ.data ? 'Tap to view history' : `${totalChecked} ${totalChecked === 1 ? 'answer' : 'answers'} checked`}
          </Text>
        </Card>
        <Card onPress={go.mainsPyq} style={s.half}>
          <View style={[s.tile44, { backgroundColor: colors.purpleBg }]}>
            <Icon name="bookOpen" size={23} color={colors.purple} />
          </View>
          <Text style={s.halfTitle} numberOfLines={1}>Mains PYQ</Text>
          <Text style={s.halfSub} numberOfLines={1}>Previous-year papers</Text>
        </Card>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  crumb: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 14, alignSelf: 'flex-start', paddingVertical: 6 },
  crumbText: { color: colors.muted, fontSize: 13.5, fontWeight: '600' },
  h1: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4, color: colors.ink },
  sub: { fontSize: 13.5, color: colors.muted, fontWeight: '500', marginTop: 3, lineHeight: 20 },
  showcase: {
    marginTop: 16, borderRadius: 24, paddingTop: 22, paddingBottom: 24, paddingHorizontal: 20,
    minHeight: 190, alignItems: 'center', overflow: 'hidden',
  },
  stageWrap: { width: 118, height: 150, position: 'relative' },
  sheetMock: {
    width: 118, height: 150, borderRadius: 12, backgroundColor: '#fff', overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 14 }, elevation: 8,
  },
  line: { position: 'absolute', left: 12, height: 7, borderRadius: 4, backgroundColor: '#ECEFF3' },
  scanBar: {
    position: 'absolute', left: 0, right: 0, height: 22,
    backgroundColor: 'rgba(251,113,36,0.28)', borderTopWidth: 2, borderTopColor: colors.accent,
  },
  sparkBadge: {
    position: 'absolute', top: -10, right: -18, width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.accent, shadowOpacity: 0.8, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  scoreBadge: {
    position: 'absolute', bottom: 6, left: -22, flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingVertical: 5, paddingHorizontal: 11, borderRadius: 13, backgroundColor: '#fff', ...shadow.raised,
  },
  scoreBadgeText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  showcaseText: { textAlign: 'center', color: '#fff', fontSize: 14.5, fontWeight: '600', marginTop: 16 },
  half: { flex: 1, padding: 16 },
  tile44: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  halfTitle: { fontSize: 15.5, fontWeight: '700', letterSpacing: -0.2, marginTop: 12, color: colors.ink },
  halfSub: { fontSize: 12, color: colors.muted, fontWeight: '500', marginTop: 1 },
});
