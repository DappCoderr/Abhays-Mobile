import { testsApi } from '../api/services/tests';
import { useApiMutation, useScopedQuery } from './useApi';

export const useAvailableTests = (query, options) =>
  useScopedQuery(testsApi.getLegacyAvailableTests, { testSource: 1, ...(query || {}) }, { ...options, scopeCourseParam: true });

export const useTests = (query, options) => useScopedQuery(testsApi.getList, query, options);

export const useTestStats = (query, options) =>
  useScopedQuery(testsApi.getStats, { testSource: 1, ...(query || {}) }, { ...options, scopeCourseParam: true });

export const useOngoingTests = (query, options) => useScopedQuery(testsApi.getOngoing, query, options);

export const useTestDetails = (testId, query, options = {}) =>
  useScopedQuery((q) => testsApi.getById(testId, q), query, {
    ...options,
    extraDeps: [testId],
    enabled: (options.enabled ?? true) && Boolean(testId),
  });

export const useTestInstructions = (testId, query, options = {}) =>
  useScopedQuery((q) => testsApi.getInstructions(testId, q), query, {
    ...options,
    extraDeps: [testId],
    enabled: (options.enabled ?? true) && Boolean(testId),
  });

export const useTestQuestions = (testId, query, options = {}) =>
  useScopedQuery((q) => testsApi.getQuestions(testId, q), query, {
    ...options,
    extraDeps: [testId],
    enabled: (options.enabled ?? true) && Boolean(testId),
  });

export const useTestResults = (testId, attemptId, query, options = {}) =>
  useScopedQuery(
    (q) => (attemptId ? testsApi.getAttemptResults(testId, attemptId, q) : testsApi.getResults(testId, q)),
    query,
    {
      ...options,
      extraDeps: [testId, attemptId ?? null],
      enabled: (options.enabled ?? true) && Boolean(testId),
    }
  );

export const useTestAnswers = (testId, attemptId, query, options = {}) =>
  useScopedQuery((q) => testsApi.getAnswersForReview(testId, attemptId, q), query, {
    ...options,
    extraDeps: [testId, attemptId ?? null],
    enabled: (options.enabled ?? true) && Boolean(testId) && Boolean(attemptId),
  });

export const useTestLeaderboard = (testId, query, options = {}) =>
  useScopedQuery((q) => testsApi.getLeaderboard(testId, q), query, {
    ...options,
    extraDeps: [testId],
    enabled: (options.enabled ?? true) && Boolean(testId),
  });

export const useCustomTests = (query, options) =>
  useScopedQuery(testsApi.getCustomTests, query, { ...options, scopeCourseParam: true });
export const useTestSeries = (query, options) => useScopedQuery(testsApi.getTestSeries, query, options);
export const useExams = (query, options) => useScopedQuery(testsApi.getExams, query, options);

export const useStartTest = (options) =>
  useApiMutation(({ testId, payload }) => testsApi.startTest(testId, payload), options);

export const useSubmitTest = (options) =>
  useApiMutation(({ testId, payload }) => testsApi.submitTest(testId, payload), options);

export const useAbandonTest = (options) =>
  useApiMutation(({ testId, payload }) => testsApi.abandonTest(testId, payload), options);

export const useCreateCustomTest = (options) => useApiMutation(testsApi.createCustomTest, options);
export const useCreateTest = (options) => useApiMutation(testsApi.createTest, options);

export const useEnrollTestSeries = (options) =>
  useApiMutation(({ testSeriesId, payload }) => testsApi.enrollTestSeries(testSeriesId, payload), options);
