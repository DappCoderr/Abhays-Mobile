// Design tokens lifted 1:1 from the web prototype's GLOBAL_CSS + inline styles.
export const colors = {
  accent: '#FB7124',
  accentDark: '#E8590C',
  accentSoft: '#FFF6EF',
  accentTint: '#FFF0E6',
  accentBrown: '#B25a1a',

  ink: '#1F2430',
  body: '#3a3f4b',
  grey: '#6B7280',
  muted: '#8a8f99',
  mutedLight: '#9aa0aa',
  faint: '#B0A99D',
  tabInactive: '#98A2B3',

  white: '#ffffff',
  canvas: '#F6F4F1',
  page: '#e9e6e1',
  surface: '#FAF7F3',
  cream: '#F3EFEA',
  line: '#F0ECE6',
  border: '#E7E2DC',
  borderSoft: '#EDE7E0',
  borderWarm: '#DED8D0',
  borderDeep: '#E3DDD5',
  track: '#EEE9E3',

  green: '#2F9E44',
  greenBright: '#38B764',
  greenBg: '#E7F6EC',
  greenBg2: '#EAF7EE',
  red: '#E03131',
  redSoft: '#F06868',
  redBg: '#FDECEC',
  redBg2: '#FDE7E7',
  blue: '#3B5BDB',
  blueBg: '#EAF0FF',
  purple: '#7048E8',
  purpleBg: '#F0EAFB',
  teal: '#0C8599',
  tealBg: '#E3F5F8',
  amber: '#F5A623',
  amberBg: '#FFF7E6',
  orangeDeep: '#E67700',
  orangeBg: '#FFF3E0',
  yellowBg: '#FEF5DE',

  splashTop: '#FFF3E6',
  splashMid: '#FFE9D3',
  splashBottom: '#FFDDBE',
};

export const radius = { sm: 8, md: 11, lg: 14, xl: 16, xxl: 22, pill: 30, round: 999 };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 26 };

// 'Plus Jakarta Sans' / 'Mukta' on web → system faces on device unless you add
// the font files (see README → Fonts).
export const font = {
  regular: undefined,
  size: { xs: 11, sm: 12.5, base: 13.5, md: 15, lg: 17, xl: 21, h1: 26, h2: 34 },
};

export const shadow = {
  card: {
    shadowColor: '#14141e',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  button: {
    shadowColor: colors.accent,
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  raised: {
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  sheet: {
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 16,
  },
};

// Accuracy → colour helpers, same thresholds as the web build.
export const barFor = (p) => (p >= 80 ? colors.green : p >= 65 ? colors.accent : colors.red);
export const colFor = (p) => (p >= 80 ? colors.green : p >= 65 ? colors.accentDark : colors.red);
export const barGradientFor = (p) =>
  p >= 80
    ? [colors.greenBright, colors.green]
    : p >= 65
    ? ['#FBA36A', colors.accent]
    : [colors.redSoft, colors.red];
export const tagFor = (p) =>
  p >= 80
    ? { tag: 'Strong', bg: colors.greenBg, fg: colors.green }
    : p >= 65
    ? { tag: 'Fair', bg: colors.orangeBg, fg: colors.accentDark }
    : { tag: 'Needs work', bg: colors.redBg, fg: colors.red };

export const diffTone = (d) => {
  const norm = String(d || '').trim().toLowerCase();
  return norm === 'easy'
    ? { bg: colors.greenBg, fg: colors.green }
    : norm === 'medium' || norm === 'moderate'
    ? { bg: colors.orangeBg, fg: colors.orangeDeep }
    : { bg: colors.redBg2, fg: colors.red };
};

// Outline + Rounded stat box, matching App.defaultProps (cardFinish: 'Outline', cardShape: 'Rounded').
const lighten = (hex, t) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const m = (c) => Math.round(c + (255 - c) * t);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
};
export const statBox = (accent) => ({
  backgroundColor: colors.white,
  borderWidth: 2,
  borderColor: lighten(accent, 0.35),
  borderRadius: radius.xl,
});
export const statPalette = [colors.blue, colors.green, colors.accentDark];

export default { colors, radius, spacing, font, shadow };
