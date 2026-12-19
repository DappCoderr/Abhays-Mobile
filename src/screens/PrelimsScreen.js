import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { Card } from '../components/ui';
import { Badge, Text as UIText } from '../components/reusables';
import Icon from '../components/Icon';
import Translate, { useTranslate } from '../components/Translate';
import { useApp } from '../context/AppContext';

export default function PrelimsScreen() {
  const { state, activeCourseName, go } = useApp();
  const courseLabel = activeCourseName || state.course;
  const pyqTitle = useTranslate('PYQs');
  const testTitle = useTranslate('Daily Practice Test');
  const createTitle = useTranslate('Create Your Own Test');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: 18, paddingBottom: 96 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={s.h1}><Translate>Prelims</Translate></Text>
      <Text style={s.sub}><Translate>Previous-year questions, daily tests, and your own custom sets — all in one place.</Translate></Text>

      <View style={s.gridRow}>
        <Card onPress={go.practice} style={s.bigTile}>
          <View style={s.tileTop}>
            <View style={[s.tile52, { backgroundColor: colors.accentTint }]}>
              <Icon name="book" size={26} color={colors.accentDark} />
            </View>
            <Badge variant="brand" style={s.compactBadge} textStyle={s.compactBadgeText}>
              <UIText>SOLVED</UIText>
            </Badge>
          </View>
          <View style={s.tileBottom}>
            <Text style={s.tileTitle} numberOfLines={2}>{pyqTitle}</Text>
            <Text style={s.tileSub} numberOfLines={3}>
              {courseLabel ? `${courseLabel} · topic & year sets` : 'Topic & year-wise solved sets'}
            </Text>
          </View>
        </Card>

        <Card onPress={go.tests} style={s.bigTile}>
          <View style={s.tileTop}>
            <View style={[s.tile52, { backgroundColor: colors.blueBg }]}>
              <Icon name="idCard" size={26} color={colors.blue} />
            </View>
            <Badge variant="info" style={s.compactBadge} textStyle={s.compactBadgeText}>
              <UIText>MOCKS</UIText>
            </Badge>
          </View>
          <View style={s.tileBottom}>
            <Text style={s.tileTitle} numberOfLines={2}>{testTitle}</Text>
            <Text style={s.tileSub} numberOfLines={3}><Translate>Sectional & full-length mocks</Translate></Text>
          </View>
        </Card>
      </View>

      <Card onPress={go.createTest} style={s.rowCard}>
        <View style={[s.tile52, { backgroundColor: colors.greenBg }]}>
          <Icon name="sliders" size={26} color={colors.green} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={s.tileTitle} numberOfLines={2}>{createTitle}</Text>
            <Badge variant="success" style={s.compactBadge} textStyle={s.compactBadgeText}>
              <UIText>CUSTOM</UIText>
            </Badge>
          </View>
          <Text style={s.rowSub} numberOfLines={2}><Translate>Pick subjects, difficulty & question type</Translate></Text>
        </View>
        <Icon name="chevronRight" size={20} color="#C9C1B6" strokeWidth={2.6} />
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h1: { fontSize: 23, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  sub: { fontSize: 13.5, color: colors.muted, fontWeight: '500', marginTop: 3, lineHeight: 20 },
  gridRow: { flexDirection: 'row', alignItems: 'stretch', gap: 13, marginTop: 18 },
  bigTile: { flex: 1, minHeight: 168, padding: 16, justifyContent: 'space-between' },
  tileTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  tileBottom: { marginTop: 14 },
  tile52: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  compactBadge: { paddingHorizontal: 8, paddingVertical: 3 },
  compactBadgeText: { fontSize: 9.5, letterSpacing: 0.4 },
  tileTitle: { fontSize: 16, fontWeight: '700', lineHeight: 21, letterSpacing: -0.2, color: colors.ink },
  tileSub: { fontSize: 12, color: colors.muted, fontWeight: '500', marginTop: 3, lineHeight: 16 },
  rowCard: { marginTop: 13, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowSub: { fontSize: 12.5, color: colors.muted, fontWeight: '500', marginTop: 3, lineHeight: 17 },
});
