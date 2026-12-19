import { profileApi } from '../api/services/profile';
import { useApiMutation, useScopedQuery } from './useApi';

export function useProfile(options = {}) {
  return useScopedQuery(() => profileApi.getProfile(), null, {
    scopeCourseParam: false,
    ...options,
  });
}

export function useProfileStats(options = {}) {
  return useScopedQuery(() => profileApi.getStats(), null, {
    scopeCourseParam: false,
    ...options,
  });
}

export function useProfileSubscriptionStatus(options = {}) {
  return useScopedQuery(() => profileApi.getSubscriptionStatus(), null, {
    scopeCourseParam: false,
    ...options,
  });
}

export function useProfileSubscriptions(options = {}) {
  return useScopedQuery(() => profileApi.getSubscriptions(), null, {
    scopeCourseParam: false,
    ...options,
  });
}

export function useUpdateProfile(options = {}) {
  return useApiMutation((payload) => profileApi.updateProfile(payload), options);
}

export function useUploadProfileImage(options = {}) {
  return useApiMutation((formData) => profileApi.uploadImage(formData), options);
}

export function useDeleteProfileImage(options = {}) {
  return useApiMutation(() => profileApi.deleteImage(), options);
}

export function useChangePassword(options = {}) {
  return useApiMutation((payload) => profileApi.changePassword(payload), options);
}
