/** Icon.js: the game's own icons, on a 24 x 24 grid with a thick round line. */
import React from 'react';
import { INK } from '../look';

const LINES = {
  back:    ['M15 4.5 7.5 12l7.5 7.5'],
  restart: ['M19 13a7 7 0 1 1-2.3-6.2', 'M17.6 2.8v4.6H13'],
  tick:    ['M5 12.5 10 17.5 19.5 7'],
};
const FILLED = { pause: ['M6 4.5h4v15H6z', 'M14 4.5h4v15h-4z'], play: ['M8 5v14l11-7z'] };

export default function Icon({ name, size = 24, color = INK }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ display: 'block' }}>
      {(FILLED[name] ?? []).map(d => <path key={d} d={d} fill={color} stroke={color} strokeWidth={1.6} strokeLinejoin="round" />)}
      {(LINES[name] ?? []).map(d => <path key={d} d={d} fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
  );
}
