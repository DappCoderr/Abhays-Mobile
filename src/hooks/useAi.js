import { aiApi } from '../api/services/ai';
import { useApiMutation, useScopedQuery } from './useApi';

export const useAiEvaluations = (query, options) => useScopedQuery(aiApi.getEvaluations, query, options);

export const useAiEvaluationDetail = (id, options = {}) =>
  useScopedQuery(() => aiApi.getEvaluationById(id), undefined, {
    ...options,
    extraDeps: [id],
    enabled: (options.enabled ?? true) && Boolean(id),
  });

export const useAiEvaluationStats = (options) => useScopedQuery(() => aiApi.getEvaluationStats(), undefined, options);

export const useExtractAnswerText = (options) =>
  useApiMutation(({ formData, multi }) => (multi ? aiApi.extractTextMulti(formData) : aiApi.extractText(formData)), options);

export const useEvaluateMainsAnswer = (options) => useApiMutation(aiApi.evaluateAnswer, options);
export const useGenerateNewsMcqs = (options) => useApiMutation(aiApi.generateNewsMcqs, options);

export const useAiSuggestions = (query, options) =>
  useScopedQuery(
    (q, ctx) => aiApi.getChatSuggestions({
      ...(ctx.courseId ? { course_id: ctx.courseId } : {}),
      ...(ctx.language ? { language: ctx.language } : {}),
      ...(q || {}),
    }),
    query,
    options
  );

export const useCreateChatSession = (options) => useApiMutation(aiApi.createChatSession, options);

export const useAskChatbot = (options) =>
  useApiMutation(({ payload, requestId, onProgress }) => aiApi.askChatbotStream(payload, { requestId, onProgress }), options);

export const useAskChatbotImage = (options) => useApiMutation(aiApi.askChatbotImage, options);
