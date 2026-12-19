import { extractList, formatPercent, parseJsonField, pickLocalized } from '../helpers';

export const TEST_FILTER_OPTIONS = [
  'All',
  'Sectional',
  'Full Length',
  'Current Affairs',
  'PYQ',
  'Self Generated',
];

export const TEST_CATEGORY_META = {
  sectional: { bg: '#EAF0FF', fg: '#3B5BDB', icon: 'bookMark', label: 'Sectional' },
  full: { bg: '#FFF0E6', fg: '#E8590C', icon: 'clipboardCheck', label: 'Full Length' },
  ca: { bg: '#E7F6EC', fg: '#2F9E44', icon: 'newsShort', label: 'Current Affairs' },
  pyq: { bg: '#F0EAFB', fg: '#7048E8', icon: 'bookOpen', label: 'PYQ' },
  self: { bg: '#E7F6EC', fg: '#2F9E44', icon: 'sliders', label: 'Self Generated' },
};

function parseTestConfig(rawConfig) {
  const parsed = parseJsonField(rawConfig, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

/**
 * Excludes Mega Test and Test Series rows from Daily Practice Test listings,
 * matching web `PracticeTest.jsx` (`normalizeTestListResponse`).
 */
export function isPracticeTestEligible(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (raw.test_type === 'mega_test' || raw.is_mega_test || raw.test_type === 'test_series') {
    return false;
  }
  return true;
}

/**
 * Extracts practice test rows from backend envelopes (`{ data: [...], total, page }`,
 * `{ tests: [...] }`, `{ rows: [...] }`, or a raw array).
 */
export function extractTestList(raw) {
  return extractList(raw, 'data', 'tests', 'rows').filter(isPracticeTestEligible);
}

/** Formats percentage strings/numbers (e.g. `"82%"`, `82`, `null`) without `NaN%`. */
export const formatAccuracyPct = (rawValue) => formatPercent(rawValue, 0);

/** Classifies a test row into one of `TEST_CATEGORY_META` keys. */
export function classifyTest(raw, isCustom = false) {
  if (isCustom || raw?.student_gen === 1 || raw?.isCustom || raw?.cat === 'self') return 'self';
  const typeStr = String(raw?.test_type || raw?.testType || raw?.category || raw?.cat || '').toLowerCase();
  if (typeStr.includes('current') || typeStr === 'ca' || typeStr.includes('news')) return 'ca';
  if (typeStr.includes('full') || typeStr.includes('mock') || raw?.is_multi_subject === true) return 'full';
  if (typeStr === 'pyq' || raw?.is_pyq === 1 || raw?.is_pyq === true) return 'pyq';
  return 'sectional';
}

/**
 * Normalizes a system test (`/student/new/available-tests`) or custom test
 * (`/student/custom-tests`) record into a uniform UI model.
 */
export function normalizeTestItem(raw, isCustom = false, language = 'en') {
  const cat = classifyTest(raw, isCustom);
  const testConfig = parseTestConfig(raw?.test_config || raw?.config);

  const customKeyword = raw?.keyword_name && raw.keyword_name !== 'General' ? raw.keyword_name : '';
  const localizedTitle = pickLocalized(
    raw?.title_en || raw?.test_name || raw?.title || raw?.name,
    raw?.title_hi || raw?.test_name_hi || raw?.name_hi,
    language,
  );
  const name = (cat === 'self'
    ? (raw?.test_name || raw?.name || (customKeyword && localizedTitle && customKeyword !== localizedTitle ? `${localizedTitle} · ${customKeyword}` : customKeyword || localizedTitle))
    : localizedTitle) || 'Practice Test';

  const qs = Number(
    raw?.questionCount ??
    raw?.total_questions ??
    raw?.questionsCount ??
    raw?.qs ??
    raw?.question_count ??
    raw?.questions ??
    10
  );

  const parsedDuration = typeof raw?.duration === 'number'
    ? raw.duration
    : parseInt(String(raw?.duration || ''), 10);
  const defaultMins = cat === 'self' ? Math.max(5, qs * 2) : 60;
  const mins = Number(
    testConfig.time_limit ??
    raw?.duration_mins ??
    raw?.time_limit ??
    (Number.isFinite(parsedDuration) && parsedDuration > 0 ? parsedDuration : defaultMins)
  );

  const attempts = Number(raw?.attemptCount ?? raw?.attemptsCount ?? raw?.attempt_count ?? (raw?.latestAttempt ? 1 : 0));
  const bestPct = raw?.bestPercentage ?? raw?.best_score_percentage ?? raw?.latestAttempt?.percentage;
  const hasScore = bestPct !== undefined && bestPct !== null && bestPct !== '';
  const done = Boolean(raw?.isAttempted || raw?.done || raw?.status === 'attempted' || attempts > 0 || hasScore);

  return {
    id: raw?.id ?? raw?.test_id,
    name,
    topic: customKeyword,
    cat,
    qs: Number.isFinite(qs) ? qs : 10,
    time: `${Number.isFinite(mins) && mins > 0 ? mins : defaultMins} min`,
    durationMins: Number.isFinite(mins) && mins > 0 ? mins : defaultMins,
    done,
    attempts: Number.isFinite(attempts) ? attempts : 0,
    score: hasScore ? `${Math.round(Number(bestPct))}%` : (raw?.score || ''),
    scoreNum: hasScore ? Number(bestPct) : -1,
    attemptId: raw?.latestAttemptId ?? raw?.latestAttempt?.id ?? raw?.attemptId ?? null,
    isCustom: Boolean(cat === 'self' || isCustom),
    createdAt: raw?.created_at || raw?.createdAt || '',
    raw,
  };
}
