import { api } from '../client';
import { API_ENDPOINTS } from '../config';

export const profileApi = {
  getProfile: () => api.get(API_ENDPOINTS.profile.get),
  getStats: () => api.get(API_ENDPOINTS.profile.stats),
  getSubscriptionStatus: () => api.get(API_ENDPOINTS.profile.subscriptionStatus),
  getSubscriptions: () => api.get(API_ENDPOINTS.profile.subscriptions),
  updateProfile: (payload) => api.put(API_ENDPOINTS.profile.update, payload),
  uploadImage: (formData) => api.post(API_ENDPOINTS.profile.image, formData),
  deleteImage: () => api.del(API_ENDPOINTS.profile.image),
  changePassword: (payload) => api.put(API_ENDPOINTS.profile.changePassword, payload),
};
