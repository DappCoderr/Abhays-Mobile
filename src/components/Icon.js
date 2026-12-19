import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { colors } from '../theme';

/**
 * Every icon used by the web prototype, redrawn with react-native-svg.
 * Each entry is a list of primitives: ['p', d] path | ['c', cx, cy, r] circle |
 * ['r', x, y, w, h, rx] rect.
 */
const ICONS = {
  chevronDown:   [['p', 'M6 9l6 6 6-6']],
  chevronUp:     [['p', 'M18 15l-6-6-6 6']],
  chevronLeft:   [['p', 'M15 18l-6-6 6-6']],
  chevronRight:  [['p', 'M9 6l6 6-6 6']],
  arrowLeft:     [['p', 'M15 6l-6 6 6 6']],
  arrowRight:    [['p', 'M5 12h14M13 6l6 6-6 6']],
  check:         [['p', 'M20 6L9 17l-5-5']],
  checkBold:     [['p', 'M5 12l5 5 9-10']],
  checkThick:    [['p', 'M5 12l5 5 9-11']],
  close:         [['p', 'M18 6L6 18M6 6l12 12']],
  edit:          [['p', 'M12 20h9'], ['p', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z']],
  book:          [['p', 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z']],
  bookOpen:      [['p', 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z'], ['p', 'M4 19a2 2 0 0 0 2 2h13']],
  bookMark:      [['p', 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z'], ['p', 'M9 7h6']],
  notebook:      [['p', 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20'], ['p', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z']],
  sparkle:       [['p', 'M12 2l2.2 5.8L20 10l-5.8 2.2L12 18l-2.2-5.8L4 10l5.8-2.2z']],
  star:          [['p', 'M12 2l2.6 6.9L22 9.3l-5.4 4.8L18.2 22 12 18.2 5.8 22l1.6-7.9L2 9.3l7.4-.4z']],
  barChart:      [['p', 'M4 20V10M10 20V4M16 20v-7M22 20H2']],
  download:      [['p', 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3']],
  upload:        [['p', 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v13']],
  sliders:       [['p', 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6']],
  image:         [['r', 3, 3, 18, 18, 2], ['c', 8.5, 8.5, 1.5], ['p', 'M21 15l-5-5L5 21']],
  clipboardCheck:[['p', 'M9 11l3 3L22 4'], ['p', 'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11']],
  calendar:      [['r', 3, 4.5, 18, 16, 3], ['p', 'M3 9h18M8 2.5v4M16 2.5v4']],
  calendarAlt:   [['r', 3, 4, 18, 17, 2], ['p', 'M3 9h18M8 2v4M16 2v4']],
  bookmark:      [['p', 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z']],
  home:          [['p', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z']],
  news:          [['r', 3, 5, 18, 14, 2], ['p', 'M7 9h6M7 13h10M7 16h6']],
  newsShort:     [['r', 3, 5, 18, 14, 2], ['p', 'M7 9h6M7 13h10']],
  shieldCheck:   [['p', 'M22 11.08V12a10 10 0 1 1-5.93-9.14'], ['p', 'M22 4L12 14.01l-3-3']],
  circleCheck:   [['p', 'M12 2a10 10 0 1 0 10 10'], ['p', 'M22 4L12 14l-3-3']],
  message:       [['p', 'M21 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z'], ['p', 'M9 9.5h.01M12 9.5h.01M15 9.5h.01']],
  globe:         [['c', 12, 12, 9], ['p', 'M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18']],
  lock:          [['r', 5, 11, 14, 9, 2], ['p', 'M8 11V7a4 4 0 0 1 8 0v4']],
  xCircle:       [['c', 12, 12, 10], ['p', 'M15 9l-6 6M9 9l6 6']],
  scan:          [['p', 'M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3']],
  clock:         [['c', 12, 12, 9], ['p', 'M12 7v5l3 2']],
  clockAlt:      [['p', 'M12 8v4l3 2'], ['c', 12, 12, 9]],
  flag:          [['p', 'M4 21V4h13l-2 4 2 4H6']],
  menu:          [['p', 'M4 7h16M4 12h16M4 17h16']],
  filter:        [['p', 'M3 6h18M6 12h12M10 18h4']],
  bell:          [['p', 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4z'], ['p', 'M10 21h4']],
  flame:         [['p', 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 4 0-3 0-5 0-7z']],
  trendDown:     [['p', 'M23 18l-9.5-9.5-5 5L1 6'], ['p', 'M17 18h6v-6']],
  target:        [['c', 12, 13, 8], ['p', 'M12 13V9M9 2h6']],
  idCard:        [['r', 5, 4, 14, 17, 2], ['p', 'M9 11l2 2 4-4']],
  settings:      [['p', 'M4 6h11M4 12h7M4 18h13'], ['c', 18, 6, 2], ['c', 14, 12, 2], ['c', 19, 18, 2]],
  share:         [['c', 18, 5, 3], ['c', 6, 12, 3], ['c', 18, 19, 3], ['p', 'M8.6 13.5l6.8 4M15.4 6.5l-6.8 4']],
  checkCircle:   [['c', 12, 12, 9], ['p', 'M8.5 12.5l2.5 2.5 4.5-5']],
  sun:           [['p', 'M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3']],
  refresh:       [['p', 'M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5']],
  rotate:        [['p', 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5']],
  trophy:        [['p', 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 4H4v2a3 3 0 0 0 3 3M17 4h3v2a3 3 0 0 1-3 3']],
  medal:         [['p', 'M6 9H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h2M18 9h2a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M6 5h12v4a6 6 0 0 1-12 0zM9 18h6M10 22h4M12 15v3']],
  bulb:          [['p', 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z']],
  alertTriangle: [['p', 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z']],
  alertCircle:   [['c', 12, 12, 10], ['p', 'M12 8v4M12 16h.01']],
  info:          [['c', 12, 12, 9], ['p', 'M12 8v4']],
  folder:        [['p', 'M4 6h5l2 2h9v10a2 2 0 0 1-2 2H4z'], ['c', 12, 13, 2.5]],
  camera:        [['p', 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z'], ['c', 12, 13, 4]],
  file:          [['p', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'], ['p', 'M14 2v6h6M9 15h6M9 18h4']],
  compass:       [['c', 12, 12, 9], ['p', 'M16 8l-2 6-6 2 2-6z']],
  send:          [['p', 'M22 2L11 13M22 2l-7 20-4-9-9-4z']],
  play:          [['p', 'M7 5l12 7-12 7z']],
  crown:         [['p', 'M5 16L3 5l5.5 4L12 4l3.5 5L21 5l-2 11z']],
  yoga:          [['p', 'M4 5h7M9 3v2c0 4-2 7-6 8M5 9c0 3 3 5 6 6M12 20l4-9 4 9M14 17h4']],
  translate:     [['p', 'M4 5h7M9 3v2c0 4-2 7-6 8M5 9c0 3 3 5 6 6M12 20l4-9 4 9M14 17h4']],
  listCheck:     [['p', 'M10 6h11M10 12h11M10 18h11M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17']],
  user:          [['c', 12, 8, 4], ['p', 'M4 21v-1a8 8 0 0 1 16 0v1']],
  logout:        [['p', 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9']],
  plus:          [['p', 'M12 5v14M5 12h14']],
  search:        [['c', 11, 11, 7], ['p', 'M20 20l-3.5-3.5']],
};

export default function Icon({
  name,
  size = 20,
  color = colors.ink,
  strokeWidth = 2,
  fill = 'none',
  viewBox = '0 0 24 24',
  style,
}) {
  const parts = ICONS[name];
  if (!parts) return null;
  return (
    <Svg width={size} height={size} viewBox={viewBox} fill="none" style={style}>
      {parts.map((p, i) => {
        if (p[0] === 'c') {
          return (
            <Circle key={i} cx={p[1]} cy={p[2]} r={p[3]} stroke={color} strokeWidth={strokeWidth} fill={fill} />
          );
        }
        if (p[0] === 'r') {
          return (
            <Rect key={i} x={p[1]} y={p[2]} width={p[3]} height={p[4]} rx={p[5]}
              stroke={color} strokeWidth={strokeWidth} fill={fill} />
          );
        }
        return (
          <Path key={i} d={p[1]} stroke={color} strokeWidth={strokeWidth}
            strokeLinecap="round" strokeLinejoin="round" fill={fill} />
        );
      })}
    </Svg>
  );
}

export { ICONS };
