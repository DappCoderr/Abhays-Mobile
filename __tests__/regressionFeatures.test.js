import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Alert, Text, TextInput } from 'react-native';
import { AxiosError } from 'axios';
import { apiClient, configureClient, resetClientConfig } from '../src/api/client';
import { AppProvider, useApp } from '../src/context/AppContext';
import AppShell from '../src/navigation/AppShell';
import AuthScreen from '../src/screens/LoginScreen';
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
    assets: [{ uri: 'file:///sheet.jpg', fileName: 'sheet.jpg', mimeType: 'image/jpeg' }],
  })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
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

describe('Comprehensive Feature Regression Suite', () => {
  let calls = [];
  let overrides = {};

  beforeEach(() => {
    jest.useFakeTimers();
    const { __mem } = require('@react-native-async-storage/async-storage');
    Object.keys(__mem).forEach((k) => delete __mem[k]);
    resetClientConfig();
    calls = [];
    overrides = {};
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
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
        '/courses': { data: [{ id: 1, name_en: 'UPSC', slug: 'upsc' }, { id: 3, name_en: 'REET', slug: 'reet-l1' }] },
        '/student/courses': { data: [{ id: 1, name_en: 'UPSC', slug: 'upsc' }, { id: 3, name_en: 'REET', slug: 'reet-l1' }] },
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
        '/student/pyq/unified/questions': {
          data: params.qtype === 'mains'
            ? [{ id: 901, category: 'GS2', pyq_year: 2023, marks: 10, word_limit: 150, question_en: 'Discuss role of Speaker.' }]
            : [
                {
                  id: 501, pyq_year: 2024, difficulty: 'medium', category: 'GS2',
                  question_en: 'Money Bill requires certification by?',
                  question_detail_solution: 'Speaker certifies Money Bill under Art 110.',
                  subject: { id: 10, name_en: 'Polity' },
                  answers: [
                    { id: 5001, answer_en: 'Lok Sabha Speaker', is_correct: 1 },
                    { id: 5002, answer_en: 'Finance Minister', is_correct: 0 },
                  ],
                },
                {
                  id: 502, pyq_year: 2023, difficulty: 'easy', category: 'GS2',
                  question_en: 'Zero Hour is an innovation of?',
                  subject: { id: 10, name_en: 'Polity' },
                  answers: [
                    { id: 5003, answer_en: 'India', is_correct: 1 },
                    { id: 5004, answer_en: 'UK', is_correct: 0 },
                  ],
                },
              ],
          pagination: { total: 22, page: Number(params.page || 1), pages: 3 },
        },
        '/student/pyq/submit': { data: { is_correct: true } },
        '/student/pyq/bookmark/toggle': { data: { bookmarked: true } },
        '/student/new/error-notes-questions': {
          data: {
            rows: [{
              log_id: 71, selected_answer: 5002, correct_answer: 5001,
              question: {
                id: 501, pyq_year: 2024, difficulty: 'medium',
                question_en: 'Money Bill requires certification by?',
                subject: { id: 10, name_en: 'Polity' },
                answers: [
                  { id: 5001, answer_en: 'Lok Sabha Speaker', is_correct: 1 },
                  { id: 5002, answer_en: 'Finance Minister', is_correct: 0 },
                ],
              },
            }],
          },
        },
        '/student/analytics/past-trends': {
          data: {
            kpi: { totalQuestions: 150, avgDiffLabel: 'Medium' },
            charts: {
              subjectDistribution: [{ id: 10, name: 'Polity', count: 45 }],
              difficultyDistribution: { easy: 30, medium: 90, hard: 30 },
            },
            highFrequencyTopics: [{ id: 100, name: 'Parliament', count: 18, percentage: 12 }],
            detailedAnalysis: [{ name: 'Polity', questions: 45, avgYear: 2021, difficulty: 'Medium' }],
            aiInsights: [{ title: 'Polity Focus', text: 'Parliament questions rose 20%.' }],
          },
        },
        '/student/tests/stats': { data: { totalUniqueTestsAttempted: 4, averageBestScorePercentage: 82, totalAvailableTests: 10 } },
        '/student/new/available-tests': {
          data: [
            { id: 101, test_name: 'Polity Mock 1', total_questions: 1, duration: 10, test_type: 'sectional' },
            { id: 102, test_name: 'Full Length Test 1', total_questions: 1, duration: 20, test_type: 'full_length' },
          ],
        },
        '/student/custom-tests': method === 'POST'
          ? { data: { test: { id: 789, test_name: body?.testName, total_questions: body?.numberOfQuestions } } }
          : { data: [] },
        '/student/subjects': { data: [{ id: 10, name_en: 'Polity', course_id: 1 }, { id: 20, name_en: 'Pedagogy', course_id: 3 }] },
        '/student/tests/101/instructions': { data: { title: 'Polity Mock 1', totalQuestions: 1, duration: 10, correctMarks: 2, negativeMarks: 0.66 } },
        '/student/tests/101/start': { data: { testLogId: 88, testDetails: { id: 101, duration: 10 } } },
        '/student/tests/101/questions': {
          data: [{
            id: 1, question_en: 'English Q1', question_hi: 'हिन्दी प्रश्न 1',
            subject: { name_en: 'Polity' },
            answers: [{ id: 11, answer_en: 'Opt A', is_correct: 1 }, { id: 12, answer_en: 'Opt B', is_correct: 0 }],
          }],
        },
        '/student/tests/101/submit': { data: { testLogId: 88, results: { percentage: 100, correctQuestions: 1, wrongQuestions: 0, unanswered: 0, finalScore: 2, totalMarks: 2 } } },
        '/student/tests/101/results/88': { data: { percentage: 100, correctQuestions: 1, wrongQuestions: 0, unanswered: 0, finalScore: 2, totalMarks: 2 } },
        '/student/tests/101/answers/88': {
          data: [{
            question_en: 'English Q1', is_correct: true, selected_answer_id: 11,
            answers: [{ id: 11, answer_en: 'Opt A', is_correct: 1 }, { id: 12, answer_en: 'Opt B', is_correct: 0 }],
          }],
        },
        '/student/tests/101/leaderboard': { data: [{ rank: 1, name: 'Aarav', score: 100 }] },
        '/student/tests/789/instructions': { data: { title: 'Custom Test', totalQuestions: 1, duration: 10, correctMarks: 2, negativeMarks: 0 } },
        '/student/tests/789/start': { data: { testLogId: 790, testDetails: { id: 789, duration: 10 } } },
        '/student/tests/789/questions': {
          data: [{
            id: 901,
            questionEn: 'Custom Q1: What is Article 19?',
            questionHi: 'कस्टम प्रश्न 1',
            subject: null,
            answers: [
              { id: 1, answer_en: 'Freedom of Speech', answer_hi: 'Freedom of Speech' },
              { id: 2, answer_en: 'Right to Property', answer_hi: 'Right to Property' },
            ],
          }],
        },
        '/ai/answers/stats': { data: { total_evaluations: 6 } },
        '/ai/answers/evaluations': { data: { rows: [{ id: 55, overall_score: 7.5, maximum_marks: 10, Question: { question_en: 'Past Q' } }] } },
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
              id: 301,
              title: 'RBI Monetary Stance',
              source: 'THE_HINDU',
              gs_paper: 'GS3',
              ai_notes: { why_in_news: 'Repo rate unchanged.', key_facts: ['6.5% repo rate'] },
            },
            {
              id: 302,
              headline: 'Digital Public Infrastructure Push',
              source: 'INDIAN_EXPRESS',
              gs_paper: 'GS2',
              ai_notes: {
                headline_hi: 'डिजिटल पब्लिक इंफ्रास्ट्रक्चर पहल',
                article_summary: 'India expands DPI framework globally.',
                article_summary_hi: 'भारत ने वैश्विक स्तर पर डीपीआई का विस्तार किया।',
                prelims_specific_points: [{
                  fact_concept: 'UPI & Aadhaar open protocols',
                  fact_concept_hi: 'यूपीआई और आधार ओपन प्रोटोकॉल',
                  static_linkage: 'IT Act & NPCI governance',
                  static_linkage_hi: 'आईटी अधिनियम और एनपीसीआई',
                  possible_mcq_angle: 'Distinguish NPCI vs RBI role',
                  possible_mcq_angle_hi: 'एनपीसीआई बनाम आरबीआई भूमिका',
                  trap_alert: 'DPI is not proprietary',
                  trap_alert_hi: 'डीपीआई मालिकाना नहीं है',
                  recent_exam_overlap: 'UPSC Prelims 2024',
                }],
                mains_specific_points: [{
                  gs_paper_topic: 'GS2 Governance',
                  analytical_note: 'Improves financial inclusion',
                  analytical_note_hi: 'वित्तीय समावेशन बढ़ाता है',
                  value_addition: 'G20 DPI Task Force',
                  value_addition_hi: 'जी20 डीपीआई टास्क फोर्स',
                  possible_question_framing: 'Discuss role of DPI in service delivery.',
                  possible_question_framing_hi: 'सेवा वितरण में डीपीआई की भूमिका पर चर्चा करें।',
                  way_forward_balanced_view: 'Strengthen data privacy safeguards',
                  way_forward_balanced_view_hi: 'डेटा गोपनीयता सुरक्षा मजबूत करें',
                }],
                interlinkages: [{
                  connected_papers: ['GS2', 'GS3'],
                  explanation: 'Governance efficiency linked to digital growth',
                  explanation_hi: 'डिजिटल विकास से जुड़ी शासन दक्षता',
                }],
              },
            },
          ],
        },
        '/student/news/301/bookmark': { data: { is_bookmarked: true } },
        '/student/news/bookmarks': { data: [{ id: 301, title: 'RBI Monetary Stance', source: 'THE_HINDU', gs_paper: 'GS3', bookmarked: true }] },
        '/student/current-affairs': { data: [{ id: 401, title: 'Monthly Compendium Oct', month: 'Oct' }] },
        '/student/current-affairs/401/read': { data: { read_count: 1 } },
        '/ai/questions/generate-from-news': {
          data: {
            generation_id: 999,
            questions: [{ id: 1, question_en: 'News MCQ 1', answers: [{ id: 1, answer_en: '6.5%', is_correct: 1 }, { id: 2, answer_en: '7.0%', is_correct: 0 }] }],
          },
        },
        '/student/analytics/progress': { data: { overallStats: { totalAttempts: 60, totalCorrect: 45, totalIncorrect: 15 }, performance: { averagePercentage: 75, totalQuestions: 100 }, currentStreak: 7 } },
        '/student/analytics/subject-wise': { data: { subjects: [{ id: 10, name: 'Polity', totalAttempts: 30, correctAnswers: 24, incorrectAnswers: 6, averagePercentage: 80 }] } },
        '/student/analytics/topic-wise': { data: { topics: [{ id: 100, name: 'Parliament', totalAttempts: 12, correctAnswers: 10, percentage: 83 }] } },
        '/student/analytics/weekly-activity': { data: { activity: [{ label: 'W1', accuracy: 78 }] } },
        '/student/pyq/progress': { data: { totalAttempted: 60, correctCount: 45, totalAvailable: 100 } },
        '/student/planner/active': {
          data: {
            hasPlanner: true,
            planner: { id: 12, subject: { id: 55, name: 'General Studies I (GS1)' }, hoursPerDay: 6, daysAllocated: 30 },
            schedules: [
              { id: 1, day_number: 1, title: 'Read Laxmikanth Ch 1', activity_type: 'study', duration_hours: 6, description: 'Topics: Polity: Constitution (3h)', is_completed: false },
              { id: 19, day_number: 20, title: 'Day 20: Judiciary', activity_type: 'pyq_prelims', duration_hours: 6, description: 'Topics: Supreme Court (2h)', is_completed: false },
            ],
          },
        },
        '/student/planner/item/1/complete': { data: { is_completed: true } },
        '/student/subscription/plans': { data: [{ id: 11, name: 'Yearly PRO', price: 2499, duration_days: 365 }] },
        '/student/subscription/status': { data: { hasActiveSubscription: false, plan: { name: 'Free' }, usage: { pyq: { used: 3, limit: 15, period: 'daily' } } } },
        '/student/payments/validate-coupon': { data: { coupon_code: 'ABHYAS50', final_amount: 1249 } },
        '/student/payments/create-order': { data: { order_id: 'order_123', final_amount: 1249 } },
        '/student/ai-chat/suggestions': { data: { suggestions: [{ id: 1, question_en: 'Best booklist for Polity?', category: 'strategy' }] } },
        '/ai/chat/sessions': { data: { session_id: 'sess_1' } },
        '/ai/chatbot/ask-stream': { data: 'Start with NCERTs and Laxmikanth.' },
      };

      const matched = defaults[url] || { data: {} };
      return { status: matched.status ?? 200, headers: {}, config, data: { success: true, ...matched } };
    };
  });

  let mountedTrees = [];
  const track = (t) => { mountedTrees.push(t); return t; };

  afterEach(async () => {
    for (const t of mountedTrees) {
      await act(async () => { t.unmount(); });
    }
    mountedTrees = [];
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const mountApp = async () => {
    let appCtx;
    function Bridge() { appCtx = useApp(); return null; }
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
    return { tree, getCtx: () => appCtx };
  };

  it('Auth screens regression: Login phone/OTP entry and Setup profile registration', async () => {
    mockAuthState.step = 'phone';
    let loginTree;
    act(() => {
      loginTree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={metrics}>
          <AppProvider><AuthScreen /></AppProvider>
        </SafeAreaProvider>
      );
    });
    const phoneIn = findInput(loginTree.root, '98765');
    act(() => { phoneIn.props.onChangeText('9876543210'); });
    await act(async () => { findPressable(loginTree.root, 'Get OTP').props.onPress(); });
    expect(mockAuthState.requestOtp).toHaveBeenCalledWith('9876543210');

    let setupTree;
    act(() => {
      setupTree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={metrics}>
          <AppProvider><SetupScreen /></AppProvider>
        </SafeAreaProvider>
      );
    });
    await flush();
    const nameIn = findInput(setupTree.root, 'Rahul') || setupTree.root.findAllByType(TextInput)[0];
    act(() => { nameIn.props.onChangeText('Asha Verma'); });
    await act(async () => {
      const btn = findPressable(setupTree.root, "Let's begin");
      await btn.props.onPress();
    });
    expect(mockAuthState.completeRegistration).toHaveBeenCalled();
    mockAuthState.step = 'done';
  });

  it('Home & PYQ regression: notifications, plan toggle, pagination, similar practice, trends, error notes, and mains handoff', async () => {
    const { tree, getCtx } = await mountApp();

    // Home announcements sheet & daily plan toggle
    act(() => { getCtx().update((s) => ({ homePlanChecks: { ...s.homePlanChecks, g1: true } })); });
    expect(collectText(tree.toJSON())).toContain('1 / 1 done');

    // Navigate Prelims -> PYQs
    act(() => { findPressable(tree.root, 'Prelims').props.onPress(); });
    act(() => { findPressable(tree.root, 'PYQs').props.onPress(); });
    await flush();

    // Filter with Year (2024), Subject (Polity), and Topic (Parliament) -> Show PYQs (qtype: 'pre')
    act(() => { findPressable(tree.root, 'YEAR').props.onPress(); });
    act(() => { findPressable(tree.root, '2024').props.onPress(); });
    act(() => { findPressable(tree.root, 'SUBJECT').props.onPress(); });
    act(() => { findPressable(tree.root, 'Polity').props.onPress(); });
    await flush();
    act(() => { findPressable(tree.root, 'TOPIC · Polity').props.onPress(); });
    act(() => { findPressable(tree.root, 'Parliament').props.onPress(); });

    act(() => { findPressable(tree.root, 'Show PYQs').props.onPress(); });
    await flush();
    expect(calls.some((c) => (
      c.url === '/student/pyq/unified/questions'
      && c.params.qtype === 'pre'
      && c.params.years === '2024'
      && c.params.subjectIds === '10'
      && c.params.topicIds === '100'
    ))).toBe(true);
    expect(collectText(tree.toJSON())).toContain('Money Bill requires certification by?');

    // Pagination Next -> Bookmark -> Answer -> Practice 5 similar -> QuestionRunnerOverlay
    act(() => { findPressable(tree.root, 'Next').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/pyq/unified/questions' && c.params.page === 2)).toBe(true);

    await act(async () => { findPressable(tree.root, 'Lok Sabha Speaker').props.onPress(); });
    await flush();
    await act(async () => { findPressable(tree.root, 'Practice 5 similar').props.onPress(); });
    await flush();
    expect(getCtx().state.runnerOpen).toBe(true);
    expect(getCtx().state.runnerMode).toBe('similar');
    expect(JSON.stringify(tree.toJSON())).toContain('Similar practice');
    act(() => { getCtx().set({ runnerOpen: false }); });

    // Switch PYQ tabs: Trends (Year-wise & Subject-wise) -> Error Notes Vault
    act(() => { getCtx().set({ pyqTab: 'trends' }); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Course PYQ Overview');
    act(() => { findPressable(tree.root, 'Subject-wise').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Avg yr 2021');

    act(() => { getCtx().set({ pyqTab: 'vault' }); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('1 mistake');

    // Mains Hub -> Mains PYQs (qtype: 'mains', paperTypes: 'GS2') -> Model Answer handoff
    act(() => { findPressable(tree.root, 'Mains').props.onPress(); });
    act(() => { findPressable(tree.root, 'Mains PYQs').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/pyq/unified/questions' && c.params.qtype === 'mains')).toBe(true);
    act(() => { findPressable(tree.root, 'GS Paper 2').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/pyq/unified/questions' && c.params.qtype === 'mains' && c.params.paperTypes === 'GS2')).toBe(true);
    expect(JSON.stringify(tree.toJSON())).toContain('Discuss role of Speaker.');
    act(() => { findPressable(tree.root, 'Model answer').props.onPress(); });
    expect(getCtx().state.mainsOpen).toBe(true);
    expect(getCtx().state.mainsStage).toBe('model');
    act(() => { getCtx().set({ mainsOpen: false }); });
  });

  it('Tests & Create Custom Test regression: filters, translate/mark, review answers, leaderboard, and REET counts', async () => {
    const { tree, getCtx } = await mountApp();

    // Create Test standard vs REET counts + 403 quota gate
    act(() => { getCtx().go.createTest(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('3 questions');

    await act(async () => { await getCtx().setCourse({ id: 3, name: 'REET', slug: 'reet-l1' }); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('15 questions');

    await act(async () => { await getCtx().setCourse({ id: 1, name: 'UPSC', slug: 'upsc' }); });
    overrides['/student/custom-tests'] = () => ({ status: 403, data: { message: 'Monthly limit reached', errors: { errorCode: 'MONTHLY_LIMIT_EXCEEDED' } } });
    act(() => { getCtx().set({ ctSubjectId: 10, ctSubjects: ['Polity'], ctDiff: ['Medium'] }); });
    await act(async () => { findPressable(tree.root, 'Generate test').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Monthly limit reached');
    expect(JSON.stringify(tree.toJSON())).toContain('Upgrade');

    // Generate custom test -> Start now -> verify camelCase questionEn/questionHi renders while running
    delete overrides['/student/custom-tests'];
    act(() => { getCtx().set({ language: 'en' }); });
    await flush();
    await act(async () => { findPressable(tree.root, 'Generate test').props.onPress(); });
    await flush();
    expect(getCtx().state.testOpen).toBe(true);
    expect(getCtx().state.curTestId).toBe(789);
    await act(async () => { findPressable(tree.root, 'Start now').props.onPress(); });
    await flush();
    expect(getCtx().state.testStage).toBe('running');
    expect(JSON.stringify(tree.toJSON())).toContain('Custom Q1: What is Article 19?');
    expect(JSON.stringify(tree.toJSON())).toContain('Freedom of Speech');
    act(() => { getCtx().set({ tTranslated: true }); });
    expect(JSON.stringify(tree.toJSON())).toContain('कस्टम प्रश्न 1');
    act(() => { getCtx().set({ testOpen: false, tTranslated: false, selfTests: [], testFilter: 'All' }); });

    // Practice Tests -> filter -> Start -> Guide -> Start now -> Translate -> Submit -> Report -> Leaderboard
    act(() => { getCtx().go.tests(); });
    await flush();
    act(() => { findPressable(tree.root, 'Full Length').props.onPress(); });
    expect(JSON.stringify(tree.toJSON())).toContain('Full Length Test 1');
    act(() => { findPressable(tree.root, 'All').props.onPress(); });

    act(() => { findPressable(tree.root, 'Attempt now').props.onPress(); });
    await flush();
    await act(async () => { findPressable(tree.root, 'Start now').props.onPress(); });
    await flush();

    // Toggle Hindi translation in running test
    act(() => { getCtx().set({ tTranslated: true }); });
    expect(JSON.stringify(tree.toJSON())).toContain('हिन्दी प्रश्न 1');

    act(() => { findPressable(tree.root, 'Opt A').props.onPress(); });
    act(() => { findPressable(tree.root, 'Save & finish').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Submit test').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('QUESTION REVIEW');

    act(() => { findPressable(tree.root, 'View leaderboard').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/tests/101/leaderboard')).toBe(true);
    expect(JSON.stringify(tree.toJSON())).toContain('Aarav');
    act(() => { getCtx().set({ testOpen: false }); });
  });

  it('Mains Eval, News/CA, Analytics, Planner, PRO Checkout & Ask AI regression', async () => {
    const { tree, getCtx } = await mountApp();

    // Mains Evaluation OCR -> Edit -> Submit -> Report -> Model Answer + My Evaluations
    act(() => { getCtx().go.mainsEval(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('6 answers checked');
    act(() => { findPressable(tree.root, 'Evaluate answer').props.onPress(); });
    const qInput = findInput(tree.root, 'mains question');
    act(() => { qInput.props.onChangeText('Examine federal features.'); });
    act(() => { findPressable(tree.root, 'Upload your answer').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Choose from gallery').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/ai/answers/extract-text')).toBe(true);
    await act(async () => { findPressable(tree.root, 'Submit for evaluation').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/ai/answers/evaluate')).toBe(true);
    expect(JSON.stringify(tree.toJSON())).toContain('Evaluation report');
    act(() => { findPressable(tree.root, 'Model answer').props.onPress(); });
    expect(JSON.stringify(tree.toJSON())).toContain('Model intro text');
    act(() => { getCtx().set({ mainsOpen: false }); });

    // News -> Bookmark toggle -> Inline More/Less expand -> Today's News MCQs -> Current Affairs PDF
    act(() => { findPressable(tree.root, 'News').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('RBI Monetary Stance');
    expect(JSON.stringify(tree.toJSON())).toContain('Monthly Compendium Oct');
    const saveRbiBtn = tree.root.findAll((el) => el.props?.accessibilityLabel === 'Save RBI Monetary Stance' && el.props?.onPress)[0];
    expect(saveRbiBtn).toBeTruthy();
    await act(async () => { saveRbiBtn.props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/news/301/bookmark')).toBe(true);

    // Expand structured prelims_specific_points / mains_specific_points article inline without crashing
    const dpiBtn = findPressable(tree.root, 'Digital Public Infrastructure Push') || findPressable(tree.root, 'डिजिटल पब्लिक इंफ्रास्ट्रक्चर पहल');
    expect(dpiBtn).toBeTruthy();
    act(() => { dpiBtn.props.onPress(); });
    await flush();
    const readerText = collectText(tree.toJSON());
    expect(readerText).toContain('Less');
    expect(readerText).toContain('Why in News:');
    expect(readerText).toContain('Key Facts:');
    expect(readerText).toContain('Detailed Insights:');
    expect(readerText).toContain('Exam Relevance:');
    expect(readerText).toContain('Concepts:');
    expect(readerText).not.toContain('[object Object]');
    act(() => { findPressable(tree.root, 'Less').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Practice Now').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/ai/questions/generate-from-news')).toBe(true);
    expect(getCtx().state.runnerOpen).toBe(true);
    expect(getCtx().state.runnerMode).toBe('news');
    act(() => { findPressable(tree.root, '6.5%').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('EXPLANATION');
    act(() => { findPressable(tree.root, 'Finish').props.onPress(); });
    expect(getCtx().state.runnerOpen).toBe(false);
    await act(async () => { findPressable(tree.root, 'Monthly Compendium Oct').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/current-affairs/401/read')).toBe(true);

    // Analytics -> Overall -> Range selector -> Subject detail overlay -> PYQs tab
    act(() => { findPressable(tree.root, 'Analytics').props.onPress(); });
    await flush();
    act(() => { findPressable(tree.root, '3 Months').props.onPress(); });
    await act(async () => { findPressable(tree.root, '1 Month').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/analytics/weekly-activity' && c.params.period === '1month')).toBe(true);
    act(() => { findPressable(tree.root, 'Polity').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/analytics/topic-wise')).toBe(true);
    act(() => { getCtx().set({ anSubject: null }); });
    act(() => { findPressable(tree.root, 'PYQs').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('PYQs attempted in UPSC');

    // Study Planner -> Active Schedule (subject object, Day > 14, description) -> Complete item -> Regenerate -> UPSC/REET payloads & course reset
    act(() => { getCtx().go.planner(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Read Laxmikanth Ch 1');
    expect(JSON.stringify(tree.toJSON())).toContain('Topics: Polity: Constitution (3h)');
    expect(JSON.stringify(tree.toJSON())).toContain('General Studies I (GS1)');
    expect(JSON.stringify(tree.toJSON())).not.toContain('[object Object]');
    // Day 20 (> 14 days cutoff) is accessible
    act(() => { findPressable(tree.root, '20').props.onPress(); });
    expect(JSON.stringify(tree.toJSON())).toContain('Day 20: Judiciary');
    act(() => { findPressable(tree.root, '1').props.onPress(); });

    await act(async () => { findPressable(tree.root, 'Read Laxmikanth Ch 1').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/planner/item/1/complete')).toBe(true);

    // Regenerate opens edit form without calling /regenerate with invalid empty body
    act(() => { findPressable(tree.root, 'Regenerate').props.onPress(); });
    expect(calls.some((c) => c.url.includes('/regenerate'))).toBe(false);
    act(() => { findPressable(tree.root, 'Mains').props.onPress(); });
    act(() => { findPressable(tree.root, 'Second').props.onPress(); });
    act(() => { findPressable(tree.root, 'General Studies II (GS2)').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Generate my plan').props.onPress(); });
    await flush();
    const upscPlanCall = calls.filter((c) => c.url === '/student/planner/generate').pop();
    expect(upscPlanCall).toBeTruthy();
    expect(upscPlanCall.body).toMatchObject({
      subject_id: 56,
      aspirant_type: 'full_time',
      attempt_number: 2,
      preparing_for: 'mains',
      mode: 'study',
    });

    // Switch to REET with no active planner -> resets planGenerated & renders multi-select REET subjects
    overrides['/student/planner/active'] = () => ({ status: 200, data: { success: true, data: { hasPlanner: false, planner: null, schedules: [] } } });
    await act(async () => { await getCtx().setCourse({ id: 3, name: 'REET Level 1', slug: 'reet-l-1' }); });
    await flush();
    expect(getCtx().state.planGenerated).toBe(false);
    act(() => { findPressable(tree.root, 'Child Development & Pedagogy').props.onPress(); });
    act(() => { findPressable(tree.root, 'Mathematics').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Generate my plan').props.onPress(); });
    await flush();
    const reetPlanCall = calls.filter((c) => c.url === '/student/planner/generate').pop();
    expect(reetPlanCall.body.subject_id).toEqual(['reet-l1-cdp', 'reet-l1-maths']);
    delete overrides['/student/planner/active'];
    await act(async () => { await getCtx().setCourse({ id: 1, name: 'UPSC', slug: 'upsc' }); });
    await flush();

    // PRO Overlay -> Apply Coupon -> Create Order
    await act(async () => { getCtx().go.openPro(); });
    await flush();
    const couponIn = findInput(tree.root, 'coupon');
    act(() => { couponIn.props.onChangeText('ABHYAS50'); });
    await act(async () => { findPressable(tree.root, 'Apply').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/payments/validate-coupon')).toBe(true);
    await act(async () => { findPressable(tree.root, 'Activate PRO · ₹1,249').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/student/payments/create-order')).toBe(true);
    act(() => { getCtx().set({ proOpen: false }); });

    // Ask AI -> Strategy category suggestion -> structured comparison + follow-ups + MCQ keyword -> interactive MCQ + quota gate
    overrides['/ai/chatbot/ask-stream'] = ({ body }) => {
      if (String(body?.question || '').includes('3 MCQ')) {
        return {
          status: 200,
          data: 'Here is a quick practice set:\n\n[MAIN_RESPONSE:type=mcq:v1]{"topic":"Polity MCQ","questions":[{"id":"q1","question":"Which Article is Money Bill?","options":[{"id":"A","text":"Article 110"},{"id":"B","text":"Article 356"}],"correctOptionId":"A","explanation":"Article 110 covers Money Bills."}]}[/MAIN_RESPONSE]',
        };
      }
      if (String(body?.question || '').includes('Best booklist for Polity?')) {
        return {
          status: 200,
          data: 'Start with **NCERTs** and Laxmikanth.\n\n[MAIN_RESPONSE:type=comparison:v1]{"title":"Lok Sabha vs Rajya Sabha","summary":"Upper and Lower houses","aspects":[{"aspect":"Tenure","entity_1":"5 years","entity_2":"Permanent"}],"keyTakeaway":"Lok Sabha is dissolved every 5 years."}[/MAIN_RESPONSE]\n[FOLLOWUP_QUESTIONS]["Explain Money Bills","Build a study plan for Polity"][/FOLLOWUP_QUESTIONS]\n[MCQ_KEYWORDS]["Money Bill"][/MCQ_KEYWORDS]',
        };
      }
      return { status: 200, data: 'Default AI answer' };
    };
    overrides['/ai/chatbot/image'] = () => ({
      status: 200,
      data: { success: true, images: [{ tag: 'Parliament Diagram', image: 'data:image/png;base64,iVBORw0KGgo=' }] },
    });

    act(() => { getCtx().go.openChat(); });
    await flush();
    act(() => { findPressable(tree.root, 'Strategy & planning').props.onPress(); });
    await act(async () => { findPressable(tree.root, 'Best booklist for Polity?').props.onPress(); });
    await flush();
    expect(calls.some((c) => c.url === '/ai/chat/sessions')).toBe(true);
    expect(calls.some((c) => c.url === '/ai/chatbot/ask-stream')).toBe(true);
    expect(calls.some((c) => c.url === '/ai/chatbot/image')).toBe(true);

    const chatJson = collectText(tree.toJSON());
    expect(chatJson).toContain('NCERTs and Laxmikanth.');
    expect(chatJson).toContain('Lok Sabha vs Rajya Sabha');
    expect(chatJson).toContain('Lok Sabha is dissolved every 5 years.');
    expect(chatJson).toContain('YOU CAN ALSO ASK');
    expect(chatJson).toContain('⚡ PRACTICE MCQS ON');
    expect(chatJson.indexOf('YOU CAN ALSO ASK')).toBeLessThan(chatJson.indexOf('⚡ PRACTICE MCQS ON'));
    expect(chatJson).not.toContain('[MAIN_RESPONSE');
    expect(chatJson).not.toContain('[FOLLOWUP_QUESTIONS');

    // Tap MCQ keyword chip -> renders interactive MCQCard -> select A -> Submit Test -> Score + explanation
    await act(async () => { findPressable(tree.root, 'Money Bill').props.onPress(); });
    await flush();
    expect(collectText(tree.toJSON())).toContain('Which Article is Money Bill?');
    act(() => { findPressable(tree.root, 'Article 110').props.onPress(); });
    act(() => { findPressable(tree.root, 'Submit Test').props.onPress(); });
    expect(collectText(tree.toJSON())).toContain('Score: 2.00 / 2');
    expect(collectText(tree.toJSON())).toContain('Article 110 covers Money Bills.');

    // Tapping a study plan follow-up closes chat and navigates to Planner tab
    act(() => { findPressable(tree.root, 'Build a study plan for Polity').props.onPress(); });
    expect(getCtx().state.chatOpen).toBe(false);
    expect(getCtx().state.tab).toBe('planner');

    // Re-open chat and test 403 Daily Limit -> Upgrade CTA
    act(() => { getCtx().go.openChat(); });
    await flush();
    overrides['/ai/chatbot/ask-stream'] = () => ({ status: 403, data: { message: 'Daily chat limit exceeded', errors: { errorCode: 'DAILY_LIMIT_EXCEEDED' } } });
    const aiInput = findInput(tree.root, 'Ask any doubt');
    act(() => { aiInput.props.onChangeText('What is Basic Structure?'); });
    await act(async () => { aiInput.props.onSubmitEditing(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Daily chat limit exceeded');
    act(() => { findPressable(tree.root, 'Upgrade').props.onPress(); });
    expect(getCtx().state.proOpen).toBe(true);
    act(() => { getCtx().set({ proOpen: false, chatOpen: false }); });
  });
});
