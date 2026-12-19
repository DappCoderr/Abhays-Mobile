import { parseJsonField } from '../helpers';

export { parseJsonField };

const SECTION_PALETTE = [
  { color: '#3B5BDB', bg: '#EAF0FF' }, // Introduction — blue (Board)
  { color: '#FB7124', bg: '#FFF0E6' }, // Main Body — orange (Board)
  { color: '#2F9E44', bg: '#E7F6EC' }, // Conclusion — green (Board)
];

/**
 * Formats paper/subject codes (e.g., `paper2` -> `Paper 2`, `GS2` -> `GS 2`)
 * consistently with web `EvaluationDetails.jsx`.
 */
export function formatDisplaySubject(subjectVal, fallback = 'General Studies') {
  if (!subjectVal) return fallback;
  const raw = String(subjectVal).trim();
  const compact = raw.toLowerCase().replace(/\s+/g, '');
  if (/^paper[1-4]$/.test(compact)) return `Paper ${compact.slice(-1)}`;
  if (/^gs[1-4]$/.test(compact)) return `GS ${compact.slice(-1)}`;
  return raw;
}

/**
 * Formats an evaluation `created_at` timestamp into `DD Mon YYYY` (matching web `en-IN`).
 */
export function formatSubmittedDate(value, fallback = 'Recently') {
  if (!value) return fallback;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10) || fallback;
  try {
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return String(value).slice(0, 10);
  }
}

function normalizeExpectationStatus(rawStatus) {
  const s = String(rawStatus || '').toLowerCase();
  if (s === 'met') return 'met';
  if (s === 'partially_met' || s === 'partial') return 'partially_met';
  return 'not_met';
}

function toStringList(val) {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') return item.text || item.point || item.message || '';
      return String(item || '');
    }).filter(Boolean);
  }
  if (typeof val === 'string') return [val];
  return [];
}

/**
 * Normalizes `POST /ai/answers/evaluate` and `GET /ai/answers/evaluations/:id`
 * payloads (supporting both Python object schemas used in web `EvaluationDetails.jsx`
 * and legacy/mock array shapes).
 */
export function normalizeEvaluationReport(evalData, fallback = {}) {
  if (!evalData || typeof evalData !== 'object') return null;

  const feedback =
    parseJsonField(evalData.detailed_feedback, null) ||
    parseJsonField(evalData.ai_evaluation, null) ||
    {};

  const evalMeta = feedback.evaluationMeta || {};
  const totalScore = feedback.totalScore || {};

  const score = Number(evalData.overall_score ?? totalScore.score ?? 0);
  const maxScore = Number(
    evalMeta.maximumMarks ??
    totalScore.max ??
    evalData.maximum_marks ??
    fallback.marks ??
    15
  );
  const wordLimit = Number(evalMeta.wordLimit ?? fallback.wordLimit ?? 150);
  const pct = Math.min(100, Math.max(0, Math.round((score / Math.max(1, maxScore)) * 100)));

  const questionText =
    evalData.question?.question_en ||
    evalData.question?.question_hi ||
    evalData.Question?.question_en ||
    evalData.Question?.question_hi ||
    evalData.question_text ||
    fallback.questionText ||
    '';

  const subject = formatDisplaySubject(
    evalMeta.subject ||
    evalData.question?.subject?.name_en ||
    evalData.Question?.subject?.name_en ||
    evalData.subject ||
    fallback.paper,
    'GS 1'
  );

  // Core expectations: `{ contentRequirements: [{ status, text }] }` or `string[]`
  const rawCore = feedback.coreExpectations;
  let coreExpectations = [];
  if (Array.isArray(rawCore)) {
    coreExpectations = rawCore
      .map((d) => {
        if (typeof d === 'string') return { text: d, status: 'met', met: true };
        const status = d?.status ? normalizeExpectationStatus(d.status) : 'met';
        return { text: d?.text || d?.point || '', status, met: status === 'met' };
      })
      .filter((d) => d.text);
  } else if (rawCore && Array.isArray(rawCore.contentRequirements)) {
    coreExpectations = rawCore.contentRequirements
      .map((d) => {
        const status = normalizeExpectationStatus(d?.status);
        return { text: d?.text || d?.point || '', status, met: status === 'met' };
      })
      .filter((d) => d.text);
  }

  // Sections: `{ introduction, mainBody, conclusion }` object or `Array`
  const strengthsArr = toStringList(parseJsonField(evalData.strengths, evalData.strengths));
  const gapsArr = toStringList(parseJsonField(evalData.areas_for_improvement, evalData.areas_for_improvement));
  const suggArr = toStringList(parseJsonField(evalData.suggestions, evalData.suggestions));

  const mapSection = (sec, keyLabel, idx, fallbackStrength, fallbackGap, fallbackSugg) => {
    const pal = SECTION_PALETTE[idx % SECTION_PALETTE.length];
    const wellItems = toStringList(sec.whatWentWell || sec.strengths || sec.well || fallbackStrength);
    const gapItems = toStringList(sec.missingGaps || sec.gaps || sec.gap || fallbackGap);
    const improveItems = toStringList(sec.specificImprovements || sec.suggestions || sec.improve || fallbackSugg);
    return {
      id: sec.id || keyLabel,
      key: sec.title || sec.name || sec.key || keyLabel,
      bg: pal.bg,
      color: pal.color,
      scoreObtained: sec.score?.obtained ?? 0,
      scoreOutOf: sec.score?.outOf ?? null,
      scoreText: sec.score?.outOf ? `Score : ${sec.score.obtained ?? 0}/${sec.score.outOf}` : '',
      wrote: sec.studentSubmission || sec.wrote || sec.summary || '',
      wellItems,
      gapItems,
      improveItems,
      well: wellItems.join('\n• '),
      gap: gapItems.join('\n• '),
      improve: improveItems.join('\n• '),
    };
  };

  const rawSections = feedback.sections;
  let sections = [];
  if (Array.isArray(rawSections)) {
    sections = rawSections.map((sec, idx) =>
      mapSection(sec || {}, `Section ${idx + 1}`, idx, strengthsArr[idx], gapsArr[idx], suggArr[idx])
    );
  } else if (rawSections && typeof rawSections === 'object') {
    const orderedKeys = ['introduction', 'mainBody', 'conclusion'];
    const keys = [
      ...orderedKeys.filter((k) => rawSections[k]),
      ...Object.keys(rawSections).filter((k) => !orderedKeys.includes(k)),
    ];
    sections = keys.map((k, idx) => {
      const defaultTitle = k === 'mainBody' ? 'Main Body' : k.charAt(0).toUpperCase() + k.slice(1);
      return mapSection(rawSections[k] || {}, defaultTitle, idx);
    });
  }

  return {
    id: evalData.id ?? evalData.evaluation_id ?? null,
    score,
    maxScore,
    wordLimit,
    pct,
    subject,
    submittedDate: formatSubmittedDate(evalData.created_at, evalData.evaluation_id ? 'Just now' : 'Recently'),
    studentAnswer: evalData.student_answer || evalData.studentAnswerText || fallback.studentAnswer || '',
    questionText,
    remarkTitle: totalScore.remarkTitle || '',
    remarkDescription: totalScore.remarkDescription || '',
    coreExpectations,
    sections,
    modelAnswer: feedback.modelAnswer || null,
  };
}
