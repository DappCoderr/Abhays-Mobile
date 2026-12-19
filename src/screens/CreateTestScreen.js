import React, { useEffect, useMemo } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { colors } from '../theme';
import { SoftChip, Sheet, CheckBox, ErrorNote, GateErrorBanner } from '../components/ui';
import Icon from '../components/Icon';
import Translate from '../components/Translate';
import { useApp } from '../context/AppContext';
import { useSubjects } from '../hooks/useDashboard';
import { usePyqTopics } from '../hooks/usePyq';
import { useCreateCustomTest } from '../hooks/useTests';

const DIFFICULTIES = ['easy', 'medium', 'hard'];
const QUESTION_TYPES = ['PYQ', 'MOCK', 'PYQ & MOCK', 'Language'];

export default function CreateTestScreen() {
  const { state, activeCourse, set, go } = useApp();
  const language = state.language || 'en';

  const subjectsQ = useSubjects({ type: 'pre', ...(state.courseId ? { courseId: state.courseId } : {}) });
  const createMut = useCreateCustomTest();

  const isReet = useMemo(() => {
    const slug = String(activeCourse?.slug || '').toLowerCase();
    const name = String(state.course || '').toLowerCase();
    return slug.startsWith('reet') || name.includes('reet');
  }, [activeCourse?.slug, state.course]);

  const questionCounts = useMemo(() => (isReet ? [5, 10, 15] : [3, 4, 5]), [isReet]);

  useEffect(() => {
    if (!questionCounts.includes(state.ctCount)) {
      set({ ctCount: questionCounts[0] });
    }
  }, [questionCounts, state.ctCount, set]);

  const subjects = useMemo(() => {
    const raw = subjectsQ.data?.subjects || subjectsQ.data?.rows || subjectsQ.data;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((sj) => !state.courseId || !sj.course_id || Number(sj.course_id) === Number(state.courseId))
      .map((sj) => ({
        id: sj.id,
        name: language === 'hi' ? (sj.name_hi || sj.name_en || sj.name) : (sj.name_en || sj.name),
        nameEn: sj.name_en || sj.name || '',
        nameHi: sj.name_hi || '',
      }));
  }, [subjectsQ.data, state.courseId, language]);

  const selectedSubject = useMemo(() => {
    if (state.ctSubjectId) {
      const byId = subjects.find((x) => Number(x.id) === Number(state.ctSubjectId));
      if (byId) return byId;
    }
    const first = (state.ctSubjects || [])[0];
    if (first) {
      const norm = String(first).trim().toLowerCase();
      const byName = subjects.find((x) =>
        [x.name, x.nameEn, x.nameHi].some((cand) => cand && String(cand).trim().toLowerCase() === norm)
      );
      if (byName) return byName;
    }
    if (state.ctSubjectId || first) {
      return { id: state.ctSubjectId ?? null, name: first || `Subject ${state.ctSubjectId}` };
    }
    return null;
  }, [subjects, state.ctSubjectId, state.ctSubjects]);

  const topicsQ = usePyqTopics(
    { qtype: 'pre', ...(selectedSubject?.id ? { subjectIds: String(selectedSubject.id) } : {}) },
    { enabled: Boolean(selectedSubject?.id) }
  );

  const topics = useMemo(() => {
    const raw = topicsQ.data?.topics || topicsQ.data?.rows || topicsQ.data;
    if (!Array.isArray(raw)) return [];
    return raw.map((tp) => ({
      id: tp.id,
      name: language === 'hi' ? (tp.name_hi || tp.name_en || tp.name) : (tp.name_en || tp.name),
    }));
  }, [topicsQ.data, language]);

  const difficulty = (state.ctDiff || [])[0]?.toLowerCase?.() || 'medium';
  const hasSubject = Boolean(selectedSubject) || (state.ctSubjects || []).length > 0;
  const hasTopics = (state.ctTopics || []).length > 0;
  const hasKeyword = (state.ctKeyword || '').trim().length > 0;
  const canGen = hasSubject && (state.ctMode === 'keyword' ? hasKeyword : true) && (state.ctDiff || []).length > 0;

  const generate = async () => {
    if (!canGen || createMut.loading) return;
    const subjName = selectedSubject?.name || (state.ctSubjects || [])[0] || state.course;
    const topicLabel = (state.ctTopics || []).join(', ');
    const focusText = state.ctMode === 'keyword' ? (state.ctKeyword || '').trim() : topicLabel;
    const kw = focusText || (state.ctKeyword || '').trim() || subjName;
    const testName = `${subjName}${focusText ? ` · ${focusText}` : ''} — Custom ${state.ctCount}Q`;

    // If running without a numeric subjectId (e.g. offline test fixture), keep local fallback
    if (!selectedSubject?.id || !state.courseId) {
      const localTest = {
        id: `self${Date.now()}`,
        name: testName,
        cat: 'self',
        qs: state.ctCount,
        time: `${Math.round(state.ctCount * 1.2)} min`,
        done: false,
        isCustom: true,
      };
      set({
        selfTests: [localTest, ...(state.selfTests || [])],
        screen: 'tests',
        tab: 'prelims',
        testFilter: 'Self Generated',
        ctSheet: null,
        testOpen: true,
        testStage: 'guide',
        curTestId: localTest.id,
        curTestType: 'custom',
        curTestItem: localTest,
        curTestQuestions: null,
        curAttemptId: null,
        curSubmitResults: null,
        testStartedAt: null,
        testDurationSecs: null,
        tIdx: 0,
        tAns: {},
        tMark: {},
        tTranslated: false,
      });
      return;
    }

    const res = await createMut.mutate({
      testName,
      courseId: state.courseId,
      subjectId: selectedSubject.id,
      topicId: Number(state.ctTopicId || 0),
      numberOfQuestions: state.ctCount,
      keyword: kw,
      difficulty,
      ...(state.ctType ? { questionType: state.ctType } : {}),
    });

    if (!res.ok) return;
    const created = res.data?.test || res.data?.customTest || res.data || {};
    const testId = created.id ?? created.testId;
    if (!testId) return;
    const newItem = {
      id: testId,
      name: created.test_name || testName,
      cat: 'self',
      qs: Number(created.total_questions ?? created.questionsCount ?? state.ctCount),
      time: `${Math.max(5, Math.round(state.ctCount * 1.5))} min`,
      done: false,
      isCustom: true,
    };

    set({
      selfTests: [newItem, ...(state.selfTests || [])],
      screen: 'tests',
      tab: 'prelims',
      testFilter: 'Self Generated',
      ctSheet: null,
      testOpen: true,
      testStage: 'guide',
      curTestId: testId,
      curTestType: 'custom',
      curTestItem: newItem,
      curTestQuestions: null,
      curAttemptId: null,
      curSubmitResults: null,
      testStartedAt: null,
      testDurationSecs: null,
      tIdx: 0,
      tAns: {},
      tMark: {},
      tTranslated: false,
    });
  };

  const subjLabel = selectedSubject?.name || ((state.ctSubjects || []).length ? state.ctSubjects.join(', ') : 'Select subjects');
  const topicLabel = (state.ctTopics || []).length ? state.ctTopics.join(', ') : 'Select topics';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={s.head}>
        <Pressable onPress={go.prelims} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back" style={s.backBtn}>
          <Icon name="arrowLeft" size={20} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.title} numberOfLines={1}><Translate>Create Your Own Test</Translate></Text>
          <Text style={s.subtitle} numberOfLines={1}>
            {state.course ? `${state.course} · Build a set tuned to your prep` : 'Build a set tuned to your prep'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 110 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={s.label}><Translate>Subjects</Translate></Text>
        <Text style={s.hint}>Pick a subject from {state.course || 'your course'}</Text>
        <Pressable onPress={() => set({ ctSheet: 'subject' })} accessibilityRole="button" style={s.picker}>
          <Text style={[s.pickerText, { color: hasSubject ? colors.ink : colors.mutedLight }]} numberOfLines={2}>
            {subjLabel}
          </Text>
          {subjectsQ.loading ? <ActivityIndicator size="small" color={colors.accent} /> : <Icon name="chevronDown" size={20} color="#C9C1B6" strokeWidth={2.4} />}
        </Pressable>

        <Text style={[s.label, { marginTop: 24 }]}><Translate>Topic or keyword</Translate></Text>
        <View style={s.modeRow}>
          {[
            ['topic', 'Pick topics'],
            ['keyword', 'Type a keyword'],
          ].map(([key, label]) => {
            const on = state.ctMode === key;
            return (
              <Pressable key={key} onPress={() => set({ ctMode: key })} style={[s.modeTab, on && s.modeTabOn]}>
                <Text style={[s.modeTabText, { color: on ? colors.ink : colors.muted }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {state.ctMode === 'topic' ? (
          <Pressable onPress={() => set({ ctSheet: 'topic' })} style={s.picker}>
            <Text style={[s.pickerText, { color: hasTopics ? colors.ink : colors.mutedLight }]} numberOfLines={2}>
              {topicLabel}
            </Text>
            {topicsQ.loading ? <ActivityIndicator size="small" color={colors.accent} /> : <Icon name="chevronDown" size={20} color="#C9C1B6" strokeWidth={2.4} />}
          </Pressable>
        ) : (
          <TextInput
            value={state.ctKeyword}
            onChangeText={(v) => set({ ctKeyword: v })}
            placeholder="e.g. Fundamental Rights, Monsoon…"
            placeholderTextColor={colors.mutedLight}
            style={s.input}
          />
        )}

        <Text style={[s.label, { marginTop: 24 }]}><Translate>Number of questions</Translate></Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 11 }}>
          {questionCounts.map((n) => (
            <SoftChip
              key={n}
              label={`${n} questions`}
              selected={state.ctCount === n}
              onPress={() => set({ ctCount: n })}
              style={{ flex: 1, paddingHorizontal: 8, alignItems: 'center' }}
              textStyle={{ fontSize: 12.5, textAlign: 'center' }}
            />
          ))}
        </View>

        <Text style={[s.label, { marginTop: 24 }]}><Translate>Difficulty</Translate></Text>
        <Text style={s.hint}>Choose your target difficulty</Text>
        <View style={s.wrap}>
          {DIFFICULTIES.map((d) => {
            const label = d[0].toUpperCase() + d.slice(1);
            const selected = (state.ctDiff || []).some((x) => String(x).toLowerCase() === d);
            return (
              <SoftChip
                key={d}
                label={label}
                selected={selected}
                onPress={() => set({ ctDiff: [label] })}
              />
            );
          })}
        </View>

        <Text style={[s.label, { marginTop: 24 }]}><Translate>Question type</Translate></Text>
        <View style={s.wrap}>
          {QUESTION_TYPES.map((t) => (
            <SoftChip
              key={t}
              label={t}
              selected={state.ctType === t}
              onPress={() => set({ ctType: t })}
            />
          ))}
        </View>

        <GateErrorBanner
          error={subjectsQ.error || createMut.error}
          errorCode={createMut.errorCode || subjectsQ.errorCode}
          onUpgrade={go.openPro}
        />

        <Pressable onPress={generate} disabled={!canGen || createMut.loading}
          style={[s.generate, (!canGen || createMut.loading) && { backgroundColor: colors.border, shadowOpacity: 0, elevation: 0 }]}>
          <Text style={[s.generateText, (!canGen || createMut.loading) && { color: colors.faint }]}>
            {createMut.loading ? 'Generating test…' : 'Generate test'}
          </Text>
        </Pressable>
      </ScrollView>

      <Sheet visible={state.ctSheet === 'subject'} onClose={() => set({ ctSheet: null })}>
        <View style={{ paddingHorizontal: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={s.sheetTitle}><Translate>Select subjects</Translate></Text>
            <Pressable onPress={() => set({ ctSheet: null })} hitSlop={10} accessibilityRole="button" style={{ paddingVertical: 6, paddingHorizontal: 4 }}>
              <Text style={s.done}><Translate>Done</Translate></Text>
            </Pressable>
          </View>
          <ScrollView style={{ maxHeight: 360, marginTop: 8 }}>
            {subjects.length ? subjects.map((sj) => {
              const sel = Number(state.ctSubjectId) === Number(sj.id);
              const pickSubj = () => set({ ctSubjectId: sj.id, ctSubjects: [sj.name], ctTopics: [], ctTopicId: null });
              return (
                <Pressable key={sj.id} onPress={pickSubj} style={s.sheetRow}>
                  <CheckBox checked={sel} onPress={pickSubj} />
                  <Text style={s.sheetLabel}>{sj.name}</Text>
                </Pressable>
              );
            }) : (
              <Text style={[s.hint, { paddingVertical: 14 }]}>No subjects loaded for {state.course}.</Text>
            )}
          </ScrollView>
        </View>
      </Sheet>

      <Sheet visible={state.ctSheet === 'topic'} onClose={() => set({ ctSheet: null })}>
        <View style={{ paddingHorizontal: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={s.sheetTitle}><Translate>Select topics</Translate></Text>
            <Pressable onPress={() => set({ ctSheet: null })} hitSlop={10} accessibilityRole="button" style={{ paddingVertical: 6, paddingHorizontal: 4 }}>
              <Text style={s.done}><Translate>Done</Translate></Text>
            </Pressable>
          </View>
          <ScrollView style={{ maxHeight: 360, marginTop: 8 }}>
            {!selectedSubject?.id ? (
              <Text style={[s.hint, { paddingVertical: 14 }]}>Pick a subject first to load topics.</Text>
            ) : topicsQ.loading ? (
              <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 18 }} />
            ) : topicsQ.error && !topics.length ? (
              <View style={{ paddingVertical: 10 }}>
                <ErrorNote message={topicsQ.error} />
                <Pressable onPress={topicsQ.refetch} hitSlop={8} style={{ alignSelf: 'flex-start', paddingVertical: 8 }}>
                  <Text style={s.done}>Retry</Text>
                </Pressable>
              </View>
            ) : topics.length ? topics.map((tp) => {
              const sel = (state.ctTopics || []).includes(tp.name);
              const toggleTopic = () => {
                const cur = state.ctTopics || [];
                const next = sel ? cur.filter((x) => x !== tp.name) : [...cur, tp.name];
                const firstMatch = topics.find((item) => next.includes(item.name));
                set({ ctTopics: next, ctTopicId: firstMatch ? firstMatch.id : null });
              };
              return (
                <Pressable key={tp.id} onPress={toggleTopic} style={s.sheetRow}>
                  <CheckBox checked={sel} onPress={toggleTopic} />
                  <Text style={s.sheetLabel}>{tp.name}</Text>
                </Pressable>
              );
            }) : (
              <Text style={[s.hint, { paddingVertical: 14 }]}>No topics found for {subjLabel}. Switch to "Type a keyword" above.</Text>
            )}
          </ScrollView>
        </View>
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  head: {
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
  label: { fontSize: 14.5, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  hint: { fontSize: 12, color: colors.mutedLight, fontWeight: '500', marginTop: 2 },
  picker: {
    marginTop: 11, flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 15, paddingHorizontal: 16, borderRadius: 16,
    borderWidth: 1.6, borderColor: colors.border, backgroundColor: colors.white,
  },
  pickerText: { flex: 1, fontSize: 14.5, fontWeight: '600', lineHeight: 20 },
  modeRow: { flexDirection: 'row', gap: 5, backgroundColor: colors.cream, borderRadius: 14, padding: 5, marginTop: 11 },
  modeTab: { flex: 1, paddingVertical: 11, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  modeTabOn: {
    backgroundColor: colors.white,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  modeTabText: { fontSize: 13.5, fontWeight: '700' },
  input: {
    marginTop: 11, paddingVertical: 15, paddingHorizontal: 16, borderRadius: 16,
    borderWidth: 1.6, borderColor: colors.border, backgroundColor: colors.white,
    fontSize: 14.5, fontWeight: '600', color: colors.ink,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 11 },
  generate: {
    marginTop: 30, padding: 16, borderRadius: 16, backgroundColor: colors.accent, alignItems: 'center',
    shadowColor: colors.accent, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 6,
  },
  generateText: { color: '#fff', fontSize: 15.5, fontWeight: '700' },
  sheetTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  done: { fontSize: 14, fontWeight: '700', color: colors.accentDark },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  sheetLabel: { flex: 1, fontSize: 15, fontWeight: '500', color: colors.ink },
});
