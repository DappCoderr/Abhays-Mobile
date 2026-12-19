import { subscriptionsApi } from '../api/services/subscriptions';
import { useApiMutation, useScopedQuery } from './useApi';

export const useSubscriptionStatus = (options) =>
  useScopedQuery(() => subscriptionsApi.getStatus(), undefined, options);

export const useSubscriptionPlans = (query, options) =>
  useScopedQuery(
    async (q, ctx) => {
      const scoped = { ...(ctx.courseId ? { course_id: ctx.courseId } : {}), ...(q || {}) };
      try {
        const res = await subscriptionsApi.getPlans(scoped);
        const list = res?.data?.plans || res?.data || [];
        if (Array.isArray(list) && list.length) return res;
      } catch {}
      return subscriptionsApi.getPublicPlans(scoped);
    },
    query,
    options
  );

export const usePaymentHistory = (query, options) =>
  useScopedQuery(subscriptionsApi.getPaymentHistory, query, options);

export const useValidateCoupon = (options) => useApiMutation(subscriptionsApi.validateCoupon, options);
export const useCreatePaymentOrder = (options) => useApiMutation(subscriptionsApi.createOrder, options);
export const useVerifyPayment = (options) => useApiMutation(subscriptionsApi.verifyPayment, options);
export const useCancelPayment = (options) => useApiMutation(subscriptionsApi.cancelPayment, options);
export const useReconcilePayment = (options) => useApiMutation(subscriptionsApi.reconcileOrder, options);
