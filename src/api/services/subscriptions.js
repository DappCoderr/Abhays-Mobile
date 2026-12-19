import { api } from '../client';
import { API_ENDPOINTS } from '../config';

export const subscriptionsApi = {
  getStatus: () => api.get(API_ENDPOINTS.subscriptions.status),
  getPlans: (query) => api.get(API_ENDPOINTS.subscriptions.plans, { query }),
  getPublicPlans: (query) => api.get(API_ENDPOINTS.subscriptions.publicPlans, { query, auth: false }),

  getPaymentHistory: (query) => api.get(API_ENDPOINTS.payments.history, { query }),
  createOrder: (payload) => api.post(API_ENDPOINTS.payments.createOrder, payload),
  verifyPayment: (payload) => api.post(API_ENDPOINTS.payments.verify, payload),
  validateCoupon: (payload) => api.post(API_ENDPOINTS.payments.validateCoupon, payload),
  cancelPayment: (payload) => api.post(API_ENDPOINTS.payments.cancel, payload),
  reconcileOrder: (payload) => api.post(API_ENDPOINTS.payments.reconcile, payload),
  confirmPending: (payload) => api.post(API_ENDPOINTS.payments.confirmPending, payload, { auth: false }),
};
