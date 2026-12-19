import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet, Animated, Easing, Alert, Image, ActivityIndicator, Share,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from '../theme';
import { Card, Btn, Tag, Sheet, Overlay, Chip, ErrorNote, GateErrorBanner } from '../components/ui';
import Icon from '../components/Icon';
import { useApp } from '../context/AppContext';
import { formatDisplaySubject, normalizeEvaluationReport } from '../api/mappers/evaluation';
import {
  useAiEvaluationDetail,
  useAiEvaluations,
  useEvaluateMainsAnswer,
  useExtractAnswerText,
} from '../hooks/useAi';

const PAPERS = ['GS 1', 'GS 2', 'GS 3', 'GS 4'];
const WORDS = [150, 200, 250];
const MARKS = [10, 15, 20];
const EVAL_STEPS = ['Reading answer text', 'Checking core demand', 'Scoring sections', 'Preparing model answer'];

export default function MainsEvalOverlay() {
  const { state, set } = useApp();
  const stage = state.mainsStage;

  return (
    <>
      <Overlay
        visible={state.mainsOpen}
        onRequestClose={() => {
          if (state.mUploadSheet) set({ mUploadSheet: false });
          else set({ mainsOpen: false });
        }}
        backgroundColor={colors.canvas}
      >
        <View style={{ flex: 1 }}>
          {stage === 'setup' ? <Setup /> : null}
          {stage === 'extract' ? <Extract /> : null}
          {stage === 'evaluating' ? <Evaluating /> : null}
          {stage === 'report' ? <Report /> : null}
          {stage === 'model' ? <Model /> : null}
          {stage === 'myeval' ? <MyEvals /> : null}
          {state.mUploadSheet ? <UploadSheet /> : null}
        </View>
      </Overlay>
      <SampleSheet />
    </>
  );
}

function Head({ title, subtitle, onBack, right, backIcon = 'close' }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.head, { paddingTop: insets.top + 14 }]}>
      <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel={backIcon === 'close' ? 'Close' : 'Go back'} style={s.square}>
        <Icon name={backIcon} size={18} color={colors.ink} />
      </Pressable>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.headTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={s.headSub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/* ------------------------------- setup ------------------------------- */
function Setup() {
  const { state, set } = useApp();
  const insets = useSafeAreaInsets();
  const wordOpts = WORDS.includes(Number(state.mWordLimit)) || !state.mWordLimit ? WORDS : [...WORDS, Number(state.mWordLimit)];
  const markOpts = MARKS.includes(Number(state.mMarks)) || !state.mMarks ? MARKS : [...MARKS, Number(state.mMarks)];
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Head title="Evaluate answer" subtitle="Question details" onBack={() => set({ mainsOpen: false })} />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: Math.max(insets.bottom, 20) + 20 }} keyboardShouldPersistTaps="handled">
        <Text style={s.kicker}>SELECT PAPER</Text>
        <View style={{ flexDirection: 'row', gap: 9 }}>
          {PAPERS.map((p) => {
            const on = state.mPaperSel === p;
            return (
              <Chip
                key={p}
                label={p}
                selected={on}
                onPress={() => set({ mPaperSel: p })}
                style={[{ flex: 1, alignItems: 'center', height: 46, justifyContent: 'center', borderRadius: 14 }, !on && { borderColor: colors.border }]}
                textStyle={{ fontSize: 15, color: on ? '#fff' : colors.muted }}
              />
            );
          })}
        </View>

        <Text style={[s.kicker, { marginTop: 22 }]}>QUESTION</Text>
        <TextInput
          value={state.mQtext}
          onChangeText={(v) => set({ mQtext: v })}
          placeholder="Type or paste the mains question here…"
          placeholderTextColor={colors.mutedLight}
          multiline
          maxLength={2000}
          style={s.textarea}
        />

        <Text style={[s.kicker, { marginTop: 22 }]}>WORD LIMIT</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
          {wordOpts.map((w) => (
            <DarkChip key={w} label={`${w} words`} on={state.mWordLimit === w} onPress={() => set({ mWordLimit: w })} />
          ))}
        </View>

        <Text style={[s.kicker, { marginTop: 22 }]}>MARKS</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
          {markOpts.map((m) => (
            <DarkChip key={m} label={`${m} marks`} on={state.mMarks === m} onPress={() => set({ mMarks: m })} />
          ))}
        </View>

        <Text style={[s.kicker, { marginTop: 22 }]}>UPLOAD ANSWER</Text>
        <Pressable onPress={() => set({ mUploadSheet: true })} style={s.dropZone}>
          <View style={[s.tile52, { backgroundColor: colors.accentTint, borderRadius: 15, marginBottom: 10 }]}>
            <Icon name="upload" size={26} color={colors.accent} />
          </View>
          <Text style={s.dropTitle}>Upload your answer</Text>
          <Text style={s.dropSub}>Camera, gallery or direct text · OCR supported</Text>
        </Pressable>

        <Pressable
          onPress={() => set({ mUploadSheet: false, mSrc: '', mAsset: null, mainsStage: 'extract' })}
          style={{ marginTop: 12, alignItems: 'center', paddingVertical: 8 }}
        >
          <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.accentDark }}>Or type/paste answer text directly →</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DarkChip({ label, on, onPress }) {
  return (
    <Pressable onPress={onPress}
      style={[s.darkChip, on ? { backgroundColor: colors.ink, borderColor: colors.ink } : { backgroundColor: colors.white, borderColor: colors.border }]}>
      <Text style={[s.darkChipText, { color: on ? '#fff' : colors.muted }]}>{label}</Text>
    </Pressable>
  );
}

/* --------------------------- upload sheet --------------------------- */
function UploadSheet() {
  const { set, go } = useApp();
  const insets = useSafeAreaInsets();
  const extractMut = useExtractAnswerText();

  const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
  const safeMime = (a) => {
    const m = String(a?.mimeType || '').toLowerCase();
    return ALLOWED_IMAGE_MIMES.has(m) ? m : 'image/jpeg';
  };
  const safeFileName = (name, fallback) =>
    String(name || fallback).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);

  const runOcr = async (assets) => {
    const list = Array.isArray(assets) ? assets.filter((a) => a?.uri) : [];
    if (!list.length) return;

    const oversized = list.find((a) => Number(a?.fileSize) > MAX_IMAGE_BYTES);
    if (oversized) {
      Alert.alert('File too large', 'Please select answer images smaller than 10 MB each.');
      return;
    }

    const formData = new FormData();
    const multi = list.length > 1;
    if (multi) {
      list.forEach((a, idx) => {
        formData.append('files', {
          uri: a.uri,
          name: safeFileName(a.fileName, `sheet-${idx + 1}.jpg`),
          type: safeMime(a),
        });
      });
      formData.append('fileOrder', list.map((_, i) => String(i)).join(','));
    } else {
      const a = list[0];
      formData.append('file', {
        uri: a.uri,
        name: safeFileName(a.fileName, 'answer.jpg'),
        type: safeMime(a),
      });
    }

    const res = await extractMut.mutate({ formData, multi });
    if (!res.ok) return;

    set({
      mUploadSheet: false,
      mSrc: list[0].uri,
      mAsset: list[0],
      mExtract: res.data?.extracted_text || '',
      mEvalError: null,
      mEvalErrorCode: null,
      mainsStage: 'extract',
    });
  };

  const openCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera access needed', 'Allow camera access to photograph your answer sheet.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!res.canceled) await runOcr(res.assets);
  };

  const openGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Photo access needed', 'Allow photo access to pick your answer sheet.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.8, allowsMultipleSelection: true, selectionLimit: 10 });
    if (!res.canceled) await runOcr(res.assets);
  };

  const rows = [
    { icon: 'camera', bg: colors.accentTint, fg: colors.accentDark, title: 'Open camera', sub: 'Snap your answer sheet', onPress: openCamera },
    { icon: 'image', bg: colors.blueBg, fg: colors.blue, title: 'Choose from gallery', sub: 'Pick up to 10 sheet photos', onPress: openGallery },
    {
      icon: 'edit', bg: colors.greenBg, fg: colors.green,
      title: 'Type answer directly', sub: 'Skip OCR and paste or type text',
      onPress: () => set({ mUploadSheet: false, mSrc: '', mAsset: null, mainsStage: 'extract' }),
    },
  ];

  return (
    <View style={s.inlineSheetWrap} pointerEvents="box-none">
      <Pressable style={s.inlineBackdrop} onPress={() => set({ mUploadSheet: false })} />
      <View style={[s.inlineSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        <View style={s.grabber} />
        <View style={{ paddingHorizontal: 20 }}>
          <Text style={s.sheetTitle}>Upload your answer</Text>
          <Text style={s.sheetSub}>Choose how to add your handwritten sheet</Text>

          {extractMut.loading ? (
            <View style={{ paddingVertical: 26, alignItems: 'center', gap: 10 }}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={s.sheetSub}>Extracting handwritten text via OCR…</Text>
            </View>
          ) : (
            <View style={{ gap: 11, marginTop: 16 }}>
              {rows.map((r) => (
                <Pressable key={r.title} onPress={r.onPress} style={s.uploadRow}>
                  <View style={[s.tile44, { backgroundColor: r.bg }]}><Icon name={r.icon} size={21} color={r.fg} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.uploadTitle}>{r.title}</Text>
                    <Text style={s.uploadSub}>{r.sub}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          <GateErrorBanner
            error={extractMut.error}
            errorCode={extractMut.errorCode}
            onUpgrade={() => { set({ mUploadSheet: false, mainsOpen: false }); go.openPro(); }}
          />

          <Pressable onPress={() => set({ mUploadSheet: false })} style={s.sheetCancel}>
            <Text style={s.sheetCancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/* ------------------------------ extract ------------------------------ */
function Extract() {
  const { state, set, go } = useApp();
  const insets = useSafeAreaInsets();
  const hasText = String(state.mExtract || '').trim().length > 0;
  const canSubmit = hasText && String(state.mQtext || '').trim().length > 0;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Head title="Check your answer" subtitle="Edit the extracted text" backIcon="arrowLeft"
        onBack={() => set({ mainsStage: 'setup' })} />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <View style={s.okBanner}>
          <Icon name="checkBold" size={18} color={colors.green} strokeWidth={2.4} />
          <Text style={s.okText}>
            {state.mSrc
              ? (hasText
                  ? 'Text extracted from your sheet. Fix any mis-read words before submitting.'
                  : 'Image uploaded, but OCR returned empty text. Please type or paste your answer below.')
              : 'Write or paste your answer below for AI evaluation.'}
          </Text>
        </View>

        {state.mSrc ? <Image source={{ uri: state.mSrc }} style={s.preview} resizeMode="cover" /> : null}

        <Text style={[s.kicker, { marginTop: 20 }]}>YOUR ANSWER (EDITABLE)</Text>
        <TextInput
          value={state.mExtract}
          onChangeText={(v) => set({ mExtract: v, mEvalError: null })}
          placeholder="Type or paste your answer…"
          placeholderTextColor={colors.mutedLight}
          multiline
          maxLength={15000}
          style={[s.textarea, { minHeight: 280 }]}
        />

        <GateErrorBanner
          error={state.mEvalError}
          errorCode={state.mEvalErrorCode}
          onUpgrade={() => { set({ mainsOpen: false }); go.openPro(); }}
        />
      </ScrollView>
      <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 13) }]}>
        <Pressable onPress={() => set({ mainsStage: 'setup' })} style={s.footerGhostSm}>
          <Text style={s.footerGhostText}>Re-upload</Text>
        </Pressable>
        <Btn
          label="Submit for evaluation"
          height={52}
          disabled={!canSubmit}
          style={{ flex: 1 }}
          onPress={() => set({ mainsStage: 'evaluating', mEvalPending: true, mEvalError: null, mEvalErrorCode: null })}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

/* ----------------------------- evaluating ----------------------------- */
function Evaluating() {
  const { state, set } = useApp();
  const evalMut = useEvaluateMainsAnswer();
  const mutateRef = useRef(evalMut.mutate);
  mutateRef.current = evalMut.mutate;
  const startedRef = useRef(false);
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin]);

  useEffect(() => {
    if (!state.mEvalPending) {
      startedRef.current = false;
      return;
    }
    if (!state.mainsOpen || state.mainsStage !== 'evaluating' || startedRef.current) return;
    startedRef.current = true;

    (async () => {
      const formData = new FormData();
      const qId = Number(state.mQuestionId);
      if (Number.isInteger(qId) && qId > 0) formData.append('questionId', String(qId));
      formData.append('question_text', String(state.mQtext || ''));
      formData.append('studentAnswerText', String(state.mExtract || ''));
      formData.append('maximumMarks', String(state.mMarks || 10));
      formData.append('wordLimit', String(state.mWordLimit || 150));
      formData.append('subject', String(state.mPaperSel || 'GS 1'));
      if (state.courseId) formData.append('course_id', String(state.courseId));
      if (state.mAsset?.uri) {
        const mime = state.mAsset.mimeType && String(state.mAsset.mimeType).includes('/')
          ? state.mAsset.mimeType
          : 'image/jpeg';
        formData.append('answerFile', {
          uri: state.mAsset.uri,
          name: state.mAsset.fileName || 'answer.jpg',
          type: mime,
        });
      }

      const res = await mutateRef.current(formData);
      if (res.ok) {
        set({
          mainsStage: 'report',
          mEvalPending: false,
          mEvalResult: res.data,
          mEvalId: res.data?.evaluation_id ?? res.data?.id ?? null,
        });
      } else {
        set({
          mainsStage: 'extract',
          mEvalPending: false,
          mEvalError: res.error || 'Evaluation failed',
          mEvalErrorCode: res.errorCode || null,
        });
      }
    })();
  }, [state.mainsOpen, state.mainsStage, state.mEvalPending, state.mQuestionId, state.mQtext, state.mExtract, state.mMarks, state.mWordLimit, state.mPaperSel, state.courseId, state.mAsset, set]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={s.center}>
      <View style={s.spinWrap}>
        <Animated.View style={[s.spinner, { transform: [{ rotate }] }]} />
        <View style={s.spinInner}>
          <Icon name="edit" size={28} color={colors.accent} />
        </View>
      </View>
      <Text style={s.evalTitle}>Evaluating your answer</Text>
      <Text style={s.evalSub}>Our AI examiner is reading your answer and scoring it section by section.</Text>
      <View style={{ gap: 10, marginTop: 26, width: '100%', maxWidth: 280 }}>
        {EVAL_STEPS.map((st) => (
          <View key={st} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={s.stepDot}><Icon name="check" size={12} color={colors.accent} strokeWidth={3} /></View>
            <Text style={s.stepText}>{st}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/* ------------------------------- report ------------------------------- */
function Report() {
  const { state, set } = useApp();
  const insets = useSafeAreaInsets();
  const [expandedSections, setExpandedSections] = useState({});
  const detailQ = useAiEvaluationDetail(state.mEvalId, {
    enabled: Boolean(state.mainsOpen && state.mainsStage === 'report' && state.mEvalId && !state.mEvalResult),
  });

  const evalData = state.mEvalResult || detailQ.data || null;
  const report = useMemo(
    () => normalizeEvaluationReport(evalData, {
      paper: state.mPaperSel,
      marks: state.mMarks,
      wordLimit: state.mWordLimit,
      questionText: state.mQtext,
      studentAnswer: state.mExtract,
    }),
    [evalData, state.mPaperSel, state.mMarks, state.mWordLimit, state.mQtext, state.mExtract]
  );

  const score = report?.score ?? 0;
  const maxScore = report?.maxScore ?? (Number(state.mMarks) || 10);
  const wordLimit = report?.wordLimit ?? (Number(state.mWordLimit) || 150);
  const pct = report?.pct ?? 0;
  const subject = report?.subject || formatDisplaySubject(state.mPaperSel, 'GS 1');
  const questionText = report?.questionText || state.mQtext;
  const coreDemand = report?.coreExpectations || [];
  const sections = report?.sections || [];

  const band = pct > 70 ? 'Excellent' : pct > 40 ? 'Good' : 'Needs work';
  const bandStyle = pct > 70
    ? { bg: colors.greenBg, fg: colors.green }
    : pct > 40
      ? { bg: colors.accentTint, fg: colors.accentDark }
      : { bg: colors.redBg, fg: colors.red };

  const toggleSection = (key) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const shareReport = async () => {
    const lines = [
      `Evaluation Report · ${subject} (${score}/${maxScore})`,
      report?.submittedDate ? `Submitted: ${report.submittedDate}` : '',
      questionText ? `\nQuestion:\n${questionText}` : '',
      report?.remarkTitle ? `\nVerdict: ${report.remarkTitle}${report.remarkDescription ? ` — ${report.remarkDescription}` : ''}` : '',
      coreDemand.length
        ? `\nCore Expectations:\n${coreDemand.map((d) => `${d.status === 'met' ? '[Met]' : d.status === 'partially_met' ? '[Partial]' : '[Gap]'} ${d.text}`).join('\n')}`
        : '',
      sections.length
        ? `\nSection-wise Feedback:\n${sections.map((sec) => [
            `• ${sec.key}${sec.scoreText ? ` (${sec.scoreText})` : ''}`,
            sec.wellItems.length ? `  + Strengths: ${sec.wellItems.join('; ')}` : '',
            sec.gapItems.length ? `  ! Gaps: ${sec.gapItems.join('; ')}` : '',
            sec.improveItems.length ? `  → Improve: ${sec.improveItems.join('; ')}` : '',
          ].filter(Boolean).join('\n')).join('\n')}`
        : '',
      '\nDisclaimer: AI evaluation is designed for self-assessment and practice tracking. Actual exam marking may vary.',
    ].filter(Boolean).join('\n');

    try {
      await Share.share({ message: lines });
    } catch {}
  };

  return (
    <View style={{ flex: 1 }}>
      <Head
        title="Evaluation report"
        subtitle={report?.submittedDate ? `${subject} · ${report.submittedDate}` : subject}
        onBack={() => set({ mainsOpen: false, mEvalResult: null, mEvalId: null })}
        right={
          <Pressable onPress={shareReport} style={s.pdfPill}>
            <Icon name="download" size={15} color={colors.accentDark} strokeWidth={2.2} />
            <Text style={s.pdfPillText}>PDF</Text>
          </Pressable>
        }
      />

      {detailQ.loading && !evalData ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={s.evalTitle}>Analyzing your performance…</Text>
          <Text style={s.evalSub}>Fetching your detailed AI evaluation report.</Text>
        </View>
      ) : !evalData && detailQ.error ? (
        <View style={s.center}>
          <Icon name="alertCircle" size={42} color={colors.red} />
          <Text style={s.evalTitle}>Evaluation Results Unavailable</Text>
          <Text style={s.evalSub}>{detailQ.error}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
            <Btn label="Retry" height={46} style={{ paddingHorizontal: 24 }} onPress={() => detailQ.refetch()} />
          </View>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }}>
            <ErrorNote message={detailQ.error} />

            <View style={s.disclaimerBox}>
              <Text style={s.disclaimerLabel}>Disclaimer:</Text>
              <Text style={s.disclaimerText}>
                AI evaluation is designed for self-assessment and practice tracking. Actual exam marking may vary.
              </Text>
            </View>

            <Text style={[s.kicker, { marginTop: 16 }]}>QUESTION</Text>
            <Card style={{ padding: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <Tag label={subject} bg={colors.accentTint} fg={colors.accentDark} />
                <Text style={s.metaRight}>{maxScore} marks · {wordLimit} words</Text>
              </View>
              <Text style={s.reportQ}>{questionText || 'Mains Answer Evaluation'}</Text>
            </Card>

            <Text style={[s.kicker, { marginTop: 22 }]}>SCORE</Text>
            <Card style={s.scoreCard}>
              <Text style={s.scoreText}>{score} / {maxScore}</Text>
              <View style={s.scoreTrack}>
                <LinearGradient
                  colors={['#FB7124', '#FFB877']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[s.scoreFill, { width: `${pct}%` }]}
                />
                <View style={[s.scoreKnob, { left: `${pct}%` }]} />
              </View>
              <Tag label={band} bg={bandStyle.bg} fg={bandStyle.fg} textStyle={{ fontSize: 12 }} />
            </Card>
            {report?.remarkTitle || report?.remarkDescription ? (
              <Card style={[s.proseCard, { marginTop: 10, backgroundColor: '#FFFBF7', borderColor: '#F0E0CE' }]}>
                {report.remarkTitle ? <Text style={s.remarkTitle}>{report.remarkTitle}</Text> : null}
                {report.remarkDescription ? <Text style={[s.secBody, report.remarkTitle ? { marginTop: 4 } : null]}>{report.remarkDescription}</Text> : null}
              </Card>
            ) : null}

            <Text style={[s.kicker, { marginTop: 22 }]}>CORE DEMAND OF THE QUESTION</Text>
            <View style={s.coreBox}>
              {coreDemand.length ? (
                coreDemand.map((d, idx) => {
                  const iconName = d.status === 'met' ? 'check' : 'alertCircle';
                  const iconColor = d.status === 'met' ? colors.green : d.status === 'partially_met' ? '#D97706' : colors.red;
                  return (
                    <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 9 }}>
                      <View style={{ marginTop: 2 }}>
                        <Icon name={iconName} size={16} color={iconColor} strokeWidth={2.5} />
                      </View>
                      <Text style={s.coreText}>{d.text}</Text>
                    </View>
                  );
                })
              ) : (
                <Text style={s.coreText}>No specific content requirements analyzed.</Text>
              )}
            </View>

            {sections.length ? (
              <>
                <Text style={[s.kicker, { marginTop: 22 }]}>SECTION-WISE FEEDBACK</Text>
                <View style={{ gap: 14 }}>
                  {sections.map((sec) => {
                    const subText = sec.wrote || 'Section not identified clearly.';
                    const isLong = sec.wrote && sec.wrote.length > 150;
                    const isExpanded = Boolean(expandedSections[sec.key]);
                    const displayWrote = isLong && !isExpanded ? `${subText.slice(0, 150).trim()}…` : subText;

                    const groups = [
                      { icon: 'check', color: colors.green, label: 'What went well', items: sec.wellItems, empty: 'No strengths identified.' },
                      { icon: 'alertCircle', color: colors.accentDark, label: 'Gap identified', items: sec.gapItems, empty: 'No major gaps identified.' },
                      { icon: 'edit', color: colors.blue, label: 'Area of improvement', items: sec.improveItems, empty: 'No specific improvements suggested.' },
                    ];

                    return (
                      <Card key={sec.key} style={{ padding: 0, overflow: 'hidden' }}>
                        <View style={[s.secHead, { backgroundColor: sec.bg }]}>
                          <View style={[s.secDot, { backgroundColor: sec.color }]} />
                          <Text style={[s.secTitle, { color: sec.color, flex: 1 }]}>{sec.key}</Text>
                          {sec.scoreText ? (
                            <View style={s.secScorePill}>
                              <Text style={[s.secScoreText, { color: sec.color }]}>{sec.scoreText}</Text>
                            </View>
                          ) : null}
                        </View>
                        <View style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
                          <Text style={s.secKicker}>WHAT YOU WROTE</Text>
                          <View style={s.submissionBox}>
                            <Text style={s.secBody}>{displayWrote}</Text>
                            {isLong ? (
                              <Pressable onPress={() => toggleSection(sec.key)} style={{ marginTop: 6, alignSelf: 'flex-start' }}>
                                <Text style={s.readMoreText}>{isExpanded ? 'Read Less' : 'Read More'}</Text>
                              </Pressable>
                            ) : null}
                          </View>

                          {groups.map((grp) => (
                            <View key={grp.label} style={{ marginTop: 14 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 5 }}>
                                <Icon name={grp.icon} size={16} color={grp.color} strokeWidth={2.4} />
                                <Text style={[s.secLabel, { color: grp.color }]}>{grp.label}</Text>
                              </View>
                              {grp.items.length ? (
                                <View style={{ gap: 5, paddingLeft: 23 }}>
                                  {grp.items.map((pt, idx) => (
                                    <Text key={`${grp.label}-${idx}`} style={s.secText}>• {pt}</Text>
                                  ))}
                                </View>
                              ) : (
                                <Text style={[s.secText, { paddingLeft: 23, color: colors.muted }]}>{grp.empty}</Text>
                              )}
                            </View>
                          ))}
                        </View>
                      </Card>
                    );
                  })}
                </View>
              </>
            ) : null}
          </ScrollView>

          <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 13) }]}>
            <Pressable
              onPress={() => set({
                mainsStage: 'setup',
                mEvalResult: null,
                mEvalId: null,
                mExtract: '',
                mSrc: '',
                mAsset: null,
                mEvalError: null,
                mEvalErrorCode: null,
                mEvalPending: false,
              })}
              style={[s.footerGhost, { flex: 1, justifyContent: 'center' }]}
            >
              <Text style={s.footerGhostText}>Submit another</Text>
            </Pressable>
            <Btn label="Model answer" icon="notebook" height={52} style={{ flex: 1 }} onPress={() => set({ mainsStage: 'model' })} />
          </View>
        </>
      )}
    </View>
  );
}

/* ---------------------------- model answer ---------------------------- */
function Model() {
  const { state, set } = useApp();
  const insets = useSafeAreaInsets();
  const detailQ = useAiEvaluationDetail(state.mEvalId, {
    enabled: Boolean(state.mainsOpen && state.mainsStage === 'model' && state.mEvalId && !state.mEvalResult),
  });
  const evalData = state.mEvalResult || detailQ.data || null;
  const report = useMemo(
    () => normalizeEvaluationReport(evalData, {
      paper: state.mPaperSel,
      marks: state.mMarks,
      wordLimit: state.mWordLimit,
      questionText: state.mQtext,
    }),
    [evalData, state.mPaperSel, state.mMarks, state.mWordLimit, state.mQtext]
  );
  const apiModel = report?.modelAnswer || state.mModelAnswer || null;
  const displayQ = report?.questionText || state.mQtext;
  const displayPaper = report?.subject || state.mPaperSel;
  const displayMarks = report?.maxScore || state.mMarks;
  const displayWordLimit = report?.wordLimit || state.mWordLimit;

  const m = apiModel ? {
    intro: apiModel.introduction || '',
    points: Array.isArray(apiModel.mainBody)
      ? apiModel.mainBody.map((pt, i) => typeof pt === 'string' ? { h: `Point ${i + 1}`, t: pt } : { h: pt.heading || pt.h || `Point ${i + 1}`, t: pt.content || pt.t || '' })
      : (apiModel.mainBody ? [{ h: 'Model Answer', t: String(apiModel.mainBody) }] : []),
    concl: apiModel.conclusion || '',
    keywords: Array.isArray(apiModel.keywords) ? apiModel.keywords : [],
    adds: Array.isArray(apiModel.valueAdditions) ? apiModel.valueAdditions : [],
    remark: apiModel.remark || '',
  } : null;

  const shareModel = async () => {
    try {
      await Share.share({
        message: `${displayPaper} Model Answer\n${displayQ || ''}\n\n${m?.intro || ''}`,
      });
    } catch {}
  };

  return (
    <View style={{ flex: 1 }}>
      <Head
        title="Model answer"
        subtitle={`${displayPaper} · ${displayMarks} marks · ${displayWordLimit} words`}
        backIcon="arrowLeft"
        onBack={() => (
          state.mOpenedFromPyq && !state.mEvalResult && !state.mEvalId
            ? set({ mainsOpen: false, mOpenedFromPyq: false })
            : set({ mainsStage: state.mEvalResult || state.mEvalId ? 'report' : 'setup' })
        )}
        right={
          <Pressable onPress={shareModel} style={s.pdfPill}>
            <Icon name="download" size={15} color={colors.accentDark} strokeWidth={2.2} />
            <Text style={s.pdfPillText}>PDF</Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: Math.max(insets.bottom, 20) + 20 }}>
        {detailQ.loading ? <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 14 }} /> : null}
        <ErrorNote message={detailQ.error} />
        {displayQ ? <Text style={s.modelQ}>{displayQ}</Text> : null}

        {!m ? (
          <Card style={{ padding: 20, marginTop: 18, alignItems: 'center', gap: 14 }}>
            <Text style={s.prose}>Submit an answer for evaluation to generate an AI model answer for this question.</Text>
            <Btn label="Evaluate answer" icon="edit" height={46} style={{ width: '100%' }} onPress={() => set({ mainsStage: 'setup' })} />
          </Card>
        ) : (
          <>
            <View style={s.sampleTag}>
              <Icon name="sparkle" size={13} color={colors.purple} strokeWidth={2.4} />
              <Text style={s.sampleTagText}>Examiner-style sample</Text>
            </View>

            {m.intro ? (
              <>
                <Text style={[s.kicker, { marginTop: 20 }]}>INTRODUCTION</Text>
                <Card style={s.proseCard}><Text style={s.prose}>{m.intro}</Text></Card>
              </>
            ) : null}

            {m.points.length ? (
              <>
                <Text style={[s.kicker, { marginTop: 20 }]}>BODY</Text>
                <Card style={{ paddingHorizontal: 16, paddingVertical: 4, borderLeftWidth: 4, borderLeftColor: colors.accent }}>
                  {m.points.map((pt, i) => (
                    <View key={`${pt.h}-${i}`} style={[s.pointRow, i < m.points.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.cream }]}>
                      <Text style={s.pointHead}>{pt.h}</Text>
                      <Text style={s.pointText}>{pt.t}</Text>
                    </View>
                  ))}
                </Card>
              </>
            ) : null}

            {m.concl ? (
              <>
                <Text style={[s.kicker, { marginTop: 20 }]}>CONCLUSION</Text>
                <Card style={[s.proseCard, { borderLeftWidth: 4, borderLeftColor: colors.green }]}>
                  <Text style={s.prose}>{m.concl}</Text>
                </Card>
              </>
            ) : null}

        {m.keywords?.length ? (
          <>
            <Text style={[s.kicker, { marginTop: 22 }]}>KEYWORDS THE EXAMINER LOOKS FOR</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {m.keywords.map((k, i) => (
                <View key={`${k}-${i}`} style={s.keyword}><Text style={s.keywordText}>{k}</Text></View>
              ))}
            </View>
          </>
        ) : null}

        {m.adds?.length ? (
          <>
            <Text style={[s.kicker, { marginTop: 22 }]}>VALUE ADDITIONS</Text>
            <Card style={{ padding: 16, gap: 9 }}>
              {m.adds.map((a, i) => (
                <View key={`${a}-${i}`} style={{ flexDirection: 'row', gap: 9 }}>
                  <Text style={{ color: colors.accent, fontWeight: '900' }}>+</Text>
                  <Text style={s.addText}>{a}</Text>
                </View>
              ))}
            </Card>
          </>
        ) : null}

        {m.remark ? (
          <>
            <Text style={[s.kicker, { marginTop: 22 }]}>EXAMINER'S REMARK</Text>
            <Card style={[s.proseCard, { backgroundColor: '#FFFBF7', borderColor: '#F0E0CE' }]}>
              <Text style={s.prose}>{m.remark}</Text>
            </Card>
          </>
        ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

/* --------------------------- my evaluations --------------------------- */
function MyEvals() {
  const { state, set } = useApp();
  const insets = useSafeAreaInsets();
  const evalsQ = useAiEvaluations({ limit: 15, offset: 0 }, { enabled: state.mainsOpen && state.mainsStage === 'myeval' });

  const list = useMemo(() => {
    const raw = evalsQ.data?.evaluations || evalsQ.data?.rows || evalsQ.data;
    if (!Array.isArray(raw)) return [];
    return raw.map((e) => {
      const score = Number(e.overall_score ?? e.score ?? 0);
      const max = Number(e.maximum_marks ?? e.max_marks ?? 10);
      const band = score / Math.max(1, max) >= 0.7 ? 'Strong' : score / Math.max(1, max) >= 0.5 ? 'Good' : 'Needs work';
      return {
        id: e.id,
        paper: e.subject || e.paper || 'GS',
        q: e.question?.question_en || e.Question?.question_en || e.question_text || 'Mains Answer Evaluation',
        score: `${score}/${max}`,
        marks: max,
        date: e.created_at ? String(e.created_at).slice(0, 10) : '',
        band,
        bandBg: band === 'Needs work' ? colors.redBg : colors.greenBg,
        bandFg: band === 'Needs work' ? colors.red : colors.green,
      };
    });
  }, [evalsQ.data]);

  return (
    <View style={{ flex: 1 }}>
      <Head title="My evaluations" onBack={() => set({ mainsOpen: false })} />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: Math.max(insets.bottom, 20) + 20 }}>
        {evalsQ.loading && !list.length ? <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 20 }} /> : null}
        <ErrorNote message={evalsQ.error} />
        {!evalsQ.loading && !evalsQ.error && !list.length ? (
          <Card style={{ padding: 20, alignItems: 'center' }}>
            <Text style={s.evalQ}>No evaluated answers yet.</Text>
          </Card>
        ) : null}
        <View style={{ gap: 13 }}>
          {list.map((e) => (
            <Card
              key={e.id}
              onPress={() => set({
                mainsStage: 'report',
                mEvalId: e.id,
                mEvalResult: null,
                mPaperSel: e.paper,
                mQtext: e.q,
                mMarks: e.marks,
                mEvalError: null,
                mEvalErrorCode: null,
                mEvalPending: false,
              })}
              style={{ padding: 16 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <Tag label={e.paper} bg={colors.accentTint} fg={colors.accentDark} />
                <Tag label={e.band} bg={e.bandBg} fg={e.bandFg} />
                {e.date ? <Text style={s.metaRight}>{e.date}</Text> : null}
              </View>
              <Text style={s.evalQ}>{e.q}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 13 }}>
                <Text style={s.evalScore}>{e.score}</Text>
                <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={s.viewReport}>View report</Text>
                  <Icon name="chevronRight" size={15} color={colors.accent} strokeWidth={2.6} />
                </View>
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

/* --------------------------- sample answer --------------------------- */
function SampleSheet() {
  const { state, set } = useApp();
  return (
    <Sheet visible={state.mSampleOpen} onClose={() => set({ mSampleOpen: false })}>
      <View style={{ paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={[s.sheetTitle, { fontSize: 19 }]}>Sample answer</Text>
            <Text style={s.sheetSub}>GS 1 · handwritten · topper copy</Text>
          </View>
          <View style={[s.tile44, { backgroundColor: colors.accentTint, borderRadius: 14 }]}>
            <Icon name="download" size={22} color={colors.accentDark} strokeWidth={2.2} />
          </View>
        </View>
        <View style={s.sampleSheetBox}>
          {Array.from({ length: 11 }).map((_, i) => (
            <View key={i} style={s.ruledLine} />
          ))}
          <View style={s.sampleCenter}>
            <Icon name="image" size={34} color="#C9C1B6" strokeWidth={1.8} />
            <Text style={s.sampleHint}>HANDWRITTEN ANSWER IMAGE</Text>
          </View>
        </View>
        <Btn label="Download sample" icon="download" height={52} style={{ marginTop: 16 }} onPress={() => set({ mSampleOpen: false })} />
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  head: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingBottom: 14,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  square: {
    width: 36, height: 36, borderRadius: 11, borderWidth: 1.5, borderColor: colors.borderSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  headTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  headSub: { fontSize: 12, color: colors.muted, fontWeight: '500' },
  kicker: { fontSize: 11.5, fontWeight: '700', color: colors.muted, letterSpacing: 0.5, marginBottom: 11, marginHorizontal: 2 },
  textarea: {
    width: '100%', minHeight: 104, borderRadius: 16, borderWidth: 1.6, borderColor: colors.border,
    backgroundColor: colors.white, padding: 14, fontSize: 14.5, lineHeight: 22, color: colors.ink,
    textAlignVertical: 'top',
  },
  darkChip: {
    flex: 1, height: 44, borderRadius: 13, borderWidth: 1.6,
    alignItems: 'center', justifyContent: 'center',
  },
  darkChipText: { fontSize: 14, fontWeight: '600' },
  dropZone: {
    borderRadius: 18, borderWidth: 1.8, borderStyle: 'dashed', borderColor: '#DCC7B5',
    backgroundColor: '#FFFBF7', paddingVertical: 22, paddingHorizontal: 16, alignItems: 'center',
  },
  tile52: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tile44: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dropTitle: { fontSize: 15.5, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  dropSub: { fontSize: 12.5, color: colors.muted, fontWeight: '500', marginTop: 2 },
  sheetTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  sheetSub: { fontSize: 12.5, color: colors.muted, fontWeight: '500', marginTop: 2 },
  uploadRow: {
    flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, borderRadius: 16,
    borderWidth: 1.5, borderColor: colors.borderSoft, backgroundColor: colors.white,
  },
  uploadTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  uploadSub: { fontSize: 12, color: colors.muted, fontWeight: '500', marginTop: 1 },
  sheetCancel: {
    marginTop: 14, height: 48, borderRadius: 26, borderWidth: 1.6, borderColor: colors.borderWarm,
    backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center',
  },
  sheetCancelText: { fontSize: 14.5, fontWeight: '600', color: colors.ink },
  okBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12, borderRadius: 14,
    backgroundColor: colors.greenBg, borderWidth: 1, borderColor: '#CBEBD6',
  },
  okText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#22703a', lineHeight: 17 },
  preview: { width: '100%', height: 180, borderRadius: 16, marginTop: 14 },
  footer: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 13,
    borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white,
  },
  footerGhostSm: {
    width: 110, height: 52, borderRadius: 28, borderWidth: 1.6, borderColor: colors.borderWarm,
    alignItems: 'center', justifyContent: 'center',
  },
  footerGhost: {
    height: 52, paddingHorizontal: 16, borderRadius: 28, borderWidth: 1.6, borderColor: colors.borderWarm,
    flexDirection: 'row', alignItems: 'center', gap: 7,
  },
  footerGhostText: { fontSize: 14.5, fontWeight: '600', color: colors.ink },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  spinWrap: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center' },
  spinner: {
    position: 'absolute', width: 88, height: 88, borderRadius: 44, borderWidth: 6,
    borderColor: colors.borderSoft, borderTopColor: colors.accent, borderRightColor: colors.accent,
  },
  spinInner: {
    width: 66, height: 66, borderRadius: 33, backgroundColor: '#F6F4F1',
    alignItems: 'center', justifyContent: 'center',
  },
  evalTitle: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, marginTop: 22, color: colors.ink },
  evalSub: { fontSize: 13.5, color: colors.muted, textAlign: 'center', marginTop: 6, lineHeight: 20, maxWidth: 260 },
  stepDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.accentTint, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 13, fontWeight: '500', color: '#5a5f6b' },
  pdfPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 13,
    borderRadius: 20, backgroundColor: colors.accentTint,
  },
  pdfPillText: { fontSize: 12.5, fontWeight: '700', color: colors.accentDark },
  metaRight: { marginLeft: 'auto', fontSize: 12, color: colors.muted, fontWeight: '600' },
  reportQ: { fontSize: 15.5, fontWeight: '500', lineHeight: 22, marginTop: 11, color: colors.ink },
  coreBox: { borderRadius: 18, backgroundColor: '#EAF0FF', borderWidth: 1, borderColor: '#D2E0FF', paddingVertical: 15, paddingHorizontal: 16, gap: 9 },
  coreDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.blue, marginTop: 7 },
  coreText: { flex: 1, fontSize: 13, lineHeight: 20, color: '#26386e', fontWeight: '500' },
  scoreCard: { paddingVertical: 13, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 13 },
  scoreText: { fontSize: 20, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  scoreTrack: { flex: 1, height: 7, borderRadius: 6, backgroundColor: colors.track, justifyContent: 'center' },
  scoreFill: { height: '100%', borderRadius: 6 },
  scoreKnob: {
    position: 'absolute', width: 15, height: 15, borderRadius: 7.5, backgroundColor: '#fff',
    borderWidth: 3, borderColor: colors.accent, marginLeft: -7.5,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 13, paddingHorizontal: 16 },
  secDot: { width: 9, height: 9, borderRadius: 4.5 },
  secTitle: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
  secKicker: { fontSize: 10.5, fontWeight: '700', color: colors.muted, letterSpacing: 0.6 },
  secBody: { fontSize: 13.5, lineHeight: 21, color: colors.body, marginTop: 4 },
  secLabel: { fontSize: 11.5, fontWeight: '700' },
  secText: { fontSize: 13, lineHeight: 19, color: colors.body, marginTop: 2 },
  modelQ: { fontSize: 15, fontWeight: '600', lineHeight: 22, color: colors.ink },
  sampleTag: {
    marginTop: 14, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 5, paddingHorizontal: 12, borderRadius: 13, backgroundColor: '#F0EAFB',
  },
  sampleTagText: { fontSize: 11.5, fontWeight: '700', color: colors.purple },
  proseCard: { padding: 15 },
  prose: { fontSize: 14, lineHeight: 22, color: colors.body },
  pointRow: { paddingVertical: 13 },
  pointHead: { fontSize: 14.5, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  pointText: { fontSize: 13.5, lineHeight: 22, color: '#5a5f6b', marginTop: 5 },
  keyword: {
    paddingVertical: 7, paddingHorizontal: 13, borderRadius: 13, backgroundColor: colors.ink,
  },
  keywordText: { fontSize: 12.5, fontWeight: '600', color: colors.white },
  addText: { flex: 1, fontSize: 13.5, lineHeight: 20, color: colors.body },
  evalQ: { fontSize: 14.5, fontWeight: '500', lineHeight: 21, marginTop: 11, color: colors.ink },
  evalScore: { fontSize: 20, fontWeight: '700', color: colors.ink },
  viewReport: { fontSize: 12.5, fontWeight: '600', color: colors.accent },
  sampleSheetBox: {
    marginTop: 16, borderRadius: 16, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white,
    padding: 16, gap: 22, height: 300, justifyContent: 'center', overflow: 'hidden',
  },
  ruledLine: { height: 1, backgroundColor: '#EDF2F7' },
  sampleCenter: { position: 'absolute', alignSelf: 'center', alignItems: 'center', gap: 6 },
  sampleHint: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: '#C9C1B6' },
  inlineSheetWrap: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', zIndex: 50 },
  inlineBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(20,20,30,0.5)' },
  inlineSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 12,
    maxHeight: '85%',
    ...shadow.sheet,
  },
  grabber: {
    width: 42, height: 5, borderRadius: 5,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 12,
  },
  disclaimerBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12,
  },
  disclaimerLabel: { fontSize: 12, fontWeight: '700', color: colors.accentDark },
  disclaimerText: { flex: 1, fontSize: 11.5, lineHeight: 16, color: '#0068B2', fontWeight: '500' },
  remarkTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  secScorePill: {
    paddingVertical: 3, paddingHorizontal: 9, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  secScoreText: { fontSize: 12, fontWeight: '700' },
  submissionBox: {
    marginTop: 6, padding: 12, borderRadius: 12,
    backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB',
  },
  readMoreText: { fontSize: 12.5, fontWeight: '700', color: colors.accentDark },
});
