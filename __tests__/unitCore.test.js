import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: async () => {},
  getItem: async () => null,
  removeItem: async () => {},
}));
import { AxiosError } from 'axios';
import { api, apiClient, configureClient, resetClientConfig } from '../src/api/client';
import { buildNewsMcqPayload, normalizeNewsArticle } from '../src/utils/newsNormalizer';
import { filterSubjectsByCourse, mergeSubjectTopics, normalizePerformancePeriod } from '../src/api/mappers/analytics';
import { normalizeEvaluationReport, parseJsonField } from '../src/api/mappers/evaluation';
import { extractTestList, formatAccuracyPct, normalizeTestItem } from '../src/api/mappers/tests';
import { AI_REQUEST_TIMEOUT_MS, API_ENDPOINTS } from '../src/api/config';
import {
  extractList,
  formatDateYMD,
  isSubscriptionGateError,
  pickLocalized,
  withCourseQuery,
} from '../src/api/helpers';
import {
  formatPhone,
  pickCourseId,
  pickCourseName,
  pickIsExisting,
  pickLanguage,
  pickRefreshToken,
  pickStudent,
  pickToken,
} from '../src/api/auth';
import {
  fetchSimilarPyqQuestions,
  normalizeDifficulty,
  normalizeErrorNoteItem,
  normalizePyqQuestion,
} from '../src/api/mappers/pyq';
import { aiApi } from '../src/api/services/ai';
import { analyticsApi } from '../src/api/services/analytics';
import { dashboardApi } from '../src/api/services/dashboard';
import { newsApi } from '../src/api/services/news';
import { plannerApi } from '../src/api/services/planner';
import { pyqApi } from '../src/api/services/pyq';
import { subscriptionsApi } from '../src/api/services/subscriptions';
import { testsApi } from '../src/api/services/tests';
import { GateErrorBanner } from '../src/components/ui';
import { safeGetItem, safeRemoveItem, safeSetItem } from '../src/api/storage';
import { StructuredStreamEngine, parseStructuredChatResponse, extractLeakedJsonAsMarkdown } from '../src/utils/StructuredStreamEngine';
import { normalizeMCQPayload } from '../src/utils/mcqNormalizer';

function findPressablesByLabel(node, label, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (typeof node.type === 'function' || node.type === 'Pressable' || node.props?.onPress) {
    const texts = node.findAll ? node.findAll((n) => typeof n.props?.children === 'string').map((n) => n.props.children) : [];
    if (texts.includes(label) && typeof node.props?.onPress === 'function') {
      out.push(node);
    }
  }
  return out;
}

describe('API helpers unit tests', () => {
  it('pickLocalized returns Hindi/English with graceful fallback', () => {
    expect(pickLocalized('Polity', 'राजव्यवस्था', 'en')).toBe('Polity');
    expect(pickLocalized('Polity', 'राजव्यवस्था', 'hi')).toBe('राजव्यवस्था');
    expect(pickLocalized('Polity', '', 'hi')).toBe('Polity');
    expect(pickLocalized('', 'राजव्यवस्था', 'en')).toBe('राजव्यवस्था');
    expect(pickLocalized(null, undefined, 'en')).toBe('');
  });

  it('extractList unwraps arrays from varied backend envelopes', () => {
    expect(extractList([1, 2, 3])).toEqual([1, 2, 3]);
    expect(extractList({ tests: [{ id: 1 }] }, 'tests', 'rows')).toEqual([{ id: 1 }]);
    expect(extractList({ rows: [{ id: 2 }] }, 'tests')).toEqual([{ id: 2 }]);
    expect(extractList({ items: [{ id: 3 }] })).toEqual([{ id: 3 }]);
    expect(extractList(null)).toEqual([]);
    expect(extractList({ other: 'value' })).toEqual([]);
  });

  it('isSubscriptionGateError matches all 403 subscription/quota error codes case-insensitively', () => {
    [
      'QUOTA_EXCEEDED',
      'NO_SUBSCRIPTION',
      'FEATURE_DISABLED',
      'FEATURE_GATED',
      'MONTHLY_LIMIT_EXCEEDED',
      'DAILY_LIMIT_EXCEEDED',
      'quota_exceeded',
    ].forEach((code) => expect(isSubscriptionGateError(code)).toBe(true));

    expect(isSubscriptionGateError('VALIDATION_ERROR')).toBe(false);
    expect(isSubscriptionGateError(null)).toBe(false);
    expect(isSubscriptionGateError(undefined)).toBe(false);
  });

  it('withCourseQuery injects courseId only when absent', () => {
    expect(withCourseQuery({ qtype: 'pre' }, 5)).toEqual({ qtype: 'pre', courseId: 5 });
    expect(withCourseQuery({ courseId: 2 }, 5)).toEqual({ courseId: 2 });
    expect(withCourseQuery({ course_id: 3 }, 5)).toEqual({ course_id: 3 });
    expect(withCourseQuery({ qtype: 'pre' }, null)).toEqual({ qtype: 'pre' });
  });

  it('formatDateYMD zero-pads month and day', () => {
    expect(formatDateYMD(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(formatDateYMD(new Date(2026, 11, 17))).toBe('2026-12-17');
  });
});

describe('Auth pickers & phone formatter unit tests', () => {
  it('formatPhone produces E.164 strings', () => {
    expect(formatPhone('9876543210')).toBe('+919876543210');
    expect(formatPhone('98765 43210')).toBe('+919876543210');
    expect(formatPhone('+919876543210')).toBe('+919876543210');
    expect(formatPhone('+447911123456')).toBe('+447911123456');
    expect(formatPhone('')).toBe('');
  });

  it('pickToken, pickRefreshToken, pickStudent extract across envelope variants', () => {
    expect(pickToken({ data: { accessToken: 'a1' } })).toBe('a1');
    expect(pickToken({ tokens: { access: 'a2' } })).toBe('a2');
    expect(pickRefreshToken({ data: { refresh_token: 'r1' } })).toBe('r1');
    expect(pickStudent({ data: { student: { id: 7 } } })).toEqual({ id: 7 });
    expect(pickStudent({ id: 8, name: 'Ravi' })).toEqual({ id: 8, name: 'Ravi' });
  });

  it('pickCourseId, pickCourseName, pickLanguage, and pickIsExisting normalize student attributes', () => {
    const stu = {
      course_id: '3',
      course: { name: 'UPSC' },
      medium: 'hi',
    };
    expect(pickCourseId(stu)).toBe(3);
    expect(pickCourseId({ subscriptions: [{ course_id: 4 }] })).toBe(4);
    expect(pickCourseId({ course_id: 'invalid' })).toBeNull();
    expect(pickCourseName(stu)).toBe('UPSC');
    expect(pickLanguage(stu)).toBe('hi');
    expect(pickLanguage({ medium: 'fr' })).toBeNull();
    expect(pickIsExisting({ data: { isNewUser: true } })).toBe(false);
    expect(pickIsExisting({ data: { flow: 'login' } })).toBe(true);
    expect(pickIsExisting({ data: {} })).toBeNull();
  });
});

describe('PYQ mapper unit tests', () => {
  beforeEach(() => {
    resetClientConfig();
  });

  it('normalizeDifficulty handles standard, alias, and custom values', () => {
    expect(normalizeDifficulty('low')).toBe('Easy');
    expect(normalizeDifficulty('HIGH')).toBe('Hard');
    expect(normalizeDifficulty('moderate')).toBe('Medium');
    expect(normalizeDifficulty()).toBe('Medium');
  });

  it('normalizePyqQuestion localizes question, options, subject, explanation, and bookmark state', () => {
    const raw = {
      id: 101,
      pyq_year: 2023,
      difficulty: 'hard',
      question_en: 'English Q',
      question_hi: 'Hindi Q',
      question_detail_solution: 'EN Sol',
      solution_hindi: 'HI Sol',
      subject: { id: 5, name_en: 'Economy', name_hi: 'अर्थशास्त्र' },
      answers: [
        { id: 1, answer_en: 'A-en', answer_hi: 'A-hi', is_correct: 0 },
        { id: 2, answer_en: 'B-en', answer_hi: 'B-hi', is_correct: 1 },
      ],
      bookmark: { id: 77 },
    };

    const enQ = normalizePyqQuestion(raw, 'en');
    expect(enQ.q).toBe('English Q');
    expect(enQ.opts).toEqual(['A-en', 'B-en']);
    expect(enQ.correct).toBe(1);
    expect(enQ.diff).toBe('Hard');
    expect(enQ.subject).toBe('Economy');
    expect(enQ.subjectId).toBe(5);
    expect(enQ.bookmarked).toBe(true);

    const hiQ = normalizePyqQuestion(raw, 'hi');
    expect(hiQ.q).toBe('Hindi Q');
    expect(hiQ.opts).toEqual(['A-hi', 'B-hi']);
    expect(hiQ.explain).toBe('HI Sol');
    expect(hiQ.subject).toBe('अर्थशास्त्र');
  });

  it('normalizeErrorNoteItem resolves student selected answer index and logId', () => {
    const item = normalizeErrorNoteItem({
      log_id: 99,
      selected_answer: 1,
      correct_answer: 2,
      question: {
        id: 12,
        question_en: 'Sample',
        answers: [
          { id: 1, answer_en: 'Wrong', is_correct: 0 },
          { id: 2, answer_en: 'Right', is_correct: 1 },
        ],
      },
    });
    expect(item.logId).toBe(99);
    expect(item.your).toBe(0);
    expect(item.correct).toBe(1);
  });

  it('fetchSimilarPyqQuestions excludes origin question and falls back when API fails', async () => {
    const origin = { id: 1, subjectId: 9, q: 'Origin' };
    const pool = [
      { id: 1, q: 'Origin' },
      { id: 2, q: 'Fallback 1' },
      { id: 3, q: 'Fallback 2' },
    ];

    apiClient.defaults.adapter = async (config) => ({
      status: 200,
      headers: {},
      config,
      data: {
        success: true,
        data: [
          { id: 1, question_en: 'Origin', answers: [] },
          { id: 10, question_en: 'Similar 10', answers: [] },
          { id: 11, question_en: 'Similar 11', answers: [] },
        ],
      },
    });

    const liveSimilar = await fetchSimilarPyqQuestions(origin, { courseId: 2, fallbackPool: pool });
    expect(liveSimilar.map((q) => q.id)).toEqual([10, 11]);

    apiClient.defaults.adapter = async () => {
      throw new Error('Network error');
    };
    const fb = await fetchSimilarPyqQuestions(origin, { courseId: 2, fallbackPool: pool });
    expect(fb.map((q) => q.id)).toEqual([2, 3]);
  });
});

describe('GateErrorBanner component unit tests', () => {
  it('renders null when error is empty, Retry without Upgrade for generic errors, and Upgrade CTA for 403 gate codes', () => {
    let tree;
    act(() => {
      tree = TestRenderer.create(<GateErrorBanner error={null} />);
    });
    expect(tree.toJSON()).toBeNull();

    const onRetry = jest.fn();
    const onUpgrade = jest.fn();

    act(() => {
      tree = TestRenderer.create(
        <GateErrorBanner error="Server down" errorCode="INTERNAL_ERROR" onRetry={onRetry} onUpgrade={onUpgrade} />
      );
    });
    const textAll = JSON.stringify(tree.toJSON());
    expect(textAll).toContain('Server down');
    expect(textAll).toContain('Retry');
    expect(textAll).not.toContain('Upgrade');

    act(() => {
      tree = TestRenderer.create(
        <GateErrorBanner error="Limit reached" errorCode="QUOTA_EXCEEDED" onRetry={onRetry} onUpgrade={onUpgrade} />
      );
    });
    const gatedJson = JSON.stringify(tree.toJSON());
    expect(gatedJson).toContain('Upgrade');

    const upgradeBtns = tree.root.findAll(
      (n) => typeof n.props?.onPress === 'function' && n.findAll((c) => c.props?.children === 'Upgrade').length > 0
    );
    expect(upgradeBtns.length).toBeGreaterThan(0);
    act(() => {
      upgradeBtns[0].props.onPress();
    });
    expect(onUpgrade).toHaveBeenCalledTimes(1);
    findPressablesByLabel(tree.root, 'Retry');
  });
});

describe('API service modules unit tests', () => {
  let requests = [];

  beforeEach(() => {
    resetClientConfig();
    requests = [];
    configureClient({ getToken: async () => 'tok-1', getCourseId: () => 2, getLanguage: () => 'en' });
    apiClient.defaults.adapter = async (config) => {
      requests.push({
        method: String(config.method || 'get').toUpperCase(),
        url: config.url,
        params: config.params,
        data: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
        timeout: config.timeout,
        responseType: config.responseType,
        headers: config.headers?.toJSON ? config.headers.toJSON() : { ...(config.headers || {}) },
      });
      return { status: 200, headers: {}, config, data: { success: true, data: {} } };
    };
  });

  it('wires dashboard, pyq, tests, analytics, planner, news, subscriptions, and ai service contracts', async () => {
    await dashboardApi.selectCourse('7');
    await pyqApi.submitAnswer({ question_id: 5, selected_answer: 9 });
    await testsApi.startTest(14, { testType: 'admin' });
    await analyticsApi.getPastTrends({ year: 2024 });
    await plannerApi.generatePlanner({ hours_per_day: 6 });
    await newsApi.toggleBookmark(33, { note: 'important' });
    await subscriptionsApi.getPublicPlans({ course_id: 2 });
    await aiApi.askChatbotStream({ session_id: 's1', question: 'Hi' }, { requestId: 'req-99' });

    expect(requests[0]).toMatchObject({ method: 'POST', url: API_ENDPOINTS.courses.select, data: { course_id: 7 } });
    expect(requests[1]).toMatchObject({ method: 'POST', url: API_ENDPOINTS.pyq.submit, data: { question_id: 5, selected_answer: 9 } });
    expect(requests[2]).toMatchObject({ method: 'POST', url: API_ENDPOINTS.tests.start(14), data: { testType: 'admin' } });
    expect(requests[3]).toMatchObject({ method: 'GET', url: API_ENDPOINTS.analytics.pastTrends, params: { year: 2024 } });
    expect(requests[4]).toMatchObject({ method: 'POST', url: API_ENDPOINTS.planner.generate, timeout: AI_REQUEST_TIMEOUT_MS });
    expect(requests[5]).toMatchObject({ method: 'POST', url: API_ENDPOINTS.news.toggleBookmark(33) });
    expect(requests[6].url).toBe(API_ENDPOINTS.subscriptions.publicPlans);
    expect(requests[6].headers.Authorization).toBeUndefined();
    expect(requests[7]).toMatchObject({
      method: 'POST',
      url: API_ENDPOINTS.aiChat.askStream,
      timeout: AI_REQUEST_TIMEOUT_MS,
      responseType: 'text',
    });
    expect(requests[7].headers['x-request-id']).toBe('req-99');
  });
});

describe('Storage fallback unit tests', () => {
  it('safeSetItem, safeGetItem, and safeRemoveItem fall back cleanly when AsyncStorage rejects', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const setSpy = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('Native module is null'));
    const getSpy = jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('Native module is null'));
    const delSpy = jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('Native module is null'));

    await expect(safeSetItem('test.key', 'val-123')).resolves.toBeUndefined();
    await expect(safeGetItem('test.key')).resolves.toBe('val-123');
    await expect(safeRemoveItem('test.key')).resolves.toBeUndefined();

    setSpy.mockRestore();
    getSpy.mockRestore();
    delSpy.mockRestore();
  });
});

describe('StructuredStreamEngine & mcqNormalizer unit tests', () => {
  it('parses [CLEAR_STREAM], split [MAIN_RESPONSE], [FOLLOWUP_QUESTIONS], and [MCQ_KEYWORDS]', () => {
    const engine = new StructuredStreamEngine('t1');
    engine.processChunk('stale text [CLEAR_STREAM]Hello **Aspirant**.\n[MAIN_RESPONSE:type=');
    engine.processChunk('comparison:v1]{"title":"Lok Sabha vs Rajya Sabha","aspects":[{"aspect":"Tenure","entity_1":"5 yrs","entity_2":"Permanent"}]}[/MAIN_RES');
    engine.processChunk('PONSE]\n[FOLLOWUP_QUESTIONS]["Compare money bills","Create a study plan"][/FOLLOWUP_QUESTIONS]');
    engine.processChunk('[MCQ_KEYWORDS]["Parliament","Article 110"][/MCQ_KEYWORDS]\n### Explore Further\n- trailing');
    engine.finalizeStream();

    const snap = engine.getSnapshot();
    expect(snap.textToRender).toContain('Hello **Aspirant**.');
    expect(snap.textToRender).toContain('__STRUCTURED_BLOCK_0__');
    expect(snap.textToRender).not.toContain('Explore Further');
    expect(snap.blocks).toHaveLength(1);
    expect(snap.blocks[0].type).toBe('comparison:v1');
    expect(snap.blocks[0].data.aspects[0].entity_1).toBe('5 yrs');
    expect(snap.suggestions).toEqual(['Compare money bills', 'Create a study plan']);
    expect(snap.actions).toEqual([{ type: 'practice_mcq', keywords: ['Parliament', 'Article 110'] }]);
  });

  it('normalizes MCQ blocks with object-map options and alternative correctAnswer key', () => {
    const snap = parseStructuredChatResponse(
      '[MAIN_RESPONSE:type=mcq:v1]{"topic":"Polity","questions":[{"question":"Which Article covers Money Bill?","options":{"A":"Art 110","B":"Art 112"},"correctAnswer":"A","explanation":"Article 110 defines Money Bills."}]}[/MAIN_RESPONSE]'
    );
    expect(snap.blocks[0].type).toBe('mcq:v1');
    const normalized = normalizeMCQPayload(snap.blocks[0].data);
    expect(normalized.questions).toHaveLength(1);
    expect(normalized.questions[0].options).toEqual([{ id: 'A', text: 'Art 110' }, { id: 'B', text: 'Art 112' }]);
    expect(normalized.questions[0].correctOptionId).toBe('A');
  });

  it('converts leaked JSON responses into readable Markdown', () => {
    const res = extractLeakedJsonAsMarkdown('```json\n{"title":"Federalism","keyPoints":["Dual polity","Written constitution"]}\n```');
    expect(res.isLeakedJson).toBe(true);
    expect(res.fallbackMarkdown).toContain('# Federalism');
    expect(res.fallbackMarkdown).toContain('- Dual polity');
  });
});

describe('News MCQ payload builder & validation error surfacing', () => {
  it('matches webapp article structure, strips _hi keys, parses string ai_notes, and stays within backend limits', () => {
    const bigFact = 'A'.repeat(25000);
    const items = Array.from({ length: 25 }, (_, i) => ({
      id: i + 1,
      raw: {
        id: i + 1,
        headline: `English Headline ${i + 1}`,
        category: 'Polity',
        source: 'THE_HINDU',
        ai_notes: i === 0
          ? JSON.stringify({
              article_summary: 'First summary',
              article_summary_hi: 'पहला सारांश',
              prelims_specific_points: [{ fact_concept: 'Fact 1', fact_concept_hi: 'तथ्य 1', static_linkage: 'Art 21' }],
              mains_specific_points: [{ gs_paper_topic: 'GS2', analytical_note: 'Note 1', analytical_note_hi: 'नोट 1' }],
            })
          : {
              article_summary: `Summary ${i + 1}`,
              prelims_specific_points: [{ fact_concept: bigFact, fact_concept_hi: 'हिन्दी', static_linkage: 'Link' }],
              mains_specific_points: [{ gs_paper_topic: 'GS2', analytical_note: `Analysis ${i + 1}` }],
            },
      },
    }));

    const payload = buildNewsMcqPayload(items);
    expect(payload.length).toBeGreaterThanOrEqual(1);
    expect(payload.length).toBeLessThanOrEqual(20);
    expect(JSON.stringify(payload).length).toBeLessThanOrEqual(200000);
    expect(Object.keys(payload[0]).sort()).toEqual([
      'ai_notes',
      'category',
      'detailed_insights',
      'headline',
      'key_concepts',
      'key_highlights',
      'summary',
    ]);
    expect(payload[0].headline).toBe('English Headline 1');
    expect(payload[0].ai_notes.article_summary_hi).toBeUndefined();
    expect(payload[0].ai_notes.prelims_specific_points[0].fact_concept_hi).toBeUndefined();
  });

  it('surfaces Zod field details alongside Validation failed in apiClient', async () => {
    apiClient.defaults.adapter = async (config) => {
      const response = {
        status: 400,
        headers: {},
        config,
        data: {
          success: false,
          message: 'Validation failed',
          errors: [{ path: 'articles', message: 'articles payload exceeds 200000 characters' }],
        },
      };
      throw new AxiosError('Request failed with status code 400', 'ERR_BAD_REQUEST', config, null, response);
    };

    await expect(api.post('/ai/questions/generate-from-news', { articles: [] })).rejects.toMatchObject({
      message: 'Validation failed: articles payload exceeds 200000 characters',
    });
  });

  it('normalizeNewsArticle keeps legacy sections visible even when prelims_specific_points is empty array', () => {
    const art = normalizeNewsArticle({
      id: 42,
      headline: 'Legacy News With Empty Prelims Array',
      ai_notes: {
        prelims_specific_points: [],
        mains_specific_points: [],
        why_in_news: 'Reason here',
        key_facts: ['Fact A'],
        detailed_insights: { context: 'Context note' },
        conclusion: 'Summary conclusion',
        upsc_relevance: { prelims: ['Topic P'], mains: ['Topic M'], interlinkages: ['GS2'] },
        key_concepts: [{ term: 'Term X', definition: 'Def X' }],
      },
    });
    expect(art.hasStructuredSchema).toBe(false);
    expect(art.whyInNews).toBe('Reason here');
    expect(art.keyFacts).toEqual(['Fact A']);
    expect(art.detailedInsights.mode).toBe('sections');
    expect(art.conclusion).toBe('Summary conclusion');
    expect(art.examRelevance).toEqual({ prelims: ['Topic P'], mains: ['Topic M'], interlinkages: ['GS2'] });
    expect(art.keyConcepts).toEqual([{ term: 'Term X', definition: 'Def X' }]);
  });

  it('normalizeNewsArticle maps new prelims/mains schema strictly into the 6 article sections', () => {
    const art = normalizeNewsArticle({
      id: 43,
      headline: 'DPI Rollout',
      ai_notes: {
        article_summary: 'Unified digital stacks scale globally.',
        prelims_specific_points: [
          { fact_concept: 'Open APIs', static_linkage: 'NPCI framework', possible_mcq_angle: 'Open standards', trap_alert: 'Not closed' },
        ],
        mains_specific_points: [
          { gs_paper_topic: 'GS2 Governance', analytical_note: 'Public digital rails boost inclusion.', way_forward_balanced_view: 'Ensure privacy safeguards.' },
        ],
        interlinkages: [{ connected_papers: ['GS2', 'GS3'], explanation: 'Governance and fintech' }],
      },
    });
    expect(art.whyInNews).toBe('Unified digital stacks scale globally.');
    expect(art.keyFacts[0]).toContain('Open APIs');
    expect(art.detailedInsights.mode).toBe('sections');
    expect(art.detailedInsights.sections[0].title).toBe('GS2 Governance');
    expect(art.conclusion).toBe('Ensure privacy safeguards.');
    expect(art.examRelevance.mains).toEqual(['GS2 Governance']);
    expect(art.examRelevance.interlinkages).toEqual(['GS2, GS3: Governance and fintech']);
    expect(art.keyConcepts).toEqual([{ term: 'Open APIs', definition: 'NPCI framework' }]);
  });
});

describe('Analytics period & subject topic mappers', () => {
  it('normalizePerformancePeriod extracts period summary and chart points and falls back cleanly', () => {
    const perf = normalizePerformancePeriod({
      summary: { totalTests: 3, totalQuestionsPracticed: 25, averagePerformance: 72 },
      performanceChart: { labels: ['2026-12-01', '2026-12-12'], datasets: [{ data: [65, 79] }] },
    });
    expect(perf.totalTests).toBe(3);
    expect(perf.totalQuestionsPracticed).toBe(25);
    expect(perf.averagePerformance).toBe(72);
    expect(perf.points).toEqual([
      { label: '12-01', value: 65, display: '65%' },
      { label: '12-12', value: 79, display: '79%' },
    ]);

    const actOnly = normalizePerformancePeriod({
      summary: { totalTests: 0, totalQuestionsPracticed: 15, averagePerformance: 0 },
      performanceChart: { labels: [], datasets: [{ data: [] }] },
      activityChart: { labels: ['2026-12-10'], datasets: [{ data: [15] }] },
    });
    expect(actOnly.metric).toBe('count');
    expect(actOnly.points).toEqual([{ label: '12-10', value: 100, display: '15' }]);
  });

  it('mergeSubjectTopics strictly keeps course > subject topics and enriches with analytics accuracy', () => {
    const merged = mergeSubjectTopics(
      {
        topics: [
          { id: 10, name: 'Parliament', questionsAttempted: 5, correctAnswers: 4, accuracy: 80 },
          { id: 999, name: 'Foreign Topic', questionsAttempted: 3, correctAnswers: 3, accuracy: 100 },
        ],
      },
      [
        { id: 10, name: 'Parliament', subjectId: 5 },
        { id: 11, name: 'Judiciary', nameHi: 'न्यायपालिका', subjectId: 5 },
      ],
      'en',
      5
    );
    expect(merged).toEqual([
      { id: 10, name: 'Parliament', pct: 80, attempted: 5, correct: 4, hasAttempts: true },
      { id: 11, name: 'Judiciary', pct: 0, attempted: 0, correct: 0, hasAttempts: false },
    ]);

    const catalogOnlyHi = mergeSubjectTopics(
      { topics: [] },
      [{ id: 11, name: 'Judiciary', nameHi: 'न्यायपालिका', subjectId: 5 }],
      'hi',
      5
    );
    expect(catalogOnlyHi).toEqual([
      { id: 11, name: 'न्यायपालिका', pct: 0, attempted: 0, correct: 0, hasAttempts: false },
    ]);
  });

  it('filterSubjectsByCourse restricts Analytics subjects to active course > subject list', () => {
    const filtered = filterSubjectsByCourse(
      [
        { id: 10, name: 'Polity', nameEn: 'Polity', nameHi: '' },
        { id: 20, name: 'Pedagogy', nameEn: 'Pedagogy', nameHi: '' },
      ],
      [
        { id: 10, name_en: 'Polity', course_id: 1 },
        { id: 20, name_en: 'Pedagogy', course_id: 3 },
      ],
      1
    );
    expect(filtered.map((s) => s.id)).toEqual([10]);
  });

  it('normalizeEvaluationReport parses stringified Python object feedback and legacy array feedback', () => {
    const livePayload = {
      id: 91,
      overall_score: 9.5,
      maximum_marks: 15,
      question: {
        question_en: 'Evaluate cooperative federalism.',
        subject: { name_en: 'GS 2' },
      },
      detailed_feedback: JSON.stringify({
        evaluationMeta: { maximumMarks: 15, wordLimit: 250, subject: 'GS 2' },
        totalScore: { score: 9.5, remarkTitle: 'Good', remarkDescription: 'Balanced constitutional analysis.' },
        coreExpectations: {
          contentRequirements: [
            { status: 'met', text: 'Define cooperative federalism' },
            { status: 'not_met', text: 'Cite Sarkaria Commission' },
          ],
        },
        sections: {
          introduction: {
            score: { obtained: 2, outOf: 3 },
            studentSubmission: 'Federalism blends unity with autonomy.',
            whatWentWell: ['Clear definition'],
            missingGaps: ['Mention Art 263'],
            specificImprovements: ['Cite constitutional provisions'],
          },
          mainBody: {
            score: { obtained: 5.5, outOf: 9 },
            whatWentWell: ['GST Council example'],
            missingGaps: ['Fiscal transfers missing'],
            specificImprovements: ['Add Finance Commission data'],
          },
          conclusion: {
            score: { obtained: 2, outOf: 3 },
            whatWentWell: ['Forward looking'],
          },
        },
        modelAnswer: {
          introduction: 'Art 1 describes India as a Union of States.',
          mainBody: 'Institutional mechanisms like GST Council and Inter-State Council.',
          conclusion: 'Strengthening NITI Aayog fosters Team India.',
        },
      }),
    };

    const report = normalizeEvaluationReport(livePayload);
    expect(report.id).toBe(91);
    expect(report.score).toBe(9.5);
    expect(report.maxScore).toBe(15);
    expect(report.wordLimit).toBe(250);
    expect(report.questionText).toBe('Evaluate cooperative federalism.');
    expect(report.remarkTitle).toBe('Good');
    expect(report.coreExpectations).toEqual([
      { text: 'Define cooperative federalism', status: 'met', met: true },
      { text: 'Cite Sarkaria Commission', status: 'not_met', met: false },
    ]);
    expect(report.sections.map((sec) => sec.key)).toEqual(['Introduction', 'Main Body', 'Conclusion']);
    expect(report.sections[0].scoreText).toBe('Score : 2/3');
    expect(report.sections[0].wrote).toBe('Federalism blends unity with autonomy.');
    expect(report.sections[1].gap).toBe('Fiscal transfers missing');
    expect(report.sections[1].gapItems).toEqual(['Fiscal transfers missing']);
    expect(report.modelAnswer.introduction).toContain('Union of States');
    expect(parseJsonField('not-json', { fallback: true })).toEqual({ fallback: true });
  });

  it('apiClient keeps FormData intact with multipart/form-data header and passthrough transformRequest', async () => {
    let seenConfig = null;
    apiClient.defaults.adapter = async (config) => {
      seenConfig = config;
      return { status: 200, headers: {}, config, data: { success: true, data: { ok: true } } };
    };
    const fd = new FormData();
    fd.append('question_text', 'Test Q');
    await api.post('/ai/answers/evaluate', fd);
    expect(seenConfig.headers['Content-Type']).toBe('multipart/form-data');
    expect(seenConfig.transformRequest[0](fd)).toBe(fd);
  });

  it('tests mapper unwraps backend { data: [...] } envelope, excludes mega/test_series, and parses % accuracy cleanly', () => {
    const backendEnvelope = {
      data: [
        {
          id: 10,
          title_en: 'Daily Polity Test',
          title_hi: 'दैनिक राजव्यवस्था टेस्ट',
          test_type: 'practice_test',
          questionCount: 15,
          attemptCount: 2,
          test_config: JSON.stringify({ time_limit: 20 }),
          keyword_name: 'Fundamental Rights',
        },
        { id: 11, title_en: 'Mega Test', test_type: 'mega_test' },
        { id: 12, title_en: 'Test Series 1', test_type: 'test_series' },
      ],
      total: 3,
      page: 1,
      totalPages: 1,
    };

    const list = extractTestList(backendEnvelope);
    expect(list.map((t) => t.id)).toEqual([10]);

    const item = normalizeTestItem(list[0], false, 'en');
    expect(item.name).toBe('Daily Polity Test');
    expect(item.qs).toBe(15);
    expect(item.time).toBe('20 min');
    expect(item.done).toBe(true);
    expect(item.attempts).toBe(2);
    expect(item.topic).toBe('Fundamental Rights');

    const customItem = normalizeTestItem({
      id: 77,
      title_en: 'Polity',
      keyword_name: 'Parliament Quiz',
      questionCount: 5,
      attemptCount: 0,
      test_config: { time_limit: 10 },
      isCustom: true,
    }, true, 'en');
    expect(customItem.name).toBe('Polity · Parliament Quiz');
    expect(customItem.isCustom).toBe(true);
    expect(customItem.done).toBe(false);

    expect(formatAccuracyPct('82%')).toBe('82%');
    expect(formatAccuracyPct('0%')).toBe('0%');
    expect(formatAccuracyPct(74.6)).toBe('75%');
    expect(formatAccuracyPct('invalid')).toBe('0%');
  });

  it('hardened stream engine, MCQ normalizer, and error notes handle edge cases safely', () => {
    expect(extractLeakedJsonAsMarkdown('[1] Article 21 guarantees Right to Life.').isLeakedJson).toBe(false);
    expect(extractLeakedJsonAsMarkdown('{"title":"Polity","summary":"Key note"}').isLeakedJson).toBe(true);

    const mcq = normalizeMCQPayload({
      topic: 'Polity',
      questions: [
        { question: 'Q1?', options: ['Opt A', 'Opt B', 'Opt C', 'Opt D'], correct: 0, explanation: 'Exp' },
      ],
    });
    expect(mcq.questions[0].correctOptionId).toBe('A');

    const note = normalizeErrorNoteItem({
      log_id: 1,
      selected_answer: '2',
      correct_answer: '1',
      question: {
        id: 10,
        question_en: 'Test',
        topic: { name_en: 'Rights', name_hi: 'अधिकार' },
        answers: [{ id: 1, answer_en: 'A', is_correct: 1 }, { id: 2, answer_en: 'B', is_correct: 0 }],
      },
    }, 'hi');
    expect(note.your).toBe(1);
    expect(note.correct).toBe(0);
    expect(note.topic).toBe('अधिकार');

    const perfStr = normalizePerformancePeriod({
      summary: { totalTests: '3', totalQuestionsPracticed: '25', averagePerformance: '72%' },
      performanceChart: { labels: ['2026-12-01'], datasets: [{ data: ['84%'] }] },
    });
    expect(perfStr.averagePerformance).toBe(72);
    expect(perfStr.points[0].value).toBe(84);
  });
});
