/**
 * look.js: the numbers of the design (docs/art/style-guide.md): colours, fonts,
 * the layout both board looks share, and the choices in Settings. No React.
 */
import { BALL_TYPES_6, COLS, ROWS } from './constants';

export const INK   = '#1E1A1C';
export const NOTE  = '#5C5659';
export const PAPER = '#F6F1E8';
export const BLUSH = '#F1D8CD';
export const STRIP = '#FFF9F4';
export const TRACK = 'rgba(30,26,28,0.16)';
export const WARN  = '#BE0F06';

// In the order of BALL_TYPES_6. FLAT is for pools and flashes.
export const MAIN   = ['#BE0F06', '#0F6BF0', '#0AA150', '#FFB31F', '#3C0A86', '#F6FFFF'];
export const SHAPE  = ['#E43E26', '#54A2FF', '#44D183', '#FFD84A', '#6529BE', '#A3E4EF'];
export const STRONG = ['#FF8570', '#7CBBFF', '#80E3AC', '#FFEFA6', '#8650D8', '#4FB3C8'];
export const FLAT   = ['#FF8B74', '#8FC3FF', '#8ADFA9', '#FFD361', '#B99CF2', '#BDEDF3'];

export const DISPLAY = 'Dela, system-ui, sans-serif';
export const BODY    = 'Familjen, system-ui, sans-serif';

/** Place of a marble type in the colour lists. A wild marble has no colour of its own. */
export const colourOf = type => Math.max(0, BALL_TYPES_6.indexOf(type));

// The choices in Settings; the first value is the one a new player gets.
export const CHOICES = {
  boardLook:    ['spill', 'big'],
  powerStyle:   ['symbol', 'shape', 'surface'],
  strongShapes: ['false', 'true'],
};

/** One layout for both looks, in CSS px. `p` is the size of a cell. */
export function grid(W, H, top = 0, bottom = 0) {
  const bar   = Math.max(4, bottom - 16);
  const over  = top + 76 + 3 + 44 + bar;
  const p     = Math.max(20, Math.floor(Math.min(76, (Math.min(W, 480) - 35) / COLS, (H - over) / ROWS)));
  const slack = Math.max(0, H - over - ROWS * p);
  const y     = top + 76 + Math.floor(slack * 0.75);
  return {
    W, H, p, top, y,
    x: (W - COLS * p) / 2,
    mid: y + (ROWS / 2) * p,                              // centre of the match row
    head: y - 14,                                         // lowest point of the big marble
    buttons: Math.min(H - bar - 44, y + ROWS * p + 16),
  };
}

export const FROZEN = '#0B5F8F'; // the clock while Freeze holds it

/** Blend two '#rrggbb' colours: k = 0 gives a, 1 gives b. */
export function mix(a, b, k) {
  const part = (s, i) => parseInt(s.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map(i => Math.round(part(a, i) + (part(b, i) - part(a, i)) * k).toString(16).padStart(2, '0')).join('')}`;
}
