import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, Modal, StyleSheet, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, shadow, colFor, barGradientFor, tagFor, statBox } from '../theme';
import { Card, Ring, Bar, Overlay } from '../components/ui';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Skeleton,
  Text as UIText,
} from '../components/reusables';
import Icon from '../components/Icon';
import { useApp } from '../context/AppContext';
import {
  filterSubjectsByCourse,
  mergeSubjectTopics,
  normalizePerformancePeriod,
  normalizeSubjectAnalytics,
} from '../api/mappers/analytics';
import {
  usePerformanceAnalytics,
  useProgressAnalytics,
  useSubjectAnalytics,
  useTopicAnalytics,
  useWeeklyActivity,
} from '../hooks/useAnalytics';
import { useSubjects, useSubjectTopics } from '../hooks/useDashboard';
import { usePyqProgress } from '../hooks/usePyq';

const RANGES = [
  ['today', '1 Month'],
  ['week', '3 Months'],
  ['month', '6 Months'],
  ['year', '1 Year'],
];
const PERIOD_MAP = { today: '1month', week: '3months', month: '6months', year: '1year' };

const fmt = (n) => Number(n || 0).toLocaleString('en-IN');

export default function AnalyticsScreen() {
  const { state, set, go } = useApp();
  const insets = useSafeAreaInsets();
  const language = state.language || 'en';
  const view = state.anView;
  const range = state.anRange;

  const progressQ = useProgressAnalytics();
  const subjQ = useSubjectAnalytics();
  const courseSubjectsQ = useSubjects(state.courseId ? { courseId: state.courseId } : undefined);
  const pyqProgQ = usePyqProgress();
  const period = PERIOD_MAP[range] || '3months';
  const rangeLabel = RANGES.find((r) => r[0] === range)?.[1] || '3 Months';
  const perfQ = usePerformanceAnalytics({ period });
  const weeklyQ = useWeeklyActivity({ period });

  const periodStats = useMemo(
    () => normalizePerformancePeriod(perfQ.data, weeklyQ.data),
    [perfQ.data, weeklyQ.data]
  );

  const prog = progressQ.data || {};
  const overall = prog.overallStats || {};
  const perf = prog.performance || {};

  const attempted = Number(overall.totalAttempts ?? 0);
  const correct = Number(overall.totalCorrect ?? 0);
  const incorrect = Number(overall.totalIncorrect ?? Math.max(0, attempted - correct));
  const totalBank = Number(perf.totalQuestions ?? attempted);
  const acc = Math.round(Number(perf.averagePercentage ?? (attempted ? (correct / attempted) * 100 : 0)));

  const subjects = useMemo(
    () => filterSubjectsByCourse(normalizeSubjectAnalytics(subjQ.data?.subjects, language), courseSubjectsQ.data, state.courseId),
    [subjQ.data, courseSubjectsQ.data, state.courseId, language]
  );

  const breakdown = [
    { value: fmt(correct), label: 'Correct', accent: colors.green },
    { value: fmt(incorrect), label: 'Incorrect', accent: colors.red },
    { value: fmt(Math.max(0, totalBank - attempted)), label: 'Not attempted', accent: colors.blue },
    { value: fmt(totalBank), label: 'Total questions', accent: colors.accentDark },
  ];

  const insights = useMemo(() => {
    const list = [];
    if (prog.currentStreak) {
      list.push({ emoji: '🔥', tile: colors.accentTint, title: `${prog.currentStreak}-day study streak`, body: `${prog.insights?.questionsThisWeek ?? 0} questions attempted this week.` });
    }
    const sorted = [...subjects].sort((a, b) => a.pct - b.pct);
    if (sorted[0]) {
      list.push({ emoji: '🎯', tile: colors.redBg, title: `${sorted[0].name} needs attention (${sorted[0].pct}%)`, body: 'Prioritise focused PYQ sets in this subject for the quickest gain.' });
    }
    if (sorted.length > 1) {
      const top = sorted[sorted.length - 1];
      list.push({ emoji: '⚡', tile: colors.greenBg, title: `${top.name} is your strongest (${top.pct}%)`, body: `${fmt(top.attempted)} attempts with strong accuracy.` });
    }
    return list;
  }, [prog, subjects]);

  const det = subjects.find((x) => x.name === state.anSubject || String(x.id) === String(state.anSubject));

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={s.head}>
        <Text style={s.h1}>My Progress</Text>
        <View style={{ flexDirection: 'row', gap: 26, marginTop: 12 }} accessibilityRole="tablist">
          {[['overall', 'Overall'], ['pyqs', 'PYQs']].map(([key, label]) => {
            const on = view === key;
            return (
              <Pressable
                key={key}
                onPress={() => set({ anView: key, anSubject: null })}
                hitSlop={8}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[s.tab, on && { borderBottomColor: colors.accent }]}
              >
                <Text style={[s.tabText, { color: on ? colors.accent : colors.muted }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={s.hairline} />
      </View>

      <View style={s.rangeBar}>
        <Pressable
          onPress={() => set({ anRangeOpen: !state.anRangeOpen })}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Time range: ${rangeLabel}`}
          style={s.rangeBtn}
        >
          <Icon name="calendar" size={15} color={colors.muted} />
          <Text style={s.rangeText}>{rangeLabel}</Text>
          <Icon name={state.anRangeOpen ? 'chevronUp' : 'chevronDown'} size={15} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
      </View>

      <Modal
        visible={!!state.anRangeOpen}
        transparent
        animationType="fade"
        onRequestClose={() => set({ anRangeOpen: false })}
        statusBarTranslucent
      >
        <View style={[s.rangeModalWrap, { paddingTop: insets.top + 132 }]}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => set({ anRangeOpen: false })}
            accessibilityRole="button"
            accessibilityLabel="Close range picker"
          />
          <Card style={s.rangeCard}>
            {RANGES.map(([key, label]) => {
              const on = range === key;
              return (
                <Pressable key={key} onPress={() => set({ anRange: key, anRangeOpen: false })}
                  style={[s.rangeItem, on && { backgroundColor: colors.accentSoft }]}>
                  <Text style={[s.rangeItemText, on && { color: colors.accentDark }]}>{label}</Text>
                  {on ? <Icon name="checkBold" size={15} color={colors.accentDark} strokeWidth={3} /> : null}
                </Pressable>
              );
            })}
          </Card>
        </View>
      </Modal>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 4, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {(() => {
          const anErr = progressQ.error || subjQ.error || perfQ.error || pyqProgQ.error || weeklyQ.error || courseSubjectsQ.error;
          if (!anErr) return null;
          const retryAll = () => {
            if (progressQ.error) progressQ.refetch();
            if (subjQ.error) subjQ.refetch();
            if (perfQ.error) perfQ.refetch();
            if (pyqProgQ.error) pyqProgQ.refetch();
            if (weeklyQ.error) weeklyQ.refetch();
            if (courseSubjectsQ.error) courseSubjectsQ.refetch();
          };
          return (
            <Alert variant="destructive" style={{ marginTop: 10, alignItems: 'center' }}>
              <Icon name="alertCircle" size={18} color={colors.red} />
              <AlertDescription style={{ flex: 1, color: colors.red }}>{anErr}</AlertDescription>
              <Button variant="outline" size="sm" onPress={retryAll} style={{ minHeight: 34, paddingHorizontal: 12 }}>
                <UIText style={{ fontSize: 12.5 }}>Retry</UIText>
              </Button>
            </Alert>
          );
        })()}
        {(progressQ.loading || subjQ.loading) && !subjects.length ? (
          <View style={{ gap: 13, marginTop: 14 }}>
            <Card style={[s.ringCard, { marginTop: 0 }]}>
              <Skeleton style={{ width: 112, height: 112, borderRadius: 56 }} />
              <View style={{ flex: 1, gap: 10 }}>
                <Skeleton style={{ width: '65%', height: 22, borderRadius: 8 }} />
                <Skeleton style={{ width: '85%', height: 13, borderRadius: 6 }} />
                <Skeleton style={{ width: '70%', height: 13, borderRadius: 6 }} />
              </View>
            </Card>
            <View style={s.gridRow}>
              <Skeleton style={{ flex: 1, height: 82, borderRadius: 16 }} />
              <Skeleton style={{ flex: 1, height: 82, borderRadius: 16 }} />
            </View>
          </View>
        ) : null}

        {view === 'overall' ? (
          <>
            <Card style={s.ringCard}>
              <Ring pct={acc} size={112} stroke={14} color={colFor(acc)}>
                <Text style={[s.ringPct, { fontSize: 26, color: colFor(acc) }]}>{`${acc}%`}</Text>
                <Text style={s.ringLabel}>ACCURACY</Text>
              </Ring>
              <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5, flexWrap: 'wrap' }}>
                    <Text style={s.bigStat}>{fmt(attempted)}</Text>
                    <Text style={s.ofTotal}>/ {fmt(totalBank)}</Text>
                  </View>
                  <Text style={s.statCaption} numberOfLines={2}>Attempted across {state.course}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                  <Legend color={colors.green} label={`${fmt(correct)} correct`} />
                  <Legend color={colors.red} label={`${fmt(incorrect)} wrong`} />
                </View>
              </View>
            </Card>

            <View style={s.gridStack}>
              {[breakdown.slice(0, 2), breakdown.slice(2, 4)].map((pair, rIdx) => (
                <View key={`row-${rIdx}`} style={s.gridRow}>
                  {pair.map((b) => (
                    <View key={b.label} style={[s.gridCell, statBox(b.accent)]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        <View style={[s.dot9, { backgroundColor: b.accent }]} />
                        <Text style={s.cellLabel} numberOfLines={1}>{b.label}</Text>
                      </View>
                      <Text style={[s.cellValue, { color: b.accent }]} numberOfLines={1}>{b.value}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>

            <Card style={{ marginTop: 14, padding: 17 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={s.periodTitle}>Activity · Last {rangeLabel}</Text>
                {perfQ.loading ? <ActivityIndicator size="small" color={colors.accent} /> : null}
              </View>
              <View style={s.tripleRow}>
                <Triple value={fmt(periodStats.totalTests)} label="Tests" color={colors.ink} />
                <View style={s.vline} />
                <Triple value={fmt(periodStats.totalQuestionsPracticed)} label="PYQs" color={colors.accentDark} />
                <View style={s.vline} />
                <Triple value={`${periodStats.averagePerformance}%`} label="Avg score" color={colFor(periodStats.averagePerformance)} />
              </View>
              {periodStats.points.length ? (
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 112, marginTop: 16 }}>
                  {periodStats.points.map((pt, idx) => (
                    <View key={`${pt.label}-${idx}`} style={{ flex: 1, alignItems: 'center', height: '100%', gap: 6 }}>
                      <Text style={s.trendVal}>{pt.display}</Text>
                      <View style={{ flex: 1, width: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
                        <View
                          style={{
                            width: '100%',
                            maxWidth: 24,
                            height: `${Math.min(100, Math.max(8, pt.value))}%`,
                            borderTopLeftRadius: 6,
                            borderTopRightRadius: 6,
                            borderBottomLeftRadius: 3,
                            borderBottomRightRadius: 3,
                            backgroundColor: periodStats.metric === 'count' ? colors.accent : colFor(pt.value),
                          }}
                        />
                      </View>
                      <Text style={s.trendLabel} numberOfLines={1}>{pt.label}</Text>
                    </View>
                  ))}
                </View>
              ) : !perfQ.loading ? (
                <Text style={[s.sectionSub, { marginTop: 12, textAlign: 'center' }]}>
                  No activity recorded in the last {rangeLabel}.
                </Text>
              ) : null}
            </Card>

            {insights.length ? (
              <>
                <Text style={s.section}>Insights</Text>
                <View style={{ gap: 11, marginTop: 14 }}>
                  {insights.map((i, idx) => (
                    <Card key={`${i.title}-${idx}`} style={s.insight}>
                      <View style={[s.tile38, { backgroundColor: i.tile }]}><Text style={{ fontSize: 19 }}>{i.emoji}</Text></View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.insightTitle}>{i.title}</Text>
                        <Text style={s.insightBody}>{i.body}</Text>
                      </View>
                    </Card>
                  ))}
                </View>
              </>
            ) : null}

            <Text style={s.section}>Subject-wise progress</Text>
            <Text style={s.sectionSub}>Tap a subject for the topic breakdown</Text>
            <View style={{ gap: 11, marginTop: 14 }}>
              {subjects.length ? subjects.map((b, idx) => (
                <Card key={`${b.id ?? b.name}-${idx}`} onPress={() => set({ anSubject: b.name })} style={s.subjRow}>
                  <View style={[s.tile44, { backgroundColor: b.tile }]}><Text style={{ fontSize: 22 }}>{b.emoji}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.subjName}>{b.name}</Text>
                    <Bar pct={b.pct} gradient={barGradientFor(b.pct)} height={5} style={{ marginTop: 8 }} />
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[s.subjPct, { color: colFor(b.pct) }]}>{`${b.pct}%`}</Text>
                    <Text style={s.subjQs}>{`${b.attempted} Qs`}</Text>
                  </View>
                  <Icon name="chevronRight" size={18} color="#C9C1B6" strokeWidth={2.4} />
                </Card>
              )) : !subjQ.loading ? (
                <Card style={s.emptyCard}>
                  <View style={[s.tile44, { backgroundColor: colors.accentTint }]}>
                    <Icon name="barChart" size={21} color={colors.accentDark} />
                  </View>
                  <Text style={s.emptyTitle}>No subject progress yet</Text>
                  <Text style={s.emptySub}>Attempt PYQs or tests in {state.course} to see subject-wise insights here.</Text>
                </Card>
              ) : null}
            </View>
          </>
        ) : (
          <PyqView
            pyqData={pyqProgQ.data}
            loading={pyqProgQ.loading}
            subjects={subjects}
            periodStats={periodStats}
            rangeLabel={rangeLabel}
            course={state.course}
          />
        )}
      </ScrollView>

      <Overlay visible={!!det} onRequestClose={() => set({ anSubject: null })} backgroundColor={colors.canvas}>
        {det ? (
          <SubjectDetail
            det={det}
            onClose={() => set({ anSubject: null })}
            onPractice={(selectedTopic) => {
              const target = {
                id: det.id,
                name: det.name,
                ...(selectedTopic ? { topic: { id: selectedTopic.id, name: selectedTopic.name } } : {}),
              };
              set({ anSubject: null });
              go.createTest(target);
            }}
          />
        ) : null}
      </Overlay>
    </View>
  );
}

function Legend({ color, label }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={[s.dot8, { backgroundColor: color }]} />
      <Text style={[s.legend, { color }]}>{label}</Text>
    </View>
  );
}

function PyqView({ pyqData, loading, subjects, periodStats, rangeLabel, course }) {
  const attempted = Number(pyqData?.totalAttempted ?? pyqData?.total_attempted ?? subjects.reduce((a, b) => a + b.attempted, 0));
  const correct = Number(pyqData?.correctCount ?? pyqData?.correct ?? subjects.reduce((a, b) => a + b.correct, 0));
  const incorrect = Math.max(0, attempted - correct);
  const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
  const total = Number(pyqData?.totalAvailable ?? Math.max(attempted, 1));
  const topSub = [...subjects].sort((a, b) => b.pct - a.pct)[0];
  const trend = periodStats?.points || [];

  return (
    <>
      {loading && !pyqData ? (
        <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 14 }} />
      ) : null}
      <Card style={{ marginTop: 16, paddingVertical: 20, paddingHorizontal: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
          <Ring pct={accuracy} size={112} stroke={14} color={colFor(accuracy)}>
            <Text style={[s.ringPct, { fontSize: 26, color: colFor(accuracy) }]}>{accuracy}%</Text>
            <Text style={s.ringLabel}>ACCURACY</Text>
          </Ring>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
              <Text style={s.bigStat}>{fmt(attempted)}</Text>
              <Text style={s.ofTotal}>/ {fmt(total)}</Text>
            </View>
            <Text style={s.statCaption}>PYQs attempted in {course}</Text>
            <Bar pct={Math.round((attempted / Math.max(1, total)) * 100)} height={6} style={{ marginTop: 11 }} />
          </View>
        </View>
        <View style={s.tripleRow}>
          <Triple value={fmt(correct)} label="Correct" color={colors.green} />
          <View style={s.vline} />
          <Triple value={fmt(incorrect)} label="Incorrect" color={colors.red} />
          <View style={s.vline} />
          <Triple value={fmt(total)} label="Total PYQs" color={colors.ink} />
        </View>
      </Card>

      {topSub ? (
        <LinearGradient colors={['#FFF8F2', '#FFF1E8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.topCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="trophy" size={17} color={colors.amber} />
            <Text style={s.topKicker}>TOP SCORING SUBJECT</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 }}>
            <View style={[s.tile46, { backgroundColor: '#fff' }]}><Text style={{ fontSize: 23 }}>{topSub.emoji}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={s.topName}>{topSub.name}</Text>
              <Text style={s.topSub}>{topSub.attempted} attempts · {topSub.pct}% accuracy</Text>
            </View>
          </View>
        </LinearGradient>
      ) : null}

      <Text style={s.section}>Subject-wise PYQs</Text>
      <View style={{ gap: 12, marginTop: 14 }}>
        {subjects.length ? subjects.map((b, idx) => {
          const donePct = b.total > 0 ? Math.round((b.attempted / b.total) * 100) : b.pct;
          return (
            <Card key={`${b.id ?? b.name}-${idx}`} style={{ padding: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={[s.tile42, { backgroundColor: b.tile }]}><Text style={{ fontSize: 21 }}>{b.emoji}</Text></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.subjName} numberOfLines={1}>{b.name}</Text>
                  <Text style={s.subjMeta}>{fmt(b.attempted)} attempts</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[s.subjPct, { fontSize: 16, color: colFor(b.pct) }]}>{b.pct}%</Text>
                  <Text style={s.subjQs}>accuracy</Text>
                </View>
              </View>
              <Bar pct={donePct} height={7} style={{ marginTop: 13 }} />
              <View style={{ flexDirection: 'row', gap: 16, marginTop: 11 }}>
                <Legend color={colors.green} label={`${fmt(b.correct)} correct`} />
                <Legend color={colors.red} label={`${fmt(b.incorrect)} wrong`} />
              </View>
            </Card>
          );
        }) : !loading ? (
          <Card style={{ padding: 18 }}>
            <Text style={s.sectionSub}>No PYQ subject breakdown recorded for {course} yet.</Text>
          </Card>
        ) : null}
      </View>

      {trend.length ? (
        <>
          <Text style={s.section}>{periodStats?.metric === 'count' ? `Activity trend · ${rangeLabel}` : `Accuracy trend · ${rangeLabel}`}</Text>
          <Card style={{ marginTop: 14, paddingVertical: 18, paddingHorizontal: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 132 }}>
              {trend.map((pt, idx) => (
                <View key={`${pt.label}-${idx}`} style={{ flex: 1, alignItems: 'center', height: '100%', gap: 7 }}>
                  <Text style={s.trendVal}>{pt.display}</Text>
                  <View style={{ flex: 1, width: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
                    <View
                      style={{
                        width: '100%',
                        maxWidth: 26,
                        height: `${Math.min(100, Math.max(8, pt.value))}%`,
                        borderTopLeftRadius: 7,
                        borderTopRightRadius: 7,
                        borderBottomLeftRadius: 3,
                        borderBottomRightRadius: 3,
                        backgroundColor: periodStats?.metric === 'count' ? colors.accent : colFor(pt.value),
                      }}
                    />
                  </View>
                  <Text style={s.trendLabel} numberOfLines={1}>{pt.label}</Text>
                </View>
              ))}
            </View>
          </Card>
        </>
      ) : null}
    </>
  );
}

function Triple({ value, label, color }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={[s.tripleVal, { color }]}>{value}</Text>
      <Text style={s.tripleLabel}>{label}</Text>
    </View>
  );
}

function SubjectDetail({ det, onClose, onPractice }) {
  const { state } = useApp();
  const insets = useSafeAreaInsets();
  const topicQ = useTopicAnalytics(det.id ? { subject_id: det.id } : undefined, { enabled: Boolean(det.id) });
  const subjectTopicsQ = useSubjectTopics(det.id, { enabled: Boolean(det.id) });
  const [selectedTopicKey, setSelectedTopicKey] = useState('ALL');
  const [topicMenuOpen, setTopicMenuOpen] = useState(false);

  useEffect(() => {
    setSelectedTopicKey('ALL');
    setTopicMenuOpen(false);
  }, [det.id]);

  const t = tagFor(det.pct);
  const note = det.pct >= 80
    ? 'One of your strongest areas — keep it warm with weekly revision.'
    : det.pct >= 65
    ? 'On track. A few focused sets will push this into your strong zone.'
    : 'Below your average. Prioritise this subject for the biggest score gain.';

  const topics = useMemo(
    () => mergeSubjectTopics(topicQ.data, subjectTopicsQ.data, state.language || 'en', det.id),
    [topicQ.data, subjectTopicsQ.data, state.language, det.id]
  );

  const selectedTopic = useMemo(() => {
    if (selectedTopicKey === 'ALL') return null;
    return topics.find((tp) => String(tp.id ?? tp.name) === String(selectedTopicKey)) || null;
  }, [topics, selectedTopicKey]);

  const topicLoading = topicQ.loading || subjectTopicsQ.loading;

  return (
    <View style={{ flex: 1 }}>
      <View style={[s.detailHead, { paddingTop: Math.max(insets.top + 12, 16) }]}>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back" style={s.detailBack}>
          <Icon name="arrowLeft" size={19} color={colors.ink} />
        </Pressable>
        <View style={[s.tile42, { backgroundColor: det.tile }]}><Text style={{ fontSize: 21 }}>{det.emoji}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.detailName} numberOfLines={1}>{det.name}</Text>
          <Text style={s.detailSub}>{det.attempted} attempted</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: Math.max(insets.bottom, 20) + 20 }}>
        <Card style={s.ringCard}>
          <Ring pct={det.pct} size={112} stroke={14} color={colFor(det.pct)}>
            <Text style={[s.ringPct, { fontSize: 26, color: colFor(det.pct) }]}>{det.pct}%</Text>
            <Text style={s.ringLabel}>ACCURACY</Text>
          </Ring>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Badge variant={det.pct >= 80 ? 'success' : det.pct >= 65 ? 'warning' : 'destructive'}>
              <UIText>{t.tag}</UIText>
            </Badge>
            <Text style={s.detailNote}>{note}</Text>
          </View>
        </Card>

        <View style={s.gridStack}>
          <View style={s.gridRow}>
            <Card style={s.statCard}><Text style={s.cellLabel} numberOfLines={1}>Attempted</Text><Text style={s.cardBig}>{det.attempted}</Text></Card>
            <Card style={s.statCard}><Text style={s.cellLabel} numberOfLines={1}>Total in bank</Text><Text style={s.cardBig}>{det.total}</Text></Card>
          </View>
          <View style={s.gridRow}>
            <Card style={s.statCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={[s.dot8, { backgroundColor: colors.green }]} /><Text style={s.cellLabel} numberOfLines={1}>Correct</Text></View>
              <Text style={[s.cardBig, { color: colors.green }]}>{det.correct}</Text>
            </Card>
            <Card style={s.statCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={[s.dot8, { backgroundColor: colors.red }]} /><Text style={s.cellLabel} numberOfLines={1}>Incorrect</Text></View>
              <Text style={[s.cardBig, { color: colors.red }]}>{det.incorrect}</Text>
            </Card>
          </View>
        </View>

        <Text style={[s.section, { fontSize: 17 }]}>Topics in {det.name}</Text>
        <Pressable
          onPress={() => topics.length && setTopicMenuOpen((v) => !v)}
          style={s.topicDropdownBtn}
        >
          <Text style={s.topicDropdownText} numberOfLines={1}>
            {selectedTopic
              ? selectedTopic.name
              : topics.length
              ? `All topics (${topics.length})`
              : topicLoading
              ? 'Loading topics…'
              : 'No topics available'}
          </Text>
          {topicLoading && !topics.length ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Icon name={topicMenuOpen ? 'chevronUp' : 'chevronDown'} size={17} color={colors.ink} strokeWidth={2.4} />
          )}
        </Pressable>

        {topicMenuOpen && topics.length ? (
          <Card style={s.topicMenu}>
            <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
              <Pressable
                onPress={() => { setSelectedTopicKey('ALL'); setTopicMenuOpen(false); }}
                style={[s.topicMenuItem, selectedTopicKey === 'ALL' && { backgroundColor: colors.accentSoft }]}
              >
                <Text style={[s.topicMenuItemText, selectedTopicKey === 'ALL' && { color: colors.accentDark, fontWeight: '700' }]}>
                  All topics ({topics.length})
                </Text>
                {selectedTopicKey === 'ALL' ? <Icon name="checkBold" size={14} color={colors.accentDark} strokeWidth={3} /> : null}
              </Pressable>
              {topics.map((tp) => {
                const key = String(tp.id ?? tp.name);
                const on = selectedTopicKey === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => { setSelectedTopicKey(key); setTopicMenuOpen(false); }}
                    style={[s.topicMenuItem, on && { backgroundColor: colors.accentSoft }]}
                  >
                    <Text style={[s.topicMenuItemText, on && { color: colors.accentDark, fontWeight: '700' }]} numberOfLines={1}>
                      {tp.name}
                    </Text>
                    <Text style={[s.topicMenuPct, { color: tp.hasAttempts ? colFor(tp.pct) : colors.muted }]}>
                      {tp.hasAttempts ? `${tp.pct}%` : '0%'}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Card>
        ) : null}

        {(topicQ.error || subjectTopicsQ.error) && !topics.length ? (
          <Alert variant="destructive" style={{ marginTop: 10, alignItems: 'center' }}>
            <Icon name="alertCircle" size={18} color={colors.red} />
            <AlertDescription style={{ flex: 1, color: colors.red }}>{topicQ.error || subjectTopicsQ.error}</AlertDescription>
            <Button
              variant="outline"
              size="sm"
              onPress={() => { topicQ.refetch(); subjectTopicsQ.refetch(); }}
              style={{ minHeight: 34, paddingHorizontal: 12 }}
            >
              <UIText style={{ fontSize: 12.5 }}>Retry</UIText>
            </Button>
          </Alert>
        ) : null}

        {!topicLoading && !(topicQ.error || subjectTopicsQ.error) && !topics.length ? (
          <Card style={{ marginTop: 12, padding: 18 }}>
            <Text style={s.sectionSub}>No topics found for this course subject.</Text>
          </Card>
        ) : selectedTopic ? (
          <Card style={{ marginTop: 12, padding: 18 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <Text style={[s.topicName, { flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink }]} numberOfLines={2}>
                {selectedTopic.name}
              </Text>
              <Text style={[s.topicName, { flexShrink: 0, color: selectedTopic.hasAttempts ? colFor(selectedTopic.pct) : colors.muted }]}>
                {selectedTopic.hasAttempts ? `${selectedTopic.pct}%` : 'Not attempted'}
              </Text>
            </View>
            <Bar pct={selectedTopic.hasAttempts ? selectedTopic.pct : 0} gradient={barGradientFor(selectedTopic.pct)} height={8} />
            <View style={s.tripleRow}>
              <Triple value={fmt(selectedTopic.attempted)} label="Attempted" color={colors.ink} />
              <View style={s.vline} />
              <Triple value={fmt(selectedTopic.correct)} label="Correct" color={colors.green} />
              <View style={s.vline} />
              <Triple value={`${selectedTopic.pct}%`} label="Accuracy" color={colFor(selectedTopic.pct)} />
            </View>
          </Card>
        ) : null}

        <Button variant="default" size="lg" onPress={() => onPractice(selectedTopic)} style={{ marginTop: 20 }}>
          <UIText>{`Practice ${det.name}`}</UIText>
        </Button>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 18, paddingTop: 18, backgroundColor: colors.white },
  h1: { fontSize: 23, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  tab: { paddingTop: 6, paddingBottom: 11, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  tabText: { fontSize: 15, fontWeight: '600' },
  hairline: { height: 1, backgroundColor: colors.line, marginHorizontal: -18 },
  rangeBar: {
    paddingHorizontal: 18, paddingTop: 12, paddingBottom: 8, alignItems: 'flex-end',
    backgroundColor: colors.white, zIndex: 40,
  },
  rangeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 14,
    borderRadius: 12, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.borderSoft,
  },
  rangeText: { fontSize: 13.5, fontWeight: '600', color: colors.ink },
  rangeModalWrap: {
    flex: 1,
    backgroundColor: 'rgba(20,20,30,0.28)',
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    paddingRight: 18,
    paddingLeft: 18,
  },
  rangeCard: {
    width: 184,
    padding: 6,
    borderRadius: 16,
    elevation: 14,
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 4 },
  emptySub: { fontSize: 12.5, color: colors.muted, textAlign: 'center', lineHeight: 18 },
  periodTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  rangeItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10 },
  rangeItemText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  ringCard: { marginTop: 16, paddingVertical: 20, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringPct: { fontSize: 29, fontWeight: '700', letterSpacing: -0.5 },
  ringLabel: { fontSize: 10, color: colors.muted, fontWeight: '700', letterSpacing: 0.6, marginTop: 3 },
  bigStat: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  ofTotal: { fontSize: 14, fontWeight: '600', color: '#b0b4bc' },
  statCaption: { fontSize: 12, color: colors.muted, fontWeight: '600', marginTop: 4 },
  dot8: { width: 8, height: 8, borderRadius: 4 },
  dot9: { width: 9, height: 9, borderRadius: 4.5 },
  legend: { fontSize: 12.5, fontWeight: '600' },
  gridStack: { gap: 12, marginTop: 13 },
  gridRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  gridCell: { flex: 1, minWidth: 0, paddingVertical: 15, paddingHorizontal: 8, alignItems: 'center' },
  cellLabel: { fontSize: 12, color: colors.muted, fontWeight: '600', flexShrink: 1 },
  cellValue: { fontSize: 25, fontWeight: '700', letterSpacing: -0.5, marginTop: 8, color: colors.ink },
  statCard: { flex: 1, minWidth: 0, padding: 16 },
  cardBig: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5, marginTop: 6, color: colors.ink },
  section: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, marginTop: 26, color: colors.ink },
  sectionSub: { fontSize: 12.5, color: colors.muted, fontWeight: '500', marginTop: 2 },
  insight: { paddingVertical: 15, paddingHorizontal: 16, flexDirection: 'row', gap: 12 },
  tile38: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tile42: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  tile44: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tile46: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  insightTitle: { fontSize: 14.5, fontWeight: '700', letterSpacing: -0.2, lineHeight: 19, color: colors.ink },
  insightBody: { fontSize: 12.5, color: colors.muted, lineHeight: 19, marginTop: 3 },
  subjRow: { paddingVertical: 15, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 13 },
  subjName: { fontSize: 15.5, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  subjMeta: { fontSize: 12, color: colors.muted, fontWeight: '500', marginTop: 1 },
  subjPct: { fontSize: 15, fontWeight: '700' },
  subjQs: { fontSize: 10.5, color: colors.muted, fontWeight: '600', marginTop: 1 },
  tripleRow: { flexDirection: 'row', marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line },
  vline: { width: 1, backgroundColor: colors.borderSoft },
  tripleVal: { fontSize: 19, fontWeight: '700' },
  tripleLabel: { fontSize: 11.5, color: colors.muted, fontWeight: '600', marginTop: 2 },
  topCard: { marginTop: 13, padding: 18, borderRadius: radius.xxl, borderWidth: 1, borderColor: '#FBE0C8' },
  topKicker: { fontSize: 12.5, color: '#9a6a47', fontWeight: '700', letterSpacing: 0.3 },
  topName: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  topSub: { fontSize: 12.5, color: '#9a6a47', fontWeight: '500', marginTop: 1 },
  trendVal: { fontSize: 10.5, fontWeight: '700', color: colors.muted },
  trendLabel: { fontSize: 10.5, fontWeight: '600', color: '#b0b4bc' },
  detailHead: {
    flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  detailBack: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  detailName: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  detailSub: { fontSize: 12, color: colors.muted, fontWeight: '500' },
  detailTag: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 12, borderRadius: 20 },
  detailTagText: { fontSize: 12, fontWeight: '700' },
  detailNote: { fontSize: 13, color: colors.muted, fontWeight: '500', lineHeight: 20, marginTop: 10 },
  topicName: { fontSize: 13, fontWeight: '600', color: colors.body },
  topicDropdownBtn: {
    marginTop: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.white,
    borderWidth: 1.5, borderColor: colors.borderSoft,
  },
  topicDropdownText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink },
  topicMenu: {
    marginTop: 6, padding: 5, borderRadius: 14, borderWidth: 1, borderColor: colors.borderSoft,
  },
  topicMenuItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10,
  },
  topicMenuItemText: { flex: 1, fontSize: 13.5, fontWeight: '500', color: colors.ink },
  topicMenuPct: { fontSize: 12.5, fontWeight: '700' },
  practiceBtn: {
    marginTop: 20, padding: 14, borderRadius: 15, backgroundColor: colors.accent, alignItems: 'center',
    ...shadow.button,
  },
  practiceText: { color: '#fff', fontSize: 14.5, fontWeight: '600' },
});
