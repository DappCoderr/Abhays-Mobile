import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, BackHandler } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../theme';
import { useAuth, AUTH_STEP } from '../context/AuthContext';
import { useApp } from '../context/AppContext';

import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import SetupScreen from '../screens/SetupScreen';
import HomeScreen from '../screens/HomeScreen';
import PrelimsScreen from '../screens/PrelimsScreen';
import MainsHubScreen from '../screens/MainsHubScreen';
import MainsEvalScreen from '../screens/MainsEvalScreen';
import NewsScreen from '../screens/NewsScreen';
import AnalyticsScreen from '../screens/AnalyticsScreen';
import PlannerScreen from '../screens/PlannerScreen';
import ProfileScreen from '../screens/ProfileScreen';
import PyqScreen from '../screens/PyqScreen';
import TestsScreen from '../screens/TestsScreen';
import CreateTestScreen from '../screens/CreateTestScreen';

import TabBar from '../components/TabBar';
import AskAiOrb from '../components/AskAiOrb';
import TestOverlay from '../overlays/TestOverlay';
import QuestionRunnerOverlay from '../overlays/QuestionRunnerOverlay';
import MainsEvalOverlay from '../overlays/MainsEvalOverlay';
import NewsReaderOverlay from '../overlays/NewsReaderOverlay';
import ProOverlay from '../overlays/ProOverlay';
import AskAiOverlay from '../overlays/AskAiOverlay';

/**
 * Screen flow mirrors the web prototype exactly: a single state machine decides
 * which screen is mounted, with overlays stacked on top — no route changes.
 */
export default function AppShell() {
  const { booting, isAuthenticated, step } = useAuth();
  const { state, set, go } = useApp();
  const [splashDone, setSplashDone] = useState(false);
  const insets = useSafeAreaInsets();
  const handleSplashDone = useCallback(() => setSplashDone(true), []);

  useEffect(() => {
    if (!isAuthenticated || !splashDone) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (state.courseOpen) { set({ courseOpen: false }); return true; }
      if (state.newsCalOpen) { set({ newsCalOpen: false }); return true; }
      if (state.ctSheet) { set({ ctSheet: null }); return true; }
      if (state.anRangeOpen) { set({ anRangeOpen: false }); return true; }
      if (state.anSubject) { set({ anSubject: null }); return true; }
      if (state.screen === 'pyq') {
        if (state.pyqMode === 'pre' && state.pStep === 'list') {
          set({ pStep: 'cat' });
          return true;
        }
        if (state.pyqMode === 'mains') go.mainsHub();
        else go.prelims();
        return true;
      }
      if (state.screen === 'tests' || state.screen === 'createtest') {
        go.prelims();
        return true;
      }
      if (state.tab === 'mains' && state.mainsView === 'eval') {
        go.mainsHub();
        return true;
      }
      if (state.tab !== 'home') {
        go.home();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [isAuthenticated, splashDone, state.courseOpen, state.newsCalOpen, state.ctSheet, state.anRangeOpen, state.anSubject, state.screen, state.pyqMode, state.pStep, state.tab, state.mainsView, set, go]);

  if (!splashDone) {
    return (
      <>
        <StatusBar style="dark" />
        <SplashScreen onDone={handleSplashDone} />
      </>
    );
  }

  if (booting) {
    return (
      <View style={s.loading}>
        <StatusBar style="dark" />
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={s.safe} edges={step === AUTH_STEP.REGISTER ? ['top'] : []}>
        <StatusBar style="dark" />
        {step === AUTH_STEP.REGISTER ? <SetupScreen /> : <LoginScreen />}
      </SafeAreaView>
    );
  }

  // --- signed in -------------------------------------------------------
  const { screen, tab, mainsView } = state;

  const fullScreen =
    screen === 'pyq' ? <PyqScreen /> :
    screen === 'tests' ? <TestsScreen /> :
    screen === 'createtest' ? <CreateTestScreen /> :
    null;

  const tabScreen =
    tab === 'home' ? <HomeScreen /> :
    tab === 'prelims' ? <PrelimsScreen /> :
    tab === 'mains' ? (mainsView === 'eval' ? <MainsEvalScreen /> : <MainsHubScreen />) :
    tab === 'news' ? <NewsScreen /> :
    tab === 'analytics' ? <AnalyticsScreen /> :
    tab === 'planner' ? <PlannerScreen /> :
    tab === 'profile' ? <ProfileScreen /> :
    <HomeScreen />;

  const body = fullScreen || tabScreen;
  const bg = tab === 'analytics' && !fullScreen ? colors.white : '#F6F4F1';
  const topInsetBg = (fullScreen || tab === 'analytics' || tab === 'planner') ? colors.white : '#F6F4F1';
  const showOrb = !(tab === 'planner' || tab === 'profile') || !!fullScreen;

  return (
    <View style={[s.root, { backgroundColor: bg }]}>
      <StatusBar style="dark" />
      <View style={{ height: insets.top, backgroundColor: topInsetBg }} />
      <View style={{ flex: 1 }}>
        {body}
        {showOrb ? <AskAiOrb bottom={16} /> : null}
      </View>
      <TabBar />

      {/* overlays — each one reads its own flag from the store */}
      <TestOverlay />
      <QuestionRunnerOverlay />
      <MainsEvalOverlay />
      <NewsReaderOverlay />
      <ProOverlay />
      <AskAiOverlay />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, backgroundColor: colors.white },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
});
