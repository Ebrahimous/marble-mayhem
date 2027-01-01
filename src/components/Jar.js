/** Jar.js: the paint jar of Paintings. Every marble in it is a layer of its own colour. */
import React, { useEffect, useRef } from 'react';
import { INK } from '../look';
import { JAR } from '../paintings';
import { TONES } from '../pictures';
import { lessMotion } from './ui';

const GLASS = 'M9 8.5h18c0 4 6 4.5 6 10.5V37a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6V19c0-6 6-6.5 6-10.5z';
const [FLOOR, TOP] = [43, 14]; // the paint stands between these
const LAYER = (FLOOR - TOP) / JAR;

/** mix: the colours in it, the oldest at the bottom. */
function Jar({ mix, height }) {
  const ref = useRef(null);
  const before = useRef(mix.length);
  useEffect(() => {
    const more = mix.length > before.current;
    const other = mix.length !== before.current;
    before.current = mix.length;
    if (!other || lessMotion()) return;
    ref.current.animate([{ transform: 'none' }, { transform: more ? 'scale(1.14, 0.94)' : 'scale(1.4) rotate(-10deg)' }, { transform: 'none' }], { duration: more ? 240 : 480, easing: 'ease-out' });
  }, [mix]);
  return (
    <svg ref={ref} viewBox="0 0 36 46" width={height * 36 / 46} height={height} aria-hidden="true" style={{ display: 'block', overflow: 'visible', transformOrigin: '50% 100%' }}>
      <clipPath id="paintjar"><path d={GLASS} /></clipPath>
      <path d={GLASS} fill="#FFFCF7" />
      <g clipPath="url(#paintjar)">
        {/* Each layer reaches down to the floor; the ones below it are drawn over it. */}
        {mix.slice(0, JAR).map((c, i) => ({ c, i })).reverse().map(({ c, i }) => (
          <path key={i} d={`M0 ${FLOOR - (i + 1) * LAYER}q4.5 -2.4 9 0t9 0t9 0t9 0V46H0z`} fill={TONES[c][2]} />
        ))}
        <path d="M8.5 20v15" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={2.6} strokeLinecap="round" />
      </g>
      <path d={GLASS} fill="none" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <rect x={6.5} y={1.5} width={23} height={7} rx={2.5} fill={INK} />
    </svg>
  );
}
export default React.memo(Jar);
