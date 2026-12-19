import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, StyleSheet, ActivityIndicator } from 'react-native';
import { colors, radius } from '../theme';
import { Card, Tag, Chip, ErrorNote, GateErrorBanner } from '../components/ui';
import Icon from '../components/Icon';
import Translate from '../components/Translate';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import {
  extractTestList,
  formatAccuracyPct,
  normalizeTestItem,
  TEST_CATEGORY_META,
  TEST_FILTER_OPTIONS,
} from '../api/mappers/tests';
import { useAvailableTests, useCustomTests, useTestStats } from '../hooks/useTests';

const FILTERS = TEST_FILTER_OPTIONS;
const CAT_TONE = TEST_CATEGORY_META;

export default function TestsScreen() {
  const { state, set, go } = useApp();
  const { language, toggleLanguage } = useLanguage();
  const [search, setSearch] = useState('');

  const statsQ = useTestStats({ testSource: 1 });
  const sysQ = useAvailableTests({ testSource: 1, limit: 50, page: 1 });
  const customQ = useCustomTests();

  const sysList = useMemo(
    () => extractTestList(sysQ.data).map((t) => normalizeTestItem(t, false, language)),
    [sysQ.data, language],
  );

  const customList = useMemo(() => {
    const fromApi = extractTestList(customQ.data).map((t) => normalizeTestItem(t, true, language));
    const localSelf = (state.selfTests || []).map((t) => normalizeTestItem(t, true, language));
    const seen = new Set(fromApi.map((x) => String(x.id)));
    return [...localSelf.filter((x) => !seen.has(String(x.id))), ...fromApi];
  }, [customQ.data, state.selfTests, language]);

  const list = useMemo(() => {
    const combined = [...customList, ...sysList];
    const q = search.trim().toLowerCase();
    const filtered = combined.filter((t) => {
      if (state.testFilter !== 'All' && CAT_TONE[t.cat]?.label !== state.testFilter) return false;
      if (q && !`${t.name} ${t.topic || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const sorted = [...filtered];
    if (state.testSort === 'Attempts') {
      sorted.sort((a, b) => (b.attempts || 0) - (a.attempts || 0));
    } else if (state.testSort === 'Type') {
      sorted.sort((a, b) => (CAT_TONE[a.cat]?.label || '').localeCompare(CAT_TONE[b.cat]?.label || ''));
    } else {
      sorted.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    }
    return sorted;
  }, [customList, sysList, state.testFilter, state.testSort, search]);

  const statsData = statsQ.data || {};
  const attemptedVal = String(statsData.totalUniqueTestsAttempted ?? statsData.completedTests ?? 0);
  const accVal = formatAccuracyPct(statsData.averageBestScorePercentage ?? statsData.averageScore);
  const totalVal = String(statsData.totalAvailableTests ?? statsData.availableTests ?? sysList.length);

  const openTest = (t) =>
    set({
      testOpen: true,
      testStage: 'guide',
      curTestId: t.id,
      curTestType: t.isCustom ? 'custom' : 'admin',
      curTestItem: t,
      curAttemptId: t.attemptId || null,
      curSubmitResults: null,
      curTestQuestions: null,
      tIdx: 0,
      tAns: {},
      tMark: {},
      tTranslated: false,
    });

  const openReport = (t) =>
    set({
      testOpen: true,
      testStage: 'report',
      curTestId: t.id,
      curTestType: t.isCustom ? 'custom' : 'admin',
      curTestItem: t,
      curAttemptId: t.attemptId || null,
      curSubmitResults: null,
      curTestQuestions: null,
    });

  const nextSort = () =>
    set({ testSort: state.testSort === 'Recent' ? 'Attempts' : state.testSort === 'Attempts' ? 'Type' : 'Recent' });

  const loading = (sysQ.loading || customQ.loading) && !list.length;
  const err = sysQ.error || customQ.error;
  const errCode = sysQ.errorCode || customQ.errorCode;

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={s.head}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={go.prelims} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back" style={s.backBtn}>
            <Icon name="arrowLeft" size={20} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.title} numberOfLines={1}><Translate>Practice Tests</Translate></Text>
            <Text style={s.subtitle} numberOfLines={1}>
              {state.course ? `${state.course} · Sectional · Full length · Current affairs` : 'Sectional · Full length · Current affairs'}
            </Text>
          </View>
          <Pressable
            onPress={toggleLanguage}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Switch language"
            style={s.iconBtn}
          >
            <Icon name="globe" size={19} color={colors.ink} strokeWidth={1.9} />
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[[attemptedVal, 'Attempted', colors.ink], [accVal, 'Accuracy', colors.green], [totalVal, 'Total tests', colors.accent]].map(([v, l, c]) => (
            <Card key={l} style={s.statCard}>
              <Text style={[s.statVal, { color: c }]} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
              <Text style={s.statLabel} numberOfLines={1}>{l}</Text>
            </Card>
          ))}
        </View>

        {statsQ.error && !statsQ.data ? (
          <ErrorNote message={statsQ.error} />
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', flexShrink: 0 }}>
              {['#FFD3A6', '#B8D0FF', '#B0E5C0'].map((c, i) => (
                <View key={c} style={[s.avatar, { backgroundColor: c, marginLeft: i ? -7 : 0 }]} />
              ))}
            </View>
            <Text style={s.liveText} numberOfLines={1}>{statsData.totalAttempts ?? 0} total attempts</Text>
          </View>
          <Pressable
            onPress={nextSort}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Sort tests by ${state.testSort}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, flexShrink: 0 }}
          >
            <Icon name="filter" size={15} color={colors.ink} strokeWidth={2.2} />
            <Text style={s.sortText}>{state.testSort}</Text>
          </Pressable>
        </View>

        <View style={s.searchWrap}>
          <Icon name="search" size={16} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search practice tests…"
            placeholderTextColor={colors.mutedLight}
            style={s.searchInput}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Icon name="close" size={15} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18, marginTop: 12 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 8, paddingBottom: 4 }}>
          {FILTERS.map((f) => {
            const active = state.testFilter === f;
            return (
              <Chip
                key={f}
                label={f}
                selected={active}
                onPress={() => set({ testFilter: f })}
                style={[{ paddingVertical: 8, paddingHorizontal: 15, borderRadius: 16 }, !active && { borderColor: colors.border }]}
                textStyle={{ fontSize: 13, color: active ? '#fff' : colors.muted }}
              />
            );
          })}
        </ScrollView>

        {loading ? (
          <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 24 }} />
        ) : null}

        {errCode ? (
          <GateErrorBanner error={err} errorCode={errCode} onUpgrade={go.openPro} />
        ) : (
          <ErrorNote message={err} />
        )}

        {!loading && list.length === 0 ? (
          <View style={s.empty}>
            <View style={[s.emptyIcon, { backgroundColor: colors.greenBg }]}>
              <Icon name="sliders" size={28} color={colors.green} />
            </View>
            <Text style={s.emptyTitle}>
              {state.testFilter === 'Self Generated' ? 'No self-generated tests yet' : 'No practice tests found'}
            </Text>
            <Text style={s.emptyBody}>
              {state.testFilter === 'Self Generated'
                ? 'Build a custom set from Prelims -> Create Your Own Test and it will show up here.'
                : 'Try switching filters or create your own custom test set.'}
            </Text>
            <Pressable
              onPress={() => (state.testFilter !== 'All' || search ? (set({ testFilter: 'All' }), setSearch('')) : go.createTest())}
              style={s.emptyBtn}
            >
              <Text style={s.emptyBtnText}>
                {state.testFilter !== 'All' || search ? 'Show all tests' : 'Create your own test'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={{ gap: 13, marginTop: 14 }}>
          {list.map((t) => {
            const tone = CAT_TONE[t.cat] || CAT_TONE.sectional;
            return (
              <Card key={`${t.isCustom ? 'c' : 's'}_${t.id}`} style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View style={[s.testIcon, { backgroundColor: tone.bg }]}>
                    <Icon name={tone.icon} size={23} color={tone.fg} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <Tag
                        label={tone.label}
                        bg={tone.bg}
                        fg={tone.fg}
                        style={{ paddingVertical: 3, paddingHorizontal: 10, borderRadius: 10 }}
                        textStyle={{ fontSize: 11 }}
                      />
                      {t.done && t.score ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                          <Icon name="checkBold" size={12} color={colors.green} strokeWidth={3} />
                          <Text style={s.score}>{t.score}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={s.testName}>{t.name}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
                      <View style={s.metaRow}><Icon name="listCheck" size={13} color={colors.muted} /><Text style={s.metaText}>{t.qs} Qs</Text></View>
                      <View style={s.metaRow}><Icon name="clock" size={13} color={colors.muted} /><Text style={s.metaText}>{t.time}</Text></View>
                      {t.topic ? (
                        <View style={s.metaRow}><Icon name="book" size={13} color={colors.muted} /><Text style={s.metaText} numberOfLines={1}>{t.topic}</Text></View>
                      ) : null}
                    </View>
                  </View>
                </View>

                {t.done ? (
                  <View style={{ flexDirection: 'row', gap: 9, marginTop: 14 }}>
                    <Pressable onPress={() => openReport(t)} accessibilityRole="button" style={s.ghostBtn}>
                      <Icon name="barChart" size={15} color={colors.ink} />
                      <Text style={s.ghostBtnText} numberOfLines={1}>View report</Text>
                    </Pressable>
                    <Pressable onPress={() => openTest(t)} accessibilityRole="button" style={s.darkBtn}>
                      <Icon name="rotate" size={15} color="#fff" />
                      <Text style={s.darkBtnText} numberOfLines={1}>Reattempt</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable onPress={() => openTest(t)} accessibilityRole="button" style={s.startBtn}>
                    <Icon name="play" size={17} color="#fff" fill="#fff" strokeWidth={0} />
                    <Text style={s.startText} numberOfLines={1}>Attempt now</Text>
                  </Pressable>
                )}
              </Card>
            );
          })}
        </View>
      </ScrollView>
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
  iconBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  subtitle: { fontSize: 12.5, color: colors.muted, fontWeight: '500' },
  statCard: { flex: 1, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
  statVal: { fontSize: 23, fontWeight: '700', lineHeight: 24 },
  statLabel: { fontSize: 11, color: colors.muted, fontWeight: '600', marginTop: 4 },
  avatar: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#fff' },
  liveText: { fontSize: 12.5, fontWeight: '600', color: colors.green },
  sortText: { fontSize: 12.5, fontWeight: '700', color: colors.ink },
  empty: {
    marginTop: 22, alignItems: 'center', paddingVertical: 34, paddingHorizontal: 24,
    borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.borderWarm, backgroundColor: colors.white,
  },
  emptyIcon: { width: 56, height: 56, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2, marginTop: 14, color: colors.ink },
  emptyBody: { fontSize: 13, color: colors.muted, fontWeight: '500', marginTop: 4, lineHeight: 20, textAlign: 'center' },
  testIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  score: { fontSize: 11, fontWeight: '700', color: colors.green },
  testName: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2, marginTop: 6, lineHeight: 20, color: colors.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: colors.muted, fontWeight: '500' },
  ghostBtn: {
    flex: 1, height: 44, borderRadius: 24, borderWidth: 1.6, borderColor: colors.borderWarm,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  ghostBtnText: { color: colors.ink, fontSize: 13.5, fontWeight: '600' },
  darkBtn: {
    flex: 1, height: 44, borderRadius: 24, backgroundColor: colors.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  darkBtnText: { color: '#fff', fontSize: 13.5, fontWeight: '600' },
  startBtn: {
    marginTop: 14, height: 46, borderRadius: 24, backgroundColor: colors.accent,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    shadowColor: colors.accent, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 5,
  },
  startText: { color: '#fff', fontSize: 14.5, fontWeight: '600' },
  searchWrap: {
    marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 9,
    paddingHorizontal: 13, height: 42, borderRadius: 14,
    backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: colors.ink, paddingVertical: 0 },
  emptyBtn: {
    marginTop: 14, paddingVertical: 9, paddingHorizontal: 16, borderRadius: 20,
    backgroundColor: colors.accentTint,
  },
  emptyBtnText: { fontSize: 13, fontWeight: '700', color: colors.accentDark },
});
