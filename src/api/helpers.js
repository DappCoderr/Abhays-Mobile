const GATE_ERROR_CODES = new Set([
  'QUOTA_EXCEEDED',
  'NO_SUBSCRIPTION',
  'FEATURE_DISABLED',
  'FEATURE_GATED',
  'MONTHLY_LIMIT_EXCEEDED',
  'DAILY_LIMIT_EXCEEDED',
]);

/** Returns localized text with graceful fallback between English and Hindi fields. */
export function pickLocalized(en, hi, language = 'en') {
  if (language === 'hi') return hi || en || '';
  return en || hi || '';
}

/** Extracts an array payload from varied backend response envelopes. */
export function extractList(raw, ...keys) {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const key of [...keys, 'rows', 'items']) {
    if (Array.isArray(raw[key])) return raw[key];
  }
  return [];
}

/** True when a backend 403 error represents a subscription or quota gate. */
export function isSubscriptionGateError(errorCode) {
  return Boolean(errorCode && GATE_ERROR_CODES.has(String(errorCode).toUpperCase()));
}

/** Attaches `courseId` to query params when set and not already explicitly overridden. */
export function withCourseQuery(query, courseId) {
  const next = { ...(query || {}) };
  if (courseId !== null && courseId !== undefined && next.courseId === undefined && next.course_id === undefined) {
    next.courseId = courseId;
  }
  return next;
}

/** Formats a Date as `YYYY-MM-DD` in local time. */
export function formatDateYMD(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Safely parses JSON-stringified backend fields (e.g. `test_config`, `detailed_feedback`,
 * or `ai_notes`), returning `fallback` on empty or malformed input.
 */
export function parseJsonField(val, fallback = null) {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
}

/** Parses numeric strings or numbers (stripping optional `%`), returning `fallback` if non-finite. */
export function toFiniteNumber(rawValue, fallback = 0) {
  if (rawValue === null || rawValue === undefined || rawValue === '') return fallback;
  const num = typeof rawValue === 'string'
    ? parseFloat(rawValue.replace(/%/g, '').trim())
    : Number(rawValue);
  return Number.isFinite(num) ? num : fallback;
}

/** Formats percentage strings/numbers (e.g. `"82%"`, `82`, `null`) without `NaN%`. */
export function formatPercent(rawValue, fallback = 0) {
  return `${Math.round(toFiniteNumber(rawValue, fallback))}%`;
}
