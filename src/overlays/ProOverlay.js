import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, TextInput, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { Overlay, ErrorNote } from '../components/ui';
import Icon from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useCreatePaymentOrder, useSubscriptionPlans, useSubscriptionStatus, useValidateCoupon } from '../hooks/useSubscriptions';

const PERKS = [
  'Unlimited PYQs',
  'Mains AI evaluation',
  '24×7 doubt solving',
  'Full mock tests',
  'CA compilations',
  'Study planner',
];

export default function ProOverlay() {
  const { state, set } = useApp();
  const { student, refreshProfile } = useAuth();
  const studentId = student?.id ?? null;
  const insets = useSafeAreaInsets();
  const [coupon, setCoupon] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  useEffect(() => {
    setCoupon('');
    setAppliedCoupon(null);
  }, [studentId]);

  const plansQ = useSubscriptionPlans(undefined, { enabled: Boolean(state.proOpen) });
  const statusQ = useSubscriptionStatus({ enabled: Boolean(state.proOpen) });
  const couponMut = useValidateCoupon();
  const orderMut = useCreatePaymentOrder();

  const plans = useMemo(() => {
    const raw = plansQ.data?.plans || plansQ.data?.rows || plansQ.data;
    if (!Array.isArray(raw)) return [];
    return raw.map((p) => {
      const price = Number(p.price ?? p.amount ?? 0);
      const days = Number(p.duration_days ?? p.duration ?? 30);
      const months = Math.max(1, Math.round(days / 30));
      return {
        id: p.id,
        key: String(p.id),
        name: p.name || p.title || `${months}m Plan`,
        priceNum: price,
        price: price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`,
        per: p.billing_cycle || (days >= 300 ? 'per year' : `${days} days`),
        badge: p.badge || (days >= 300 ? 'BEST VALUE' : ''),
      };
    });
  }, [plansQ.data]);

  const selectedPlan = useMemo(() => {
    if (!plans.length) return null;
    return plans.find((p) => p.key === String(state.proPlan)) || plans[0];
  }, [plans, state.proPlan]);

  useEffect(() => {
    if (plans.length && !plans.some((p) => p.key === String(state.proPlan))) {
      set({ proPlan: plans[0].key });
    }
  }, [plans, state.proPlan, set]);

  if (!state.proOpen) return null;

  const close = () => {
    setCoupon('');
    setAppliedCoupon(null);
    couponMut.reset();
    orderMut.reset();
    set({ proOpen: false });
  };

  const onApplyCoupon = async () => {
    if (!selectedPlan || !coupon.trim()) return;
    const res = await couponMut.mutate({ plan_id: selectedPlan.id, coupon_code: coupon.trim() });
    if (res.ok) setAppliedCoupon(res.data);
  };

  const onActivate = async () => {
    if (!selectedPlan) return;
    const res = await orderMut.mutate({
      plan_id: selectedPlan.id,
      ...(appliedCoupon?.coupon_code ? { coupon_code: appliedCoupon.coupon_code } : {}),
    });
    if (!res.ok) return;
    const d = res.data || {};
    if (d.already_active || d.is_free) {
      await refreshProfile?.();
      await statusQ.refetch();
      Alert.alert('Subscription updated', d.already_active ? 'This plan is already active on your account.' : 'Your plan has been activated.');
      close();
      return;
    }
    Alert.alert(
      'Payment order created',
      `Order ${d.order_id} created for ₹${d.final_amount ?? selectedPlan.priceNum}. Complete checkout via web or Razorpay gateway.`
    );
  };

  const displayAmount = appliedCoupon?.final_amount !== undefined
    ? `₹${Number(appliedCoupon.final_amount).toLocaleString('en-IN')}`
    : (selectedPlan?.price || 'PRO');

  return (
    <Overlay visible onRequestClose={close} backgroundColor="#1A1D26">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <LinearGradient colors={['#242835', '#1A1D26']} style={{ flex: 1, paddingTop: insets.top }}>
        <View style={{ paddingHorizontal: 18, paddingTop: 12, alignItems: 'flex-end' }}>
          <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" style={s.close}>
            <Icon name="close" size={18} color="#fff" />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) + 8 }} keyboardShouldPersistTaps="handled">
          <View style={s.bars}>
            {[46, 62, 78, 90, 100].map((h, i) => (
              <View key={i} style={[s.barWrap, { height: `${h}%` }]}>
                {i === 4 ? (
                  <View style={s.starBadge}>
                    <Icon name="star" size={14} color={colors.accentDark} fill={colors.accentDark} strokeWidth={0} />
                  </View>
                ) : null}
                <LinearGradient colors={['#FFD97A', '#FB7124']} style={s.bar} />
              </View>
            ))}
          </View>

          <View style={{ alignItems: 'center', marginTop: 14 }}>
            <View style={s.proTag}>
              <Icon name="star" size={12} color="#FFD97A" fill="#FFD97A" strokeWidth={0} />
              <Text style={s.proTagText}>ABHYAS PRO</Text>
            </View>
            <Text style={s.headline}>Unlock everything.{'\n'}Crack {state.course} faster.</Text>
          </View>

          {statusQ.data?.hasActiveSubscription ? (
            <View style={s.activeBanner}>
              <Icon name="checkCircle" size={16} color="#4ADE80" />
              <Text style={s.activeBannerText}>
                {`PRO is active${statusQ.data?.plan?.name ? ` · ${statusQ.data.plan.name}` : ''}`}
              </Text>
            </View>
          ) : null}

          {plansQ.loading && !plans.length ? (
            <ActivityIndicator size="small" color="#FFD97A" style={{ marginVertical: 24 }} />
          ) : plans.length > 2 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -20, marginTop: 18 }}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 11 }}
            >
              {plans.map((p) => {
                const on = selectedPlan?.key === p.key;
                return (
                  <Pressable
                    key={p.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => { set({ proPlan: p.key }); setAppliedCoupon(null); }}
                    style={[s.planCard, { flex: 0, width: 158 }, on ? { backgroundColor: '#fff', borderColor: colors.accent } : { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.16)' }]}
                  >
                    {on ? (
                      <View style={s.planTick}><Icon name="check" size={12} color="#fff" strokeWidth={3.4} /></View>
                    ) : null}
                    {p.badge ? (
                      <View style={s.planBadge}><Text style={s.planBadgeText}>{p.badge}</Text></View>
                    ) : null}
                    <Text style={[s.planName, { color: on ? colors.ink : '#fff' }]} numberOfLines={2}>{p.name}</Text>
                    <Text style={[s.planPrice, { color: on ? colors.ink : '#fff' }]}>{p.price}</Text>
                    <Text style={[s.planPer, { color: on ? colors.muted : 'rgba(255,255,255,0.55)' }]}>{p.per}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : plans.length ? (
            <View style={{ flexDirection: 'row', gap: 11, marginTop: 18 }}>
              {plans.map((p) => {
                const on = selectedPlan?.key === p.key;
                return (
                  <Pressable
                    key={p.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => { set({ proPlan: p.key }); setAppliedCoupon(null); }}
                    style={[s.planCard, on ? { backgroundColor: '#fff', borderColor: colors.accent } : { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.16)' }]}
                  >
                    {on ? (
                      <View style={s.planTick}><Icon name="check" size={12} color="#fff" strokeWidth={3.4} /></View>
                    ) : null}
                    {p.badge ? (
                      <View style={s.planBadge}><Text style={s.planBadgeText}>{p.badge}</Text></View>
                    ) : null}
                    <Text style={[s.planName, { color: on ? colors.ink : '#fff' }]} numberOfLines={2}>{p.name}</Text>
                    <Text style={[s.planPrice, { color: on ? colors.ink : '#fff' }]}>{p.price}</Text>
                    <Text style={[s.planPer, { color: on ? colors.muted : 'rgba(255,255,255,0.55)' }]}>{p.per}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={[s.fineprint, { marginTop: 18 }]}>No plans available for {state.course} right now.</Text>
          )}

          {plans.length ? (
            <View style={s.couponRow}>
              <TextInput
                value={coupon}
                onChangeText={(v) => {
                  setCoupon(v);
                  if (appliedCoupon) setAppliedCoupon(null);
                  if (couponMut.error) couponMut.reset();
                }}
                placeholder="Have a coupon code?"
                placeholderTextColor="rgba(255,255,255,0.45)"
                autoCapitalize="characters"
                style={s.couponInput}
              />
              <Pressable
                onPress={onApplyCoupon}
                disabled={couponMut.loading || !coupon.trim()}
                accessibilityRole="button"
                accessibilityState={{ disabled: couponMut.loading || !coupon.trim() }}
                style={[s.couponBtn, (couponMut.loading || !coupon.trim()) && { opacity: 0.45 }]}
              >
                <Text style={s.couponBtnText}>{couponMut.loading ? '...' : 'Apply'}</Text>
              </Pressable>
            </View>
          ) : null}

          {appliedCoupon ? (
            <Text style={{ color: '#7BC98D', fontSize: 12.5, fontWeight: '600', marginTop: 8 }}>
              Coupon {appliedCoupon.coupon_code} applied · saved ₹{appliedCoupon.discount_amount ?? 0}
            </Text>
          ) : null}

          <ErrorNote message={plansQ.error || couponMut.error || orderMut.error} />

          <Text style={s.perksKicker}>WHAT YOU GET</Text>
          <View style={s.perkGrid}>
            {PERKS.map((p) => (
              <View key={p} style={s.perk}>
                <Icon name="checkBold" size={15} color="#4ADE80" strokeWidth={3} />
                <Text style={s.perkText}>{p}</Text>
              </View>
            ))}
          </View>

          <View style={s.socialRow}>
            <View style={{ flexDirection: 'row' }}>
              {['#FFD3A6', '#B8D0FF', '#B0E5C0'].map((bg, i) => (
                <View key={bg} style={[s.socialAvatar, { backgroundColor: bg, marginLeft: i ? -8 : 0 }]} />
              ))}
            </View>
            <Text style={s.socialText}>Full access across all {state.course || 'exam'} modules</Text>
          </View>

          <Pressable
            onPress={onActivate}
            disabled={!selectedPlan || orderMut.loading}
            accessibilityRole="button"
            accessibilityState={{ disabled: !selectedPlan || orderMut.loading, busy: orderMut.loading }}
            style={[s.ctaWrap, (!selectedPlan || orderMut.loading) && { opacity: 0.5 }]}
          >
            <LinearGradient colors={[colors.accent, colors.accentDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.cta}>
              <Icon name="star" size={17} color="#fff" fill="#fff" strokeWidth={0} />
              <Text style={s.ctaText}>
                {orderMut.loading ? 'Creating order…' : `Activate PRO · ${displayAmount}`}
              </Text>
            </LinearGradient>
          </Pressable>
          <Text style={s.fineprint}>Cancel anytime · Secure payment via UPI / Card</Text>
        </ScrollView>
      </LinearGradient>
      </KeyboardAvoidingView>
    </Overlay>
  );
}

const s = StyleSheet.create({
  close: { width: 34, height: 34, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  bars: { height: 84, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 11, marginTop: 22 },
  barWrap: { width: 30, position: 'relative', justifyContent: 'flex-end' },
  bar: { flex: 1, width: 30, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  starBadge: {
    position: 'absolute',
    top: -30,
    left: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFD97A',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#F5A623',
    shadowOpacity: 0.7,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  proTag: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 13,
    borderRadius: 20, backgroundColor: 'rgba(251,113,36,0.22)',
  },
  proTagText: { color: '#FFD97A', fontSize: 11, fontWeight: '700', letterSpacing: 0.7 },
  headline: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4, marginTop: 10, lineHeight: 28, color: '#fff', textAlign: 'center' },
  planCard: { flex: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 13, borderWidth: 2 },
  planTick: {
    position: 'absolute', top: 10, right: 10, width: 20, height: 20, borderRadius: 10,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  planBadge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, backgroundColor: colors.greenBg },
  planBadgeText: { color: colors.green, fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
  activeBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    marginTop: 14, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 14,
    backgroundColor: 'rgba(74,222,128,0.14)', borderWidth: 1, borderColor: 'rgba(74,222,128,0.3)',
  },
  activeBannerText: { color: '#7BC98D', fontSize: 12.5, fontWeight: '700' },
  planName: { fontSize: 15, fontWeight: '700', marginTop: 6, paddingRight: 24 },
  planPrice: { fontSize: 25, fontWeight: '700', marginTop: 5, letterSpacing: -0.5 },
  planPer: { fontSize: 11.5, fontWeight: '600', marginTop: 4 },
  couponRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  couponInput: {
    flex: 1, height: 42, borderRadius: 12, paddingHorizontal: 12, color: '#fff', fontSize: 13.5,
    backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)',
  },
  couponBtn: {
    height: 42, paddingHorizontal: 16, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  couponBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  perksKicker: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: 'rgba(255,255,255,0.5)', marginTop: 18, marginBottom: 10 },
  perkGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  perk: {
    width: '47.5%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12, paddingVertical: 10, paddingHorizontal: 11,
  },
  perkText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#fff', lineHeight: 16 },
  socialRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 16 },
  socialAvatar: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#242835' },
  socialText: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' },
  ctaWrap: {
    marginTop: 13, borderRadius: 27,
    shadowColor: colors.accent, shadowOpacity: 0.65, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  cta: {
    height: 54, borderRadius: 27,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  fineprint: { textAlign: 'center', fontSize: 11, color: 'rgba(255,255,255,0.5)', fontWeight: '500', marginTop: 10 },
});
