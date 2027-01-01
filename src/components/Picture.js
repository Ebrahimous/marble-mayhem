/** Picture.js: one of the pictures of Paintings (src/pictures.js), with the paint it has so far. */
import React, { useId } from 'react';
import { pictureAt, TONES, GOLD } from '../pictures';
import { lessMotion } from './ui';

const BLANK = '#FFFCF7';
const WAVE = `M-40 0${'q10 -7 20 0t20 0'.repeat(11)}V260H-40Z`; // the top of the paint

let ruler = null;
const sizes = {};
/** Where each area is, kept inside the picture: [{ x, y, width, height }], in its own 340 x 200. */
export function boxesOf(n) {
  if (sizes[n]) return sizes[n];
  if (!ruler) {
    ruler = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ruler.style.cssText = 'position:absolute;width:0;height:0';
    ruler.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ruler);
  }
  sizes[n] = pictureAt(n).areas.map(({ d }) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    ruler.appendChild(path);
    const b = path.getBBox();
    path.remove();
    const [x, y] = [Math.max(0, b.x), Math.max(0, b.y)];
    return { x, y, width: Math.min(340, b.x + b.width) - x, height: Math.min(200, b.y + b.height) - y };
  });
  return sizes[n];
}

/** filled: the marbles in each area, or nothing for a finished picture. Full areas show their details. */
function Picture({ n, filled, style }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { name, areas } = pictureAt(n);
  const move = value => (lessMotion() ? undefined : value);
  return (
    <svg viewBox="0 0 340 200" role="img" aria-label={name} style={{ display: 'block', width: '100%', aspectRatio: '340 / 200', flexShrink: 0, background: BLANK, ...style }}>
      {areas.map(({ c, t, need, d, more }, i) => {
        const part = filled ? filled[i] / need : 1;
        const full = part >= 1;
        const colour = TONES[c][t];
        const box = filled && boxesOf(n)[i];
        return (
          <g key={i}>
            {(more || filled) && <clipPath id={`${id}${i}`}><path d={d} /></clipPath>}
            <path
              d={d} fill={full ? colour : BLANK} strokeWidth={c === GOLD ? 2.2 : 1.3}
              stroke={full ? 'none' : c === GOLD ? '#A87B1A' : 'rgba(30,26,28,0.34)'}
            />
            {(more || filled) && (
              <g clipPath={`url(#${id}${i})`}>
                {filled && (
                  <path
                    d={WAVE} fill={colour}
                    style={{
                      transform: `translateY(${box.y + box.height * (1 - part) + (full ? -8 : part > 0 ? 0 : 12)}px)`,
                      transition: move('transform 600ms cubic-bezier(0.3, 1.3, 0.5, 1)'),
                    }}
                  />
                )}
                {more && <g style={{ opacity: full ? 1 : 0, transition: move('opacity 900ms 400ms') }} dangerouslySetInnerHTML={{ __html: more }} />}
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
export default React.memo(Picture);
