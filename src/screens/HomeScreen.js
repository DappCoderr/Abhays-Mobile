import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator, Modal } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow, statBox, statPalette, colFor, barGradientFor } from '../theme';
import { Card, Bar, CheckBox, Tag, Sheet } from '../components/ui';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Separator,
  Skeleton,
  Text as UIText,
} from '../components/reusables';
import Icon from '../components/Icon';
import Translate, { useTranslate } from '../components/Translate';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import { useAnnouncements, useCourses, useDashboardInit } from '../hooks/useDashboard';
import { useSubjectAnalytics } from '../hooks/useAnalytics';
import { useDailyGoals } from '../hooks/usePlanner';
import { useNewsFeed } from '../hooks/useNews';
import { extractList, formatDateYMD, pickLocalized } from '../api/helpers';
import { getWeakSubjectRecommendations, normalizeSubjectAnalytics } from '../api/mappers/analytics';

const TOOLS = [
  { key: 'pyq', label: 'PYQs', icon: 'book', bg: colors.accentTint, fg: colors.accentDark },
  { key: 'practice', label: 'Practice', icon: 'target', bg: colors.blueBg, fg: colors.blue },
  { key: 'evaluate', label: 'Evaluate', icon: 'edit', bg: colors.greenBg, fg: colors.green },
  { key: 'planner', label: 'Planner', icon: 'calendarAlt', bg: colors.purpleBg, fg: colors.purple },
];

const PEEK_PALETTES = [
  { catBg: colors.accentTint, catFg: colors.accentDark, grad: ['#FFE7CC', '#FFD3A6'] },
  { catBg: colors.blueBg, catFg: colors.blue, grad: ['#D3E4FF', '#B8D0FF'] },
  { catBg: colors.greenBg, catFg: colors.green, grad: ['#D3F0DB', '#B0E5C0'] },
];

export default function HomeScreen() {
  const { state, set, update, go } = useApp();
  const { language, toggleLanguage } = useLanguage();
  const insets = useSafeAreaInsets();
  const [notifOpen, setNotifOpen] = useState(false);

  const {
    courses,
    activeCourseId,
    activeCourseName,
    selectCourse,
    loading: coursesLoading,
    switching: courseSwitching,
    switchError,
  } = useCourses();

  const dashQ = useDashboardInit();
  const goalsQ = useDailyGoals();
  const announcementsQ = useAnnouncements({ limit: 10 });
  const newsQ = useNewsFeed({ date: formatDateYMD() });
  const subjQ = useSubjectAnalytics();

  const weakRec = useMemo(() => {
    const normalized = normalizeSubjectAnalytics(subjQ.data?.subjects, state.language || language);
    return getWeakSubjectRecommendations(normalized, 40);
  }, [subjQ.data, state.language, language]);

  const dash = dashQ.data || {};
  const dashStats = dash.stats || {};
  const dailyGoals = useMemo(() => (Array.isArray(goalsQ.data) ? goalsQ.data : []), [goalsQ.data]);
  const announcements = useMemo(() => extractList(announcementsQ.data, 'rows'), [announcementsQ.data]);

  const newsPeek = useMemo(() => extractList(newsQ.data, 'articles', 'rows').slice(0, 5), [newsQ.data]);

  const streakDays = useMemo(() => {
    if (!dailyGoals.length) return 0;
    return Math.max(...dailyGoals.map((g) => Number(g.streak || 0)));
  }, [dailyGoals]);

  const targetTotals = useMemo(() => {
    if (dailyGoals.length) {
      const target = dailyGoals.reduce((acc, g) => acc + Number(g.target || 0), 0);
      const completed = dailyGoals.reduce((acc, g) => acc + Number(g.completed || 0), 0);
      const pct = target > 0 ? Math.min(100, Math.round((completed / target) * 100)) : 0;
      return { completed, target, pct, left: Math.max(0, target - completed) };
    }
    const totalGoals = Number(dashStats.totalGoals || 0);
    const completedGoals = Number(dashStats.completedGoals || 0);
    const pct = totalGoals > 0 ? Math.min(100, Math.round((completedGoals / totalGoals) * 100)) : 0;
    return { completed: completedGoals, target: totalGoals, pct, left: Math.max(0, totalGoals - completedGoals) };
  }, [dailyGoals, dashStats.totalGoals, dashStats.completedGoals]);

  const planRows = useMemo(() => {
    if (dailyGoals.length) {
      return dailyGoals.map((g) => ({
        key: String(g.id),
        title: g.goal_name || 'Daily goal',
        sub: `${g.completed ?? 0} / ${g.target ?? 0} completed`,
        tag: g.is_completed ? 'Done' : `${g.progress_percentage ?? 0}%`,
        tagBg: g.is_completed ? colors.greenBg : colors.blueBg,
        tagFg: g.is_completed ? colors.green : colors.blue,
        done: Boolean(g.is_completed) || Boolean(state.homePlanChecks?.[String(g.id)]),
      }));
    }
    const schedules = Array.isArray(dash.planner?.schedules) ? dash.planner.schedules.slice(0, 3) : [];
    return schedules.map((sc, i) => ({
      key: String(sc.id ?? i),
      title: sc.title || 'Study session',
      sub: sc.activity_type || `Day ${sc.day_number || 1}`,
      tag: sc.is_completed ? 'Done' : 'Planned',
      tagBg: sc.is_completed ? colors.greenBg : colors.accentTint,
      tagFg: sc.is_completed ? colors.green : colors.accentDark,
      done: Boolean(sc.is_completed) || Boolean(state.homePlanChecks?.[String(sc.id ?? i)]),
    }));
  }, [dailyGoals, dash.planner, state.homePlanChecks]);

  const doneCount = planRows.filter((p) => p.done).length;
  const stats = [
    [String(dashStats.pyqAttempts ?? dash.pyqProgress?.totalAttempted ?? 0), 'PYQs Attempted'],
    [String(dashStats.totalTests ?? 0), 'Tests Taken'],
    [`${Math.round(Number(dashStats.averageScore ?? 0))}%`, 'Avg Score'],
  ];

  const onTool = (key) => {
    if (key === 'pyq') go.practice();
    else if (key === 'practice') go.tests();
    else if (key === 'evaluate') go.mainsEval();
    else go.planner();
  };

  const toggleLang = () => toggleLanguage();

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18, paddingBottom: 96 }} showsVerticalScrollIndicator={false}>
      {/* top bar */}
      <View style={s.topRow}>
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <Pressable onPress={go.profile} hitSlop={6} accessibilityRole="button" accessibilityLabel="Open profile" style={s.squareBtn}>
            <Icon name="menu" size={20} color={colors.ink} strokeWidth={2.2} />
          </Pressable>
          <Pressable
            onPress={() => set({ courseOpen: !state.courseOpen })}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Switch course"
            style={{ flexShrink: 1, minWidth: 0 }}
          >
            <Text style={s.courseLabel}><Translate>COURSE</Translate></Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <Text style={[s.courseName, { flexShrink: 1 }]} numberOfLines={1}>{activeCourseName || state.course}</Text>
              <Icon name={state.courseOpen ? 'chevronUp' : 'chevronDown'} size={17} color={colors.ink} strokeWidth={2.6} />
            </View>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 0 }}>
          <Pressable
            onPress={toggleLang}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Switch language, currently ${(language || 'en').toUpperCase()}`}
            style={s.langBtn}
          >
            <Icon name="globe" size={19} color={colors.ink} strokeWidth={1.9} />
            <View style={s.langBadge}>
              <Text style={s.langCode}>{(language || 'en').toUpperCase()}</Text>
            </View>
          </Pressable>
          <Pressable onPress={go.openPro} hitSlop={6} accessibilityRole="button" accessibilityLabel="Upgrade to PRO">
            <LinearGradient colors={['#FFD97A', colors.amber]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.proBtn}>
              <Icon name="star" size={12} color="#7a4a00" fill="#7a4a00" strokeWidth={0} />
              <Text style={s.proText}>PRO</Text>
            </LinearGradient>
          </Pressable>
          <Pressable onPress={() => setNotifOpen(true)} hitSlop={6} accessibilityRole="button" accessibilityLabel="View announcements" style={s.smallBtn}>
            <Icon name="bell" size={19} color={colors.ink} />
            {announcements.length > 0 ? <View style={s.dot} /> : null}
          </Pressable>
        </View>
      </View>

      {switchError ? (
        <Alert variant="destructive" style={{ marginTop: 12, alignItems: 'center' }}>
          <Icon name="alertCircle" size={18} color={colors.red} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <AlertDescription style={{ color: colors.red }}>{switchError}</AlertDescription>
          </View>
        </Alert>
      ) : null}
      {dashQ.error && !dashQ.data ? (
        <Alert variant="destructive" style={{ marginTop: 12, alignItems: 'center' }}>
          <Icon name="alertCircle" size={18} color={colors.red} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <AlertTitle style={{ color: colors.red }}>Could not load dashboard</AlertTitle>
            <AlertDescription style={{ color: colors.red }}>{dashQ.error}</AlertDescription>
          </View>
          <Button variant="outline" size="sm" onPress={dashQ.refetch} style={{ minHeight: 34, paddingHorizontal: 12 }}>
            <UIText style={{ fontSize: 12.5 }}>Retry</UIText>
          </Button>
        </Alert>
      ) : null}

      {/* overview hero */}
      <LinearGradient colors={[colors.accent, colors.accentDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <View style={[s.heroBlob, { right: -34, top: -34, width: 130, height: 130 }]} />
        <View style={[s.heroBlob, { right: 34, bottom: -40, width: 90, height: 90, opacity: 0.07 }]} />
        <Text style={s.heroKicker}>PRACTICE OVERVIEW</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12, marginTop: 10 }}>
          {dashQ.loading && !dashQ.data ? (
            <ActivityIndicator size="small" color="#fff" style={{ marginVertical: 14 }} />
          ) : (
            <Text style={s.heroDays}>{dashStats.totalAvailable ?? 0}</Text>
          )}
          <Text style={s.heroCaption} numberOfLines={2}>
            {`TESTS READY IN\n${String(activeCourseName || state.course || 'COURSE').toUpperCase()}`}
          </Text>
        </View>
      </LinearGradient>

      {/* stat row */}
      <View style={s.statRow}>
        {dashQ.loading && !dashQ.data ? (
          [0, 1, 2].map((idx) => (
            <View key={idx} style={[s.stat, s.statSkeleton]}>
              <Skeleton style={{ width: 42, height: 24, borderRadius: 8 }} />
              <Skeleton style={{ width: 58, height: 11, borderRadius: 6, marginTop: 8 }} />
            </View>
          ))
        ) : (
          stats.map(([num, label], i) => (
            <View key={label} style={[s.stat, statBox(statPalette[i])]}>
              <Text style={[s.statNum, { color: statPalette[i] }]} numberOfLines={1}>{num}</Text>
              <Text style={s.statLabel} numberOfLines={2}><Translate>{label}</Translate></Text>
            </View>
          ))
        )}
      </View>

      {/* streak + target */}
      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12, marginTop: 16 }}>
        <Card style={[s.half, { flexDirection: 'row', alignItems: 'center', gap: 11 }]}>
          <View style={[s.tile44, { backgroundColor: colors.accentTint }]}>
            <Icon name="flame" size={23} color={colors.accentDark} fill={colors.accent} strokeWidth={1.2} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
              <Text style={s.bigNum} numberOfLines={1}>{streakDays}</Text>
              <Text style={s.smallMuted} numberOfLines={1}><Translate>days</Translate></Text>
            </View>
            <Text style={s.caption} numberOfLines={1}><Translate>Study streak</Translate></Text>
          </View>
        </Card>

        <Card style={[s.half, { justifyContent: 'center' }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
            <Text style={[s.targetLabel, { flexShrink: 1 }]} numberOfLines={1}><Translate>Today's target</Translate></Text>
            <Text style={s.targetVal}>{targetTotals.completed}/{targetTotals.target}</Text>
          </View>
          <Bar pct={targetTotals.pct} height={8} style={{ marginTop: 10 }} />
          <Text style={[s.caption, { fontSize: 11, marginTop: 7 }]} numberOfLines={1}>
            {targetTotals.target > 0 ? `${targetTotals.left} left today` : 'Set daily goals'}
          </Text>
        </Card>
      </View>

      {/* today's plan */}
      <Card style={{ marginTop: 18, padding: 17 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={s.h2}><Translate>Today's plan</Translate></Text>
          <Text style={s.countLabel}>{doneCount} / {planRows.length} done</Text>
        </View>
        <View style={{ marginTop: 12 }}>
          {goalsQ.loading && !planRows.length ? (
            <View style={{ gap: 12, paddingVertical: 6 }}>
              {[0, 1].map((idx) => (
                <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Skeleton style={{ width: 24, height: 24, borderRadius: 8 }} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Skeleton style={{ width: '68%', height: 14, borderRadius: 6 }} />
                    <Skeleton style={{ width: '42%', height: 11, borderRadius: 6 }} />
                  </View>
                </View>
              ))}
            </View>
          ) : goalsQ.error && !planRows.length ? (
            <Alert variant="destructive" style={{ alignItems: 'center' }}>
              <Icon name="alertCircle" size={16} color={colors.red} />
              <AlertDescription style={{ flex: 1, color: colors.red }}>{goalsQ.error}</AlertDescription>
              <Button variant="outline" size="sm" onPress={goalsQ.refetch} style={{ minHeight: 34, paddingHorizontal: 12 }}>
                <UIText style={{ fontSize: 12.5 }}>Retry</UIText>
              </Button>
            </Alert>
          ) : planRows.length ? (
            planRows.map((p, idx) => (
              <View key={p.key}>
                {idx > 0 ? <Separator style={{ opacity: 0.5 }} /> : null}
                <Pressable
                  onPress={() => update((st) => ({ homePlanChecks: { ...(st.homePlanChecks || {}), [p.key]: !st.homePlanChecks?.[p.key] } }))}
                  style={s.planRow}
                >
                  <CheckBox
                    checked={p.done}
                    onPress={() => update((st) => ({ homePlanChecks: { ...(st.homePlanChecks || {}), [p.key]: !st.homePlanChecks?.[p.key] } }))}
                    style={p.done ? { backgroundColor: colors.green } : null}
                  />
                  <View style={{ flex: 1, minWidth: 0, opacity: p.done ? 0.5 : 1 }}>
                    <Text style={[s.planTitle, p.done && { textDecorationLine: 'line-through' }]} numberOfLines={1}>{p.title}</Text>
                    <Text style={s.planSub} numberOfLines={1}>{p.sub}</Text>
                  </View>
                  {!p.done ? <Tag label={p.tag} bg={p.tagBg} fg={p.tagFg} /> : null}
                </Pressable>
              </View>
            ))
          ) : (
            <Pressable onPress={go.planner} accessibilityRole="button" style={s.emptyPlanRow}>
              <View style={[s.tile40, { backgroundColor: colors.purpleBg }]}>
                <Icon name="calendarAlt" size={19} color={colors.purple} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.planTitle}>No active plan yet</Text>
                <Text style={s.planSub}>Tap to generate your personalised study plan.</Text>
              </View>
              <Icon name="chevronRight" size={18} color="#C9C1B6" strokeWidth={2.4} />
            </Pressable>
          )}
        </View>
      </Card>

      {/* weak subject recommendation / practice callout */}
      <WeakRecommendationCard
        weakRec={weakRec}
        loading={subjQ.loading}
        courseName={activeCourseName || state.course}
        subjectCount={(dash.studyMaterialSubjects || []).length}
        onSelectSubject={go.createTest}
        onFallbackPractice={go.practice}
      />

      {/* tools */}
      <View style={s.toolRow}>
        {TOOLS.map((t) => (
          <Pressable
            key={t.key}
            onPress={() => onTool(t.key)}
            accessibilityRole="button"
            accessibilityLabel={t.label}
            style={({ pressed }) => [s.tool, pressed && { transform: [{ scale: 0.96 }], opacity: 0.9 }]}
          >
            <View style={[s.tile40, { backgroundColor: t.bg }]}>
              <Icon name={t.icon} size={20} color={t.fg} />
            </View>
            <Text style={s.toolLabel} numberOfLines={1}><Translate>{t.label}</Translate></Text>
          </Pressable>
        ))}
      </View>

      {/* news peek */}
      <View style={s.sectionHead}>
        <Text style={s.h2}><Translate>News</Translate></Text>
        <Pressable onPress={go.news} hitSlop={10} accessibilityRole="button" accessibilityLabel="See all news">
          <Text style={s.seeAll}><Translate>See all</Translate></Text>
        </Pressable>
      </View>
      {newsQ.loading && !newsPeek.length ? (
        <ActivityIndicator size="small" color={colors.accent} style={{ paddingVertical: 14 }} />
      ) : newsPeek.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 12, paddingBottom: 4 }}>
          {newsPeek.map((art, idx) => {
            const pal = PEEK_PALETTES[idx % PEEK_PALETTES.length];
            const cat = art.gs_paper || art.category || 'News';
            const title = pickLocalized(art.title, art.title_hi, state.language);
            return (
              <Card
                key={art.id ?? idx}
                onPress={() => set({ newsOpen: true, newsArticleId: art.id, newsArticle: art })}
                style={s.peekCard}
              >
                <LinearGradient colors={pal.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.peekImg}>
                  <Text style={s.peekImgText}>{art.source || 'NEWS'}</Text>
                </LinearGradient>
                <View style={{ padding: 11 }}>
                  <Tag
                    label={cat}
                    bg={pal.catBg}
                    fg={pal.catFg}
                    style={{ borderRadius: 8, paddingVertical: 2, paddingHorizontal: 8 }}
                    textStyle={{ fontSize: 11 }}
                  />
                  <Text style={s.peekTitle} numberOfLines={3}>{title}</Text>
                </View>
              </Card>
            );
          })}
        </ScrollView>
      ) : (
        <Card onPress={go.news} style={s.emptyNewsCard}>
          <View style={[s.tile40, { backgroundColor: colors.accentTint }]}>
            <Icon name="news" size={19} color={colors.accentDark} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.planTitle}>No stories loaded for today</Text>
            <Text style={s.planSub}>Tap to browse News & Current Affairs.</Text>
          </View>
          <Icon name="chevronRight" size={18} color="#C9C1B6" strokeWidth={2.4} />
        </Card>
      )}

      <View style={s.watermarkWrap} pointerEvents="none">
        <Text style={s.watermark}>अभ्यास</Text>
      </View>

      <Sheet visible={notifOpen} onClose={() => setNotifOpen(false)}>
        <View style={{ paddingHorizontal: 20 }}>
          <Text style={s.sheetTitle}><Translate>Announcements</Translate></Text>
          {announcementsQ.loading && !announcements.length ? (
            <ActivityIndicator size="small" color={colors.accent} style={{ paddingVertical: 18 }} />
          ) : announcementsQ.error && !announcements.length ? (
            <Alert variant="destructive" style={{ marginTop: 12, alignItems: 'center' }}>
              <Icon name="alertCircle" size={16} color={colors.red} />
              <AlertDescription style={{ flex: 1, color: colors.red }}>{announcementsQ.error}</AlertDescription>
              <Button variant="outline" size="sm" onPress={announcementsQ.refetch} style={{ minHeight: 34, paddingHorizontal: 12 }}>
                <UIText style={{ fontSize: 12.5 }}>Retry</UIText>
              </Button>
            </Alert>
          ) : announcements.length ? (
            <ScrollView style={{ maxHeight: 420, marginTop: 12 }} contentContainerStyle={{ gap: 12, paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
              {announcements.map((a) => (
                <Card key={a.id} style={{ padding: 13, backgroundColor: colors.surface }}>
                  <Text style={s.planTitle}>{pickLocalized(a.title, a.titleHi, state.language)}</Text>
                  <Text style={[s.planSub, { marginTop: 4 }]}>{pickLocalized(a.content, a.contentHi, state.language)}</Text>
                </Card>
              ))}
            </ScrollView>
          ) : (
            <Text style={[s.planSub, { marginTop: 10 }]}><Translate>No announcements right now.</Translate></Text>
          )}
        </View>
      </Sheet>
      </ScrollView>

      <Modal
        visible={Boolean(state.courseOpen)}
        transparent
        animationType="fade"
        onRequestClose={() => set({ courseOpen: false })}
        statusBarTranslucent
      >
        <View style={[s.courseModalWrap, { paddingTop: insets.top + 66 }]}>
          <Pressable
            onPress={() => set({ courseOpen: false })}
            style={StyleSheet.absoluteFillObject}
            accessibilityRole="button"
            accessibilityLabel="Close course picker"
          />
          <Card style={s.courseMenu}>
            <Text style={s.courseMenuTitle}><Translate>Select course</Translate></Text>
            <Separator style={{ marginBottom: 4 }} />
            {coursesLoading && !courses.length ? (
              <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.accent} />
              </View>
            ) : courses.length ? (
              <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                {courses.map((c, idx) => {
                  const on = activeCourseId ? Number(c.id) === Number(activeCourseId) : c.name === state.course;
                  const label = pickLocalized(c.name_en, c.name_hi, state.language) || c.name;
                  return (
                    <View key={c.id}>
                      {idx > 0 ? <Separator style={{ marginHorizontal: 10, width: 'auto', opacity: 0.45 }} /> : null}
                      <Pressable
                        disabled={courseSwitching}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on, disabled: courseSwitching }}
                        onPress={() => selectCourse(c)}
                        style={[s.courseItem, on && { backgroundColor: colors.accentSoft }, courseSwitching && { opacity: 0.7 }]}
                      >
                        <Text style={[s.courseItemText, on && { color: colors.accentDark }]} numberOfLines={1}>{label}</Text>
                        <Icon
                          name="checkBold"
                          size={17}
                          color={on ? colors.accent : 'transparent'}
                          strokeWidth={3}
                        />
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={{ padding: 12, fontSize: 13, color: colors.muted }}>No courses available</Text>
            )}
          </Card>
        </View>
      </Modal>
    </View>
  );
}

function WeakRecommendationCard({ weakRec, loading, courseName, subjectCount, onSelectSubject, onFallbackPractice }) {
  const practiceLabel = useTranslate('Practice');
  const mode = weakRec?.mode || 'empty';
  const items = weakRec?.subjects || [];

  if (mode === 'empty' || !items.length) {
    const subText = loading && !subjectCount
      ? 'Loading your subject performance…'
      : subjectCount
      ? `${subjectCount} subjects ready to practice`
      : 'Practice topic-wise previous year questions';

    return (
      <Pressable onPress={onFallbackPractice}>
        <LinearGradient colors={['#FFF6EF', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.weakCard}>
          <View style={[s.tile46, { backgroundColor: '#FFE0CC' }]}>
            <Icon name="trendDown" size={23} color={colors.accentDark} strokeWidth={2.1} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Badge variant="brand" style={{ paddingHorizontal: 8, paddingVertical: 2 }} textStyle={{ fontSize: 10, letterSpacing: 0.5 }}>
              <UIText><Translate>PYQ PRACTICE</Translate></UIText>
            </Badge>
            <Text style={s.weakTitle}>{`${courseName || 'Course'} question bank`}</Text>
            <Text style={s.caption}><Translate>{subText}</Translate></Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={s.weakCta}>{practiceLabel}</Text>
            <Icon name="chevronRight" size={16} color={colors.accentDark} strokeWidth={2.6} />
          </View>
        </LinearGradient>
      </Pressable>
    );
  }

  if (items.length === 1) {
    const sub = items[0];
    const hint = mode === 'below_threshold'
      ? 'Below 40% accuracy · Create a practice test'
      : 'Lowest accuracy across subjects · Tap to practice';

    return (
      <Pressable onPress={() => onSelectSubject(sub)}>
        <LinearGradient colors={['#FFF6EF', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.weakCard}>
          <View style={[s.tile46, { backgroundColor: '#FFE0CC' }]}>
            <Icon name="trendDown" size={23} color={colors.accentDark} strokeWidth={2.1} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Badge variant="destructive" style={{ paddingHorizontal: 8, paddingVertical: 2 }} textStyle={{ fontSize: 10, letterSpacing: 0.5 }}>
              <UIText><Translate>NEEDS WORK</Translate></UIText>
            </Badge>
            <Text style={s.weakTitle} numberOfLines={1}>{`${sub.name} — ${sub.pct}% accuracy`}</Text>
            <Text style={s.caption}><Translate>{hint}</Translate></Text>
            <Bar pct={sub.pct} gradient={barGradientFor(sub.pct)} height={5} style={{ marginTop: 8 }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={s.weakCta}>{practiceLabel}</Text>
            <Icon name="chevronRight" size={16} color={colors.accentDark} strokeWidth={2.6} />
          </View>
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <LinearGradient colors={['#FFF6EF', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.weakCard, s.weakMultiCard]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={[s.tile46, { backgroundColor: '#FFE0CC' }]}>
          <Icon name="trendDown" size={23} color={colors.accentDark} strokeWidth={2.1} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Badge variant="destructive" style={{ paddingHorizontal: 8, paddingVertical: 2 }} textStyle={{ fontSize: 10, letterSpacing: 0.5 }}>
            <UIText><Translate>NEEDS WORK</Translate></UIText>
          </Badge>
          <Text style={s.weakTitle}><Translate>{`${items.length} subjects below 40%`}</Translate></Text>
          <Text style={s.caption}><Translate>Tap a subject to create a practice test</Translate></Text>
        </View>
      </View>

      <View style={s.weakList}>
        {items.map((sub, idx) => (
          <Pressable
            key={`${sub.id ?? sub.name}-${idx}`}
            onPress={() => onSelectSubject(sub)}
            style={[s.weakSubRow, idx > 0 && s.weakSubRowBorder]}
          >
            <View style={[s.weakSubTile, { backgroundColor: sub.tile }]}>
              <Text style={{ fontSize: 16 }}>{sub.emoji}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <Text style={s.weakSubName} numberOfLines={1}>{sub.name}</Text>
                <Text style={[s.weakSubPct, { color: colFor(sub.pct) }]}>{`${sub.pct}%`}</Text>
              </View>
              <Bar pct={sub.pct} gradient={barGradientFor(sub.pct)} height={5} style={{ marginTop: 6 }} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={s.weakCta}>{practiceLabel}</Text>
              <Icon name="chevronRight" size={16} color={colors.accentDark} strokeWidth={2.6} />
            </View>
          </Pressable>
        ))}
      </View>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  squareBtn: {
    width: 42, height: 42, borderRadius: 13, backgroundColor: colors.white,
    borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center',
  },
  smallBtn: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: colors.white,
    borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center',
  },
  langBtn: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: colors.white,
    borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', position: 'relative',
  },
  langBadge: {
    position: 'absolute', bottom: 2, right: 2, paddingHorizontal: 3, borderRadius: 4,
    backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.white,
  },
  langCode: { fontSize: 7.5, fontWeight: '800', color: colors.accentDark },
  dot: {
    position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4,
    backgroundColor: colors.accent, borderWidth: 1.5, borderColor: '#fff',
  },
  proBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 38,
    borderRadius: 12,
    shadowColor: '#F5A623', shadowOpacity: 0.6, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4,
  },
  proText: { color: '#7a4a00', fontSize: 12.5, fontWeight: '700' },
  courseLabel: { fontSize: 10.5, color: colors.muted, fontWeight: '600', letterSpacing: 0.7 },
  courseName: { fontSize: 20, fontWeight: '700', lineHeight: 22, letterSpacing: -0.3, color: colors.ink },
  courseModalWrap: {
    flex: 1,
    backgroundColor: 'rgba(20,20,30,0.34)',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    paddingLeft: 18,
    paddingRight: 18,
  },
  courseMenu: {
    width: 240,
    maxWidth: '88%',
    padding: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
  courseMenuTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
  },
  courseItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    paddingVertical: 11, paddingHorizontal: 13, borderRadius: 11,
  },
  courseItemText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  hero: {
    marginTop: 16, borderRadius: 26, padding: 20, overflow: 'hidden',
    shadowColor: colors.accentDark, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6,
  },
  heroBlob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' },
  heroKicker: { fontSize: 11.5, fontWeight: '700', color: 'rgba(255,255,255,0.95)', letterSpacing: 1.4 },
  heroDays: { fontSize: 56, fontWeight: '700', color: '#fff', letterSpacing: -1.5, lineHeight: 56 },
  heroCaption: { flex: 1, fontSize: 19, fontWeight: '700', color: '#fff', lineHeight: 22, letterSpacing: -0.2 },
  statRow: { flexDirection: 'row', alignItems: 'stretch', gap: 11, marginTop: 16 },
  stat: { flex: 1, minWidth: 0, paddingVertical: 15, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  statSkeleton: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
  },
  statNum: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5, lineHeight: 28 },
  statLabel: { fontSize: 11.5, color: colors.muted, fontWeight: '600', marginTop: 6, textAlign: 'center' },
  half: { flex: 1, padding: 14 },
  tile44: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tile46: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tile40: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  bigNum: { fontSize: 22, fontWeight: '700', color: colors.ink, lineHeight: 24 },
  smallMuted: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  caption: { fontSize: 12, color: colors.muted, fontWeight: '500', marginTop: 3 },
  targetLabel: { fontSize: 12.5, fontWeight: '600', color: colors.body },
  targetVal: { fontSize: 13, fontWeight: '700', color: colors.accent },
  h2: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  countLabel: { fontSize: 13, fontWeight: '600', color: colors.muted },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  planTitle: { fontSize: 15.5, fontWeight: '500', color: colors.ink },
  planSub: { fontSize: 12.5, color: colors.mutedLight, fontWeight: '500', marginTop: 1 },
  weakCard: {
    marginTop: 16, borderRadius: radius.xxl, borderWidth: 1.5, borderColor: '#FBD9C4',
    padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, ...shadow.card,
  },
  weakMultiCard: { flexDirection: 'column', alignItems: 'stretch', gap: 0 },
  weakKicker: { fontSize: 10.5, fontWeight: '700', color: colors.accentDark, letterSpacing: 0.7 },
  weakTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2, marginTop: 2, color: colors.ink },
  weakCta: { fontSize: 13, fontWeight: '700', color: colors.accentDark },
  weakList: { marginTop: 12, borderTopWidth: 1, borderTopColor: '#F5DFD0', paddingTop: 4 },
  weakSubRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10 },
  weakSubRowBorder: { borderTopWidth: 1, borderTopColor: '#F5DFD0' },
  weakSubTile: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  weakSubName: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.ink },
  weakSubPct: { fontSize: 13, fontWeight: '700' },
  toolRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  tool: {
    flex: 1, backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border,
    paddingVertical: 13, paddingHorizontal: 6, alignItems: 'center', gap: 8, ...shadow.card,
  },
  emptyPlanRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6,
  },
  emptyNewsCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
  },
  toolLabel: { fontSize: 11.5, fontWeight: '600', color: colors.ink },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 24, marginBottom: 12 },
  seeAll: { fontSize: 13.5, fontWeight: '600', color: colors.accent },
  peekCard: { width: 174, overflow: 'hidden', padding: 0 },
  peekImg: { height: 94, alignItems: 'center', justifyContent: 'center' },
  peekImgText: { fontSize: 10.5, fontWeight: '700', color: 'rgba(31,36,48,0.45)', letterSpacing: 0.7 },
  peekTitle: { fontSize: 13.5, fontWeight: '600', lineHeight: 17, marginTop: 7, color: colors.ink },
  watermarkWrap: { height: 78, marginTop: 20, alignItems: 'center', overflow: 'hidden', justifyContent: 'flex-end' },
  watermark: { fontSize: 104, fontWeight: '700', letterSpacing: -2, lineHeight: 112, marginBottom: -26, color: 'rgba(31,36,48,0.05)' },
  sheetTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
});
