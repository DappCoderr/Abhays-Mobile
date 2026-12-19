import axios from 'axios';
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config';

export class ApiError extends Error {
  constructor(message, { status, code, errorCode, errors, data } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code || errorCode || null;
    this.errorCode = errorCode || code || null;
    this.errors = errors || null;
    this.data = data;
  }
}

let tokenGetter = async () => null;
let courseIdGetter = () => null;
let languageGetter = () => null;
let onUnauthorized = null;
let unauthorizedInFlight = false;

/**
 * Wired up by AuthProvider and AppProvider so every Axios request automatically
 * attaches `Authorization`, numeric `x-course-id`, and `x-language`.
 */
export function configureClient({ getToken, getCourseId, getLanguage, onUnauthorized: handler } = {}) {
  if (getToken) tokenGetter = getToken;
  if (getCourseId) courseIdGetter = getCourseId;
  if (getLanguage) languageGetter = getLanguage;
  if (handler) onUnauthorized = handler;
}

/** Reset internal client hooks (useful for tests). */
export function resetClientConfig() {
  tokenGetter = async () => null;
  courseIdGetter = () => null;
  languageGetter = () => null;
  onUnauthorized = null;
  unauthorizedInFlight = false;
}

function cleanParams(query) {
  if (!query) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

function parsePositiveInt(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function normalizeSuccessResponse(response) {
  const raw = response?.data;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return {
      success: raw.success ?? true,
      data: raw.data !== undefined ? raw.data : raw,
      message: raw.message ?? null,
      status: response.status,
      pagination: raw.pagination ?? null,
    };
  }
  return {
    success: true,
    data: raw ?? null,
    message: null,
    status: response?.status ?? 200,
    pagination: null,
  };
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    Accept: 'application/json',
  },
});

function setHeader(headers, key, value) {
  if (!headers) return;
  if (typeof headers.set === 'function') {
    headers.set(key, value);
  } else {
    headers[key] = value;
  }
}

function getHeader(headers, key) {
  if (!headers) return undefined;
  if (typeof headers.get === 'function') {
    return headers.get(key) ?? headers.get(key.toLowerCase());
  }
  return headers[key] ?? headers[key.toLowerCase()];
}

function deleteHeader(headers, key) {
  if (!headers) return;
  if (typeof headers.delete === 'function') {
    headers.delete(key);
  } else {
    delete headers[key];
    delete headers[key.toLowerCase()];
  }
}

apiClient.interceptors.request.use(async (config) => {
  // Never leave a boolean `auth` property on Axios config: Axios's resolveConfig
  // treats any truthy `config.auth` as HTTP Basic Auth and overwrites `Authorization` with `Basic Og==`.
  if (typeof config.auth === 'boolean') {
    if (config.auth === false) config.skipAuth = true;
    delete config.auth;
  }

  const nextHeaders = config.headers || {};
  const isFormData = typeof FormData !== 'undefined' && config.data instanceof FormData;

  if (isFormData) {
    setHeader(nextHeaders, 'Content-Type', 'multipart/form-data');
    config.transformRequest = [(data) => data];
  } else if (config.data !== undefined && !getHeader(nextHeaders, 'Content-Type')) {
    setHeader(nextHeaders, 'Content-Type', 'application/json');
  }

  if (config.skipAuth !== true && !getHeader(nextHeaders, 'Authorization')) {
    const rawToken = await tokenGetter();
    const token = rawToken ? String(rawToken).trim() : '';
    if (token) {
      setHeader(nextHeaders, 'Authorization', `Bearer ${token}`);
    }
  }

  const courseId = parsePositiveInt(courseIdGetter?.());
  if (courseId !== null && !getHeader(nextHeaders, 'x-course-id')) {
    setHeader(nextHeaders, 'x-course-id', String(courseId));
  }

  const language = languageGetter?.();
  if ((language === 'en' || language === 'hi') && !getHeader(nextHeaders, 'x-language')) {
    setHeader(nextHeaders, 'x-language', language);
  }

  config.headers = nextHeaders;
  return config;
});

apiClient.interceptors.response.use(
  (response) => normalizeSuccessResponse(response),
  async (error) => {
    if (axios.isCancel?.(error) || error?.code === 'ERR_CANCELED') {
      return Promise.reject(new ApiError('The request was cancelled.', { code: 'CANCELED' }));
    }

    if (error?.code === 'ECONNABORTED' || String(error?.message || '').toLowerCase().includes('timeout')) {
      return Promise.reject(
        new ApiError('The request timed out. Check your connection and try again.', { code: 'TIMEOUT' })
      );
    }

    const res = error?.response;
    if (!res) {
      return Promise.reject(
        new ApiError('Could not reach the server. Check your internet connection.', { code: 'NETWORK' })
      );
    }

    const payload = res.data;
    const errors = payload?.errors ?? null;
    const errorCode =
      errors?.errorCode ||
      payload?.errorCode ||
      payload?.code ||
      (Array.isArray(errors) ? errors[0]?.errorCode || errors[0]?.code : null) ||
      null;

    const detail = Array.isArray(errors) ? errors[0]?.message : errors?.message;
    const isServerError = res.status >= 500;
    const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
    const baseMsg = isServerError && !isDev
      ? 'Something went wrong on our server. Please try again shortly.'
      : (payload?.message || payload?.error || detail || `Request failed (${res.status})`);
    const message =
      !isServerError && detail && detail !== baseMsg && /validation/i.test(baseMsg)
        ? `${baseMsg}: ${detail}`
        : baseMsg;

    const apiError = new ApiError(message, {
      status: res.status,
      code: errorCode,
      errorCode,
      errors,
      data: payload,
    });

    if (res.status === 401 && error?.config?.skipAuth !== true && error?.config?.auth !== false && onUnauthorized && !unauthorizedInFlight) {
      const sentAuth = getHeader(error?.config?.headers, 'Authorization');
      const liveToken = await Promise.resolve(tokenGetter?.()).catch(() => null);
      const expectedAuth = liveToken ? `Bearer ${String(liveToken).trim()}` : null;

      // Only invalidate the session if this 401 actually rejected the current active token
      if (sentAuth && expectedAuth && sentAuth === expectedAuth) {
        unauthorizedInFlight = true;
        Promise.resolve(onUnauthorized(apiError)).finally(() => {
          unauthorizedInFlight = false;
        });
      }
    }

    return Promise.reject(apiError);
  }
);

/**
 * Unified request helper backed by `apiClient`.
 * Normalized successful responses match `{ success, data, message, status, pagination }`.
 */
export function request(
  path,
  { method = 'GET', body, query, auth = true, headers = {}, signal, timeout, responseType } = {}
) {
  return apiClient.request({
    url: path,
    method,
    data: body,
    params: cleanParams(query),
    skipAuth: auth === false,
    headers,
    signal,
    ...(timeout !== undefined ? { timeout } : {}),
    ...(responseType !== undefined ? { responseType } : {}),
  });
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  patch: (path, body, opts) => request(path, { ...opts, method: 'PATCH', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  del: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
};
