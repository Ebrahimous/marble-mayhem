/**
 * Picture.js: one picture of Paintings (see pictureOf in paintings.js), with the paint it has so
 * far. Each style shows when an area is full: mosaic is set in tiles, ink and glass get their
 * lines, print its outline that is a little off.
 */
import React, { useId } from 'react';
import { INK } from '../look';
import { openOf } from '../paintings';
import { TONES, GOLD } from '../pictures';
import { lessMotion } from './ui';

const BLANK = '#FFFCF7';
const WAVE = `M-40 0${'q10 -7 20 0t20 0'.repeat(11)}V260H-40Z`; // the top of the paint

// The tiles of a mosaic: one piece of 68 x 68 that repeats without a seam, so it costs little to draw.
const TILES = (() => {
  const [count, side] = [10, 6.8];
  let a = 7;
  const rand = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const off = Array.from({ length: count }, () => Array.from({ length: count }, () => [rand() * 1.8 - 0.9, rand() * 1.8 - 0.9]));
  const at = (i, j) => { const [x, y] = off[j % count][i % count]; return `${(i * side + x).toFixed(1)} ${(j * side + y).toFixed(1)}`; };
  let [light, dark, lines] = ['', '', ''];
  for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) {
    const tile = `M${at(i, j)}L${at(i + 1, j)}L${at(i + 1, j + 1)}L${at(i, j + 1)}Z`;
    const shade = rand();
    if (shade < 0.26) light += tile; else if (shade > 0.76) dark += tile;
    lines += `M${at(i, j + 1)}L${at(i, j)}L${at(i + 1, j)}`;
  }
  return `<path d="${light}" fill="#FFF" fill-opacity=".17"/><path d="${dark}" fill="#0B2233" fill-opacity=".13"/><path d="${lines}" fill="none" stroke="#FBF3E2" stroke-width=".9" stroke-opacity=".62"/>`;
})();
const HATCH = Array.from({ length: 11 }, (_, i) => `M${(i * 61) % 110} ${2 + i * 6}q${24 + (i * 7) % 20} ${(i % 3) - 1} ${70 + (i * 13) % 40} 0`).join('');

let ruler = null;
const sizes = new WeakMap();
/** Where each area is, kept inside the picture: [{ x, y, width, height }], in its own 340 x 200. */
export function boxesOf(picture) {
  if (sizes.has(picture)) return sizes.get(picture);
  if (!ruler) {
    ruler = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ruler.style.cssText = 'position:absolute;width:0;height:0';
    ruler.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ruler);
  }
  const boxes = picture.areas.map(({ d }) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    ruler.appendChild(path);
    const b = path.getBBox();
    path.remove();
    const [x, y] = [Math.max(0, b.x), Math.max(0, b.y)];
    const width = Math.min(340, b.x + b.width) - x;
    return { x: picture.flip ? 340 - x - width : x, y, width, height: Math.min(200, b.y + b.height) - y };
  });
  sizes.set(picture, boxes);
  return boxes;
}

/**
 * filled: the marbles in each area, or nothing for a finished picture. Full areas show their details.
 * guide: on the easel, the areas that take paint now are striped in the colour of their marble.
 */
function Picture({ picture, filled, guide, style }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { name, areas, tones = TONES, style: drawn, flip, layers } = picture;
  const move = value => (lessMotion() ? undefined : value);
  const appear = full => ({ opacity: full ? 1 : 0, transition: move('opacity 900ms 400ms') });
  const open = filled && openOf(picture, filled);
  const striped = c => guide && layers && open.some(i => areas[i].c === c);
  const isFull = i => !filled || filled[i] >= areas[i].need;
  const lineOf = (c, t) => ({
    ink: { stroke: tones[c][Math.max(0, t - 2)], strokeWidth: 0.9 },
    glass: { stroke: INK, strokeWidth: 3 },
    print: { stroke: INK, strokeWidth: 1.5, opacity: 0.82, transform: 'translate(1.1 1.1)' },
  })[drawn];
  return (
    <svg viewBox="0 0 340 200" role="img" aria-label={name} style={{ display: 'block', width: '100%', aspectRatio: '340 / 200', flexShrink: 0, background: BLANK, ...style }}>
      {drawn === 'mosaic' && <pattern id={`${id}t`} width="68" height="68" patternUnits="userSpaceOnUse" dangerouslySetInnerHTML={{ __html: TILES }} />}
      {drawn === 'print' && <pattern id={`${id}t`} width="150" height="66" patternUnits="userSpaceOnUse"><path d={HATCH} fill="none" stroke="#FFF1D6" strokeWidth={0.9} strokeOpacity={0.2} /></pattern>}
      {[0, 1, 2, 3, 4, GOLD].filter(striped).map((c) => {
        return (
          <pattern key={c} id={`${id}s${c}`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="9" height="9" fill={TONES[c][1]} /><rect width="5" height="9" fill={TONES[c][2]} />
          </pattern>
        );
      })}
      <g transform={flip ? 'matrix(-1 0 0 1 340 0)' : undefined}>
        {areas.map(({ c, t, need, d, more }, i) => {
          const part = filled ? filled[i] / need : 1;
          const full = isFull(i);
          const colour = tones[c][t];
          const box = filled && boxesOf(picture)[i];
          const line = i > 0 && lineOf(c, t);
          const ready = !layers || open?.includes(i); // takes paint now; in a layered picture it has stripes or a hint of its colour
          return (
            <g key={i}>
              {(more || filled) && <clipPath id={`${id}${i}`}><path d={d} /></clipPath>}
              <path
                d={d} fill={full ? colour : BLANK} fillOpacity={!layers || ready || full ? 1 : guide ? 0.92 : 0.7} strokeWidth={c === GOLD ? 2.2 : 1.3}
                stroke={full ? 'none' : c === GOLD ? '#A87B1A' : `rgba(30,26,28,${!layers ? 0.34 : ready ? 0.5 : 0.17})`}
              />
              {layers && ready && !full && (guide
                ? (
                  <g data-open={i} strokeLinejoin="round">{/* a light edge, so that small ones stand out too */}
                    <path d={d} fill="none" stroke={BLANK} strokeWidth={7} />
                    <path d={d} fill={`url(#${id}s${c})`} stroke={TONES[c][3]} strokeWidth={2.4} />
                  </g>
                )
                : <path d={d} fill={colour} fillOpacity={0.16} />)}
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
                  {more && <g style={appear(full)} dangerouslySetInnerHTML={{ __html: more }} />}
                </g>
              )}
              {(drawn === 'mosaic' || drawn === 'print') && <path d={d} fill={`url(#${id}t)`} style={appear(full)} />}
              {line && <g style={appear(full)}><path d={d} fill="none" strokeLinejoin="round" {...line} /></g>}
            </g>
          );
        })}
      </g>
      {drawn === 'glass' && ( // the light through the glass, once it is finished
        <>
          <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#FFFFFF" stopOpacity={0.34} /><stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0} /><stop offset="1" stopColor={INK} stopOpacity={0.16} />
          </linearGradient>
          <rect width="340" height="200" fill={`url(#${id}l)`} style={appear(areas.every((_, i) => isFull(i)))} />
        </>
      )}
    </svg>
  );
}
export default React.memo(Picture);
