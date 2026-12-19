import { api } from '../client';
import { API_ENDPOINTS } from '../config';

const reqOpts = (query, opts) => ({ query, ...(opts?.signal ? { signal: opts.signal } : {}) });

export const analyticsApi = {
  getPerformance: (query, opts) => api.get(API_ENDPOINTS.analytics.performance, reqOpts(query, opts)),
  getSubjectWise: (query, opts) => api.get(API_ENDPOINTS.analytics.subjectWise, reqOpts(query, opts)),
  getWeeklyActivity: (query, opts) => api.get(API_ENDPOINTS.analytics.weeklyActivity, reqOpts(query, opts)),
  getProgress: (query, opts) => api.get(API_ENDPOINTS.analytics.progress, reqOpts(query, opts)),
  getTopicWise: (query, opts) => api.get(API_ENDPOINTS.analytics.topicWise, reqOpts(query, opts)),
  getPastTrends: (query, opts) => api.get(API_ENDPOINTS.analytics.pastTrends, reqOpts(query, opts)),
  getLeaderboard: (query, opts) => api.get(API_ENDPOINTS.analytics.leaderboard, reqOpts(query, opts)),
};
