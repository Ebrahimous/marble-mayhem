/** Icon.js: the game's own icons, on a 24 x 24 grid with a thick round line. */
import React from 'react';
import { INK } from '../look';

const LINES = {
  back:    ['M15 4.5 7.5 12l7.5 7.5'],
  go:      ['M9 4.5 16.5 12 9 19.5'],
  restart: ['M19 13a7 7 0 1 1-2.3-6.2', 'M17.6 2.8v4.6H13'],
  settings: ['M3.5 7h9M18.5 7h2M3.5 17h2M11.5 17h9'],
  help:    ['M8 8.6a4 4 0 1 1 6.2 3.3c-1.5 1-2.2 1.7-2.2 3.4'],
  share:   ['M12 15V3.5', 'M8 7l4-4 4 4', 'M8 10.5H5.5v10h13v-10H16'],
  tick:    ['M5 12.5 10 17.5 19.5 7'],
};
const FILLED = {
  pause: ['M6 4.5h4v15H6z', 'M14 4.5h4v15h-4z'],
  play:  ['M8 5v14l11-7z'],
  board: ['M3.5 20v-8h5v8z', 'M9.5 20V4h5v16z', 'M15.5 20v-5.5h5V20z'],
  settings: ['M15.5 4.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z', 'M8.5 14.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z'],
  help:  ['M12 18.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6z'],
};

export default function Icon({ name, size = 24, color = INK }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'block' }}>
      {(FILLED[name] ?? []).map(d => <path key={d} d={d} fill={color} stroke={color} strokeWidth={1.6} strokeLinejoin="round" />)}
      {(LINES[name] ?? []).map(d => <path key={d} d={d} fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
  );
}
