import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from '../src/context/AppContext';

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: async () => {},
  getItem: async () => null,
  removeItem: async () => {},
}));

import HomeScreen from '../src/screens/HomeScreen';
import PrelimsScreen from '../src/screens/PrelimsScreen';
import MainsHubScreen from '../src/screens/MainsHubScreen';
import MainsEvalScreen from '../src/screens/MainsEvalScreen';
import NewsScreen from '../src/screens/NewsScreen';
import AnalyticsScreen from '../src/screens/AnalyticsScreen';
import PlannerScreen from '../src/screens/PlannerScreen';
import ProfileScreen from '../src/screens/ProfileScreen';
import PyqScreen from '../src/screens/PyqScreen';
import TestsScreen from '../src/screens/TestsScreen';
import CreateTestScreen from '../src/screens/CreateTestScreen';
import LoginScreen from '../src/screens/LoginScreen';
import SetupScreen from '../src/screens/SetupScreen';
import SplashScreen from '../src/screens/SplashScreen';
import TabBar from '../src/components/TabBar';
import TestOverlay from '../src/overlays/TestOverlay';
import QuestionRunnerOverlay from '../src/overlays/QuestionRunnerOverlay';
import MainsEvalOverlay from '../src/overlays/MainsEvalOverlay';
import NewsReaderOverlay from '../src/overlays/NewsReaderOverlay';
import ProOverlay from '../src/overlays/ProOverlay';
import AskAiOverlay from '../src/overlays/AskAiOverlay';

jest.mock('../src/context/AuthContext', () => {
  const React = require('react');
  const value = {
    booting: false, student: { name: 'Shubhendra', phone: '9876543210', exam: 'RAS', medium: 'hi' },
    token: 't', isAuthenticated: true, step: 'done', phone: '9876543210',
    isExistingUser: true, busy: false, error: null,
    setPhone: () => {}, setError: () => {},
    requestOtp: async () => ({ ok: true }), resendOtp: async () => ({ ok: true }),
    verifyOtp: async () => ({ ok: true }), completeRegistration: async () => ({ ok: true }),
    refreshProfile: async () => null, signOut: async () => {}, resetFlow: () => {},
  };
  return { useAuth: () => value, AUTH_STEP: { PHONE: 'phone', OTP: 'otp', REGISTER: 'register', DONE: 'done' }, AuthProvider: ({ children }) => children };
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const wrap = (ui) => {
  let r;
  act(() => {
    r = TestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <AppProvider>{ui}</AppProvider>
      </SafeAreaProvider>
    );
  });
  return r;
};

const screens = {
  SplashScreen: <SplashScreen onDone={() => {}} />,
  LoginScreen: <LoginScreen />,
  SetupScreen: <SetupScreen />,
  HomeScreen: <HomeScreen />,
  PrelimsScreen: <PrelimsScreen />,
  MainsHubScreen: <MainsHubScreen />,
  MainsEvalScreen: <MainsEvalScreen />,
  NewsScreen: <NewsScreen />,
  AnalyticsScreen: <AnalyticsScreen />,
  PlannerScreen: <PlannerScreen />,
  ProfileScreen: <ProfileScreen />,
  PyqScreen: <PyqScreen />,
  TestsScreen: <TestsScreen />,
  CreateTestScreen: <CreateTestScreen />,
  TabBar: <TabBar />,
  TestOverlay: <TestOverlay />,
  QuestionRunnerOverlay: <QuestionRunnerOverlay />,
  MainsEvalOverlay: <MainsEvalOverlay />,
  NewsReaderOverlay: <NewsReaderOverlay />,
  ProOverlay: <ProOverlay />,
  AskAiOverlay: <AskAiOverlay />,
};

describe('every screen renders', () => {
  for (const [name, el] of Object.entries(screens)) {
    it(`renders ${name}`, () => {
      const r = wrap(el);
      expect(r.toJSON()).toBeDefined();
      act(() => { r.unmount(); });
    });
  }
});
