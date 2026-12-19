import { api } from '../client';
import { API_ENDPOINTS } from '../config';
import { aiApi } from './ai';

export const contentApi = {
  // Notes
  getNotes: (query) => api.get(API_ENDPOINTS.notes.list, { query }),
  getNotesStats: () => api.get(API_ENDPOINTS.notes.stats),
  searchNotes: (query) => api.get(API_ENDPOINTS.notes.search, { query }),
  getNoteById: (noteId) => api.get(API_ENDPOINTS.notes.byId(noteId)),
  createNote: (payload) => api.post(API_ENDPOINTS.notes.list, payload),
  updateNote: (noteId, payload) => api.put(API_ENDPOINTS.notes.byId(noteId), payload),
  toggleFavoriteNote: (noteId) => api.put(API_ENDPOINTS.notes.favorite(noteId)),
  deleteNote: (noteId) => api.del(API_ENDPOINTS.notes.byId(noteId)),

  // Study material
  getStudyMaterialSubjects: (query) => api.get(API_ENDPOINTS.studyMaterial.subjects, { query }),
  getStudyMaterialQuestions: (subjectId, query) =>
    api.get(API_ENDPOINTS.studyMaterial.subjectQuestions(subjectId), { query }),
  getStudyMaterialTopQuestions: (subjectId, query) =>
    api.get(API_ENDPOINTS.studyMaterial.subjectTopQuestions(subjectId), { query }),
  getStudyMaterialTopics: (subjectId, query) =>
    api.get(API_ENDPOINTS.studyMaterial.subjectTopics(subjectId), { query }),

  // Shorts
  getShortExams: () => api.get(API_ENDPOINTS.shorts.exams),
  getShorts: (query) => api.get(API_ENDPOINTS.shorts.list, { query }),
  getShortById: (id) => api.get(API_ENDPOINTS.shorts.byId(id)),
  getShortComments: (id, query) => api.get(API_ENDPOINTS.shorts.comments(id), { query }),
  likeShort: (id) => api.post(API_ENDPOINTS.shorts.like(id)),
  unlikeShort: (id) => api.post(API_ENDPOINTS.shorts.unlike(id)),
  dislikeShort: (id) => api.post(API_ENDPOINTS.shorts.dislike(id)),
  undislikeShort: (id) => api.post(API_ENDPOINTS.shorts.undislike(id)),
  bookmarkShort: (id) => api.post(API_ENDPOINTS.shorts.bookmark(id)),
  addShortComment: (id, payload) => api.post(API_ENDPOINTS.shorts.comments(id), payload),

  // Testimonials
  getFeaturedTestimonials: (query) => api.get(API_ENDPOINTS.testimonials.featured, { query, auth: false }),
  getPublicTestimonials: (query) => api.get(API_ENDPOINTS.testimonials.public, { query, auth: false }),
  submitTestimonial: (payload) => api.post(API_ENDPOINTS.testimonials.submit, payload),

  // AI chat suggestions (delegates to canonical aiApi wrapper)
  getAiChatSuggestions: (query, opts) => aiApi.getChatSuggestions(query, opts),
};
