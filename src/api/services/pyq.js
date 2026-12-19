import { api } from '../client';
import { API_ENDPOINTS } from '../config';

const reqOpts = (query, opts) => ({ query, ...(opts?.signal ? { signal: opts.signal } : {}) });

export const pyqApi = {
  getTopics: (query, opts) => api.get(API_ENDPOINTS.pyq.topics, reqOpts(query, opts)),
  getMostRepeated: (query, opts) => api.get(API_ENDPOINTS.pyq.mostRepeated, reqOpts(query, opts)),
  getImportant: (query, opts) => api.get(API_ENDPOINTS.pyq.important, reqOpts(query, opts)),
  getLast5Years: (query, opts) => api.get(API_ENDPOINTS.pyq.last5Years, reqOpts(query, opts)),
  getIncorrect: (query, opts) => api.get(API_ENDPOINTS.pyq.incorrect, reqOpts(query, opts)),
  getByTopic: (topicId, query, opts) => api.get(API_ENDPOINTS.pyq.byTopic(topicId), reqOpts(query, opts)),
  getProgress: (query, opts) => api.get(API_ENDPOINTS.pyq.progress, reqOpts(query, opts)),
  getBookmarks: (query, opts) => api.get(API_ENDPOINTS.pyq.bookmarks, reqOpts(query, opts)),
  getBookmarkStatus: (questionId, opts) => api.get(API_ENDPOINTS.pyq.bookmarkStatus(questionId), opts?.signal ? { signal: opts.signal } : undefined),

  getUnifiedQuestions: (query, opts) => api.get(API_ENDPOINTS.pyq.unifiedQuestions, reqOpts(query, opts)),
  getUnifiedTopics: (query, opts) => api.get(API_ENDPOINTS.pyq.unifiedTopics, reqOpts(query, opts)),
  getUnifiedSubjects: (query, opts) => api.get(API_ENDPOINTS.pyq.unifiedSubjects, reqOpts(query, opts)),
  getUnifiedSuggestions: (query, opts) => api.get(API_ENDPOINTS.pyq.unifiedSuggestions, reqOpts(query, opts)),
  getUnifiedFilters: (query, opts) => api.get(API_ENDPOINTS.pyq.unifiedFilters, reqOpts(query, opts)),

  submitAnswer: (payload) => api.post(API_ENDPOINTS.pyq.submit, payload),
  toggleBookmark: (payload) => api.post(API_ENDPOINTS.pyq.toggleBookmark, payload),
  openSuggestion: (payload) => api.post(API_ENDPOINTS.pyq.openSuggestion, payload),
  translateBatch: (payload) => api.post(API_ENDPOINTS.pyq.translateBatch, payload),

  // Legacy practice & Mains PYQ helpers (/student/new/*)
  getLegacySubjects: (query) => api.get(API_ENDPOINTS.legacyPractice.subjects, { query }),
  getLegacyTopics: (query) => api.get(API_ENDPOINTS.legacyPractice.topics, { query }),
  getLegacyKeywords: (query) => api.get(API_ENDPOINTS.legacyPractice.keywords, { query }),
  getLegacyQuestions: (query) => api.get(API_ENDPOINTS.legacyPractice.questions, { query }),
  getMainsQuestions: (query) => api.get(API_ENDPOINTS.legacyPractice.questionsMains, { query }),
  getQuickPracticeSet: (query) => api.get(API_ENDPOINTS.legacyPractice.quickPracticeSet, { query }),
  getMyProgress: (query) => api.get(API_ENDPOINTS.legacyPractice.myProgress, { query }),
  getErrorNotesQuestions: (query) => api.get(API_ENDPOINTS.legacyPractice.errorNotesQuestions, { query }),
  getAccuracyOfSubjects: (query) => api.get(API_ENDPOINTS.legacyPractice.accuracyOfSubjects, { query }),
  updateErrorNotes: (payload) => api.put(API_ENDPOINTS.legacyPractice.updateErrorNotes, payload),
};
