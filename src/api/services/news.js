import { api } from '../client';
import { API_BASE_URL, API_ENDPOINTS } from '../config';

const reqOpts = (query, opts) => ({ query, ...(opts?.signal ? { signal: opts.signal } : {}) });

export const newsApi = {
  getFeed: (query, opts) => api.get(API_ENDPOINTS.news.list, reqOpts(query, opts)),
  getBookmarks: (query, opts) => api.get(API_ENDPOINTS.news.bookmarks, reqOpts(query, opts)),
  getCategories: (opts) => api.get(API_ENDPOINTS.news.categories, opts?.signal ? { signal: opts.signal } : undefined),
  getTrending: (query, opts) => api.get(API_ENDPOINTS.news.trending, reqOpts(query, opts)),
  getByDate: (query, opts) => api.get(API_ENDPOINTS.news.byDate, reqOpts(query, opts)),
  getById: (blogId, opts) => api.get(API_ENDPOINTS.news.byId(blogId), opts?.signal ? { signal: opts.signal } : undefined),
  toggleBookmark: (id, payload) => api.post(API_ENDPOINTS.news.toggleBookmark(id), payload),

  getCurrentAffairs: (query, opts) => api.get(API_ENDPOINTS.currentAffairs.list, reqOpts(query, opts)),
  recordCurrentAffairsRead: (id, payload) => api.post(API_ENDPOINTS.currentAffairs.recordRead(id), payload),
  downloadCurrentAffairsFile: (id) =>
    api.get(API_ENDPOINTS.currentAffairs.file(id), { responseType: 'arraybuffer' }),
  getCurrentAffairsFileUrl: (id) => `${API_BASE_URL}${API_ENDPOINTS.currentAffairs.file(id)}`,
};
