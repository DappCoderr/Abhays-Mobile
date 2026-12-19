import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { colors } from '../theme';
import { Card, ErrorNote } from '../components/ui';
import { Avatar, AvatarFallback, Badge, Button, Separator, Text as UIText } from '../components/reusables';
import Icon from '../components/Icon';
import Translate, { useTranslate } from '../components/Translate';
import LanguageToggleButton from '../components/LanguageToggleButton';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { useSubscriptionStatus } from '../hooks/useSubscriptions';

const QUOTA_LABELS = [
  ['pyq', 'PYQ Practice'],
  ['system_test', 'Practice Tests'],
  ['create_test', 'Custom Tests'],
  ['ocr_eval', 'Answer Evaluation'],
  ['chat', 'Ask AI'],
  ['planner', 'Study Planner'],
];

export default function ProfileScreen() {
  const { student, signOut, refreshProfile, busy } = useAuth();
  const { state, set, go } = useApp();
  const subQ = useSubscriptionStatus();
  const upgradeLabel = useTranslate('Upgrade to PRO');
  const logoutLabel = useTranslate('Log out');
  const cancelLabel = useTranslate('Cancel');
  const logoutMsg = useTranslate('You will need your OTP to sign in again.');

  const name = student?.name || student?.fullName || 'Aspirant';
  const phone = student?.phone || student?.mobile || student?.phoneNumber || '';
  const initial = (name.trim()[0] || 'A').toUpperCase();

  const subData = subQ.data || {};
  const rawStudentPlan = typeof student?.plan === 'string'
    ? student.plan
    : (student?.plan?.name || student?.plan?.title || '');
  const planName = subData.plan?.name || subData.plan?.title || rawStudentPlan || (subData.hasActiveSubscription ? 'PRO' : 'Free');
  const usage = subData.usage || {};

  const confirmSignOut = () => {
    Alert.alert(logoutLabel, logoutMsg, [
      { text: cancelLabel, style: 'cancel' },
      { text: logoutLabel, style: 'destructive', onPress: signOut },
    ]);
  };

  const rows = [
    {
      icon: 'bookOpen',
      label: 'Active Course',
      value: state.course,
      onPress: () => {
        go.home();
        set({ courseOpen: true });
      },
    },
    { icon: 'globe', label: 'Language', toggle: true },
    {
      icon: 'star',
      label: 'Subscription Plan',
      value: planName,
      onPress: go.openPro,
    },
  ];

  const onRefresh = () => {
    refreshProfile();
    subQ.refetch();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
      <View style={s.topBar}>
        <Pressable onPress={go.home} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back" style={s.backBtn}>
          <Icon name="arrowLeft" size={20} color={colors.ink} />
        </Pressable>
        <Text style={s.title} numberOfLines={1}><Translate>Profile</Translate></Text>
        <Pressable onPress={onRefresh} hitSlop={10} accessibilityRole="button" accessibilityLabel="Refresh profile" style={{ marginLeft: 'auto', padding: 6 }}>
          <Icon name="refresh" size={19} color={colors.muted} />
        </Pressable>
      </View>

      <Card style={s.idCard}>
        <Avatar style={s.avatar}>
          <AvatarFallback>
            <Text style={s.avatarText}>{initial}</Text>
          </AvatarFallback>
        </Avatar>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={s.name} numberOfLines={1}>{name}</Text>
            <Badge variant={subData.hasActiveSubscription ? 'brand' : 'secondary'}>
              <UIText>{subData.hasActiveSubscription ? 'PRO' : 'FREE'}</UIText>
            </Badge>
          </View>
          {phone ? <Text style={s.phone} numberOfLines={1}>+91 {String(phone).slice(-10)}</Text> : null}
        </View>
      </Card>

      <Card style={{ marginTop: 14, paddingVertical: 4 }}>
        {rows.map((r, i) => (
          <View key={r.label}>
            {i > 0 ? <Separator style={{ marginHorizontal: 16, width: 'auto' }} /> : null}
            {r.onPress ? (
              <Pressable onPress={r.onPress} accessibilityRole="button" style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
                <Icon name={r.icon} size={19} color={colors.muted} />
                <Text style={s.rowLabel} numberOfLines={1}><Translate>{r.label}</Translate></Text>
                <View style={s.rowRight}>
                  <Text style={s.rowValue} numberOfLines={1}>{String(r.value || '—')}</Text>
                  <Icon name="chevronRight" size={16} color={colors.mutedLight} />
                </View>
              </Pressable>
            ) : (
              <View style={s.row}>
                <Icon name={r.icon} size={19} color={colors.muted} />
                <Text style={s.rowLabel} numberOfLines={1}><Translate>{r.label}</Translate></Text>
                <View style={{ marginLeft: 'auto' }}>
                  <LanguageToggleButton />
                </View>
              </View>
            )}
          </View>
        ))}
      </Card>

      <Card style={{ marginTop: 14, padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <Text style={s.sectionTitle}><Translate>Daily & Plan Limits</Translate></Text>
          {subQ.loading ? <ActivityIndicator size="small" color={colors.accent} /> : null}
        </View>
        {subQ.error && !subQ.data ? (
          <View style={{ marginBottom: 10 }}>
            <ErrorNote message={subQ.error} />
            <Pressable onPress={subQ.refetch} hitSlop={8} style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.accentDark }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={{ gap: 10 }}>
          {QUOTA_LABELS.map(([key, label]) => {
            const q = usage[key];
            const val = q
              ? (q.limit == null || q.limit < 0 ? 'Unlimited' : `${q.used ?? 0}/${q.limit} (${q.period || 'daily'})`)
              : '—';
            return (
              <View key={key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <Text style={[s.rowLabel, { flexShrink: 1 }]} numberOfLines={1}><Translate>{label}</Translate></Text>
                <Text style={s.quotaVal} numberOfLines={1}>{val}</Text>
              </View>
            );
          })}
        </View>
        {!subData.hasActiveSubscription ? (
          <Button variant="default" size="default" onPress={go.openPro} style={{ marginTop: 14, borderRadius: 999 }}>
            <UIText>{upgradeLabel}</UIText>
          </Button>
        ) : null}
      </Card>

      <Button
        variant="outline"
        onPress={confirmSignOut}
        disabled={busy}
        accessibilityState={{ disabled: !!busy, busy: !!busy }}
        style={[s.logout, busy && { opacity: 0.6 }]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={colors.red} />
        ) : (
          <Icon name="logout" size={19} color={colors.red} />
        )}
        <UIText style={s.logoutText}>{logoutLabel}</UIText>
      </Button>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, borderWidth: 1.5, borderColor: colors.borderSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  idCard: { padding: 18, flexDirection: 'row', alignItems: 'center', gap: 15 },
  avatar: { width: 60, height: 60, borderRadius: 20, backgroundColor: colors.accentTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 26, fontWeight: '700', color: colors.accentDark },
  name: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  phone: { fontSize: 13.5, color: colors.muted, fontWeight: '500', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 15, paddingHorizontal: 16, minHeight: 52 },
  rowLabel: { fontSize: 14.5, fontWeight: '500', color: colors.body, flexShrink: 1 },
  rowRight: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, maxWidth: '52%' },
  rowValue: { fontSize: 14.5, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  quotaVal: { fontSize: 13.5, fontWeight: '700', color: colors.accentDark, flexShrink: 0 },
  logout: {
    marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 52, paddingVertical: 14, borderRadius: 16, borderWidth: 1.5, borderColor: '#F6D6D6', backgroundColor: '#FFF7F7',
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: colors.red },
});
