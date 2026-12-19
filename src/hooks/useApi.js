import { useCallback, useEffect, useRef, useState } from 'react';
import { withCourseQuery } from '../api/helpers';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';

const defaultTransform = (res) => (res && typeof res === 'object' && 'data' in res ? res.data : res);

/**
 * Shared context dependency hook returning the active `studentId`, `courseId`,
 * `language`, and a stable `deps` tuple so domain queries auto-refresh on change.
 */
export function useAppContextDeps() {
  const app = useApp();
  const auth = useAuth();
  const studentId = auth?.student?.id ?? null;
  const courseId = app?.courseId ?? null;
  const language = app?.language ?? null;
  return { studentId, courseId, language, deps: [studentId, courseId, language] };
}

/**
 * Reusable query hook for Axios service calls.
 * Handles loading, typed ApiError state, 403 errorCode extraction, cancellation, and stale-data reset.
 */
export function useApiQuery(fetcher, deps = [], options = {}) {
  const {
    enabled = true,
    initialData = null,
    keepPreviousData = false,
    transform = defaultTransform,
    onSuccess,
    onError,
  } = options;

  const [data, setData] = useState(initialData);
  const [pagination, setPagination] = useState(null);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState(null);
  const [errorCode, setErrorCode] = useState(null);

  const mountedRef = useRef(true);
  const reqIdRef = useRef(0);
  const fetcherRef = useRef(fetcher);
  const initialDataRef = useRef(initialData);
  const transformRef = useRef(transform);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);

  fetcherRef.current = fetcher;
  initialDataRef.current = initialData;
  transformRef.current = transform;
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const execute = useCallback(async (signal, { reset = false } = {}) => {
    const reqId = ++reqIdRef.current;
    if (mountedRef.current) {
      if (reset) {
        setData(initialDataRef.current);
        setPagination(null);
        setMessage(null);
      }
      setLoading(true);
      setError(null);
      setErrorCode(null);
    }
    try {
      const res = await fetcherRef.current(signal);
      if (!mountedRef.current || reqId !== reqIdRef.current) return null;
      const nextData = transformRef.current ? transformRef.current(res) : res;
      setData(nextData);
      setPagination(res?.pagination ?? null);
      setMessage(res?.message ?? null);
      onSuccessRef.current?.(nextData, res);
      return nextData;
    } catch (err) {
      if (err?.code === 'CANCELED') return null;
      if (!mountedRef.current || reqId !== reqIdRef.current) return null;
      setError(err?.message || 'Request failed');
      setErrorCode(err?.errorCode || err?.code || null);
      onErrorRef.current?.(err);
      return null;
    } finally {
      if (mountedRef.current && reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      if (!keepPreviousData) {
        setData(initialDataRef.current);
        setPagination(null);
        setMessage(null);
      }
      setLoading(false);
      return undefined;
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    execute(controller?.signal, { reset: !keepPreviousData });
    return () => {
      controller?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, keepPreviousData, execute, ...deps]);

  const refetch = useCallback(() => execute(), [execute]);

  return {
    data,
    pagination,
    message,
    loading,
    error,
    errorCode,
    refetch,
    setData,
  };
}

/**
 * Convenience wrapper around `useApiQuery` that automatically binds `[studentId, courseId, language]`
 * dependencies and optionally injects `courseId` into `query`.
 */
export function useScopedQuery(fetcher, query, options = {}) {
  const { scopeCourseParam = false, extraDeps = [], ...queryOptions } = options;
  const ctx = useAppContextDeps();
  const effectiveQuery = scopeCourseParam ? withCourseQuery(query, ctx.courseId) : query;

  return useApiQuery(
    (signal) => fetcher(effectiveQuery, ctx, signal),
    [JSON.stringify(effectiveQuery || {}), ...ctx.deps, ...extraDeps],
    queryOptions
  );
}

/**
 * Reusable mutation hook for POST/PUT/PATCH/DELETE API calls.
 */
export function useApiMutation(mutator, options = {}) {
  const {
    transform = defaultTransform,
    onSuccess,
    onError,
    throwOnError = false,
  } = options;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [errorCode, setErrorCode] = useState(null);

  const mountedRef = useRef(true);
  const mutatorRef = useRef(mutator);
  const transformRef = useRef(transform);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);

  mutatorRef.current = mutator;
  transformRef.current = transform;
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setErrorCode(null);
  }, []);

  const mutate = useCallback(async (...args) => {
    if (mountedRef.current) {
      setLoading(true);
      setError(null);
      setErrorCode(null);
    }
    try {
      const res = await mutatorRef.current(...args);
      const nextData = transformRef.current ? transformRef.current(res) : res;
      if (mountedRef.current) setData(nextData);
      onSuccessRef.current?.(nextData, res);
      return { ok: true, data: nextData, raw: res };
    } catch (err) {
      const msg = err?.message || 'Request failed';
      const code = err?.errorCode || err?.code || null;
      if (mountedRef.current) {
        setError(msg);
        setErrorCode(code);
      }
      onErrorRef.current?.(err);
      if (throwOnError) throw err;
      return { ok: false, error: msg, errorCode: code, status: err?.status, rawError: err };
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [throwOnError]);

  return {
    mutate,
    data,
    loading,
    error,
    errorCode,
    reset,
  };
}
