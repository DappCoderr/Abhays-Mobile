import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { apiClient, resetClientConfig } from '../src/api/client';
import { useApiMutation, useApiQuery, useDashboardInit, useSubmitPyqAnswer } from '../src/hooks';
import { AppProvider } from '../src/context/AppContext';

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: async () => {},
  getItem: async () => null,
  removeItem: async () => {},
}));

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ student: null }),
}));

beforeEach(() => {
  resetClientConfig();
});

const flush = async () => { await act(async () => { await Promise.resolve(); }); };

describe('custom API hooks', () => {
  it('useApiQuery loads data, handles refetch, and captures errors', async () => {
    let count = 0;
    let hook;
    function Probe() {
      hook = useApiQuery(async () => {
        count += 1;
        if (count === 2) throw new Error('Server busy');
        return { success: true, data: { count } };
      }, []);
      return null;
    }

    act(() => { TestRenderer.create(<Probe />); });
    await flush();
    expect(hook.loading).toBe(false);
    expect(hook.data).toEqual({ count: 1 });
    expect(hook.error).toBeNull();

    await act(async () => { await hook.refetch(); });
    expect(hook.error).toBe('Server busy');
  });

  it('useDashboardInit and useSubmitPyqAnswer work through Axios services', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/student/dashboard/init') {
        return { status: 200, headers: {}, config, data: { success: true, data: { streak: 7 } } };
      }
      if (config.url === '/student/pyq/submit') {
        return { status: 200, headers: {}, config, data: { success: true, data: { correct: true } } };
      }
      return { status: 404, headers: {}, config, data: { message: 'Not found' } };
    };

    let dashHook;
    let submitHook;
    function Probe() {
      dashHook = useDashboardInit();
      submitHook = useSubmitPyqAnswer();
      return null;
    }

    act(() => {
      TestRenderer.create(
        <AppProvider>
          <Probe />
        </AppProvider>
      );
    });
    await flush();

    expect(dashHook.data).toEqual({ streak: 7 });

    let result;
    await act(async () => {
      result = await submitHook.mutate({ questionId: 12, selectedOption: 1 });
    });
    expect(result.ok).toBe(true);
    expect(result.data).toEqual({ correct: true });
  });

  it('useApiMutation returns errorCode on 403', async () => {
    let mut;
    function Probe() {
      mut = useApiMutation(async () => {
        const err = new Error('Limit reached');
        err.errorCode = 'PYQ_LIMIT_EXCEEDED';
        err.status = 403;
        throw err;
      });
      return null;
    }

    act(() => { TestRenderer.create(<Probe />); });
    let res;
    await act(async () => { res = await mut.mutate(); });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('PYQ_LIMIT_EXCEEDED');
    expect(mut.errorCode).toBe('PYQ_LIMIT_EXCEEDED');
  });
});
