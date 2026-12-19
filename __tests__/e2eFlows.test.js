import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AxiosError } from 'axios';
import { apiClient, configureClient, resetClientConfig } from '../src/api/client';
import { AppProvider, useApp } from '../src/context/AppContext';
import AppShell from '../src/navigation/AppShell';
import { Text, TextInput } from 'react-native';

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
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
}));

const mockSignOut = jest.fn(async () => {});
const mockRefreshProfile = jest.fn(async () => ({ id: 42, name: 'Test Aspirant', course_id: 1, medium: 'en' }));

jest.mock('../src/context/AuthContext', () => ({
  AUTH_STEP: { PHONE: 'phone', OTP: 'otp', REGISTER: 'register', DONE: 'done' },
  AuthProvider: ({ children }) => children,
  useAuth: () => ({
    booting: false,
    student: { id: 42, name: 'Test Aspirant', phone: '+919876543210', course_id: 1, exam: 'RAS', medium: 'en', plan: 'Free' },
    token: 'jwt-test',
    isAuthenticated: true,
    step: 'done',
    phone: '+919876543210',
    isExistingUser: true,
    busy: false,
    error: null,
    setPhone: () => {},
    setError: () => {},
    requestOtp: async () => ({ ok: true }),
    resendOtp: async () => ({ ok: true }),
    verifyOtp: async () => ({ ok: true }),
    completeRegistration: async () => ({ ok: true }),
    refreshProfile: mockRefreshProfile,
    signOut: mockSignOut,
    resetFlow: () => {},
  }),
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

let apiCalls = [];
let pyqQuotaExceeded = false;
let chatQuotaExceeded = false;
let plannerActive = false;

beforeEach(() => {
  jest.useFakeTimers();
  resetClientConfig();
  apiCalls = [];
  pyqQuotaExceeded = false;
  chatQuotaExceeded = false;
  plannerActive = false;
  configureClient({ getToken: async () => 'jwt-test' });

  apiClient.defaults.adapter = async (config) => {
    const url = String(config.url || '');
    const headers = config.headers?.toJSON ? config.headers.toJSON() : { ...(config.headers || {}) };
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data || null;
    apiCalls.push({ url, method: config.method, headers, params: config.params || {}, body });

    if (url === '/student/courses') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 1, name_en: 'RAS' }, { id: 2, name_en: 'UPSC' }] } };
    }
    if (url === '/student/courses/select') {
      return { status: 200, headers: {}, config, data: { success: true, data: { course_id: body.course_id } } };
    }
    if (url === '/student/dashboard/init') {
      return { status: 200, headers: {}, config, data: { success: true, data: { stats: { totalTests: 2, averageScore: 70, totalAvailable: 12, pyqAttempts: 40 }, studyMaterialSubjects: [{ id: 10, name_en: 'Polity' }] } } };
    }
    if (url === '/student/goals/daily') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 'pyq', goal_name: 'PYQ Practice', target: 10, completed: 4, progress_percentage: 40, is_completed: false, streak: 3 }] } };
    }
    if (url === '/student/announcements') {
      return { status: 200, headers: {}, config, data: { success: true, data: { rows: [{ id: 1, title: 'Exam Update', content: 'Prelims schedule out.' }] } } };
    }
    if (url === '/student/subscription/plans') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 11, name: 'Yearly PRO', price: 2499, duration_days: 365 }, { id: 12, name: 'Monthly PRO', price: 599, duration_days: 30 }] } };
    }
    if (url === '/student/subscription/status') {
      return {
        status: 200,
        headers: {},
        config,
        data: {
          success: true,
          data: {
            hasActiveSubscription: false,
            plan: { name: 'Free' },
            usage: {
              pyq: { used: 2, limit: 15, period: 'daily' },
              chat: { used: chatQuotaExceeded ? 10 : 1, limit: 10, period: 'daily', is_allowed: !chatQuotaExceeded },
            },
          },
        },
      };
    }
    if (url === '/student/pyq/unified/filters') {
      return { status: 200, headers: {}, config, data: { success: true, data: { years: [2024, 2023], categories: ['GS1', 'GS2'] } } };
    }
    if (url === '/student/pyq/unified/subjects') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 10, name_en: 'Polity', question_count: '15' }] } };
    }
    if (url === '/student/pyq/unified/topics') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 100, name_en: 'Fundamental Rights', subject_id: 10, mergedIds: [100] }] } };
    }
    if (url === '/student/pyq/unified/suggestions') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 100, name_en: 'Fundamental Rights', question_count: 15, subjectId: 10, subjectName: 'Polity' }] } };
    }
    if (url === '/student/pyq/unified/questions') {
      if (pyqQuotaExceeded) {
        throw new AxiosError('Daily PYQ limit reached', 'ERR_BAD_REQUEST', config, null, {
          status: 403, headers: {}, config,
          data: { success: false, message: 'Daily free PYQ limit reached', errors: { errorCode: 'QUOTA_EXCEEDED' } },
        });
      }
      return {
        status: 200, headers: {}, config,
        data: {
          success: true,
          data: [{
            id: 501, pyq_year: 2024, difficulty: 'medium', category: 'GS2',
            question_en: 'Which Article covers Right to Equality?',
            question_detail_solution: 'Articles 14-18 cover Right to Equality.',
            subject: { id: 10, name_en: 'Polity' },
            answers: [
              { id: 5001, answer_en: 'Article 14', is_correct: 1 },
              { id: 5002, answer_en: 'Article 32', is_correct: 0 },
            ],
          }],
          pagination: { total: 1, page: 1, pages: 1 },
        },
      };
    }
    if (url === '/student/pyq/submit') {
      return { status: 200, headers: {}, config, data: { success: true, data: { is_correct: true } } };
    }
    if (url === '/student/tests/stats') {
      return { status: 200, headers: {}, config, data: { success: true, data: { totalUniqueTestsAttempted: 2, averageBestScorePercentage: 75, totalAvailableTests: 10, totalAttempts: 5 } } };
    }
    if (url === '/student/new/available-tests') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 101, test_name: 'Polity Mock 1', total_questions: 5, duration: 10 }] } };
    }
    if (url === '/student/custom-tests') {
      if (config.method === 'post') {
        return { status: 201, headers: {}, config, data: { success: true, data: { test: { id: 789, test_name: body.testName, total_questions: body.numberOfQuestions } } } };
      }
      return { status: 200, headers: {}, config, data: { success: true, data: [] } };
    }
    if (url === '/student/subjects') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 10, name_en: 'Polity', course_id: 1 }] } };
    }
    if (url === '/student/tests/101/instructions') {
      return { status: 200, headers: {}, config, data: { success: true, data: { title: 'Polity Mock 1', totalQuestions: 1, duration: 10, correctMarks: 2, negativeMarks: 0.66 } } };
    }
    if (url === '/student/tests/101/start') {
      return { status: 201, headers: {}, config, data: { success: true, data: { testLogId: 88, testDetails: { id: 101, duration: 10 } } } };
    }
    if (url === '/student/tests/101/questions') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 1, question_en: 'Mock Test Q1', answers: [{ id: 11, answer_en: 'Ans A', is_correct: 1 }, { id: 12, answer_en: 'Ans B', is_correct: 0 }] }] } };
    }
    if (url === '/student/tests/101/submit') {
      return { status: 200, headers: {}, config, data: { success: true, data: { testLogId: 88, results: { percentage: 100, correctQuestions: 1, wrongQuestions: 0, unanswered: 0, finalScore: 2, totalMarks: 2 } } } };
    }
    if (url === '/student/tests/101/answers/88') {
      return { status: 200, headers: {}, config, data: { success: true, data: [] } };
    }
    if (url === '/student/tests/101/leaderboard') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ rank: 1, name: 'Topper', score: 100 }] } };
    }
    if (url === '/student/tests/789/instructions') {
      return { status: 200, headers: {}, config, data: { success: true, data: { title: 'Custom Polity 5Q', totalQuestions: 1, duration: 10, correctMarks: 2, negativeMarks: 0 } } };
    }
    if (url === '/student/tests/789/start') {
      return { status: 201, headers: {}, config, data: { success: true, data: { testLogId: 790, testDetails: { id: 789, duration: 10 } } } };
    }
    if (url === '/student/tests/789/questions') {
      return {
        status: 200,
        headers: {},
        config,
        data: {
          success: true,
          data: [{
            id: 901,
            questionEn: 'Which writ protects personal liberty?',
            questionHi: 'व्यक्तिगत स्वतंत्रता की रक्षा कौन सी रिट करती है?',
            subject: null,
            answers: [
              { id: 1, answer_en: 'Habeas Corpus', answer_hi: 'Habeas Corpus' },
              { id: 2, answer_en: 'Mandamus', answer_hi: 'Mandamus' },
            ],
          }],
        },
      };
    }
    if (url === '/student/tests/789/submit') {
      return { status: 200, headers: {}, config, data: { success: true, data: { testLogId: 790, results: { percentage: 100, correctQuestions: 1, wrongQuestions: 0, unanswered: 0, finalScore: 2, totalMarks: 2 } } } };
    }
    if (url === '/student/tests/789/results/790') {
      return { status: 200, headers: {}, config, data: { success: true, data: { percentage: 100, correctQuestions: 1, wrongQuestions: 0, unanswered: 0, finalScore: 2, totalMarks: 2 } } };
    }
    if (url === '/student/tests/789/answers/790') {
      return {
        status: 200,
        headers: {},
        config,
        data: {
          success: true,
          data: [{
            question_en: 'Which writ protects personal liberty?',
            is_correct: true,
            selected_answer_id: 1,
            explanation: 'Article 32 / 226 Habeas Corpus.',
            answers: [{ id: 1, answer_en: 'Habeas Corpus', is_correct: 1 }, { id: 2, answer_en: 'Mandamus', is_correct: 0 }],
          }],
        },
      };
    }
    if (url === '/student/news') {
      return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 301, title: 'Solar Milestone in Rajasthan', source: 'The Hindu', gs_paper: 'GS3', ai_notes: { why_in_news: 'Solar capacity crossed 20 GW.', key_facts: ['20 GW reached'] } }] } };
    }
    if (url === '/student/news/bookmarks' || url === '/student/current-affairs') {
      return { status: 200, headers: {}, config, data: { success: true, data: [] } };
    }
    if (url === '/student/analytics/progress') {
      return { status: 200, headers: {}, config, data: { success: true, data: { overallStats: { totalAttempts: 50, totalCorrect: 35, totalIncorrect: 15 }, performance: { averagePercentage: 70, totalQuestions: 200 }, currentStreak: 3 } } };
    }
    if (url === '/student/analytics/subject-wise') {
      return { status: 200, headers: {}, config, data: { success: true, data: { subjects: [{ id: 10, name: 'Polity', totalAttempts: 20, correctAnswers: 16, incorrectAnswers: 4, averagePercentage: 80 }] } } };
    }
    if (url === '/student/analytics/past-trends') {
      return { status: 200, headers: {}, config, data: { success: true, data: { kpi: { totalQuestions: 100 }, charts: { subjectDistribution: [], difficultyDistribution: { easy: 30, medium: 50, hard: 20 } }, detailedAnalysis: [], highFrequencyTopics: [], aiInsights: [] } } };
    }
    if (url === '/student/planner/active') {
      if (!plannerActive) {
        return { status: 200, headers: {}, config, data: { success: true, data: { hasPlanner: false, planner: null, schedules: [] } } };
      }
      return {
        status: 200,
        headers: {},
        config,
        data: {
          success: true,
          data: {
            hasPlanner: true,
            planner: { id: 9, subject: { id: 'ras-gs2', name: 'General Studies II (GS2)' }, hoursPerDay: 6, daysAllocated: 30 },
            schedules: [
              { id: 1, day_number: 1, title: 'Day 1: Ethics Foundations', activity_type: 'study', duration_hours: 6, description: 'Topics: Ethics & Integrity (3h)', is_completed: false },
              { id: 17, day_number: 18, title: 'Day 18: Governance Revision', activity_type: 'revision', duration_hours: 6, description: 'Revision Slot (2h) | Case Studies', is_completed: false },
            ],
          },
        },
      };
    }
    if (url === '/student/planner/generate') {
      plannerActive = true;
      return { status: 200, headers: {}, config, data: { success: true, data: { planner: { id: 9, title: 'RAS GS2 Plan' } } } };
    }
    if (url === '/student/planner/item/1/complete') {
      return { status: 200, headers: {}, config, data: { success: true, data: { id: 1, is_completed: true } } };
    }
    if (url === '/student/ai-chat/suggestions') {
      return { status: 200, headers: {}, config, data: { success: true, data: { suggestions: [{ id: 1, question_en: 'How to prepare Polity?', category: 'strategy' }] } } };
    }
    if (url === '/ai/chat/sessions') {
      return { status: 200, headers: {}, config, data: { success: true, data: { session_id: 'sess_1' } } };
    }
    if (url === '/ai/chatbot/ask-stream') {
      const qText = String(body?.question || '');
      if (qText.includes('3 MCQ')) {
        return {
          status: 200,
          headers: {},
          config,
          data: 'Practice:\n[MAIN_RESPONSE:type=mcq:v1]{"topic":"Polity Drill","questions":[{"id":"q1","question":"Which writ commands public duty?","options":[{"id":"A","text":"Mandamus"},{"id":"B","text":"Quo Warranto"}],"correctOptionId":"A","explanation":"Mandamus directs public officials."}]}[/MAIN_RESPONSE]',
        };
      }
      if (qText.includes('How to prepare Polity?')) {
        return {
          status: 200,
          headers: {},
          config,
          data: 'ignore[CLEAR_STREAM]Focus on Fundamental Rights.\n[MAIN_RESPONSE:type=comparison:v1]{"title":"Writ Jurisdiction: Art 32 vs Art 226","aspects":[{"aspect":"Scope","entity_1":"Fundamental Rights","entity_2":"FR + Legal Rights"}],"keyTakeaway":"High Courts have wider writ jurisdiction."}[/MAIN_RESPONSE]\n[FOLLOWUP_QUESTIONS]["Compare Ordinance Powers"][/FOLLOWUP_QUESTIONS]\n[MCQ_KEYWORDS]["Writs"][/MCQ_KEYWORDS]',
        };
      }
      return { status: 200, headers: {}, config, data: 'Focus on Fundamental Rights and Parliament first.' };
    }
    if (url === '/ai/chatbot/image') {
      return { status: 200, headers: {}, config, data: { success: true, images: [{ tag: 'Writ Chart', image: 'data:image/png;base64,AAAA' }] } };
    }
    if (url === '/ai/answers/stats') {
      return { status: 200, headers: {}, config, data: { success: true, data: { total_evaluations: 4 } } };
    }
    return { status: 200, headers: {}, config, data: { success: true, data: {} } };
  };
});

afterEach(() => {
  jest.useRealTimers();
});

const flush = async () => {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => { await Promise.resolve(); });
  }
};

function findPressableWithText(root, text) {
  const pressables = root.findAll((node) => typeof node.props?.onPress === 'function');
  return pressables.find((p) => {
    const texts = p.findAllByType(Text);
    return texts.some((t) => {
      const val = Array.isArray(t.props.children) ? t.props.children.join('') : t.props.children;
      return String(val) === String(text);
    });
  });
}

describe('E2E app navigation, pages, buttons, and overlays', () => {
  it('walks through all 9 wired modules and verifies buttons, API calls, and UI updates', async () => {
    let appCtx;
    function AppBridge() {
      appCtx = useApp();
      return null;
    }

    let tree;
    act(() => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={metrics}>
          <AppProvider>
            <AppBridge />
            <AppShell />
          </AppProvider>
        </SafeAreaProvider>
      );
    });

    // 1. Splash -> Home
    expect(JSON.stringify(tree.toJSON())).toContain('Tap anywhere to continue');
    act(() => { jest.advanceTimersByTime(3000); });
    await flush();

    // 2. Home: dashboard stats, daily goals, language toggle, PRO overlay
    expect(JSON.stringify(tree.toJSON())).toContain('PRACTICE OVERVIEW');
    expect(JSON.stringify(tree.toJSON())).toContain('PYQ Practice');

    const langBtn = findPressableWithText(tree.root, 'EN');
    expect(langBtn).toBeDefined();
    await act(async () => { langBtn.props.onPress(); });
    expect(appCtx.language).toBe('hi');
    const langBtnHi = findPressableWithText(tree.root, 'HI');
    await act(async () => { langBtnHi.props.onPress(); });
    expect(appCtx.language).toBe('en');

    const proBtn = findPressableWithText(tree.root, 'PRO');
    act(() => { proBtn.props.onPress(); });
    await flush();
    expect(appCtx.state.proOpen).toBe(true);
    expect(JSON.stringify(tree.toJSON())).toContain('Yearly PRO');
    act(() => { appCtx.set({ proOpen: false }); });

    // 3. Prelims -> PYQs -> Filters -> Show PYQs -> Submit -> 403 Daily Limit
    act(() => { findPressableWithText(tree.root, 'Prelims').props.onPress(); });
    act(() => { findPressableWithText(tree.root, 'PYQs').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Fundamental Rights');

    act(() => { findPressableWithText(tree.root, 'Show PYQs').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Which Article covers Right to Equality?');

    await act(async () => { findPressableWithText(tree.root, 'Article 14').props.onPress(); });
    await flush();
    expect(apiCalls.some((c) => c.url === '/student/pyq/submit')).toBe(true);

    pyqQuotaExceeded = true;
    act(() => { appCtx.set({ pStep: 'cat' }); });
    act(() => { appCtx.set({ pStep: 'list' }); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Daily free PYQ limit reached');
    act(() => { findPressableWithText(tree.root, 'Upgrade').props.onPress(); });
    expect(appCtx.state.proOpen).toBe(true);
    act(() => { appCtx.set({ proOpen: false }); });
    pyqQuotaExceeded = false;

    // 4. Daily Practice Test -> Start -> Running -> Summary -> Submit -> Report
    act(() => { appCtx.go.prelims(); });
    act(() => { findPressableWithText(tree.root, 'Daily Practice Test').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Polity Mock 1');
    act(() => { findPressableWithText(tree.root, 'Attempt now').props.onPress(); });
    await flush();
    await act(async () => { findPressableWithText(tree.root, 'Start now').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Mock Test Q1');
    act(() => { findPressableWithText(tree.root, 'Ans A').props.onPress(); });
    act(() => { findPressableWithText(tree.root, 'Save & finish').props.onPress(); });
    await act(async () => { findPressableWithText(tree.root, 'Submit test').props.onPress(); });
    await flush();
    expect(apiCalls.some((c) => c.url === '/student/tests/101/submit')).toBe(true);
    expect(appCtx.state.testStage).toBe('report');
    act(() => { appCtx.set({ testOpen: false }); });

    // 5. Create Your Own Test -> Start custom test -> verify questionEn renders while running -> Submit -> Report
    act(() => { appCtx.go.createTest(); });
    await flush();
    act(() => { appCtx.set({ ctSubjectId: 10, ctSubjects: ['Polity'], ctKeyword: 'Rights', ctDiff: ['Medium'] }); });
    await act(async () => { findPressableWithText(tree.root, 'Generate test').props.onPress(); });
    await flush();
    expect(apiCalls.some((c) => c.url === '/student/custom-tests' && c.method === 'post')).toBe(true);
    expect(appCtx.state.testOpen).toBe(true);
    expect(appCtx.state.curTestId).toBe(789);
    await act(async () => { findPressableWithText(tree.root, 'Start now').props.onPress(); });
    await flush();
    expect(appCtx.state.testStage).toBe('running');
    expect(JSON.stringify(tree.toJSON())).toContain('Which writ protects personal liberty?');
    expect(JSON.stringify(tree.toJSON())).toContain('Habeas Corpus');
    act(() => { findPressableWithText(tree.root, 'Habeas Corpus').props.onPress(); });
    act(() => { findPressableWithText(tree.root, 'Save & finish').props.onPress(); });
    await act(async () => { findPressableWithText(tree.root, 'Submit test').props.onPress(); });
    await flush();
    expect(apiCalls.some((c) => c.url === '/student/tests/789/submit')).toBe(true);
    expect(appCtx.state.testStage).toBe('report');
    expect(JSON.stringify(tree.toJSON())).toContain('Article 32 / 226 Habeas Corpus.');
    act(() => { appCtx.set({ testOpen: false }); });

    // 6. Mains -> Answer Evaluation -> 4 answers checked
    act(() => { findPressableWithText(tree.root, 'Mains').props.onPress(); });
    act(() => { findPressableWithText(tree.root, 'Answer Evaluation').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('4 answers checked');

    // 7. News -> Inline More expand -> Ask AI custom prompt
    act(() => { findPressableWithText(tree.root, 'News').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Solar Milestone in Rajasthan');
    act(() => { findPressableWithText(tree.root, 'More').props.onPress(); });
    await flush();
    await act(async () => { findPressableWithText(tree.root, 'Ask AI about this story').props.onPress(); });
    await flush();
    expect(apiCalls.some((c) => c.url === '/ai/chat/sessions')).toBe(true);
    expect(apiCalls.some((c) => c.url === '/ai/chatbot/ask-stream')).toBe(true);
    expect(JSON.stringify(tree.toJSON())).toContain('Focus on Fundamental Rights');

    // Send a custom typed question in Ask AI composer
    const aiInput = tree.root.findAllByType(TextInput).find((el) => el.props.placeholder === 'Ask any doubt…');
    expect(aiInput).toBeDefined();
    act(() => { aiInput.props.onChangeText('Explain Article 21'); });
    await act(async () => { aiInput.props.onSubmitEditing(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Explain Article 21');
    act(() => { appCtx.set({ chatOpen: false }); });

    // 8. Analytics -> live progress & subject-wise
    act(() => { findPressableWithText(tree.root, 'Analytics').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('70%');
    expect(JSON.stringify(tree.toJSON())).toContain('Polity');

    // 9. Planner -> Schema-valid RAS Generate -> Active Schedule (>14 days, no [object Object]) -> Complete -> Switch course resets state
    act(() => { appCtx.go.planner(); });
    await flush();
    act(() => { findPressableWithText(tree.root, 'Working professional').props.onPress(); });
    act(() => { findPressableWithText(tree.root, 'Second').props.onPress(); });
    act(() => { findPressableWithText(tree.root, 'Mains').props.onPress(); });
    act(() => { findPressableWithText(tree.root, 'Revision').props.onPress(); });
    act(() => { findPressableWithText(tree.root, 'General Studies II (GS2)').props.onPress(); });
    await act(async () => { findPressableWithText(tree.root, 'Generate my plan').props.onPress(); });
    await flush();

    const genCall = apiCalls.find((c) => c.url === '/student/planner/generate');
    expect(genCall).toBeTruthy();
    expect(genCall.body).toMatchObject({
      subject_id: 'ras-gs2',
      aspirant_type: 'working_professional',
      attempt_number: 2,
      preparing_for: 'mains',
      mode: 'revision',
    });
    expect(JSON.stringify(tree.toJSON())).toContain('General Studies II (GS2)');
    expect(JSON.stringify(tree.toJSON())).not.toContain('[object Object]');
    expect(JSON.stringify(tree.toJSON())).toContain('Topics: Ethics & Integrity (3h)');
    act(() => { findPressableWithText(tree.root, '18').props.onPress(); });
    expect(JSON.stringify(tree.toJSON())).toContain('Day 18: Governance Revision');
    act(() => { findPressableWithText(tree.root, '1').props.onPress(); });
    await act(async () => { findPressableWithText(tree.root, 'Day 1: Ethics Foundations').props.onPress(); });
    await flush();
    expect(apiCalls.some((c) => c.url === '/student/planner/item/1/complete')).toBe(true);

    // Regenerate opens inputs form cleanly without firing empty {} POST
    act(() => { findPressableWithText(tree.root, 'Regenerate').props.onPress(); });
    expect(apiCalls.some((c) => c.url.includes('/regenerate'))).toBe(false);

    // Switching course resets planGenerated when new course has no planner
    plannerActive = false;
    await act(async () => { await appCtx.setCourse({ id: 2, name_en: 'UPSC', slug: 'upsc' }); });
    await flush();
    expect(appCtx.state.planGenerated).toBe(false);

    // 10. Ask AI Structured Stream E2E (Quota gate -> UPSC Home quick chip -> [CLEAR_STREAM] + Comparison + MCQ chip + Image)
    chatQuotaExceeded = true;
    act(() => { appCtx.go.openChat(); });
    await flush();
    await act(async () => { findPressableWithText(tree.root, 'How to prepare Polity?').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Daily AI chat limit reached');

    chatQuotaExceeded = false;
    await act(async () => { findPressableWithText(tree.root, 'How to prepare Polity?').props.onPress(); });
    await flush();
    const askJson = JSON.stringify(tree.toJSON());
    expect(askJson).toContain('Focus on Fundamental Rights.');
    expect(askJson).not.toContain('ignore');
    expect(askJson).toContain('Writ Jurisdiction: Art 32 vs Art 226');
    expect(askJson).toContain('High Courts have wider writ jurisdiction.');
    expect(askJson).toContain('Compare Ordinance Powers');
    expect(askJson).not.toContain('[MAIN_RESPONSE');
    expect(apiCalls.some((c) => c.url === '/ai/chatbot/image')).toBe(true);

    await act(async () => { findPressableWithText(tree.root, 'Writs').props.onPress(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('Which writ commands public duty?');
    act(() => { findPressableWithText(tree.root, 'Mandamus').props.onPress(); });
    act(() => { findPressableWithText(tree.root, 'Submit Test').props.onPress(); });
    expect(JSON.stringify(tree.toJSON())).toContain('Score: 2.00 / 2');
    expect(JSON.stringify(tree.toJSON())).toContain('Mandamus directs public officials.');
    act(() => { appCtx.set({ chatOpen: false }); });

    // 11. Profile -> Daily & Plan Limits
    act(() => { appCtx.go.profile(); });
    await flush();
    expect(JSON.stringify(tree.toJSON())).toContain('2/15 (daily)');

    act(() => { tree.unmount(); });
  });
});
