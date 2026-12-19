import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme';
import { Card, SoftChip, CheckBox, ErrorNote, GateErrorBanner } from '../components/ui';
import Icon from '../components/Icon';
import Translate from '../components/Translate';
import { pickLocalized } from '../api/helpers';
import { useApp } from '../context/AppContext';
import { useSubjects } from '../hooks/useDashboard';
import { useActivePlanner, useCompleteScheduleItem, useGenerateAiPlan } from '../hooks/usePlanner';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const THIS_YEAR = new Date().getFullYear();

/** Static syllabus catalogs expected by backend `AiPlannerService`. */
const COURSE_PLANNER_SUBJECTS = {
  upsc: [
    { id: 55, label: 'General Studies I (GS1)', short: 'GS1' },
    { id: 56, label: 'General Studies II (GS2)', short: 'GS2' },
    { id: 57, label: 'General Studies III (GS3)', short: 'GS3' },
    { id: 58, label: 'General Studies IV (GS4)', short: 'GS4' },
  ],
  ras: [
    { id: 'ras-gs1', label: 'General Studies I (GS1)', short: 'GS1' },
    { id: 'ras-gs2', label: 'General Studies II (GS2)', short: 'GS2' },
    { id: 'ras-gs3', label: 'General Studies III (GS3)', short: 'GS3' },
    { id: 'ras-gs4', label: 'General Studies IV (GS4)', short: 'GS4' },
  ],
  'reet-l1': [
    { id: 'reet-l1-cdp', label: 'Child Development & Pedagogy', short: 'CDP' },
    { id: 'reet-l1-hindi', label: 'Language-I (Hindi)', short: 'Hindi' },
    { id: 'reet-l1-english', label: 'Language-II (English)', short: 'English' },
    { id: 'reet-l1-sanskrit', label: 'Language-II (Sanskrit)', short: 'Sanskrit' },
    { id: 'reet-l1-maths', label: 'Mathematics', short: 'Maths' },
    { id: 'reet-l1-evs', label: 'Environmental Studies (EVS)', short: 'EVS' },
  ],
  'reet-l2': [
    { id: 'reet-l2-cdp', label: 'Child Development & Pedagogy', short: 'CDP' },
    { id: 'reet-l2-hindi', label: 'Language (Hindi)', short: 'Hindi' },
    { id: 'reet-l2-english', label: 'Language (English)', short: 'English' },
    { id: 'reet-l2-sanskrit', label: 'Language (Sanskrit)', short: 'Sanskrit' },
    { id: 'reet-l2-maths', label: 'Mathematics', short: 'Maths' },
    { id: 'reet-l2-science', label: 'Science', short: 'Science' },
    { id: 'reet-l2-social', label: 'Social Studies', short: 'SST' },
  ],
};

const ASPIRANT_MAP = {
  full_time: 'full_time',
  'full-time aspirant': 'full_time',
  working_professional: 'working_professional',
  'working professional': 'working_professional',
};

const ATTEMPT_MAP = { first: 1, second: 2, third: 3 };
const FOCUS_MAP = { prelims: 'prelims', mains: 'mains', integrated: 'integrated' };
const MODE_MAP = {
  study: 'study',
  'first-time study': 'study',
  revision: 'revision',
};

const ACTIVITY_LABELS = {
  study: 'Study Session',
  revision: 'Revision Slot',
  pyq_prelims: 'Prelims PYQ',
  pyq_mains: 'Mains PYQ',
  practice_test: 'Practice Test',
};

const ACTIVITY_STYLE = {
  study: { icon: 'book', bg: '#FBEFE6', fg: colors.accentDark },
  revision: { icon: 'refresh', bg: '#EEEAFB', fg: colors.purple },
  pyq_prelims: { icon: 'bookOpen', bg: colors.accentTint, fg: colors.accent },
  pyq_mains: { icon: 'edit', bg: '#E6F1FB', fg: colors.blue },
  practice_test: { icon: 'target', bg: '#E6F3EC', fg: colors.green },
};

function resolveCourseKey(activeCourse, courseName) {
  const slug = String(activeCourse?.slug || '').trim().toLowerCase();
  const name = String(courseName || '').trim().toLowerCase();
  if (slug === 'ras' || name.includes('ras')) return 'ras';
  if (slug === 'reet-l-2' || slug === 'reet-l2' || (name.includes('reet') && name.includes('2'))) return 'reet-l2';
  if (slug.startsWith('reet') || name.includes('reet')) return 'reet-l1';
  if (!slug || slug === 'upsc' || slug === 'cse' || slug === 'gs' || name.includes('upsc')) return 'upsc';
  return 'other';
}

function getPlannerSubjectName(subject, fallback, language) {
  if (typeof subject === 'string' && subject.trim()) return subject;
  if (subject && typeof subject === 'object') {
    const localized = pickLocalized(subject.name_en || subject.name, subject.name_hi, language);
    if (localized) return localized;
  }
  return fallback || 'All';
}

function buildPlannerPayload(p, subjectOptions, courseKey) {
  const isReet = courseKey.startsWith('reet');
  const subs = Array.isArray(p.subjects) ? p.subjects : [];
  const matched = subjectOptions.filter((x) => subs.includes(x.label) || subs.includes(x.id) || subs.includes(x.short));
  const selectedIds = matched.length ? matched.map((x) => x.id) : (subjectOptions[0] ? [subjectOptions[0].id] : []);

  const rawType = String(p.type || '').trim().toLowerCase();
  const rawMode = String(p.mode || '').trim().toLowerCase();
  const rawFocus = String(p.focus || '').trim().toLowerCase();
  const rawAttempt = String(p.attempt || '').trim().toLowerCase();
  const numericAttempt = Number(p.attempt);

  const minDays = isReet ? 1 : 15;
  const rawDays = Number(p.days && p.days !== 'Custom' ? p.days : 30);
  const studyDays = Math.min(365, Math.max(minDays, Number.isFinite(rawDays) ? Math.round(rawDays) : 30));
  const rawHours = Number(p.hours || 6);
  const hoursPerDay = Math.min(12, Math.max(2, Number.isFinite(rawHours) ? rawHours : 6));
  const rawYear = Number(p.year || THIS_YEAR + 1);
  const attemptYear = Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2100 ? rawYear : THIS_YEAR + 1;

  return {
    ...(selectedIds.length
      ? { subject_id: isReet ? selectedIds : selectedIds[0] }
      : {}),
    topic_ids: [],
    aspirant_type: ASPIRANT_MAP[rawType] || 'full_time',
    attempt_year: attemptYear,
    attempt_number:
      Number.isInteger(numericAttempt) && numericAttempt >= 1 && numericAttempt <= 20
        ? numericAttempt
        : (ATTEMPT_MAP[rawAttempt] || 1),
    preparing_for: FOCUS_MAP[rawFocus] || 'integrated',
    mode: MODE_MAP[rawMode] || 'study',
    hours_per_day: hoursPerDay,
    study_days: studyDays,
  };
}

export default function PlannerScreen() {
  const { state, activeCourse, set, update, go } = useApp();
  const language = state.language || 'en';
  const [editing, setEditing] = useState(false);

  const courseKey = useMemo(() => resolveCourseKey(activeCourse, state.course), [activeCourse, state.course]);
  const isReet = courseKey.startsWith('reet');

  const activeQ = useActivePlanner();
  const subjectsQ = useSubjects(
    { type: 'pre', ...(state.courseId ? { courseId: state.courseId } : {}) },
    { enabled: courseKey === 'other' }
  );
  const genMut = useGenerateAiPlan();
  const completeMut = useCompleteScheduleItem();

  const subjectOptions = useMemo(() => {
    const staticList = COURSE_PLANNER_SUBJECTS[courseKey];
    if (staticList) return staticList;
    const raw = subjectsQ.data?.subjects || subjectsQ.data?.rows || subjectsQ.data;
    if (!Array.isArray(raw)) return [];
    return raw.map((sj) => ({
      id: sj.id,
      label: pickLocalized(sj.name_en || sj.name, sj.name_hi, language),
    }));
  }, [courseKey, subjectsQ.data, language]);

  const formFields = useMemo(() => [
    {
      key: 'type',
      label: 'Are you a…',
      options: [
        { value: 'full_time', label: 'Full-time aspirant' },
        { value: 'working_professional', label: 'Working professional' },
      ],
    },
    {
      key: 'year',
      label: 'Target attempt year',
      options: [THIS_YEAR, THIS_YEAR + 1, THIS_YEAR + 2].map((y) => ({ value: String(y), label: String(y) })),
    },
    {
      key: 'attempt',
      label: 'Which attempt is this?',
      options: [
        { value: 1, label: 'First' },
        { value: 2, label: 'Second' },
        { value: 3, label: 'Third' },
      ],
    },
    {
      key: 'focus',
      label: 'Primarily preparing for',
      options: [
        { value: 'prelims', label: 'Prelims' },
        { value: 'mains', label: 'Mains' },
        { value: 'integrated', label: 'Integrated' },
      ],
    },
    {
      key: 'mode',
      label: 'What mode are you in?',
      options: [
        { value: 'study', label: 'First-time study' },
        { value: 'revision', label: 'Revision' },
      ],
    },
    { key: 'subjects', label: isReet ? 'Select subjects (multi-select)' : 'Select subject', options: [], multi: isReet },
    {
      key: 'hours',
      label: 'Daily study hours',
      options: ['4', '6', '8', '10'].map((h) => ({ value: h, label: `${h} hrs` })),
    },
    {
      key: 'days',
      label: 'Days to complete',
      options: (isReet ? ['7', '15', '25', '30'] : ['15', '25', '30', '35']).map((d) => ({
        value: d,
        label: `${d} days`,
      })),
    },
  ], [isReet]);

  const activeData = activeQ.data || {};
  const hasActive = Boolean(activeData.hasPlanner && activeData.planner);
  const showScheduleView = !editing && (hasActive || state.planGenerated);

  const p = state.plannerForm || {};
  const subs = Array.isArray(p.subjects) ? p.subjects : [];

  const pick = (key, optionValue, multi) => {
    update((st) => {
      const cur = st.plannerForm || {};
      if (!multi) {
        if (key === 'subjects') return { plannerForm: { ...cur, subjects: [optionValue] } };
        return { plannerForm: { ...cur, [key]: optionValue } };
      }
      const list = Array.isArray(cur[key]) ? cur[key] : [];
      return {
        plannerForm: {
          ...cur,
          [key]: list.includes(optionValue) ? list.filter((x) => x !== optionValue) : [...list, optionValue],
        },
      };
    });
  };

  const onGenerate = async () => {
    const payload = buildPlannerPayload(p, subjectOptions, courseKey);

    if (!payload.subject_id && !subjectOptions.length) {
      return;
    }

    const res = await genMut.mutate(payload);
    if (!res.ok) return;
    setEditing(false);
    set({ planGenerated: true, planDay: 1 });
    await activeQ.refetch();
  };

  const planner = activeData.planner || {};
  const allSchedules = useMemo(
    () => (Array.isArray(activeData.schedules) ? activeData.schedules : []),
    [activeData.schedules]
  );

  const dayNumbers = useMemo(() => {
    if (!allSchedules.length) return [1, 2, 3, 4, 5, 6];
    const setNums = Array.from(new Set(allSchedules.map((sc) => Number(sc.day_number || 1)))).sort((a, b) => a - b);
    return setNums.length ? setNums : [1];
  }, [allSchedules]);

  const daySel = dayNumbers.includes(Number(state.planDay)) ? Number(state.planDay) : (dayNumbers[0] || 1);
  const dayItems = useMemo(
    () => allSchedules.filter((sc) => Number(sc.day_number || 1) === daySel),
    [allSchedules, daySel]
  );

  const onToggleComplete = async (item) => {
    if (!item || !item.id && item.id !== 0) return;
    if (item.is_completed || item.status === 'completed' || completeMut.loading) return;
    const res = await completeMut.mutate({ scheduleId: item.id, payload: {} });
    if (res.ok) await activeQ.refetch();
  };

  const openEditForm = () => {
    setEditing(true);
    set({ planGenerated: false });
  };

  const subjectDisplay = getPlannerSubjectName(
    planner.subject,
    subs.join(', ') || 'All',
    language
  );
  const planTitle =
    planner.title ||
    (hasActive && subjectDisplay !== 'All' ? subjectDisplay : null) ||
    `${p.focus || 'Integrated'} · ${p.year || THIS_YEAR + 1}`;
  const daysAllocated = planner.daysAllocated ?? planner.days_allocated ?? ((p.days && p.days !== 'Custom') ? p.days : '30');
  const hoursPerDay = planner.hoursPerDay ?? planner.hours_per_day ?? p.hours ?? '6';

  return (
    <View style={{ flex: 1 }}>
      <View style={s.topBar}>
        <Pressable
          onPress={() => {
            if (editing && hasActive) {
              setEditing(false);
              set({ planGenerated: true });
            } else {
              go.home();
            }
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={s.backBtn}
        >
          <Icon name="arrowLeft" size={20} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.title} numberOfLines={1}><Translate>Study Planner</Translate></Text>
          <Text style={s.subtitle} numberOfLines={1}>
            {showScheduleView ? 'Your personalised day-wise schedule' : `Answer a few questions for ${state.course || 'your course'}`}
          </Text>
        </View>
      </View>

      {activeQ.loading ? (
        <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 14 }} />
      ) : null}

      {!showScheduleView ? (
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
          {formFields.map((f) => {
            const opts = f.key === 'subjects'
              ? subjectOptions.map((x) => ({ value: x.label, label: x.label, id: x.id, short: x.short }))
              : f.options;
            if (f.key === 'subjects' && !opts.length) {
              return (
                <View key={f.key} style={{ marginBottom: 22 }}>
                  <Text style={s.fieldLabel}>{f.label}</Text>
                  {subjectsQ.error ? (
                    <View style={{ marginTop: 6 }}>
                      <ErrorNote message={subjectsQ.error} />
                      <Pressable onPress={subjectsQ.refetch} hitSlop={8} style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.accentDark }}>Retry</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Text style={s.blockSlot}>{subjectsQ.loading ? 'Loading subjects…' : `No subjects available for ${state.course || 'this course'}`}</Text>
                  )}
                </View>
              );
            }
            return (
              <View key={f.key} style={{ marginBottom: 22 }}>
                <Text style={s.fieldLabel}>{f.label}</Text>
                <View style={s.optionWrap}>
                  {opts.map((opt) => {
                    const sel = f.key === 'subjects'
                      ? (subs.includes(opt.value) || subs.includes(opt.id) || (opt.short && subs.includes(opt.short)))
                      : (p[f.key] === opt.value || String(p[f.key] ?? '').toLowerCase() === String(opt.label).toLowerCase());
                    return (
                      <SoftChip
                        key={String(opt.value)}
                        label={opt.label}
                        selected={sel}
                        onPress={() => pick(f.key, opt.value, f.multi)}
                        style={[{ paddingVertical: 10, paddingHorizontal: 16, borderRadius: 13, borderWidth: 1.5 }, !sel && { borderColor: colors.borderSoft }]}
                      />
                    );
                  })}
                </View>
              </View>
            );
          })}

          <GateErrorBanner
            error={activeQ.error || genMut.error}
            errorCode={genMut.errorCode || activeQ.errorCode}
            onUpgrade={go.openPro}
            style={{ marginBottom: 12 }}
          />

          <Pressable onPress={onGenerate} disabled={genMut.loading} accessibilityRole="button" style={[s.generate, genMut.loading && { opacity: 0.7 }]}>
            <Text style={s.generateText}>{genMut.loading ? 'Generating plan…' : 'Generate my plan'}</Text>
          </Pressable>
          {editing && hasActive ? (
            <Pressable
              onPress={() => { setEditing(false); set({ planGenerated: true }); }}
              accessibilityRole="button"
              style={[s.editBtn, { marginTop: 10 }]}
            >
              <Text style={s.editText}>Cancel</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
          <LinearGradient colors={[colors.ink, '#3A2E52']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.planKicker}>YOUR PLAN</Text>
                <Text style={s.planTitle} numberOfLines={1}>{planTitle}</Text>
              </View>
              <Pressable onPress={openEditForm} hitSlop={8} accessibilityRole="button" style={s.regen}>
                <Icon name="refresh" size={14} color="#fff" strokeWidth={2.2} />
                <Text style={s.regenText}>Regenerate</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 20, marginTop: 16 }}>
              {[
                [String(daysAllocated), 'Days'],
                [String(hoursPerDay), 'Hrs / day'],
                [subjectDisplay, 'Subject'],
              ].map(([v, l]) => (
                <View key={l} style={l === 'Subject' ? { flex: 1 } : null}>
                  <Text style={s.planStat} numberOfLines={1}>{v}</Text>
                  <Text style={s.planStatLabel}>{l}</Text>
                </View>
              ))}
            </View>
          </LinearGradient>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 6 }}>
            {dayNumbers.map((n) => {
              const active = n === daySel;
              return (
                <Pressable key={n} onPress={() => set({ planDay: n })}
                  style={[s.dayTab, active ? { backgroundColor: colors.accent } : { backgroundColor: colors.cream }]}>
                  <Text style={[s.dayDow, active && { color: '#fff' }]}>{DOW[(n - 1) % 7]}</Text>
                  <Text style={[s.dayNum, active && { color: '#fff' }]}>{n}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={{ paddingHorizontal: 18, paddingTop: 8 }}>
            <Text style={s.dayHead}>{`Day ${daySel} · ${hoursPerDay} hours planned`}</Text>
            {activeQ.error ? (
              <View style={{ marginBottom: 10 }}>
                <ErrorNote message={activeQ.error} />
                <Pressable onPress={activeQ.refetch} hitSlop={8} style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.accentDark }}>Retry</Text>
                </Pressable>
              </View>
            ) : null}
            <ErrorNote message={completeMut.error} />
            {dayItems.length ? dayItems.map((item, idx) => {
              const done = Boolean(item.is_completed || item.status === 'completed');
              const activityLabel = ACTIVITY_LABELS[item.activity_type] || item.activity_type || `Day ${daySel}`;
              const actTone = ACTIVITY_STYLE[item.activity_type] || { icon: 'bookOpen', bg: colors.accentTint, fg: colors.accentDark };
              const metaParts = [activityLabel, item.duration_hours ? `${item.duration_hours}h` : null, item.scheduled_date].filter(Boolean);
              return (
                <Card key={item.id ?? idx} style={{ padding: 16, marginBottom: 12 }}>
                  <Pressable onPress={() => onToggleComplete(item, idx)} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                    <View style={[s.actTile, { backgroundColor: actTone.bg }]}>
                      <Icon name={actTone.icon} size={19} color={actTone.fg} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.blockTitle, done && { textDecorationLine: 'line-through', opacity: 0.6 }]}>{item.title || 'Study Task'}</Text>
                      <Text style={s.blockSlot}>{metaParts.join(' · ')}</Text>
                      {item.description ? (
                        <Text style={s.blockDesc} numberOfLines={4}>{item.description}</Text>
                      ) : null}
                    </View>
                    <CheckBox
                      checked={done}
                      onPress={() => onToggleComplete(item, idx)}
                      style={done ? { backgroundColor: colors.green, marginTop: 2 } : { marginTop: 2 }}
                    />
                  </Pressable>
                </Card>
              );
            }) : (
              <Card style={{ padding: 16, marginBottom: 12 }}>
                <Text style={s.blockSlot}>No tasks scheduled for Day {daySel}.</Text>
              </Card>
            )}
            <Pressable onPress={openEditForm} style={s.editBtn}>
              <Text style={s.editText}>Edit plan inputs</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  topBar: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, borderWidth: 1.5, borderColor: colors.borderSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  subtitle: { fontSize: 12.5, color: colors.muted, fontWeight: '500' },
  fieldLabel: { fontSize: 14.5, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  optionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 11 },
  generate: {
    marginTop: 6, padding: 15, borderRadius: 16, backgroundColor: colors.accent, alignItems: 'center',
    shadowColor: colors.accent, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 6,
  },
  generateText: { color: '#fff', fontSize: 15.5, fontWeight: '700' },
  planKicker: { fontSize: 12, fontWeight: '600', color: '#FBB88A', letterSpacing: 0.3 },
  planTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3, marginTop: 3, color: '#fff' },
  regen: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 13,
    borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)',
  },
  regenText: { color: '#fff', fontSize: 12.5, fontWeight: '600' },
  planStat: { fontSize: 19, fontWeight: '700', color: '#fff' },
  planStatLabel: { fontSize: 11, color: 'rgba(255,255,255,0.6)', fontWeight: '500' },
  dayTab: { width: 52, paddingVertical: 11, borderRadius: 15, alignItems: 'center' },
  dayDow: { fontSize: 10, fontWeight: '600', color: colors.muted, opacity: 0.8 },
  dayNum: { fontSize: 16, fontWeight: '700', marginTop: 2, color: colors.muted },
  dayHead: { fontSize: 13, color: colors.muted, fontWeight: '600', marginBottom: 12 },
  actTile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  blockTitle: { fontSize: 15.5, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  blockSlot: { fontSize: 11.5, color: colors.muted, fontWeight: '600', marginTop: 2 },
  blockDesc: { fontSize: 12.5, color: colors.ink, opacity: 0.78, lineHeight: 18, marginTop: 6 },
  editBtn: {
    marginTop: 6, padding: 13, borderRadius: 15, borderWidth: 1.5, borderColor: colors.borderSoft,
    backgroundColor: colors.white, alignItems: 'center',
  },
  editText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
});
