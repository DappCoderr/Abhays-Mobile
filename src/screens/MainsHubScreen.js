import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { Card } from '../components/ui';
import { Alert, AlertDescription, Badge, Button, Text as UIText } from '../components/reusables';
import Icon from '../components/Icon';
import Translate, { useTranslate } from '../components/Translate';
import { useApp } from '../context/AppContext';
import { usePyqFilters } from '../hooks/usePyq';

export default function MainsHubScreen() {
  const { go } = useApp();
  const filtersQ = usePyqFilters({ qtype: 'mains' });
  const mainsPyqTitle = useTranslate('Mains PYQs');
  const answerEvalTitle = useTranslate('Answer Evaluation');

  const mainsSubtitle = useMemo(() => {
    if (filtersQ.loading && !filtersQ.data) return 'Loading papers…';
    const rawYears = Array.isArray(filtersQ.data?.years)
      ? filtersQ.data.years.map(Number).filter((y) => Number.isFinite(y) && y > 1900)
      : [];
    const cats = Array.isArray(filtersQ.data?.categories) ? filtersQ.data.categories.filter(Boolean) : [];
    const yearSpan = rawYears.length
      ? `${Math.min(...rawYears)} – ${Math.max(...rawYears)}`
      : 'Previous-year papers';
    const paperLabel = cats.length ? `${cats[0]}–${cats[cats.length - 1]}` : 'GS 1–4';
    return rawYears.length && cats.length === 1 ? `${yearSpan} · ${cats[0]}` : `${yearSpan} · ${paperLabel}`;
  }, [filtersQ.data, filtersQ.loading]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: 18, paddingBottom: 110 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={s.h1}><Translate>Mains</Translate></Text>
      <Text style={s.sub}><Translate>Answer writing, evaluation and the full mains PYQ archive.</Translate></Text>

      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 13, marginTop: 18 }}>
        <Card onPress={go.mainsPyq} style={s.bigTile}>
          <View style={s.tileTop}>
            <View style={[s.tile52, { backgroundColor: colors.purpleBg }]}>
              <Icon name="bookOpen" size={26} color={colors.purple} />
            </View>
            <Badge variant="outline" style={[s.compactBadge, { backgroundColor: colors.purpleBg, borderColor: '#DDD0F7' }]} textStyle={[s.compactBadgeText, { color: colors.purple }]}>
              <UIText>GS 1–4</UIText>
            </Badge>
          </View>
          <View style={{ marginTop: 14 }}>
            <Text style={s.tileTitle} numberOfLines={2}>{mainsPyqTitle}</Text>
            <Text style={s.tileSub} numberOfLines={2}>{mainsSubtitle}</Text>
          </View>
        </Card>

        <Card onPress={go.mainsEval} style={s.bigTile}>
          <View style={s.tileTop}>
            <View style={[s.tile52, { backgroundColor: colors.accentTint }]}>
              <Icon name="edit" size={26} color={colors.accentDark} />
            </View>
            <Badge variant="brand" style={s.compactBadge} textStyle={s.compactBadgeText}>
              <UIText>AI</UIText>
            </Badge>
          </View>
          <View style={{ marginTop: 14 }}>
            <Text style={s.tileTitle} numberOfLines={2}>{answerEvalTitle}</Text>
            <Text style={s.tileSub} numberOfLines={2}><Translate>AI examiner scoring</Translate></Text>
          </View>
        </Card>
      </View>

      {filtersQ.error && !filtersQ.data ? (
        <Alert variant="destructive" style={{ marginTop: 14, alignItems: 'center' }}>
          <Icon name="alertCircle" size={18} color={colors.red} />
          <AlertDescription style={{ flex: 1, color: colors.red }}>{filtersQ.error}</AlertDescription>
          <Button variant="outline" size="sm" onPress={filtersQ.refetch} style={{ minHeight: 34, paddingHorizontal: 12 }}>
            <UIText style={{ fontSize: 12.5 }}>Retry</UIText>
          </Button>
        </Alert>
      ) : null}

      <Card style={{ marginTop: 13, padding: 17 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 15 }}>
          <View style={[s.tile52, { backgroundColor: '#EEF0F4', opacity: 0.5 }]}>
            <Icon name="clockAlt" size={26} color={colors.muted} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
              <Text style={[s.tileTitle, { opacity: 0.5 }]}><Translate>Daily Mains Question</Translate></Text>
              <Badge
                variant="success"
                style={[s.comingSoonTag, { backgroundColor: '#16A34A', borderColor: 'transparent' }]}
                textStyle={{ fontSize: 10, letterSpacing: 0.5, color: '#fff' }}
              >
                <UIText>COMING SOON</UIText>
              </Badge>
            </View>
            <Text style={[s.tileSub, { fontSize: 12.5, opacity: 0.5 }]}><Translate>One fresh question every day</Translate></Text>
          </View>
        </View>
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h1: { fontSize: 23, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  sub: { fontSize: 13.5, color: colors.muted, fontWeight: '500', marginTop: 3, lineHeight: 20 },
  bigTile: { flex: 1, padding: 16, minHeight: 168, justifyContent: 'space-between' },
  tileTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  tile52: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  compactBadge: { paddingHorizontal: 8, paddingVertical: 3 },
  compactBadgeText: { fontSize: 9.5, letterSpacing: 0.4 },
  tileTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2, color: colors.ink },
  tileSub: { fontSize: 12, color: colors.muted, fontWeight: '500', marginTop: 3, lineHeight: 16 },
  comingSoonTag: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 11,
    shadowColor: '#16A34A',
    shadowOpacity: 0.45,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
});
