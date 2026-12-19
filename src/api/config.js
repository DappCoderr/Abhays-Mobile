import Constants from 'expo-constants';

const DEFAULT_API_BASE_URL = 'https://dev-v2.theabhyas.com/backend-server/api/v1';

const enc = (value) => encodeURIComponent(String(value ?? '').trim());

/**
 * Ensures the configured base URL always resolves to the `/api/v1` root
 * without duplicating `/api/v1` when the URL already includes it.
 * Enforces HTTPS in production builds.
 */
export function normalizeApiBaseUrl(rawUrl) {
  const cleaned = String(rawUrl || DEFAULT_API_BASE_URL).trim().replace(/\/+$/, '');
  if (!cleaned) return DEFAULT_API_BASE_URL;
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  const normalized = !isDev && /^http:\/\//i.test(cleaned)
    ? cleaned.replace(/^http:\/\//i, 'https://')
    : cleaned;
  return normalized.endsWith('/api/v1') ? normalized : `${normalized}/api/v1`;
}

/**
 * Base URL for the student API (`/api/v1` root).
 * Priority: EXPO_PUBLIC_API_BASE_URL (.env / EAS env) -> app.json extra.apiBaseUrl -> hosted dev default.
 */
export const API_BASE_URL = normalizeApiBaseUrl(
  process.env.EXPO_PUBLIC_API_BASE_URL || Constants?.expoConfig?.extra?.apiBaseUrl
);

export const REQUEST_TIMEOUT_MS = 25000;
export const AI_REQUEST_TIMEOUT_MS = 120000;
export const APP_ENV = process.env.EXPO_PUBLIC_APP_ENV || (typeof __DEV__ !== 'undefined' && __DEV__ ? 'development' : 'production');

/**
 * Complete student API endpoints under `/api/v1/student/*` (from API_Refrence.md).
 */
export const API_ENDPOINTS = {
  auth: {
    sendOtp: '/student/auth/send-otp',
    loginSendOtp: '/student/auth/login/send-otp',
    loginVerifyOtp: '/student/auth/login/verify-otp',
    registerSendOtp: '/student/auth/register/send-otp',
    registerValidateOtp: '/student/auth/register/validate-otp',
    registerVerifyOtp: '/student/auth/register/verify-otp',
    me: '/student/auth/me',
    logout: '/student/auth/logout',
    exchangeHandoff: '/student/auth/exchange-handoff',
  },
  profile: {
    get: '/student/profile',
    update: '/student/profile',
    stats: '/student/profile/stats',
    subscriptionStatus: '/student/profile/subscription-status',
    subscriptions: '/student/profile/subscriptions',
    image: '/student/profile/image',
    changePassword: '/student/profile/change-password',
  },
  dashboard: {
    init: '/student/dashboard/init',
    stats: '/student/dashboard/stats',
    quickAccess: '/student/dashboard/quick-access',
    summary: '/student/dashboard/summary',
    subscriptionStatus: '/student/dashboard/subscription-status',
  },
  courses: {
    publicList: '/courses',
    list: '/student/courses',
    selected: '/student/courses/selected',
    select: '/student/courses/select',
    byId: (courseId) => `/student/courses/${enc(courseId)}`,
    hierarchy: (courseId) => `/student/courses/${enc(courseId)}/hierarchy`,
    subjects: (courseId) => `/student/courses/${enc(courseId)}/subjects`,
    subjectTopics: (subjectId) => `/student/subjects/${enc(subjectId)}/topics`,
  },
  subjects: {
    list: '/student/subjects',
    topics: '/student/subjects/topics',
    create: '/student/subjects',
    createRoot: '/student',
  },
  subscriptions: {
    status: '/student/subscription/status',
    plans: '/student/subscription/plans',
    publicPlans: '/plans',
    dashboardStatus: '/student/dashboard/subscription-status',
    shortStatus: '/student/status',
    rootStatus: '/student',
  },
  payments: {
    history: '/student/payments/history',
    createOrder: '/student/payments/create-order',
    verify: '/student/payments/verify',
    validateCoupon: '/student/payments/validate-coupon',
    cancel: '/student/payments/cancel',
    reconcile: '/student/payments/reconcile',
    confirmPending: '/payments/confirm-pending',
  },
  exams: {
    list: '/student/exams',
    estimateAttempt: '/student/exams/attempts/estimate',
    attempt: (examId, paperId) => `/student/exams/attempts/${enc(examId)}/${enc(paperId)}`,
    meta: (examId) => `/student/exams/${enc(examId)}/meta`,
    liveStats: (examId) => `/student/exams/${enc(examId)}/live-stats`,
    questions: (examId, paperId) => `/student/exams/${enc(examId)}/${enc(paperId)}/questions`,
    solutions: (examId, paperId) => `/student/exams/${enc(examId)}/${enc(paperId)}/solutions`,
    syncAttempt: '/student/exams/attempts/sync',
    submitAttempt: '/student/exams/attempts/submit',
  },
  pyq: {
    topics: '/student/pyq/topics',
    mostRepeated: '/student/pyq/questions/most-repeated',
    important: '/student/pyq/questions/important',
    last5Years: '/student/pyq/questions/last-5-years',
    incorrect: '/student/pyq/questions/incorrect',
    byTopic: (topicId) => `/student/pyq/questions/${enc(topicId)}`,
    progress: '/student/pyq/progress',
    bookmarks: '/student/pyq/bookmarks',
    bookmarkStatus: (questionId) => `/student/pyq/bookmark/status/${enc(questionId)}`,
    unifiedQuestions: '/student/pyq/unified/questions',
    unifiedTopics: '/student/pyq/unified/topics',
    unifiedSubjects: '/student/pyq/unified/subjects',
    unifiedSuggestions: '/student/pyq/unified/suggestions',
    unifiedFilters: '/student/pyq/unified/filters',
    submit: '/student/pyq/submit',
    toggleBookmark: '/student/pyq/bookmark/toggle',
    openSuggestion: '/student/pyq/open-suggestion',
    translateBatch: '/student/pyq/translate-batch',
  },
  legacyPractice: {
    subjects: '/student/new/subjects',
    topics: '/student/new/topics',
    keywords: '/student/new/keywords',
    questions: '/student/new/questions',
    questionsMains: '/student/new/questions-mains',
    quickPracticeSet: '/student/new/quick-practice-set',
    myProgress: '/student/new/my-progress',
    errorNotesQuestions: '/student/new/error-notes-questions',
    accuracyOfSubjects: '/student/new/accuracy-of-subjects',
    availableTests: '/student/new/available-tests',
    testResult: (id) => `/student/new/get-test-result/${enc(id)}`,
    updateErrorNotes: '/student/new/update-error-notes',
  },
  tests: {
    stats: '/student/tests/stats',
    ongoing: '/student/tests/ongoing',
    list: '/student/tests',
    byId: (testId) => `/student/tests/${enc(testId)}`,
    instructions: (testId) => `/student/tests/${enc(testId)}/instructions`,
    questions: (testId) => `/student/tests/${enc(testId)}/questions`,
    results: (testId) => `/student/tests/${enc(testId)}/results`,
    attemptResults: (testId, attemptId) => `/student/tests/${enc(testId)}/results/${enc(attemptId)}`,
    leaderboard: (testId) => `/student/tests/${enc(testId)}/leaderboard`,
    attempts: (testId) => `/student/tests/${enc(testId)}/attempts`,
    answers: (testId, attemptId) => `/student/tests/${enc(testId)}/answers/${enc(attemptId)}`,
    canReattempt: (testId) => `/student/tests/${enc(testId)}/can-reattempt`,
    create: '/student/tests/create',
    abandon: (testId) => `/student/tests/${enc(testId)}/abandon`,
    start: (testId) => `/student/tests/${enc(testId)}/start`,
    submit: (testId) => `/student/tests/${enc(testId)}/submit`,
  },
  customTests: {
    list: '/student/custom-tests',
    byId: (id) => `/student/custom-tests/${enc(id)}`,
    create: '/student/custom-tests',
  },
  testSeries: {
    list: '/student/test-series',
    enrolled: '/student/test-series/enrolled',
    byId: (testSeriesId) => `/student/test-series/${enc(testSeriesId)}`,
    tests: (testSeriesId) => `/student/test-series/${enc(testSeriesId)}/tests`,
    progress: (testSeriesId) => `/student/test-series/${enc(testSeriesId)}/progress`,
    enroll: (testSeriesId) => `/student/test-series/${enc(testSeriesId)}/enroll`,
    planEligibility: '/student/test-series-plan/eligibility',
    planRegisterFree: '/student/test-series-plan/register-free',
  },
  megaTest: {
    eligibility: '/student/mega-test/eligibility',
    registerFree: '/student/mega-test/register-free',
  },
  analytics: {
    performance: '/student/analytics/performance',
    subjectWise: '/student/analytics/subject-wise',
    weeklyActivity: '/student/analytics/weekly-activity',
    progress: '/student/analytics/progress',
    topicWise: '/student/analytics/topic-wise',
    pastTrends: '/student/analytics/past-trends',
    leaderboard: '/student/analytics/leaderboard',
  },
  planner: {
    list: '/student/planner',
    stats: '/student/planner/stats',
    active: '/student/planner/active',
    progress: (plannerId) => `/student/planner/${enc(plannerId)}/progress`,
    schedules: (plannerId) => `/student/planner/${enc(plannerId)}/schedules`,
    byId: (id) => `/student/planner/${enc(id)}`,
    createSchedule: '/student/planner/schedule',
    generateAiPlan: '/student/planner/generate-ai-plan',
    generate: '/student/planner/generate',
    regenerate: (plannerId) => `/student/planner/${enc(plannerId)}/regenerate`,
    reorderActive: '/student/planner/active/reorder',
    updateSchedule: (scheduleId) => `/student/planner/schedule/${enc(scheduleId)}`,
    completeSchedule: (scheduleId) => `/student/planner/schedule/${enc(scheduleId)}/complete`,
    completeItem: (scheduleId) => `/student/planner/item/${enc(scheduleId)}/complete`,
    editItem: (scheduleId) => `/student/planner/item/${enc(scheduleId)}/edit`,
    deleteSchedule: (scheduleId) => `/student/planner/schedule/${enc(scheduleId)}`,
  },
  goals: {
    list: '/student/goals',
    daily: '/student/goals/daily',
    stats: '/student/goals/stats',
    dayWise: '/student/goals/day-wise',
    byId: (goalId) => `/student/goals/${enc(goalId)}`,
    progress: (goalId) => `/student/goals/${enc(goalId)}/progress`,
  },
  notes: {
    list: '/student/notes',
    stats: '/student/notes/stats',
    search: '/student/notes/search',
    byId: (noteId) => `/student/notes/${enc(noteId)}`,
    favorite: (noteId) => `/student/notes/${enc(noteId)}/favorite`,
  },
  studyMaterial: {
    subjects: '/student/study-material/subjects',
    subjectQuestions: (subjectId) => `/student/study-material/subjects/${enc(subjectId)}/questions`,
    subjectTopQuestions: (subjectId) => `/student/study-material/subjects/${enc(subjectId)}/top-questions`,
    subjectTopics: (subjectId) => `/student/study-material/subjects/${enc(subjectId)}/topics`,
  },
  content: {
    announcements: '/student/announcements',
    readingHistory: '/student/reading-history',
  },
  news: {
    list: '/student/news',
    bookmarks: '/student/news/bookmarks',
    categories: '/student/news/categories',
    trending: '/student/news/trending',
    byDate: '/student/news/by-date',
    byId: (blogId) => `/student/news/${enc(blogId)}`,
    toggleBookmark: (id) => `/student/news/${enc(id)}/bookmark`,
  },
  currentAffairs: {
    list: '/student/current-affairs',
    recordRead: (id) => `/student/current-affairs/${enc(id)}/read`,
    file: (id) => `/student/current-affairs/${enc(id)}/file`,
  },
  shorts: {
    exams: '/student/shorts/exams',
    list: '/student/shorts',
    comments: (id) => `/student/shorts/${enc(id)}/comments`,
    byId: (id) => `/student/shorts/${enc(id)}`,
    like: (id) => `/student/shorts/${enc(id)}/like`,
    unlike: (id) => `/student/shorts/${enc(id)}/unlike`,
    dislike: (id) => `/student/shorts/${enc(id)}/dislike`,
    undislike: (id) => `/student/shorts/${enc(id)}/undislike`,
    bookmark: (id) => `/student/shorts/${enc(id)}/bookmark`,
  },
  testimonials: {
    featured: '/student/testimonials/featured',
    public: '/student/testimonials/public',
    submit: '/student/testimonials/submit',
  },
  aiChat: {
    suggestions: '/student/ai-chat/suggestions',
    sessions: '/ai/chat/sessions',
    askStream: '/ai/chatbot/ask-stream',
    image: '/ai/chatbot/image',
  },
  aiAnswers: {
    extractText: '/ai/answers/extract-text',
    extractTextMulti: '/ai/answers/extract-text-multi',
    evaluate: '/ai/answers/evaluate',
    evaluations: '/ai/answers/evaluations',
    evaluationById: (id) => `/ai/answers/evaluations/${enc(id)}`,
    stats: '/ai/answers/stats',
    mySummary: '/ai/answers/my-summary',
  },
  aiQuestions: {
    generateFromNews: '/ai/questions/generate-from-news',
  },
  ai: {
    translate: '/ai/translate',
  },
};

// Flat alias kept for existing callers referencing auth routes directly.
export const ENDPOINTS = {
  ...API_ENDPOINTS.auth,
};
