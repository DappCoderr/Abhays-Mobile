import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Alert, Share, Text, TextInput } from 'react-native';
import { AxiosError } from 'axios';
import { apiClient, configureClient, resetClientConfig } from '../src/api/client';
import { AppProvider, useApp } from '../src/context/AppContext';
import AppShell from '../src/navigation/AppShell';
import SplashScreen from '../src/screens/SplashScreen';
import LoginScreen from '../src/screens/LoginScreen';
import SetupScreen from '../src/screens/SetupScreen';

jest.mock('@react-native-async-storage/async-storage', () => {
  const mem = {};
  return {
    __mem: mem,
    setItem: async (k, v) => { mem[k] = v; },
    getItem: async (k) => (k in mem ? mem[k] : null),
    removeItem: async (k) => { delete mem[k]; },
  };
});

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///ans.jpg', fileName: 'ans.jpg', mimeType: 'image/jpeg' }],
  })),
  launchCameraAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///cam.jpg', fileName: 'cam.jpg', mimeType: 'image/jpeg' }],
  })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
}));

const mockAuthState = {
  booting: false,
  student: { id: 42, name: 'Test Aspirant', phone: '+919876543210', course_id: 1, exam: 'UPSC', medium: 'en', plan: 'Free' },
  token: 'jwt-test',
  isAuthenticated: true,
  step: 'done',
  phone: '+919876543210',
  isExistingUser: true,
  busy: false,
  error: null,
  setPhone: jest.fn(),
  setError: jest.fn(),
  requestOtp: jest.fn(async () => ({ ok: true })),
  resendOtp: jest.fn(async () => ({ ok: true })),
  verifyOtp: jest.fn(async () => ({ ok: true })),
  completeRegistration: jest.fn(async () => ({ ok: true })),
  refreshProfile: jest.fn(async () => ({ id: 42, name: 'Test Aspirant', course_id: 1, medium: 'en' })),
  signOut: jest.fn(async () => {}),
  resetFlow: jest.fn(),
};

jest.mock('../src/context/AuthContext', () => ({
  AUTH_STEP: { PHONE: 'phone', OTP: 'otp', REGISTER: 'register', DONE: 'done' },
  AuthProvider: ({ children }) => children,
  useAuth: () => mockAuthState,
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const flush = async (ticks = 6) => {
  for (let i = 0; i < ticks; i += 1) {
    await act(async () => { await Promise.resolve(); });
  }
};

function findPressable(root, label) {
  return root.findAll((node) => {
    if (typeof node.props?.onPress !== 'function') return false;
    const texts = node.findAllByType(Text);
    return texts.some((t) => {
      const val = Array.isArray(t.props.children) ? t.props.children.join('') : t.props.children;
      return String(val) === String(label);
    });
  })[0];
}

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  return (node.children || []).map(collectText).join(' ').replace(/\s+/g, ' ');
}

function findInput(root, placeholderPart) {
  return root.findAllByType(TextInput).find((el) => String(el.props.placeholder || '').includes(placeholderPart));
}

describe('Page-by-Page End-to-End Test Suite (All 14 Screens & 6 Overlays)', () => {
  let calls = [];
  let overrides = {};
  let mounted = [];

  const track = (t) => { mounted.push(t); return t; };

  beforeEach(() => {
    jest.useFakeTimers();
    resetClientConfig();
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    if (AsyncStorage.__mem) {
      Object.keys(AsyncStorage.__mem).forEach((k) => delete AsyncStorage.__mem[k]);
    }
    calls = [];
    overrides = {};
    Object.values(mockAuthState).forEach((v) => { if (v?.mockClear) v.mockClear(); });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(Share, 'share').mockImplementation(async () => ({ action: 'sharedAction' }));
    configureClient({ getToken: async () => 'jwt-test' });

    apiClient.defaults.adapter = async (config) => {
      const url = String(config.url || '');
      const method = String(config.method || 'get').toUpperCase();
      const params = config.params || {};
      const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data || null;
      const headers = config.headers?.toJSON ? config.headers.toJSON() : { ...(config.headers || {}) };
      const req = { url, method, params, body, headers };
      calls.push(req);

      if (overrides[url]) {
        const res = overrides[url](req);
        if (res.status >= 400) {
          throw new AxiosError(res.data?.message || 'Error', 'ERR_BAD_REQUEST', config, null, {
            status: res.status, headers: {}, config, data: res.data,
          });
        }
        return { status: res.status ?? 200, headers: {}, config, data: res.data };
      }

      const defaults = {
        '/courses': { data: [{ id: 1, name_en: 'UPSC', slug: 'upsc' }, { id: 2, name_en: 'RAS', slug: 'ras' }, { id: 3, name_en: 'REET L1', slug: 'reet-l-1' }] },
        '/student/courses': { data: [{ id: 1, name_en: 'UPSC', slug: 'upsc' }, { id: 2, name_en: 'RAS', slug: 'ras' }, { id: 3, name_en: 'REET L1', slug: 'reet-l-1' }] },
        '/student/courses/select': { data: { course_id: body?.course_id } },
        '/student/dashboard/init': {
          data: {
            stats: { totalTests: 5, averageScore: 78, totalAvailable: 14, pyqAttempts: 60 },
            studyMaterialSubjects: [{ id: 10, name_en: 'Polity' }, { id: 11, name_en: 'History' }],
          },
        },
        '/student/goals/daily': {
          data: [{ id: 'g1', goal_name: 'Daily PYQ Target', target: 10, completed: 5, progress_percentage: 50, is_completed: false, streak: 7 }],
        },
        '/student/announcements': {
          data: { rows: [{ id: 1, title: 'Prelims Test Series Open', content: 'Enroll now.' }] },
        },
        '/student/pyq/unified/filters': { data: { years: [2024, 2023], categories: ['GS1', 'GS2'] } },
        '/student/pyq/unified/subjects': { data: [{ id: 10, name_en: 'Polity', question_count: '20' }] },
        '/student/pyq/unified/topics': { data: [{ id: 100, name_en: 'Parliament', subject_id: 10, mergedIds: [100] }] },
        '/student/pyq/unified/suggestions': { data: [{ id: 100, name_en: 'Parliament', question_count: 20, subjectId: 10, subjectName: 'Polity' }] },
        '/student/pyq/unified/questions': params.qtype === 'mains'
          ? {
              data: [{
                id: 801, question_type: 'mains', category: 'GS2', pyq_year: 2023,
                question_en: 'Discuss role of Speaker.', question_detail_solution: 'Neutral arbiter under Art 93.',
                subject: { id: 10, name_en: 'Polity' },
              }],
              pagination: { total: 1, page: 1, pages: 1 },
            }
          : {
              data: [{
                id: 501, pyq_year: 2024, difficulty: 'medium', category: 'GS2',
                question_en: 'Which Article deals with Money Bill?',
                question_hi: 'धन विधेयक से संबंधित अनुच्छेद कौन सा है?',
                question_detail_solution: 'Article 110 defines Money Bills.',
                subject: { id: 10, name_en: 'Polity' },
                answers: [
                  { id: 5001, answer_en: 'Article 110', answer_hi: 'अनुच्छेद 110', is_correct: 1 },
                  { id: 5002, answer_en: 'Article 112', answer_hi: 'अनुच्छेद 112', is_correct: 0 },
                ],
                bookmark: null,
              }],
              pagination: { total: 1, page: 1, pages: 1 },
            },
        '/student/pyq/submit': { data: { is_correct: true } },
        '/student/pyq/bookmark/toggle': { data: { bookmarked: true } },
        '/student/pyq/questions/last-5-years': {
          data: [{ id: 502, pyq_year: 2023, question_en: 'Similar Q1', answers: [{ id: 1, answer_en: 'Opt 1', is_correct: 1 }, { id: 2, answer_en: 'Opt 2', is_correct: 0 }] }],
        },
        '/student/new/error-notes-questions': {
          data: { rows: [{ log_id: 910, question_id: 501, question_en: 'Missed PYQ Question', subject_name: 'Polity', answers: [{ id: 1, answer_en: 'Right', is_correct: 1 }] }], total: 1 },
        },
        '/student/new/questions-mains': {
          data: { rows: [{ id: 801, question_en: 'Discuss role of Speaker.', gs_paper: 'GS2', subject: { name_en: 'Polity' } }], count: 1 },
        },
        '/student/analytics/past-trends': {
          data: {
            kpi: { totalQuestions: 150, avgDiffLabel: 'Medium' },
            charts: { subjectDistribution: [{ id: 10, name: 'Polity', count: 45 }], difficultyDistribution: { easy: 30, medium: 90, hard: 30 } },
            highFrequencyTopics: [{ id: 100, name: 'Parliament', count: 18, percentage: 12 }],
            detailedAnalysis: [{ name: 'Polity', questions: 45, avgYear: 2021, difficulty: 'Medium' }],
            aiInsights: [{ title: 'Polity Focus', text: 'Parliament questions rose 20%.' }],
          },
        },
        '/student/tests/stats': { data: { totalUniqueTestsAttempted: 4, averageBestScorePercentage: '82%', averageScore: '82%', totalAvailableTests: 10, totalAttempts: 9 } },
        '/student/new/available-tests': {
          data: {
            data: [
              { id: 101, title_en: 'Polity Mock 1', questionCount: 1, attemptCount: 0, test_config: { time_limit: 10 }, test_type: 'practice_test', keyword_name: 'Fundamental Rights' },
              { id: 102, title_en: 'Full Length Test 1', questionCount: 1, attemptCount: 1, test_config: { time_limit: 20 }, test_type: 'full_length', is_multi_subject: true },
              { id: 103, title_en: 'Excluded Mega Test', questionCount: 50, test_type: 'mega_test' },
            ],
            limit: 50,
            page: 1,
            total: 3,
            totalPages: 1,
          },
        },
        '/student/custom-tests': method === 'POST'
          ? { data: { test: { id: 789, test_name: body?.testName, total_questions: body?.numberOfQuestions } } }
          : { data: { data: [], total: 0, page: 1, totalPages: 1, limit: 0 } },
        '/student/subjects': { data: [{ id: 10, name_en: 'Polity', course_id: 1 }, { id: 20, name_en: 'Pedagogy', course_id: 3 }] },
        '/student/tests/101/instructions': { data: { title: 'Polity Mock 1', totalQuestions: 1, duration: 10, correctMarks: 2, negativeMarks: 0.66 } },
        '/student/tests/101/start': { data: { testLogId: 88, testDetails: { id: 101, duration: 10 } } },
        '/student/tests/101/questions': {
          data: [{
            id: 1, questionEn: 'English Mock Q1', questionHi: 'हिन्दी मॉक प्रश्न 1',
            subject: { name_en: 'Polity' },
            answers: [{ id: 11, answer_en: 'Opt A', is_correct: 1 }, { id: 12, answer_en: 'Opt B', is_correct: 0 }],
          }],
        },
        '/student/tests/101/submit': { data: { testLogId: 88, results: { percentage: 100, correctQuestions: 1, wrongQuestions: 0, unanswered: 0, finalScore: 2, totalMarks: 2 } } },
        '/student/tests/101/results/88': { data: { percentage: 100, correctQuestions: 1, wrongQuestions: 0, unanswered: 0, finalScore: 2, totalMarks: 2 } },
        '/student/tests/101/answers/88': {
          data: [{ question_en: 'English Mock Q1', is_correct: true, selected_answer_id: 11, answers: [{ id: 11, answer_en: 'Opt A', is_correct: 1 }, { id: 12, answer_en: 'Opt B', is_correct: 0 }] }],
        },
        '/student/tests/101/leaderboard': { data: [{ rank: 1, name: 'Aarav', score: 100 }] },
        '/student/tests/789/instructions': { data: { title: 'Custom Polity 5Q', totalQuestions: 1, duration: 10, correctMarks: 2, negativeMarks: 0 } },
        '/student/tests/789/start': { data: { testLogId: 790, testDetails: { id: 789, duration: 10 } } },
        '/student/tests/789/questions': {
          data: [{
            id: 901,
            questionEn: 'Custom Q1: What is Article 21?',
            questionHi: 'कस्टम प्रश्न 1: अनुच्छेद 21 क्या है?',
            subject: null,
            answers: [{ id: 1, answer_en: 'Right to Life' }, { id: 2, answer_en: 'Right to Property' }],
          }],
        },
        '/student/tests/789/submit': { data: { testLogId: 790, results: { percentage: 100, correctQuestions: 1, wrongQuestions: 0, unanswered: 0, finalScore: 2, totalMarks: 2 } } },
        '/student/tests/789/results/790': { data: { percentage: 100, correctQuestions: 1, wrongQuestions: 0, unanswered: 0, finalScore: 2, totalMarks: 2 } },
        '/student/tests/789/answers/790': {
          data: [{
            question_en: 'Custom Q1: What is Article 21?', is_correct: true, selected_answer_id: 1, explanation: 'Protection of life and personal liberty.',
            answers: [{ id: 1, answer_en: 'Right to Life', is_correct: 1 }, { id: 2, answer_en: 'Right to Property', is_correct: 0 }],
          }],
        },
        '/ai/answers/stats': { data: { total_evaluations: 6 } },
        '/ai/answers/evaluations': { data: { rows: [{ id: 55, overall_score: 7.5, maximum_marks: 10, question: { question_en: 'Past Mains Q' } }] } },
        '/ai/answers/evaluations/55': {
          data: {
            id: 55,
            overall_score: 7.5,
            maximum_marks: 10,
            question: { question_en: 'Past Mains Q' },
            detailed_feedback: JSON.stringify({
              evaluationMeta: { maximumMarks: 10, wordLimit: 150, subject: 'GS 2' },
              totalScore: { score: 7.5, remarkTitle: 'Good', remarkDescription: 'Well structured past answer.' },
              coreExpectations: {
                contentRequirements: [
                  { status: 'met', text: 'Address constitutional morality' },
                  { status: 'partially_met', text: 'Discuss judicial precedent evolution' },
                ],
              },
              sections: {
                introduction: { score: { obtained: 2, outOf: 2.5 }, studentSubmission: 'Constitutional morality anchors judicial review.', whatWentWell: ['Crisp opening'], missingGaps: [], specificImprovements: [] },
                mainBody: {
                  score: { obtained: 4, outOf: 5 },
                  studentSubmission: 'A'.repeat(165) + ' TAIL_END_TEXT',
                  whatWentWell: ['Relevant SC rulings'],
                  missingGaps: ['Add Art 142'],
                  specificImprovements: ['Cite Navtej Johar'],
                },
              },
              modelAnswer: { introduction: 'History Model Intro', mainBody: 'History Model Body', conclusion: 'History Model Conclusion' },
            }),
          },
        },
        '/ai/answers/extract-text': { data: { extracted_text: 'Extracted OCR answer text.' } },
        '/ai/answers/evaluate': {
          data: {
            evaluation_id: 77, overall_score: 8, maximum_marks: 10,
            detailed_feedback: {
              coreExpectations: ['Constitutional provisions'],
              sections: [{ key: 'Introduction', well: 'Clear opening', gap: 'Add article', improve: 'Cite Art 110' }],
              modelAnswer: { introduction: 'Model intro text', mainBody: 'Model body text', conclusion: 'Model conclusion' },
            },
          },
        },
        '/student/news': {
          data: [
            {
              id: 301, headline: 'RBI Monetary Stance', source: 'THE_HINDU', gs_paper: 'GS3',
              ai_notes: {
                why_in_news: 'Repo rate unchanged at 6.5%.',
                key_facts: ['**6.5%** policy repo rate retained'],
                detailed_insights: {
                  context: 'MPC voted 5-1 to hold rates.',
                  causes: ['Persistent food inflation pressures'],
                  impacts: ['Stable EMI and borrowing rates'],
                  stakeholders: ['RBI', 'Commercial Banks'],
                  challenges: ['Balancing growth and CPI'],
                  way_forward: ['Monitor monsoon trajectory'],
                },
                conclusion: 'Policy remains calibrated toward disinflation.',
                upsc_relevance: {
                  prelims: ['MPC composition'],
                  mains: ['Monetary transmission'],
                  interlinkages: ['GS3 Economy'],
                },
                key_concepts: [{ term: 'Repo Rate', definition: 'Rate at which RBI lends short-term funds' }],
              },
            },
            {
              id: 302, headline: 'DPI Global Adoption', source: 'INDIAN_EXPRESS', gs_paper: 'GS2',
              ai_notes: {
                article_summary: 'DPI expands globally.',
                prelims_specific_points: [{
                  fact_concept: 'Open API standard',
                  fact_concept_hi: 'ओपन एपीआई मानक',
                  static_linkage: 'NPCI & IT Act',
                  possible_mcq_angle: 'DPI ownership',
                  trap_alert: 'Not proprietary',
                  recent_exam_overlap: 'Prelims 2024',
                }],
                mains_specific_points: [{ gs_paper_topic: 'GS2 Governance', analytical_note: 'Public digital rails' }],
                interlinkages: [{ connected_papers: ['GS2', 'GS3'], explanation: 'Inclusion & fintech' }],
              },
            },
          ],
        },
        '/student/news/301/bookmark': { data: { is_bookmarked: true } },
        '/student/news/bookmarks': { data: [{ id: 301, headline: 'RBI Monetary Stance', source: 'THE_HINDU', gs_paper: 'GS3', bookmarked: true }] },
        '/student/current-affairs': { data: [{ id: 401, title: 'Monthly Compendium Oct', month: 'Oct' }] },
        '/student/current-affairs/401/read': { data: { read_count: 1 } },
        '/ai/questions/generate-from-news': {
          data: {
            generation_id: 999,
            questions: [1, 2, 3, 4, 5, 6].map((n) => ({
              id: n,
              question_en: `News MCQ ${n}`,
              difficulty: 'hard',
              category: 'Current Affairs',
              question_detail_solution: `News explanation ${n}`,
              answers: [
                { id: n * 10 + 1, answer_en: `Opt A ${n}`, is_correct: 1 },
                { id: n * 10 + 2, answer_en: `Opt B ${n}`, is_correct: 0 },
              ],
            })),
          },
        },
        '/student/analytics/progress': { data: { overallStats: { totalAttempts: 60, totalCorrect: 45, totalIncorrect: 15 }, performance: { averagePercentage: 75, totalQuestions: 100 }, currentStreak: 7 } },
        '/student/analytics/performance': params?.period === '1month'
          ? { data: { period: '1month', summary: { totalTests: 2, totalQuestionsPracticed: 18, averagePerformance: 85 }, performanceChart: { labels: ['2026-12-10'], datasets: [{ data: [85] }] } } }
          : { data: { period: '3months', summary: { totalTests: 6, totalQuestionsPracticed: 42, averagePerformance: 76 }, performanceChart: { labels: ['2026-10-15', '2026-12-10'], datasets: [{ data: [70, 82] }] } } },
        '/student/analytics/subject-wise': { data: { subjects: [{ id: 10, name: 'Polity', totalAttempts: 30, correctAnswers: 24, incorrectAnswers: 6, averagePercentage: 80 }] } },
        '/student/analytics/topic-wise': { data: { topics: [{ id: 100, name: 'Parliament', questionsAttempted: 12, correctAnswers: 10, accuracy: 83 }] } },
        '/student/subjects/10/topics': { data: [{ id: 100, name: 'Parliament' }, { id: 101, name: 'Fundamental Rights' }] },
        '/student/analytics/weekly-activity': { data: { activity: [{ label: 'W1', accuracy: 78 }] } },
        '/student/pyq/progress': { data: { totalAttempted: 60, correctCount: 45, totalAvailable: 100 } },
        '/student/planner/active': {
          data: {
            hasPlanner: true,
            planner: { id: 12, subject: { id: 55, name: 'General Studies I (GS1)' }, hoursPerDay: 6, daysAllocated: 30 },
            schedules: [
              { id: 1, day_number: 1, title: 'Read Laxmikanth Ch 1', activity_type: 'study', duration_hours: 6, description: 'Topics: Preamble (3h)', is_completed: false },
              { id: 19, day_number: 20, title: 'Day 20: Revision Block', activity_type: 'revision', duration_hours: 6, description: 'Full polity revision', is_completed: false },
            ],
          },
        },
        '/student/planner/generate': { data: { planner: { id: 13, title: 'GS2 Plan' } } },
        '/student/planner/item/1/complete': { data: { is_completed: true } },
        '/student/subscription/plans': { data: [{ id: 11, name: 'Yearly PRO', price: 2499, duration_days: 365 }, { id: 12, name: 'Monthly PRO', price: 599, duration_days: 30 }] },
        '/student/subscription/status': {
          data: {
            hasActiveSubscription: false,
            plan: { name: 'Free' },
            usage: {
              pyq: { used: 3, limit: 15, period: 'daily', is_allowed: true },
              system_test: { used: 1, limit: 5, period: 'daily', is_allowed: true },
              create_test: { used: 0, limit: 3, period: 'monthly', is_allowed: true },
              ocr_eval: { used: 1, limit: 3, period: 'daily', is_allowed: true },
              chat: { used: 2, limit: 10, period: 'daily', is_allowed: true },
              planner: { used: 1, limit: 2, period: 'monthly', is_allowed: true },
            },
          },
        },
        '/student/payments/validate-coupon': { data: { coupon_code: 'ABHYAS50', discount_amount: 1250, final_amount: 1249 } },
        '/student/payments/create-order': { data: { order_id: 'order_123', final_amount: 1249 } },
        '/student/ai-chat/suggestions': { data: { suggestions: [{ id: 1, question_en: 'Best booklist for Polity?', category: 'strategy' }] } },
        '/ai/chat/sessions': { data: { session_id: 'sess_1' } },
        '/ai/chatbot/ask-stream': {
          data: 'ignore[CLEAR_STREAM]Start with **NCERTs**.\n[MAIN_RESPONSE:type=comparison:v1]{"title":"Art 32 vs Art 226","aspects":[{"aspect":"Scope","entity_1":"FRs","entity_2":"FRs + Legal"}],"keyTakeaway":"High Courts are wider."}[/MAIN_RESPONSE]\n[FOLLOWUP_QUESTIONS]["Compare Ordinances","Build a study plan"][/FOLLOWUP_QUESTIONS]\n[MCQ_KEYWORDS]["Money Bill"][/MCQ_KEYWORDS]',
        },
        '/ai/chatbot/image': { data: { success: true, images: [{ tag: 'Writ Chart', image: 'data:image/png;base64,iVBORw0KGgo=' }] } },
      };

      const matched = defaults[url] || { data: {} };
      return { status: matched.status ?? 200, headers: {}, config, data: { success: true, ...matched } };
    };
  });

  afterEach(async () => {
    for (const t of mounted) {
      await act(async () => { t.unmount(); });
    }
    mounted = [];
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const mountApp = async () => {
    let ctx;
    function Bridge() { ctx = useApp(); return null; }
    let tree;
    act(() => {
      tree = track(TestRenderer.create(
        <SafeAreaProvider initialMetrics={metrics}>
          <AppProvider>
            <Bridge />
            <AppShell />
          </AppProvider>
        </SafeAreaProvider>
      ));
    });
    act(() => { jest.advanceTimersByTime(3000); });
    await flush();
    return { tree, getCtx: () => ctx };
  };

  it('Pages 1-3 (Onboarding): SplashScreen, LoginScreen & SetupScreen interactions', async () => {
    const onDone = jest.fn();
    let splash;
    act(() => {
      splash = track(TestRenderer.create(<SafeAreaProvider initialMetrics={metrics}><SplashScreen onDone={onDone} /></SafeAreaProvider>));
    });
    act(() => { findPressable(splash.root, 'Tap anywhere to continue').props.onPress(); });
    expect(onDone).toHaveBeenCalledTimes(1);

    mockAuthState.step = 'phone';
    let login;
    act(() => {
      login = track(TestRenderer.create(<SafeAreaProvider initialMetrics={metrics}><LoginScreen /></SafeAreaProvider>));
    });
    act(() => { findInput(login.root, '98765').props.onChangeText('9876543210'); });
    await act(async () => { findPressable(login.root, 'Get OTP').props.onPress(); });
    expect(mockAuthState.requestOtp).toHaveBeenCalledWith('9876543210');

    mockAuthState.step = 'otp';
    act(() => { login.update(<SafeAreaProvider initialMetrics={metrics}><LoginScreen /></SafeAreaProvider>); });
    const otpInput = login.root.findAllByType(TextInput).find((el) => el.props.maxLength === 6);
    act(() => { otpInput.props.onChangeText('123456'); });
    await act(async () => { findPressable(login.root, 'Verify & continue').props.onPress(); });
    expect(mockAuthState.verifyOtp).toHaveBeenCalledWith('123456');
    act(() => { findPressable(login.root, 'Change').props.onPress(); });
    expect(mockAuthState.resetFlow).toHaveBeenCalled();

    let setup;
    act(() => {
      setup = track(TestRenderer.create(<SafeAreaProvider initialMetrics={metrics}><AppProvider><SetupScreen /></AppProvider></SafeAreaProvider>));
    });
    await flush();
    act(() => { findInput(setup.root, 'Rahul').props.onChangeText('Riya Sharma'); });
    act(() => { findPressable(setup.root, 'RAS').props.onPress(); });
    act(() => { findPressable(setup.root, 'हिंदी').props.onPress(); });
    await act(async () => { findPressable(setup.root, "Let's begin").props.onPress(); });
    expect(mockAuthState.completeRegistration).toHaveBeenCalledWith(expect.objectContaining({ name: 'Riya Sharma', courseId: 2 }));
    mockAuthState.step = 'done';
  });

  it('Pages 4-5: HomeScreen (courses, lang toggle, checklist, shortcuts) & PrelimsScreen tiles', async () => {
    const { tree, getCtx } = await mountApp();

    // Home: Course switcher -> RAS -> UPSC
    act(() => { findPressable(tree.root, 'UPSC').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'RAS').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/courses/select' && c.body.course_id === 2)).toBe(true);
    expect(getCtx().courseId).toBe(2);

    // Language toggle EN <-> HI
    await act(async () => { findPressable(tree.root, 'EN').props.onPress(); });
    expect(getCtx().language).toBe('hi');
    await act(async () => { findPressable(tree.root, 'HI').props.onPress(); });
    expect(getCtx().language).toBe('en');

    // Daily goal checklist toggle & announcements/news open
    await act(async () => { findPressable(tree.root, 'Daily PYQ Target').props.onPress(); });
    expect(getCtx().state.homePlanChecks.g1).toBe(true);

    // PrelimsScreen tiles navigate to PYQ, Tests, CreateTest
    act(() => { findPressable(tree.root, 'Prelims').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('Create Your Own Test');
    act(() => { findPressable(tree.root, 'Daily Practice Test').props.onPress(); });
    await flush();
    expect(getCtx().state.screen).toBe('tests');
    act(() => { getCtx().go.prelims(); });
    act(() => { findPressable(tree.root, 'Create Your Own Test').props.onPress(); });
    await flush();
    expect(getCtx().state.screen).toBe('createtest');
  });

  it('Page 6 & Overlay: PyqScreen (Filters, Practice, Similar Runner, Trends, Error Notes, Mains)', async () => {
    const { tree, getCtx } = await mountApp();

    act(() => { findPressable(tree.root, 'Prelims').props.onPress(); });
    act(() => { findPressable(tree.root, 'PYQs').props.onPress(); });
    await flush();

    // Filter Year/Subject/Topic -> Show PYQs -> Submit -> Similar runner -> Close
    act(() => { findPressable(tree.root, 'Any year').props.onPress(); });
    act(() => { findPressable(tree.root, '2024').props.onPress(); });
    act(() => { findPressable(tree.root, 'Any subject').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Polity').props.onPress(); });
    await flush();
    act(() => { findPressable(tree.root, 'Any topic').props.onPress(); });
    act(() => { findPressable(tree.root, 'Parliament').props.onPress(); });
    act(() => { findPressable(tree.root, 'Show PYQs').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Which Article deals with Money Bill?');
    await act(async () => { findPressable(tree.root, 'Article 110').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/pyq/submit')).toBe(true);

    await act(async () => { findPressable(tree.root, 'Practice 5 similar').props.onPress(); });
    await flush();
    expect(getCtx().state.runnerOpen).toBe(true);
    expect(collectText(tree.toJSON())).toContain('Similar practice');
    act(() => { getCtx().set({ runnerOpen: false }); });

    // Past Trends & Error Notes Vault
    act(() => { getCtx().set({ pyqTab: 'trends' }); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Course PYQ Overview');
    act(() => { findPressable(tree.root, 'Subject-wise').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Avg yr 2021');

    act(() => { getCtx().set({ pyqTab: 'vault' }); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Missed PYQ Question');

    // Mains PYQs
    act(() => { findPressable(tree.root, 'Mains').props.onPress(); });
    act(() => { findPressable(tree.root, 'Mains PYQs').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Discuss role of Speaker.');
  });

  it('Pages 7-8 & Overlay: TestsScreen, CreateTestScreen & TestOverlay (custom + admin)', async () => {
    const { tree, getCtx } = await mountApp();

    // Create Test -> generate custom test 789 -> start -> verify camelCase questionEn & Hindi toggle -> Submit -> Report
    act(() => { getCtx().go.createTest(); });
    await flush();
    act(() => { getCtx().set({ ctSubjectId: 10, ctSubjects: ['Polity'], ctDiff: ['Medium'] }); });
    await act(async () => { findPressable(tree.root, 'Generate test').props.onPress(); });
    await flush();
    expect(getCtx().state.curTestId).toBe(789);
    await act(async () => { findPressable(tree.root, 'Start now').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Custom Q1: What is Article 21?');
    act(() => { getCtx().set({ tTranslated: true }); });
    expect(collectText(tree.toJSON())).toContain('कस्टम प्रश्न 1: अनुच्छेद 21 क्या है?');
    act(() => { findPressable(tree.root, 'Right to Life').props.onPress(); });
    act(() => { findPressable(tree.root, 'Save & finish').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Submit test').props.onPress(); });
    await flush();
    expect(getCtx().state.testStage).toBe('report');
    expect(collectText(tree.toJSON())).toContain('Protection of life and personal liberty.');
    act(() => { getCtx().set({ testOpen: false, selfTests: [], testFilter: 'All' }); });

    // TestsScreen -> verify accuracy "82%" (not NaN%), excluded mega_test, sort + filter + Start admin test -> Submit -> Leaderboard
    act(() => { getCtx().go.tests(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('82%');
    expect(collectText(tree.toJSON())).not.toContain('NaN%');
    expect(collectText(tree.toJSON())).toContain('Polity Mock 1');
    expect(collectText(tree.toJSON())).not.toContain('Excluded Mega Test');
    act(() => { findPressable(tree.root, 'Recent').props.onPress(); });
    expect(getCtx().state.testSort).toBe('Attempts');
    act(() => { findPressable(tree.root, 'Full Length').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('Full Length Test 1');
    act(() => { findPressable(tree.root, 'All').props.onPress(); });
    act(() => { findPressable(tree.root, 'Attempt now').props.onPress(); });
    await flush();
    await act(async () => { findPressable(tree.root, 'Start now').props.onPress(); });
    await flush();
    act(() => { findPressable(tree.root, 'Opt A').props.onPress(); });
    act(() => { findPressable(tree.root, 'Save & finish').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Submit test').props.onPress(); });
    await flush();
    act(() => { findPressable(tree.root, 'View leaderboard').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Aarav');
    act(() => { getCtx().set({ testOpen: false }); });
  });

  it('Page 9 & Overlay: MainsHubScreen, MainsEvalScreen & MainsEvalOverlay', async () => {
    const { tree, getCtx } = await mountApp();

    act(() => { findPressable(tree.root, 'Mains').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('COMING SOON');
    act(() => { findPressable(tree.root, 'Answer Evaluation').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('6 answers checked');

    // View past evaluations -> open detail report + model answer (stringified JSON & lowercase question)
    act(() => { findPressable(tree.root, 'My evaluations').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Past Mains Q');
    await act(async () => { findPressable(tree.root, 'Past Mains Q').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Disclaimer:');
    expect(collectText(tree.toJSON())).toContain('Address constitutional morality');
    expect(collectText(tree.toJSON())).toContain('Discuss judicial precedent evolution');
    expect(collectText(tree.toJSON())).toContain('Score : 4/5');
    expect(collectText(tree.toJSON())).toContain('Cite Navtej Johar');
    expect(collectText(tree.toJSON())).not.toContain('TAIL_END_TEXT');
    act(() => { findPressable(tree.root, 'Read More').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('TAIL_END_TEXT');
    act(() => { findPressable(tree.root, 'Read Less').props.onPress(); });
    expect(collectText(tree.toJSON())).not.toContain('TAIL_END_TEXT');
    await act(async () => { findPressable(tree.root, 'Model answer').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('History Model Intro');
    act(() => { getCtx().set({ mainsOpen: false }); });

    // Evaluate flow 1: manual question -> upload gallery OCR -> submit -> report -> model answer
    await act(async () => { findPressable(tree.root, 'Evaluate answer').props.onPress(); });
    act(() => { findInput(tree.root, 'mains question').props.onChangeText('Examine federal features.'); });
    act(() => { findPressable(tree.root, 'Upload your answer').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Choose from gallery').props.onPress(); });
    await flush();
    await act(async () => { findPressable(tree.root, 'Submit for evaluation').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Evaluation report');
    act(() => { findPressable(tree.root, 'Model answer').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('Model intro text');
    act(() => { getCtx().set({ mainsOpen: false }); });

    // Evaluate flow 2 (consecutive): Mains -> Mains PYQs -> Evaluate clears stale extract & runs evaluation
    act(() => { findPressable(tree.root, 'Mains').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Mains PYQs').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Discuss role of Speaker.');
    await act(async () => { findPressable(tree.root, 'Evaluate').props.onPress(); });
    expect(getCtx().state.mExtract).toBe('');
    expect(getCtx().state.mQtext).toBe('Discuss role of Speaker.');
    act(() => { findPressable(tree.root, 'Or type/paste answer text directly →').props.onPress(); });
    act(() => { findInput(tree.root, 'Type or paste your answer').props.onChangeText('Speaker upholds parliamentary neutrality under Article 93.'); });
    await act(async () => { findPressable(tree.root, 'Submit for evaluation').props.onPress(); });
    await flush();
    expect(getCtx().state.mainsStage).toBe('report');
    expect(collectText(tree.toJSON())).toContain('Evaluation report');
    act(() => { getCtx().set({ mainsOpen: false }); });
  });

  it('Page 10 & Overlay: NewsScreen, NewsReaderOverlay, Current Affairs & News MCQs', async () => {
    const { tree, getCtx } = await mountApp();

    act(() => { findPressable(tree.root, 'News').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('RBI Monetary Stance');
    expect(collectText(tree.toJSON())).toContain('DPI Global Adoption');

    // Source filter chip -> Indian Express
    act(() => { findPressable(tree.root, 'Indian Express').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('DPI Global Adoption');
    expect(collectText(tree.toJSON())).not.toContain('RBI Monetary Stance');
    act(() => { findPressable(tree.root, 'All').props.onPress(); });

    // Expand structured ai_notes article inline via title/More -> maps strictly to 6 sections without React child errors
    act(() => { findPressable(tree.root, 'DPI Global Adoption').props.onPress(); });
    await flush();
    const readerTxt = collectText(tree.toJSON());
    expect(readerTxt).toContain('Less');
    expect(readerTxt).toContain('Why in News:');
    expect(readerTxt).toContain('Key Facts:');
    expect(readerTxt).toContain('Detailed Insights:');
    expect(readerTxt).toContain('Exam Relevance:');
    expect(readerTxt).toContain('Concepts:');
    expect(readerTxt).not.toContain('[object Object]');
    act(() => { findPressable(tree.root, 'Less').props.onPress(); });
    expect(collectText(tree.toJSON())).not.toContain('Less');

    // Expand legacy-schema article inline -> verifies exact order & 6 sections
    act(() => { findPressable(tree.root, 'RBI Monetary Stance').props.onPress(); });
    await flush();
    const legacyTxt = collectText(tree.toJSON());
    expect(legacyTxt).toContain('Why in News:');
    expect(legacyTxt).toContain('Key Facts:');
    expect(legacyTxt).toContain('Detailed Insights:');
    expect(legacyTxt).toContain('1. Context:');
    expect(legacyTxt).toContain('Conclusion:');
    expect(legacyTxt).toContain('Exam Relevance:');
    expect(legacyTxt).toContain('Concepts:');
    expect(legacyTxt).not.toContain('**6.5%**');
    const orderIdx = ['Why in News:', 'Key Facts:', 'Detailed Insights:', 'Conclusion:', 'Exam Relevance:', 'Concepts:']
      .map((label) => legacyTxt.indexOf(label));
    expect(orderIdx.every((i) => i >= 0)).toBe(true);
    expect(orderIdx).toEqual([...orderIdx].sort((a, b) => a - b));
    act(() => { findPressable(tree.root, 'Less').props.onPress(); });

    // Today's News MCQs -> opens PYQ QuestionRunnerOverlay with 5 MCQs -> instant validation + Finish back to News
    const submitCountBeforeNews = calls.filter((c) => c.url === '/student/pyq/submit').length;
    await act(async () => { findPressable(tree.root, 'Practice Now').props.onPress(); });
    await flush();
    const mcqCall = calls.find((c) => c.url === '/ai/questions/generate-from-news');
    expect(mcqCall).toBeTruthy();
    expect(mcqCall.body?.count).toBe(5);
    expect(mcqCall.body?.articles?.[0]?.headline).toBe('RBI Monetary Stance');
    expect(getCtx().state.runnerOpen).toBe(true);
    expect(getCtx().state.runnerMode).toBe('news');
    expect(getCtx().state.runnerList).toHaveLength(5);
    expect(getCtx().state.testOpen).toBe(false);

    // Q1 wrong option -> immediate Incorrect + Correct answer + Explanation + Next question
    expect(collectText(tree.toJSON())).toContain("Today's News MCQs · Q 1 of 5");
    act(() => { findPressable(tree.root, 'Opt B 1').props.onPress(); });
    const q1Txt = collectText(tree.toJSON());
    expect(q1Txt).toContain('Incorrect');
    expect(q1Txt).toContain('Correct answer: A. Opt A 1');
    expect(q1Txt).toContain('EXPLANATION');
    expect(q1Txt).toContain('News explanation 1');
    expect(calls.filter((c) => c.url === '/student/pyq/submit')).toHaveLength(submitCountBeforeNews);
    act(() => { findPressable(tree.root, 'Next question').props.onPress(); });

    // Step Q2..Q4
    for (const n of [2, 3, 4]) {
      act(() => { findPressable(tree.root, `Opt A ${n}`).props.onPress(); });
      act(() => { findPressable(tree.root, 'Next question').props.onPress(); });
    }

    // Q5 right option -> Correct! + Explanation + Finish returns to News
    expect(collectText(tree.toJSON())).toContain("Today's News MCQs · Q 5 of 5");
    act(() => { findPressable(tree.root, 'Opt A 5').props.onPress(); });
    const q5Txt = collectText(tree.toJSON());
    expect(q5Txt).toContain('Correct!');
    expect(q5Txt).toContain('News explanation 5');
    act(() => { findPressable(tree.root, 'Finish').props.onPress(); });
    expect(getCtx().state.runnerOpen).toBe(false);
    expect(collectText(tree.toJSON())).toContain('RBI Monetary Stance');

    // NewsReaderOverlay (e.g. opened from Home news card) shows "News" at top + the same 6 sections
    act(() => { getCtx().set({ newsOpen: true, newsArticleId: 302, newsArticle: getCtx().state.newsArticle || { id: 302, headline: 'DPI Global Adoption', ai_notes: { article_summary: 'DPI summary', prelims_specific_points: [{ fact_concept: 'Open APIs', static_linkage: 'NPCI' }], mains_specific_points: [{ gs_paper_topic: 'GS2', analytical_note: 'Digital rails', way_forward_balanced_view: 'Add privacy safeguards.' }], interlinkages: [{ connected_papers: ['GS2'], explanation: 'Governance' }] } } }); });
    await flush();
    const overlayTxt = collectText(tree.toJSON());
    expect(overlayTxt).toContain('News Save');
    expect(overlayTxt).toContain('Why in News:');
    expect(overlayTxt).toContain('Key Facts:');
    expect(overlayTxt).toContain('Detailed Insights:');
    expect(overlayTxt).toContain('Conclusion:');
    expect(overlayTxt).toContain('Exam Relevance:');
    expect(overlayTxt).toContain('Concepts:');
    act(() => { getCtx().set({ newsOpen: false, newsArticle: null }); });

    await act(async () => { findPressable(tree.root, 'Monthly Compendium Oct').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/current-affairs/401/read')).toBe(true);
  });

  it('Page 11: AnalyticsScreen (Overall, Range dropdown, Subject breakdown & PYQs tab)', async () => {
    const { tree, getCtx } = await mountApp();

    act(() => { findPressable(tree.root, 'Analytics').props.onPress(); });
    await flush();
    const initialAnalyticsTxt = collectText(tree.toJSON());
    expect(initialAnalyticsTxt).toContain('75%');
    expect(initialAnalyticsTxt).toContain('Activity · Last 3 Months');
    expect(initialAnalyticsTxt).toContain('42');

    // Switch Month filter -> 1 Month updates /student/analytics/performance & rendered stats
    act(() => { findPressable(tree.root, '3 Months').props.onPress(); });
    await act(async () => { findPressable(tree.root, '1 Month').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/analytics/performance' && c.params.period === '1month')).toBe(true);
    expect(calls.some((c) => c.url === '/student/analytics/weekly-activity' && c.params.period === '1month')).toBe(true);
    const monthAnalyticsTxt = collectText(tree.toJSON());
    expect(monthAnalyticsTxt).toContain('Activity · Last 1 Month');
    expect(monthAnalyticsTxt).toContain('18');
    expect(monthAnalyticsTxt).toContain('85%');

    // Tap Subject card -> fetches course > subject topics -> Topic dropdown (without old topic list) -> select topic -> Practice Polity redirects to Create Your Own Test
    act(() => { findPressable(tree.root, 'Polity').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/subjects/10/topics')).toBe(true);
    const subjDetTxt = collectText(tree.toJSON());
    expect(subjDetTxt).toContain('All topics (2)');
    expect(subjDetTxt).not.toContain('Fundamental Rights');
    act(() => { findPressable(tree.root, 'All topics (2)').props.onPress(); });
    const dropdownTxt = collectText(tree.toJSON());
    expect(dropdownTxt).toContain('Parliament');
    expect(dropdownTxt).toContain('Fundamental Rights');
    act(() => { findPressable(tree.root, 'Fundamental Rights').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('Fundamental Rights');
    await act(async () => { findPressable(tree.root, 'Practice Polity').props.onPress(); });
    await flush();
    expect(getCtx().state.screen).toBe('createtest');
    expect(getCtx().state.ctSubjectId).toBe(10);
    expect(getCtx().state.ctSubjects).toEqual(['Polity']);
    expect(getCtx().state.ctTopicId).toBe(101);
    expect(getCtx().state.ctTopics).toEqual(['Fundamental Rights']);
    expect(collectText(tree.toJSON())).toContain('Create Your Own Test');

    // Return to Analytics -> PYQs tab
    act(() => { getCtx().go.analytics(); });
    await flush();
    act(() => { findPressable(tree.root, 'PYQs').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('PYQs attempted in UPSC');
  });

  it('Page 12: PlannerScreen (Schedule >14d, Task completion, Regenerate, Valid payloads & Course reset)', async () => {
    const { tree, getCtx } = await mountApp();

    act(() => { getCtx().go.planner(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('General Studies I (GS1)');
    expect(collectText(tree.toJSON())).not.toContain('[object Object]');
    act(() => { findPressable(tree.root, '20').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('Day 20: Revision Block');
    act(() => { findPressable(tree.root, '1').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Read Laxmikanth Ch 1').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/planner/item/1/complete')).toBe(true);

    act(() => { findPressable(tree.root, 'Regenerate').props.onPress(); });
    expect(calls.some((c) => c.url.includes('/regenerate'))).toBe(false);
    act(() => { findPressable(tree.root, 'Prelims').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Generate my plan').props.onPress(); });
    await flush();
    expect(calls.find((c) => c.url === '/student/planner/generate')?.body?.preparing_for).toBe('prelims');
  });

  it('Pages 13-14 & Overlays: ProfileScreen, ProOverlay & AskAiOverlay', async () => {
    const { tree, getCtx } = await mountApp();

    // Profile -> Quota breakdown -> Log out confirmation
    act(() => { getCtx().go.profile(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('3/15 (daily)');
    expect(collectText(tree.toJSON())).toContain('2/10 (daily)');
    act(() => { findPressable(tree.root, 'Log out').props.onPress(); });
    expect(Alert.alert).toHaveBeenCalled();

    // Upgrade to PRO -> Coupon -> Create Order
    await act(async () => { findPressable(tree.root, 'Upgrade to PRO').props.onPress(); });
    await flush();
    act(() => { findInput(tree.root, 'coupon').props.onChangeText('ABHYAS50'); });
    await act(async () => { findPressable(tree.root, 'Apply').props.onPress(); });
    await flush();
    await act(async () => { findPressable(tree.root, 'Activate PRO · ₹1,249').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/payments/create-order')).toBe(true);
    act(() => { getCtx().set({ proOpen: false }); });

    // Ask AI -> Quick suggestion -> Comparison + Image -> Practice MCQ chip -> Submit Test -> Back
    act(() => { getCtx().go.openChat(); });
    await flush();
    await act(async () => { findPressable(tree.root, 'Best booklist for Polity?').props.onPress(); });
    await flush();
    const askTxt = collectText(tree.toJSON());
    expect(askTxt).toContain('NCERTs');
    expect(askTxt).toContain('Art 32 vs Art 226');
    expect(askTxt).not.toContain('ignore');
    expect(askTxt).toContain('YOU CAN ALSO ASK');
    expect(calls.some((c) => c.url === '/ai/chatbot/image')).toBe(true);

    act(() => { findPressable(tree.root, 'Build a study plan').props.onPress(); });
    expect(getCtx().state.chatOpen).toBe(false);
    expect(getCtx().state.tab).toBe('planner');
  });
});
