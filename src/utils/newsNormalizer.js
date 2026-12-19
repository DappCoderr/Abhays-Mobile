import { colors } from '../theme';
import { pickLocalized } from '../api/helpers';

function toText(val, isHi) {
  if (val == null || val === '') return '';
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (Array.isArray(val)) return val.map((v) => toText(v, isHi)).filter(Boolean).join(', ');
  if (typeof val === 'object') {
    if (val.term || val.definition) {
      return [val.term, val.definition].filter(Boolean).join(': ');
    }
    if (val.fact_concept || val.fact_concept_hi) {
      const fact = pickLocalized(val.fact_concept, val.fact_concept_hi, isHi ? 'hi' : 'en');
      const linkage = pickLocalized(val.static_linkage, val.static_linkage_hi, isHi ? 'hi' : 'en');
      return [fact, linkage].filter(Boolean).join(' — ');
    }
    if (val.analytical_note || val.analytical_note_hi) {
      const note = pickLocalized(val.analytical_note, val.analytical_note_hi, isHi ? 'hi' : 'en');
      return [val.gs_paper_topic, note].filter(Boolean).join(': ');
    }
    if (val.explanation || val.explanation_hi) {
      const expl = pickLocalized(val.explanation, val.explanation_hi, isHi ? 'hi' : 'en');
      const papers = Array.isArray(val.connected_papers) ? val.connected_papers.join(', ') : '';
      return [papers, expl].filter(Boolean).join(': ');
    }
    const candidate = val.text || val.content || val.title || val.summary;
    if (typeof candidate === 'string') return candidate;
    return Object.values(val)
      .filter((v) => typeof v === 'string' || typeof v === 'number')
      .map(String)
      .join(' · ');
  }
  return '';
}

function toStringArray(val, isHi) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((v) => toText(v, isHi)).filter(Boolean);
  const s = toText(val, isHi);
  return s ? [s] : [];
}

function normalizeDetailedInsights(insights, isHi) {
  if (!insights) return null;
  if (typeof insights === 'string') {
    const trimmed = insights.trim();
    return trimmed ? { mode: 'text', text: trimmed } : null;
  }
  if (Array.isArray(insights)) {
    const items = insights.map((item) => toText(item, isHi)).filter(Boolean);
    return items.length ? { mode: 'list', items } : null;
  }
  if (typeof insights === 'object') {
    const sections = [];
    if (insights.context) {
      const text = toText(insights.context, isHi);
      if (text) sections.push({ title: 'Context', text });
    }
    const listSpecs = [
      ['causes', 'Causes'],
      ['impacts', 'Impacts'],
    ];
    listSpecs.forEach(([key, title]) => {
      const items = toStringArray(insights[key], isHi);
      if (items.length) sections.push({ title, items });
    });
    if (insights.stakeholders) {
      const list = toStringArray(insights.stakeholders, isHi);
      if (list.length) sections.push({ title: 'Stakeholders', text: list.join(', ') });
    }
    const tailSpecs = [
      ['challenges', 'Challenges'],
      ['way_forward', 'Way Forward'],
    ];
    tailSpecs.forEach(([key, title]) => {
      const items = toStringArray(insights[key], isHi);
      if (items.length) sections.push({ title, items });
    });
    if (sections.length) return { mode: 'sections', sections };
    const fallback = toText(insights, isHi);
    return fallback ? { mode: 'text', text: fallback } : null;
  }
  return null;
}

function formatDetailedInsights(insights, isHi) {
  const normalized = normalizeDetailedInsights(insights, isHi);
  if (!normalized) return '';
  if (normalized.mode === 'text') return normalized.text;
  if (normalized.mode === 'list') return normalized.items.join('\n• ');
  return normalized.sections
    .map((sec) => `${sec.title}: ${sec.text || sec.items.join(', ')}`)
    .join('\n\n');
}

function normalizeExamRelevance(rel, isHi) {
  if (!rel || typeof rel !== 'object') return null;
  const prelims = toStringArray(rel.prelims, isHi);
  const mains = toStringArray(rel.mains, isHi);
  const interlinkages = toStringArray(rel.interlinkages, isHi);
  if (!prelims.length && !mains.length && !interlinkages.length) return null;
  return { prelims, mains, interlinkages };
}

function normalizeKeyConcepts(list, isHi) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      if (!item) return null;
      if (typeof item === 'object') {
        const term = toText(item.term || item.title, isHi);
        const definition = toText(item.definition || item.description || item.explanation, isHi);
        if (term || definition) return { term, definition };
        const fallback = toText(item, isHi);
        return fallback ? { term: '', definition: fallback } : null;
      }
      const text = toText(item, isHi);
      return text ? { term: '', definition: text } : null;
    })
    .filter(Boolean);
}

function normalizePrelimsPoints(rawPoints, lang) {
  if (!Array.isArray(rawPoints)) return [];
  return rawPoints
    .map((pt) => {
      if (!pt) return null;
      if (typeof pt === 'string' || typeof pt === 'number') {
        return { fact: String(pt) };
      }
      if (typeof pt !== 'object') return null;
      const fact = pickLocalized(pt.fact_concept, pt.fact_concept_hi, lang) || toText(pt, lang === 'hi');
      const staticLinkage = pickLocalized(pt.static_linkage, pt.static_linkage_hi, lang);
      const mcqAngle = pickLocalized(pt.possible_mcq_angle, pt.possible_mcq_angle_hi, lang);
      const trapAlert = pickLocalized(pt.trap_alert, pt.trap_alert_hi, lang);
      const recentOverlap = typeof pt.recent_exam_overlap === 'string' ? pt.recent_exam_overlap : toText(pt.recent_exam_overlap, lang === 'hi');
      if (!fact && !staticLinkage && !mcqAngle && !trapAlert) return null;
      return { fact, staticLinkage, mcqAngle, trapAlert, recentOverlap };
    })
    .filter(Boolean);
}

function normalizeMainsPoints(rawPoints, lang) {
  if (!Array.isArray(rawPoints)) return [];
  return rawPoints
    .map((pt) => {
      if (!pt) return null;
      if (typeof pt === 'string' || typeof pt === 'number') {
        return { note: String(pt) };
      }
      if (typeof pt !== 'object') return null;
      const paperTopic = typeof pt.gs_paper_topic === 'string' ? pt.gs_paper_topic : toText(pt.gs_paper_topic, lang === 'hi');
      const note = pickLocalized(pt.analytical_note, pt.analytical_note_hi, lang) || (!pt.gs_paper_topic ? toText(pt, lang === 'hi') : '');
      const valueAddition = pickLocalized(pt.value_addition, pt.value_addition_hi, lang);
      const possibleQuestion = pickLocalized(pt.possible_question_framing, pt.possible_question_framing_hi, lang);
      const wayForward = pickLocalized(pt.way_forward_balanced_view, pt.way_forward_balanced_view_hi, lang);
      if (!paperTopic && !note && !valueAddition && !possibleQuestion && !wayForward) return null;
      return { paperTopic, note, valueAddition, possibleQuestion, wayForward };
    })
    .filter(Boolean);
}

function normalizeInterlinkages(rawLinks, lang) {
  if (!Array.isArray(rawLinks)) return [];
  return rawLinks
    .map((lk) => {
      if (!lk) return null;
      if (typeof lk === 'string') return { papers: '', explanation: lk };
      if (typeof lk !== 'object') return null;
      const papers = Array.isArray(lk.connected_papers)
        ? lk.connected_papers.join(', ')
        : (typeof lk.connected_papers === 'string' ? lk.connected_papers : '');
      const explanation = pickLocalized(lk.explanation, lk.explanation_hi, lang) || toText(lk, lang === 'hi');
      if (!papers && !explanation) return null;
      return { papers, explanation };
    })
    .filter(Boolean);
}

function parseAiNotes(rawAi) {
  if (!rawAi) return {};
  if (typeof rawAi === 'string') {
    try {
      const parsed = JSON.parse(rawAi);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof rawAi === 'object' && !Array.isArray(rawAi) ? rawAi : {};
}

function stripHindiFromPointArray(arr) {
  if (!Array.isArray(arr)) return arr;
  return arr.filter((p) => p && typeof p === 'object').map((p) => {
    const out = {};
    Object.keys(p).forEach((k) => {
      if (!k.endsWith('_hi')) out[k] = p[k];
    });
    return out;
  });
}

function stripHindiFromAiNotes(ai) {
  const copy = {};
  Object.keys(ai).forEach((k) => {
    if (!k.endsWith('_hi')) copy[k] = ai[k];
  });
  if (Array.isArray(copy.prelims_specific_points)) {
    copy.prelims_specific_points = stripHindiFromPointArray(copy.prelims_specific_points);
  }
  if (Array.isArray(copy.mains_specific_points)) {
    copy.mains_specific_points = stripHindiFromPointArray(copy.mains_specific_points);
  }
  if (Array.isArray(copy.interlinkages)) {
    copy.interlinkages = stripHindiFromPointArray(copy.interlinkages);
  }
  return copy;
}

const MAX_NEWS_ARTICLES = 20;
const SAFE_NEWS_PAYLOAD_CHARS = 180000;

/**
 * Builds the exact English-normalized `articles` payload expected by
 * `POST /api/v1/ai/questions/generate-from-news` (matching web `NewsSection.jsx`),
 * while enforcing the backend's 20-article and 200,000-character Zod limits.
 */
export function buildNewsMcqPayload(items) {
  if (!Array.isArray(items) || !items.length) return [];

  const payload = [];
  // Account for JSON array wrapper + commas (`[]`).
  let runningChars = 2;

  for (const a of items.slice(0, MAX_NEWS_ARTICLES)) {
    if (!a) continue;
    const raw = a.raw && typeof a.raw === 'object' ? a.raw : a;
    const ai = stripHindiFromAiNotes(parseAiNotes(raw.ai_notes || raw.aiNotes));
    const prelims = ai.prelims_specific_points;
    const mains = ai.mains_specific_points;

    const entry = {
      headline: raw.headline || ai.headline || a.headlineEn || raw.title || a.title || '',
      category: raw.category || raw.source || a.cat || 'General',
      key_concepts: Array.isArray(prelims)
        ? prelims.filter(Boolean).map((p) => ({ term: p.fact_concept || '', definition: p.static_linkage || '' }))
        : (ai.key_concepts || ai.summary?.key_concepts || []),
      key_highlights: Array.isArray(prelims)
        ? prelims.filter(Boolean).map((p) => p.fact_concept || '').filter(Boolean)
        : (ai.key_facts || ai.key_highlights || []),
      detailed_insights: Array.isArray(mains)
        ? mains.filter(Boolean).map((p) => p.analytical_note || '').filter(Boolean)
        : (ai.detailed_insights || []),
      summary: ai.article_summary || ai.one_line_summary || ai.summary?.context || raw.summary || a.summary || '',
      ai_notes: ai,
    };

    const entryLen = JSON.stringify(entry).length + (payload.length ? 1 : 0);
    if (payload.length > 0 && runningChars + entryLen > SAFE_NEWS_PAYLOAD_CHARS) {
      break;
    }
    payload.push(entry);
    runningChars += entryLen;
  }

  return payload;
}

/**
 * Normalizes backend news article objects (both structured prelims/mains `ai_notes`
 * and legacy `why_in_news` / `key_facts` schemas) into safe string/renderable fields.
 */
export function normalizeNewsArticle(raw, language = 'en') {
  const src = raw?.raw && typeof raw.raw === 'object' ? raw.raw : (raw || {});
  const ai = parseAiNotes(src.ai_notes || src.aiNotes);
  const isHi = language === 'hi';
  const lang = isHi ? 'hi' : 'en';

  const title = pickLocalized(
    src.headline || ai.headline || src.title,
    ai.headline_hi || ai.title_hi || src.title_hi,
    lang
  ) || 'Untitled';

  const hasStructuredSchema =
    Array.isArray(ai.prelims_specific_points) &&
    (ai.prelims_specific_points.length > 0 || (Array.isArray(ai.mains_specific_points) && ai.mains_specific_points.length > 0));

  const summary = pickLocalized(
    ai.article_summary || src.summary || ai.why_in_news || ai.one_line_summary || ai.content || src.draft_summary,
    ai.article_summary_hi || ai.why_in_news_hi || ai.content_hi || src.summary_hi,
    lang
  );

  const prelimsPoints = normalizePrelimsPoints(ai.prelims_specific_points, lang);
  const mainsPoints = normalizeMainsPoints(ai.mains_specific_points, lang);
  const interlinkages = normalizeInterlinkages(ai.interlinkages, lang);

  // Map every article strictly into the 6 sections (Why in News -> Key Facts ->
  // Detailed Insights -> Conclusion -> Exam Relevance -> Concepts), falling back to
  // newer prelims/mains fields when legacy keys are absent.
  const whyInNews =
    pickLocalized(ai.why_in_news || ai.content, ai.why_in_news_hi || ai.content_hi, lang) ||
    toText(raw?.why, isHi) ||
    summary;

  const keyFactsRaw = isHi && Array.isArray(ai.key_facts_hi)
    ? ai.key_facts_hi
    : (Array.isArray(ai.key_facts) ? ai.key_facts : null);
  const prelimsDerivedFacts = prelimsPoints
    .map((pt) => [
      pt.fact,
      pt.mcqAngle ? `MCQ Angle: ${pt.mcqAngle}` : '',
      pt.trapAlert ? `Trap Alert: ${pt.trapAlert}` : '',
    ].filter(Boolean).join(' — '))
    .filter(Boolean);
  const keyFactsList = (
    (keyFactsRaw?.length ? keyFactsRaw : null) ||
    (prelimsDerivedFacts.length ? prelimsDerivedFacts : null) ||
    (Array.isArray(raw?.points) && raw.points.length ? raw.points : [])
  );
  const keyFacts = keyFactsList.map((pt) => toText(pt, isHi)).filter(Boolean);

  const insights = isHi && ai.detailed_insights_hi
    ? ai.detailed_insights_hi
    : (ai.detailed_insights || ai.detailed_insights_hi);
  const legacyDetailedInsights = normalizeDetailedInsights(insights, isHi);
  const mainsDerivedInsights = mainsPoints.length
    ? {
        mode: 'sections',
        sections: mainsPoints.map((pt, idx) => ({
          title: pt.paperTopic || `Perspective ${idx + 1}`,
          text: pt.note || '',
          items: [
            pt.valueAddition ? `**Value Addition:** ${pt.valueAddition}` : '',
            pt.possibleQuestion ? `**Possible Question:** ${pt.possibleQuestion}` : '',
          ].filter(Boolean),
        })).filter((sec) => sec.text || sec.items.length),
      }
    : null;
  const detailedInsights =
    legacyDetailedInsights ||
    (mainsDerivedInsights?.sections?.length ? mainsDerivedInsights : null);

  const formattedInsights = formatDetailedInsights(insights, isHi);
  const why = toText(raw?.why, isHi) || formattedInsights || whyInNews || summary;

  const conclusion =
    pickLocalized(ai.conclusion, ai.conclusion_hi, lang) ||
    mainsPoints.map((p) => p.wayForward).filter(Boolean).join('\n\n');

  const rawRelevance = isHi && ai.upsc_relevance_hi
    ? ai.upsc_relevance_hi
    : (ai.upsc_relevance || ai.upsc_relevance_hi);
  const legacyRelevance = normalizeExamRelevance(rawRelevance, isHi);
  const derivedRelevance = normalizeExamRelevance({
    prelims: prelimsPoints.map((p) => p.recentOverlap || p.mcqAngle || p.fact).filter(Boolean)
      .concat(typeof raw?.prelims === 'string' && raw.prelims ? [raw.prelims] : []),
    mains: mainsPoints.map((p) => p.paperTopic).filter(Boolean)
      .concat(typeof raw?.mains === 'string' && raw.mains ? [raw.mains] : []),
    interlinkages: interlinkages.map((lk) => (lk.papers ? `${lk.papers}: ${lk.explanation}` : lk.explanation)).filter(Boolean),
  }, isHi);
  const examRelevance = legacyRelevance || derivedRelevance;

  const keyConceptsRaw = isHi && Array.isArray(ai.key_concepts_hi)
    ? ai.key_concepts_hi
    : (Array.isArray(ai.key_concepts) ? ai.key_concepts : null);
  const legacyConcepts = normalizeKeyConcepts(keyConceptsRaw, isHi);
  const prelimsDerivedConcepts = prelimsPoints
    .filter((p) => p.fact && p.staticLinkage)
    .map((p) => ({ term: p.fact, definition: p.staticLinkage }));
  const keyConcepts = legacyConcepts.length ? legacyConcepts : prelimsDerivedConcepts;

  const points = keyFacts;

  const prelimsText = prelimsPoints.length
    ? prelimsPoints.map((p) => p.fact || p.mcqAngle || p.staticLinkage).filter(Boolean).join(' • ')
    : (typeof raw?.prelims === 'string' && raw.prelims ? raw.prelims : toText(ai.prelims_specific_points, isHi));

  const mainsText = mainsPoints.length
    ? mainsPoints.map((p) => [p.paperTopic, p.note].filter(Boolean).join(': ')).filter(Boolean).join(' • ')
    : (typeof raw?.mains === 'string' && raw.mains ? raw.mains : toText(ai.mains_specific_points || ai.interlinkages, isHi));

  return {
    id: src.id ?? raw?.id,
    title,
    headlineEn: src.headline || ai.headline || src.title || '',
    summary,
    hasStructuredSchema,
    whyInNews,
    why,
    keyFacts,
    detailedInsights,
    keyConcepts,
    examRelevance,
    points,
    prelims: prelimsText || '',
    prelimsPoints,
    mains: mainsText || '',
    mainsPoints,
    interlinkages,
    conclusion,
    cat: src.cat || src.category || ai.metadata?.category || ai.category || src.gs_tag || src.gs_paper || 'Current Affairs',
    gs: (() => {
      const rawGs = src.gs || src.gs_tag || src.gs_paper || ai.mains_specific_points?.[0]?.gs_paper_topic || ai.gs_tags?.[0];
      if (!rawGs) return 'GS';
      const m = String(rawGs).toUpperCase().match(/GS\s*(?:PAPER\s*)?([1-4])/);
      return m ? `GS${m[1]}` : String(rawGs);
    })(),
    source: src.source || 'News',
    sourceKey: String(src.source || '').toUpperCase().replace(/\s+/g, '_'),
    board: src.board || src.source || 'Daily Current Affairs',
    priority: src.priority || (Number(src.ras_relevance_score || src.upsc_relevance_score || 70) >= 80 ? 'High' : 'Medium'),
    read: src.read || src.read_time || '4 min',
    bg: '#FFF0E6',
    color: src.color || colors.accentDark,
    grad: Array.isArray(src.grad) ? src.grad : ['#FFE7CC', '#FFD3A6'],
    bookmarked: Boolean(src.is_bookmarked || src.bookmarked || raw?.bookmarked),
    raw: src,
  };
}
