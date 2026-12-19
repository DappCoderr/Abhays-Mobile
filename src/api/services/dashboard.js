import { api } from '../client';
import { API_ENDPOINTS } from '../config';

export const dashboardApi = {
  getInit: (query) => api.get(API_ENDPOINTS.dashboard.init, { query }),
  getStats: (query) => api.get(API_ENDPOINTS.dashboard.stats, { query }),
  getQuickAccess: (query) => api.get(API_ENDPOINTS.dashboard.quickAccess, { query }),
  getSummary: (query) => api.get(API_ENDPOINTS.dashboard.summary, { query }),
  getSubscriptionStatus: () => api.get(API_ENDPOINTS.dashboard.subscriptionStatus),

  getPublicCourses: (query = { limit: 100 }) => api.get(API_ENDPOINTS.courses.publicList, { query }),
  getCourses: (query) => api.get(API_ENDPOINTS.courses.list, { query }),
  getSelectedCourse: () => api.get(API_ENDPOINTS.courses.selected),
  selectCourse: (courseId) => api.post(API_ENDPOINTS.courses.select, { course_id: Number(courseId) }),
  getCourseById: (courseId) => api.get(API_ENDPOINTS.courses.byId(courseId)),
  getCourseHierarchy: (courseId) => api.get(API_ENDPOINTS.courses.hierarchy(courseId)),
  getCourseSubjects: (courseId) => api.get(API_ENDPOINTS.courses.subjects(courseId)),
  getSubjectTopics: (subjectId) => api.get(API_ENDPOINTS.courses.subjectTopics(subjectId)),

  getSubjects: (query) => api.get(API_ENDPOINTS.subjects.list, { query }),
  getSubjectTopicsAll: (query) => api.get(API_ENDPOINTS.subjects.topics, { query }),
  createSubject: (payload) => api.post(API_ENDPOINTS.subjects.create, payload),

  getAnnouncements: (query) => api.get(API_ENDPOINTS.content.announcements, { query }),
  getReadingHistory: (query) => api.get(API_ENDPOINTS.content.readingHistory, { query }),
};
