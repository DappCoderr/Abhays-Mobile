import { useCallback, useMemo } from 'react';
import { extractList, pickLocalized } from '../api/helpers';
import { dashboardApi } from '../api/services/dashboard';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useApiMutation, useApiQuery, useScopedQuery } from './useApi';

function normalizeCourseList(raw, student) {
  const items = extractList(raw, 'courses');
  const byId = new Map();
  const upsert = (c) => {
    if (!c) return;
    const id = Number(c.id ?? c.course_id ?? c.courseId);
    if (!Number.isInteger(id) || id <= 0) return;
    const prev = byId.get(id) || {};
    byId.set(id, {
      ...prev,
      ...c,
      id,
      name: c.name_en || c.name || c.title || prev.name || `Course ${id}`,
    });
  };

  items.forEach(upsert);
  (student?.subscriptions || []).forEach((sub) => upsert(sub.course || { id: sub.course_id, name: sub.course_name }));
  (student?.ownedCourses || []).forEach(upsert);

  return Array.from(byId.values());
}

export const useDashboardInit = (query, options) => useScopedQuery(dashboardApi.getInit, query, options);
export const useDashboardStats = (query, options) => useScopedQuery(dashboardApi.getStats, query, options);
export const useDashboardQuickAccess = (query, options) => useScopedQuery(dashboardApi.getQuickAccess, query, options);
export const useDashboardSummary = (query, options) => useScopedQuery(dashboardApi.getSummary, query, options);
export const useSelectedCourse = (options) => useScopedQuery(() => dashboardApi.getSelectedCourse(), undefined, options);
export const useSubjects = (query, options) => useScopedQuery(dashboardApi.getSubjects, query, options);
export const useAnnouncements = (query, options) => useScopedQuery(dashboardApi.getAnnouncements, query, options);
export const useCreateSubject = (options) => useApiMutation(dashboardApi.createSubject, options);

export function useCourseSubjects(courseId, options = {}) {
  const app = useApp();
  const targetCourseId = courseId ?? app?.courseId;
  return useApiQuery(
    () => dashboardApi.getCourseSubjects(targetCourseId),
    [targetCourseId, app?.language ?? null],
    { ...options, enabled: (options.enabled ?? true) && Boolean(targetCourseId) }
  );
}

export function useSubjectTopics(subjectId, options = {}) {
  const app = useApp();
  return useApiQuery(
    () => dashboardApi.getSubjectTopics(subjectId),
    [subjectId ?? null, app?.language ?? null],
    { ...options, enabled: (options.enabled ?? true) && Boolean(subjectId) }
  );
}

export function useCourses(query, options = {}) {
  const app = useApp();
  const auth = useAuth();
  const student = auth?.student || null;

  const queryRes = useApiQuery(
    async () => {
      try {
        const res = await dashboardApi.getCourses(query);
        const list = normalizeCourseList(res?.data ?? res, student);
        if (list.length) return { ...res, data: list };
      } catch {}
      const pub = await dashboardApi.getPublicCourses({ limit: 100, ...(query || {}) });
      return { ...pub, data: normalizeCourseList(pub?.data ?? pub, student) };
    },
    [JSON.stringify(query || {}), student?.id ?? null, app?.language ?? null],
    options
  );

  const selectMutation = useApiMutation(async (course) => {
    const id = Number(course?.id ?? course?.course_id ?? course);
    if (Number.isInteger(id) && id > 0) await dashboardApi.selectCourse(id);
    await app?.setCourse?.(course);
    await auth?.refreshProfile?.();
    return course;
  });

  const selectMutate = selectMutation.mutate;
  const selectCourse = useCallback((course) => selectMutate(course), [selectMutate]);

  const courses = useMemo(() => (Array.isArray(queryRes.data) ? queryRes.data : []), [queryRes.data]);
  const activeCourse = useMemo(() => {
    if (app?.courseId) {
      const match = courses.find((c) => Number(c.id) === Number(app.courseId));
      if (match) return match;
    }
    return app?.activeCourse || courses[0] || null;
  }, [courses, app?.courseId, app?.activeCourse]);

  return {
    ...queryRes,
    courses,
    activeCourseId: app?.courseId ?? activeCourse?.id ?? null,
    activeCourseName: pickLocalized(activeCourse?.name_en, activeCourse?.name_hi, app?.language) || activeCourse?.name || app?.course || null,
    activeCourse,
    selectCourse,
    switching: selectMutation.loading,
    switchError: selectMutation.error,
  };
}
