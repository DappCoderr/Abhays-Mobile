import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef, useCallback } from 'react';
import { safeGetItem, safeSetItem, safeRemoveItem } from '../api/storage';
import { configureClient } from '../api/client';
import { pickCourseId, pickCourseName, pickLanguage } from '../api/auth';
import { useAuth } from './AuthContext';
import { LanguageProvider } from './LanguageContext';
import translationService from '../services/translationService';

const STORAGE_KEYS = {
  courseId: 'abhyas.courseId',
  course: 'abhyas.course',
  language: 'abhyas.language',
};

const PYQ_RESET_PATCH = {
  pStep: 'cat',
  pYear: null,
  pSubject: null,
  pSubjectId: null,
  pTopic: null,
  pTopicIds: null,
  pValue: null,
  pOpen: null,
  listAns: {},
  ddT: null,
  tY: { qby: null, split: null, diff: null, type: null },
  tsYear: 'Last 5 years',
  tsSubject: 'All',
  tsSubjectId: null,
  mainsFilter: 'All',
  runnerOpen: false,
  runnerList: [],
  runnerIdx: 0,
  runnerSel: null,
  runnerOrigin: null,
  ctSubjectId: null,
  ctSubjects: [],
  ctTopics: [],
  ctTopicId: null,
  planGenerated: false,
  planDay: 1,
};

/**
 * One store for the whole app, keyed like the web prototype's component state,
 * plus global API context (`courseId` for `x-course-id` and `language` for `x-language`).
 */
const initialState = {
  // shell + global API context
  screen: 'home',          // home | pyq | tests | createtest
  tab: 'home',             // home | prelims | mains | news | analytics | planner | profile
  courseId: null,          // numeric integer sent in `x-course-id` when selected
  course: '',
  activeCourse: null,      // full course object when loaded from /courses
  courseOpen: false,
  exam: '',
  medium: 'hi',
  language: 'hi',          // 'en' | 'hi' sent in `x-language`

  // home & planner (separated to prevent state key collision)
  homePlanChecks: {},
  plannerForm: {},
  plan: { quiz: true, ca: false, revise: false },

  // PYQ
  pyqTab: 'practice',      // practice | trends | vault
  pyqMode: 'pre',          // pre | mains
  pStep: 'cat',            // cat | list
  pYear: null,
  pSubject: null,
  pSubjectId: null,
  pTopic: null,
  pTopicIds: null,
  pValue: null,
  pOpen: null,
  listAns: {},
  trendView: 'year',
  tY: { qby: null, split: null, diff: null, type: null },
  ddT: null,
  tsYear: 'Last 5 years',
  tsSubject: 'All',
  tsSubjectId: null,

  // single-question runner
  runnerOpen: false, runnerMode: 'single', runnerList: [], runnerIdx: 0,
  runnerSel: null, runnerOrigin: null,

  // mains
  mainsView: 'hub',        // hub | eval
  mainsFilter: 'All',
  mainsOpen: false,
  mainsStage: 'setup',     // setup | upload | extract | evaluating | report | model | myeval
  mSampleOpen: false,
  mPaperSel: 'GS 1',
  mQtext: '',
  mWordLimit: 150,
  mMarks: 10,
  mSrc: '',
  mExtract: '',
  mUploadSheet: false,

  // news
  newsOpen: false, newsArticleId: null, newsCat: 'All', newsSource: 'All',
  newsSaved: {}, newsDay: 27, newsCalOpen: false,

  // tests
  testFilter: 'All', testSort: 'Recent', selfTests: [],
  testOpen: false, testStage: 'guide', curTestId: null,
  tIdx: 0, tAns: {}, tMark: {}, tTranslated: false,

  // create test
  ctSubjectId: null, ctSubjects: [], ctTopics: [], ctTopicId: null, ctKeyword: '', ctMode: 'topic',
  ctCount: 5, ctDiff: [], ctType: 'PYQ', ctSheet: null,

  // analytics
  anView: 'overall', anRange: 'week', anRangeOpen: false, anSubject: null,

  // planner
  planGenerated: false, planDay: 1,

  // ask AI
  chatOpen: false, chatTopic: '', chatView: 'home', chatCat: null, chatMsgs: [],

  // PRO
  proOpen: false, proPlan: 'yearly',
};

function normalizeLanguage(lang) {
  return lang === 'en' || lang === 'hi' ? lang : null;
}

function normalizeCourseId(id) {
  if (id === null || id === undefined || id === '') return null;
  const num = Number(id);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function reducer(state, action) {
  switch (action.type) {
    case 'SET': {
      const nextPatch = { ...action.patch };
      if ('medium' in nextPatch && !('language' in nextPatch)) {
        const norm = normalizeLanguage(nextPatch.medium);
        if (norm) nextPatch.language = norm;
      } else if ('language' in nextPatch && !('medium' in nextPatch)) {
        const norm = normalizeLanguage(nextPatch.language);
        if (norm) nextPatch.medium = norm;
      }
      if ('courseId' in nextPatch) {
        nextPatch.courseId = normalizeCourseId(nextPatch.courseId);
      }
      return { ...state, ...nextPatch };
    }
    case 'UPDATE':
      return { ...state, ...action.updater(state) };
    case 'RESET':
      return { ...initialState };
    default:
      return state;
  }
}

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export function AppProvider({ children }) {
  const auth = useAuth();
  const student = auth?.student || null;
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const [state, dispatch] = useReducer(reducer, initialState);

  const courseIdRef = useRef(state.courseId);
  courseIdRef.current = state.courseId;

  const courseNameRef = useRef(state.course);
  courseNameRef.current = state.course;

  const languageRef = useRef(state.language);
  languageRef.current = state.language;

  const hydratedStudentRef = useRef(null);
  const prevAuthenticatedRef = useRef(isAuthenticated);

  // Sync `x-course-id` and `x-language` getters into the shared Axios client
  useEffect(() => {
    configureClient({
      getCourseId: () => courseIdRef.current,
      getLanguage: () => languageRef.current,
    });
  }, []);

  // Restore persisted course and language preferences on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [savedCourseId, savedCourse, savedLang] = await Promise.all([
          safeGetItem(STORAGE_KEYS.courseId),
          safeGetItem(STORAGE_KEYS.course),
          safeGetItem(STORAGE_KEYS.language),
        ]);
        if (!active) return;
        const patch = {};
        const normId = normalizeCourseId(savedCourseId);
        if (normId !== null) patch.courseId = normId;
        if (savedCourse) patch.course = savedCourse;
        const normLang = normalizeLanguage(savedLang);
        if (normLang) {
          patch.language = normLang;
          patch.medium = normLang;
        }
        if (Object.keys(patch).length) dispatch({ type: 'SET', patch });
      } catch {}
    })();
    return () => { active = false; };
  }, []);

  // Wipe all user-scoped state, caches, and selections on explicit sign-out
  useEffect(() => {
    if (prevAuthenticatedRef.current && !isAuthenticated) {
      courseIdRef.current = null;
      courseNameRef.current = '';
      hydratedStudentRef.current = null;
      translationService.clearCache();
      dispatch({ type: 'RESET' });
      safeRemoveItem(STORAGE_KEYS.courseId);
      safeRemoveItem(STORAGE_KEYS.course);
    }
    prevAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated]);

  // Hydrate courseId, course name, and language from authenticated student profile
  useEffect(() => {
    if (!student) {
      hydratedStudentRef.current = null;
      return;
    }
    const studentKey = `${student.id || student._id || student.phone || 'current'}:${student.course_id ?? student.courseId ?? ''}`;
    if (hydratedStudentRef.current === studentKey) return;
    hydratedStudentRef.current = studentKey;

    const patch = {};
    const cid = pickCourseId(student);
    const cname = pickCourseName(student);
    const lang = pickLanguage(student);

    if (cid !== null && courseIdRef.current === null) {
      courseIdRef.current = cid;
      patch.courseId = cid;
    }
    if (cname) {
      patch.course = cname;
      patch.exam = cname;
    }
    if (lang) {
      languageRef.current = lang;
      patch.language = lang;
      patch.medium = lang;
    }
    if (Object.keys(patch).length) dispatch({ type: 'SET', patch });
  }, [student]);

  const set = useCallback((patch) => dispatch({ type: 'SET', patch }), []);
  const update = useCallback((updater) => dispatch({ type: 'UPDATE', updater }), []);
  const reset = useCallback(() => dispatch({ type: 'RESET' }), []);

  const setCourse = useCallback(async (next) => {
    const id =
      typeof next === 'object' && next !== null
        ? normalizeCourseId(next.id ?? next.course_id ?? next.courseId)
        : normalizeCourseId(next);
    const name =
      typeof next === 'object' && next !== null
        ? (next.name_en || next.name || next.title || next.course)
        : (typeof next === 'string' && id === null ? next : null);

    const changed =
      (id !== null && id !== courseIdRef.current) ||
      (name && name !== courseNameRef.current);

    if (id !== null) courseIdRef.current = id;
    if (name) courseNameRef.current = name;

    const patch = {
      courseOpen: false,
      ...(changed ? PYQ_RESET_PATCH : {}),
    };
    if (id !== null) patch.courseId = id;
    if (name) {
      patch.course = name;
      patch.exam = name;
    }
    if (typeof next === 'object' && next !== null && next.id) {
      patch.activeCourse = next;
    }

    if (changed) {
      dispatch({
        type: 'UPDATE',
        updater: (st) => ({
          ...patch,
          plannerForm: st.plannerForm ? { ...st.plannerForm, subjects: [] } : {},
        }),
      });
    } else {
      dispatch({ type: 'SET', patch });
    }

    if (id !== null) await safeSetItem(STORAGE_KEYS.courseId, String(id));
    if (name) await safeSetItem(STORAGE_KEYS.course, String(name));
  }, []);

  const setLanguage = useCallback(async (lang) => {
    const norm = normalizeLanguage(lang);
    if (!norm) return;
    languageRef.current = norm;
    dispatch({ type: 'SET', patch: { language: norm, medium: norm } });
    await safeSetItem(STORAGE_KEYS.language, norm);
  }, []);

  /** Toggle a value inside a list-valued state key (create-test filters). */
  const toggleIn = useCallback((key, value) => {
    update((s) => {
      const cur = s[key] || [];
      return { [key]: cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value] };
    });
  }, [update]);

  /** Which bottom-tab reads as active, same rule as the web build. */
  const navKey =
    state.screen === 'pyq' && state.pyqMode === 'mains' ? 'mains'
      : state.screen === 'pyq' || state.screen === 'tests' || state.screen === 'createtest' ? 'prelims'
      : state.tab === 'prelims' ? 'prelims'
      : state.tab;

  const go = useMemo(() => ({
    home: () => set({ screen: 'home', tab: 'home' }),
    prelims: () => set({ screen: 'home', tab: 'prelims' }),
    mainsHub: () => set({ screen: 'home', tab: 'mains', mainsView: 'hub' }),
    mainsEval: () => set({ screen: 'home', tab: 'mains', mainsView: 'eval' }),
    news: () => set({ screen: 'home', tab: 'news' }),
    analytics: () => set({ screen: 'home', tab: 'analytics' }),
    planner: () => set({ screen: 'home', tab: 'planner' }),
    profile: () => set({ screen: 'home', tab: 'profile' }),
    tests: () => set({ screen: 'tests' }),
    createTest: (subject = null) => set(
      subject && typeof subject === 'object'
        ? {
            screen: 'createtest',
            ctSubjectId: subject.id ?? null,
            ctSubjects: subject.name ? [subject.name] : [],
            ctTopics: subject.topic?.name ? [subject.topic.name] : [],
            ctTopicId: subject.topic?.id ?? null,
            ctSheet: null,
          }
        : { screen: 'createtest' }
    ),
    practice: () => set({ screen: 'pyq', pyqMode: 'pre', pyqTab: 'practice', pStep: 'cat', pValue: null, pOpen: null }),
    mainsPyq: () => set({ screen: 'pyq', pyqMode: 'mains', pyqTab: 'practice' }),
    openChat: (topic = '') => set({ chatOpen: true, chatTopic: topic, chatView: topic ? 'ask' : 'home', chatCat: null, chatMsgs: [] }),
    openPro: () => set({ proOpen: true }),
  }), [set]);

  const value = useMemo(() => ({
    state,
    courseId: state.courseId,
    course: state.course,
    activeCourse: state.activeCourse,
    language: state.language,
    set,
    update,
    reset,
    setCourse,
    setLanguage,
    toggleIn,
    navKey,
    go,
  }), [state, set, update, reset, setCourse, setLanguage, toggleIn, navKey, go]);

  return (
    <AppContext.Provider value={value}>
      <LanguageProvider language={state.language} onChangeLanguage={setLanguage}>
        {children}
      </LanguageProvider>
    </AppContext.Provider>
  );
}
