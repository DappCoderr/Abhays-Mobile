import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AxiosError } from 'axios';
import { api, apiClient, configureClient, resetClientConfig, ApiError } from '../src/api/client';
import { API_BASE_URL, normalizeApiBaseUrl } from '../src/api/config';
import { AppProvider, useApp } from '../src/context/AppContext';

jest.mock('@react-native-async-storage/async-storage', () => {
  const mem = {};
  return {
    __mem: mem,
    setItem: async (k, v) => { mem[k] = v; },
    getItem: async (k) => (k in mem ? mem[k] : null),
    removeItem: async (k) => { delete mem[k]; },
  };
});

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ student: { id: 10, name: 'Test', course_id: 5, medium: 'en' } }),
}));

beforeEach(() => {
  resetClientConfig();
});

describe('API config & Axios client', () => {
  it('normalizes base URLs without duplicating /api/v1', () => {
    expect(normalizeApiBaseUrl('https://dev-v2.theabhyas.com/backend-server/api/v1')).toBe(
      'https://dev-v2.theabhyas.com/backend-server/api/v1'
    );
    expect(normalizeApiBaseUrl('http://localhost:5000/api/v1/')).toBe('http://localhost:5000/api/v1');
    expect(normalizeApiBaseUrl('https://theabhyas.com')).toBe('https://theabhyas.com/api/v1');
    expect(API_BASE_URL).toContain('/api/v1');
  });

  it('injects Authorization, numeric x-course-id, and x-language headers and normalizes envelope', async () => {
    let captured;
    apiClient.defaults.adapter = async (config) => {
      captured = config;
      return {
        status: 200,
        headers: {},
        config,
        data: { success: true, data: { items: [1, 2] }, message: 'ok', pagination: { total: 2 } },
      };
    };

    configureClient({
      getToken: async () => 'jwt-abc',
      getCourseId: () => 4,
      getLanguage: () => 'hi',
    });

    const res = await api.get('/student/tests', { query: { page: 1, empty: '' } });
    const headers = captured.headers.toJSON ? captured.headers.toJSON() : captured.headers;

    expect(headers.Authorization).toBe('Bearer jwt-abc');
    expect(captured.auth).toBeUndefined();
    expect(headers['x-course-id']).toBe('4');
    expect(headers['x-language']).toBe('hi');
    expect(captured.params).toEqual({ page: 1 });
    expect(res).toEqual({
      success: true,
      data: { items: [1, 2] },
      message: 'ok',
      status: 200,
      pagination: { total: 2 },
    });
  });

  it('omits x-course-id for non-numeric values and omits Authorization when auth=false', async () => {
    let captured;
    apiClient.defaults.adapter = async (config) => {
      captured = config;
      return { status: 200, headers: {}, config, data: { success: true, data: {} } };
    };

    configureClient({
      getToken: async () => 'jwt-abc',
      getCourseId: () => 'RAS',
      getLanguage: () => 'en',
    });

    await api.post('/student/auth/send-otp', { phone: '+919876543210' }, { auth: false });
    const headers = captured.headers.toJSON ? captured.headers.toJSON() : captured.headers;

    expect(headers.Authorization).toBeUndefined();
    expect(headers['x-course-id']).toBeUndefined();
    expect(headers['x-language']).toBe('en');
  });

  it('extracts 403 errorCode and calls onUnauthorized on 401', async () => {
    const onUnauthorized = jest.fn();
    configureClient({ getToken: async () => 'jwt-abc', onUnauthorized });

    apiClient.defaults.adapter = async (config) => {
      const response = {
        status: 403,
        headers: {},
        config,
        data: { success: false, message: 'Upgrade required', errors: { errorCode: 'NO_SUBSCRIPTION' } },
      };
      throw new AxiosError('Request failed with status code 403', 'ERR_BAD_REQUEST', config, null, response);
    };

    await expect(api.get('/student/pyq/unified/questions')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      errorCode: 'NO_SUBSCRIPTION',
      message: 'Upgrade required',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();

    apiClient.defaults.adapter = async (config) => {
      const response = {
        status: 401,
        headers: {},
        config,
        data: { success: false, message: 'Session expired' },
      };
      throw new AxiosError('Request failed with status code 401', 'ERR_BAD_REQUEST', config, null, response);
    };

    await expect(api.get('/student/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onUnauthorized.mock.calls[0][0]).toMatchObject({ status: 401, message: 'Session expired' });

    // A 401 on an unauthenticated / stale-token request does not wipe a newer active session
    onUnauthorized.mockClear();
    await expect(api.get('/student/courses', { headers: { Authorization: 'Bearer older-jwt' } })).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('syncs AppContext courseId and language into Axios headers', async () => {
    let captured;
    apiClient.defaults.adapter = async (config) => {
      captured = config;
      return { status: 200, headers: {}, config, data: { success: true, data: {} } };
    };

    let ctx;
    function Probe() {
      ctx = useApp();
      return null;
    }

    act(() => {
      TestRenderer.create(
        <AppProvider>
          <Probe />
        </AppProvider>
      );
    });
    await act(async () => { await Promise.resolve(); });

    expect(ctx.courseId).toBe(5);
    expect(ctx.language).toBe('en');

    await act(async () => { await ctx.setCourse({ id: 9, name: 'UPSC' }); });
    await act(async () => { await ctx.setLanguage('hi'); });

    await api.get('/student/dashboard/init');
    const headers = captured.headers.toJSON ? captured.headers.toJSON() : captured.headers;
    expect(headers['x-course-id']).toBe('9');
    expect(headers['x-language']).toBe('hi');
  });

  it('preserves Authorization Bearer token through Axios config (does not trigger Axios Basic auth overwrite)', async () => {
    let seenConfig;
    apiClient.defaults.adapter = async (config) => {
      seenConfig = config;
      return { status: 200, headers: {}, config, data: { success: true, data: {} } };
    };

    configureClient({ getToken: async () => 'jwt-live-token', getCourseId: () => 2, getLanguage: () => 'en' });
    await api.get('/student/courses');
    expect(seenConfig.auth).toBeUndefined();
    expect(seenConfig.headers.get('Authorization')).toBe('Bearer jwt-live-token');

    await apiClient.request({ url: '/student/courses', method: 'GET', auth: true, headers: {} });
    expect(seenConfig.auth).toBeUndefined();
    expect(seenConfig.headers.get('Authorization')).toBe('Bearer jwt-live-token');
  });
});
