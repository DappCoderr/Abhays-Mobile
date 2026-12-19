import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AxiosError } from 'axios';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { api, apiClient, resetClientConfig } from '../src/api/client';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { AppProvider, useApp } from '../src/context/AppContext';
import { useScopedQuery } from '../src/hooks/useApi';
import { useCourses } from '../src/hooks/useDashboard';
import HomeScreen from '../src/screens/HomeScreen';

jest.mock('expo-secure-store', () => {
  const mem = {};
  return {
    __mem: mem,
    setItemAsync: async (k, v) => { mem[k] = v; },
    getItemAsync: async (k) => (k in mem ? mem[k] : null),
    deleteItemAsync: async (k) => { delete mem[k]; },
  };
});

jest.mock('@react-native-async-storage/async-storage', () => {
  const mem = {};
  return {
    __mem: mem,
    setItem: async (k, v) => { mem[k] = v; },
    getItem: async (k) => (k in mem ? mem[k] : null),
    removeItem: async (k) => { delete mem[k]; },
  };
});

const SecureStore = require('expo-secure-store');
const AsyncStorage = require('@react-native-async-storage/async-storage');

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const flush = async (ticks = 4) => {
  for (let i = 0; i < ticks; i += 1) {
    await act(async () => { await Promise.resolve(); });
  }
};

function wipeStorage() {
  for (const store of [SecureStore.__mem, AsyncStorage.__mem]) {
    Object.keys(store).forEach((k) => delete store[k]);
  }
}

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return (node.children || []).map(collectText).join(' ');
}

function findPressable(root, textMatcher) {
  return root.findAll((node) => {
    if (typeof node.props?.onPress !== 'function') return false;
    const textNodes = node.findAll((c) => typeof c.props?.children === 'string' || typeof c.props?.children === 'number');
    return textNodes.some((c) => {
      const txt = String(c.props.children);
      return typeof textMatcher === 'string' ? txt === textMatcher : textMatcher.test(txt);
    });
  })[0];
}

describe('Core provider, hook & HomeScreen integration flows', () => {
  let calls = [];
  let handlers = {};

  beforeEach(() => {
    wipeStorage();
    resetClientConfig();
    calls = [];
    handlers = {};

    apiClient.defaults.adapter = async (config) => {
      const path = String(config.url || '');
      const method = String(config.method || 'get').toUpperCase();
      const params = config.params || {};
      const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data || null;
      const headers = config.headers?.toJSON ? config.headers.toJSON() : { ...(config.headers || {}) };
      const req = { method, path, params, body, headers };
      calls.push(req);

      const fn = handlers[`${method} ${path}`] || handlers[path];
      const out = fn ? fn(req) : { status: 200, data: { success: true, data: {} } };
      const status = out.status ?? 200;
      const fullRes = { status, headers: {}, config, data: out.data };
      if (status >= 400) {
        throw new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, null, fullRes);
      }
      return fullRes;
    };
  });

  it('useScopedQuery auto-refetches on courseId/language change and injects courseId when scopeCourseParam is true', async () => {
    await SecureStore.setItemAsync('abhyas.token', 'tok-live');
    await AsyncStorage.setItem('abhyas.user', JSON.stringify({ id: 42, name: 'Asha', course_id: 1, medium: 'en' }));

    const seenQueries = [];
    handlers['GET /student/auth/me'] = () => ({
      data: { success: true, data: { id: 42, name: 'Asha', course_id: 1, medium: 'en' } },
    });

    let appCtx;
    let queryRes;
    function Probe() {
      appCtx = useApp();
      queryRes = useScopedQuery(
        async (q, ctx) => {
          seenQueries.push({ q, courseId: ctx.courseId, language: ctx.language });
          return { success: true, data: { courseId: q.courseId, lang: ctx.language } };
        },
        { filter: 'all' },
        { scopeCourseParam: true }
      );
      return null;
    }

    act(() => {
      TestRenderer.create(
        <AuthProvider>
          <AppProvider>
            <Probe />
          </AppProvider>
        </AuthProvider>
      );
    });
    await flush();

    expect(queryRes.data).toEqual({ courseId: 1, lang: 'en' });

    await act(async () => {
      await appCtx.setCourse({ id: 3, name: 'REET' });
      await appCtx.setLanguage('hi');
    });
    await flush();

    expect(seenQueries[seenQueries.length - 1]).toEqual({
      q: { filter: 'all', courseId: 3 },
      courseId: 3,
      language: 'hi',
    });
    expect(queryRes.data).toEqual({ courseId: 3, lang: 'hi' });
  });

  it('useCourses falls back to public courses, switches course via API, and syncs x-course-id', async () => {
    await SecureStore.setItemAsync('abhyas.token', 'tok-courses');
    await AsyncStorage.setItem('abhyas.user', JSON.stringify({ id: 10, name: 'Dev', course_id: 1, medium: 'en' }));

    handlers['GET /student/auth/me'] = () => ({
      data: { success: true, data: { id: 10, name: 'Dev', course_id: 1, medium: 'en' } },
    });
    handlers['GET /student/courses'] = () => ({
      status: 500,
      data: { success: false, message: 'Temporary error' },
    });
    handlers['GET /courses'] = () => ({
      data: {
        success: true,
        data: [
          { id: 1, name_en: 'UPSC CSE', slug: 'upsc' },
          { id: 2, name_en: 'RAS Prelims', slug: 'ras' },
        ],
      },
    });
    handlers['POST /student/courses/select'] = () => ({
      data: { success: true, data: { course_id: 2 } },
    });

    let coursesHook;
    function Probe() {
      coursesHook = useCourses();
      return null;
    }

    act(() => {
      TestRenderer.create(
        <AuthProvider>
          <AppProvider>
            <Probe />
          </AppProvider>
        </AuthProvider>
      );
    });
    await flush();

    expect(coursesHook.courses.map((c) => c.id)).toEqual([1, 2]);
    expect(coursesHook.activeCourseId).toBe(1);

    await act(async () => {
      await coursesHook.selectCourse({ id: 2, name: 'RAS Prelims', slug: 'ras' });
    });
    await flush();

    const selectCall = calls.find((c) => c.path === '/student/courses/select');
    expect(selectCall.body).toEqual({ course_id: 2 });
    expect(coursesHook.activeCourseId).toBe(2);

    await api.get('/student/dashboard/init');
    const initCall = calls.find((c) => c.path === '/student/dashboard/init');
    expect(initCall.headers['x-course-id']).toBe('2');
  });

  it('HomeScreen renders live dashboard/goals/news data and switches course & language end-to-end', async () => {
    await SecureStore.setItemAsync('abhyas.token', 'tok-home');
    await AsyncStorage.setItem('abhyas.user', JSON.stringify({ id: 15, name: 'Riya', course_id: 1, medium: 'en' }));

    handlers['GET /student/auth/me'] = () => ({
      data: { success: true, data: { id: 15, name: 'Riya', course_id: 1, medium: 'en' } },
    });
    handlers['GET /student/courses'] = () => ({
      data: {
        success: true,
        data: [
          { id: 1, name_en: 'UPSC', name_hi: 'यूपीएससी', slug: 'upsc' },
          { id: 2, name_en: 'RAS', name_hi: 'आरएएस', slug: 'ras' },
        ],
      },
    });
    handlers['POST /student/courses/select'] = () => ({
      data: { success: true, data: { course_id: 2 } },
    });
    handlers['GET /student/dashboard/init'] = (req) => {
      const cid = Number(req.headers['x-course-id'] || 1);
      return {
        data: {
          success: true,
          data: {
            stats: { totalAvailable: cid === 2 ? 12 : 30, pyqAttempts: cid === 2 ? 5 : 40, totalTests: 3, averageScore: 72 },
            studyMaterialSubjects: cid === 2 ? [{ id: 1 }, { id: 2 }] : [{ id: 1 }],
          },
        },
      };
    };
    handlers['GET /student/goals/daily'] = () => ({
      data: {
        success: true,
        data: [{ id: 'pyq', goal_name: 'PYQ Practice', target: 10, completed: 4, progress_percentage: 40, is_completed: false, streak: 6 }],
      },
    });
    handlers['GET /student/announcements'] = () => ({
      data: { success: true, data: { rows: [{ id: 1, title: 'Live Mock Sunday', content: 'Starts 10 AM' }] } },
    });
    handlers['GET /student/news'] = () => ({
      data: { success: true, data: { articles: [{ id: 9, title: 'RBI Policy Update', title_hi: 'आरबीआई नीति अपडेट', gs_paper: 'GS3', source: 'THE_HINDU' }] } },
    });

    let tree;
    act(() => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={metrics}>
          <AuthProvider>
            <AppProvider>
              <HomeScreen />
            </AppProvider>
          </AuthProvider>
        </SafeAreaProvider>
      );
    });
    await flush(6);

    let text = collectText(tree.toJSON());
    expect(text).toContain('UPSC');
    expect(text).toContain('PYQ Practice');
    expect(text).toContain('RBI Policy Update');
    expect(text).toContain('30');

    // Open course dropdown and switch to RAS
    const courseBtn = findPressable(tree.root, 'COURSE');
    act(() => { courseBtn.props.onPress(); });
    const rasOption = findPressable(tree.root, 'RAS');
    await act(async () => { rasOption.props.onPress(); });
    await flush(6);

    text = collectText(tree.toJSON());
    expect(text).toContain('RAS');
    expect(text).toContain('12');

    // Toggle language EN -> HI
    const langBtn = findPressable(tree.root, 'EN');
    await act(async () => { langBtn.props.onPress(); });
    await flush(6);

    text = collectText(tree.toJSON());
    expect(text).toContain('HI');
    expect(text).toContain('आरबीआई नीति अपडेट');
  });

  it('401 response clears stored auth credentials and signs out via AuthProvider', async () => {
    await SecureStore.setItemAsync('abhyas.token', 'expired-tok');
    await AsyncStorage.setItem('abhyas.user', JSON.stringify({ id: 22, name: 'Karan', course_id: 1 }));

    handlers['GET /student/auth/me'] = () => ({
      data: { success: true, data: { id: 22, name: 'Karan', course_id: 1 } },
    });
    handlers['GET /student/pyq/unified/questions'] = () => ({
      status: 401,
      data: { success: false, message: 'Token expired' },
    });

    let authCtx;
    function Probe() {
      authCtx = useAuth();
      return null;
    }

    act(() => {
      TestRenderer.create(
        <AuthProvider>
          <AppProvider>
            <Probe />
          </AppProvider>
        </AuthProvider>
      );
    });
    await flush();

    expect(authCtx.isAuthenticated).toBe(true);

    await act(async () => {
      await expect(api.get('/student/pyq/unified/questions')).rejects.toMatchObject({ status: 401 });
    });
    await flush();

    expect(authCtx.isAuthenticated).toBe(false);
    expect(await SecureStore.getItemAsync('abhyas.token')).toBeNull();
  });
});
