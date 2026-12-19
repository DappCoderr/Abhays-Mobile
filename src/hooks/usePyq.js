import { pyqApi } from '../api/services/pyq';
import { useApiMutation, useScopedQuery } from './useApi';

const courseOpts = (options) => ({ ...options, scopeCourseParam: true });

export const usePyqFilters = (query, options) =>
  useScopedQuery(pyqApi.getUnifiedFilters, query, courseOpts(options));

export const usePyqSubjects = (query, options) =>
  useScopedQuery(pyqApi.getUnifiedSubjects, query, courseOpts(options));

export const usePyqTopics = (query, options) =>
  useScopedQuery(pyqApi.getUnifiedTopics, query, courseOpts(options));

export const usePyqQuestions = (query, options) =>
  useScopedQuery(pyqApi.getUnifiedQuestions, query, courseOpts(options));

export const usePyqSuggestions = (query, options) =>
  useScopedQuery(pyqApi.getUnifiedSuggestions, query, courseOpts(options));

export const usePyqProgress = (query, options) =>
  useScopedQuery(pyqApi.getProgress, query, options);

export const usePyqBookmarks = (query, options) =>
  useScopedQuery(pyqApi.getBookmarks, query, options);

export const useMainsQuestions = (query, options) =>
  useScopedQuery(pyqApi.getUnifiedQuestions, { qtype: 'mains', ...(query || {}) }, courseOpts(options));

export const useErrorNotes = (query, options) =>
  useScopedQuery(pyqApi.getErrorNotesQuestions, { type: 'pyq', ...(query || {}) }, courseOpts(options));

export const useSubmitPyqAnswer = (options) => useApiMutation(pyqApi.submitAnswer, options);
export const useTogglePyqBookmark = (options) => useApiMutation(pyqApi.toggleBookmark, options);
export const useOpenPyqSuggestion = (options) => useApiMutation(pyqApi.openSuggestion, options);
export const useTranslatePyqBatch = (options) => useApiMutation(pyqApi.translateBatch, options);
export const useUpdateErrorNotes = (options) => useApiMutation(pyqApi.updateErrorNotes, options);
