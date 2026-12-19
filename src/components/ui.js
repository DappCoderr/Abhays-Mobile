import React from 'react';
import {
  View, Text, Pressable, StyleSheet, ActivityIndicator, Modal, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { colors, radius, shadow } from '../theme';
import { isSubscriptionGateError } from '../api/helpers';
import Icon from './Icon';

/* ----------------------------- text ----------------------------- */
export function T({ style, children, ...rest }) {
  return <Text style={[s.t, style]} {...rest}>{children}</Text>;
}

/* ----------------------------- card ----------------------------- */
export function Card({ style, children, onPress, accessibilityRole, ...rest }) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole={accessibilityRole || 'button'}
        style={({ pressed }) => [s.card, pressed && s.pressed, style]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]} {...rest}>{children}</View>;
}

/* --------------------------- primary btn --------------------------- */
export function Btn({ label, onPress, disabled, loading, style, textStyle, icon, iconRight, height = 56, accessibilityLabel }) {
  const off = disabled || loading;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || (typeof label === 'string' ? label : undefined)}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [
        s.btn,
        { minHeight: height, borderRadius: height / 2 },
        off && s.btnOff,
        pressed && !off && s.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={off ? colors.faint : '#fff'} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={19} color={off ? colors.faint : '#fff'} /> : null}
          <Text style={[s.btnText, off && { color: colors.faint }, textStyle]} numberOfLines={2}>{label}</Text>
          {iconRight ? <Icon name={iconRight} size={19} color={off ? colors.faint : '#fff'} /> : null}
        </>
      )}
    </Pressable>
  );
}

/* ---------------------------- ghost btn ---------------------------- */
export function GhostBtn({ label, onPress, style, textStyle, icon, height = 48, disabled, accessibilityLabel }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || (typeof label === 'string' ? label : undefined)}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        s.ghost,
        { minHeight: height, borderRadius: height / 2 },
        disabled && s.ghostOff,
        pressed && !disabled && s.pressed,
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={disabled ? colors.faint : colors.ink} /> : null}
      <Text style={[s.ghostText, disabled && { color: colors.faint }, textStyle]} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

/* ------------------------------ chip ------------------------------ */
export function Chip({ label, selected, onPress, accent = colors.accent, style, textStyle, small, accessibilityLabel }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || (typeof label === 'string' ? label : undefined)}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        s.chip,
        small && { paddingVertical: 8, paddingHorizontal: 13 },
        selected
          ? { backgroundColor: accent, borderColor: accent }
          : { backgroundColor: colors.white, borderColor: colors.borderDeep },
        pressed && s.pressed,
        style,
      ]}
    >
      <Text style={[s.chipText, { color: selected ? '#fff' : colors.body }, textStyle]}>{label}</Text>
    </Pressable>
  );
}

/** Soft-tinted chip (the web's "chip(sel)" with #FFF6EF fill). */
export function SoftChip({ label, selected, onPress, style, textStyle, accessibilityLabel }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || (typeof label === 'string' ? label : undefined)}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        s.softChip,
        {
          borderColor: selected ? colors.accent : colors.border,
          backgroundColor: selected ? colors.accentSoft : colors.white,
        },
        pressed && s.pressed,
        style,
      ]}
    >
      <Text style={[s.softChipText, { color: selected ? colors.accentDark : colors.body }, textStyle]}>
        {label}
      </Text>
    </Pressable>
  );
}

/* --------------------------- pill badge --------------------------- */
export function Tag({ label, bg = colors.cream, fg = colors.body, style, textStyle, numberOfLines }) {
  if (!label) return null;
  return (
    <View style={[s.tag, { backgroundColor: bg }, style]}>
      <Text style={[s.tagText, { color: fg }, textStyle]} numberOfLines={numberOfLines}>{label}</Text>
    </View>
  );
}

/* -------------------------- progress bar -------------------------- */
export function Bar({ pct, color = colors.accent, gradient, height = 9, track = colors.track, style }) {
  const w = typeof pct === 'number' ? `${Math.max(0, Math.min(100, pct))}%` : pct;
  return (
    <View style={[{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }, style]}>
      {gradient ? (
        <LinearGradient
          colors={gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ width: w, height: '100%', borderRadius: height }}
        />
      ) : (
        <View style={{ width: w, height: '100%', borderRadius: height, backgroundColor: color }} />
      )}
    </View>
  );
}

/* ------------------------- ring / donut ------------------------- */
export function Ring({ pct = 0, size = 120, stroke = 12, color = colors.accent, track = colors.track, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c - (Math.max(0, Math.min(100, pct)) / 100) * c;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={off}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={{ alignItems: 'center' }}>{children}</View>
    </View>
  );
}

/* ------------------------ segmented control ------------------------ */
export function Segmented({ items, value, onChange, style, height = 38, textStyle }) {
  return (
    <View style={[s.seg, { minHeight: height + 8 }, style]} accessibilityRole="tablist">
      {items.map((it) => {
        const key = it.key ?? it;
        const label = it.label ?? it;
        const on = key === value;
        return (
          <Pressable
            key={key}
            onPress={() => onChange(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={typeof label === 'string' ? label : undefined}
            style={[s.segItem, { minHeight: height }, on && s.segItemOn]}
          >
            <Text style={[s.segText, on && s.segTextOn, textStyle]} numberOfLines={1}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* --------------------------- checkbox --------------------------- */
export function CheckBox({ checked, onPress, size = 24, style }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!checked }}
      style={[
        {
          width: size, height: size, borderRadius: 8,
          alignItems: 'center', justifyContent: 'center',
          borderWidth: checked ? 0 : 2,
          borderColor: '#CFC8BE',
          backgroundColor: checked ? colors.accent : colors.white,
        },
        style,
      ]}
    >
      {checked ? <Icon name="check" size={size * 0.62} color="#fff" strokeWidth={3} /> : null}
    </Pressable>
  );
}

/* ------------------------- bottom sheet ------------------------- */
export function Sheet({ visible, onClose, children, maxHeight = '85%', style }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close sheet" />
      <View style={[s.sheet, { maxHeight, paddingBottom: Math.max(insets.bottom, 20) }, style]}>
        <View style={s.grabber} />
        {children}
      </View>
    </Modal>
  );
}

/* --------------------- full-screen overlay --------------------- */
export function Overlay({ visible, onRequestClose, children, backgroundColor = colors.white }) {
  return (
    <Modal visible={!!visible} animationType="slide" onRequestClose={onRequestClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor }}>{children}</View>
    </Modal>
  );
}

/* ------------------------ screen header ------------------------ */
export function Header({ title, subtitle, onBack, right, style, tint = colors.ink }) {
  return (
    <View style={[s.header, style]}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={s.headerBack}
        >
          <Icon name="arrowLeft" size={22} color={tint} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={[s.headerTitle, { color: tint }]}>{title}</Text>
        {subtitle ? <Text numberOfLines={1} style={s.headerSub}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/* -------------------------- stat tile -------------------------- */
export function StatBox({ value, label, boxStyle, valueStyle, labelStyle, style }) {
  return (
    <View style={[s.statBox, boxStyle, style]}>
      <Text style={[s.statValue, valueStyle]}>{value}</Text>
      <Text style={[s.statLabel, labelStyle]}>{label}</Text>
    </View>
  );
}

/* --------------------------- emoji tile --------------------------- */
export function EmojiTile({ emoji, tile, size = 44, radius: rad = 14, style }) {
  return (
    <View style={[{ width: size, height: size, borderRadius: rad, backgroundColor: tile, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Text style={{ fontSize: size * 0.45 }}>{emoji}</Text>
    </View>
  );
}

/* ------------------------- error banner ------------------------- */
export function ErrorNote({ message, style }) {
  if (!message) return null;
  return (
    <View style={[s.errorNote, style]} accessibilityRole="alert">
      <Icon name="alertCircle" size={16} color={colors.red} />
      <Text style={s.errorText}>{message}</Text>
    </View>
  );
}

/** Error banner with optional Retry and Upgrade-to-PRO actions for 403 quota/feature gates. */
export function GateErrorBanner({ error, errorCode, onRetry, onUpgrade, style }) {
  if (!error) return null;
  const showUpgrade = isSubscriptionGateError(errorCode) && Boolean(onUpgrade);
  return (
    <View style={style}>
      <ErrorNote message={error} />
      {(onRetry || showUpgrade) ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          {onRetry ? <Btn label="Retry" onPress={onRetry} height={42} style={{ flex: 1 }} /> : null}
          {showUpgrade ? <Btn label="Upgrade" onPress={onUpgrade} height={42} style={{ flex: 1 }} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function Divider({ style }) {
  return <View style={[{ height: 1, backgroundColor: colors.line }, style]} />;
}

export function Row({ style, children, ...rest }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]} {...rest}>{children}</View>;
}

export function Spacer({ h = 12, w }) {
  return <View style={{ height: h, width: w }} />;
}

export { ScrollView };

const s = StyleSheet.create({
  t: { color: colors.ink, fontSize: 15 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  pressed: { transform: [{ scale: 0.975 }], opacity: 0.95 },
  btn: {
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: 'rgba(232,89,12,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    ...shadow.button,
  },
  btnOff: { backgroundColor: colors.border, shadowOpacity: 0, elevation: 0 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  ghost: {
    borderWidth: 1.6,
    borderColor: colors.borderWarm,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 8,
    backgroundColor: colors.white,
  },
  ghostOff: { opacity: 0.5 },
  ghostText: { color: colors.ink, fontSize: 15, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 22,
    borderWidth: 1.6,
  },
  chipText: { fontSize: 14, fontWeight: '600' },
  softChip: {
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: radius.lg,
    borderWidth: 1.6,
  },
  softChipText: { fontSize: 13.5, fontWeight: '600' },
  tag: { paddingVertical: 3, paddingHorizontal: 10, borderRadius: 12, alignSelf: 'flex-start' },
  tagText: { fontSize: 11.5, fontWeight: '700' },
  seg: {
    flexDirection: 'row',
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.lg,
    padding: 4,
    gap: 4,
  },
  segItem: { flex: 1, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 6 },
  segItemOn: { backgroundColor: colors.white, ...shadow.raised },
  segText: { fontSize: 13.5, fontWeight: '500', color: colors.muted },
  segTextOn: { color: colors.ink, fontWeight: '600' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(20,20,30,0.5)' },
  sheet: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 12,
    ...shadow.sheet,
  },
  grabber: {
    width: 42, height: 5, borderRadius: 5,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  headerBack: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  headerTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  headerSub: { fontSize: 12.5, color: colors.muted, marginTop: 1 },
  statBox: {
    flex: 1,
    borderRadius: radius.xxl,
    paddingVertical: 15,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statValue: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  statLabel: { fontSize: 11.5, fontWeight: '600', color: colors.muted, marginTop: 6, textAlign: 'center' },
  errorNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.redBg,
    borderWidth: 1,
    borderColor: '#F8C9C9',
    borderRadius: radius.lg,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  errorText: { flex: 1, color: colors.red, fontSize: 13, fontWeight: '500' },
});
