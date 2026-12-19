import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, diffTone } from '../theme';
import { Card, Btn, Tag, Bar, Segmented, Chip, GateErrorBanner } from '../components/ui';
import Icon from '../components/Icon';
import Translate, { useTranslate } from '../components/Translate';
import Dropdown from '../components/Dropdown';
import QuestionCard from '../components/QuestionCard';
import { useApp } from '../context/AppContext';
import { extractList } from '../api/helpers';
import {
  fetchSimilarPyqQuestions,
  formatMainsPaperLabel,
  getMainsPaperOrder,
  isMcqCategory,
  isMcqQuestion,
  normalizeErrorNoteItem,
  normalizePyqQuestion,
  pickLocalizedText,
} from '../api/mappers/pyq';
import {
  usePyqFilters,
  usePyqSubjects,
  usePyqTopics,
  usePyqQuestions,
  usePyqSuggestions,
  useMainsQuestions,
  useErrorNotes,
  useSubmitPyqAnswer,
} from '../hooks/usePyq';
import { usePastTrends } from '../hooks/useAnalytics';
import { useSubscriptionStatus } from '../hooks/useSubscriptions';

const LETTERS = ['A', 'B', 'C', 'D'];
const SUGGESTION_PALETTES = [
  { bg: '#FFF0E6', fg: '#E8590C' },
  { bg: '#EAF0FF', fg: '#3B5BDB' },
  { bg: '#E7F6EC', fg: '#2F9E44' },
  { bg: '#F0EAFB', fg: '#7048E8' },
];

export default function PyqScreen() {
  const { state, set, go } = useApp();
  const isMains = state.pyqMode === 'mains';
  const courseLabel = state.course || 'Course';
  const subStatusQ = useSubscriptionStatus();
  const mainsFiltersQ = usePyqFilters({ qtype: 'mains' }, { enabled: isMains });
  const subData = subStatusQ.data;
  const pyqQuota = subData?.usage?.pyq;
  const showQuotaBadge = !subData?.hasActiveSubscription && typeof pyqQuota?.limit === 'number' && pyqQuota.limit >= 0;
  const badgeLabel = showQuotaBadge
    ? `${Number(pyqQuota?.used || 0)}/${pyqQuota.limit} FREE`
    : subData?.hasActiveSubscription
    ? 'PRO'
    : courseLabel;
  const badgeIcon = showQuotaBadge ? 'lock' : 'star';

  const mainsHeaderSub = useMemo(() => {
    const rawYears = Array.isArray(mainsFiltersQ.data?.years)
      ? mainsFiltersQ.data.years.map(Number).filter((y) => Number.isFinite(y) && y > 1900)
      : [];
    if (rawYears.length) {
      const minY = Math.min(...rawYears);
      const maxY = Math.max(...rawYears);
      return `${courseLabel} · ${minY === maxY ? maxY : `${minY} – ${maxY}`} papers`;
    }
    return `${courseLabel} · Mains previous papers`;
  }, [mainsFiltersQ.data, courseLabel]);

  const back = () => (isMains ? go.mainsHub() : go.prelims());

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={s.head}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back" style={s.backBtn}>
            <Icon name="chevronLeft" size={20} color={colors.ink} strokeWidth={2} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.title} numberOfLines={1}><Translate>{isMains ? 'Mains PYQ' : 'PYQ Practice'}</Translate></Text>
            <Text style={s.subtitle} numberOfLines={1}>
              {isMains ? mainsHeaderSub : `${courseLabel} · Previous-year questions`}
            </Text>
          </View>
          <Pressable onPress={go.openPro} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Plan status: ${badgeLabel}`} style={s.freeBadge}>
            <Icon name={badgeIcon} size={12} color={colors.accentDark} strokeWidth={2.4} />
            <Text style={s.freeText} numberOfLines={1}>{badgeLabel}</Text>
          </Pressable>
        </View>

        {!isMains ? (
          <Segmented
            style={{ marginTop: 10 }}
            value={state.pyqTab}
            onChange={(k) =>
              set(
                k === 'practice'
                  ? { pyqTab: 'practice', pStep: 'cat', pValue: null, pOpen: null }
                  : { pyqTab: k }
              )
            }
            items={[
              { key: 'practice', label: 'Practice' },
              { key: 'trends', label: 'Past Trends' },
              { key: 'vault', label: 'Error Notes' },
            ]}
          />
        ) : null}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        {isMains ? <MainsList filtersQ={mainsFiltersQ} /> : null}
        {!isMains && state.pyqTab === 'practice' && state.pStep === 'cat' ? <PracticeFilters /> : null}
        {!isMains && state.pyqTab === 'practice' && state.pStep === 'list' ? <QuestionList /> : null}
        {!isMains && state.pyqTab === 'trends' ? <Trends /> : null}
        {!isMains && state.pyqTab === 'vault' ? <Vault /> : null}
      </ScrollView>
    </View>
  );
}

function StateBanner({ loading, error, errorCode, onRetry, onUpgrade }) {
  if (loading) {
    return (
      <View style={s.centerBox}>
        <ActivityIndicator size="small" color={colors.accent} />
        <Text style={s.stateText}>Loading course data…</Text>
      </View>
    );
  }
  return (
    <GateErrorBanner
      error={error}
      errorCode={errorCode}
      onRetry={onRetry}
      onUpgrade={onUpgrade}
      style={{ marginBottom: 12 }}
    />
  );
}

/* ----------------------------- Mains PYQ ----------------------------- */
function MainsList({ filtersQ }) {
  const { state, set, go } = useApp();
  const language = state.language || 'en';
  const [page, setPage] = useState(1);
  const modelLabel = useTranslate('Model answer');
  const evaluateLabel = useTranslate('Evaluate');

  const chips = useMemo(() => {
    const cats = Array.isArray(filtersQ?.data?.categories) ? filtersQ.data.categories.filter(Boolean) : [];
    const byLabel = new Map();
    cats.forEach((rawCat) => {
      const value = String(rawCat).trim();
      if (!value || value.toLowerCase() === 'all' || isMcqCategory(value)) return;
      const label = formatMainsPaperLabel(value);
      if (!byLabel.has(label)) {
        byLabel.set(label, { label, value });
      }
    });
    // Ensure GS Paper 1..4 always exist even when `/unified/filters` returns empty
    // or GS codes live only on `Subject.category` (matching web PYQMainsPage).
    ['GS1', 'GS2', 'GS3', 'GS4'].forEach((code) => {
      const label = formatMainsPaperLabel(code);
      if (!byLabel.has(label)) {
        byLabel.set(label, { label, value: code });
      }
    });
    const sorted = Array.from(byLabel.values()).sort((a, b) => {
      const diff = getMainsPaperOrder(a.label) - getMainsPaperOrder(b.label);
      return diff !== 0 ? diff : a.label.localeCompare(b.label);
    });
    return [{ label: 'All', value: 'All' }, ...sorted];
  }, [filtersQ?.data]);

  const activeChip = chips.find((c) => c.value === state.mainsFilter || c.label === state.mainsFilter) || chips[0];
  const activeFilter = activeChip.value;
  const paperTypes = activeFilter && activeFilter !== 'All' ? activeFilter : undefined;

  useEffect(() => {
    setPage(1);
  }, [state.courseId, activeFilter]);

  const mainsQ = useMainsQuestions({ paperTypes, page, limit: 20 });

  const list = useMemo(() => {
    const rows = Array.isArray(mainsQ.data) ? mainsQ.data : [];
    return rows
      .map((r) => normalizePyqQuestion(r, language))
      .filter((item) => item && !isMcqQuestion(item))
      .sort((a, b) => {
        const orderDiff = getMainsPaperOrder(a.category || a.subject) - getMainsPaperOrder(b.category || b.subject);
        if (orderDiff !== 0) return orderDiff;
        return Number(b.year || 0) - Number(a.year || 0);
      });
  }, [mainsQ.data, language]);

  const totalPages = Number(mainsQ.pagination?.pages || 1);

  const open = (item, stage) => {
    const paper = String(item.category || item.subject || 'GS 1')
      .replace(/^GS\s*Paper\s*/i, 'GS ')
      .replace(/^GS(\d)/i, 'GS $1');
    set({
      mainsOpen: true,
      mainsStage: stage,
      mOpenedFromPyq: stage === 'model',
      mPaperSel: paper,
      mQtext: item.q,
      mQuestionId: item.id ?? null,
      mMarks: Number(item.marks) > 0 ? Number(item.marks) : 10,
      mWordLimit: Number(item.words) > 0 ? Number(item.words) : 150,
      mExtract: '',
      mSrc: '',
      mAsset: null,
      mEvalResult: null,
      mEvalId: null,
      mEvalError: null,
      mEvalErrorCode: null,
      mEvalPending: false,
      mUploadSheet: false,
      mModelAnswer: item.explain ? { mainBody: item.explain } : null,
    });
  };

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, marginHorizontal: -18, marginBottom: 16 }}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 2, gap: 8 }}
      >
        {chips.map((c) => {
          const on = activeFilter === c.value;
          return (
            <Chip
              key={c.value}
              label={c.label}
              selected={on}
              onPress={() => set({ mainsFilter: c.value })}
              style={[
                s.mainsChip,
                !on && { backgroundColor: colors.white, borderColor: colors.border },
              ]}
              textStyle={[s.mainsChipText, { color: on ? '#fff' : colors.muted }]}
            />
          );
        })}
      </ScrollView>

      <StateBanner
        loading={mainsQ.loading && !list.length}
        error={mainsQ.error}
        errorCode={mainsQ.errorCode}
        onRetry={mainsQ.refetch}
        onUpgrade={go.openPro}
      />

      {mainsQ.loading && list.length > 0 ? (
        <View style={[s.centerBox, { paddingVertical: 6, marginBottom: 6 }]}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={s.stateText}><Translate>Updating papers…</Translate></Text>
        </View>
      ) : null}

      {!mainsQ.loading && !mainsQ.error && !list.length ? (
        <Card style={s.emptyCard}>
          <Text style={s.emptyTitle}><Translate>No Mains PYQs found</Translate></Text>
          <Text style={s.emptySub}>
            <Translate>{`No Mains previous-year questions are available for ${state.course} yet.`}</Translate>
          </Text>
        </Card>
      ) : null}

      <View style={[{ gap: 13 }, mainsQ.loading && list.length > 0 && { opacity: 0.6 }]}>
        {list.map((q, idx) => {
          const rawPaper = q.category || q.subject;
          const paperLabel = formatMainsPaperLabel(rawPaper);
          const metaLabel = [q.marks ? `${q.marks} marks` : '', q.words ? `${q.words} words` : '']
            .filter(Boolean)
            .join(' · ');
          return (
            <Card key={q.id ?? idx} style={{ padding: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                {paperLabel ? (
                  <Tag
                    label={paperLabel}
                    bg="#F0EAFB"
                    fg={colors.purple}
                    style={{ paddingVertical: 3, paddingHorizontal: 10, borderRadius: 10 }}
                    textStyle={{ fontSize: 11.5 }}
                  />
                ) : null}
                {q.year ? (
                  <Tag
                    label={q.year}
                    bg="#EEF0F4"
                    fg={colors.body}
                    style={{ paddingVertical: 3, paddingHorizontal: 9, borderRadius: 10 }}
                    textStyle={{ fontSize: 11.5 }}
                  />
                ) : null}
                {metaLabel ? <Text style={s.meta}>{metaLabel}</Text> : null}
              </View>
              <Text style={s.mainsQ}>{q.q}</Text>
              <View style={{ flexDirection: 'row', gap: 9, marginTop: 15 }}>
                <Pressable
                  onPress={() => open(q, 'model')}
                  style={({ pressed }) => [s.ghostAction, pressed && { opacity: 0.78 }]}
                >
                  <Icon name="notebook" size={15} color={colors.ink} />
                  <Text style={s.ghostActionText}>{modelLabel}</Text>
                </Pressable>
                <Pressable
                  onPress={() => open(q, 'setup')}
                  style={({ pressed }) => [s.primaryAction, pressed && { opacity: 0.85 }]}
                >
                  <Icon name="edit" size={15} color="#fff" />
                  <Text style={s.primaryActionText}>{evaluateLabel}</Text>
                </Pressable>
              </View>
            </Card>
          );
        })}
      </View>

      {totalPages > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
          <Btn label="Previous" height={42} disabled={page <= 1 || mainsQ.loading} onPress={() => setPage((p) => Math.max(1, p - 1))} style={{ flex: 1, marginRight: 8 }} />
          <Text style={s.pageText}>Page {page} / {totalPages}</Text>
          <Btn label="Next" height={42} disabled={page >= totalPages || mainsQ.loading} onPress={() => setPage((p) => p + 1)} style={{ flex: 1, marginLeft: 8 }} />
        </View>
      ) : null}
    </View>
  );
}

/* --------------------------- Practice filters --------------------------- */
function PracticeFilters() {
  const { state, set, update, go } = useApp();
  const language = state.language || 'en';

  const filtersQ = usePyqFilters({ qtype: 'pre' });
  const subjectsQ = usePyqSubjects({ qtype: 'pre' });
  const topicsQ = usePyqTopics({
    qtype: 'pre',
    ...(state.pSubjectId ? { subjectIds: String(state.pSubjectId) } : {}),
  });
  const suggestionsQ = usePyqSuggestions({ qtype: 'pre', limit: 12 });

  const years = useMemo(() => {
    const raw = filtersQ.data?.years;
    return Array.isArray(raw) ? raw.map(String) : [];
  }, [filtersQ.data]);

  const subjects = useMemo(() => {
    const raw = Array.isArray(subjectsQ.data) ? subjectsQ.data : [];
    return raw.map((sj) => ({
      id: sj.id,
      label: pickLocalizedText(sj.name_en, sj.name_hi, language),
      count: sj.question_count,
    }));
  }, [subjectsQ.data, language]);

  const topics = useMemo(() => {
    const raw = Array.isArray(topicsQ.data) ? topicsQ.data : [];
    return raw.map((tp) => ({
      id: tp.id,
      label: pickLocalizedText(tp.name_en, tp.name_hi, language),
      mergedIds: Array.isArray(tp.mergedIds) && tp.mergedIds.length ? tp.mergedIds : [tp.id],
      subjectId: tp.subject_id,
    }));
  }, [topicsQ.data, language]);

  const suggestions = useMemo(() => {
    const raw = Array.isArray(suggestionsQ.data) ? suggestionsQ.data : [];
    return raw.map((sg, idx) => {
      const palette = SUGGESTION_PALETTES[idx % SUGGESTION_PALETTES.length];
      return {
        id: sg.id,
        badge: (sg.subjectName || state.course || 'HIGH YIELD').toUpperCase(),
        topic: pickLocalizedText(sg.name_en, sg.name_hi, language),
        count: `${sg.question_count ?? 0} Qs`,
        subjectId: sg.subjectId ?? null,
        subjectName: sg.subjectName ?? null,
        badgeBg: palette.bg,
        badgeFg: palette.fg,
      };
    });
  }, [suggestionsQ.data, language, state.course]);

  const parts = [state.pYear, state.pSubject, state.pTopic].filter(Boolean);
  const summary = parts.length ? `Showing PYQs for ${parts.join(' · ')}` : `No filter — showing all ${state.course} PYQs`;
  const label = parts.length ? parts.join(' · ') : (state.pValue || 'All PYQs');

  const rows = [
    {
      key: 'year', kicker: 'YEAR', icon: 'calendar', tileBg: '#FFF0E6', tileFg: colors.accentDark,
      accent: colors.accent, value: state.pYear, placeholder: years.length ? 'Any year' : (filtersQ.loading ? 'Loading years…' : 'No years'),
      chips: years.map((y) => ({ key: y, label: y })),
      onChip: (item) => set({ pYear: state.pYear === item.label ? null : item.label, pOpen: null }),
      isOn: (item) => state.pYear === item.label,
    },
    {
      key: 'subject', kicker: 'SUBJECT', icon: 'book', tileBg: '#EAF0FF', tileFg: colors.blue,
      accent: colors.blue, value: state.pSubject, placeholder: subjects.length ? 'Any subject' : (subjectsQ.loading ? 'Loading subjects…' : 'No subjects'),
      chips: subjects.map((sj) => ({ key: String(sj.id), label: sj.label, raw: sj })),
      onChip: (item) => update((st) => {
        const same = st.pSubjectId === item.raw.id;
        return {
          pOpen: null,
          pSubject: same ? null : item.label,
          pSubjectId: same ? null : item.raw.id,
          pTopic: null,
          pTopicIds: null,
        };
      }),
      isOn: (item) => state.pSubjectId === item.raw.id,
    },
    {
      key: 'topic', kicker: `TOPIC · ${state.pSubject || 'all subjects'}`, icon: 'folder', tileBg: '#E7F6EC', tileFg: colors.green,
      accent: colors.green, value: state.pTopic, placeholder: topics.length ? 'Any topic' : (topicsQ.loading ? 'Loading topics…' : 'No topics'),
      chips: topics.map((tp) => ({ key: String(tp.id), label: tp.label, raw: tp })),
      onChip: (item) => update((st) => {
        const same = st.pTopic === item.label;
        return {
          pOpen: null,
          pTopic: same ? null : item.label,
          pTopicIds: same ? null : item.raw.mergedIds.join(','),
        };
      }),
      isOn: (item) => state.pTopic === item.label,
    },
  ];

  const filterError = filtersQ.error || subjectsQ.error || topicsQ.error;
  const filterErrorCode = filtersQ.errorCode || subjectsQ.errorCode || topicsQ.errorCode;

  return (
    <View>
      <Text style={s.kicker}>BUILD YOUR PRACTICE SET</Text>

      <StateBanner
        loading={false}
        error={filterError}
        errorCode={filterErrorCode}
        onRetry={() => { filtersQ.refetch(); subjectsQ.refetch(); topicsQ.refetch(); }}
        onUpgrade={go.openPro}
      />

      <Card style={{ padding: 16, gap: 12 }}>
        {rows.map((r) => {
          const open = state.pOpen === r.key;
          const border = open || r.value ? r.accent : colors.border;
          return (
            <View key={r.key}>
              <Pressable onPress={() => set({ pOpen: open ? null : r.key })} style={[s.selector, { borderColor: border }]}>
                <View style={[s.selTile, { backgroundColor: r.tileBg }]}>
                  <Icon name={r.icon} size={17} color={r.tileFg} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.selKicker}>{r.kicker}</Text>
                  <Text style={[s.selValue, { color: r.value ? colors.ink : '#A29A8E' }]}>{r.value || r.placeholder}</Text>
                </View>
                <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} color={colors.muted} strokeWidth={2.4} />
              </Pressable>
              {open ? (
                <View style={s.chipWrap}>
                  {r.chips.length ? r.chips.map((c) => (
                    <Chip
                      key={c.key}
                      label={c.label}
                      selected={r.isOn(c)}
                      accent={r.accent}
                      onPress={() => r.onChip(c)}
                      style={[{ borderRadius: 14, paddingVertical: 9, paddingHorizontal: 15 }, !r.isOn(c) && { borderColor: '#E3DDD5' }]}
                    />
                  )) : (
                    <Text style={s.meta}>No options available for {state.course}</Text>
                  )}
                </View>
              ) : null}
            </View>
          );
        })}
      </Card>

      <View style={s.summaryBox}>
        <Icon name="circleCheck" size={17} color={colors.accent} strokeWidth={2.2} />
        <Text style={s.summaryText}>{summary}</Text>
      </View>

      <Btn label="Show PYQs" iconRight="arrowRight" style={{ marginTop: 14 }}
        onPress={() => set({ pStep: 'list', pValue: label, listAns: {} })} />

      <Text style={[s.kicker, { marginTop: 26 }]}>QUICK SUGGESTIONS</Text>
      {suggestionsQ.loading && !suggestions.length ? (
        <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 14 }} />
      ) : suggestionsQ.error && !suggestions.length ? (
        <GateErrorBanner
          error={suggestionsQ.error}
          errorCode={suggestionsQ.errorCode}
          onRetry={suggestionsQ.refetch}
          onUpgrade={go.openPro}
        />
      ) : suggestions.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 11, paddingBottom: 4 }}>
          {suggestions.map((sg) => (
            <Card
              key={sg.id ?? sg.topic}
              onPress={() => set({
                pStep: 'list',
                pYear: null,
                pSubject: sg.subjectName,
                pSubjectId: sg.subjectId,
                pTopic: sg.topic,
                pTopicIds: sg.id ? String(sg.id) : null,
                pValue: sg.topic,
                listAns: {},
              })}
              style={s.suggestion}
            >
              <Tag label={sg.badge} bg={sg.badgeBg} fg={sg.badgeFg} textStyle={{ fontSize: 10, letterSpacing: 0.4 }} />
              <Text style={s.suggestTopic} numberOfLines={2}>{sg.topic}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 9 }}>
                <Text style={[s.suggestCount, { color: sg.badgeFg }]}>{sg.count}</Text>
                <Icon name="arrowRight" size={18} color="#C9C1B6" strokeWidth={2.4} />
              </View>
            </Card>
          ))}
        </ScrollView>
      ) : (
        <Text style={s.emptySub}>No suggestions available for {state.course}.</Text>
      )}
    </View>
  );
}

/* ---------------------------- Question list ---------------------------- */
function QuestionList() {
  const { state, set, update, go } = useApp();
  const language = state.language || 'en';
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [state.courseId, state.pYear, state.pSubjectId, state.pTopicIds]);

  const query = useMemo(() => ({
    qtype: 'pre',
    page,
    limit: 10,
    ...(state.pYear ? { years: String(state.pYear) } : {}),
    ...(state.pSubjectId ? { subjectIds: String(state.pSubjectId) } : {}),
    ...(state.pTopicIds ? { topicIds: String(state.pTopicIds) } : {}),
  }), [page, state.pYear, state.pSubjectId, state.pTopicIds]);

  const questionsQ = usePyqQuestions(query);
  const submitMut = useSubmitPyqAnswer();

  const questions = useMemo(() => {
    const raw = Array.isArray(questionsQ.data) ? questionsQ.data : [];
    return raw.map((item) => normalizePyqQuestion(item, language)).filter(Boolean);
  }, [questionsQ.data, language]);

  const parts = [state.pYear, state.pSubject, state.pTopic].filter(Boolean);
  const label = parts.length ? parts.join(' · ') : (state.pValue || 'All PYQs');
  const totalCount = questionsQ.pagination?.total ?? questions.length;
  const totalPages = questionsQ.pagination?.pages ?? 1;

  const onSelectOption = async (q, key, j) => {
    if (state.listAns[key] !== undefined) return;
    update((st) => ({ listAns: { ...st.listAns, [key]: j } }));
    const answerId = q.answerIds?.[j];
    if (q.id && answerId) {
      const res = await submitMut.mutate({ question_id: q.id, selected_answer: answerId, student_goal_id: null });
      if (!res?.ok) {
        update((st) => {
          const next = { ...st.listAns };
          delete next[key];
          return { listAns: next };
        });
      }
    }
  };

  const practiceSimilar = async (q) => {
    const similar = await fetchSimilarPyqQuestions(q, {
      courseId: state.courseId,
      language,
      fallbackPool: questions,
    });
    set({
      runnerOpen: true,
      runnerMode: 'similar',
      runnerOrigin: q,
      runnerList: similar,
      runnerIdx: 0,
      runnerSel: null,
    });
  };

  return (
    <View>
      <Pressable onPress={() => set({ pStep: 'cat' })} style={s.crumb}>
        <Icon name="arrowLeft" size={15} color={colors.muted} strokeWidth={2.4} />
        <Text style={s.crumbText}>Change filter</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <View style={[s.filterPill, { maxWidth: '72%' }]}>
          <Text style={s.filterPillText} numberOfLines={1}>{label}</Text>
        </View>
        <Text style={s.listCount}>{totalCount} questions</Text>
      </View>

      <StateBanner
        loading={questionsQ.loading && !questions.length}
        error={questionsQ.error || submitMut.error}
        errorCode={questionsQ.errorCode || submitMut.errorCode}
        onRetry={questionsQ.refetch}
        onUpgrade={go.openPro}
      />

      {!questionsQ.loading && !questionsQ.error && !questions.length ? (
        <Card style={s.emptyCard}>
          <Text style={s.emptyTitle}>No questions matched</Text>
          <Text style={s.emptySub}>Try adjusting your filters for {state.course}.</Text>
        </Card>
      ) : null}

      <View style={{ gap: 14 }}>
        {questions.map((q, i) => {
          const ansKey = q.id ?? i;
          return (
            <QuestionCard
              key={ansKey}
              num={(page - 1) * 10 + i + 1}
              q={q.q}
              year={q.year}
              diff={q.diff}
              subject={q.subject}
              options={q.opts}
              correct={q.correct}
              selected={state.listAns[ansKey]}
              onSelect={(j) => onSelectOption(q, ansKey, j)}
              explain={q.explain}
              onSimilar={() => practiceSimilar(q)}
            />
          );
        })}
      </View>

      {totalPages > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
          <Btn label="Previous" height={42} disabled={page <= 1 || questionsQ.loading} onPress={() => setPage((p) => Math.max(1, p - 1))} style={{ flex: 1, marginRight: 8 }} />
          <Text style={s.pageText}>Page {page} / {totalPages}</Text>
          <Btn label="Next" height={42} disabled={page >= totalPages || questionsQ.loading} onPress={() => setPage((p) => p + 1)} style={{ flex: 1, marginLeft: 8 }} />
        </View>
      ) : null}
    </View>
  );
}

/* -------------------------------- Trends -------------------------------- */
function Trends() {
  const { state, set, go } = useApp();
  const language = state.language || 'en';
  const subjectView = state.trendView === 'subject';

  const filtersQ = usePyqFilters({ qtype: 'pre' });
  const subjectsQ = usePyqSubjects({ qtype: 'pre' });

  const yearsList = useMemo(() => {
    const raw = filtersQ.data?.years;
    return Array.isArray(raw) ? raw.map(String) : [];
  }, [filtersQ.data]);

  const subjectOptions = useMemo(() => {
    const raw = Array.isArray(subjectsQ.data) ? subjectsQ.data : [];
    const seen = new Set(['all']);
    const list = [{ id: null, name: 'All' }];
    raw.forEach((sj) => {
      const name = pickLocalizedText(sj.name_en, sj.name_hi, language);
      const norm = String(name || '').trim().toLowerCase();
      if (!norm || seen.has(norm)) return;
      seen.add(norm);
      list.push({ id: sj.id, name });
    });
    return list;
  }, [subjectsQ.data, language]);

  const selectedYear = state.tY?.qby || yearsList[0] || null;

  const trendsQ = usePastTrends({
    ...(selectedYear ? { year: selectedYear } : {}),
    ...(state.tsSubjectId ? { subject_id: state.tsSubjectId } : {}),
  });

  const trends = trendsQ.data || {};
  const subjectDist = Array.isArray(trends.charts?.subjectDistribution) ? trends.charts.subjectDistribution : [];
  const maxSplit = Math.max(1, ...subjectDist.map((r) => Number(r.count || 0)));

  const diffDist = trends.charts?.difficultyDistribution || { easy: 0, medium: 0, hard: 0 };
  const rawDiffSum = Number(diffDist.easy || 0) + Number(diffDist.medium || 0) + Number(diffDist.hard || 0);
  const diffTotal = Math.max(1, rawDiffSum);
  const diffPcts = [
    Math.round((Number(diffDist.easy || 0) / diffTotal) * 100),
    Math.round((Number(diffDist.medium || 0) / diffTotal) * 100),
    Math.round((Number(diffDist.hard || 0) / diffTotal) * 100),
  ];

  const detailed = Array.isArray(trends.detailedAnalysis) ? trends.detailedAnalysis : [];
  const highFreq = Array.isArray(trends.highFrequencyTopics) ? trends.highFrequencyTopics : [];
  const insights = Array.isArray(trends.aiInsights) ? trends.aiInsights : [];
  const rawYears = trends.kpi?.yearsData && typeof trends.kpi.yearsData === 'object'
    ? Object.entries(trends.kpi.yearsData)
        .map(([yr, count]) => ({ year: String(yr), count: Number(count || 0) }))
        .filter((x) => /^\d{4}$/.test(x.year))
        .sort((a, b) => Number(a.year) - Number(b.year))
        .slice(-8)
    : [];
  const maxYearCount = Math.max(1, ...rawYears.map((x) => x.count));

  const insightArrow = (ins, idx) => {
    const body = `${ins?.title || ''} ${ins?.text || ins?.description || ''}`.toLowerCase();
    if (body.includes('drop') || body.includes('declin') || body.includes('down')) return { sym: '↓', color: colors.red };
    if (body.includes('up') || body.includes('rise') || body.includes('high') || body.includes('increas') || idx === 1) return { sym: '↑', color: colors.green };
    return { sym: '→', color: colors.accentDark };
  };

  const dd = (key, current, opts, patch) => ({
    label: current || 'All',
    open: state.ddT === key,
    onToggle: () => set({ ddT: state.ddT === key ? null : key }),
    items: opts,
    onSelect: (o) => set({ ...patch(o), ddT: null }),
  });

  const trendColor = (i) => (i < 2 ? colors.accent : i < 4 ? '#FBA36A' : '#FBC79E');

  return (
    <View>
      <Segmented
        style={{ marginBottom: 16 }}
        height={34}
        value={state.trendView}
        onChange={(k) => set({ trendView: k })}
        items={[{ key: 'year', label: 'Year-wise' }, { key: 'subject', label: 'Subject-wise' }]}
      />

      <StateBanner
        loading={trendsQ.loading && !trendsQ.data}
        error={trendsQ.error || filtersQ.error || subjectsQ.error}
        errorCode={trendsQ.errorCode || filtersQ.errorCode || subjectsQ.errorCode}
        onRetry={() => { trendsQ.refetch(); filtersQ.refetch(); subjectsQ.refetch(); }}
        onUpgrade={go.openPro}
      />

      {!subjectView ? (
        <>
          <Card style={{ padding: 17 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={s.chartTitle}>Course PYQ Overview</Text>
                <Text style={s.chartSub}>
                  {trends.kpi?.totalQuestions ? `${trends.kpi.totalQuestions} questions · ${selectedYear || state.course}` : `${state.course} trends`}
                </Text>
              </View>
              {yearsList.length ? (
                <Dropdown {...dd('qby', selectedYear, yearsList, (o) => ({ tY: { ...state.tY, qby: o } }))} />
              ) : null}
            </View>
            {rawYears.length >= 2 ? (
              <View style={s.yearBarWrap}>
                {rawYears.map((yr) => {
                  const active = String(selectedYear) === yr.year;
                  const h = Math.max(14, Math.round((yr.count / maxYearCount) * 96));
                  return (
                    <View key={yr.year} style={s.yearBarCol}>
                      <View style={[s.yearBar, { height: h, backgroundColor: active ? '#E8590C' : '#FBB889' }]} />
                      <Text style={[s.axisLabel, active && { color: colors.accentDark, fontWeight: '700' }]}>
                        '{yr.year.slice(-2)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
            {highFreq.length ? (
              <View style={{ gap: 10, marginTop: 14 }}>
                {highFreq.slice(0, 5).map((tp, idx) => (
                  <View key={tp.id ?? idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Text style={s.rowName} numberOfLines={1}>{tp.name}</Text>
                    <Bar pct={Math.min(100, Math.round(Number(tp.percentage || 0) * 3))} color={trendColor(idx)} style={{ flex: 1 }} />
                    <Text style={s.rowVal}>{tp.count}</Text>
                  </View>
                ))}
              </View>
            ) : !trendsQ.loading && rawYears.length < 2 ? (
              <Text style={[s.emptySub, { marginTop: 12 }]}>No topic distribution available for {state.course}.</Text>
            ) : null}
          </Card>

          <Card style={{ padding: 17, marginTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <Text style={s.chartTitle2}>Subject split</Text>
            </View>
            <View style={{ gap: 12, marginTop: 15 }}>
              {subjectDist.length ? subjectDist.map((row, i) => (
                <View key={`${row.id ?? row.name ?? 'subj'}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <Text style={s.rowName} numberOfLines={1}>{row.name}</Text>
                  <Bar pct={Math.round((Number(row.count || 0) / maxSplit) * 100)} color={trendColor(i)} style={{ flex: 1 }} />
                  <Text style={[s.rowVal, { color: i < 2 ? colors.accentDark : i < 4 ? colors.accentBrown : colors.faint }]}>{row.count}</Text>
                </View>
              )) : !trendsQ.loading ? (
                <Text style={s.emptySub}>No subject breakdown for {state.course}.</Text>
              ) : null}
            </View>
          </Card>

          <Card style={{ padding: 16, marginTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <Text style={s.miniTitle}>Difficulty</Text>
              {trends.kpi?.avgDiffLabel ? <Text style={s.axisLabel}>Avg: {trends.kpi.avgDiffLabel}</Text> : null}
            </View>
            <View style={s.stacked}>
              {rawDiffSum > 0 ? (
                <>
                  {diffPcts[0] > 0 ? <View style={{ flex: diffPcts[0], backgroundColor: '#7BC98D' }} /> : null}
                  {diffPcts[1] > 0 ? <View style={{ flex: diffPcts[1], backgroundColor: colors.amber }} /> : null}
                  {diffPcts[2] > 0 ? <View style={{ flex: diffPcts[2], backgroundColor: colors.accentDark }} /> : null}
                </>
              ) : (
                <View style={{ flex: 1, backgroundColor: colors.track }} />
              )}
            </View>
            <View style={{ gap: 7, marginTop: 12 }}>
              {[['Easy', diffPcts[0], '#7BC98D'], ['Medium', diffPcts[1], colors.amber], ['Hard', diffPcts[2], colors.accentDark]].map(([l, v, c]) => (
                <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <View style={[s.swatch, { backgroundColor: c }]} />
                  <Text style={s.legendText}>{l}</Text>
                  <Text style={[s.legendText, { marginLeft: 'auto', fontWeight: '700' }]}>{v}%</Text>
                </View>
              ))}
            </View>
          </Card>
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 9, marginBottom: 15 }}>
            <Dropdown
              {...dd(
                'tss',
                state.tsSubject,
                subjectOptions.map((x) => x.name),
                (o) => {
                  const found = subjectOptions.find((x) => x.name === o);
                  return { tsSubject: o, tsSubjectId: found?.id ?? null };
                }
              )}
              align="left"
            />
          </View>
          <Text style={s.kicker}>SUBJECTS · {state.course}</Text>
          <View style={{ gap: 12 }}>
            {detailed.length ? detailed.map((su, idx) => {
              const trendText = String(su.trend || 'steady');
              const tone = trendText.toLowerCase().includes('ris') || trendText.includes('↑')
                ? { bg: colors.greenBg, fg: colors.green }
                : trendText.toLowerCase().includes('fall') || trendText.includes('↓')
                ? { bg: colors.redBg, fg: colors.red }
                : { bg: '#EEF0F4', fg: '#5a5f6b' };
              return (
                <Card key={`${su.id ?? su.name ?? 'subj'}-${idx}`} style={{ paddingVertical: 15, paddingHorizontal: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.chartTitle2}>{su.name}</Text>
                      <Text style={s.chartSub}>Difficulty · {su.difficulty || 'Mixed'} {su.avgYear ? `· Avg yr ${su.avgYear}` : ''}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={s.statCount}>{su.questions ?? 0}</Text>
                      <Text style={s.axisLabel}>questions</Text>
                    </View>
                    <Tag label={trendText} bg={tone.bg} fg={tone.fg} textStyle={{ fontSize: 11 }} />
                  </View>
                </Card>
              );
            }) : !trendsQ.loading ? (
              <Card style={s.emptyCard}>
                <Text style={s.emptySub}>No subject analysis available for {state.course}.</Text>
              </Card>
            ) : null}
          </View>
        </>
      )}

      {insights.length ? (
        <LinearGradient colors={['#FFF6EF', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.insightCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="bulb" size={17} color={colors.accentDark} />
            <Text style={s.insightHead}>Insights</Text>
          </View>
          <View style={{ gap: 11, marginTop: 13 }}>
            {insights.map((ins, idx) => {
              const arrow = insightArrow(ins, idx);
              return (
                <View key={`${ins.title ?? 'ins'}-${idx}`} style={{ flexDirection: 'row', gap: 9 }}>
                  <Text style={{ color: arrow.color, fontWeight: '900' }}>{arrow.sym}</Text>
                  <Text style={s.insightText}>
                    {ins.title ? <Text style={{ fontWeight: '700' }}>{ins.title}: </Text> : null}
                    {ins.text || ins.description || ''}
                  </Text>
                </View>
              );
            })}
          </View>
        </LinearGradient>
      ) : null}
    </View>
  );
}

/* --------------------------- Error notes vault --------------------------- */
function Vault() {
  const { state, go } = useApp();
  const language = state.language || 'en';
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [state.courseId]);

  const notesQ = useErrorNotes({ limit: 20, page, type: 'pyq' });

  const notes = useMemo(() => {
    const raw = extractList(notesQ.data, 'rows', 'questions');
    return raw.map((item) => normalizeErrorNoteItem(item, language)).filter(Boolean);
  }, [notesQ.data, language]);

  const notesTotal = Number(notesQ.pagination?.total ?? notes.length);
  const totalPages = Math.max(1, Number(notesQ.pagination?.pages ?? Math.ceil(notesTotal / 20)));
  const progressPct = notesTotal > 0 ? Math.min(100, Math.round((notes.length / notesTotal) * 100)) : 100;

  return (
    <View>
      <LinearGradient colors={['#2b2f3a', colors.ink]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.vaultHero}>
        <View style={s.vaultIcon}><Icon name="alertTriangle" size={26} color={colors.accent} /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.vaultCount}>{notesTotal} {notesTotal === 1 ? 'mistake' : 'mistakes'}</Text>
          <Text style={s.vaultSub}>{state.course} · saved automatically from wrong attempts</Text>
          <Bar pct={progressPct} height={6} color={colors.accent} track="rgba(255,255,255,0.18)" style={{ marginTop: 10 }} />
        </View>
      </LinearGradient>

      <Text style={[s.kicker, { marginTop: 18 }]}>REVIEW YOUR MISTAKES</Text>

      <StateBanner
        loading={notesQ.loading && !notes.length}
        error={notesQ.error}
        errorCode={notesQ.errorCode}
        onRetry={notesQ.refetch}
        onUpgrade={go.openPro}
      />

      {!notesQ.loading && !notesQ.error && !notes.length ? (
        <Card style={s.emptyCard}>
          <Text style={s.emptyTitle}>No mistakes recorded yet</Text>
          <Text style={s.emptySub}>Incorrect PYQ attempts in {state.course} will appear here for revision.</Text>
        </Card>
      ) : null}

      <View style={{ gap: 14 }}>
        {notes.map((q, i) => (
          <Card key={q.logId ?? q.id ?? i} style={{ padding: 16, borderLeftWidth: 4, borderLeftColor: colors.red }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              {q.year ? <Tag label={q.year} bg="#EEF0F4" fg={colors.body} /> : null}
              <Tag label={q.diff} bg={diffTone(q.diff).bg} fg={diffTone(q.diff).fg} />
              {q.subject ? (
                <View style={{ marginLeft: 'auto' }}>
                  <Tag label={q.subject} bg={colors.cream} fg={colors.muted} textStyle={{ fontWeight: '600', fontSize: 11 }} />
                </View>
              ) : null}
            </View>
            <Text style={s.vaultQ}>{q.q}</Text>

            <View style={{ gap: 9, marginTop: 14 }}>
              {q.opts.map((t, j) => {
                const isC = j === q.correct, isY = j === q.your;
                const box = isC
                  ? { borderColor: colors.green, backgroundColor: colors.greenBg2 }
                  : isY
                  ? { borderColor: colors.red, backgroundColor: colors.redBg }
                  : { borderColor: colors.track, backgroundColor: colors.white, opacity: 0.55 };
                const letter = isC
                  ? { backgroundColor: colors.green, color: '#fff' }
                  : isY
                  ? { backgroundColor: colors.red, color: '#fff' }
                  : { backgroundColor: colors.cream, color: colors.faint };
                return (
                  <View key={j} style={[s.vaultOption, box]}>
                    <View style={[s.vaultLetter, { backgroundColor: letter.backgroundColor }]}>
                      <Text style={{ color: letter.color, fontWeight: '700', fontSize: 13 }}>{LETTERS[j]}</Text>
                    </View>
                    <Text style={s.vaultOptionText}>{t}</Text>
                    {isC ? <Icon name="check" size={18} color={colors.green} strokeWidth={3} /> : null}
                    {isY && !isC ? <Icon name="close" size={18} color={colors.red} strokeWidth={3} /> : null}
                  </View>
                );
              })}
            </View>

            {q.opts.length ? (
              <View style={{ flexDirection: 'row', gap: 9, marginTop: 14 }}>
                <View style={[s.answerBox, { backgroundColor: colors.greenBg2 }]}>
                  <Text style={[s.answerLabel, { color: colors.green }]}>CORRECT ANSWER</Text>
                  <Text style={s.answerText}>{LETTERS[q.correct]}. {q.opts[q.correct] || ''}</Text>
                </View>
                <View style={[s.answerBox, { backgroundColor: colors.redBg }]}>
                  <Text style={[s.answerLabel, { color: colors.red }]}>YOUR ANSWER</Text>
                  <Text style={s.answerText}>{LETTERS[q.your]}. {q.opts[q.your] || ''}</Text>
                </View>
              </View>
            ) : null}

            {q.explain ? (
              <>
                <Text style={s.explainLabel}>EXPLANATION</Text>
                <Text style={s.explainText}>{q.explain}</Text>
              </>
            ) : null}

            <Pressable onPress={() => go.openChat(`Explain: ${q.topic || q.subject}`)} style={s.learnBtn}>
              <Icon name="message" size={16} color={colors.accent} />
              <Text style={s.learnText}>Learn more about this topic</Text>
            </Pressable>
          </Card>
        ))}
      </View>

      {totalPages > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
          <Btn label="Previous" height={42} disabled={page <= 1 || notesQ.loading} onPress={() => setPage((p) => Math.max(1, p - 1))} style={{ flex: 1, marginRight: 8 }} />
          <Text style={s.pageText}>Page {page} / {totalPages}</Text>
          <Btn label="Next" height={42} disabled={page >= totalPages || notesQ.loading} onPress={() => setPage((p) => p + 1)} style={{ flex: 1, marginLeft: 8 }} />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  head: {
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, borderWidth: 1.5, borderColor: colors.borderSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  subtitle: { fontSize: 12.5, color: colors.muted, fontWeight: '500' },
  freeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 10,
    borderRadius: 13, backgroundColor: colors.accentTint,
  },
  freeText: { color: colors.accentDark, fontSize: 12, fontWeight: '700' },
  kicker: { fontSize: 12, color: colors.muted, fontWeight: '700', letterSpacing: 0.6, marginBottom: 12, marginHorizontal: 2 },
  centerBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 18 },
  stateText: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  emptyCard: { padding: 20, alignItems: 'center', gap: 4 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  emptySub: { fontSize: 13, color: colors.muted, textAlign: 'center', lineHeight: 19 },
  selector: {
    flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 13, paddingHorizontal: 14,
    borderRadius: 14, borderWidth: 1.6, backgroundColor: '#FBFAF8',
  },
  selTile: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  selKicker: { fontSize: 11, color: '#A29A8E', fontWeight: '700', letterSpacing: 0.4 },
  selValue: { fontSize: 15, fontWeight: '600', marginTop: 1 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 11, marginHorizontal: 2 },
  summaryBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, paddingVertical: 13, paddingHorizontal: 15,
    borderRadius: 15, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line,
  },
  summaryText: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.body, lineHeight: 18 },
  suggestion: { width: 168, padding: 14 },
  suggestTopic: { fontSize: 15.5, fontWeight: '700', letterSpacing: -0.2, lineHeight: 20, marginTop: 10, color: colors.ink },
  suggestCount: { fontSize: 13, fontWeight: '700' },
  crumb: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12, alignSelf: 'flex-start' },
  crumbText: { fontSize: 13.5, fontWeight: '600', color: colors.muted },
  filterPill: { paddingVertical: 5, paddingHorizontal: 13, borderRadius: 16, backgroundColor: colors.accent },
  filterPillText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  listCount: { fontSize: 13, color: colors.muted, fontWeight: '500' },
  meta: { marginLeft: 'auto', fontSize: 12, color: colors.muted, fontWeight: '600' },
  pageText: { fontSize: 12.5, color: colors.muted, fontWeight: '600' },
  yearBarWrap: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8,
    height: 126, paddingTop: 10, paddingHorizontal: 4, marginTop: 12,
  },
  yearBarCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  yearBar: { width: '100%', maxWidth: 28, borderTopLeftRadius: 7, borderTopRightRadius: 7 },
  mainsChip: { paddingVertical: 8, paddingHorizontal: 15, borderRadius: 16, borderWidth: 1.6 },
  mainsChipText: { fontSize: 13, fontWeight: '600' },
  mainsQ: { fontSize: 15.5, fontWeight: '500', lineHeight: 23, marginTop: 12, color: colors.ink },
  ghostAction: {
    flex: 1, height: 44, borderRadius: 24, borderWidth: 1.6, borderColor: colors.borderWarm,
    backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  ghostActionText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  primaryAction: {
    flex: 1, height: 44, borderRadius: 24, backgroundColor: colors.accent,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  primaryActionText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  chartTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  chartTitle2: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  chartSub: { fontSize: 12.5, color: colors.muted, fontWeight: '500', marginTop: 3 },
  axisLabel: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  rowName: { fontSize: 13.5, fontWeight: '500', width: 96, flexShrink: 1, color: colors.ink },
  rowVal: { fontSize: 13, fontWeight: '700', minWidth: 38, textAlign: 'right' },
  miniTitle: { fontSize: 14.5, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  stacked: { flexDirection: 'row', height: 12, borderRadius: 7, overflow: 'hidden', marginTop: 14 },
  swatch: { width: 9, height: 9, borderRadius: 3 },
  legendText: { fontSize: 12, fontWeight: '500', color: '#5a5f6b' },
  statCount: { fontSize: 18, fontWeight: '700', color: colors.accentDark },
  insightCard: { padding: 17, marginTop: 14, borderRadius: radius.xxl, borderWidth: 1.5, borderColor: '#FBD9C4' },
  insightHead: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  insightText: { flex: 1, fontSize: 13, lineHeight: 20, color: '#5a4a3a' },
  vaultHero: { borderRadius: radius.xxl, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 16 },
  vaultIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  vaultCount: { fontSize: 22, fontWeight: '700', color: '#fff' },
  vaultSub: { fontSize: 13, color: 'rgba(255,255,255,0.75)', fontWeight: '500', marginTop: 2 },
  vaultQ: { fontSize: 15.5, fontWeight: '500', lineHeight: 22, marginTop: 12, color: colors.ink },
  vaultOption: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: 14, borderWidth: 2 },
  vaultLetter: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  vaultOptionText: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 18, color: colors.ink },
  answerBox: { flex: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 13 },
  answerLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  answerText: { fontSize: 13, fontWeight: '600', color: colors.ink, marginTop: 3, lineHeight: 17 },
  explainLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.6, marginTop: 14 },
  explainText: { fontSize: 13.5, lineHeight: 21, color: colors.body, marginTop: 5 },
  learnBtn: {
    marginTop: 14, height: 46, borderRadius: 24, backgroundColor: colors.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  learnText: { color: '#fff', fontSize: 13.5, fontWeight: '600' },
});
