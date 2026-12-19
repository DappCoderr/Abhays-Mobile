import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text } from 'react-native';
import { apiClient, configureClient, resetClientConfig } from '../src/api/client';
import { normalizeSubjectAnalytics, getWeakSubjectRecommendations } from '../src/api/mappers/analytics';
import { AppProvider, useApp } from '../src/context/AppContext';
import AppShell from '../src/navigation/AppShell';

jest.mock('@react-native-async-storage/async-storage', () => {
  const mem = {};
  return {
    __mem: mem,
    setItem: async (k, v) => { mem[k] = v; },
    getItem: async (k) => (k in mem ? mem[k] : null),
    removeItem: async (k) => { delete mem[k]; },
  };
});

jest.mock('../src/context/AuthContext', () => ({
  AUTH_STEP: { PHONE: 'phone', OTP: 'otp', REGISTER: 'register', DONE: 'done' },
  AuthProvider: ({ children }) => children,
  useAuth: () => ({
    booting: false,
    student: { id: 42, name: 'Test Aspirant', course_id: 1, exam: 'UPSC', medium: 'en' },
    token: 'jwt-test',
    isAuthenticated: true,
    step: 'done',
  }),
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const flush = async (ticks = 6) => {
  for (let i = 0; i < ticks; i += 1) {
    await act(async () => { await Promise.resolve(); });
  }
};

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  return (node.children || []).map(collectText).join(' ').replace(/\s+/g, ' ');
}

function findPressableContaining(root, snippet) {
  const matches = root.findAll((node) => {
    if (typeof node.props?.onPress !== 'function') return false;
    const txt = node
      .findAllByType(Text)
      .map((t) => (Array.isArray(t.props.children) ? t.props.children.join('') : String(t.props.children ?? '')))
      .join(' ');
    return txt.includes(snippet);
  });
  return matches[matches.length - 1];
}

function findPressableExact(root, label) {
  return root.findAll((node) => {
    if (typeof node.props?.onPress !== 'function') return false;
    return node.findAllByType(Text).some((t) => {
      const val = Array.isArray(t.props.children) ? t.props.children.join('') : t.props.children;
      return String(val) === String(label);
    });
  })[0];
}

describe('Weak Subject Recommendation (Analytics -> Home -> Create Test)', () => {
  let calls = [];
  let mounted = [];
  const track = (t) => { mounted.push(t); return t; };

  beforeEach(() => {
    jest.useFakeTimers();
    const { __mem } = require('@react-native-async-storage/async-storage');
    Object.keys(__mem).forEach((k) => delete __mem[k]);
    resetClientConfig();
    calls = [];
    configureClient({ getToken: async () => 'jwt-test' });
  });

  afterEach(async () => {
    for (const t of mounted) {
      await act(async () => { t.unmount(); });
    }
    mounted = [];
    jest.useRealTimers();
  });

  const setupAdapter = (subjectWiseSubjects, newSubjects = []) => {
    apiClient.defaults.adapter = async (config) => {
      const url = String(config.url || '');
      const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data || null;
      calls.push({ url, method: String(config.method || 'get').toUpperCase(), body, params: config.params || {} });

      const map = {
        '/courses': { data: [{ id: 1, name_en: 'UPSC', slug: 'upsc' }] },
        '/student/courses': { data: [{ id: 1, name_en: 'UPSC', slug: 'upsc' }] },
        '/student/dashboard/init': { data: { stats: { totalTests: 2, averageScore: 78, totalAvailable: 10, pyqAttempts: 30 }, studyMaterialSubjects: [] } },
        '/student/goals/daily': { data: [] },
        '/student/announcements': { data: { rows: [] } },
        '/student/news': { data: [] },
        '/student/analytics/subject-wise': { data: { subjects: subjectWiseSubjects } },
        '/student/new/subjects': { data: newSubjects },
        '/student/pyq/unified/topics': { data: [{ id: 101, name_en: 'Constitutional Framework', subject_id: 14 }] },
        '/student/custom-tests': { data: { test: { id: 901, test_name: body?.testName, total_questions: body?.numberOfQuestions || 3 } } },
        '/student/subscription/status': { data: { plan: { name: 'Free' }, usage: { create_test: { used: 0, limit: 3, is_allowed: true } } } },
        '/student/tests/stats': { data: { completedTests: 1, totalAvailableTests: 5 } },
        '/student/new/available-tests': { data: { rows: [] } },
        '/student/tests/ongoing': { data: null },
      };

      const matched = map[url] || { data: {} };
      return { status: 200, headers: {}, config, data: { success: true, ...matched } };
    };
  };

  const mountHome = async () => {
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

  it('unit: Case A selects all unique subjects < 40% sorted weakest first and handles missing data', () => {
    const normalized = normalizeSubjectAnalytics([
      { id: 1, name: 'Polity', averagePercentage: 72, totalAttempts: 25 },
      { id: 2, name: 'Economy', averagePercentage: 28, totalAttempts: 20 },
      { id: 3, name: 'Environment', averagePercentage: 39, totalAttempts: 10 },
      { id: 2, name: 'Economy', averagePercentage: 28, totalAttempts: 20 }, // duplicate ID skipped
      { id: 4, name: 'CSAT', averagePercentage: 40, totalAttempts: 10 }, // boundary 40 is NOT < 40
      { id: 5, name: 'NoProgress', averagePercentage: null, totalAttempts: 0 }, // missing progress skipped
    ], 'en');

    expect(normalized.map((s) => s.name)).toEqual(['Polity', 'Economy', 'Environment', 'CSAT']);
    const rec = getWeakSubjectRecommendations(normalized, 40);
    expect(rec.mode).toBe('below_threshold');
    expect(rec.subjects.map((s) => [s.name, s.pct])).toEqual([
      ['Economy', 28],
      ['Environment', 39],
    ]);
  });

  it('unit: Case B selects single lowest subject when all subjects are >= 40%', () => {
    const normalized = normalizeSubjectAnalytics([
      { id: 11, name: 'Science', averagePercentage: 80, totalAttempts: 20 },
      { id: 12, name: 'Maths', averagePercentage: 78, totalAttempts: 20 },
      { id: 13, name: 'Social', averagePercentage: 77, totalAttempts: 20 },
    ], 'en');

    const rec = getWeakSubjectRecommendations(normalized, 40);
    expect(rec.mode).toBe('lowest');
    expect(rec.subjects).toHaveLength(1);
    expect(rec.subjects[0].name).toBe('Social');
    expect(rec.subjects[0].pct).toBe(77);
  });

  it('Case A E2E: displays all < 40% subjects on Home and clicking one preselects it in Create Test & payload', async () => {
    setupAdapter(
      [
        { id: 14, name: 'Economy', averagePercentage: 25, totalAttempts: 12 },
        { id: 15, name: 'Environment', averagePercentage: 36, totalAttempts: 14 },
        { id: 16, name: 'Polity', averagePercentage: 82, totalAttempts: 30 },
      ],
      [
        { id: 14, name_en: 'Economy', course_id: 1 },
        { id: 15, name_en: 'Environment', course_id: 1 },
        { id: 16, name_en: 'Polity', course_id: 1 },
      ]
    );

    const { tree, getCtx } = await mountHome();
    const homeText = collectText(tree.toJSON());

    expect(homeText).toContain('NEEDS WORK');
    expect(homeText).toContain('2 subjects below 40%');
    expect(homeText).toContain('Economy');
    expect(homeText).toContain('25%');
    expect(homeText).toContain('Environment');
    expect(homeText).toContain('36%');
    expect(homeText).not.toContain('82%');

    // Click Environment (<40%) recommendation row
    const envRow = findPressableContaining(tree.root, 'Environment');
    expect(envRow).toBeDefined();
    await act(async () => { envRow.props.onPress(); });
    await flush();

    // Redirected to Create Your Own Test with Environment preselected
    expect(getCtx().state.screen).toBe('createtest');
    expect(getCtx().state.ctSubjectId).toBe(15);
    expect(getCtx().state.ctSubjects).toEqual(['Environment']);
    expect(collectText(tree.toJSON())).toContain('Environment');

    // Pick difficulty & submit custom test
    act(() => { findPressableExact(tree.root, 'Medium').props.onPress(); });
    await act(async () => { findPressableExact(tree.root, 'Generate test').props.onPress(); });
    await flush();

    const submitCall = calls.find((c) => c.url === '/student/custom-tests' && c.method === 'POST');
    expect(submitCall).toBeDefined();
    expect(submitCall.body.subjectId).toBe(15);
    expect(submitCall.body.testName).toContain('Environment');
  });

  it('Case B E2E: displays lowest subject (Social 77%) when all >= 40% and preselects Social in Create Test', async () => {
    setupAdapter(
      [
        { id: 21, name: 'Science', averagePercentage: 80, totalAttempts: 10 },
        { id: 22, name: 'Maths', averagePercentage: 78, totalAttempts: 10 },
        { id: 23, name: 'Social', averagePercentage: 77, totalAttempts: 10 },
      ],
      [
        { id: 21, name_en: 'Science', course_id: 1 },
        { id: 22, name_en: 'Maths', course_id: 1 },
        { id: 23, name_en: 'Social', course_id: 1 },
      ]
    );

    const { tree, getCtx } = await mountHome();
    const homeText = collectText(tree.toJSON());

    expect(homeText).toContain('NEEDS WORK');
    expect(homeText).toContain('Social — 77% accuracy');
    expect(homeText).not.toContain('Science — 80%');
    expect(homeText).not.toContain('Maths — 78%');

    const cardBtn = findPressableContaining(tree.root, 'Social — 77% accuracy');
    await act(async () => { cardBtn.props.onPress(); });
    await flush();

    expect(getCtx().state.screen).toBe('createtest');
    expect(getCtx().state.ctSubjectId).toBe(23);
    expect(getCtx().state.ctSubjects).toEqual(['Social']);

    act(() => { findPressableExact(tree.root, 'Easy').props.onPress(); });
    await act(async () => { findPressableExact(tree.root, 'Generate test').props.onPress(); });
    await flush();

    const submitCall = calls.find((c) => c.url === '/student/custom-tests' && c.method === 'POST');
    expect(submitCall).toBeDefined();
    expect(submitCall.body.subjectId).toBe(23);
    expect(submitCall.body.keyword).toBe('Social');
  });

  it('gracefully falls back when Analytics subject progress is unavailable or empty', async () => {
    setupAdapter([]);
    const { tree } = await mountHome();
    const homeText = collectText(tree.toJSON());
    expect(homeText).toContain('PYQ PRACTICE');
    expect(homeText).toContain('UPSC question bank');
  });
});
