import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '../src/context/AppContext';

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: async () => {},
  getItem: async () => null,
  removeItem: async () => {},
}));

import PyqScreen from '../src/screens/PyqScreen';
import AnalyticsScreen from '../src/screens/AnalyticsScreen';
import PlannerScreen from '../src/screens/PlannerScreen';
import TestOverlay from '../src/overlays/TestOverlay';
import QuestionRunnerOverlay from '../src/overlays/QuestionRunnerOverlay';
import MainsEvalOverlay from '../src/overlays/MainsEvalOverlay';
import NewsReaderOverlay from '../src/overlays/NewsReaderOverlay';
import ProOverlay from '../src/overlays/ProOverlay';
import AskAiOverlay from '../src/overlays/AskAiOverlay';

const SAMPLE_Q = {
  id: 1,
  q: 'Sample question?',
  opts: ['A', 'B', 'C', 'D'],
  correct: 1,
  year: '2024',
  diff: 'Medium',
  subject: 'Polity',
  explain: 'Sample explanation.',
};

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ student: null, isAuthenticated: true, busy: false, error: null, signOut: () => {}, refreshProfile: () => {} }),
  AUTH_STEP: {},
  AuthProvider: ({ children }) => children,
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

function Driver({ patch }) {
  const { set } = useApp();
  React.useEffect(() => { set(patch); }, []); // eslint-disable-line
  return null;
}

const mount = (ui, patch) => {
  let r;
  act(() => {
    r = TestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <AppProvider>
          <Driver patch={patch} />
          {ui}
        </AppProvider>
      </SafeAreaProvider>
    );
  });
  return r;
};

const cases = [
  ['PYQ · question list', <PyqScreen />, { pyqTab: 'practice', pStep: 'list', pSubject: 'Polity', listAns: { 0: 1, 1: 0 } }],
  ['PYQ · trends year', <PyqScreen />, { pyqTab: 'trends', trendView: 'year', ddT: 'qby' }],
  ['PYQ · trends subject', <PyqScreen />, { pyqTab: 'trends', trendView: 'subject' }],
  ['PYQ · error notes', <PyqScreen />, { pyqTab: 'vault' }],
  ['PYQ · mains list', <PyqScreen />, { pyqMode: 'mains', mainsFilter: 'GS Paper 2' }],
  ['Analytics · pyq view', <AnalyticsScreen />, { anView: 'pyqs', anRange: 'month', anRangeOpen: true }],
  ['Analytics · subject detail', <AnalyticsScreen />, { anSubject: 'Economy' }],
  ['Planner · generated', <PlannerScreen />, { planGenerated: true, planDay: 3, plan: { subjects: ['GS1', 'GS3'], hours: '8', focus: 'Mains', year: '2027', days: '35' } }],
  ['Test · guide', <TestOverlay />, { testOpen: true, testStage: 'guide', curTestId: 't3' }],
  ['Test · running', <TestOverlay />, { testOpen: true, testStage: 'running', curTestId: 't1', tIdx: 2, tAns: { 0: 1 }, tMark: { 2: true }, tTranslated: true }],
  ['Test · summary', <TestOverlay />, { testOpen: true, testStage: 'summary', curTestId: 't1', tAns: { 0: 1, 1: 1 }, tMark: { 3: true } }],
  ['Test · report', <TestOverlay />, { testOpen: true, testStage: 'report', curTestId: 't1' }],
  ['Test · leaderboard', <TestOverlay />, { testOpen: true, testStage: 'leaderboard', curTestId: 't1' }],
  ['Runner · single answered', <QuestionRunnerOverlay />, { runnerOpen: true, runnerMode: 'single', runnerList: [SAMPLE_Q], runnerIdx: 0, runnerSel: 0 }],
  ['Runner · similar series', <QuestionRunnerOverlay />, { runnerOpen: true, runnerMode: 'similar', runnerList: [SAMPLE_Q, { ...SAMPLE_Q, id: 2 }], runnerIdx: 1, runnerSel: 1 }],
  ['Mains · setup', <MainsEvalOverlay />, { mainsOpen: true, mainsStage: 'setup' }],
  ['Mains · upload sheet', <MainsEvalOverlay />, { mainsOpen: true, mainsStage: 'setup', mUploadSheet: true }],
  ['Mains · extract', <MainsEvalOverlay />, { mainsOpen: true, mainsStage: 'extract', mExtract: 'text' }],
  ['Mains · evaluating', <MainsEvalOverlay />, { mainsOpen: true, mainsStage: 'evaluating' }],
  ['Mains · report', <MainsEvalOverlay />, { mainsOpen: true, mainsStage: 'report' }],
  ['Mains · model GS4', <MainsEvalOverlay />, { mainsOpen: true, mainsStage: 'model', mPaperSel: 'GS 4' }],
  ['Mains · my evaluations', <MainsEvalOverlay />, { mainsOpen: true, mainsStage: 'myeval' }],
  ['Mains · sample sheet', <MainsEvalOverlay />, { mSampleOpen: true }],
  ['News · reader', <NewsReaderOverlay />, { newsOpen: true, newsArticleId: 'ca5', newsSaved: { ca5: true } }],
  ['PRO · monthly', <ProOverlay />, { proOpen: true, proPlan: 'monthly' }],
  ['Ask AI · home', <AskAiOverlay />, { chatOpen: true, chatView: 'home' }],
  ['Ask AI · category sheet', <AskAiOverlay />, { chatOpen: true, chatCat: 'learn' }],
  ['Ask AI · thread', <AskAiOverlay />, { chatOpen: true, chatView: 'ask', chatMsgs: [{ q: 'What is El Niño?', a: 'Answer', next: ['What is La Niña?'] }] }],
  ['Ask AI · topic from article', <AskAiOverlay />, { chatOpen: true, chatTopic: 'Explain: Fundamental Rights' }],
];

describe('stateful views render', () => {
  for (const [name, ui, patch] of cases) {
    it(name, () => {
      const r = mount(ui, patch);
      expect(r.toJSON()).toBeDefined();
      act(() => { r.unmount(); });
    });
  }
});
