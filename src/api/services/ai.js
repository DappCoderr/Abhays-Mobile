import { api } from '../client';
import { AI_REQUEST_TIMEOUT_MS, API_ENDPOINTS } from '../config';

export const aiApi = {
  // Mains answer OCR & evaluation
  extractText: (formData) =>
    api.post(API_ENDPOINTS.aiAnswers.extractText, formData, { timeout: AI_REQUEST_TIMEOUT_MS }),
  extractTextMulti: (formData) =>
    api.post(API_ENDPOINTS.aiAnswers.extractTextMulti, formData, { timeout: AI_REQUEST_TIMEOUT_MS }),
  evaluateAnswer: (formData) =>
    api.post(API_ENDPOINTS.aiAnswers.evaluate, formData, { timeout: AI_REQUEST_TIMEOUT_MS }),
  getEvaluations: (query) => api.get(API_ENDPOINTS.aiAnswers.evaluations, { query }),
  getEvaluationById: (id) => api.get(API_ENDPOINTS.aiAnswers.evaluationById(id)),
  getEvaluationStats: () => api.get(API_ENDPOINTS.aiAnswers.stats),
  getMySummary: () => api.get(API_ENDPOINTS.aiAnswers.mySummary),

  // News MCQs
  generateNewsMcqs: (payload) =>
    api.post(API_ENDPOINTS.aiQuestions.generateFromNews, payload, { timeout: AI_REQUEST_TIMEOUT_MS }),

  // AI Chat
  getChatSuggestions: (query, opts) => api.get(API_ENDPOINTS.aiChat.suggestions, { query, ...(opts?.signal ? { signal: opts.signal } : {}) }),
  createChatSession: (payload) => api.post(API_ENDPOINTS.aiChat.sessions, payload),
  askChatbotStream: (payload, { requestId, onProgress } = {}) =>
    api.post(API_ENDPOINTS.aiChat.askStream, payload, {
      timeout: AI_REQUEST_TIMEOUT_MS,
      responseType: 'text',
      headers: requestId ? { 'x-request-id': requestId } : {},
      ...(typeof onProgress === 'function'
        ? {
            onDownloadProgress: (progressEvent) => {
              const txt = progressEvent?.event?.target?.responseText;
              if (typeof txt === 'string') onProgress(txt);
            },
          }
        : {}),
    }),
  askChatbotImage: (payload) =>
    api.post(API_ENDPOINTS.aiChat.image, payload, { timeout: AI_REQUEST_TIMEOUT_MS }),

  // UI Translation (/api/v1/ai/translate)
  translateTexts: ({ texts, source = 'en', target = 'hi' }) =>
    api.post(API_ENDPOINTS.ai.translate, { texts, source, target }, { timeout: AI_REQUEST_TIMEOUT_MS }),
};
