import { pickLocalized } from '../helpers';
import { pyqApi } from '../services/pyq';

export { pickLocalized as pickLocalizedText };

export function isMcqCategory(category) {
  const s = String(category || '').trim().toLowerCase();
  if (!s) return false;
  return /\bmcq(s)?\b/.test(s) || s === 'pre' || s === 'prelims';
}

export function isMcqQuestion(item) {
  if (!item) return true;
  const raw = item.raw || item;
  const qType = String(raw?.question_type ?? item.question_type ?? '').trim().toLowerCase();
  const modeType = String(raw?.qtype ?? item.qtype ?? '').trim().toLowerCase();
  if (qType === 'mcq' || qType === 'match' || modeType === 'pre') return true;
  // Mains subjective (`text`) questions store their model answer in `answers[0]`.
  if (qType === 'text' || qType === 'subjective') return false;
  if (isMcqCategory(item.category ?? raw?.category)) return true;
  const optCount = Array.isArray(item.opts) ? item.opts.length : Array.isArray(raw?.answers) ? raw.answers.length : 0;
  return optCount > 1;
}

export function getMainsPaperOrder(paper) {
  const s = String(paper || '').trim();
  const gsMatch = s.match(/gs\s*(?:paper\s*)?(\d+)/i);
  if (gsMatch) return Number(gsMatch[1]);
  const romanMatch = s.match(/gs\s*(?:paper\s*)?(iv|iii|ii|i)\b/i);
  if (romanMatch) {
    const map = { i: 1, ii: 2, iii: 3, iv: 4 };
    return map[romanMatch[1].toLowerCase()] ?? 999;
  }
  return 999;
}

export function formatMainsPaperLabel(paper) {
  const s = String(paper || '').trim();
  if (!s) return '';
  const gsMatch = s.match(/^gs\s*(?:paper\s*)?(\d+)$/i);
  if (gsMatch) return `GS Paper ${gsMatch[1]}`;
  const romanMatch = s.match(/^gs\s*(?:paper\s*)?(iv|iii|ii|i)$/i);
  if (romanMatch) {
    const map = { i: 1, ii: 2, iii: 3, iv: 4 };
    return `GS Paper ${map[romanMatch[1].toLowerCase()]}`;
  }
  return s;
}

function cleanRichText(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function usableRichText(val) {
  const cleaned = cleanRichText(val);
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (cleaned === '0' || lower === 'null' || lower === 'undefined') return '';
  return cleaned;
}

/**
 * Normalizes backend PYQ question shapes (from `/student/pyq/unified/questions`
 * or `/student/new/error-notes-questions`) into the uniform UI shape.
 */
export function normalizeDifficulty(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'easy' || s === 'low') return 'Easy';
  if (s === 'hard' || s === 'difficult' || s === 'high') return 'Hard';
  if (s === 'medium' || s === 'moderate') return 'Medium';
  return raw ? String(raw) : 'Medium';
}

export function normalizePyqQuestion(raw, language = 'en') {
  if (!raw) return null;

  if (Array.isArray(raw.opts) && typeof raw.q === 'string') {
    return {
      ...raw,
      id: raw.id ?? null,
      answerIds: raw.answerIds || [],
      subjectId: raw.subjectId ?? null,
      bookmarked: Boolean(raw.bookmarked),
    };
  }

  const rawAnswers = Array.isArray(raw.answers) ? raw.answers : (Array.isArray(raw.options) ? raw.options : []);
  const answers = rawAnswers.map((a, idx) => (
    typeof a === 'string'
      ? { id: idx, answer_en: a, is_correct: raw.correct_answer === idx || raw.correctOptionId === idx ? 1 : 0 }
      : a
  ));
  const opts = answers.map((a) => cleanRichText(pickLocalized(a.answer_en || a.text, a.answer_hi || a.text, language)));
  const answerIds = answers.map((a) => a.id);
  let correctIdx = answers.findIndex((a) => a.is_correct === 1 || a.is_correct === true || a.is_correct === '1');
  if (correctIdx < 0 && typeof raw.correct_answer === 'number') {
    correctIdx = raw.correct_answer;
  } else if (correctIdx < 0 && raw.correctOptionId) {
    const letterIdx = ['A', 'B', 'C', 'D'].indexOf(String(raw.correctOptionId).toUpperCase());
    if (letterIdx >= 0) correctIdx = letterIdx;
  }

  const subjectObj = raw.subject || raw.Subject || null;
  const subjectName = subjectObj
    ? pickLocalized(subjectObj.name_en, subjectObj.name_hi, language)
    : (raw.subject_name || raw.subjectName || raw.category || '');

  const isMainsRow =
    String(raw.qtype || '').toLowerCase() === 'mains' ||
    String(raw.question_type || '').toLowerCase() === 'text';

  const solEn = usableRichText(raw.question_detail_solution) || usableRichText(raw.explanation) || usableRichText(raw.solution_en);
  const solHi = usableRichText(raw.solution_hindi);
  const firstAns = answers[0] || raw.answer || null;
  const ansEn = isMainsRow ? usableRichText(firstAns?.answer_en) : '';
  const ansHi = isMainsRow ? usableRichText(firstAns?.answer_hi) : '';

  const explain =
    language === 'hi'
      ? (solHi || solEn || ansHi || ansEn || '')
      : (solEn || solHi || ansEn || ansHi || '');

  return {
    id: raw.id ?? raw.question_id ?? null,
    q: cleanRichText(
      pickLocalized(raw.question_en || raw.questionEn || raw.question_text || raw.text, raw.question_hi, language) ||
      raw.question ||
      ''
    ),
    opts,
    answerIds,
    correct: correctIdx >= 0 ? correctIdx : 0,
    year: raw.pyq_year ? String(raw.pyq_year) : (raw.year ? String(raw.year) : ''),
    diff: normalizeDifficulty(raw.difficulty),
    subject: subjectName,
    subjectId: subjectObj?.id ?? raw.subject_id ?? null,
    topic: pickLocalized(raw.topic?.name_en || raw.topic_name, raw.topic?.name_hi, language),
    category: raw.category || subjectObj?.category || '',
    exam: raw.pyq_exam || '',
    marks: raw.marks ?? raw.max_marks ?? null,
    words: raw.word_limit ?? raw.wordLimit ?? raw.wordlimit ?? raw.words ?? null,
    explain,
    bookmarked: Boolean(raw.bookmark || raw.is_bookmarked || raw.bookmarked),
    raw,
  };
}

export function normalizeErrorNoteItem(raw, language = 'en') {
  const qRaw = raw?.question || raw?.Question || raw;
  const base = normalizePyqQuestion(qRaw, language);
  if (!base) return null;

  const selectedAnswerId = raw?.selected_answer ?? raw?.selectedAnswer ?? null;
  const correctAnswerId = raw?.correct_answer ?? raw?.correctAnswer ?? null;

  let yourIdx = selectedAnswerId !== null
    ? base.answerIds.findIndex((id) => String(id) === String(selectedAnswerId))
    : -1;
  if (yourIdx < 0 && typeof selectedAnswerId === 'number' && selectedAnswerId < base.opts.length) {
    yourIdx = selectedAnswerId;
  }

  let correctIdx = base.correct;
  if (correctAnswerId !== null) {
    const found = base.answerIds.findIndex((id) => String(id) === String(correctAnswerId));
    if (found >= 0) correctIdx = found;
  }

  return {
    ...base,
    logId: raw?.log_id ?? raw?.id ?? null,
    correct: correctIdx,
    your: yourIdx >= 0 ? yourIdx : ((correctIdx + 1) % Math.max(base.opts.length, 1)),
  };
}

/** Fetches up to `limit` similar PYQs in the same subject & course, excluding `question.id`. */
export async function fetchSimilarPyqQuestions(question, { courseId, language = 'en', fallbackPool = [], limit = 5 } = {}) {
  try {
    const res = await pyqApi.getUnifiedQuestions({
      qtype: 'pre',
      ...(question?.subjectId ? { subjectIds: String(question.subjectId) } : {}),
      ...(courseId ? { courseId } : {}),
      sort: 'random',
      limit: limit + 1,
    });
    const rows = Array.isArray(res?.data) ? res.data : [];
    const similar = rows
      .map((item) => normalizePyqQuestion(item, language))
      .filter((item) => item && item.id !== question?.id)
      .slice(0, limit);
    if (similar.length) return similar;
  } catch {}
  const fallback = fallbackPool.filter((x) => x && x.id !== question?.id).slice(0, limit);
  return fallback.length ? fallback : (question ? [question] : []);
}
