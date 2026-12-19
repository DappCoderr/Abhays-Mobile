import { pickLocalized, toFiniteNumber } from '../helpers';

const SUBJ_TILES = ['#EEEAFB', '#FBEFE6', '#E6F3EC', '#E6F1FB', '#FBEAF4', '#FEF5DE', '#FDECEC'];
const SUBJ_EMOJIS = ['⚖️', '🏛️', '🗺️', '🔬', '🎨', '📰', '💰'];

export function subjectVisual(name, idx = 0) {
  const s = String(name || '').toLowerCase();
  if (s.includes('polity') || s.includes('constit') || s.includes('gov')) return { emoji: '⚖️', tile: '#EEEAFB' };
  if (s.includes('hist') || s.includes('raj')) return { emoji: '🏛️', tile: '#FBEFE6' };
  if (s.includes('geog') || s.includes('map')) return { emoji: '🗺️', tile: '#E6F3EC' };
  if (s.includes('sci') || s.includes('tech') || s.includes('bio') || s.includes('phys')) return { emoji: '🔬', tile: '#E6F1FB' };
  if (s.includes('art') || s.includes('cult')) return { emoji: '🎨', tile: '#FBEAF4' };
  if (s.includes('current') || s.includes('news') || s.includes('affair')) return { emoji: '📰', tile: '#FEF5DE' };
  if (s.includes('econ') || s.includes('fin') || s.includes('budget')) return { emoji: '💰', tile: '#FDECEC' };
  if (s.includes('env') || s.includes('ecol')) return { emoji: '🌿', tile: '#E3F5F8' };
  if (s.includes('ethic')) return { emoji: '🧭', tile: '#FEF5DE' };
  if (s.includes('math') || s.includes('csat') || s.includes('quant') || s.includes('reason')) return { emoji: '🔢', tile: '#E6F1FB' };
  return { emoji: SUBJ_EMOJIS[idx % SUBJ_EMOJIS.length], tile: SUBJ_TILES[idx % SUBJ_TILES.length] };
}

function resolveSubjectPct(su, attempted, correct) {
  const rawPct = su?.averagePercentage;
  if (rawPct !== null && rawPct !== undefined && rawPct !== '' && Number.isFinite(Number(rawPct))) {
    return Math.max(0, Math.min(100, Math.round(Number(rawPct))));
  }
  if (attempted > 0) {
    return Math.max(0, Math.min(100, Math.round((correct / attempted) * 100)));
  }
  return null;
}

/**
 * Normalizes `/student/analytics/subject-wise` items into uniform UI objects,
 * skipping duplicate subjects and entries without valid progress data.
 */
export function normalizeSubjectAnalytics(rawSubjects, language = 'en') {
  if (!Array.isArray(rawSubjects)) return [];

  const seen = new Set();
  const list = [];

  rawSubjects.forEach((su, i) => {
    if (!su || typeof su !== 'object') return;

    const nameEn = String(su.name ?? su.name_en ?? '').trim();
    const nameHi = String(su.nameHi ?? su.name_hi ?? '').trim();
    const name = String(pickLocalized(nameEn, nameHi, language) || nameEn || nameHi || '').trim();
    if (!name) return;

    const id = su.id ?? su.subject_id ?? null;
    const dedupeKey = id !== null && id !== undefined && id !== ''
      ? `id:${id}`
      : `name:${(nameEn || name).toLowerCase()}`;
    if (seen.has(dedupeKey)) return;

    const attempted = Number(su.totalAttempts ?? 0);
    const correct = Number(su.correctAnswers ?? 0);
    const incorrect = Number(su.incorrectAnswers ?? Math.max(0, attempted - correct));
    const pct = resolveSubjectPct(su, attempted, correct);
    if (pct === null) return;

    seen.add(dedupeKey);
    const vis = subjectVisual(nameEn || name, i);

    list.push({
      id,
      emoji: vis.emoji,
      tile: vis.tile,
      name,
      nameEn,
      nameHi,
      pct,
      attempted,
      correct,
      incorrect,
      total: Number(su.totalQuestions ?? su.totalAttempts ?? 0),
    });
  });

  return list;
}

/**
 * Selects weak subject recommendations from normalized Analytics subject progress:
 * - Case A: all subjects strictly below `threshold` (40%), sorted weakest first.
 * - Case B: when none are below `threshold`, the single subject with the lowest percentage.
 */
export function getWeakSubjectRecommendations(subjects, threshold = 40) {
  const valid = Array.isArray(subjects)
    ? subjects.filter((s) => s && s.name && Number.isFinite(Number(s.pct)))
    : [];

  if (!valid.length) {
    return { mode: 'empty', subjects: [] };
  }

  const belowThreshold = valid
    .filter((s) => Number(s.pct) < threshold)
    .sort((a, b) => Number(a.pct) - Number(b.pct));

  if (belowThreshold.length > 0) {
    return { mode: 'below_threshold', subjects: belowThreshold };
  }

  const sorted = [...valid].sort((a, b) => Number(a.pct) - Number(b.pct));
  return { mode: 'lowest', subjects: [sorted[0]] };
}

/**
 * Normalizes `/student/analytics/performance?period=...` (with optional fallback
 * to `/student/analytics/weekly-activity`) into period summary + bar chart points.
 */
export function normalizePerformancePeriod(perfData, weeklyData) {
  const perf = perfData?.summary ? perfData : (perfData?.data || {});
  const summary = perf?.summary || {};
  const perfChart = perf?.performanceChart;
  const actChart = perf?.activityChart;

  let points = [];
  let metric = 'accuracy';

  const perfLabels = Array.isArray(perfChart?.labels) ? perfChart.labels : [];
  const perfValues = Array.isArray(perfChart?.datasets?.[0]?.data) ? perfChart.datasets[0].data : [];
  const actLabels = Array.isArray(actChart?.labels) ? actChart.labels : [];
  const actValues = Array.isArray(actChart?.datasets?.[0]?.data) ? actChart.datasets[0].data : [];

  if (perfLabels.length && perfValues.length) {
    points = perfLabels.slice(-6).map((lbl, idx) => {
      const s = String(lbl || '');
      const shortLbl = /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.slice(5) : s;
      const val = Math.max(0, Math.min(100, Math.round(toFiniteNumber(perfValues[Math.max(0, perfLabels.length - 6) + idx], 0))));
      return { label: shortLbl, value: val, display: `${val}%` };
    });
  } else if (actLabels.length && actValues.length) {
    metric = 'count';
    const tailLabels = actLabels.slice(-6);
    const offset = Math.max(0, actLabels.length - 6);
    const tailVals = tailLabels.map((_, idx) => Math.max(0, toFiniteNumber(actValues[offset + idx], 0)));
    const maxVal = Math.max(1, ...tailVals);
    points = tailLabels.map((lbl, idx) => {
      const s = String(lbl || '');
      const shortLbl = /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.slice(5) : s;
      const rawCount = tailVals[idx];
      return { label: shortLbl, value: Math.round((rawCount / maxVal) * 100), display: `${rawCount}` };
    });
  } else {
    const trendRaw = weeklyData?.activity || weeklyData?.weekly || weeklyData?.rows || weeklyData;
    if (Array.isArray(trendRaw) && trendRaw.length) {
      points = trendRaw.slice(-6).map((x, idx) => {
        const val = Math.max(0, Math.min(100, Math.round(toFiniteNumber(x.accuracy ?? x.percentage ?? x.count, 0))));
        return { label: String(x.label || x.day || x.week || `W${idx + 1}`), value: val, display: `${val}%` };
      });
    }
  }

  return {
    totalTests: Math.round(toFiniteNumber(summary.totalTests, 0)),
    totalQuestionsPracticed: Math.round(toFiniteNumber(summary.totalQuestionsPracticed, 0)),
    averagePerformance: Math.round(toFiniteNumber(summary.averagePerformance, 0)),
    metric,
    points,
  };
}

/**
 * Filters Analytics subjects strictly to subjects belonging to the active course
 * when a course subject list is available (`course > subject`).
 */
export function filterSubjectsByCourse(subjects, courseSubjectsData, activeCourseId) {
  if (!Array.isArray(subjects)) return [];
  const rawCatalog = courseSubjectsData?.subjects || courseSubjectsData?.rows || courseSubjectsData;
  if (!Array.isArray(rawCatalog) || !rawCatalog.length) return subjects;

  const scopedCatalog = activeCourseId
    ? rawCatalog.filter((sj) => !sj?.course_id || Number(sj.course_id) === Number(activeCourseId))
    : rawCatalog;
  if (!scopedCatalog.length) return subjects;

  const allowedIds = new Set();
  const allowedNames = new Set();
  scopedCatalog.forEach((sj) => {
    if (!sj) return;
    if (sj.id !== null && sj.id !== undefined && sj.id !== '') allowedIds.add(String(sj.id));
    [sj.name, sj.name_en, sj.name_hi].forEach((n) => {
      if (n) allowedNames.add(String(n).trim().toLowerCase());
    });
  });

  return subjects.filter((su) => {
    if (su.id !== null && su.id !== undefined && allowedIds.has(String(su.id))) return true;
    return [su.name, su.nameEn, su.nameHi].some((n) => n && allowedNames.has(String(n).trim().toLowerCase()));
  });
}

/**
 * Merges attempted PYQ topic stats (`/student/analytics/topic-wise`) with the
 * course > subject topic catalog (`/student/subjects/:id/topics`), strictly
 * keeping only topics belonging to that `course > subject`.
 */
export function mergeSubjectTopics(topicWiseData, subjectTopicsData, language = 'en', subjectId = null) {
  const analyticsRaw = topicWiseData?.topics || topicWiseData?.rows || topicWiseData;
  const catalogRaw = subjectTopicsData?.topics || subjectTopicsData?.rows || subjectTopicsData;

  const statsById = new Map();
  const statsByName = new Map();

  const resolveName = (tp) => String(
    pickLocalized(tp?.name ?? tp?.name_en ?? tp?.topic_name, tp?.nameHi ?? tp?.name_hi, language) ||
    tp?.name ||
    tp?.name_en ||
    tp?.topic_name ||
    ''
  ).trim();

  if (Array.isArray(analyticsRaw)) {
    analyticsRaw.forEach((tp) => {
      if (!tp || typeof tp !== 'object') return;
      if (subjectId && tp.subject?.id != null && Number(tp.subject.id) !== Number(subjectId)) return;
      const name = resolveName(tp);
      if (!name) return;
      const id = tp.id ?? tp.topic_id ?? null;
      const attempted = Number(tp.questionsAttempted ?? tp.attempted ?? 0);
      const correct = Number(tp.correctAnswers ?? tp.correct ?? 0);
      const pct = Math.max(0, Math.min(100, Math.round(Number(tp.accuracy ?? tp.averagePercentage ?? tp.percentage ?? 0))));
      const stat = { attempted, correct, pct, hasAttempts: attempted > 0 || pct > 0 };
      if (id !== null && id !== undefined && id !== '') statsById.set(String(id), stat);
      statsByName.set(name.toLowerCase(), stat);
    });
  }

  // Strictly scope to course > subject catalog when available.
  if (Array.isArray(catalogRaw) && catalogRaw.length) {
    const seen = new Set();
    const list = [];
    catalogRaw.forEach((tp) => {
      if (!tp || typeof tp !== 'object') return;
      if (subjectId && tp.subjectId != null && Number(tp.subjectId) !== Number(subjectId)) return;
      const name = resolveName(tp);
      if (!name) return;
      const id = tp.id ?? tp.topic_id ?? null;
      const dedupeKey = id !== null && id !== undefined && id !== '' ? `id:${id}` : `name:${name.toLowerCase()}`;
      if (seen.has(dedupeKey) || seen.has(`name:${name.toLowerCase()}`)) return;
      seen.add(dedupeKey);
      seen.add(`name:${name.toLowerCase()}`);

      const matchedStat =
        (id !== null && id !== undefined ? statsById.get(String(id)) : null) ||
        statsByName.get(name.toLowerCase()) ||
        { attempted: 0, correct: 0, pct: 0, hasAttempts: false };

      list.push({
        id,
        name,
        pct: matchedStat.pct,
        attempted: matchedStat.attempted,
        correct: matchedStat.correct,
        hasAttempts: matchedStat.hasAttempts,
      });
    });
    return list;
  }

  // Fallback when catalog is empty/unavailable: only return subject-matched analytics topics.
  if (!Array.isArray(analyticsRaw)) return [];
  const seen = new Set();
  const list = [];
  analyticsRaw.forEach((tp) => {
    if (!tp || typeof tp !== 'object') return;
    if (subjectId && tp.subject?.id != null && Number(tp.subject.id) !== Number(subjectId)) return;
    const name = resolveName(tp);
    if (!name) return;
    const id = tp.id ?? tp.topic_id ?? null;
    const key = id !== null && id !== undefined && id !== '' ? `id:${id}` : `name:${name.toLowerCase()}`;
    if (seen.has(key) || seen.has(`name:${name.toLowerCase()}`)) return;
    seen.add(key);
    seen.add(`name:${name.toLowerCase()}`);
    const attempted = Number(tp.questionsAttempted ?? tp.attempted ?? 0);
    const correct = Number(tp.correctAnswers ?? tp.correct ?? 0);
    const pct = Math.max(0, Math.min(100, Math.round(Number(tp.accuracy ?? tp.averagePercentage ?? tp.percentage ?? 0))));
    list.push({ id, name, pct, attempted, correct, hasAttempts: attempted > 0 || pct > 0 });
  });
  return list;
}
