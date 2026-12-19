import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, ScrollView, Pressable,
  KeyboardAvoidingView, Platform, Keyboard, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadow } from '../theme';
import { Btn, Chip, ErrorNote } from '../components/ui';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { dashboardApi } from '../api/services/dashboard';

/**
 * Profile setup — the final leg of registration.
 * Fetches courses from GET /api/v1/courses and submits POST /student/auth/register/verify-otp.
 */
export default function SetupScreen() {
  const insets = useSafeAreaInsets();
  const { busy, error, completeRegistration, resetFlow } = useAuth();
  const { setCourse, setLanguage } = useApp();
  const [name, setName] = useState('');
  const [nameFocused, setNameFocused] = useState(false);
  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [courseId, setCourseId] = useState(null);
  const [medium, setMedium] = useState('hi');
  const [courseError, setCourseError] = useState(null);

  const loadCourses = async () => {
    setLoadingCourses(true);
    setCourseError(null);
    try {
      const res = await dashboardApi.getPublicCourses({ limit: 100 });
      const raw = res?.data?.courses || res?.data?.rows || res?.data || [];
      if (Array.isArray(raw)) {
        setCourses(raw);
        if (raw[0]?.id) setCourseId(raw[0].id);
      }
    } catch (e) {
      setCourseError(e?.message || 'Failed to load courses.');
    } finally {
      setLoadingCourses(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, []);

  const selectedCourse = useMemo(
    () => courses.find((c) => Number(c.id) === Number(courseId)) || courses[0] || null,
    [courses, courseId]
  );

  const canSubmit = name.trim().length > 1;

  const onFinish = async () => {
    Keyboard.dismiss();
    if (!canSubmit) return;
    const targetId = selectedCourse?.id ?? courseId;
    await setLanguage(medium);
    if (selectedCourse) {
      await setCourse(selectedCourse);
    }
    await completeRegistration({
      name: name.trim(),
      language: medium,
      ...(targetId ? { courseId: targetId } : {}),
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.white }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[s.topBar, { paddingTop: Math.max(insets.top + 8, 22) }]}>
        <Pressable onPress={resetFlow} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back" style={s.backBtn}>
          <Icon name="arrowLeft" size={20} color={colors.ink} />
        </Pressable>
        <View style={s.progressTrack}><View style={s.progressFill} /></View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 14, paddingBottom: Math.max(insets.bottom + 24, 40) }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.h1}>Set up your prep</Text>
        <Text style={s.sub}>Takes about 20 seconds. You can change all of this later.</Text>

        <Text style={s.label}>Your name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          onFocus={() => setNameFocused(true)}
          onBlur={() => setNameFocused(false)}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={onFinish}
          accessibilityLabel="Your name"
          placeholder="e.g. Rahul Sharma"
          placeholderTextColor={colors.mutedLight}
          style={[s.input, { borderColor: (nameFocused || name.trim()) ? colors.accent : colors.border }]}
        />
        <Text style={s.helper}>Shown on the leaderboard & your certificates</Text>

        <Text style={s.label}>Preparing for</Text>
        {loadingCourses ? (
          <ActivityIndicator size="small" color={colors.accent} style={{ alignSelf: 'flex-start', marginVertical: 10 }} />
        ) : courses.length ? (
          <View style={s.chipWrap}>
            {courses.map((c) => {
              const label = medium === 'hi' ? (c.name_hi || c.name_en || c.name) : (c.name_en || c.name);
              const selected = Number(selectedCourse?.id) === Number(c.id);
              return (
                <Chip
                  key={c.id}
                  label={label}
                  selected={selected}
                  onPress={() => setCourseId(c.id)}
                  style={[{ borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16 }, !selected && { borderColor: colors.borderSoft }]}
                />
              );
            })}
          </View>
        ) : courseError ? (
          <View style={{ marginTop: 6 }}>
            <ErrorNote message={courseError} />
            <Pressable onPress={loadCourses} hitSlop={8} style={{ alignSelf: 'flex-start', marginTop: 6, paddingVertical: 6 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.accentDark }}>Retry loading courses</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={s.helper}>Course can be selected after sign-in.</Text>
        )}

        <Text style={s.label}>Medium</Text>
        <View style={s.segment} accessibilityRole="tablist">
          {[['hi', 'हिंदी'], ['en', 'English']].map(([k, lbl]) => {
            const on = medium === k;
            return (
              <Pressable
                key={k}
                onPress={() => setMedium(k)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[s.segItem, on && s.segItemOn]}
              >
                <Text style={[s.segText, on && s.segTextOn]}>{lbl}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={s.helper}>Questions, notes & current affairs will appear in this language.</Text>

        <ErrorNote message={error} />

        <Btn
          label="Let's begin"
          iconRight="arrowRight"
          onPress={onFinish}
          loading={busy}
          disabled={!canSubmit}
          style={{ marginTop: 30 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 24, paddingTop: 22, paddingBottom: 6 },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, borderWidth: 1.5, borderColor: colors.borderSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  progressTrack: { flex: 1, height: 6, borderRadius: 6, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { width: '100%', height: '100%', borderRadius: 6, backgroundColor: colors.accent },
  h1: { fontSize: 26, fontWeight: '700', letterSpacing: -0.4, color: colors.ink },
  sub: { fontSize: 15, color: colors.grey, marginTop: 4 },
  label: { fontSize: 13, fontWeight: '600', color: colors.body, marginTop: 26, marginBottom: 8 },
  input: {
    width: '100%', height: 56, borderWidth: 2, borderRadius: 16,
    fontSize: 17, fontWeight: '500', paddingHorizontal: 16, color: colors.ink,
  },
  helper: { fontSize: 12.5, color: colors.mutedLight, marginTop: 7 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  segment: { flexDirection: 'row', backgroundColor: colors.cream, borderRadius: 16, padding: 5, gap: 5 },
  segItem: { flex: 1, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  segItemOn: { backgroundColor: colors.white, ...shadow.raised },
  segText: { fontSize: 17, fontWeight: '500', color: colors.muted },
  segTextOn: { color: colors.ink, fontWeight: '600' },
});
