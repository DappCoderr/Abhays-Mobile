import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { apiClient, configureClient, resetClientConfig } from '../src/api/client';
import { AppProvider, useApp } from '../src/context/AppContext';
import { useCourses } from '../src/hooks/useDashboard';
import PyqScreen from '../src/screens/PyqScreen';

jest.mock('@react-native-async-storage/async-storage', () => {
  const mem = {};
  return {
    __mem: mem,
    setItem: async (k, v) => { mem[k] = v; },
    getItem: async (k) => (k in mem ? mem[k] : null),
    removeItem: async (k) => { delete mem[k]; },
  };
});

const mockRefreshProfile = jest.fn(async () => ({ id: 42, name: 'Test Student', course_id: 2 }));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    student: { id: 42, name: 'Test Student', course_id: 1, medium: 'en' },
    isAuthenticated: true,
    refreshProfile: mockRefreshProfile,
  }),
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const COURSE_DATA = {
  1: {
    years: [2023, 2022],
    subjects: [{ id: 10, name_en: 'Polity', name_hi: 'राजव्यवस्था', question_count: '25' }],
    topics: [{ id: 100, name_en: 'Fundamental Rights', name_hi: 'मौलिक अधिकार', subject_id: 10, mergedIds: [100] }],
    suggestions: [{ id: 100, name_en: 'Fundamental Rights', question_count: 25, subjectId: 10, subjectName: 'Polity' }],
    questions: [
      {
        id: 501, pyq_year: 2023, difficulty: 'medium',
        question_en: 'Course 1 Question (Polity)',
        question_detail_solution: 'Article 21 explanation',
        subject: { id: 10, name_en: 'Polity' },
        answers: [
          { id: 5001, answer_en: 'Opt A', is_correct: 0 },
          { id: 5002, answer_en: 'Opt B', is_correct: 1 },
        ],
      },
    ],
  },
  2: {
    years: [2024, 2021],
    subjects: [{ id: 20, name_en: 'Rajasthan History', name_hi: 'राजस्थान इतिहास', question_count: '40' }],
    topics: [{ id: 200, name_en: 'Mewar Dynasty', name_hi: 'मेवाड़ वंश', subject_id: 20, mergedIds: [200, 201] }],
    suggestions: [{ id: 200, name_en: 'Mewar Dynasty', question_count: 40, subjectId: 20, subjectName: 'Rajasthan History' }],
    questions: [
      {
        id: 601, pyq_year: 2024, difficulty: 'hard',
        question_en: 'Course 2 Question (Mewar)',
        question_detail_solution: 'Mewar explanation',
        subject: { id: 20, name_en: 'Rajasthan History' },
        answers: [
          { id: 6001, answer_en: 'Rana Sanga', is_correct: 1 },
          { id: 6002, answer_en: 'Akbar', is_correct: 0 },
        ],
      },
    ],
  },
};

let requests = [];

beforeEach(() => {
  resetClientConfig();
  requests = [];
  mockRefreshProfile.mockClear();

  configureClient({ getToken: async () => 'jwt-student-42' });

  apiClient.defaults.adapter = async (config) => {
    const url = String(config.url || '');
    const headers = config.headers?.toJSON ? config.headers.toJSON() : { ...(config.headers || {}) };
    const params = config.params || {};
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data || null;
    requests.push({ url, method: config.method, headers, params, body });

    const cid = Number(headers['x-course-id'] || params.courseId || params.course_id || 1);
    const dataset = COURSE_DATA[cid] || COURSE_DATA[1];

    if (url === '/student/courses') {
      return {
        status: 200, headers: {}, config,
        data: { success: true, data: [{ id: 1, name_en: 'UPSC' }, { id: 2, name_en: 'RAS' }] },
      };
    }
    if (url === '/student/courses/select') {
      return { status: 200, headers: {}, config, data: { success: true, data: { course_id: body.course_id } } };
    }
    if (url === '/student/pyq/unified/filters') {
      return { status: 200, headers: {}, config, data: { success: true, data: { years: dataset.years, categories: ['GS1'] } } };
    }
    if (url === '/student/pyq/unified/subjects') {
      return { status: 200, headers: {}, config, data: { success: true, data: dataset.subjects } };
    }
    if (url === '/student/pyq/unified/topics') {
      return { status: 200, headers: {}, config, data: { success: true, data: dataset.topics } };
    }
    if (url === '/student/pyq/unified/suggestions') {
      return { status: 200, headers: {}, config, data: { success: true, data: dataset.suggestions } };
    }
    if (url === '/student/pyq/unified/questions') {
      return {
        status: 200, headers: {}, config,
        data: { success: true, data: dataset.questions, pagination: { total: dataset.questions.length, page: 1, pages: 1 } },
      };
    }
    if (url === '/student/pyq/submit') {
      return { status: 200, headers: {}, config, data: { success: true, data: { is_correct: true } } };
    }
    return { status: 200, headers: {}, config, data: { success: true, data: {} } };
  };
});

const flush = async () => {
  await act(async () => { await Promise.resolve(); });
  await act(async () => { await Promise.resolve(); });
};

describe('PYQ course-wise data & switching', () => {
  it('resets PYQ filters and refetches course-scoped filters, suggestions, and questions when switching courses', async () => {
    let appCtx;
    let coursesApi;

    function Probe() {
      appCtx = useApp();
      coursesApi = useCourses();
      return null;
    }

    let tree;
    act(() => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={metrics}>
          <AppProvider>
            <Probe />
            <PyqScreen />
          </AppProvider>
        </SafeAreaProvider>
      );
    });
    await flush();

    // Initially hydrated to course 1 (UPSC)
    expect(appCtx.courseId).toBe(1);
    const course1Text = JSON.stringify(tree.toJSON());
    expect(course1Text).toContain('Fundamental Rights');

    // Simulate user selecting filters and navigating to question list in course 1
    act(() => {
      appCtx.set({
        pStep: 'list',
        pYear: '2023',
        pSubject: 'Polity',
        pSubjectId: 10,
        pTopic: 'Fundamental Rights',
        pTopicIds: '100',
        listAns: { 501: 1 },
      });
    });
    await flush();

    const q1Text = JSON.stringify(tree.toJSON());
    expect(q1Text).toContain('Course 1 Question (Polity)');
    expect(q1Text).not.toContain('Course 2 Question (Mewar)');

    const q1Req = requests.filter((r) => r.url === '/student/pyq/unified/questions').pop();
    expect(q1Req.headers['x-course-id']).toBe('1');
    expect(q1Req.params.courseId).toBe(1);
    expect(q1Req.headers.Authorization).toBe('Bearer jwt-student-42');

    // Switch course to 2 (RAS)
    requests = [];
    await act(async () => {
      await coursesApi.selectCourse({ id: 2, name_en: 'RAS' });
    });
    await flush();

    // Verify backend selectCourse endpoint called and profile refreshed
    const selectReq = requests.find((r) => r.url === '/student/courses/select');
    expect(selectReq.body).toEqual({ course_id: 2 });
    expect(mockRefreshProfile).toHaveBeenCalledTimes(1);

    // Dependent PYQ filters must be reset and pStep returned to 'cat'
    expect(appCtx.courseId).toBe(2);
    expect(appCtx.state.pStep).toBe('cat');
    expect(appCtx.state.pYear).toBeNull();
    expect(appCtx.state.pSubject).toBeNull();
    expect(appCtx.state.pSubjectId).toBeNull();
    expect(appCtx.state.pTopic).toBeNull();
    expect(appCtx.state.pTopicIds).toBeNull();
    expect(appCtx.state.listAns).toEqual({});

    // PYQ metadata & suggestions must have refetched with x-course-id = '2' and rendered Course 2 data
    const filterReq2 = requests.find((r) => r.url === '/student/pyq/unified/filters');
    expect(filterReq2.headers['x-course-id']).toBe('2');
    expect(filterReq2.params.courseId).toBe(2);

    const course2FilterText = JSON.stringify(tree.toJSON());
    expect(course2FilterText).toContain('Mewar Dynasty');
    expect(course2FilterText).not.toContain('Fundamental Rights');

    // Open question list in Course 2
    act(() => { appCtx.set({ pStep: 'list' }); });
    await flush();

    const q2Text = JSON.stringify(tree.toJSON());
    expect(q2Text).toContain('Course 2 Question (Mewar)');
    expect(q2Text).not.toContain('Course 1 Question (Polity)');

    act(() => { tree.unmount(); });
  });

  it('arranges Mains PYQ chips & questions as GS Paper 1..4 and removes MCQs', async () => {
    const reqs = [];
    configureClient({ getToken: async () => 'jwt-student-42' });

    apiClient.defaults.adapter = async (config) => {
      const url = config.url;
      const params = config.params || {};
      reqs.push({ url, params });

      if (url === '/courses' || url === '/student/courses') {
        return { status: 200, headers: {}, config, data: { success: true, data: [{ id: 1, name_en: 'UPSC' }] } };
      }
      if (url === '/student/pyq/unified/filters') {
        return {
          status: 200,
          headers: {},
          config,
          data: {
            success: true,
            data: { years: [2024, 2023], categories: ['GS4', 'mcq', 'GS2', 'Prelims', 'GS1', 'GS3'] },
          },
        };
      }
      if (url === '/student/pyq/unified/questions' && params.qtype === 'mains') {
        const allRows = [
          { id: 901, category: 'mcq', question_type: 'mcq', qtype: 'pre', pyq_year: 2024, question_en: 'MCQ Leak 1', answers: [{ id: 1, answer_en: 'A', is_correct: 1 }] },
          { id: 902, category: 'GS3', question_type: 'subjective', pyq_year: 2023, marks: 15, word_limit: 200, question_en: 'Examine solar adoption.' },
          { id: 903, category: 'GS1', question_type: 'mcq', pyq_year: 2023, question_en: 'MCQ Leak 2' },
          { id: 904, category: 'GS1', question_type: 'text', qtype: 'mains', pyq_year: 2024, marks: 10, wordlimit: 150, question_en: 'Analyze Bhakti movement.', question_detail_solution: '0', answers: [{ id: 11, answer_en: 'Bhakti fallback model answer.' }] },
          { id: 905, category: 'GS4', question_type: 'subjective', pyq_year: 2022, marks: 20, word_limit: 250, question_en: 'Discuss public integrity.' },
          { id: 906, category: 'GS2', question_type: 'text', qtype: 'mains', pyq_year: 2023, marks: 10, wordlimit: 150, question_en: 'Evaluate Governor role.', subject: { id: 2, name_en: 'Polity', category: 'GS2' }, answers: [{ id: 12, answer_en: 'Governor role model answer.' }] },
        ];
        const rows = params.paperTypes ? allRows.filter((r) => r.category === params.paperTypes) : allRows;
        return { status: 200, headers: {}, config, data: { success: true, data: rows, pagination: { page: 1, pages: 1, total: rows.length } } };
      }
      return { status: 200, headers: {}, config, data: { success: true, data: {} } };
    };

    let appCtx;
    function Bridge() {
      appCtx = useApp();
      return null;
    }

    let tree;
    act(() => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={metrics}>
          <AppProvider>
            <Bridge />
            <PyqScreen />
          </AppProvider>
        </SafeAreaProvider>
      );
    });
    act(() => { appCtx.set({ pyqMode: 'mains' }); });
    await flush();

    const jsonStr = JSON.stringify(tree.toJSON());
    expect(jsonStr).not.toContain('MCQ Leak 1');
    expect(jsonStr).not.toContain('MCQ Leak 2');
    expect(jsonStr).not.toContain('"mcq"');
    expect(jsonStr).not.toContain('"Prelims"');

    // Verify chips arranged: All -> GS Paper 1 -> GS Paper 2 -> GS Paper 3 -> GS Paper 4
    const p1Chip = jsonStr.indexOf('"GS Paper 1"');
    const p2Chip = jsonStr.indexOf('"GS Paper 2"');
    const p3Chip = jsonStr.indexOf('"GS Paper 3"');
    const p4Chip = jsonStr.indexOf('"GS Paper 4"');
    expect(p1Chip).toBeGreaterThan(-1);
    expect(p1Chip).toBeLessThan(p2Chip);
    expect(p2Chip).toBeLessThan(p3Chip);
    expect(p3Chip).toBeLessThan(p4Chip);

    // Verify subjective cards arranged: GS Paper 1 -> GS Paper 2 -> GS Paper 3 -> GS Paper 4
    const q1 = jsonStr.indexOf('Analyze Bhakti movement.');
    const q2 = jsonStr.indexOf('Evaluate Governor role.');
    const q3 = jsonStr.indexOf('Examine solar adoption.');
    const q4 = jsonStr.indexOf('Discuss public integrity.');
    expect(q1).toBeGreaterThan(-1);
    expect(q1).toBeLessThan(q2);
    expect(q2).toBeLessThan(q3);
    expect(q3).toBeLessThan(q4);

    // Tapping GS Paper 3 sends backend category 'GS3'
    const { Text } = require('react-native');
    const gs3Btn = tree.root.findAll((n) => (
      typeof n.props?.onPress === 'function' &&
      n.findAllByType(Text).some((t) => String(t.props.children) === 'GS Paper 3')
    ))[0];
    expect(gs3Btn).toBeDefined();
    await act(async () => { gs3Btn.props.onPress(); });
    await flush();

    expect(reqs.some((r) => r.url === '/student/pyq/unified/questions' && r.params.qtype === 'mains' && r.params.paperTypes === 'GS3')).toBe(true);
    expect(JSON.stringify(tree.toJSON())).toContain('Examine solar adoption.');

    // Verify `Model answer` uses `answers[0]` fallback for text Mains question
    act(() => { appCtx.set({ mainsFilter: 'All' }); });
    await flush();
    const modelBtns = tree.root.findAll((n) => (
      typeof n.props?.onPress === 'function' &&
      n.findAllByType(Text).some((t) => String(t.props.children) === 'Model answer')
    ));
    await act(async () => { modelBtns[0].props.onPress(); });
    expect(appCtx.state.mModelAnswer?.mainBody).toBe('Bhakti fallback model answer.');

    act(() => { tree.unmount(); });
  });
});
