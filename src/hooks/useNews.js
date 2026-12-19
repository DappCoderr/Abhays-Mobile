import { newsApi } from '../api/services/news';
import { useApiMutation, useScopedQuery } from './useApi';

export const useNewsFeed = (query, options) => useScopedQuery(newsApi.getFeed, query, options);
export const useNewsCategories = (options) => useScopedQuery(() => newsApi.getCategories(), undefined, options);
export const useNewsTrending = (query, options) => useScopedQuery(newsApi.getTrending, query, options);
export const useNewsBookmarks = (query, options) => useScopedQuery(newsApi.getBookmarks, query, options);

export const useNewsArticle = (blogId, options = {}) =>
  useScopedQuery(() => newsApi.getById(blogId), undefined, {
    ...options,
    extraDeps: [blogId],
    enabled: (options.enabled ?? true) && Boolean(blogId),
  });

export const useToggleNewsBookmark = (options) =>
  useApiMutation(({ id, payload }) => newsApi.toggleBookmark(id, payload), options);

export const useCurrentAffairs = (query, options) => useScopedQuery(newsApi.getCurrentAffairs, query, options);

export const useRecordCurrentAffairsRead = (options) =>
  useApiMutation(({ id, payload }) => newsApi.recordCurrentAffairsRead(id, payload), options);
