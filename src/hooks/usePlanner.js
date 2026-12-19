import { plannerApi } from '../api/services/planner';
import { useApiMutation, useScopedQuery } from './useApi';

export const usePlanners = (query, options) => useScopedQuery(plannerApi.getPlanners, query, options);
export const useActivePlanner = (query, options) => useScopedQuery(plannerApi.getActive, query, options);
export const usePlannerStats = (query, options) => useScopedQuery(plannerApi.getStats, query, options);

export const usePlannerSchedules = (plannerId, query, options = {}) =>
  useScopedQuery((q) => plannerApi.getSchedules(plannerId, q), query, {
    ...options,
    extraDeps: [plannerId],
    enabled: (options.enabled ?? true) && Boolean(plannerId),
  });

export const useGoals = (query, options) => useScopedQuery(plannerApi.getGoals, query, options);
export const useDailyGoals = (query, options) => useScopedQuery(plannerApi.getDailyGoals, query, options);

export const useGenerateAiPlan = (options) => useApiMutation(plannerApi.generatePlanner, options);
export const useRegeneratePlanner = (options) =>
  useApiMutation(({ plannerId, payload }) => plannerApi.regeneratePlanner(plannerId, payload), options);
export const useCreateSchedule = (options) => useApiMutation(plannerApi.createSchedule, options);

export const useCompleteScheduleItem = (options) =>
  useApiMutation(({ scheduleId, payload }) => plannerApi.completeItem(scheduleId, payload), options);

export const useEditPlannerItem = (options) =>
  useApiMutation(({ scheduleId, payload }) => plannerApi.editItem(scheduleId, payload), options);

export const useDeleteSchedule = (options) => useApiMutation(plannerApi.deleteSchedule, options);
export const useReorderSchedules = (options) => useApiMutation(plannerApi.reorderActive, options);
export const useCreateGoal = (options) => useApiMutation(plannerApi.createGoal, options);

export const useUpdateGoalProgress = (options) =>
  useApiMutation(({ goalId, payload }) => plannerApi.updateGoalProgress(goalId, payload), options);
