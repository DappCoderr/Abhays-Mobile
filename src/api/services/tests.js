import { api } from '../client';
import { API_ENDPOINTS } from '../config';

export const testsApi = {
  getStats: (query) => api.get(API_ENDPOINTS.tests.stats, { query }),
  getOngoing: (query) => api.get(API_ENDPOINTS.tests.ongoing, { query }),
  getList: (query) => api.get(API_ENDPOINTS.tests.list, { query }),
  getById: (testId, query) => api.get(API_ENDPOINTS.tests.byId(testId), { query }),
  getInstructions: (testId, query) => api.get(API_ENDPOINTS.tests.instructions(testId), { query }),
  getQuestions: (testId, query) => api.get(API_ENDPOINTS.tests.questions(testId), { query }),
  getResults: (testId, query) => api.get(API_ENDPOINTS.tests.results(testId), { query }),
  getAttemptResults: (testId, attemptId, query) =>
    api.get(API_ENDPOINTS.tests.attemptResults(testId, attemptId), { query }),
  getLeaderboard: (testId, query) => api.get(API_ENDPOINTS.tests.leaderboard(testId), { query }),
  getAttempts: (testId, query) => api.get(API_ENDPOINTS.tests.attempts(testId), { query }),
  getAnswersForReview: (testId, attemptId, query) =>
    api.get(API_ENDPOINTS.tests.answers(testId, attemptId), { query }),
  canReattempt: (testId, query) => api.get(API_ENDPOINTS.tests.canReattempt(testId), { query }),
  createTest: (payload) => api.post(API_ENDPOINTS.tests.create, payload),
  abandonTest: (testId, payload) => api.post(API_ENDPOINTS.tests.abandon(testId), payload),
  startTest: (testId, payload) => api.post(API_ENDPOINTS.tests.start(testId), payload),
  submitTest: (testId, payload) => api.post(API_ENDPOINTS.tests.submit(testId), payload),

  // Custom tests
  getCustomTests: (query) => api.get(API_ENDPOINTS.customTests.list, { query }),
  getCustomTestById: (id) => api.get(API_ENDPOINTS.customTests.byId(id)),
  createCustomTest: (payload) => api.post(API_ENDPOINTS.customTests.create, payload),

  // Test series & mega test
  getTestSeries: (query) => api.get(API_ENDPOINTS.testSeries.list, { query }),
  getEnrolledTestSeries: (query) => api.get(API_ENDPOINTS.testSeries.enrolled, { query }),
  getTestSeriesById: (testSeriesId) => api.get(API_ENDPOINTS.testSeries.byId(testSeriesId)),
  getTestSeriesTests: (testSeriesId) => api.get(API_ENDPOINTS.testSeries.tests(testSeriesId)),
  getTestSeriesProgress: (testSeriesId) => api.get(API_ENDPOINTS.testSeries.progress(testSeriesId)),
  enrollTestSeries: (testSeriesId, payload) => api.post(API_ENDPOINTS.testSeries.enroll(testSeriesId), payload),
  getTestSeriesPlanEligibility: () => api.get(API_ENDPOINTS.testSeries.planEligibility),
  registerFreeTestSeriesPlan: (payload) => api.post(API_ENDPOINTS.testSeries.planRegisterFree, payload),
  getMegaTestEligibility: () => api.get(API_ENDPOINTS.megaTest.eligibility),
  registerFreeMegaTest: (payload) => api.post(API_ENDPOINTS.megaTest.registerFree, payload),

  // Legacy test helpers
  getLegacyAvailableTests: (query) => api.get(API_ENDPOINTS.legacyPractice.availableTests, { query }),
  getLegacyTestResult: (id) => api.get(API_ENDPOINTS.legacyPractice.testResult(id)),

  // Exams
  getExams: (query) => api.get(API_ENDPOINTS.exams.list, { query }),
  estimateExamAttempt: (payload) => api.post(API_ENDPOINTS.exams.estimateAttempt, payload),
  getExamAttempt: (examId, paperId) => api.get(API_ENDPOINTS.exams.attempt(examId, paperId)),
  getExamMeta: (examId) => api.get(API_ENDPOINTS.exams.meta(examId)),
  getExamLiveStats: (examId) => api.get(API_ENDPOINTS.exams.liveStats(examId)),
  getExamQuestions: (examId, paperId, query) => api.get(API_ENDPOINTS.exams.questions(examId, paperId), { query }),
  getExamSolutions: (examId, paperId, query) => api.get(API_ENDPOINTS.exams.solutions(examId, paperId), { query }),
  syncExamAttempt: (payload) => api.post(API_ENDPOINTS.exams.syncAttempt, payload),
  submitExamAttempt: (payload) => api.post(API_ENDPOINTS.exams.submitAttempt, payload),
};
