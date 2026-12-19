import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, ScrollView, Pressable,
  KeyboardAvoidingView, Platform, Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from '../theme';
import { Btn, ErrorNote } from '../components/ui';
import Icon from '../components/Icon';
import { useAuth, AUTH_STEP } from '../context/AuthContext';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function LoginScreen() {
  const { step, busy, error, setError, requestOtp, verifyOtp, resendOtp, resetFlow } = useAuth();
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState('');
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [otp, setOtp] = useState('');
  const [seconds, setSeconds] = useState(0);
  const otpRef = useRef(null);

  const otpSent = step === AUTH_STEP.OTP;
  const mobileOk = mobile.length === 10;
  const otpOk = otp.length === OTP_LENGTH;

  useEffect(() => {
    if (!otpSent) {
      setOtp('');
      return undefined;
    }
    setSeconds(RESEND_SECONDS);
    const id = setInterval(() => setSeconds((n) => (n > 0 ? n - 1 : 0)), 1000);
    const t = setTimeout(() => otpRef.current?.focus(), 350);
    return () => { clearInterval(id); clearTimeout(t); };
  }, [otpSent]);

  const onPrimary = async () => {
    Keyboard.dismiss();
    if (!otpSent) {
      if (!mobileOk) return;
      await requestOtp(mobile);
    } else {
      if (!otpOk) return;
      await verifyOtp(otp);
    }
  };

  const onResend = async () => {
    if (seconds > 0) return;
    const r = await resendOtp();
    if (r.ok) setSeconds(RESEND_SECONDS);
  };

  const onChangeNumber = () => {
    setOtp('');
    resetFlow();
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.white }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {/* hero */}
      <LinearGradient
        colors={['#FFE9D3', '#FFD9B8']}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={[s.hero, { height: 216 + insets.top, paddingTop: insets.top }]}
      >
        <View style={[s.blob, { bottom: -40, left: -30, width: 140, height: 140 }]} />
        <View style={[s.blob, { top: -30, right: -20, width: 110, height: 110 }]} />
        <View style={s.cards}>
          <View style={[s.miniCard, { width: 56, height: 78 }]}>
            <View style={[s.miniHead, { backgroundColor: '#FFE0C7' }]} />
            <View style={[s.miniBar, { backgroundColor: colors.accent, width: 30 }]} />
            <View style={[s.miniBar, { backgroundColor: '#EADFD4', width: 24, height: 5 }]} />
          </View>
          <View style={[s.miniCard, { width: 66, height: 94 }]}>
            <View style={[s.miniHead, { backgroundColor: '#FFD2AD', width: 30, height: 30 }]} />
            <View style={[s.miniBar, { backgroundColor: colors.blue, width: 38 }]} />
            <View style={[s.miniBar, { backgroundColor: '#EADFD4', width: 30, height: 6 }]} />
          </View>
          <View style={[s.miniCard, { width: 56, height: 78 }]}>
            <View style={[s.miniHead, { backgroundColor: '#FFE0C7' }]} />
            <View style={[s.miniBar, { backgroundColor: colors.green, width: 30 }]} />
            <View style={[s.miniBar, { backgroundColor: '#EADFD4', width: 24, height: 5 }]} />
          </View>
        </View>
      </LinearGradient>

      <ScrollView style={s.sheet} contentContainerStyle={{ padding: 24, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={s.h1}>Login or sign up</Text>
        <Text style={s.sub}>Sign in with your mobile number to continue</Text>

        <Text style={s.label}>Mobile number</Text>
        <View style={[s.phoneBox, { borderColor: (phoneFocused || mobileOk) ? colors.accent : colors.border }]}>
          <View style={s.cc}>
            <Text style={s.ccText}>+91</Text>
          </View>
          <TextInput
            value={mobile}
            onChangeText={(v) => { setMobile(v.replace(/[^0-9]/g, '').slice(-10)); setError(null); }}
            onFocus={() => setPhoneFocused(true)}
            onBlur={() => setPhoneFocused(false)}
            editable={!otpSent}
            keyboardType="number-pad"
            maxLength={10}
            returnKeyType="done"
            onSubmitEditing={onPrimary}
            placeholder="98765 43210"
            placeholderTextColor={colors.mutedLight}
            accessibilityLabel="Mobile number"
            style={s.phoneInput}
          />
          {otpSent ? (
            <Pressable onPress={onChangeNumber} hitSlop={10} accessibilityRole="button" accessibilityLabel="Change mobile number" style={s.change}>
              <Text style={s.changeText}>Change</Text>
            </Pressable>
          ) : null}
        </View>

        {otpSent ? (
          <View>
            <View style={s.otpHead}>
              <Text style={s.label}>Enter OTP</Text>
              <Pressable onPress={onResend} disabled={seconds > 0 || busy} hitSlop={10} accessibilityRole="button" style={{ paddingVertical: 4 }}>
                <Text style={[s.resend, seconds === 0 && { color: colors.accent, fontWeight: '700' }]}>
                  {seconds > 0 ? `Resend in ${mm}:${ss}` : 'Resend OTP'}
                </Text>
              </Pressable>
            </View>

            <Pressable style={s.otpRow} onPress={() => otpRef.current?.focus()}>
              {Array.from({ length: OTP_LENGTH }).map((_, i) => {
                const ch = otp[i];
                const active = i === otp.length;
                return (
                  <View
                    key={i}
                    style={[
                      s.otpBox,
                      (ch || active) && { borderColor: colors.accent, backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <Text style={s.otpChar}>{ch || ''}</Text>
                  </View>
                );
              })}
              <TextInput
                ref={otpRef}
                value={otp}
                onChangeText={(v) => { setOtp(v.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH)); setError(null); }}
                keyboardType="number-pad"
                maxLength={OTP_LENGTH}
                returnKeyType="done"
                onSubmitEditing={onPrimary}
                caretHidden
                accessibilityLabel="6-digit OTP code"
                textContentType="oneTimeCode"
                autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
                style={s.hiddenInput}
              />
            </Pressable>

            <View style={s.autoRead}>
              <Icon name="circleCheck" size={15} color={colors.green} strokeWidth={2.5} />
              <Text style={s.autoReadText}>OTP sent to +91 {mobile}</Text>
            </View>
          </View>
        ) : null}

        <ErrorNote message={error} />

        <Btn
          label={otpSent ? 'Verify & continue' : 'Get OTP'}
          onPress={onPrimary}
          loading={busy}
          disabled={otpSent ? !otpOk : !mobileOk}
          style={{ marginTop: 26 }}
        />

        <Text style={s.terms}>
          By continuing you agree to The Abhyas Terms of Use & Privacy Policy.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  hero: { height: 216, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(251,113,36,0.12)' },
  cards: { flexDirection: 'row', gap: 14, alignItems: 'flex-end' },
  miniCard: {
    borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 5,
    ...shadow.raised,
  },
  miniHead: { width: 26, height: 26, borderRadius: 13 },
  miniBar: { height: 8, borderRadius: 6 },
  sheet: { flex: 1, marginTop: -22, backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  h1: { fontSize: 26, fontWeight: '700', letterSpacing: -0.4, color: colors.ink },
  sub: { fontSize: 15, color: colors.grey, marginTop: 4 },
  label: { fontSize: 13, fontWeight: '600', color: colors.body, marginTop: 24, marginBottom: 8 },
  phoneBox: {
    flexDirection: 'row', height: 56, borderWidth: 2, borderRadius: 16, overflow: 'hidden', alignItems: 'center',
  },
  cc: {
    paddingHorizontal: 14, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 5,
    borderRightWidth: 1.5, borderRightColor: colors.borderSoft, backgroundColor: colors.surface,
  },
  ccText: { fontSize: 16, fontWeight: '500', color: colors.ink },
  phoneInput: { flex: 1, fontSize: 18, fontWeight: '500', paddingHorizontal: 14, letterSpacing: 1, color: colors.ink },
  change: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  changeText: { fontSize: 13, fontWeight: '700', color: colors.accent },
  otpHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  resend: { fontSize: 13, color: colors.mutedLight, fontWeight: '500', marginTop: 24 },
  otpRow: { flexDirection: 'row', gap: 8 },
  otpBox: {
    flex: 1, height: 52, borderRadius: 14, borderWidth: 2, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  otpChar: { fontSize: 24, fontWeight: '600', color: colors.ink },
  hiddenInput: { position: 'absolute', opacity: 0, height: 52, width: '100%' },
  autoRead: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  autoReadText: { fontSize: 13, color: colors.green, fontWeight: '500' },
  terms: { textAlign: 'center', fontSize: 12.5, color: colors.mutedLight, marginTop: 16, lineHeight: 19 },
  link: { color: colors.accent, fontWeight: '500' },
});
