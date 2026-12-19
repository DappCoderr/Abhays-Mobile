import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, diffTone } from '../theme';
import { Overlay, Btn, Tag, GateErrorBanner } from '../components/ui';
import Icon from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchSimilarPyqQuestions, normalizePyqQuestion } from '../api/mappers/pyq';
import { useSubmitPyqAnswer, useTogglePyqBookmark } from '../hooks/usePyq';

const LETTERS = ['A', 'B', 'C', 'D'];

/** Single-question runner, also used for the "practice 5 similar" series. */
export default function QuestionRunnerOverlay() {
  const { state, set, go } = useApp();
  const { student } = useAuth();
  const studentId = student?.id ?? null;
  const insets = useSafeAreaInsets();
  const language = state.language || 'en';
  const submitMut = useSubmitPyqAnswer();
  const bookmarkMut = useTogglePyqBookmark();
  const [bookmarkedIds, setBookmarkedIds] = useState({});
  const [similarLoading, setSimilarLoading] = useState(false);

  useEffect(() => {
    setBookmarkedIds({});
  }, [studentId]);

  const list = useMemo(() => {
    const raw = Array.isArray(state.runnerList) ? state.runnerList : [];
    return raw.map((item) => normalizePyqQuestion(item, language)).filter(Boolean);
  }, [state.runnerList, language]);

  if (!state.runnerOpen || !list.length) return null;

  const cur = list[state.runnerIdx] || list[0];
  const answered = state.runnerSel !== null;
  const isCorrect = answered && state.runnerSel === cur.correct;
  const isLast = state.runnerIdx >= list.length - 1;
  const isSimilar = state.runnerMode === 'similar';
  const isNews = state.runnerMode === 'news';
  const tone = diffTone(cur.diff);
  const isBookmarked = cur.id in bookmarkedIds ? bookmarkedIds[cur.id] : Boolean(cur.bookmarked);

  const close = () => {
    submitMut.reset();
    bookmarkMut.reset();
    set({ runnerOpen: false, runnerSel: null, runnerIdx: 0, runnerList: [], runnerOrigin: null, runnerMode: 'single' });
  };

  const onSelectOption = async (i) => {
    if (answered) return;
    set({ runnerSel: i });
    const answerId = cur.answerIds?.[i];
    if (!isNews && cur.id && answerId) {
      await submitMut.mutate({ question_id: cur.id, selected_answer: answerId, student_goal_id: null });
    }
  };

  const onToggleBookmark = async () => {
    if (!cur.id || bookmarkMut.loading) return;
    const res = await bookmarkMut.mutate({ question_id: cur.id });
    if (res.ok) {
      const nextState = typeof res.data?.bookmarked === 'boolean' ? res.data.bookmarked : !isBookmarked;
      setBookmarkedIds((prev) => ({ ...prev, [cur.id]: nextState }));
    }
  };

  const practiceSimilar = async () => {
    if (similarLoading) return;
    setSimilarLoading(true);
    try {
      const similar = await fetchSimilarPyqQuestions(cur, {
        courseId: state.courseId,
        language,
      });
      set({
        runnerMode: 'similar',
        runnerOrigin: cur,
        runnerList: similar,
        runnerIdx: 0,
        runnerSel: null,
      });
    } finally {
      setSimilarLoading(false);
    }
  };

  const next = () => {
    if (isSimilar && isLast) {
      const origin = state.runnerOrigin || cur;
      set({ runnerMode: 'single', runnerList: [origin], runnerIdx: 0, runnerSel: null });
    } else if (isLast) close();
    else set({ runnerIdx: state.runnerIdx + 1, runnerSel: null });
  };

  return (
    <Overlay visible onRequestClose={close}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <View style={s.head}>
          <Pressable onPress={close} hitSlop={8} style={s.square}><Icon name="close" size={18} color={colors.ink} /></Pressable>
          <Text style={s.progress} numberOfLines={1}>
            {isSimilar
              ? `Similar practice · Q ${state.runnerIdx + 1} of ${list.length}`
              : isNews
              ? `Today's News MCQs · Q ${state.runnerIdx + 1} of ${list.length}`
              : 'Previous year question'}
          </Text>
          {!isNews ? (
            <Pressable onPress={onToggleBookmark} style={s.bookmarkBtn} accessibilityLabel="Bookmark question">
              <Icon
                name="bookmark"
                size={18}
                color={isBookmarked ? colors.accent : '#B0A99D'}
                fill={isBookmarked ? colors.accent : 'none'}
              />
            </Pressable>
          ) : (
            <View style={s.bookmarkBtn} />
          )}
        </View>

        {isSimilar ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.series} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingHorizontal: 18 }}>
            <Text style={s.seriesLabel}>SERIES</Text>
            {list.map((_, i) => {
              const on = i === state.runnerIdx;
              return (
                <Pressable key={i} onPress={() => set({ runnerIdx: i, runnerSel: null })}
                  style={[s.seriesPill, on ? { backgroundColor: colors.accent } : { backgroundColor: colors.white, borderWidth: 1.5, borderColor: '#EAD9CC' }]}>
                  <Text style={[s.seriesPillText, { color: on ? '#fff' : colors.accentBrown }]}>{i + 1}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 20, paddingBottom: 30 }}>
          <View style={{ flexDirection: 'row', gap: 7, flexWrap: 'wrap' }}>
            {cur.year ? <Tag label={cur.year} bg="#EEF0F4" fg={colors.body} /> : null}
            <Tag label={cur.diff} bg={tone.bg} fg={tone.fg} />
            {cur.subject ? <Tag label={cur.subject} bg={colors.cream} fg={colors.muted} textStyle={{ fontWeight: '600' }} /> : null}
          </View>

          <Text style={s.q}>{cur.q}</Text>

          <View style={{ gap: 11, marginTop: 20 }}>
            {cur.opts.map((t, i) => {
              const box = !answered
                ? { borderColor: colors.border, backgroundColor: colors.white }
                : i === cur.correct
                ? { borderColor: colors.green, backgroundColor: colors.greenBg2 }
                : i === state.runnerSel
                ? { borderColor: colors.red, backgroundColor: colors.redBg }
                : { borderColor: colors.track, backgroundColor: colors.white, opacity: 0.5 };
              const lt = !answered
                ? { bg: colors.cream, fg: colors.grey }
                : i === cur.correct
                ? { bg: colors.green, fg: '#fff' }
                : i === state.runnerSel
                ? { bg: colors.red, fg: '#fff' }
                : { bg: colors.cream, fg: colors.faint };
              return (
                <Pressable key={i} disabled={answered} onPress={() => onSelectOption(i)} style={[s.option, box]}>
                  <View style={[s.letter, { backgroundColor: lt.bg }]}>
                    <Text style={[s.letterText, { color: lt.fg }]}>{LETTERS[i]}</Text>
                  </View>
                  <Text style={s.optionText}>{t}</Text>
                  {answered && i === cur.correct ? <Icon name="check" size={18} color={colors.green} strokeWidth={3} /> : null}
                  {answered && i === state.runnerSel && i !== cur.correct ? <Icon name="close" size={18} color={colors.red} strokeWidth={3} /> : null}
                </Pressable>
              );
            })}
          </View>

          {answered ? (
            <View style={s.explainBox}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name={isCorrect ? 'checkCircle' : 'xCircle'} size={20} color={isCorrect ? colors.green : colors.red} />
                <Text style={[s.verdict, { color: isCorrect ? colors.green : colors.red }]}>
                  {isCorrect ? 'Correct!' : (isNews || submitMut.error ? 'Incorrect' : 'Incorrect · saved to Error Notes')}
                </Text>
              </View>
              {!isCorrect && cur.opts[cur.correct] ? (
                <Text style={[s.explainText, { marginTop: 8, color: colors.green }]}>
                  <Text style={{ fontWeight: '700' }}>Correct answer: </Text>
                  {`${LETTERS[cur.correct]}. ${cur.opts[cur.correct]}`}
                </Text>
              ) : null}
              <Text style={s.explainLabel}>EXPLANATION</Text>
              <Text style={s.explainText}>{cur.explain || 'Review the highlighted correct option above.'}</Text>
            </View>
          ) : null}
          {submitMut.error || bookmarkMut.error ? (
            <GateErrorBanner
              error={submitMut.error || bookmarkMut.error}
              errorCode={submitMut.errorCode || bookmarkMut.errorCode}
              onUpgrade={() => { close(); go?.openPro?.(); }}
              style={{ marginTop: 12 }}
            />
          ) : null}
        </ScrollView>

        {answered ? (
          <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 13) }]}>
            {!isSimilar && !isNews ? (
              <Pressable onPress={practiceSimilar} disabled={similarLoading} style={[s.similarBtn, similarLoading && { opacity: 0.6 }]}>
                {similarLoading ? <ActivityIndicator size="small" color={colors.accent} /> : <Icon name="scan" size={16} color={colors.accent} />}
                <Text style={s.similarText}>5 similar</Text>
              </Pressable>
            ) : null}
            <Btn
              label={isSimilar ? (isLast ? 'Back to question' : 'Next') : (isLast ? 'Finish' : 'Next question')}
              height={52}
              style={{ flex: 1 }}
              onPress={next}
            />
          </View>
        ) : null}
      </View>
    </Overlay>
  );
}

const s = StyleSheet.create({
  head: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 15,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  square: {
    width: 36, height: 36, borderRadius: 11, borderWidth: 1.5, borderColor: colors.borderSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  bookmarkBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  progress: { flex: 1, textAlign: 'center', fontSize: 13.5, fontWeight: '700', color: colors.grey },
  series: {
    flexGrow: 0, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: '#FFF8F3',
  },
  seriesLabel: { fontSize: 10.5, fontWeight: '700', color: colors.accentBrown, letterSpacing: 0.5 },
  seriesPill: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  seriesPillText: { fontSize: 13.5, fontWeight: '700' },
  q: { fontSize: 18, fontWeight: '600', lineHeight: 25, marginTop: 15, color: colors.ink },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 2 },
  letter: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontWeight: '700', fontSize: 14 },
  optionText: { flex: 1, fontSize: 15, fontWeight: '500', lineHeight: 20, color: colors.ink },
  explainBox: {
    marginTop: 20, borderRadius: 18, backgroundColor: '#F8F6F3',
    borderWidth: 1, borderColor: colors.line, padding: 16,
  },
  verdict: { fontSize: 16, fontWeight: '700' },
  explainLabel: { fontSize: 11.5, fontWeight: '700', color: colors.muted, letterSpacing: 0.6, marginTop: 14 },
  explainText: { fontSize: 14, lineHeight: 22, color: colors.body, marginTop: 5 },
  footer: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 13,
    borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white,
  },
  similarBtn: {
    height: 52, paddingHorizontal: 15, borderRadius: 28, borderWidth: 2, borderColor: colors.accent,
    flexDirection: 'row', alignItems: 'center', gap: 7,
  },
  similarText: { color: colors.accent, fontWeight: '600', fontSize: 13.5 },
});
