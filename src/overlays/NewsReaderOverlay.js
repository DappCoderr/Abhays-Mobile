import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { Overlay, ErrorNote } from '../components/ui';
import NewsArticleBody from '../components/NewsArticleBody';
import Icon from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useNewsArticle, useToggleNewsBookmark } from '../hooks/useNews';
import { normalizeNewsArticle } from '../utils/newsNormalizer';

export default function NewsReaderOverlay() {
  const { state, set, update, go } = useApp();
  const insets = useSafeAreaInsets();
  const toggleMut = useToggleNewsBookmark();
  const parsedId = Number(state.newsArticleId);
  const liveId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
  const articleQ = useNewsArticle(liveId, { enabled: Boolean(state.newsOpen && liveId && !state.newsArticle) });

  if (!state.newsOpen) return null;

  const rawArt = state.newsArticle || articleQ.data || null;
  const close = () => set({ newsOpen: false, newsArticle: null, newsArticleId: null });

  if (!rawArt) {
    return (
      <Overlay visible onRequestClose={close} backgroundColor={colors.canvas}>
        <View style={{ flex: 1 }}>
          <View style={[s.head, { paddingTop: insets.top + 14 }]}>
            <Pressable onPress={close} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back" style={s.square}>
              <Icon name="arrowLeft" size={18} color={colors.ink} />
            </Pressable>
            <Text style={s.headTitle}>News</Text>
          </View>
          <View style={{ padding: 20, alignItems: 'center', gap: 12 }}>
            {articleQ.loading ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <>
                <ErrorNote message={articleQ.error || 'Article not available.'} style={{ width: '100%' }} />
                {liveId ? (
                  <Pressable onPress={articleQ.refetch} hitSlop={8} accessibilityRole="button" style={s.retryBtn}>
                    <Text style={s.retryText}>Retry</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        </View>
      </Overlay>
    );
  }

  const art = normalizeNewsArticle(rawArt, state.language || 'en');
  const saved = art.id in state.newsSaved ? Boolean(state.newsSaved[art.id]) : art.bookmarked;

  const onToggleSave = async () => {
    if (toggleMut.loading) return;
    update((st) => ({ newsSaved: { ...st.newsSaved, [art.id]: !saved } }));
    const numericArtId = Number(art.id);
    if (Number.isInteger(numericArtId) && numericArtId > 0) {
      const res = await toggleMut.mutate({ id: numericArtId });
      if (!res?.ok) {
        update((st) => ({ newsSaved: { ...st.newsSaved, [art.id]: saved } }));
      }
    }
  };

  return (
    <Overlay visible onRequestClose={close} backgroundColor={colors.canvas}>
      <View style={{ flex: 1 }}>
        <View style={[s.head, { paddingTop: insets.top + 14 }]}>
          <Pressable onPress={close} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back" style={s.square}>
            <Icon name="arrowLeft" size={18} color={colors.ink} />
          </Pressable>
          <Text style={s.headTitle}>News</Text>
          <Pressable onPress={onToggleSave} hitSlop={8} accessibilityRole="button" accessibilityLabel={saved ? 'Remove bookmark' : 'Save article'} style={s.saveBtn}>
            <Icon name="bookmark" size={15} color={saved ? colors.accent : colors.ink} fill={saved ? colors.accent : 'none'} />
            <Text style={s.saveText}>{saved ? 'Saved' : 'Save'}</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 18) + 20 }}>
          <LinearGradient colors={art.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
            <Text style={s.heroText}>{art.source || 'NEWS'}</Text>
            <View style={s.heroTag}><Text style={[s.heroTagText, { color: art.color }]} numberOfLines={1}>{art.cat}</Text></View>
          </LinearGradient>

          <View style={{ padding: 18 }}>
            <Text style={s.title}>{art.title}</Text>
            <View style={[s.metaRow, { marginBottom: 16 }]}>
              <Text style={s.metaText}>{art.source}</Text>
              <View style={s.metaDot} />
              <Text style={s.metaText}>{art.read} read</Text>
              <View style={s.metaDot} />
              <Text style={s.metaText}>{art.gs}</Text>
            </View>

            <NewsArticleBody article={art} />

            <Pressable onPress={() => { close(); go.openChat(`Explain: ${art.title}`); }} style={s.askBtn}>
              <Icon name="message" size={18} color={colors.accent} />
              <Text style={s.askText}>Ask AI about this story</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Overlay>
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
  headTitle: { flex: 1, fontSize: 16, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 13,
    borderRadius: 20, backgroundColor: colors.cream,
  },
  saveText: { color: colors.ink, fontSize: 12.5, fontWeight: '700' },
  hero: { height: 186, alignItems: 'center', justifyContent: 'center' },
  heroText: { fontSize: 12, fontWeight: '700', color: 'rgba(31,36,48,0.4)', letterSpacing: 1 },
  heroTag: {
    position: 'absolute', top: 14, left: 18, maxWidth: '72%', paddingVertical: 4, paddingHorizontal: 11,
    borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.9)',
  },
  heroTagText: { fontSize: 11.5, fontWeight: '700' },
  title: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4, lineHeight: 26, color: colors.ink },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 11 },
  metaText: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  metaDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#C9C1B6' },
  retryBtn: { paddingVertical: 9, paddingHorizontal: 20, borderRadius: 20, backgroundColor: colors.accentTint },
  retryText: { fontSize: 13.5, fontWeight: '700', color: colors.accentDark },
  askBtn: {
    marginTop: 18, height: 52, borderRadius: 28, backgroundColor: colors.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  askText: { color: '#fff', fontSize: 14.5, fontWeight: '600' },
});
