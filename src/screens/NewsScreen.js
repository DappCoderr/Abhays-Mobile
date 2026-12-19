import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator, Share, Linking, Alert } from 'react-native';
import { colors, shadow } from '../theme';
import { Card, Tag, Chip, GateErrorBanner } from '../components/ui';
import Icon from '../components/Icon';
import { useApp } from '../context/AppContext';
import { newsApi } from '../api/services/news';
import { useCurrentAffairs, useNewsBookmarks, useNewsFeed, useRecordCurrentAffairsRead, useToggleNewsBookmark } from '../hooks/useNews';
import { useGenerateNewsMcqs } from '../hooks/useAi';
import NewsArticleBody from '../components/NewsArticleBody';
import { buildNewsMcqPayload, normalizeNewsArticle } from '../utils/newsNormalizer';

const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SOURCES = [
  ['All', 'ALL'],
  ['The Hindu', 'THE_HINDU'],
  ['Indian Express', 'INDIAN_EXPRESS'],
  ['Rajasthan News', 'RAJ_NEWS'],
];

function pad2(n) { return String(n).padStart(2, '0'); }

export default function NewsScreen() {
  const { state, set, update, go } = useApp();
  const language = state.language || 'en';
  const now = useMemo(() => new Date(), []);
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState(now.getDate());
  const [savedOnly, setSavedOnly] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const toggleExpand = (id) => setExpandedId((prev) => (prev === id ? null : id));

  const dateYMD = `${calYear}-${pad2(calMonth + 1)}-${pad2(selectedDay)}`;
  const feedQ = useNewsFeed({ date: dateYMD }, { enabled: !savedOnly });
  const bookmarksQ = useNewsBookmarks(undefined, { enabled: savedOnly });
  const caQ = useCurrentAffairs(state.courseId ? { course_id: state.courseId } : undefined);
  const toggleMut = useToggleNewsBookmark();
  const mcqMut = useGenerateNewsMcqs();
  const readCaMut = useRecordCurrentAffairsRead();

  const articles = useMemo(() => {
    const src = savedOnly ? bookmarksQ.data : feedQ.data;
    const raw = src?.articles || src?.bookmarks || src?.rows || src;
    if (!Array.isArray(raw)) return [];
    return raw.map((a) => normalizeNewsArticle(a, language));
  }, [savedOnly, bookmarksQ.data, feedQ.data, language]);

  const filtered = useMemo(() => {
    const srcCode = SOURCES.find(([label]) => label === state.newsSource)?.[1] || 'ALL';
    const matches = articles.filter((a) => {
      const catOk = state.newsCat === 'All' || a.gs === state.newsCat || a.cat === state.newsCat;
      if (!catOk) return false;
      if (srcCode === 'ALL') return true;

      const raw = a.raw || {};
      const srcLower = String(a.source || '').toLowerCase();
      if (srcCode === 'THE_HINDU') {
        const scoreOk = raw.upsc_relevance_score == null || Number(raw.upsc_relevance_score) >= 60;
        return (srcLower.includes('hindu') || a.sourceKey.includes('THE_HINDU')) && scoreOk;
      }
      if (srcCode === 'INDIAN_EXPRESS') {
        const scoreOk = raw.upsc_relevance_score == null || Number(raw.upsc_relevance_score) >= 60;
        return (srcLower.includes('express') || a.sourceKey.includes('INDIAN_EXPRESS')) && scoreOk;
      }
      if (srcCode === 'RAJ_NEWS') {
        const scoreOk = raw.ras_relevance_score == null || Number(raw.ras_relevance_score) >= 60;
        const isRaj = srcLower.includes('raj') || srcLower.includes('patrika') || srcLower.includes('bhaskar') || a.sourceKey.includes('RAJ_NEWS');
        return isRaj && scoreOk;
      }
      return a.sourceKey.includes(srcCode) || srcLower.includes(state.newsSource.toLowerCase());
    });

    const isRas = String(state.activeCourse?.slug || state.course || '').toLowerCase().includes('ras');
    return [...matches].sort((a, b) => {
      const ra = a.raw || {};
      const rb = b.raw || {};
      const scoreA = srcCode === 'RAJ_NEWS'
        ? Number(ra.ras_relevance_score || 0)
        : isRas
        ? Math.max(Number(ra.ras_relevance_score || 0), Number(ra.upsc_relevance_score || 0))
        : Number(ra.upsc_relevance_score || 0);
      const scoreB = srcCode === 'RAJ_NEWS'
        ? Number(rb.ras_relevance_score || 0)
        : isRas
        ? Math.max(Number(rb.ras_relevance_score || 0), Number(rb.upsc_relevance_score || 0))
        : Number(rb.upsc_relevance_score || 0);
      return scoreB - scoreA;
    });
  }, [articles, state.newsCat, state.newsSource, state.activeCourse, state.course]);

  const compilations = useMemo(() => {
    const raw = caQ.data?.items || caQ.data?.rows || caQ.data;
    return Array.isArray(raw) ? raw : [];
  }, [caQ.data]);

  const toggleSave = async (art) => {
    const prevVal = art.id in state.newsSaved ? state.newsSaved[art.id] : art.bookmarked;
    update((st) => ({ newsSaved: { ...st.newsSaved, [art.id]: !prevVal } }));
    const res = await toggleMut.mutate({ id: art.id });
    if (!res?.ok) {
      update((st) => ({ newsSaved: { ...st.newsSaved, [art.id]: prevVal } }));
    }
  };

  const onShareArticle = async (art) => {
    try {
      await Share.share({
        title: art.title,
        message: `${art.title}\n\n${art.summary}\n\n— The Abhyas`,
      });
    } catch {}
  };

  const onPracticeNewsMcqs = async () => {
    if (!filtered.length) {
      Alert.alert('No articles', 'Load articles for a date first to generate Today’s MCQs.');
      return;
    }
    const articlePayload = buildNewsMcqPayload(filtered);
    if (!articlePayload.length) {
      Alert.alert('No articles', 'Load articles for a date first to generate Today’s MCQs.');
      return;
    }
    const res = await mcqMut.mutate({
      articles: articlePayload,
      count: 5,
      difficulty: 'hard',
      newsDate: dateYMD,
    });
    if (!res.ok) return;
    const qs = (res.data?.questions || []).slice(0, 5);
    if (!qs.length) {
      Alert.alert('No questions generated', 'Try another date with more articles.');
      return;
    }
    set({
      runnerOpen: true,
      runnerMode: 'news',
      runnerOrigin: null,
      runnerList: qs,
      runnerIdx: 0,
      runnerSel: null,
    });
  };

  const onOpenPdf = async (ca) => {
    const id = Number(ca?.id);
    if (!Number.isInteger(id) || id <= 0) return;
    await readCaMut.mutate({ id });
    const url = newsApi.getCurrentAffairsFileUrl(id);
    if (!/^https:\/\//i.test(url)) {
      Alert.alert('Unavailable', 'This document cannot be opened securely.');
      return;
    }
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Current Affairs PDF', 'Could not open this PDF on your device.');
    }
  };

  const shiftMonth = (delta) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
    setSelectedDay(1);
  };

  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const leadingBlanks = (new Date(calYear, calMonth, 1).getDay() + 6) % 7;
  const calWeeks = useMemo(() => {
    const cells = [
      ...Array.from({ length: leadingBlanks }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [leadingBlanks, daysInMonth]);
  const isToday = calYear === now.getFullYear() && calMonth === now.getMonth() && selectedDay === now.getDate();
  const dateStr = `${isToday ? 'Today, ' : ''}${selectedDay} ${MONTHS[calMonth].slice(0, 3)} ${calYear}`;
  const activeQuery = savedOnly ? bookmarksQ : feedQ;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
      {/* date picker + bookmarks toggle */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Pressable onPress={() => set({ newsCalOpen: !state.newsCalOpen })} hitSlop={6} accessibilityRole="button" accessibilityLabel="Pick news date" style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flexShrink: 1, minWidth: 0 }}>
          <View style={[s.tile44, { backgroundColor: colors.accentTint }]}>
            <Icon name="calendar" size={21} color={colors.accentDark} strokeWidth={2.1} />
          </View>
          <View style={{ flexShrink: 1, minWidth: 0 }}>
            <Text style={s.kicker} numberOfLines={1}>{savedOnly ? 'Saved articles' : 'Date'}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 }}>
              <Text style={s.dateText} numberOfLines={1}>{savedOnly ? 'Bookmarks' : dateStr}</Text>
              <Icon name={state.newsCalOpen ? 'chevronUp' : 'chevronDown'} size={16} color={colors.ink} strokeWidth={2.6} />
            </View>
          </View>
        </Pressable>
        <Pressable
          onPress={() => setSavedOnly((v) => !v)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={savedOnly ? 'Show all articles' : 'Show bookmarked articles'}
          accessibilityState={{ selected: savedOnly }}
          style={[s.iconBtn, savedOnly && { backgroundColor: colors.accentTint, borderColor: colors.accent }]}
        >
          <Icon name="bookmark" size={19} color={savedOnly ? colors.accent : colors.ink} fill={savedOnly ? colors.accent : 'none'} />
        </Pressable>
      </View>

      {/* MCQ banner */}
      <View style={s.mcqBanner}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.mcqTitle} numberOfLines={1}>Today's MCQs</Text>
          <Text style={s.mcqSub} numberOfLines={2}>{filtered.length} articles · generate practice quiz</Text>
        </View>
        <Pressable
          onPress={onPracticeNewsMcqs}
          disabled={mcqMut.loading}
          accessibilityRole="button"
          style={[s.mcqBtn, mcqMut.loading && { opacity: 0.7 }]}
        >
          <Text style={s.mcqBtnText}>{mcqMut.loading ? 'Generating…' : 'Practice Now'}</Text>
        </Pressable>
      </View>

      <GateErrorBanner
        error={mcqMut.error || activeQuery.error || toggleMut.error || caQ.error}
        errorCode={mcqMut.errorCode || activeQuery.errorCode}
        onUpgrade={go.openPro}
      />

      {/* source chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18, marginTop: 14 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 9, paddingBottom: 2 }}>
        {SOURCES.map(([label]) => {
          const active = state.newsSource === label;
          return (
            <Chip
              key={label}
              label={label}
              selected={active}
              onPress={() => set({ newsSource: label })}
              style={[{ paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20 }, !active && { borderColor: '#E7E2DC' }]}
              textStyle={{ fontSize: 13.5, color: active ? '#fff' : '#8a8f99' }}
            />
          );
        })}
      </ScrollView>

      {activeQuery.loading && !filtered.length ? (
        <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 24 }} />
      ) : null}

      {!activeQuery.loading && !activeQuery.error && !filtered.length ? (
        <Card style={{ padding: 20, marginTop: 18, alignItems: 'center' }}>
          <Text style={s.compTitle}>{savedOnly ? 'No bookmarked articles' : `No news articles for ${dateStr}`}</Text>
          <Text style={[s.compSub, { marginTop: 4 }]}>Try choosing another date or source filter.</Text>
        </Card>
      ) : null}

      {/* article list */}
      <View style={{ gap: 15, marginTop: 18 }}>
        {filtered.map((a) => {
          const saved = a.id in state.newsSaved ? Boolean(state.newsSaved[a.id]) : a.bookmarked;
          const isExpanded = expandedId === a.id;
          return (
            <Card key={a.id} style={{ padding: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Tag label={a.gs} bg="#EAF0FF" fg={colors.blue} style={{ paddingVertical: 4, paddingHorizontal: 11, borderRadius: 11 }} textStyle={{ fontSize: 12 }} />
                <Tag label={a.cat} bg={a.bg} fg={a.color} style={{ paddingVertical: 4, paddingHorizontal: 11, borderRadius: 11 }} textStyle={{ fontSize: 12 }} />
                {a.raw?.locked ? (
                  <Pressable onPress={go.openPro} style={s.lockBadge}>
                    <Icon name="lock" size={12} color={colors.blue} strokeWidth={2.4} />
                    <Text style={s.lockText}>Upgrade</Text>
                  </Pressable>
                ) : (
                  <Text style={[s.prio, { color: a.priority === 'High' ? colors.red : colors.accentDark }]}>
                    {a.priority} Priority
                  </Text>
                )}
              </View>

              <Pressable onPress={() => toggleExpand(a.id)}>
                <Text style={s.artTitle}>{a.title}</Text>
              </Pressable>

              {a.summary ? (
                <Text style={s.summaryPreview} numberOfLines={3}>{a.summary}</Text>
              ) : null}

              <View style={s.actions}>
                <Text style={s.sourceMeta} numberOfLines={1}>{a.source}</Text>
                <Pressable hitSlop={10} onPress={() => toggleSave(a)} accessibilityRole="button" accessibilityLabel={`Save ${a.title}`}>
                  <Icon name="bookmark" size={19} color={saved ? colors.accent : colors.muted} fill={saved ? colors.accent : 'none'} />
                </Pressable>
                <Pressable hitSlop={10} onPress={() => onShareArticle(a)} accessibilityRole="button" accessibilityLabel="Share article">
                  <Icon name="share" size={19} color={colors.muted} />
                </Pressable>
                <Pressable onPress={() => toggleExpand(a.id)} hitSlop={6} accessibilityRole="button" style={s.moreBtn}>
                  <Text style={s.moreText}>{isExpanded ? 'Less' : 'More'}</Text>
                  <Icon name={isExpanded ? 'chevronUp' : 'chevronDown'} size={15} color={colors.accentDark} strokeWidth={2.5} />
                </Pressable>
              </View>

              {isExpanded ? (
                <View style={s.expandedWrap}>
                  <NewsArticleBody article={a} />
                  <Pressable onPress={() => go.openChat(`Explain: ${a.title}`)} style={s.askInlineBtn}>
                    <Icon name="message" size={16} color={colors.accent} />
                    <Text style={s.askInlineText}>Ask AI about this story</Text>
                  </Pressable>
                </View>
              ) : null}
            </Card>
          );
        })}
      </View>

      {compilations.map((ca) => (
        <Card key={ca.id} onPress={() => onOpenPdf(ca)} style={s.compilation}>
          <View style={[s.tile44, { backgroundColor: '#F0EAFB' }]}>
            <Icon name="notebook" size={23} color={colors.purple} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.compTitle}>{ca.title || 'Monthly compilation'}</Text>
            <Text style={s.compSub}>{ca.month || 'Current Affairs'} · PDF</Text>
          </View>
          <Icon name="chevronRight" size={19} color="#C9C1B6" strokeWidth={2.6} />
        </Card>
      ))}
      </ScrollView>

      {state.newsCalOpen ? (
        <>
          <Pressable onPress={() => set({ newsCalOpen: false })} style={s.calBackdrop} />
          <Card style={s.cal}>
            <View style={s.calHead}>
              <Pressable onPress={() => shiftMonth(-1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Previous month" style={s.calNav}>
                <Icon name="chevronLeft" size={16} color={colors.ink} strokeWidth={2.6} />
              </Pressable>
              <Text style={s.calMonth}>{MONTHS[calMonth]} {calYear}</Text>
              <Pressable onPress={() => shiftMonth(1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Next month" style={s.calNav}>
                <Icon name="chevronRight" size={16} color={colors.ink} strokeWidth={2.6} />
              </Pressable>
            </View>
            <View style={s.calRow}>
              {DOW.map((d) => <Text key={d} style={s.calDow}>{d}</Text>)}
            </View>
            {calWeeks.map((week, wIdx) => (
              <View key={`wk-${wIdx}`} style={s.calRow}>
                {week.map((d, cIdx) => {
                  if (!d) return <View key={`blank-${wIdx}-${cIdx}`} style={s.calCell} />;
                  const sel = d === selectedDay;
                  return (
                    <Pressable
                      key={d}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sel }}
                      onPress={() => { setSelectedDay(d); setSavedOnly(false); set({ newsCalOpen: false }); }}
                      style={[s.calCell, sel && { backgroundColor: colors.accent }]}
                    >
                      <Text style={[s.calDay, sel && { color: '#fff', fontWeight: '800' }]}>{d}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  tile44: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  dateText: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  iconBtn: {
    width: 42, height: 42, borderRadius: 13, borderWidth: 1.5, borderColor: colors.borderSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  calBackdrop: { ...StyleSheet.absoluteFillObject, zIndex: 25 },
  cal: {
    position: 'absolute', left: 18, right: 18, top: 68, zIndex: 30, elevation: 14,
    padding: 16, borderRadius: 18, borderColor: colors.borderSoft, ...shadow.sheet,
  },
  calHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  calNav: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  calMonth: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  calRow: { flexDirection: 'row', alignItems: 'center' },
  calDow: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: '#b0b4bc', marginBottom: 6 },
  calCell: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  calDay: { fontSize: 13.5, fontWeight: '600', color: colors.ink },
  mcqBanner: {
    marginTop: 16, borderRadius: 18, borderWidth: 1.5, borderColor: '#FBE4D0',
    backgroundColor: '#FFF8F3', paddingVertical: 15, paddingHorizontal: 16,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  mcqTitle: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3, color: colors.accentDark },
  mcqSub: { fontSize: 13, color: '#8a5a2a', fontWeight: '500', marginTop: 2 },
  mcqBtn: {
    flexShrink: 0, paddingHorizontal: 16, minHeight: 46, borderRadius: 24, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  mcqBtnText: { color: '#fff', fontSize: 14.5, fontWeight: '700' },
  board: { fontSize: 12.5, fontWeight: '700', color: colors.purple, letterSpacing: 0.3 },
  lockBadge: {
    marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingVertical: 4, paddingHorizontal: 11, borderRadius: 13, backgroundColor: '#EAF0FF',
  },
  lockText: { fontSize: 12, fontWeight: '700', color: colors.blue },
  prio: { marginLeft: 'auto', fontSize: 12.5, fontWeight: '700' },
  artTitle: { fontSize: 17.5, fontWeight: '700', letterSpacing: -0.3, lineHeight: 24, marginTop: 11, color: colors.ink },
  summaryPreview: { fontSize: 14, color: colors.body, lineHeight: 21, marginTop: 8 },
  sourceMeta: { flex: 1, flexShrink: 1, fontSize: 12.5, fontWeight: '600', color: colors.muted },
  actions: {
    flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  moreBtn: {
    flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 8, paddingHorizontal: 13,
    borderRadius: 16, backgroundColor: colors.accentTint,
  },
  moreText: { color: colors.accentDark, fontSize: 13, fontWeight: '700' },
  expandedWrap: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  askInlineBtn: {
    marginTop: 16, height: 46, borderRadius: 24, backgroundColor: colors.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  askInlineText: { color: '#fff', fontSize: 13.5, fontWeight: '600' },
  compilation: { marginTop: 16, paddingVertical: 15, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 13 },
  compTitle: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  compSub: { fontSize: 12, color: colors.muted, fontWeight: '500', marginTop: 1 },
});
