import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, Image, Animated, Easing, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { Overlay, GateErrorBanner } from '../components/ui';
import Icon from '../components/Icon';
import { StructuredResponseRenderer } from '../components/AiStructuredBlocks';
import { StructuredStreamEngine } from '../utils/StructuredStreamEngine';
import { isSubscriptionGateError } from '../api/helpers';
import { subscriptionsApi } from '../api/services/subscriptions';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useAiSuggestions, useAskChatbot, useAskChatbotImage, useCreateChatSession } from '../hooks/useAi';

function isSafeHttpsUrl(raw) {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return /^https:\/\/[^\s]+$/i.test(trimmed);
}

export default function AskAiOverlay() {
  const { state, activeCourse, set, update, go } = useApp();
  const { student } = useAuth();
  const studentId = student?.id ?? null;
  const insets = useSafeAreaInsets();
  const spin = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef(null);
  const msgSeqRef = useRef(0);
  const sessionIdRef = useRef(null);

  const [sessionId, setSessionId] = useState(null);
  const [draft, setDraft] = useState('');
  const [quotaError, setQuotaError] = useState(null);
  const [enlargedImage, setEnlargedImage] = useState(null);

  const suggestionsQ = useAiSuggestions(undefined, { enabled: Boolean(state.chatOpen) });
  const sessionMut = useCreateChatSession();
  const askMut = useAskChatbot();
  const imageMut = useAskChatbotImage();

  const isUpscCourse = useMemo(() => {
    const slug = String(activeCourse?.slug || '').toLowerCase();
    const name = String(state.course || '').toLowerCase();
    return slug === 'upsc' || slug === 'cse' || name.includes('upsc');
  }, [activeCourse?.slug, state.course]);

  useEffect(() => {
    if (!state.chatOpen) return undefined;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 3500, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin, state.chatOpen]);

  // Reset session and transient state when course or signed-in student changes
  useEffect(() => {
    sessionIdRef.current = null;
    setSessionId(null);
    setQuotaError(null);
    setDraft('');
    setEnlargedImage(null);
  }, [state.courseId, studentId]);

  const checkChatQuota = useCallback(async () => {
    setQuotaError(null);
    try {
      const statusRes = await subscriptionsApi.getStatus();
      const chatUsage = statusRes?.data?.usage?.chat;
      if (chatUsage && chatUsage.is_allowed === false) {
        setQuotaError({
          message: 'Daily AI chat limit reached. Upgrade to PRO for unlimited access.',
          errorCode: 'DAILY_LIMIT_EXCEEDED',
        });
        return false;
      }
    } catch {
      // Non-fatal: let backend checkChatLimit enforce quota authoritatively if status check fails
    }
    return true;
  }, []);

  const ask = useCallback(async (rawQuestion) => {
    const q = String(rawQuestion || '').trim();
    if (!q || askMut.loading) return;

    const allowed = await checkChatQuota();
    if (!allowed) return;

    const msgId = `m_${++msgSeqRef.current}_${Date.now()}`;
    update((st) => ({
      chatView: 'ask',
      chatCat: null,
      chatMsgs: [
        ...(st.chatMsgs || []),
        { id: msgId, q, a: '', blocks: [], suggestions: [], actions: [], images: [], pending: true, isBuffering: false },
      ],
    }));
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);

    let activeSessionId = sessionIdRef.current || sessionId;
    if (!activeSessionId) {
      const sRes = await sessionMut.mutate({
        sessionTitle: q.slice(0, 60),
        chatType: 'mentor_persona',
        ...(state.courseId ? { course_id: state.courseId } : {}),
        response_language: state.language || 'en',
        forceNew: true,
      });
      if (sRes.ok) {
        activeSessionId = sRes.data?.session_id || sRes.data?.id || null;
        if (activeSessionId) {
          sessionIdRef.current = activeSessionId;
          setSessionId(activeSessionId);
        }
      }
    }

    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const engine = new StructuredStreamEngine(requestId);
    let seenLength = 0;
    let lastFlushAt = 0;
    let pendingFlushTimer = null;

    const flushSnap = () => {
      lastFlushAt = Date.now();
      const snap = engine.getSnapshot();
      update((st) => ({
        chatMsgs: (st.chatMsgs || []).map((m) =>
          m.id === msgId
            ? {
                ...m,
                a: snap.textToRender,
                blocks: snap.blocks,
                suggestions: snap.suggestions,
                actions: snap.actions,
                isBuffering: snap.isBuffering,
              }
            : m
        ),
      }));
    };

    const onProgress = (accumulatedText) => {
      if (typeof accumulatedText !== 'string' || accumulatedText.length <= seenLength) return;
      const delta = accumulatedText.slice(seenLength);
      seenLength = accumulatedText.length;
      engine.processChunk(delta);
      const elapsed = Date.now() - lastFlushAt;
      if (elapsed >= 60) {
        if (pendingFlushTimer) {
          clearTimeout(pendingFlushTimer);
          pendingFlushTimer = null;
        }
        flushSnap();
      } else if (!pendingFlushTimer) {
        pendingFlushTimer = setTimeout(() => {
          pendingFlushTimer = null;
          flushSnap();
        }, 60 - elapsed);
      }
    };

    const askPromise = askMut.mutate({
      requestId,
      onProgress,
      payload: {
        session_id: activeSessionId,
        question: q,
        ...(state.courseId ? { course_id: state.courseId } : {}),
        request_id: requestId,
        isRetry: false,
        retryMessageId: null,
        language: state.language || 'en',
      },
    });

    const imagePromise = isUpscCourse
      ? imageMut.mutate({ question: q }).catch(() => ({ ok: false }))
      : Promise.resolve({ ok: false });

    const [res, imgRes] = await Promise.all([askPromise, imagePromise]);
    if (pendingFlushTimer) {
      clearTimeout(pendingFlushTimer);
      pendingFlushTimer = null;
    }

    let finalImages = [];
    if (imgRes?.ok) {
      const imgList = imgRes.data?.images || imgRes.data?.data?.images;
      if (Array.isArray(imgList)) {
        finalImages = imgList.filter((im) => im && isSafeHttpsUrl(im.image));
      }
    }

    if (res.ok) {
      const rawText = typeof res.data === 'string'
        ? res.data
        : res.data?.answer || res.data?.response || res.data?.message || 'Could not parse the AI response. Please try again.';
      if (rawText.length > seenLength) {
        engine.processChunk(rawText.slice(seenLength));
      }
      engine.finalizeStream();
      const snap = engine.getSnapshot();

      update((st) => ({
        chatMsgs: (st.chatMsgs || []).map((m) =>
          m.id === msgId
            ? {
                ...m,
                a: snap.textToRender,
                rawA: rawText,
                blocks: snap.blocks,
                suggestions: snap.suggestions,
                actions: snap.actions,
                images: finalImages,
                pending: false,
                isBuffering: false,
                isError: false,
              }
            : m
        ),
      }));
    } else {
      const errText = res.error || 'Could not get an answer right now.';
      update((st) => ({
        chatMsgs: (st.chatMsgs || []).map((m) =>
          m.id === msgId
            ? { ...m, a: errText, blocks: [], pending: false, isBuffering: false, isError: true }
            : m
        ),
      }));
    }
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
  }, [askMut, checkChatQuota, imageMut, isUpscCourse, sessionId, sessionMut, state.courseId, state.language, update]);

  // Topic prefilled from an article or error note asks immediately
  useEffect(() => {
    if (!state.chatOpen || !state.chatTopic) return;
    const topic = state.chatTopic;
    set({ chatTopic: '' });
    ask(topic);
  }, [state.chatOpen, state.chatTopic, set, ask]);

  const suggestions = useMemo(() => {
    const raw = suggestionsQ.data?.suggestions || suggestionsQ.data?.rows || suggestionsQ.data;
    if (!Array.isArray(raw)) return [];
    return raw.map((item) => ({
      id: item.id,
      category: String(item.category || '').toLowerCase(),
      text: (state.language === 'hi' ? (item.question_hi || item.question_en) : (item.question_en || item.question_hi)) || item.question || '',
    })).filter((x) => x.text);
  }, [suggestionsQ.data, state.language]);

  const handleSuggestionTap = useCallback((text) => {
    const lower = String(text || '').toLowerCase();
    if (lower.includes('study plan')) {
      set({ chatOpen: false });
      go.planner();
      return;
    }
    if (lower.includes('goal')) {
      set({ chatOpen: false });
      go.home();
      return;
    }
    ask(text);
  }, [ask, go, set]);

  const handlePracticeMcqKeyword = useCallback((keyword) => {
    const prompt = state.language === 'hi'
      ? `"${keyword}" पर 3 MCQ दें`
      : `Give me 3 MCQ on "${keyword}"`;
    ask(prompt);
  }, [ask, state.language]);

  if (!state.chatOpen) return null;

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const msgs = state.chatMsgs || [];
  const isAsk = state.chatView === 'ask';

  const catQs = state.chatCat === 'learn'
    ? suggestions.filter((x) => x.category.includes('learn') || x.category.includes('concept') || !x.category.includes('strat'))
    : state.chatCat === 'strategy'
      ? suggestions.filter((x) => x.category.includes('strat') || x.category.includes('plan'))
      : [];
  const sheetList = catQs.length ? catQs : suggestions;
  const homeQuickSuggestions = suggestions.slice(0, 3);

  const back = () => {
    if (enlargedImage) setEnlargedImage(null);
    else if (state.chatCat) set({ chatCat: null });
    else if (isAsk) set({ chatView: 'home', chatMsgs: [], chatCat: null });
    else {
      setQuotaError(null);
      set({ chatOpen: false });
    }
  };

  const onSendDraft = () => {
    if (!draft.trim() || askMut.loading) return;
    const q = draft.trim();
    setDraft('');
    ask(q);
  };

  const lastMsgIsError = Boolean(isAsk && msgs.length && msgs[msgs.length - 1]?.isError);
  const askIsGateError = Boolean(askMut.errorCode && isSubscriptionGateError(askMut.errorCode));
  const hideAskErrorInBanner = lastMsgIsError && !askIsGateError;
  const activeError = quotaError?.message || (hideAskErrorInBanner ? null : askMut.error) || sessionMut.error || suggestionsQ.error;
  const activeErrCode = quotaError?.errorCode || (hideAskErrorInBanner ? null : askMut.errorCode) || sessionMut.errorCode || suggestionsQ.errorCode;

  return (
    <Overlay visible onRequestClose={back} backgroundColor={colors.canvas}>
      <KeyboardAvoidingView style={{ flex: 1, paddingTop: insets.top }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={s.head}>
          <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back" style={s.square}>
            <Icon name="arrowLeft" size={18} color={colors.ink} />
          </Pressable>
          <View style={s.avatarWrap}>
            <Animated.View style={[s.avatarRing, { transform: [{ rotate }] }]} />
            <Image source={require('../assets/TheAbhyaas-icon.png')} style={s.avatar} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>Abhyas AI</Text>
            <Text style={s.online}>● {state.course} mentor</Text>
          </View>
          <Pressable
            onPress={() => { setQuotaError(null); set({ chatOpen: false }); }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close chat"
            style={s.closeX}
          >
            <Icon name="close" size={18} color={colors.faint} strokeWidth={2.2} />
          </Pressable>
        </View>

        {!isAsk ? (
          <ScrollView contentContainerStyle={s.homeWrap} showsVerticalScrollIndicator={false}>
            <View style={{ width: 118, height: 118, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
              <Animated.View style={[s.orbRing, { transform: [{ rotate }] }]} />
              <Image source={require('../assets/abhyas-logo.png')} style={s.orb} />
            </View>
            <Text style={s.homeTitle}>How can I help you prepare?</Text>
            <Text style={s.homeSub}>Pick a mode or ask any {state.course} doubt below.</Text>

            <View style={{ flexDirection: 'row', gap: 14, marginTop: 28, width: '100%' }}>
              <ModeCard
                title="Strategy & planning"
                sub="Plan your prep"
                icon="compass"
                tint={colors.accent}
                onPress={() => set({ chatCat: 'strategy' })}
              />
              <ModeCard
                title="Learn a concept"
                sub="Understand concepts"
                icon="bookOpen"
                tint={colors.blue}
                onPress={() => set({ chatCat: 'learn' })}
              />
            </View>

            {homeQuickSuggestions.length > 0 ? (
              <View style={s.quickSugWrap}>
                <Text style={s.sectionKicker}>SUGGESTED FOR {String(state.course || 'YOU').toUpperCase()}</Text>
                <View style={s.chipWrap}>
                  {homeQuickSuggestions.map((item) => (
                    <Pressable key={item.id ?? item.text} onPress={() => handleSuggestionTap(item.text)} style={s.quickChip}>
                      <Text style={s.quickChipText}>{item.text}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        ) : (
          <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 18, gap: 16 }}>
            {msgs.map((m, i) => {
              const followUps = (!m.pending && !m.isError)
                ? (Array.isArray(m.suggestions) && m.suggestions.length ? m.suggestions : (Array.isArray(m.next) ? m.next : []))
                : [];
              const mcqAction = (!m.pending && !m.isError && Array.isArray(m.actions))
                ? m.actions.find((a) => a?.type === 'practice_mcq' && Array.isArray(a.keywords) && a.keywords.length > 0)
                : null;
              const imgs = (!m.pending && !m.isError && Array.isArray(m.images)) ? m.images : [];

              return (
                <View key={m.id ?? i} style={{ gap: 12 }}>
                  <View style={s.bubbleUser}><Text style={s.bubbleUserText}>{m.q}</Text></View>
                  <View style={s.aiRow}>
                    <Image source={require('../assets/TheAbhyaas-icon.png')} style={s.aiAvatar} />
                    <View style={s.bubbleAi}>
                      {m.pending && !m.a && !(m.blocks?.length) ? (
                        <View style={s.thinkingRow}>
                          <ActivityIndicator size="small" color={colors.accent} />
                          <Text style={s.thinkingText}>Thinking…</Text>
                        </View>
                      ) : (
                        <StructuredResponseRenderer
                          rawText={m.a}
                          parsedBlocks={m.blocks || []}
                          isBuffering={Boolean(m.isBuffering)}
                          isError={Boolean(m.isError)}
                          onRegenerate={() => ask(m.q)}
                        />
                      )}

                      {imgs.length > 0 ? (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.imgStrip}>
                          {imgs.map((imgObj, idx) => (
                            <Pressable key={idx} onPress={() => setEnlargedImage(imgObj)} style={s.imgThumbCard}>
                              <Image source={{ uri: imgObj.image }} style={s.imgThumb} resizeMode="cover" />
                              {imgObj.tag ? <Text style={s.imgTag}>{imgObj.tag}</Text> : null}
                            </Pressable>
                          ))}
                        </ScrollView>
                      ) : null}
                    </View>
                  </View>

                  {followUps.length > 0 ? (
                    <View style={s.auxSection}>
                      <Text style={s.sectionKicker}>YOU CAN ALSO ASK</Text>
                      <View style={{ gap: 8 }}>
                        {followUps.map((fq, fIdx) => (
                          <Pressable key={`${fq}_${fIdx}`} onPress={() => handleSuggestionTap(fq)} style={s.followUpCard}>
                            <Icon name="sparkle" size={15} color={colors.accent} fill={colors.accent} strokeWidth={1.2} />
                            <Text style={s.followUpText}>{fq}</Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {mcqAction ? (
                    <View style={s.auxSection}>
                      <Text style={s.sectionKicker}>⚡ PRACTICE MCQS ON</Text>
                      <View style={s.chipWrap}>
                        {mcqAction.keywords.map((kw, kIdx) => (
                          <Pressable key={`${kw}_${kIdx}`} onPress={() => handlePracticeMcqKeyword(kw)} style={s.mcqKeyChip}>
                            <Text style={s.mcqKeyText}>{kw}</Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>
        )}

        <GateErrorBanner
          error={activeError}
          errorCode={activeErrCode}
          onRetry={suggestionsQ.error && !quotaError && !askMut.error && !sessionMut.error ? suggestionsQ.refetch : undefined}
          onUpgrade={() => { setQuotaError(null); set({ chatOpen: false }); go.openPro(); }}
          style={{ paddingHorizontal: 16, paddingBottom: 8 }}
        />

        <View style={[s.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Ask any doubt…"
            placeholderTextColor={colors.mutedLight}
            onSubmitEditing={onSendDraft}
            returnKeyType="send"
            multiline
            maxLength={2000}
            style={s.input}
          />
          <Pressable
            onPress={onSendDraft}
            disabled={!draft.trim() || askMut.loading}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            accessibilityState={{ disabled: !draft.trim() || askMut.loading }}
            style={[s.send, (!draft.trim() || askMut.loading) && { opacity: 0.5 }]}
          >
            <Icon name="send" size={20} color="#fff" strokeWidth={2.2} />
          </Pressable>
        </View>

        {state.chatCat ? (
          <View style={s.inlineSheetWrap}>
            <Pressable style={s.inlineBackdrop} onPress={() => set({ chatCat: null })} />
            <View style={[s.inlineSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={s.grabber} />
              <View style={{ paddingHorizontal: 20 }}>
                <Text style={s.sheetTitle}>
                  {state.chatCat === 'learn' ? 'Learn a concept' : 'Strategy & planning'}
                </Text>
                <Text style={s.sheetSub}>Tap a question to ask instantly</Text>
                {suggestionsQ.loading && !sheetList.length ? (
                  <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 20 }} />
                ) : (
                  <ScrollView style={{ maxHeight: 360, marginTop: 16 }} contentContainerStyle={{ gap: 10 }} showsVerticalScrollIndicator={false}>
                    {sheetList.length ? sheetList.map((q) => (
                      <Pressable
                        key={q.id ?? q.text}
                        onPress={() => { set({ chatCat: null }); ask(q.text); }}
                        style={s.catRow}
                      >
                        <View style={s.catIcon}><Icon name="sparkle" size={15} color={colors.accent} fill={colors.accent} strokeWidth={1.2} /></View>
                        <Text style={s.catText}>{q.text}</Text>
                        <Icon name="chevronRight" size={18} color="#C9C1B6" strokeWidth={2.6} />
                      </Pressable>
                    )) : (
                      <Text style={s.sheetSub}>No preset suggestions yet — type your question below.</Text>
                    )}
                  </ScrollView>
                )}
              </View>
            </View>
          </View>
        ) : null}

        {enlargedImage ? (
          <Pressable style={s.inlineLightbox} onPress={() => setEnlargedImage(null)}>
            <View style={s.lightboxCard}>
              {enlargedImage?.image ? (
                <Image source={{ uri: enlargedImage.image }} style={s.lightboxImg} resizeMode="contain" />
              ) : null}
              {enlargedImage?.tag ? <Text style={s.lightboxTag}>{enlargedImage.tag}</Text> : null}
            </View>
          </Pressable>
        ) : null}
      </KeyboardAvoidingView>
    </Overlay>
  );
}

function ModeCard({ title, sub, icon, tint, onPress }) {
  const isAccent = tint === colors.accent;
  return (
    <Pressable onPress={onPress} style={[s.modeCard, { borderColor: isAccent ? '#FBD9C4' : '#C8D6FF' }]}>
      <View style={[s.modeIcon, { backgroundColor: isAccent ? colors.accentTint : colors.blueBg }]}>
        <Icon name={icon} size={26} color={isAccent ? colors.accentDark : colors.blue} />
      </View>
      <View style={{ alignItems: 'center' }}>
        <Text style={s.modeTitle}>{title}</Text>
        <Text style={s.modeSub}>{sub}</Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  head: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.white,
  },
  square: {
    width: 36, height: 36, borderRadius: 11, borderWidth: 1.5, borderColor: colors.borderSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarWrap: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  avatarRing: {
    position: 'absolute', width: 40, height: 40, borderRadius: 20,
    borderWidth: 2.5, borderColor: colors.accent, borderRightColor: '#FFD97A', borderBottomColor: 'transparent',
  },
  avatar: { width: 32, height: 32, borderRadius: 16, resizeMode: 'contain', backgroundColor: '#fff' },
  name: { fontSize: 15.5, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  online: { fontSize: 11, color: colors.green, fontWeight: '600' },
  closeX: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  homeWrap: { paddingHorizontal: 22, paddingVertical: 26, alignItems: 'center', flexGrow: 1, justifyContent: 'center' },
  orbRing: {
    position: 'absolute', width: 136, height: 136, borderRadius: 68,
    borderWidth: 5, borderColor: colors.accent, borderRightColor: '#FFD97A', borderTopColor: colors.accentDark,
    opacity: 0.9,
  },
  orb: { width: 118, height: 118, borderRadius: 59, resizeMode: 'contain', backgroundColor: '#fff' },
  homeTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4, marginTop: 26, color: colors.ink, textAlign: 'center' },
  homeSub: { fontSize: 14, color: colors.muted, fontWeight: '500', marginTop: 6, maxWidth: 260, lineHeight: 21, textAlign: 'center' },
  modeCard: {
    flex: 1, borderRadius: 22, borderWidth: 2, backgroundColor: colors.white,
    paddingVertical: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center',
    gap: 13, minHeight: 158,
  },
  modeIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  modeTitle: { fontSize: 16.5, fontWeight: '700', letterSpacing: -0.2, color: colors.ink, textAlign: 'center' },
  modeSub: { fontSize: 12, color: colors.muted, fontWeight: '500', lineHeight: 17, marginTop: 3, textAlign: 'center' },

  quickSugWrap: { width: '100%', marginTop: 22, gap: 10 },
  sectionKicker: { fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: colors.muted },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChip: {
    backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft,
    borderRadius: 16, paddingVertical: 8, paddingHorizontal: 13,
  },
  quickChipText: { fontSize: 13, fontWeight: '600', color: colors.ink },

  bubbleUser: {
    alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: colors.accent,
    paddingVertical: 11, paddingHorizontal: 15,
    borderTopLeftRadius: 19, borderTopRightRadius: 19, borderBottomLeftRadius: 19, borderBottomRightRadius: 5,
  },
  bubbleUserText: { color: '#fff', fontSize: 14, fontWeight: '500', lineHeight: 20 },
  aiRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start', maxWidth: '96%' },
  aiAvatar: { width: 28, height: 28, borderRadius: 8, resizeMode: 'contain', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line },
  bubbleAi: {
    flex: 1, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line,
    paddingVertical: 13, paddingHorizontal: 15,
    borderTopLeftRadius: 5, borderTopRightRadius: 19, borderBottomLeftRadius: 19, borderBottomRightRadius: 19,
  },
  thinkingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thinkingText: { fontSize: 13.5, color: colors.muted, fontWeight: '500' },

  imgStrip: { gap: 10, paddingTop: 12 },
  imgThumbCard: { borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: '#FAF8F5', padding: 6, alignItems: 'center' },
  imgThumb: { width: 170, height: 120, borderRadius: 8 },
  imgTag: { fontSize: 11, fontWeight: '600', color: colors.accentDark, marginTop: 6 },

  auxSection: { paddingLeft: 37, gap: 8 },
  mcqKeyChip: {
    backgroundColor: '#FFF4EB', borderWidth: 1, borderColor: '#FFD8BA',
    borderRadius: 16, paddingVertical: 8, paddingHorizontal: 12,
  },
  mcqKeyText: { fontSize: 13, fontWeight: '600', color: colors.accentDark },
  followUpCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start',
    backgroundColor: colors.white, borderWidth: 1.5, borderColor: '#FBD9C4',
    borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14,
  },
  followUpText: { flexShrink: 1, fontSize: 13.5, fontWeight: '600', color: colors.accentDark, lineHeight: 19 },

  composer: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12,
    backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line, alignItems: 'center',
  },
  input: {
    flex: 1, minHeight: 46, maxHeight: 110, borderRadius: 24, backgroundColor: colors.cream,
    paddingHorizontal: 16, paddingVertical: 12, fontSize: 14, color: colors.ink,
  },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  sheetSub: { fontSize: 12.5, color: colors.muted, fontWeight: '500', marginTop: 2 },
  catRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 15, borderRadius: 16,
    backgroundColor: '#F6F4F1', borderWidth: 1, borderColor: colors.line,
  },
  catIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.accentTint, alignItems: 'center', justifyContent: 'center' },
  catText: { flex: 1, fontSize: 14.5, fontWeight: '600', color: colors.ink, lineHeight: 20 },

  inlineSheetWrap: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', zIndex: 40 },
  inlineBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(20,20,30,0.5)' },
  inlineSheet: {
    backgroundColor: colors.white, borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingTop: 12, maxHeight: '85%',
  },
  grabber: {
    width: 42, height: 5, borderRadius: 5, backgroundColor: colors.border,
    alignSelf: 'center', marginBottom: 12,
  },
  inlineLightbox: {
    ...StyleSheet.absoluteFillObject, zIndex: 50,
    backgroundColor: 'rgba(0,0,0,0.85)', alignItems: 'center', justifyContent: 'center', padding: 20,
  },
  lightboxCard: { width: '100%', maxHeight: '85%', alignItems: 'center', gap: 10 },
  lightboxImg: { width: '100%', height: 320, borderRadius: 12 },
  lightboxTag: { color: '#fff', fontSize: 13, fontWeight: '600' },
});
