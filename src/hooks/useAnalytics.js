import { analyticsApi } from '../api/services/analytics';
import { useScopedQuery } from './useApi';

export const usePerformanceAnalytics = (query, options) => useScopedQuery(analyticsApi.getPerformance, query, options);
export const useSubjectAnalytics = (query, options) => useScopedQuery(analyticsApi.getSubjectWise, query, options);
export const useTopicAnalytics = (query, options) => useScopedQuery(analyticsApi.getTopicWise, query, options);
export const useWeeklyActivity = (query, options) => useScopedQuery(analyticsApi.getWeeklyActivity, query, options);
export const useProgressAnalytics = (query, options) => useScopedQuery(analyticsApi.getProgress, query, options);
export const usePastTrends = (query, options) => useScopedQuery(analyticsApi.getPastTrends, query, options);
export const useAnalyticsLeaderboard = (query, options) => useScopedQuery(analyticsApi.getLeaderboard, query, options);
