import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AxiosError } from 'axios';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { apiClient, resetClientConfig } from '../src/api/client';

jest.mock('expo-secure-store', () => {
  const mem = {};
  return {
    __mem: mem,
    setItemAsync: async (k, v) => { mem[k] = v; },
    getItemAsync: async (k) => (k in mem ? mem[k] : null),
    deleteItemAsync: async (k) => { delete mem[k]; },
  };
});
jest.mock('@react-native-async-storage/async-storage', () => {
  const mem = {};
  return {
    __mem: mem,
    setItem: async (k, v) => { mem[k] = v; },
    getItem: async (k) => (k in mem ? mem[k] : null),
    removeItem: async (k) => { delete mem[k]; },
  };
});

const SecureStore = require('expo-secure-store');
const AsyncStorage = require('@react-native-async-storage/async-storage');
const wipeDevice = () => {
  for (const m of [SecureStore.__mem, AsyncStorage.__mem]) Object.keys(m).forEach((k) => delete m[k]);
};

let calls = [];
let routes = {};

const jsonRes = (body, status = 200) => ({
  status,
  statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
  headers: {},
  data: body,
});

beforeEach(() => {
  wipeDevice();
  resetClientConfig();
  calls = [];
  apiClient.defaults.adapter = async (config) => {
    const path = String(config.url || '');
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data || null;
    const headers = config.headers?.toJSON ? config.headers.toJSON() : { ...(config.headers || {}) };
    const req = { path, method: String(config.method || 'get').toUpperCase(), body, headers };
    calls.push(req);

    const handler = routes[path];
    const res = handler ? handler(req) : jsonRes({ message: `no route ${path}` }, 404);
    const fullRes = { ...res, config };
    if (fullRes.status >= 400) {
      throw new AxiosError(`Request failed with status code ${fullRes.status}`, 'ERR_BAD_REQUEST', config, null, fullRes);
    }
    return fullRes;
  };
});

let api;
function Probe() {
  api = useAuth();
  return null;
}
const mount = () => {
  let r;
  act(() => { r = TestRenderer.create(<AuthProvider><Probe /></AuthProvider>); });
  return r;
};

const flush = async () => { await act(async () => { await Promise.resolve(); }); };

describe('student auth', () => {
  it('logs an existing student in through send-otp + login/verify-otp with E.164 phone', async () => {
    routes = {
      '/student/auth/send-otp': () => jsonRes({ success: true, data: { isExistingUser: true } }),
      '/student/auth/login/verify-otp': () => jsonRes({ data: { token: 'jwt-123', student: { id: 1, name: 'Shubhendra', course_id: 2 } } }),
      '/student/auth/me': () => jsonRes({ data: { id: 1, name: 'Shubhendra', course_id: 2 } }),
    };
    mount();
    await flush();

    await act(async () => { await api.requestOtp('98765 43210'); });
    expect(calls[0].path).toBe('/student/auth/send-otp');
    expect(calls[0].body).toEqual({ phone: '+919876543210' });
    expect(api.step).toBe('otp');
    expect(api.isExistingUser).toBe(true);

    await act(async () => { await api.verifyOtp('482109'); });
    const login = calls.find((c) => c.path.endsWith('/login/verify-otp'));
    expect(login.body).toEqual({ phone: '+919876543210', otp: '482109', device_type: 'mobile' });
    expect(api.isAuthenticated).toBe(true);
    expect(api.student.name).toBe('Shubhendra');
  });

  it('registers a new student: validate-otp then register/verify-otp with snake_case payload', async () => {
    routes = {
      '/student/auth/send-otp': () => jsonRes({ data: { isNewUser: true } }),
      '/student/auth/register/validate-otp': () => jsonRes({ data: { valid: true } }),
      '/student/auth/register/verify-otp': () => jsonRes({ data: { token: 'jwt-new', student: { id: 2, name: 'Asha', course_id: 3 } } }),
      '/student/auth/me': () => jsonRes({ data: { id: 2, name: 'Asha', course_id: 3 } }),
    };
    mount();
    await flush();

    await act(async () => { await api.requestOtp('9000000001'); });
    expect(api.isExistingUser).toBe(false);

    await act(async () => { await api.verifyOtp('112233'); });
    expect(calls.some((c) => c.path.endsWith('/register/validate-otp'))).toBe(true);
    expect(api.step).toBe('register');
    expect(api.isAuthenticated).toBe(false);

    await act(async () => {
      await api.completeRegistration({ name: 'Asha', courseId: 3, planId: 1, whatsappOptin: true });
    });
    const reg = calls.find((c) => c.path.endsWith('/register/verify-otp'));
    expect(reg.body).toEqual({
      phone: '+919000000001',
      otp: '112233',
      name: 'Asha',
      device_type: 'mobile',
      course_id: 3,
      plan_id: 1,
      whatsapp_optin: true,
    });
    expect(api.isAuthenticated).toBe(true);
  });

  it('sends the bearer token on /me and clears the session on logout', async () => {
    routes = {
      '/student/auth/send-otp': () => jsonRes({ data: { isExistingUser: true } }),
      '/student/auth/login/verify-otp': () => jsonRes({ data: { accessToken: 'tok-9' } }),
      '/student/auth/me': () => jsonRes({ data: { id: 7, name: 'Ravi' } }),
      '/student/auth/logout': () => jsonRes({ success: true }),
    };
    mount();
    await flush();
    await act(async () => { await api.requestOtp('9811111111'); });
    await act(async () => { await api.verifyOtp('000111'); });
    await act(async () => { await api.refreshProfile(); });

    const me = calls.filter((c) => c.path.endsWith('/auth/me')).pop();
    expect(me.headers.Authorization).toBe('Bearer tok-9');
    expect(api.student.name).toBe('Ravi');

    await act(async () => { await api.signOut(); });
    expect(calls.some((c) => c.path.endsWith('/auth/logout'))).toBe(true);
    expect(api.isAuthenticated).toBe(false);
    expect(api.student).toBe(null);
  });

  it('surfaces a server error message instead of signing in', async () => {
    routes = {
      '/student/auth/send-otp': () => jsonRes({ data: { isExistingUser: true } }),
      '/student/auth/login/verify-otp': () => jsonRes({ message: 'Invalid or expired OTP' }, 400),
    };
    mount();
    await flush();
    await act(async () => { await api.requestOtp('9822222222'); });
    await act(async () => { await api.verifyOtp('999999'); });
    expect(api.isAuthenticated).toBe(false);
    expect(api.error).toBe('Invalid or expired OTP');
  });

  it('retains active session if an older stale-token request returns 401, and surfaces error on real 401', async () => {
    const { api: clientApi } = require('../src/api/client');
    routes = {
      '/student/auth/send-otp': () => jsonRes({ data: { isExistingUser: true } }),
      '/student/auth/login/verify-otp': () => jsonRes({ data: { token: 'jwt-fresh', student: { id: 9, name: 'Anu', course_id: 1 } } }),
      '/student/courses': (req) => (
        req.headers.Authorization === 'Bearer jwt-fresh'
          ? jsonRes({ data: [] })
          : jsonRes({ message: 'Invalid session' }, 401)
      ),
      '/student/dashboard/init': () => jsonRes({ message: 'Your session is no longer valid.' }, 401),
    };
    mount();
    await flush();

    await act(async () => { await api.requestOtp('9833333333'); });
    await act(async () => { await api.verifyOtp('123456'); });
    expect(api.isAuthenticated).toBe(true);

    // Stale token 401 should NOT boot the fresh session back to login
    await act(async () => {
      await expect(clientApi.get('/student/courses', { headers: { Authorization: 'Bearer jwt-stale' } })).rejects.toMatchObject({ status: 401 });
    });
    expect(api.isAuthenticated).toBe(true);

    // Active token 401 signs out cleanly AND surfaces the backend message on LoginScreen
    await act(async () => {
      await expect(clientApi.get('/student/dashboard/init')).rejects.toMatchObject({ status: 401 });
    });
    await flush();
    expect(api.isAuthenticated).toBe(false);
    expect(api.error).toBe('Your session is no longer valid.');
  });
});
