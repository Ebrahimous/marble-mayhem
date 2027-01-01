/**
 * pictures.js: the pictures of Paintings, 340 x 200, composed from their number: number 46 is the same picture for
 * everyone, and there is always another. Six families of picture take turns in every room
 * of six; the last of a room is a masterpiece, with more areas and some gold leaf.
 * An area is { c, t, w, d, more }: colour as in look.js (0 red, 1 blue, 2 green, 3 amber,
 * 4 purple, GOLD), tone 0 pale to 4 deep, weight, path, and the details that appear when
 * it is full. `need` is added at the end: every colour needs as many marbles as the others.
 *
 * Pictures that players have painted must stay as they are: tests/pictures.test.js guards
 * them. A new family may join only from a room that nobody has reached (see pictureAt).
 */
export const GOLD = 5;
export const TONES = [
  ['#FFD3C7', '#FF9C86', '#E4523A', '#B51E12', '#6E1210'],
  ['#D5E6FA', '#8FBDF2', '#4A8FE0', '#1D5CB8', '#12305F'],
  ['#D3EBD3', '#8CCFA2', '#3FA873', '#137A4B', '#0C4633'],
  ['#FFEFC9', '#FFD672', '#F7B02C', '#D98412', '#8F4E0E'],
  ['#E6DCF7', '#B7A0E8', '#8259CC', '#54289F', '#2E1259'],
  ['#E9CF8B', '#E9CF8B', '#D9B44A', '#C79A2B', '#A87B1A'],
];
export const ROOM = 6;
const [R, B, G, A, P] = [0, 1, 2, 3, 4];
const ALL = 'M0 0H340V200H0Z';

function dice(seed) {
  let a = (seed * 2654435761) >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next(); next();
  const r = (from = 0, to = 1) => from + next() * (to - from);
  r.int = (from, to) => Math.floor(r(from, to + 1));
  r.pick = list => list[Math.floor(next() * list.length)];
  r.mix = (list) => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return r;
}

/** Deals a list like cards, one per room: nothing comes back until all of it has been seen. */
const deal = (list, room, salt) => dice(Math.floor(room / list.length) * 31 + salt).mix(list)[room % list.length];

// ── Shapes ───────────────────────────────────────────────────────────────────

const f = v => Math.round(v * 10) / 10;
const disc = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 1 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 1 ${f(-2 * r)} 0Z`;
const poly = pts => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
const box = (x, y, w, h) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
const line = (d, colour, width, o = 1) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" opacity="${o}"/>`;
const fill = (d, colour, o = 1) => `<path d="${d}" fill="${colour}" opacity="${o}"/>`;
const CREAM = '#FFF6E2';

/** A leaf from a point, in a direction. */
function leaf(x, y, angle, long, wide) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const at = (u, v) => `${f(x + u * c - v * s)} ${f(y + u * s + v * c)}`;
  return `M${at(0, 0)}Q${at(long * 0.4, -wide)} ${at(long, 0)}Q${at(long * 0.4, wide)} ${at(0, 0)}Z`;
}
const vein = (x, y, a, long) => `M${f(x)} ${f(y)}L${f(x + Math.cos(a) * long * 0.86)} ${f(y + Math.sin(a) * long * 0.86)}`;

/** The top edge of land: soft hills, or peaks with sharp shoulders. */
function ridge(r, y, high, rough) {
  const pts = [];
  if (rough) {
    let list = [[-10, y + r(-0.3, 0.5) * high], [r(70, 270), y - high], [350, y + r(-0.3, 0.5) * high]];
    for (let k = 0, far = high * 0.42; k < 4; k++, far *= 0.52) {
      list = list.flatMap((q, i) => (i ? [[(q[0] + list[i - 1][0]) / 2 + r(-0.1, 0.1) * (q[0] - list[i - 1][0]), (q[1] + list[i - 1][1]) / 2 + r(-far, far)], q] : [q]));
    }
    pts.push(...list);
  } else {
    const [a, b, k] = [r(0, 7), r(0, 7), r(0.9, 1.7)];
    for (let x = -10; x <= 350; x += 6) pts.push([x, y - high * (0.6 * Math.sin(x / 340 * 6.3 * k * 0.6 + a) + 0.3 * Math.sin(x / 340 * 6.3 * k * 1.4 + b))]);
  }
  return pts;
}
const land = (pts, down = 210) => `M-10 ${down}L${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}L350 ${down}Z`;
const topAt = (pts, x) => { const i = Math.max(1, pts.findIndex(q => q[0] >= x)); const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0] || 1)); };
const shifted = (pts, by) => `M${pts.map(([x, y]) => `${f(x)} ${f(y + by)}`).join('L')}`;
const snow = (pts, r) => pts.slice(1, -1).filter((q, i) => q[1] < pts[i][1] && q[1] < pts[i + 2][1]).slice(0, 5)
  .map(([x, y]) => poly([[x, y - 3], [x + 15, y + 17], [x + 7, y + 13], [x + 2, y + r(18, 25)], [x - 4, y + 13], [x - 13, y + 18]])).join('');

// ── Landscapes ───────────────────────────────────────────────────────────────

// The light of a landscape: sky, two rings around the sun, the sun, then land far to near, water, extra.
const LIGHT = {
  Dawn:     { sky: [A, 0], rings: [[R, 0], [A, 1]], sun: [R, 2], land: [[P, 1], [P, 2], [B, 3], [G, 4]], water: [B, 1], extra: [R, 3] },
  Morning:  { sky: [B, 0], rings: [[A, 0], [A, 1]], sun: [A, 2], land: [[B, 1], [G, 1], [P, 2], [G, 4]], water: [B, 2], extra: [R, 2], two: [P, 3] },
  Golden:   { sky: [A, 1], rings: [[A, 0], [R, 1]], sun: [R, 3], land: [[R, 2], [P, 3], [G, 3], [B, 4]], water: [A, 3], extra: [P, 4] },
  Evening:  { sky: [P, 2], rings: [[R, 2], [R, 1]], sun: [A, 1], land: [[P, 3], [R, 3], [B, 3], [G, 4]], water: [B, 2], extra: [A, 2] },
  Midnight: { sky: [B, 4], rings: [[B, 3], [P, 2]], sun: [A, 0], land: [[P, 3], [B, 2], [G, 3], [P, 4]], water: [B, 1], extra: [R, 2] },
  Autumn:   { sky: [B, 0], rings: [[A, 0], [R, 0]], sun: [R, 2], land: [[P, 1], [A, 2], [R, 3], [G, 4]], water: [B, 2], extra: [A, 3] },
};
const col = ([c, t]) => TONES[c][t];

function pine(x, y, h) {
  const w = h * 0.24;
  return poly([[x, y - h], [x + w * 0.55, y - h * 0.62], [x + w * 0.3, y - h * 0.62], [x + w * 0.8, y - h * 0.33], [x + w * 0.45, y - h * 0.33], [x + w, y], [x - w, y], [x - w * 0.45, y - h * 0.33], [x - w * 0.8, y - h * 0.33], [x - w * 0.3, y - h * 0.62], [x - w * 0.55, y - h * 0.62]]);
}

const PLACES = ['Peaks', 'Lake', 'Dunes', 'Coast', 'Valley'];
function landscape(r, grand, room) {
  const when = deal(Object.keys(LIGHT), room, 101);
  const l = LIGHT[when];
  const kind = deal(PLACES, room, 102);
  const sun = { x: r(70, 270), y: r(48, 78), r: r(17, 25) };
  const wet = kind === 'Lake' || kind === 'Coast';
  const areas = [{ c: l.sky[0], t: l.sky[1], w: 3, d: ALL,
    more: when === 'Midnight' ? fill(Array.from({ length: 26 }, () => disc(r(4, 336), r(4, 96), r(0.5, 1.5))).join(''), CREAM) : '' }];
  areas.push({ c: l.rings[0][0], t: l.rings[0][1], w: 2, d: disc(sun.x, sun.y, sun.r * 3.5) });
  areas.push({ c: l.rings[1][0], t: l.rings[1][1], w: 1.5, d: disc(sun.x, sun.y, sun.r * 2.1) });
  areas.push({ c: l.sun[0], t: l.sun[1], w: 1, d: disc(sun.x, sun.y, sun.r) });

  const rough = kind === 'Peaks' || kind === 'Lake';
  const count = wet ? 2 : 4;
  const tops = [];
  for (let i = 0; i < count; i++) {
    const y = wet ? 104 + i * 14 : 98 + i * 27;
    const pts = ridge(r, y, rough && i < 2 ? r(38, 52) - i * 18 : r(12, 20), rough && i < 2);
    tops.push(pts);
    const [c, t] = l.land[i];
    const more = rough && i === 0 ? fill(snow(pts, r), CREAM, 0.92)
      : [9, 19, 31].map(by => line(shifted(pts, by), t > 2 ? CREAM : TONES[c][Math.min(4, t + 1)], 1.3, t > 2 ? 0.22 : 0.5)).join('');
    areas.push({ c, t, w: 2, d: land(pts, wet ? 136 : 210), more });
  }
  if (wet) {
    const glints = (from, to, n) => Array.from({ length: n }, (_, i) => { const y = from + (to - from) * (i + 0.5) / n; const w = r(10, 26) * (1 + i / n); const x = sun.x + r(-9, 9); return `M${f(x - w)} ${f(y)}H${f(x + w)}`; }).join('');
    areas.push({ c: l.water[0], t: l.water[1], w: 2.5, d: box(-5, 132, 350, 80), more: line(glints(136, 198, 9), col(l.sun), 2.6, 0.85) });
    const shore = ridge(r, 184, 9, false);
    if (kind === 'Coast') {
      const x = sun.x > 170 ? r(60, 120) : r(220, 280);
      const k = r(0.9, 1.25);
      areas.push({ c: l.extra[0], t: l.extra[1], w: 1.2, d: `M${f(x - 2)} ${f(146 - 62 * k)}Q${f(x + 30 * k)} ${f(146 - 30 * k)} ${f(x + 34 * k)} 146H${f(x - 2)}ZM${f(x - 6)} ${f(146 - 52 * k)}Q${f(x - 20 * k)} ${f(146 - 20 * k)} ${f(x - 26 * k)} 146H${f(x - 6)}Z`, more: line(`M${f(x + 4)} ${f(146 - 30 * k)}L${f(x + 20 * k)} ${f(146 - 30 * k)}M${f(x + 4)} ${f(146 - 15 * k)}H${f(x + 28 * k)}`, CREAM, 1.4, 0.7) });
      const two = l.two || l.land[3];
      areas.push({ c: two[0], t: two[1], w: 0.9, d: `M${f(x - 32 * k)} 150H${f(x + 40 * k)}Q${f(x + 32 * k)} 163 ${f(x + 20 * k)} 163H${f(x - 20 * k)}Q${f(x - 30 * k)} 161 ${f(x - 32 * k)} 150Z`, more: line(`M${f(x - 28 * k)} 154H${f(x + 36 * k)}`, CREAM, 1.6, 0.8) });
    }
    const [c, t] = l.land[3];
    if (kind === 'Lake') {
      const side = r.int(0, 1);
      const trees = Array.from({ length: grand ? 13 : 9 }, (_, i) => { const x = side ? 340 - i * r(13, 17) : i * r(13, 17); return pine(x, topAt(shore, Math.min(345, Math.max(0, x))) + 6, r(40, 88) * (1 - i * 0.045)); }).join('');
      areas.push({ c: l.extra[0], t: l.extra[1], w: 1.6, d: trees });
    }
    areas.push({ c, t, w: 1.4, d: land(shore), more: line(shifted(shore, 7), CREAM, 1.2, 0.25) });
  } else if (kind !== 'Peaks' || grand) {
    const near = tops[kind === 'Dunes' ? 1 : 2];
    if (kind === 'Dunes' || (kind === 'Valley' && r() < 0.5)) { // balloons
      const many = grand ? 3 : 2;
      const places = r.mix([60, 170, 280]).slice(0, many);
      const [b1, b2] = [l.extra, l.two || l.sun];
      const env = (x, y, k) => `M${f(x)} ${f(y + 30 * k)}C${f(x - 8 * k)} ${f(y + 20 * k)} ${f(x - 22 * k)} ${f(y + 8 * k)} ${f(x - 22 * k)} ${f(y - 6 * k)}A${f(22 * k)} ${f(22 * k)} 0 0 1 ${f(x + 22 * k)} ${f(y - 6 * k)}C${f(x + 22 * k)} ${f(y + 8 * k)} ${f(x + 8 * k)} ${f(y + 20 * k)} ${f(x)} ${f(y + 30 * k)}Z`;
      const b = places.map((x, i) => [x + r(-18, 18), r(42, 84), i ? r(0.5, 0.75) : r(1.05, 1.3)]);
      areas.push({ c: b1[0], t: b1[1], w: 1.6, d: b.map(q => env(...q) + box(q[0] - 3.5 * q[2], q[1] + 34 * q[2], 7 * q[2], 6 * q[2])).join('') });
      areas.push({ c: b2[0], t: Math.max(1, b2[1] - 1), w: 1, d: b.map(([x, y, k]) => `M${f(x)} ${f(y - 28 * k)}Q${f(x - 17 * k)} ${f(y)} ${f(x)} ${f(y + 30 * k)}Q${f(x + 17 * k)} ${f(y)} ${f(x)} ${f(y - 28 * k)}Z`).join('') });
    } else {
      const trees = Array.from({ length: grand ? 17 : 12 }, (_, i) => { const x = 8 + i * (324 / (grand ? 16 : 11)) + r(-9, 9); return pine(x, topAt(near, Math.min(340, Math.max(0, x))) + 7, r(22, 46)); }).join('');
      areas.splice(areas.length - 1, 0, { c: l.extra[0], t: l.extra[1], w: 1.6, d: trees });
    }
  }
  return { areas, name: `${when === 'Golden' ? 'Golden' : when} ${kind}` };
}

// ── Cities ───────────────────────────────────────────────────────────────────

function city(r, grand, room) {
  const when = deal(['Dawn', 'Golden', 'Evening', 'Midnight', 'Morning'], room, 103);
  const l = LIGHT[when];
  const sun = { x: r(80, 260), y: r(46, 70), r: r(18, 26) };
  const river = r() < 0.65;
  const ground = river ? 158 : 205;
  const areas = [
    { c: l.sky[0], t: l.sky[1], w: 3, d: ALL, more: when === 'Midnight' ? fill(Array.from({ length: 22 }, () => disc(r(4, 336), r(4, 80), r(0.5, 1.4))).join(''), CREAM) : line(Array.from({ length: 4 }, () => { const x = r(10, 270); return `M${f(x)} ${f(r(14, 70))}h${f(r(20, 55))}`; }).join(''), CREAM, 3, 0.65) },
    { c: l.rings[0][0], t: l.rings[0][1], w: 2, d: disc(sun.x, sun.y, sun.r * 3) },
    { c: l.sun[0], t: l.sun[1], w: 1, d: disc(sun.x, sun.y, sun.r) },
  ];
  const row = (from, to, wide, lit, colour) => {
    let d = '';
    let windows = '';
    for (let x = -6; x < 340;) {
      const w = r(wide * 0.7, wide * 1.3);
      const top = r(from, to);
      const shape = r.pick(['flat', 'flat', 'step', 'spire', 'dome', 'slope']);
      d += box(x, top, w + 0.5, ground - top + 2);
      const c = x + w / 2;
      if (shape === 'step') d += box(x + w * 0.2, top - 8, w * 0.6, 9) + box(x + w * 0.36, top - 15, w * 0.28, 8);
      if (shape === 'spire') d += poly([[c - w * 0.3, top + 1], [c, top - 24], [c + w * 0.3, top + 1]]);
      if (shape === 'dome') d += `M${f(c - w * 0.38)} ${f(top + 1)}a${f(w * 0.38)} ${f(w * 0.42)} 0 0 1 ${f(w * 0.76)} 0Z${box(c - 0.9, top - w * 0.42 - 9, 1.8, 10)}`;
      if (shape === 'slope') d += poly([[x, top + 1], [x + w, top - 13], [x + w, top + 1]]);
      if (lit) for (let y = top + 8; y < ground - 7; y += 9) for (let u = x + 5; u < x + w - 5; u += 7.5) if (r() < 0.62) windows += box(u, y, 3.2, 4.6);
      x += w + (r() < 0.25 ? r(1, 7) : 0);
    }
    return { d, more: lit ? fill(windows, colour, 0.9) : '' };
  };
  const glow = l.sun[0] === A ? col(l.sun) : TONES[A][1];
  const rows = grand ? [[62, 96, 30, false], [88, 122, 27, true], [112, 138, 31, true]] : [[70, 104, 32, false], [100, 134, 30, true]];
  const tint = grand ? [l.land[0], l.land[1], l.land[2]] : [l.land[0], l.land[2]];
  rows.forEach((q, i) => areas.push({ c: tint[i][0], t: tint[i][1], w: 2.2, ...row(...q, glow) }));
  if (!grand) { const [c, t] = l.land[1]; areas.splice(4, 0, { c, t, w: 1.6, ...row(88, 116, 24, true, glow) }); }
  // One tower of its own colour.
  const x = r() < 0.5 ? r(40, 110) : r(230, 290);
  const e = l.extra;
  areas.push({ c: e[0], t: e[1], w: 1.2, d: poly([[x - 11, ground], [x - 8, 66], [x - 12, 62], [x - 12, 50], [x, 22], [x + 12, 50], [x + 12, 62], [x + 8, 66], [x + 11, ground]]), more: fill(disc(x, 56, 5), CREAM) + line(`M${f(x)} 74V${ground}M${f(x - 4)} 74V${ground}M${f(x + 4)} 74V${ground}`, CREAM, 1, 0.45) });
  if (river) {
    const w = l.water;
    const dashes = Array.from({ length: 24 }, () => `M${f(r(0, 320))} ${f(r(164, 197))}h${f(r(8, 30))}`).join('');
    areas.push({ c: w[0], t: w[1], w: 2, d: box(-5, 156, 350, 50), more: line(dashes, glow, 2, 0.7) });
    const two = l.land[3];
    const arches = Array.from({ length: 5 }, (_, i) => { const u = -2 + i * 69; return `M${u} 176V152H${u + 69}V176H${u + 62}a27.5 15 0 0 0 -55 0Z`; }).join('');
    areas.push({ c: two[0], t: two[1], w: 1.3, d: arches, more: line('M0 156H340', CREAM, 1.3, 0.6) });
  }
  return { areas, name: `${r.pick(['City', 'Old Town', 'Rooftops', 'Skyline', river ? 'River City' : 'Towers'])} at ${{ Dawn: 'Dawn', Golden: 'Sunset', Evening: 'Dusk', Midnight: 'Midnight', Morning: 'Noon' }[when]}` };
}

// ── Plants in a vase ─────────────────────────────────────────────────────────

function botanical(r, grand, room) {
  const [wall, arch, table, vase] = deal([
    [[B, 4], [B, 3], [A, 2], [R, 2]], [[A, 0], [A, 1], [R, 3], [B, 3]], [[P, 0], [P, 1], [B, 4], [A, 2]],
    [[R, 0], [R, 1], [P, 4], [A, 1]], [[G, 4], [G, 3], [A, 3], [P, 1]], [[B, 0], [A, 1], [R, 2], [P, 3]],
    [[R, 4], [R, 3], [B, 3], [A, 1]], [[G, 0], [R, 0], [G, 3], [B, 3]], [[P, 4], [P, 3], [R, 2], [B, 1]], [[A, 2], [R, 1], [B, 4], [G, 1]],
  ], room, 104);
  const dark = wall[1] > 2;
  const x = r(140, 200);
  const areas = [
    { c: wall[0], t: wall[1], w: 3, d: ALL },
    { c: arch[0], t: arch[1], w: 2, d: r() < 0.5 ? disc(x, 84, 76) : `M${f(x - 74)} 170V82a74 72 0 0 1 148 0V170Z` },
    { c: table[0], t: table[1], w: 1.6, d: box(-5, 166, 350, 40), more: line('M0 172H340', CREAM, 1.2, 0.5) },
  ];
  const base = { x, y: 118 };
  const greens = dark ? [[G, 1], [G, 2], [B, 1]] : [[G, 2], [G, 4], [B, 2]];
  const stems = [];
  const sprays = grand ? 9 : 7;
  for (let i = 0; i < sprays; i++) stems.push({ a: -Math.PI / 2 + (i - (sprays - 1) / 2) * (2.5 / sprays) + r(-0.09, 0.09), long: r(74, 104) - Math.abs(i - (sprays - 1) / 2) * 1.5, bend: r(-0.35, 0.35) });
  const groups = greens.map(() => ({ d: '', v: '' }));
  const blooms = [];
  stems.forEach((s, i) => {
    const g = groups[i % (grand ? 3 : 2)];
    const at = (u) => { const a = s.a + s.bend * u; return [base.x + Math.cos(a) * s.long * u * 1.22, base.y + Math.sin(a) * s.long * u, a]; };
    const style = i % 3;
    for (let u = 0.3; u <= 1; u += style === 1 ? 0.13 : 0.19) {
      const [px, py, a] = at(u);
      [-1, 1].forEach((side) => {
        const b = a + side * (style === 1 ? 0.95 : 0.7);
        const long = (style === 1 ? 19 : 29) * (1.15 - u * 0.45);
        g.d += leaf(px, py, b, long, long * (style === 1 ? 0.2 : 0.3));
        g.v += vein(px, py, b, long);
      });
    }
    const [ex, ey, ea] = at(1);
    if (i % 2 === 0) blooms.push([ex, ey]); else g.d += leaf(ex, ey, ea, 22, 6);
  });
  groups.forEach((g, i) => { if (g.d) areas.push({ c: greens[i][0], t: greens[i][1], w: 2, d: g.d, more: line(g.v, CREAM, 0.9, 0.6) }); });
  const petals = r.pick([5, 6, 8]);
  const size = (grand ? 11 : 13) * r(0.85, 1.25);
  const hue = r.pick(dark ? [[R, 1], [A, 1], [P, 1]] : [[R, 2], [P, 2], [A, 2]]);
  areas.push({ c: hue[0], t: hue[1], w: 1.8, d: blooms.map(([px, py]) => Array.from({ length: petals }, (_, i) => leaf(px, py, i * 2 * Math.PI / petals + 0.3, size * 1.45, size * 0.72)).join('')).join('') });
  const heart = hue[0] === A ? [R, 3] : [A, 2];
  areas.push({ c: heart[0], t: heart[1], w: 0.8, d: blooms.map(([px, py]) => disc(px, py, size * 0.42)).join('') });
  const w = r(22, 30);
  const body = r.pick([
    `M${f(x - 10)} 108H${f(x + 10)}V120Q${f(x + w + 6)} 134 ${f(x + w)} 158Q${f(x + w - 6)} 178 ${f(x + 13)} 178H${f(x - 13)}Q${f(x - w + 6)} 178 ${f(x - w)} 158Q${f(x - w - 6)} 134 ${f(x - 10)} 120Z`,
    `M${f(x - w)} 112H${f(x + w)}L${f(x + w * 0.62)} 178H${f(x - w * 0.62)}Z`,
    `M${f(x - 15)} 108H${f(x + 15)}Q${f(x + 9)} 124 ${f(x + w)} 146Q${f(x + w)} 170 ${f(x + 12)} 178H${f(x - 12)}Q${f(x - w)} 170 ${f(x - w)} 146Q${f(x - 9)} 124 ${f(x - 15)} 108Z`,
  ]);
  const bands = r.pick([[134, 141, 148], [142, 146, 162, 166], [150]]);
  areas.push({ c: vase[0], t: vase[1], w: 1.5, d: body, more: line(bands.map(y => `M${f(x - 50)} ${y}H${f(x + 50)}`).join(''), CREAM, 2, 0.8) + line(`M${f(x - w * 0.5)} 138V166`, '#FFFFFF', 4, 0.25) });
  // Fruit on the table.
  const side = x > 170 ? [r(52, 88), 1] : [r(252, 288), -1];
  const fruit = r.pick([[R, 2], [A, 2], [P, 2]].filter(q => q[0] !== table[0] && q[0] !== vase[0]).concat([[P, 1]]));
  const places = [[side[0], 166, 14], [side[0] + 25 * side[1], 169, 11], [side[0] - 24 * side[1], 169, 12]];
  areas.push({ c: fruit[0], t: fruit[1], w: 1.2, d: places.map(q => disc(...q)).join(''), more: line(places.map(([a, b, k]) => `M${f(a - k * 0.55)} ${f(b - k * 0.1)}A${f(k * 0.6)} ${f(k * 0.6)} 0 0 1 ${f(a)} ${f(b - k * 0.6)}`).join(''), '#FFFFFF', 2, 0.6) });
  return { areas, name: `${r.pick(['Still Life with', 'Study of', 'Morning', 'Quiet', 'Window'])} ${r.pick(['Poppies', 'Olive', 'Anemones', 'Fern', 'Jasmine', 'Wildflowers', 'Dahlias', 'Eucalyptus'])}` };
}

// ── Rosettes ─────────────────────────────────────────────────────────────────

const SCHEMES = [
  [[B, 4], [B, 2], [A, 1], [G, 3], [R, 2], [B, 0], [P, 3], [A, 2]], [[G, 4], [A, 2], [G, 1], [R, 3], [A, 0], [B, 3], [P, 2], [G, 2]],
  [[P, 4], [P, 2], [R, 1], [A, 1], [B, 3], [P, 0], [G, 2], [R, 3]], [[A, 0], [R, 3], [A, 2], [B, 4], [G, 2], [A, 1], [P, 3], [R, 1]],
  [[R, 4], [R, 2], [A, 1], [P, 3], [G, 2], [R, 0], [B, 3], [A, 2]], [[B, 0], [B, 3], [G, 1], [A, 2], [P, 3], [B, 1], [R, 2], [G, 4]],
  [[G, 0], [G, 3], [R, 2], [A, 1], [B, 4], [G, 1], [P, 2], [R, 1]], [[R, 0], [P, 3], [R, 2], [B, 3], [A, 2], [R, 1], [G, 4], [P, 1]],
  [[A, 3], [B, 4], [A, 0], [R, 3], [G, 2], [A, 1], [P, 4], [B, 1]], [[P, 0], [B, 2], [P, 3], [R, 1], [G, 3], [P, 1], [A, 2], [B, 4]],
];

function rosette(r, grand, room) {
  const n = deal([8, 10, 12, 16, 6], room, 105);
  const scheme = deal(SCHEMES, room, 106);
  const [cx, cy] = [170, 100];
  const at = (k, a) => [cx + k * Math.cos(a), cy + k * Math.sin(a)];
  const step = 2 * Math.PI / n;
  const around = make => Array.from({ length: n }, (_, i) => make(i * step)).join('');
  const areas = [{ c: scheme[0][0], t: scheme[0][1], w: 3, d: ALL }];
  const count = grand ? 9 : 7;
  let size = 196;
  for (let i = 1; i <= count; i++) {
    const [c, t] = scheme[((i - 1) % 7) + 1];
    const half = i % 2 ? step / 2 : 0;
    const shape = i === count ? 'disc' : r.pick(['petal', 'kite', 'star', 'arch', 'petal', 'ring']);
    const inner = size * 0.42;
    let d;
    if (shape === 'petal') d = around(a => leaf(...at(inner * 0.5, a + half), a + half, size - inner * 0.5, size * Math.sin(step / 2) * 1.05));
    if (shape === 'kite') d = around(a => poly([at(inner * 0.5, a + half), at(size * 0.72, a + half - step * 0.42), at(size, a + half), at(size * 0.72, a + half + step * 0.42)]));
    if (shape === 'star') d = poly(Array.from({ length: 2 * n }, (_, k) => at(k % 2 ? size * 0.74 : size, k * step / 2 + half)));
    if (shape === 'arch') d = disc(cx, cy, size * 0.8) + around(a => disc(...at(size * 0.8, a + half), size * 0.8 * Math.sin(step / 2)));
    if (shape === 'ring') d = disc(cx, cy, size * 0.86);
    if (shape === 'disc') d = disc(cx, cy, Math.max(7, size * 0.7));
    const ink = t > 2 ? CREAM : TONES[c][Math.min(4, t + 2)];
    const dots = size > 24 ? fill(around(a => disc(...at(size * (shape === 'ring' ? 0.77 : 0.7), a + half), Math.min(3.4, size * 0.026))), ink, 0.8) : '';
    areas.push({ c, t, w: Math.max(0.7, size / 75), d, more: dots + (shape === 'petal' || shape === 'kite' ? line(around(a => { const [p, q] = [at(size * 0.3, a + half), at(size * 0.62, a + half)]; return `M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`; }), ink, 1, 0.6) : '') });
    size *= grand ? r(0.72, 0.8) : r(0.66, 0.76);
  }
  return { areas, name: `${r.pick(['Courtyard', 'Star', 'Compass', 'Fountain', 'Lantern', 'Dome', 'Sunflower'])} ${{ 6: 'in Six', 8: 'in Eight', 10: 'in Ten', 12: 'in Twelve', 16: 'in Sixteen' }[n]}` };
}

// ── Cut paper: quarter circles, halves and leaves on a grid ──────────────────

function paper(r, grand, room) {
  const scheme = deal(SCHEMES, room, 107);
  const cols = grand ? 10 : deal([8, 6, 8, 10], room, 110);
  const s = 340 / cols;
  const rows = Math.ceil(200 / s / 2) * 2;
  const [ox, oy] = [(340 - cols * s) / 2, (200 - rows * s) / 2];
  const count = grand ? 9 : 7;
  const cut = Array.from({ length: count }, () => '');
  const quarter = (x, y, k, turn) => {
    const [cx, cy, x1, y1, x2, y2] = [[x, y, x + k, y, x, y + k], [x + s, y, x + s, y + k, x + s - k, y], [x + s, y + s, x + s - k, y + s, x + s, y + s - k], [x, y + s, x, y + s - k, x + k, y + s]][turn];
    return `M${f(cx)} ${f(cy)}L${f(x1)} ${f(y1)}A${f(k)} ${f(k)} 0 0 1 ${f(x2)} ${f(y2)}Z`;
  };
  // A small block of tiles, mirrored over the picture, so that it has order.
  const bw = r.pick([2, 4]);
  const block = Array.from({ length: bw * 2 }, () => ({ kind: r.pick(['quarter', 'quarter', 'target', 'leaf', 'half', 'dot', 'tri']), turn: r.int(0, 3), a: r.int(0, count - 1), b: r.int(0, count - 1) }));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const mx = Math.floor(i / bw) % 2;
    const my = Math.floor(j / 2) % 2;
    const q = block[(my ? 1 - (j % 2) : j % 2) * bw + (mx ? bw - 1 - (i % bw) : i % bw)];
    const turn = [q.turn, [1, 0, 3, 2][q.turn], [3, 2, 1, 0][q.turn], [2, 3, 0, 1][q.turn]][mx + 2 * my];
    const a = (q.a + Math.floor((i + j) / 3)) % count;
    const b = (a + 1 + (q.b % (count - 1))) % count;
    const [x, y] = [ox + i * s, oy + j * s];
    if (q.kind === 'quarter') cut[a] += quarter(x, y, s, turn);
    if (q.kind === 'target') { cut[Math.min(a, b)] += quarter(x, y, s, turn); cut[Math.max(a, b)] += quarter(x, y, s * 0.55, turn); }
    if (q.kind === 'leaf') { const [p, o] = turn % 2 ? [[x + s, y], [x, y + s]] : [[x, y], [x + s, y + s]]; cut[a] += `M${f(p[0])} ${f(p[1])}A${s} ${s} 0 0 1 ${f(o[0])} ${f(o[1])}A${s} ${s} 0 0 1 ${f(p[0])} ${f(p[1])}Z`; }
    if (q.kind === 'half') cut[a] += turn % 2 ? box(x, y, s / 2, s) : box(x, y, s, s / 2);
    if (q.kind === 'dot') cut[a] += disc(x + s / 2, y + s / 2, s * 0.32);
    if (q.kind === 'tri') cut[a] += poly([[[x, y], [x + s, y], [x, y + s]], [[x + s, y], [x + s, y + s], [x, y]], [[x + s, y + s], [x, y + s], [x + s, y]], [[x, y + s], [x, y], [x + s, y + s]]][turn]);
  }
  const areas = [{ c: scheme[0][0], t: scheme[0][1], w: 3, d: ALL }];
  cut.forEach((d, i) => { if (d) { const [c, t] = scheme[(i % 7) + 1]; areas.push({ c, t: i > 6 ? Math.max(0, t - 1) : t, w: 1 + Math.min(1.5, d.length / 900), d }); } });
  return { areas, name: `${r.pick(['Quiet', 'Bright', 'Folded', 'Turning', 'Slow', 'Open'])} ${r.pick(['Rhythm', 'Garden', 'Windows', 'Sails', 'Steps', 'Harbour', 'Jazz'])}` };
}

// ── Butterflies and moths ────────────────────────────────────────────────────

function butterfly(r, grand, room) {
  const scheme = deal(SCHEMES, room, 108);
  const c = 170;
  const both = make => make(1) + make(-1);
  // Broad moth, tall swallowtail, long narrow wings, small and round.
  const [tipX, tipY, low, tail, wide] = deal([[138, 34, 112, 158, 96], [104, 14, 90, 194, 60], [146, 46, 92, 150, 58], [98, 30, 104, 166, 84]], room, 109).map(v => v + r(-5, 5));
  const fore = k => s => `M${f(c + 3 * s)} 82C${f(c + s * 26 * k)} ${f(82 - 52 * k)} ${f(c + s * tipX * 0.72 * k)} ${f(84 - (84 - tipY) * 1.08 * k)} ${f(c + s * tipX * k)} ${f(84 - (84 - tipY) * k)}C${f(c + s * (tipX + 4) * k)} ${f(84 - (84 - tipY) * 0.5 * k)} ${f(c + s * tipX * 0.86 * k)} ${f(84 + (low - 84) * k)} ${f(c + s * tipX * 0.66 * k)} ${f(84 + (low - 80) * k)}C${f(c + s * 50 * k)} ${f(84 + 24 * k)} ${f(c + s * 20 * k)} ${f(84 + 16 * k)} ${f(c + 3 * s)} 94Z`;
  const hind = k => s => `M${f(c + 3 * s)} 92C${f(c + s * 30 * k)} ${f(92 + 2 * k)} ${f(c + s * (wide + 12) * k)} ${f(92 + 10 * k)} ${f(c + s * wide * k)} ${f(92 + 44 * k)}C${f(c + s * (wide - 8) * k)} ${f(92 + 68 * k)} ${f(c + s * 44 * k)} ${f(92 + (tail - 92) * k)} ${f(c + s * 32 * k)} ${f(92 + (tail - 88) * k)}C${f(c + s * 20 * k)} ${f(92 + 62 * k)} ${f(c + s * 6 * k)} ${f(92 + 40 * k)} ${f(c + 2 * s)} 112Z`;
  const col2 = i => scheme[i];
  const put = (i, w, d, more) => ({ c: col2(i)[0], t: col2(i)[1], w, d, more });
  const areas = [put(0, 3, ALL)];
  const ring = r.pick([disc(c, 100, 92), 'M40 200V100a130 86 0 0 1 260 0V200Z', 'M170 6L326 100L170 194L14 100Z', box(24, 16, 292, 168)]);
  areas.push(put(5, 2, ring));
  if (grand) areas.push({ c: scheme[3][0], t: Math.max(0, scheme[3][1] - 1), w: 1.2, d: both(s => Array.from({ length: 6 }, (_, i) => leaf(c + s * (150 - i * 6), 190 - i * 26, s > 0 ? -2.3 - i * 0.05 : -0.84 + i * 0.05, 34, 9)).join('')) });
  const veins = (x, y, n, from, to, long) => both(s => Array.from({ length: n }, (_, i) => { const a = from + (to - from) * i / (n - 1); return `M${f(c + 4 * s)} ${y}L${f(c + s * Math.cos(a) * long)} ${f(y + Math.sin(a) * long)}`; }).join(''));
  const dark = TONES[scheme[1][0]][4];
  areas.push(put(2, 2, both(hind(1)), line(veins(0, 94, 6, 0.35, 1.3, 120), dark, 1, 0.55)));
  areas.push(put(4, 1.4, both(hind(0.72))));
  areas.push(put(1, 2.2, both(fore(1)), line(veins(0, 86, 7, -0.95, 0.15, 150), scheme[1][1] > 2 ? CREAM : dark, 1, 0.45)));
  areas.push(put(7, 1.6, both(fore(0.74))));
  const spots = both(s => [[0.78, 0.66, 8], [0.56, 0.5, 5.5]].map(([u, v, k]) => disc(c + s * tipX * u, 84 - (84 - tipY) * v, k)).join('') + disc(c + s * wide * 0.66, 92 + 42, 10));
  areas.push(put(6, 1, spots, fill(both(s => disc(c + s * tipX * 0.78, 84 - (84 - tipY) * 0.66, 3) + disc(c + s * wide * 0.66, 134, 4)), CREAM)));
  if (grand) areas.push(put(3, 1, both(s => Array.from({ length: 6 }, (_, i) => disc(c + s * (tipX * (0.95 - i * 0.055)), 84 - (84 - tipY) * (0.72 - i * 0.2), 3)).join(''))));
  const body = scheme[0][1] > 2 ? [A, 1] : [P, 4];
  areas.push({ c: body[0], t: body[1], w: 0.9, d: `M${c - 5} 76Q${c} 62 ${c + 5} 76L${c + 6} 100Q${c + 5} 132 ${c} 146Q${c - 5} 132 ${c - 6} 100Z${both(s => `M${c + s} 70Q${c + s * 8} 42 ${c + s * 27} 32L${c + s * 28.5} 34.5Q${c + s * 11} 44 ${c + s * 3.4} 71Z${disc(c + s * 28, 33, 2.8)}`)}`, more: line([88, 97, 106, 115, 124].map(y => `M${c - 7} ${y}H${c + 7}`).join(''), scheme[0][1] > 2 ? TONES[A][4] : CREAM, 1.2, 0.6) });
  return { areas, name: `${r.pick(['Emperor', 'Painted', 'Silver', 'Velvet', 'Garden', 'Moon', 'Island', 'Royal'])} ${r.pick(['Moth', 'Swallowtail', 'Butterfly', 'Admiral', 'Skipper'])}` };
}

// ── A picture by its number ──────────────────────────────────────────────────

const FAMILIES = [landscape, rosette, botanical, city, butterfly, paper];
const kept = {};

/** Number 1 is the first. `each` is how many marbles every colour needs. */
export function pictureAt(n) {
  if (kept[n]) return kept[n];
  const room = Math.floor((n - 1) / ROOM);
  const place = (n - 1) % ROOM;
  const grand = place === ROOM - 1;
  const { areas, name } = dice(room + 7919).mix(FAMILIES)[place](dice(n), grand, room);
  const each = Math.min(36, 20 + Math.floor(n / 5)) + (grand ? 12 : 0);
  // A colour the picture lacks takes over an area of the colour that has the most.
  for (let c = 0; c < 5; c++) {
    if (areas.some(a => a.c === c)) continue;
    const most = [0, 1, 2, 3, 4].map(k => areas.filter((a, i) => i && a.c === k)).sort((a, b) => b.length - a.length)[0];
    most[most.length - 1].c = c;
  }
  if (grand) { const one = areas.filter((a, i) => i && areas.filter(q => q.c === a.c).length > 1).sort((a, b) => a.w - b.w)[0]; if (one) { one.c = GOLD; one.t = 2; } }
  for (let c = 0; c <= GOLD; c++) {
    const mine = areas.filter(a => a.c === c);
    const all = mine.reduce((t, a) => t + a.w, 0);
    let rest = c === GOLD ? 12 : each;
    mine.forEach((a, i) => { a.need = i === mine.length - 1 ? rest : Math.max(3, Math.round((c === GOLD ? 12 : each) * a.w / all)); rest -= a.need; });
  }
  return (kept[n] = { n, name, grand, areas });
}
