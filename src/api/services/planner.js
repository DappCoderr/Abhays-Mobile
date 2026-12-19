import { api } from '../client';
import { AI_REQUEST_TIMEOUT_MS, API_ENDPOINTS } from '../config';

export const plannerApi = {
  getPlanners: (query) => api.get(API_ENDPOINTS.planner.list, { query }),
  getStats: (query) => api.get(API_ENDPOINTS.planner.stats, { query }),
  getActive: (query) => api.get(API_ENDPOINTS.planner.active, { query }),
  getProgress: (plannerId) => api.get(API_ENDPOINTS.planner.progress(plannerId)),
  getSchedules: (plannerId, query) => api.get(API_ENDPOINTS.planner.schedules(plannerId), { query }),
  getById: (id) => api.get(API_ENDPOINTS.planner.byId(id)),
  createSchedule: (payload) => api.post(API_ENDPOINTS.planner.createSchedule, payload),
  generateAiPlan: (payload) =>
    api.post(API_ENDPOINTS.planner.generateAiPlan, payload, { timeout: AI_REQUEST_TIMEOUT_MS }),
  generatePlanner: (payload) =>
    api.post(API_ENDPOINTS.planner.generate, payload, { timeout: AI_REQUEST_TIMEOUT_MS }),
  regeneratePlanner: (plannerId, payload) =>
    api.post(API_ENDPOINTS.planner.regenerate(plannerId), payload, { timeout: AI_REQUEST_TIMEOUT_MS }),
  reorderActive: (payload) => api.put(API_ENDPOINTS.planner.reorderActive, payload),
  updateSchedule: (scheduleId, payload) => api.put(API_ENDPOINTS.planner.updateSchedule(scheduleId), payload),
  completeSchedule: (scheduleId, payload) => api.put(API_ENDPOINTS.planner.completeSchedule(scheduleId), payload),
  completeItem: (scheduleId, payload) => api.put(API_ENDPOINTS.planner.completeItem(scheduleId), payload),
  editItem: (scheduleId, payload) => api.put(API_ENDPOINTS.planner.editItem(scheduleId), payload),
  deleteSchedule: (scheduleId) => api.del(API_ENDPOINTS.planner.deleteSchedule(scheduleId)),

  // Goals
  getGoals: (query) => api.get(API_ENDPOINTS.goals.list, { query }),
  getDailyGoals: (query) => api.get(API_ENDPOINTS.goals.daily, { query }),
  getGoalStats: (query) => api.get(API_ENDPOINTS.goals.stats, { query }),
  getDayWiseGoals: (query) => api.get(API_ENDPOINTS.goals.dayWise, { query }),
  saveDayWiseGoals: (payload) => api.post(API_ENDPOINTS.goals.dayWise, payload),
  createGoal: (payload) => api.post(API_ENDPOINTS.goals.list, payload),
  updateGoal: (goalId, payload) => api.put(API_ENDPOINTS.goals.byId(goalId), payload),
  updateGoalProgress: (goalId, payload) => api.put(API_ENDPOINTS.goals.progress(goalId), payload),
  deleteGoal: (goalId) => api.del(API_ENDPOINTS.goals.byId(goalId)),
};
