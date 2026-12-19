import { contentApi } from '../api/services/content';
import { useApiMutation, useScopedQuery } from './useApi';

export const useNotes = (query, options) => useScopedQuery(contentApi.getNotes, query, options);
export const useCreateNote = (options) => useApiMutation(contentApi.createNote, options);

export const useUpdateNote = (options) =>
  useApiMutation(({ noteId, payload }) => contentApi.updateNote(noteId, payload), options);

export const useDeleteNote = (options) => useApiMutation(contentApi.deleteNote, options);
export const useStudyMaterialSubjects = (query, options) =>
  useScopedQuery(contentApi.getStudyMaterialSubjects, query, options);
export const useShorts = (query, options) => useScopedQuery(contentApi.getShorts, query, options);
export const useTestimonials = (query, options) =>
  useScopedQuery(contentApi.getFeaturedTestimonials, query, options);
export const useAiChatSuggestions = (query, options) =>
  useScopedQuery(contentApi.getAiChatSuggestions, query, options);
