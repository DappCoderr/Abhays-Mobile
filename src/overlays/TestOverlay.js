import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../theme';
import { Card, Btn, Tag, Bar, Ring, Sheet, Overlay, ErrorNote, GateErrorBanner } from '../components/ui';
import Icon from '../components/Icon';
import { useApp } from '../context/AppContext';
import { pickLocalized } from '../api/helpers';
import {
  useStartTest,
  useSubmitTest,
  useTestAnswers,
  useTestInstructions,
  useTestLeaderboard,
  useTestQuestions,
  useTestResults,
} from '../hooks/useTests';

const LETTERS = ['A', 'B', 'C', 'D'];
const TEST_TYPE = {
  sectional: 'Sectional',
  full: 'Full Length',
  ca: 'Current Affairs',
  pyq: 'PYQ',
  self: 'Self Generated',
};

function normalizeTestQuestion(raw, language = 'en') {
  if (!raw) return null;
  if (Array.isArray(raw.opts) && typeof raw.q === 'string') {
    return { ...raw, id: raw.id ?? null, answerIds: raw.answerIds || [] };
  }
  const answers = Array.isArray(raw.answers) ? raw.answers : [];
  const opts = answers.map((a) => pickLocalized(a.answer_en || a.text, a.answer_hi || a.text, language));
  const answerIds = answers.map((a) => a.id);
  const correctIdx = answers.findIndex((a) => a.is_correct === 1 || a.is_correct === true || a.is_correct === '1');
  const qEn = raw.question_en || raw.questionEn || raw.question || raw.question_text || '';
  const qHi = raw.question_hi || raw.questionHi || '';
  return {
    id: raw.id ?? raw.question_id,
    q: pickLocalized(qEn, qHi, language),
    qHi,
    opts,
    answerIds,
    correct: correctIdx >= 0 ? correctIdx : 0,
    subject:
      pickLocalized(raw.subject?.name_en, raw.subject?.name_hi, language) ||
      raw.subject_name ||
      raw.category ||
      'General',
    explain:
      language === 'hi'
        ? (raw.solution_hindi || raw.explanation || raw.question_detail_solution || raw.solution_en || '')
        : (raw.question_detail_solution || raw.solution_en || raw.explanation || raw.solution_hindi || ''),
  };
}

export default function TestOverlay() {
  const { state, set } = useApp();
  const cur = useCurrentTest();
  const initialSecs = state.testDurationSecs || (cur.durationMins || 20) * 60;
  const [secsLeft, setSecsLeft] = useState(initialSecs);

  useEffect(() => {
    const dur = state.testDurationSecs || (cur.durationMins || 20) * 60;
    if (state.testStartedAt) {
      const elapsed = Math.floor((Date.now() - state.testStartedAt) / 1000);
      setSecsLeft(Math.max(0, dur - elapsed));
    } else {
      setSecsLeft(dur);
    }
  }, [state.testStartedAt, state.testDurationSecs, cur.durationMins]);

  useEffect(() => {
    if (!state.testOpen || (state.testStage !== 'running' && state.testStage !== 'summary')) return undefined;
    const dur = state.testDurationSecs || (cur.durationMins || 20) * 60;
    const startedAt = state.testStartedAt || Date.now();
    const id = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      const next = Math.max(0, dur - elapsed);
      setSecsLeft(next);
      if (next <= 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [state.testOpen, state.testStage, state.testStartedAt, state.testDurationSecs, cur.durationMins]);

  useEffect(() => {
    if (state.testOpen && state.testStage === 'running' && secsLeft <= 0) {
      set({ testStage: 'summary' });
    }
  }, [state.testOpen, state.testStage, secsLeft, set]);

  if (!state.testOpen) return null;
  const stage = state.testStage;

  const closeTest = () => set({
    testOpen: false,
    testStage: 'guide',
    curSubmitResults: null,
    curAttemptId: null,
    curTestQuestions: null,
    testDurationSecs: null,
    testStartedAt: null,
    tIdx: 0,
    tAns: {},
    tMark: {},
    tTranslated: false,
  });

  const handleOverlayBack = () => {
    if (stage === 'running') set({ testStage: 'summary' });
    else if (stage === 'summary') {
      if (secsLeft > 0) set({ testStage: 'running' });
      else closeTest();
    } else if (stage === 'leaderboard') set({ testStage: 'report' });
    else closeTest();
  };

  return (
    <>
      <GuideSheet visible={stage === 'guide'} onClose={closeTest} />
      <Overlay
        visible={stage !== 'guide'}
        onRequestClose={handleOverlayBack}
        backgroundColor={stage === 'running' ? colors.white : colors.canvas}
      >
        {stage === 'running' ? <Running secsLeft={secsLeft} /> : null}
        {stage === 'summary' ? <Summary secsLeft={secsLeft} /> : null}
        {stage === 'report' ? <Report onClose={closeTest} /> : null}
        {stage === 'leaderboard' ? <Leaderboard /> : null}
      </Overlay>
    </>
  );
}

function useCurrentTest() {
  const { state } = useApp();
  return (
    state.curTestItem ||
    (state.selfTests || []).find((t) => t.id === state.curTestId) ||
    { id: state.curTestId, name: 'Practice Test', cat: 'sectional', qs: 0, time: '—' }
  );
}

function isLiveNumericTest(cur) {
  const num = Number(cur?.id);
  return Number.isInteger(num) && num > 0;
}

/* ------------------------------ guide ------------------------------ */
function GuideSheet({ visible, onClose }) {
  const { state, set, go } = useApp();
  const cur = useCurrentTest();
  const live = isLiveNumericTest(cur) && !state.curTestQuestions;
  const testType = state.curTestType || (cur.isCustom ? 'custom' : 'admin');

  const instrQ = useTestInstructions(cur.id, { testType }, { enabled: visible && live });
  const startMut = useStartTest();
  const instr = instrQ.data || {};

  const totalQs = instr.totalQuestions ?? cur.qs ?? 0;
  const durationLabel = Number(instr.duration) > 0 ? `${instr.duration} min` : (cur.time || '—');
  const hasMarking = instr.correctMarks !== undefined && instr.correctMarks !== null && instr.correctMarks !== '';
  const marking = hasMarking
    ? `+${Number(instr.correctMarks)} / -${Number(instr.negativeMarks ?? 0)}`
    : '+2 / -0.66';

  const close = () => {
    startMut.reset();
    if (onClose) onClose();
    else set({ testOpen: false });
  };

  const onStart = async () => {
    if (!live) {
      set({ testStage: 'running', testStartedAt: Date.now(), testDurationSecs: (cur.durationMins || 20) * 60 });
      return;
    }
    const res = await startMut.mutate({ testId: cur.id, payload: { testType } });
    if (!res.ok) return;
    const d = res.data || {};
    const mins = Number(d.testDetails?.duration ?? instr.duration ?? cur.durationMins ?? 20);
    set({
      testStage: 'running',
      curAttemptId: d.testLogId || null,
      testDurationSecs: mins * 60,
      testStartedAt: Date.now(),
    });
  };

  return (
    <Sheet visible={visible} onClose={close}>
      <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
        <Text style={s.guideType}>{TEST_TYPE[cur.cat] || (testType === 'custom' ? 'Self Generated' : 'Practice Test')}</Text>
        <Text style={s.guideName}>{instr.title || cur.name}</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          {[[totalQs, 'Questions'], [durationLabel, 'Duration'], [marking, 'Marking']].map(([v, l]) => (
            <View key={l} style={s.guideStat}>
              <Text style={s.guideStatVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>{v}</Text>
              <Text style={s.guideStatLabel}>{l}</Text>
            </View>
          ))}
        </View>
        <Text style={s.guideKicker}>GUIDELINES</Text>
        <View style={{ gap: 9, marginTop: 10 }}>
          {[
            "The timer starts as soon as you tap Start. It won't pause.",
            'Use Mark for review to flag questions and revisit them.',
            'Tap the translate icon to switch a question to Hindi.',
          ].map((g) => (
            <View key={g} style={{ flexDirection: 'row', gap: 9 }}>
              <Text style={s.bullet}>•</Text>
              <Text style={s.guideText}>{g}</Text>
            </View>
          ))}
        </View>

        <GateErrorBanner
          error={instrQ.error || startMut.error}
          errorCode={startMut.errorCode || instrQ.errorCode}
          onUpgrade={() => { set({ testOpen: false }); go.openPro(); }}
        />

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }}>
          <Pressable onPress={close} style={s.cancelBtn}>
            <Text style={s.cancelText}>Cancel</Text>
          </Pressable>
          <Btn
            label={startMut.loading ? 'Starting…' : 'Start now'}
            loading={startMut.loading}
            height={52}
            style={{ flex: 1 }}
            textStyle={{ fontSize: 16 }}
            onPress={onStart}
          />
        </View>
      </ScrollView>
    </Sheet>
  );
}

/* ------------------------------ running ------------------------------ */
function useActiveQuestions() {
  const { state } = useApp();
  const cur = useCurrentTest();
  const live = isLiveNumericTest(cur) && !state.curTestQuestions;
  const testType = state.curTestType || (cur.isCustom ? 'custom' : 'admin');
  const qRes = useTestQuestions(cur.id, { testType }, { enabled: state.testOpen && live && (state.testStage === 'running' || state.testStage === 'summary') });

  const questions = useMemo(() => {
    if (Array.isArray(state.curTestQuestions) && state.curTestQuestions.length) {
      return state.curTestQuestions.map((x) => normalizeTestQuestion(x, state.language)).filter(Boolean);
    }
    if (!live) return [];
    const raw = qRes.data?.questions || qRes.data?.rows || qRes.data;
    return Array.isArray(raw) ? raw.map((x) => normalizeTestQuestion(x, state.language)).filter(Boolean) : [];
  }, [state.curTestQuestions, state.language, live, qRes.data]);

  return { questions, loading: live && qRes.loading && !questions.length, error: qRes.error };
}

function Running({ secsLeft }) {
  const { state, set, update } = useApp();
  const insets = useSafeAreaInsets();
  const cur = useCurrentTest();
  const { questions, loading, error } = useActiveQuestions();

  const total = questions.length || cur.qs || 1;
  const idx = Math.min(state.tIdx, Math.max(0, questions.length - 1));
  const tq = questions[idx];

  const mm = String(Math.floor(secsLeft / 60)).padStart(2, '0');
  const ss = String(secsLeft % 60).padStart(2, '0');

  const saveNext = () => {
    if (idx >= questions.length - 1) set({ testStage: 'summary' });
    else set({ tIdx: idx + 1, tTranslated: false });
  };

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={s.runHead}>
        <Pressable onPress={() => set({ testStage: 'summary' })} hitSlop={8} accessibilityRole="button" accessibilityLabel="View test summary" style={s.smallSquare}>
          <Icon name="close" size={18} color={colors.ink} />
        </Pressable>
        <Text style={s.runCounter}>Question {idx + 1} / {total}</Text>
        <View style={s.timer}>
          <Icon name="clock" size={15} color={colors.red} />
          <Text style={s.timerText}>{mm}:{ss}</Text>
        </View>
      </View>
      <View style={s.progressTrack}>
        <View style={[s.progressFill, { width: `${Math.round(((idx + 1) / total) * 100)}%` }]} />
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
      ) : error || !tq ? (
        <View style={{ padding: 18 }}>
          <ErrorNote message={error || 'No questions available for this test.'} />
          <Btn label="Close" onPress={() => set({ testOpen: false })} style={{ marginTop: 12 }} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Tag label={tq.subject} bg={colors.cream} fg="#5a5f6b" style={{ paddingVertical: 3, paddingHorizontal: 10, borderRadius: 10 }} textStyle={{ fontSize: 11.5 }} />
            <View style={{ marginLeft: 'auto', flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={() => tq.qHi && set({ tTranslated: !state.tTranslated })}
                disabled={!tq.qHi}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Toggle Hindi translation"
                accessibilityState={{ disabled: !tq.qHi, selected: Boolean(state.tTranslated && tq.qHi) }}
                style={[s.toolBtn, !tq.qHi && { opacity: 0.4 }, state.tTranslated && tq.qHi && { backgroundColor: colors.accentTint }]}
              >
                <Icon name="translate" size={17} color={state.tTranslated && tq.qHi ? colors.accentDark : colors.muted} />
              </Pressable>
              <Pressable
                onPress={() => update((st) => ({ tMark: { ...st.tMark, [idx]: !st.tMark[idx] } }))}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={state.tMark[idx] ? 'Unmark for review' : 'Mark for review'}
                accessibilityState={{ selected: Boolean(state.tMark[idx]) }}
                style={[s.toolBtn, state.tMark[idx] && { backgroundColor: colors.amberBg }]}
              >
                <Icon name="flag" size={18} color={state.tMark[idx] ? colors.amber : colors.muted}
                  fill={state.tMark[idx] ? colors.amber : 'none'} />
              </Pressable>
            </View>
          </View>

          <Text style={s.runQ}>{tq.q}</Text>
          {state.tTranslated && tq.qHi ? <Text style={s.runQHi}>{tq.qHi}</Text> : null}

          <View style={{ gap: 11, marginTop: 20 }}>
            {tq.opts.map((t, j) => {
              const on = state.tAns[idx] === j;
              return (
                <Pressable
                  key={j}
                  onPress={() => update((st) => {
                    const next = { ...st.tAns };
                    if (next[idx] === j) delete next[idx];
                    else next[idx] = j;
                    return { tAns: next };
                  })}
                  style={[s.runOption, on ? { borderColor: colors.accent, backgroundColor: colors.accentSoft } : { borderColor: colors.track, backgroundColor: colors.white }]}
                >
                  <View style={[s.runLetter, on ? { backgroundColor: colors.accent } : { backgroundColor: colors.cream }]}>
                    <Text style={[s.runLetterText, { color: on ? '#fff' : colors.muted }]}>{LETTERS[j]}</Text>
                  </View>
                  <Text style={s.runOptionText}>{t}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
            {idx > 0 ? (
              <Pressable onPress={() => set({ tIdx: Math.max(0, idx - 1), tTranslated: false })} style={s.prevBtn}>
                <Icon name="chevronLeft" size={18} color={colors.ink} strokeWidth={2.4} />
                <Text style={s.prevText}>Previous</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={saveNext} style={s.nextBtn}>
              <Text style={s.nextText}>{idx >= questions.length - 1 ? 'Save & finish' : 'Save & next'}</Text>
              <Icon name="chevronRight" size={18} color="#fff" strokeWidth={2.6} />
            </Pressable>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

/* ------------------------------ summary ------------------------------ */
function Summary({ secsLeft = 0 }) {
  const { state, set } = useApp();
  const insets = useSafeAreaInsets();
  const cur = useCurrentTest();
  const { questions } = useActiveQuestions();
  const submitMut = useSubmitTest();

  const total = questions.length || cur.qs || 1;
  const answered = Object.keys(state.tAns).length;
  const marked = Object.values(state.tMark).filter(Boolean).length;
  const pct = Math.round((answered / total) * 100);
  const live = isLiveNumericTest(cur) && !state.curTestQuestions;
  const testType = state.curTestType || (cur.isCustom ? 'custom' : 'admin');
  const mm = String(Math.floor(secsLeft / 60)).padStart(2, '0');
  const ss = String(secsLeft % 60).padStart(2, '0');

  const onSubmit = async () => {
    if (!live) {
      set({ testStage: 'report' });
      return;
    }
    const answersPayload = questions
      .map((q, i) => {
        const selIdx = state.tAns[i];
        if (selIdx === undefined || selIdx === null) return null;
        return {
          question_id: q.id,
          selected_answer_id: q.answerIds?.[selIdx] ?? selIdx,
        };
      })
      .filter(Boolean);

    const timeSpent = state.testStartedAt ? Math.max(1, Math.round((Date.now() - state.testStartedAt) / 1000)) : 60;
    const res = await submitMut.mutate({
      testId: cur.id,
      payload: { answers: answersPayload, timeSpent, testType },
    });
    if (!res.ok) return;
    set({
      testStage: 'report',
      curAttemptId: res.data?.testLogId || state.curAttemptId,
      curSubmitResults: res.data?.results || null,
    });
  };

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={s.sheetHead}>
        <Text style={[s.sheetHeadTitle, { flex: 1 }]}>Test summary</Text>
        <View style={s.timer}>
          <Text style={s.timerText}>{mm}:{ss} left</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }}>
        <Card style={{ padding: 20, flexDirection: 'row', alignItems: 'center', gap: 20 }}>
          <Ring pct={pct} size={96} stroke={11} color={colors.green}>
            <Text style={s.ringBig}>{pct}%</Text>
            <Text style={s.ringSub}>attempted</Text>
          </Ring>
          <View style={{ flex: 1 }}>
            <Text style={s.summaryTitle}>Almost there!</Text>
            <Text style={s.summaryBody}>
              You've answered <Text style={{ color: colors.ink, fontWeight: '700' }}>{answered} of {total}</Text> questions.
              Review flagged ones before you submit.
            </Text>
          </View>
        </Card>

        <View style={{ gap: 10, marginTop: 14 }}>
          {[
            ['check', colors.greenBg, colors.green, 'Answered', answered, colors.green, 'none'],
            ['info', colors.cream, colors.muted, 'Not answered', Math.max(0, total - answered), colors.muted, 'none'],
            ['flag', colors.amberBg, colors.amber, 'Marked for review', marked, colors.amber, colors.amber],
          ].map(([icon, bg, fg, label, v, valColor, fill]) => (
            <Card key={label} style={s.summaryRow}>
              <View style={[s.summaryIcon, { backgroundColor: bg }]}><Icon name={icon} size={20} color={fg} fill={fill} strokeWidth={2.4} /></View>
              <Text style={s.summaryLabel}>{label}</Text>
              <Text style={[s.summaryValue, { color: valColor }]}>{v}</Text>
            </Card>
          ))}
        </View>

        <Text style={s.paletteKicker}>JUMP TO A QUESTION</Text>
        <View style={s.paletteGrid}>
          {Array.from({ length: Math.ceil(total / 6) }, (_, rowIdx) => (
            <View key={rowIdx} style={s.paletteRow}>
              {Array.from({ length: 6 }, (__, colIdx) => {
                const i = rowIdx * 6 + colIdx;
                if (i >= total) return <View key={`e_${colIdx}`} style={{ flex: 1 }} />;
                const ans = state.tAns[i] !== undefined;
                const mk = state.tMark[i];
                const bg = mk ? colors.amber : ans ? colors.green : colors.track;
                return (
                  <Pressable
                    key={i}
                    onPress={() => set({ testStage: 'running', tIdx: i })}
                    style={[s.paletteCell, { backgroundColor: bg }]}
                  >
                    <Text style={[s.paletteText, { color: mk || ans ? '#fff' : colors.muted }]}>{i + 1}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <View style={s.legendRow}>
          {[['Answered', colors.green], ['Not answered', colors.track], ['For review', colors.amber]].map(([l, c]) => (
            <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={[s.legendSwatch, { backgroundColor: c }]} />
              <Text style={s.legendLabel}>{l}</Text>
            </View>
          ))}
        </View>
        <ErrorNote message={submitMut.error} />
      </ScrollView>

      <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 13) }]}>
        <Pressable
          disabled={secsLeft <= 0}
          onPress={() => set({ testStage: 'running' })}
          style={[s.footerGhost, secsLeft <= 0 && { opacity: 0.45 }]}
        >
          <Icon name="arrowLeft" size={16} color={colors.ink} />
          <Text style={s.cancelText}>Back to test</Text>
        </Pressable>
        <Btn
          label={submitMut.loading ? 'Submitting…' : 'Submit test'}
          loading={submitMut.loading}
          disabled={live && !questions.length}
          height={52}
          style={{ flex: 1 }}
          onPress={onSubmit}
        />
      </View>
    </View>
  );
}

/* ------------------------------- report ------------------------------- */
function Report({ onClose }) {
  const { state, set, go } = useApp();
  const insets = useSafeAreaInsets();
  const cur = useCurrentTest();
  const live = isLiveNumericTest(cur) && !state.curTestQuestions;
  const testType = state.curTestType || (cur.isCustom ? 'custom' : 'admin');
  const isNewsMcq = testType === 'news';

  const resQ = useTestResults(cur.id, state.curAttemptId, { testType }, { enabled: live && !state.curSubmitResults });
  const resolvedAttemptId = state.curAttemptId || resQ.data?.testLogId || null;
  const ansQ = useTestAnswers(cur.id, resolvedAttemptId, { testType }, { enabled: live && Boolean(resolvedAttemptId) });

  const closeReport = () => {
    if (onClose) onClose();
    else set({ testOpen: false });
  };

  const review = useMemo(() => {
    const rawAns = ansQ.data?.questions || ansQ.data?.answers || ansQ.data;
    if (Array.isArray(rawAns) && rawAns.length) {
      return rawAns.map((item, i) => {
        const q = normalizeTestQuestion(item.question || item, state.language);
        const selId = item.selected_answer_id ?? item.selectedAnswerId;
        const your = selId != null ? q.answerIds.findIndex((id) => String(id) === String(selId)) : -1;
        return { ...q, your, ok: your >= 0 && your === q.correct, n: i + 1 };
      });
    }
    if (Array.isArray(state.curTestQuestions) && state.curTestQuestions.length) {
      return state.curTestQuestions.map((raw, i) => {
        const q = normalizeTestQuestion(raw, state.language);
        const your = state.tAns[i];
        return { ...q, your, ok: your !== undefined && your === q.correct, n: i + 1 };
      });
    }
    return [];
  }, [ansQ.data, state.curTestQuestions, state.tAns, state.language]);

  const results = state.curSubmitResults || resQ.data?.results || resQ.data || {};
  const hasServerResults = Boolean(state.curSubmitResults || resQ.data?.results || (resQ.data && resQ.data.percentage !== undefined));
  const correctCnt = hasServerResults ? (results.correctQuestions ?? 0) : review.filter((q) => q.ok).length;
  const wrongCnt = hasServerResults ? (results.wrongQuestions ?? 0) : review.filter((q) => q.your !== undefined && q.your !== -1 && !q.ok).length;
  const skippedCnt = hasServerResults ? (results.unanswered ?? 0) : review.filter((q) => q.your === undefined || q.your === -1).length;
  const pct = hasServerResults
    ? Math.round(Number(results.percentage ?? 0))
    : Math.round((correctCnt / Math.max(1, review.length)) * 100);

  const subjectBars = useMemo(() => {
    const map = {};
    review.forEach((q) => {
      const k = q.subject || 'General';
      if (!map[k]) map[k] = { ok: 0, total: 0 };
      map[k].total += 1;
      if (q.ok) map[k].ok += 1;
    });
    return Object.entries(map).map(([name, v]) => {
      const p = Math.round((v.ok / Math.max(1, v.total)) * 100);
      return { name, pct: p, col: p >= 70 ? colors.green : p >= 45 ? colors.amber : colors.red };
    });
  }, [review]);

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={s.sheetHead}>
        <Pressable onPress={closeReport} hitSlop={6} style={s.smallSquare}>
          <Icon name="close" size={18} color={colors.ink} />
        </Pressable>
        <Text style={[s.sheetHeadTitle, { flex: 1 }]} numberOfLines={1}>{cur.name}</Text>
      </View>

      {live && (resQ.loading || ansQ.loading) && !hasServerResults && !review.length ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 }}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={[s.summaryBody, { marginTop: 12 }]}>Loading test report…</Text>
        </View>
      ) : (
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
        {resQ.error || ansQ.error ? (
          <GateErrorBanner
            error={resQ.error || ansQ.error}
            errorCode={resQ.errorCode || ansQ.errorCode}
            onRetry={() => {
              if (resQ.error) resQ.refetch();
              if (ansQ.error) ansQ.refetch();
            }}
            onUpgrade={() => { closeReport(); go.openPro(); }}
            style={{ marginBottom: 12 }}
          />
        ) : null}
        {!isNewsMcq ? (
          <LinearGradient colors={['#1F2430', '#2b2f3a']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.scoreHero}>
            <Ring pct={pct} size={104} stroke={12} color={colors.accent} track="rgba(255,255,255,0.14)">
              <Text style={s.scoreHeroPct}>
                {results.finalScore !== undefined && results.finalScore !== null ? results.finalScore : `${pct}%`}
              </Text>
              {results.totalMarks !== undefined && results.totalMarks !== null ? (
                <Text style={s.scoreHeroSub}>/ {results.totalMarks}</Text>
              ) : null}
            </Ring>
            <View style={{ flex: 1 }}>
              <Text style={s.scoreLabel}>Your score</Text>
              <Text style={s.rankText}>
                {results.rank ? (
                  <>
                    Rank <Text style={{ color: '#FFB877' }}>#{results.rank}</Text>
                    {results.totalParticipants ? ` of ${results.totalParticipants}` : ''}
                  </>
                ) : (
                  <>Accuracy <Text style={{ color: '#FFB877' }}>{pct}%</Text></>
                )}
              </Text>
              <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
                {[[String(correctCnt), 'Correct', '#7BC98D'], [String(wrongCnt), 'Wrong', '#FF8A8A'], [String(skippedCnt), 'Skipped', '#C9C1B6']].map(([v, l, c]) => (
                  <View key={l}>
                    <Text style={[s.heroStat, { color: c }]}>{v}</Text>
                    <Text style={s.heroStatLabel}>{l}</Text>
                  </View>
                ))}
              </View>
            </View>
          </LinearGradient>
        ) : (
          <Card style={{ padding: 17 }}>
            <Text style={s.cardTitle}>Practice review</Text>
            <Text style={s.summaryBody}>
              Review the correct answers and detailed explanations for today’s news questions below.
            </Text>
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
              {[
                [String(correctCnt), 'Correct', colors.green, colors.greenBg],
                [String(wrongCnt), 'Incorrect', colors.red, colors.redBg],
                [String(skippedCnt), 'Skipped', colors.muted, colors.cream],
              ].map(([v, l, fg, bg]) => (
                <View key={l} style={{ flex: 1, backgroundColor: bg, borderRadius: 12, paddingVertical: 10, alignItems: 'center' }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: fg }}>{v}</Text>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: fg, marginTop: 2 }}>{l}</Text>
                </View>
              ))}
            </View>
          </Card>
        )}

        {subjectBars.length ? (
          <Card style={{ padding: 17, marginTop: 14 }}>
            <Text style={s.cardTitle}>Subject-wise accuracy</Text>
            <View style={{ gap: 13, marginTop: 15 }}>
              {subjectBars.map((r) => (
                <View key={r.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <Text style={s.rowName}>{r.name}</Text>
                  <Bar pct={r.pct} color={r.col} style={{ flex: 1 }} />
                  <Text style={[s.rowVal, { color: r.col }]}>{r.pct}%</Text>
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        {testType === 'admin' ? (
          <Pressable onPress={() => set({ testStage: 'leaderboard' })} style={s.leaderBtn}>
            <Icon name="trophy" size={18} color={colors.amber} />
            <Text style={s.leaderBtnText}>View leaderboard</Text>
          </Pressable>
        ) : null}

        <Text style={s.paletteKicker}>QUESTION REVIEW</Text>
        <View style={{ gap: 14 }}>
          {review.map((q) => {
            const skipped = q.your === undefined || q.your === null || q.your === -1;
            const statusColor = q.ok ? colors.green : skipped ? colors.muted : colors.red;
            const statusBg = q.ok ? colors.greenBg : skipped ? colors.cream : colors.redBg;
            const statusLabel = q.ok ? 'Correct' : skipped ? 'Skipped' : 'Incorrect';
            return (
            <Card key={q.n} style={{ padding: 16, borderLeftWidth: 4, borderLeftColor: statusColor }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 }}>
                <Text style={s.qn}>Q{q.n}</Text>
                <Tag label={q.subject} bg={colors.cream} fg={colors.muted} textStyle={{ fontWeight: '600', fontSize: 11 }} />
                <View style={{ marginLeft: 'auto' }}>
                  <Tag label={statusLabel} bg={statusBg} fg={statusColor} textStyle={{ fontSize: 11 }} />
                </View>
              </View>
              <Text style={s.reviewQ}>{q.q}</Text>
              <View style={{ gap: 9, marginTop: 14 }}>
                {q.opts.map((t, j) => {
                  const isC = j === q.correct, isY = !skipped && j === q.your && !q.ok;
                  const box = isC ? { borderColor: colors.green, backgroundColor: colors.greenBg2 }
                    : isY ? { borderColor: colors.red, backgroundColor: colors.redBg }
                    : { borderColor: colors.track, backgroundColor: colors.white, opacity: 0.55 };
                  const lt = isC ? { bg: colors.green, fg: '#fff' } : isY ? { bg: colors.red, fg: '#fff' } : { bg: colors.cream, fg: colors.faint };
                  return (
                    <View key={j} style={[s.reviewOption, box]}>
                      <View style={[s.reviewLetter, { backgroundColor: lt.bg }]}><Text style={{ color: lt.fg, fontWeight: '700', fontSize: 13 }}>{LETTERS[j]}</Text></View>
                      <Text style={s.reviewOptionText}>{t}</Text>
                      {isC ? <Icon name="check" size={18} color={colors.green} strokeWidth={3} /> : null}
                      {isY ? <Icon name="close" size={18} color={colors.red} strokeWidth={3} /> : null}
                    </View>
                  );
                })}
              </View>
              {q.explain ? (
                <>
                  <Text style={s.explainLabel}>EXPLANATION</Text>
                  <Text style={s.explainText}>{q.explain}</Text>
                </>
              ) : null}
              <Pressable onPress={() => { closeReport(); go.openChat(`Explain: ${q.subject}`); }} style={s.learnBtn}>
                <Icon name="message" size={16} color={colors.accent} />
                <Text style={s.learnText}>Learn more about this topic</Text>
              </Pressable>
            </Card>
            );
          })}
        </View>
      </ScrollView>
      )}
    </View>
  );
}

/* ---------------------------- leaderboard ---------------------------- */
function Leaderboard() {
  const { state, set } = useApp();
  const insets = useSafeAreaInsets();
  const cur = useCurrentTest();
  const live = isLiveNumericTest(cur) && state.curTestType !== 'news' && state.curTestType !== 'custom';
  const lbQ = useTestLeaderboard(cur.id, undefined, { enabled: live });

  const entries = useMemo(() => {
    const raw = lbQ.data?.leaderboard || lbQ.data?.rows || lbQ.data;
    if (!Array.isArray(raw)) return [];
    return raw.map((r, i) => ({
      rank: r.rank ?? i + 1,
      name: r.studentName || r.name || r.student_name || 'Aspirant',
      attempts: r.attemptNumber ?? r.attempts ?? 1,
      score: Number.isInteger(Number(r.score ?? r.percentage ?? 0))
        ? Number(r.score ?? r.percentage ?? 0)
        : Number(Number(r.score ?? r.percentage ?? 0).toFixed(2)),
      avatar: r.isCurrentUser || r.me ? '#FB7124' : '#D3E4FF',
      me: Boolean(r.isCurrentUser || r.me),
    }));
  }, [lbQ.data]);

  const top3 = entries.slice(0, 3);

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={s.sheetHead}>
        <Pressable onPress={() => set({ testStage: 'report' })} hitSlop={6} style={s.smallSquare}>
          <Icon name="arrowLeft" size={18} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.sheetHeadTitle}>Leaderboard</Text>
          <Text style={s.sheetHeadSub} numberOfLines={1}>{cur.name}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
        {lbQ.loading ? <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 20 }} /> : null}
        {lbQ.error ? (
          <GateErrorBanner error={lbQ.error} errorCode={lbQ.errorCode} onRetry={lbQ.refetch} />
        ) : null}
        {!lbQ.loading && !lbQ.error && !entries.length ? (
          <Card style={{ padding: 20, alignItems: 'center' }}>
            <Text style={s.summaryBody}>No leaderboard entries yet.</Text>
          </Card>
        ) : null}
        {top3.length >= 3 ? (
          <View style={s.podium}>
            <Podium rank={2} name={top3[1].name} score={String(top3[1].score)} size={56} bg="#D3E4FF" border="#B8D0FF" barH={44} barBg="#C9D6E8" barFg="#5a6b85" />
            <Podium rank={1} name={top3[0].name} score={String(top3[0].score)} size={64} bg="#FFE7CC" border="#F5A623" barH={60} barBg="#F5A623" barFg="#fff" crown />
            <Podium rank={3} name={top3[2].name} score={String(top3[2].score)} size={52} bg="#D3F0DB" border="#B0E5C0" barH={34} barBg="#BEE3C8" barFg="#3a7a4d" />
          </View>
        ) : null}
        <View style={{ gap: 9 }}>
          {(top3.length >= 3 ? entries.slice(3) : entries).map((l, i) => (
            <View key={`${l.rank}_${i}`} style={[s.leaderRow, l.me ? { backgroundColor: colors.accentTint, borderColor: '#FBD9C4', borderWidth: 1.5 } : { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1 }]}>
              <Text style={s.leaderRank}>{l.rank}</Text>
              <View style={[s.leaderAvatar, { backgroundColor: l.avatar }]} />
              <View style={{ flex: 1 }}>
                <Text style={s.leaderName}>{l.name}</Text>
                <Text style={s.leaderMeta}>{l.attempts} attempts</Text>
              </View>
              <Text style={s.leaderScore}>{l.score}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function Podium({ rank, name, score, size, bg, border, barH, barBg, barFg, crown }) {
  return (
    <View style={{ flex: 1, maxWidth: 104, alignItems: 'center' }}>
      {crown ? <Icon name="crown" size={22} color={colors.amber} fill={colors.amber} strokeWidth={1} style={{ marginBottom: 4 }} /> : null}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderWidth: 3, borderColor: border }} />
      <Text style={s.podiumName} numberOfLines={1}>{name}</Text>
      <Text style={s.podiumScore} numberOfLines={1}>{score}</Text>
      <View style={[s.pedestal, { width: rank === 1 ? 48 : 44, height: barH, backgroundColor: barBg }]}>
        <Text style={[s.pedestalText, { color: barFg }]}>{rank}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  guideType: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, color: colors.accent },
  guideName: { fontSize: 21, fontWeight: '700', letterSpacing: -0.3, marginTop: 4, color: colors.ink },
  guideStat: { flex: 1, backgroundColor: '#F8F6F3', borderRadius: 14, paddingVertical: 13, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  guideStatVal: { fontSize: 19, fontWeight: '700', color: colors.ink },
  guideStatLabel: { fontSize: 11, color: colors.muted, fontWeight: '600', marginTop: 2 },
  guideKicker: { fontSize: 11.5, fontWeight: '700', color: colors.muted, letterSpacing: 0.5, marginTop: 18 },
  bullet: { color: colors.accent, fontWeight: '900' },
  guideText: { flex: 1, fontSize: 13.5, color: colors.body, lineHeight: 19 },
  cancelBtn: {
    width: 110, height: 52, borderRadius: 28, borderWidth: 1.6, borderColor: colors.borderWarm,
    alignItems: 'center', justifyContent: 'center',
  },
  cancelText: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  runHead: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  smallSquare: {
    width: 36, height: 36, borderRadius: 11, borderWidth: 1.5, borderColor: colors.borderSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  runCounter: { flex: 1, fontSize: 13.5, fontWeight: '700', color: colors.grey },
  timer: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 13,
    borderRadius: 14, backgroundColor: colors.redBg,
  },
  timerText: { fontSize: 14, fontWeight: '700', color: colors.red },
  progressTrack: { height: 5, backgroundColor: colors.line },
  progressFill: { height: '100%', backgroundColor: colors.accent },
  toolBtn: {
    width: 36, height: 36, borderRadius: 11, backgroundColor: colors.cream,
    alignItems: 'center', justifyContent: 'center',
  },
  runQ: { fontSize: 17.5, fontWeight: '600', lineHeight: 25, marginTop: 15, color: colors.ink },
  runQHi: {
    fontSize: 14, lineHeight: 21, marginTop: 8, color: '#8a5a2a', fontWeight: '500',
    paddingVertical: 10, paddingHorizontal: 13, backgroundColor: colors.accentSoft, borderRadius: 12,
  },
  runOption: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
    borderRadius: 16, borderWidth: 2,
  },
  runLetter: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  runLetterText: { fontWeight: '700', fontSize: 14 },
  runOptionText: { flex: 1, fontSize: 15, fontWeight: '500', lineHeight: 20, color: colors.ink },
  prevBtn: {
    height: 48, paddingHorizontal: 18, borderRadius: 26, borderWidth: 1.6, borderColor: colors.borderWarm,
    flexDirection: 'row', alignItems: 'center', gap: 5,
  },
  prevText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  nextBtn: {
    height: 48, paddingHorizontal: 24, borderRadius: 26, backgroundColor: colors.accent,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: colors.accent, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 5,
  },
  nextText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sheetHead: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  sheetHeadTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  sheetHeadSub: { fontSize: 12, color: colors.muted, fontWeight: '500' },
  ringBig: { fontSize: 24, fontWeight: '700', lineHeight: 26, color: colors.ink },
  ringSub: { fontSize: 10.5, color: colors.muted, fontWeight: '600' },
  summaryTitle: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  summaryBody: { fontSize: 13, color: colors.muted, lineHeight: 19, marginTop: 3 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 14, paddingHorizontal: 16 },
  summaryIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  summaryLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  summaryValue: { fontSize: 20, fontWeight: '700', color: colors.ink },
  paletteKicker: { fontSize: 11.5, fontWeight: '700', color: colors.muted, letterSpacing: 0.6, marginTop: 22, marginBottom: 12 },
  paletteGrid: { gap: 9 },
  paletteRow: { flexDirection: 'row', gap: 9 },
  paletteCell: { flex: 1, aspectRatio: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  paletteText: { fontSize: 14, fontWeight: '700' },
  legendRow: { flexDirection: 'row', gap: 16, marginTop: 15 },
  legendSwatch: { width: 11, height: 11, borderRadius: 3 },
  legendLabel: { fontSize: 11.5, color: colors.muted, fontWeight: '600' },
  footer: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 13,
    borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white,
  },
  footerGhost: {
    minWidth: 112, paddingHorizontal: 14, minHeight: 52, borderRadius: 28, borderWidth: 1.6, borderColor: colors.borderWarm,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  scoreHero: { borderRadius: radius.xxl, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 20 },
  scoreHeroPct: { fontSize: 26, fontWeight: '700', lineHeight: 28, color: '#fff' },
  scoreHeroSub: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.6)', marginTop: 1 },
  scoreLabel: { fontSize: 13, color: 'rgba(255,255,255,0.75)', fontWeight: '500' },
  rankText: { fontSize: 15, fontWeight: '700', color: '#fff', marginTop: 6 },
  heroStat: { fontSize: 18, fontWeight: '700', lineHeight: 20 },
  heroStatLabel: { fontSize: 10.5, color: 'rgba(255,255,255,0.6)', fontWeight: '600', marginTop: 2 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  rowName: { fontSize: 13.5, fontWeight: '500', width: 108, color: colors.ink },
  rowVal: { fontSize: 12.5, fontWeight: '700', width: 38, textAlign: 'right' },
  leaderBtn: {
    marginTop: 14, height: 52, borderRadius: 26, backgroundColor: colors.white,
    borderWidth: 1.5, borderColor: colors.borderSoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9,
  },
  leaderBtnText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  qn: { fontSize: 12, fontWeight: '700', color: colors.muted },
  reviewQ: { fontSize: 15.5, fontWeight: '500', lineHeight: 22, marginTop: 11, color: colors.ink },
  reviewOption: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: 14, borderWidth: 2 },
  reviewLetter: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  reviewOptionText: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 18, color: colors.ink },
  explainLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.6, marginTop: 14 },
  explainText: { fontSize: 13.5, lineHeight: 21, color: colors.body, marginTop: 5 },
  learnBtn: {
    marginTop: 14, height: 44, borderRadius: 24, backgroundColor: colors.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  learnText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12, marginTop: 8, marginBottom: 20 },
  podiumName: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 6, maxWidth: 88 },
  podiumScore: { fontSize: 11, fontWeight: '600', color: colors.muted },
  pedestal: { borderTopLeftRadius: 12, borderTopRightRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  pedestalText: { fontSize: 14, fontWeight: '700' },
  leaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16 },
  leaderRank: { width: 26, fontSize: 14, fontWeight: '700', color: colors.muted, textAlign: 'center' },
  leaderAvatar: { width: 36, height: 36, borderRadius: 18 },
  leaderName: { fontSize: 14.5, fontWeight: '600', color: colors.ink },
  leaderMeta: { fontSize: 11.5, color: colors.muted, fontWeight: '500' },
  leaderScore: { fontSize: 16, fontWeight: '700', color: colors.ink },
});
