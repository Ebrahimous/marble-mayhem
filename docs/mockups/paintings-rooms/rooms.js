/* rooms.js: four themed rooms for Paintings, a mockup. Every picture is composed from a
 * number (the seed), like the pictures of the game, so each has endless versions.
 * An area is [colour, tone, path, details, share]: colour 0 red, 1 blue, 2 green, 3 amber,
 * 4 purple, 5 gold leaf; tone 0 pale to 4 deep; share is how much of the marbles it takes. */
const ROOMS = (() => {
const [R, B, G, A, P, AU] = [0, 1, 2, 3, 4, 5];
const ALL = 'M-4 -4H344V204H-4Z';
const PI = Math.PI;

function dice(seed) {
  let a = (seed * 2654435761) >>> 0;
  const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next(); next();
  const r = (from = 0, to = 1) => from + next() * (to - from);
  r.int = (from, to) => Math.floor(r(from, to + 1));
  r.pick = list => list[Math.floor(next() * list.length)];
  r.mix = (list) => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return r;
}

// ── Shapes ───────────────────────────────────────────────────────────────────
const f = v => Math.round(v * 10) / 10;
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const poly = pts => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
const open = pts => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`;
const oval = (x, y, a, b = a, turn = 0) => `M${f(x - a * Math.cos(turn))} ${f(y - a * Math.sin(turn))}A${f(a)} ${f(b)} ${f(turn * 180 / PI)} 1 1 ${f(x + a * Math.cos(turn))} ${f(y + a * Math.sin(turn))}A${f(a)} ${f(b)} ${f(turn * 180 / PI)} 1 1 ${f(x - a * Math.cos(turn))} ${f(y - a * Math.sin(turn))}Z`;
const box = (x, y, w, h) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
const soft = (x, y, w, h, q) => `M${f(x + q)} ${f(y)}h${f(w - 2 * q)}a${q} ${q} 0 0 1 ${q} ${q}v${f(h - 2 * q)}a${q} ${q} 0 0 1 ${-q} ${q}h${f(2 * q - w)}a${q} ${q} 0 0 1 ${-q} ${-q}v${f(2 * q - h)}a${q} ${q} 0 0 1 ${q} ${-q}Z`;
/** A smooth line through points. */
function through(pts, n = 9) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  return [...out, pts.at(-1)];
}
/** A band along a smooth line, `from` wide at the start and `to` at the end. */
function ribbon(pts, from, to = 0, n) {
  const l = through(pts, n);
  const side = s => l.map(([x, y], i) => {
    const [p, q] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const w = (from + (to - from) * i / (l.length - 1)) / 2 * s;
    return [x - (q[1] - p[1]) / len * w, y + (q[0] - p[0]) / len * w];
  });
  return poly([...side(1), ...side(-1).reverse()]);
}
/** A closed smooth shape. */
const blob = pts => poly(through([pts.at(-1), ...pts, pts[0], pts[1]], 8).slice(8, -8));
function leaf(x, y, angle, long, wide) {
  const at = (u, v) => `${f(x + u * Math.cos(angle) - v * Math.sin(angle))} ${f(y + u * Math.sin(angle) + v * Math.cos(angle))}`;
  return `M${at(0, 0)}Q${at(long * 0.45, -wide)} ${at(long, 0)}Q${at(long * 0.45, wide)} ${at(0, 0)}Z`;
}
/** A petal that is widest near its end. */
function petal(x, y, angle, long, wide) {
  const at = (u, v) => `${f(x + u * Math.cos(angle) - v * Math.sin(angle))} ${f(y + u * Math.sin(angle) + v * Math.cos(angle))}`;
  return `M${at(0, 0)}C${at(long * 0.5, -wide * 0.5)} ${at(long * 0.72, -wide)} ${at(long * 0.9, -wide * 0.62)}Q${at(long * 1.06, 0)} ${at(long * 0.9, wide * 0.62)}C${at(long * 0.72, wide)} ${at(long * 0.5, wide * 0.5)} ${at(0, 0)}Z`;
}
const star = (x, y, a, b, n = 5, turn = -PI / 2) => poly(many(2 * n, (i) => { const q = i % 2 ? b : a; return [x + q * Math.cos(turn + i * PI / n), y + q * Math.sin(turn + i * PI / n)]; }));
const wedge = (x, y, a, from, to) => `M${f(x)} ${f(y)}L${f(x + a * Math.cos(from))} ${f(y + a * Math.sin(from))}A${f(a)} ${f(a)} 0 ${to - from > PI ? 1 : 0} 1 ${f(x + a * Math.cos(to))} ${f(y + a * Math.sin(to))}Z`;
/** The part of a disc between two heights. */
function slice(x, y, q, top, low) {
  const half = v => Math.sqrt(Math.max(0, q * q - v * v));
  return poly([...many(13, (i) => { const v = top + (low - top) * i / 12; return [x + half(v), y + v]; }), ...many(13, (i) => { const v = low + (top - low) * i / 12; return [x - half(v), y + v]; })]);
}
/** Part of a flat ring around a planet. */
function halo(x, y, big, small, flat, turn, from, to) {
  const at = (q, a) => { const [u, v] = [q * Math.cos(a), q * flat * Math.sin(a)]; return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]; };
  return poly([...many(41, i => at(big, from + (to - from) * i / 40)), ...many(41, i => at(small, to + (from - to) * i / 40))]);
}
const hills = (y, high, a, k = 1) => `M-4 204L${many(36, (i) => { const x = -4 + i * 10; return `${x} ${f(y - high * Math.sin(x / 54 * k + a) - high * 0.4 * Math.sin(x / 23 * k + a * 2))}`; }).join('L')}L346 204Z`;
const line = (d, colour = '#FFF6E2', width = 1.4, o = 0.7) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" opacity="${o}" stroke-linecap="round"/>`;
const fill = (d, colour = '#FFF6E2', o = 1) => `<path d="${d}" fill="${colour}" opacity="${o}"/>`;
const INK = '#1E1A1C';
const CREAM = '#FFF6E2';
const both = make => make(1) + make(-1);

// ── Under the Sea ────────────────────────────────────────────────────────────
const kelp = (r, list, high) => list.map(x => ribbon(many(6, i => [x + (i % 2 ? 6 : -6) * (0.4 + i * 0.12), 206 - i * high / 5 * r(0.92, 1.08)]), 9, 2)
  + many(5, i => leaf(x, 190 - i * high / 6.5, i % 2 ? -0.5 : PI + 0.5, 19 - i * 1.6, 6)).join('')).join('');
const fish = (x, y, k, s = 1) => `M${f(x - 15 * k * s)} ${f(y)}Q${f(x - 2 * k * s)} ${f(y - 13 * k)} ${f(x + 10 * k * s)} ${f(y - 1 * k)}L${f(x + 19 * k * s)} ${f(y - 8 * k)}Q${f(x + 15 * k * s)} ${f(y)} ${f(x + 19 * k * s)} ${f(y + 8 * k)}L${f(x + 10 * k * s)} ${f(y + 1 * k)}Q${f(x - 2 * k * s)} ${f(y + 13 * k)} ${f(x - 15 * k * s)} ${f(y)}Z`;
const eyes = list => fill(list.map(([x, y, q]) => oval(x, y, q)).join(''), CREAM) + fill(list.map(([x, y, q]) => oval(x, y, q * 0.5)).join(''), INK);

function whale(r) {
  const skin = r.pick([[P, 3], [B, 4], [P, 4]]);
  const y = r(-6, 8);
  const at = d => d.map(([a, b]) => [a, b + y]);
  return { name: `${r.pick(['Old', 'Gentle', 'Singing', 'Great'])} Whale`, areas: [
    [B, 2, ALL, '', 4],
    [B, 1, many(3, i => poly([[30 + i * 110, -4], [66 + i * 110, -4], [20 + i * 100, 204], [-46 + i * 100, 204]])).join(''), '', 2],
    [R, 2, many(7, i => fish(r(200, 320), 26 + i * 7 + r(-3, 3) + (i % 2) * 88, r(0.42, 0.62))).join(''), '', 1],
    [skin[0] === P ? A : P, 1, many(4, i => fish(24 + i * 26, 30 + (i % 2) * 13, 0.55)).join(''), '', 0.6],
    [...skin, blob(at([[34, 104], [46, 70], [92, 50], [150, 52], [204, 68], [250, 88], [272, 86], [284, 66], [306, 52], [312, 62], [300, 84], [306, 96], [324, 108], [322, 118], [298, 116], [278, 108], [236, 128], [176, 146], [110, 148], [58, 134]])), line(open(at([[40, 103], [70, 104], [96, 98]])), CREAM, 2, 0.8) + eyes([[100, 90 + y, 4.5]]), 3],
    [A, 0, blob(at([[40, 114], [84, 118], [130, 118], [186, 116], [224, 112], [214, 130], [170, 144], [110, 147], [60, 134]])), line(many(5, i => open(through(at([[52 + i * 6, 119 + i * 5.5], [110, 124 + i * 5], [190 - i * 12, 119 + i * 5.4]]))).slice(0)).join(''), '#8F4E0E', 1.1, 0.5), 2],
    [skin[0], skin[1] - 1, blob(at([[118, 112], [150, 114], [158, 138], [144, 166], [130, 164], [132, 140]])), '', 1],
    [A, 2, hills(184, 5, r(0, 6)), '', 1.4],
    [G, 3, kelp(r, [18, 262, 292, 326], r(70, 92)), '', 1.5],
  ] };
}
function octopus(r) {
  const skin = r.pick([[R, 2], [P, 2], [A, 2]]);
  const other = skin[0] === A ? [R, 2] : [A, 1];
  const arm = (i) => {
    const s = i < 4 ? -1 : 1; const k = i < 4 ? i : 7 - i;
    const reach = [132, 116, 84, 40][k]; const low = [96, 142, 176, 186][k] + r(-5, 5);
    const x = 170 + s * reach;
    return ribbon([[170 + s * (30 - k * 7), 104], [170 + s * (reach * 0.5 + 12), 118 + k * 15], [x, low], [x + s * 14, low - 16], [x + s * 3, low - 26], [x - s * 8, low - 17]], 19, 4, 8);
  };
  const cups = many(8, (i) => { const s = i < 4 ? -1 : 1; const k = i < 4 ? i : 7 - i; const reach = [132, 116, 84, 40][k]; return many(3, j => oval(170 + s * (reach * (0.42 + j * 0.16) + 8), [112, 126, 142, 156][k] + j * [-3, 3, 9, 9][k], 2.4)).join(''); }).join('');
  return { name: `${r.pick(['Curious', 'Clever', 'Dancing', 'Shy'])} Octopus`, areas: [
    [B, 3, ALL, '', 3.5],
    [B, 2, oval(170, 86, 128, 92), '', 2],
    [G, 2, kelp(r, [16, 44, 298, 326], r(84, 110)), '', 1.3],
    [P, skin[0] === P ? 4 : 3, hills(182, 7, r(0, 6)), '', 1.3],
    [skin[0] === R ? P : R, skin[0] === R ? 2 : 1, star(58, 186, 15, 7) + star(286, 190, 12, 5.5) + star(312, 60, 10, 4.5), '', 0.7],
    [...skin, many(8, arm).join(''), fill(cups, CREAM, 0.75), 3],
    [skin[0], skin[1], blob([[170, 20], [204, 30], [216, 62], [204, 92], [212, 112], [170, 122], [128, 112], [136, 92], [124, 62], [136, 30]]), line('M156 104Q170 113 184 104', INK, 2.4, 0.9), 2],
    [...other, oval(150, 48, 9, 6, -0.5) + oval(184, 40, 7, 5, 0.3) + oval(166, 34, 4) + oval(192, 58, 4.5) + many(3, i => oval(40 + i * 130, 24 + (i % 2) * 20, 4 + i)).join(''), '', 0.8],
    [A, 0, oval(152, 84, 12, 13) + oval(188, 84, 12, 13), fill(oval(154, 86, 6, 7) + oval(186, 86, 6, 7), INK) + fill(oval(156, 83, 2) + oval(188, 83, 2), CREAM), 0.8],
  ] };
}
function jellies(r) {
  const at = r.mix([[84, 66, 1.25], [196, 48, 0.9], [272, 88, 1.1]]);
  const dress = r.mix([[R, 1, R, 2], [P, 1, P, 2], [A, 1, A, 2]]);
  const areas = [[B, 4, ALL, fill(many(40, () => oval(r(0, 340), r(0, 200), r(0.5, 1.6))).join(''), '#7CCFDD', 0.8), 3], [B, 3, many(3, i => oval(at[i][0], at[i][1], 62 * at[i][2])).join(''), '', 2]];
  at.forEach(([x, y, k], i) => {
    const [c, t, c2, t2] = dress[i];
    areas.push([c2, t2, many(5, j => ribbon(many(6, m => [x + (j - 2) * 11 * k + (m % 2 ? 5 : -5) * k, y + (8 + m * (j % 2 ? 19 : 15)) * k]), 5.5 * k, 1)).join(''), '', 1]);
    areas.push([c, t, `M${f(x - 36 * k)} ${f(y + 8 * k)}C${f(x - 36 * k)} ${f(y - 46 * k)} ${f(x + 36 * k)} ${f(y - 46 * k)} ${f(x + 36 * k)} ${f(y + 8 * k)}${many(4, j => `Q${f(x + (27 - j * 18) * k)} ${f(y + 19 * k)} ${f(x + (18 - j * 18) * k)} ${f(y + 8 * k)}`).join('')}Z`, line(many(3, j => `M${f(x + (j - 1) * 6 * k)} ${f(y - 27 * k)}Q${f(x + (j - 1) * 20 * k)} ${f(y - 14 * k)} ${f(x + (j - 1) * 19 * k)} ${f(y + 5 * k)}`).join(''), CREAM, 1.6, 0.75), 1.4]);
  });
  areas.push([G, 2, kelp(r, [22, 148, 172, 322], 50), '', 1]);
  return { name: `${r.pick(['Drifting', 'Glowing', 'Midnight', 'Silent'])} Jellyfish`, areas };
}
function reef(r) {
  const fan = (x, k, lean) => { // a branching coral
    const out = [];
    const grow = (px, py, a, long, w, n) => { const q = [px + Math.cos(a) * long, py + Math.sin(a) * long]; out.push(ribbon([[px, py], q], w, w * 0.72, 2) + oval(q[0], q[1], w * 0.38)); if (n) { grow(...q, a - r(0.3, 0.55), long * 0.76, w * 0.74, n - 1); grow(...q, a + r(0.3, 0.55), long * 0.76, w * 0.74, n - 1); } };
    grow(x, 190, -PI / 2 + lean, 30 * k, 12 * k, 3);
    return out.join('');
  };
  const [x1, x2, x3] = r.mix([56, 166, 280]);
  const fishy = many(3, i => [60 + i * 96 + r(-16, 16), 36 + (i % 2) * 30 + r(-8, 8), r(0.85, 1.15)]);
  return { name: `${r.pick(['Sunlit', 'Quiet', 'Hidden', 'Busy'])} Reef`, areas: [
    [B, 1, ALL, '', 3],
    [B, 2, hills(96, 12, r(0, 6), 0.8), '', 2],
    [P, 2, fan(x1, 1.08, -0.05), '', 1.5],
    [R, 2, fan(x2, 0.95, 0.06) + fan(x1 + 44, 0.5, 0.1), '', 1.5],
    [A, 1, many(4, i => soft(x3 - 34 + i * 17, 124 - [0, 26, 10, -14][i], 14, 90, 7)).join(''), fill(many(4, i => oval(x3 - 27 + i * 17, 129 - [0, 26, 10, -14][i], 4, 2.5)).join(''), '#8F4E0E', 0.7), 1.2],
    [G, 2, oval(x2 + 42, 190, 38, 32) + oval(x1 - 44, 196, 30, 30), line(many(4, i => oval(x2 + 42, 194, 8 + i * 8, 6 + i * 7)).join(''), CREAM, 1.4, 0.5), 1.2],
    [A, 2, hills(188, 4, r(0, 6)), '', 1],
    [R, 1, fishy.map(q => fish(...q)).join(''), line(fishy.map(([x, y, k]) => `M${f(x - 3 * k)} ${f(y - 7 * k)}Q${f(x + 1 * k)} ${f(y)} ${f(x - 3 * k)} ${f(y + 7 * k)}M${f(x + 5 * k)} ${f(y - 4 * k)}V${f(y + 4 * k)}`).join(''), CREAM, 3, 1) + eyes(fishy.map(([x, y, k]) => [x - 9 * k, y - 1, 2 * k])), 1],
  ] };
}
function shoal(r) {
  const order = r.mix([R, A, P, G]);
  const list = many(5, () => '');
  const dots = [];
  many(5, row => many(6, (i) => { const s = row % 2 ? -1 : 1; const [x, y] = [i * 66 - 10 + (row % 2) * 33, 20 + row * 40]; const c = (i + row * 2) % 5; list[c] += fish(x, y, 1.62, s); dots.push([x - 14 * s, y - 2, 2.8]); }));
  const scales = s => line(many(5, row => many(6, (i) => { const t = row % 2 ? -1 : 1; const [x, y] = [i * 66 - 10 + (row % 2) * 33, 20 + row * 40]; return many(3, k => `M${f(x - (6 - k * 7) * t)} ${y - 9 + k * 2}q${5 * t} ${9 - k * 2} 0 ${18 - k * 4}`).join(''); }).join('')).join(''), CREAM, 1.3, s);
  const tones = { [R]: 2, [A]: 2, [P]: 2, [G]: 2 };
  return { name: `${r.pick(['Silver', 'Morning', 'Turning', 'Hundred'])} Shoal`, areas: [
    [B, 3, ALL, '', 2], ...order.map((c, i) => [c, tones[c], list[i], scales(0.5) + eyes(dots), 2]), [B, 1, list[4], scales(0.6) + eyes(dots), 2],
  ] };
}
function turtle(r) {
  const c = [170, 100];
  const hex = (x, y, q) => poly(many(6, i => [x + q * Math.cos(i * PI / 3), y + q * 0.92 * Math.sin(i * PI / 3)]));
  const ring = many(6, (i) => { const a = i * PI / 3 + PI / 6; return [c[0] + 33 * Math.cos(a), c[1] + 29 * Math.sin(a)]; });
  const rim = many(18, i => poly([[i, 0.845, 0], [i + 1, 0.845, 0], [i + 1, 1, 0], [i, 1, 0]].map(([k, q]) => [c[0] + 68 * q * Math.cos(k * PI / 9), c[1] + 56 * q * Math.sin(k * PI / 9)])));
  const skin = many(26, () => oval(r(56, 290), r(20, 182), r(2, 4.5))).join('');
  return { name: `${r.pick(['Ancient', 'Golden', 'Wandering', 'Wise'])} Turtle`, grand: true, areas: [
    [B, 2, ALL, '', 3],
    [B, 1, many(5, i => ribbon([[-10, 20 + i * 42], [70, 8 + i * 42], [170, 24 + i * 42], [260, 8 + i * 42], [350, 22 + i * 42]], 8, 8)).join(''), '', 2],
    [G, 2, blob([[226, 62], [262, 30], [292, 10], [300, 20], [284, 56], [244, 88]]) + blob([[226, 138], [262, 170], [292, 190], [300, 180], [284, 144], [244, 112]]) + blob([[120, 66], [92, 44], [74, 42], [78, 60], [104, 86]]) + blob([[120, 134], [92, 156], [74, 158], [78, 140], [104, 114]]) + poly([[104, 94], [78, 100], [104, 106]]), fill(skin, '#0C4633', 0.45), 2],
    [G, 1, blob([[234, 86], [258, 80], [282, 88], [288, 100], [282, 112], [258, 120], [234, 114]]), fill(oval(268, 91, 3) + oval(268, 109, 3), INK) + line('M244 92Q256 100 244 108', '#0C4633', 1.6, 0.6), 1.2],
    [A, 3, oval(...c, 68, 56), '', 1.5],
    [R, 2, rim.filter((_, i) => i % 2).join(''), '', 1],
    [P, 2, rim.filter((_, i) => !(i % 2)).join(''), '', 1],
    [R, 3, ring.filter((_, i) => i % 2).map(([x, y]) => hex(x, y, 15.5)).join(''), '', 1],
    [P, 3, ring.filter((_, i) => !(i % 2)).map(([x, y]) => hex(x, y, 15.5)).join(''), '', 1],
    [AU, 2, hex(...c, 16) + [...ring].map(([x, y]) => hex(x, y, 6)).join(''), '', 1],
  ] };
}

// ── Out in Space ─────────────────────────────────────────────────────────────
const stars = (r, n) => fill(many(n, () => oval(r(2, 338), r(2, 198), r(0.5, 1.4))).join('') + many(5, () => { const [x, y, q] = [r(10, 330), r(8, 190), r(3, 5)]; return star(x, y, q, q * 0.22, 4); }).join(''), CREAM, 0.95);
const hatch = (x, y, w, h, gap, colour = CREAM, o = 0.35) => line(many(Math.ceil((w + h) / gap), i => `M${f(x + i * gap)} ${y}l${-h} ${h}`).join(''), colour, 1, o);

function planet(r) {
  const [x, y, q, tilt] = [170 + r(-14, 14), 98, 60, r(-0.42, -0.2)];
  const bands = r.pick([[[A, 1], [R, 2], [A, 2], [P, 2], [R, 1]], [[P, 1], [B, 2], [P, 2], [R, 2], [B, 1]], [[G, 1], [A, 1], [G, 2], [B, 2], [A, 2]]]);
  const cut = [-60, -34, -12, 8, 32, 60];
  const moon = [x + r(96, 116), 42, 13];
  return { name: `${r.pick(['Ringed', 'Banded', 'Lonely', 'Far'])} Giant`, areas: [
    [P, 4, ALL, stars(r, 70), 3],
    [B, 4, blob([[-20, 130], [60, 100], [150, 150], [260, 90], [360, 120], [360, 230], [-20, 230]]), stars(r, 20), 2],
    [A, 2, halo(x, y, 118, 92, 0.3, tilt, PI, 2 * PI), '', 0.8],
    [R, 3, halo(x, y, 88, 74, 0.3, tilt, PI, 2 * PI), '', 0.5],
    ...bands.map(([c, t], i) => [c, t, slice(x, y, q, cut[i], cut[i + 1]), hatch(x - 20, y - 60, 110, 120, 7, INK, 0.16), 1.2]),
    [A, 2, halo(x, y, 118, 92, 0.3, tilt, 0, PI), line(open(many(30, (i) => { const a = i * PI / 29; const [u, v] = [105 * Math.cos(a), 31.5 * Math.sin(a)]; return [x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt)]; })), '#8F4E0E', 1.3, 0.7), 1],
    [R, 3, halo(x, y, 88, 74, 0.3, tilt, 0, PI), '', 0.5],
    [G, 2, oval(...moon) + oval(x - 124, 152, 7), fill(oval(moon[0] - 4, 38, 3) + oval(moon[0] + 4, 47, 2), '#0C4633', 0.7), 0.7],
  ] };
}
function rocket(r) {
  const x = 170 + r(-30, 30);
  const puffs = (n, y, q) => many(n, i => oval(x + (i - (n - 1) / 2) * q * 1.25, y + Math.abs(i - (n - 1) / 2) * 5, q * (1 - Math.abs(i - (n - 1) / 2) * 0.07))).join('');
  const coat = r.pick([[R, 2], [P, 2], [G, 2]]);
  return { name: `${r.pick(['First', 'Midnight', 'Brave', 'Little'])} Launch`, areas: [
    [B, 4, ALL, stars(r, 60), 3],
    [B, 3, oval(x, 74, 92), stars(r, 12), 2],
    [P, 3, oval(x, 74, 62), '', 1.5],
    [A, 1, blob([[x - 20, 128], [x + 20, 128], [x + 15, 158], [x, 196], [x - 15, 158]]), '', 1],
    [R, 2, blob([[x - 11, 128], [x + 11, 128], [x + 7, 150], [x, 176], [x - 7, 150]]), '', 0.8],
    [coat[0] === G ? P : G, 2, `M${x - 17} 84Q${x - 42} 102 ${x - 40} 134L${x - 15} 120ZM${x + 17} 84Q${x + 42} 102 ${x + 40} 134L${x + 15} 120Z`, hatch(x - 30, 84, 90, 50, 6), 1],
    [A, 0, `M${x} 14C${x + 30} 44 ${x + 28} 96 ${x + 16} 128H${x - 16}C${x - 28} 96 ${x - 30} 44 ${x} 14Z`, line(`M${x - 20} 104H${x + 20}M${x - 18} 112H${x + 18}`, INK, 1.4, 0.5), 2],
    [...coat, `M${x} 14C${x + 11} 25 ${x + 18} 37 ${x + 21} 50Q${x} 42 ${x - 21} 50C${x - 18} 37 ${x - 11} 25 ${x} 14Z`, '', 0.8],
    [B, 2, oval(x, 70, 11), line(oval(x, 70, 11), INK, 2.6, 0.9) + line(`M${x - 5} 66Q${x - 2} 62 ${x + 2} 62`, CREAM, 2, 0.9), 0.6],
    [P, 1, puffs(7, 186, 22), line(many(5, i => `M${x - 62 + i * 31} 182q6 -8 13 -2`).join(''), INK, 1.4, 0.4), 1.5],
    [R, 1, puffs(9, 206, 20), '', 1],
  ] };
}
function orbits(r) {
  const s = [0, 200];
  const cols = r.pick([[[P, 4], [B, 4], [P, 3], [B, 3], [R, 3]], [[B, 4], [P, 4], [B, 3], [G, 3], [P, 3]]]);
  const rad = [420, 300, 236, 178, 122];
  const worlds = [[268, -0.5, 19], [207, -1.02, 14], [150, -0.34, 11], [268, -1.16, 9], [330, -0.2, 11]].map(([q, a, k]) => { const t = a + r(-0.09, 0.09); return [q * Math.cos(t), 200 + q * Math.sin(t), k]; });
  return { name: `${r.pick(['Seven', 'Slow', 'Silent', 'Little'])} Orbits`, areas: [
    ...cols.map(([c, t], i) => [c, t, i ? oval(...s, rad[i]) : ALL, i ? line(oval(...s, rad[i] - 6), CREAM, 1, 0.5) : stars(r, 50), 1.6]),
    [R, 2, many(12, i => wedge(...s, 88, -PI / 2 + i * PI / 24 - 0.02 + (i % 2 ? 9 : 0), -PI / 2 + (i + 1) * PI / 24 + 0.02 + (i % 2 ? 9 : 0))).filter((_, i) => !(i % 2)).join('') + oval(...s, 70), '', 1.2],
    [A, 1, oval(...s, 56), line(oval(...s, 46) + oval(...s, 36), '#D98412', 1.4, 0.8), 1.4],
    [A, 2, oval(...worlds[0]) + oval(...worlds[3]), hatch(worlds[0][0] - 20, worlds[0][1] - 20, 60, 40, 6, INK, 0.3), 1],
    [G, 2, oval(...worlds[1]) + oval(...worlds[4]), line(`M${f(worlds[1][0] - 12)} ${f(worlds[1][1] - 3)}q12 6 24 0m-23 7q11 5 22 0`, CREAM, 1.4, 0.7), 1],
    [R, 1, oval(...worlds[2]) + halo(...worlds[0].slice(0, 2), 32, 26, 0.3, -0.3, 0, PI), '', 0.7],
    [B, 1, halo(...worlds[2].slice(0, 2), 20, 15, 0.35, 0.4, -0.3, PI + 0.3) + oval(310, 24, 5), '', 0.6],
  ] };
}
function comet(r) {
  const h = [r(236, 262), r(50, 64)];
  const tail = (spread, long, w, bend) => ribbon([h, [h[0] - long * 0.4, h[1] + spread * 0.35 - bend], [h[0] - long, h[1] + spread]], w, 1, 12);
  const pits = many(7, i => [20 + i * 50 + r(-10, 10), 172 + (i % 3) * 9, r(6, 13)]);
  return { name: `${r.pick(['Visiting', 'Winter', 'Wishing', 'Blue'])} Comet`, areas: [
    [P, 4, ALL, stars(r, 80), 3],
    [B, 3, tail(-26, 300, 46, 16), '', 1.2],
    [P, 2, tail(16, 310, 46, 18), '', 1.2],
    [R, 2, tail(62, 290, 42, 22), '', 1.2],
    [A, 1, tail(20, 170, 22, 9), '', 0.8],
    [B, 0, oval(...h, 23), line(oval(...h, 15), '#1D5CB8', 1.5, 0.6), 1],
    [G, 3, hills(146, 11, r(0, 6), 0.9), hatch(0, 120, 340, 90, 9, CREAM, 0.2), 2],
    [G, 1, hills(168, 6, r(0, 6), 0.8), '', 2],
    [A, 2, pits.map(([x, y, q]) => oval(x, y + 6, q, q * 0.38)).join(''), line(pits.map(([x, y, q]) => `M${f(x - q)} ${f(y + 6)}a${f(q)} ${f(q * 0.38)} 0 0 1 ${f(2 * q)} 0`).join(''), INK, 1.5, 0.6), 1],
  ] };
}
function astronaut(r) {
  const c = r.pick([[R, 2], [A, 2]]);
  const o = c[0] === R ? A : R;
  return { name: `${r.pick(['Floating', 'Sunday', 'Dreaming', 'Lost'])} Astronaut`, areas: [
    [P, 4, ALL, stars(r, 70), 3],
    [B, 3, oval(70, 226, 150, 110), line(many(4, i => oval(70, 226, 138 - i * 12, 99 - i * 10)).join(''), '#8FBDF2', 1.1, 0.5), 2],
    [G, 2, blob([[-10, 150], [40, 128], [88, 136], [98, 160], [60, 176], [20, 196], [-10, 190]]) + blob([[120, 160], [158, 158], [176, 186], [150, 204], [124, 190]]), '', 1],
    [P, 2, ribbon([[204, 132], [250, 168], [304, 140], [316, 84], [350, 60]], 4.5, 4.5), '', 0.5],
    [B, 1, soft(150, 70, 62, 70, 13), hatch(140, 66, 80, 76, 7, INK, 0.25), 1],
    [A, 0, ribbon([[158, 92], [128, 82], [104, 58]], 24, 20) + ribbon([[206, 96], [236, 104], [252, 80]], 24, 20) + ribbon([[168, 134], [150, 164], [162, 190]], 27, 22) + ribbon([[196, 134], [216, 160], [244, 168]], 27, 22) + soft(153, 78, 56, 66, 16), line('M158 118H204M181 118V142', INK, 1.5, 0.45), 2.4],
    [o, 2, oval(102, 55, 12) + oval(253, 77, 12) + soft(150, 182, 28, 17, 7) + soft(234, 158, 18, 27, 7) + soft(168, 98, 26, 15, 3), '', 1],
    [A, 1, oval(181, 54, 35, 33), '', 1],
    [...c, oval(182, 56, 27, 23), line('M164 50Q168 40 180 38', CREAM, 3.4, 0.95) + fill(star(194, 60, 6, 1.6, 4), CREAM), 1.3],
  ] };
}
function galaxy(r) {
  const turn = r(0, 6);
  const arm = (a, w, from = 10, n = 14, step = 0.42) => ribbon(many(n, (i) => { const q = from + i * i * 1.32 + i * 3; return [170 + q * 1.22 * Math.cos(a + turn + i * step), 100 + q * 0.72 * Math.sin(a + turn + i * step)]; }), w * 0.5, w * 2.1, 7);
  const lights = many(17, (i) => { const q = 46 + i * 7.4; const a = i * 2.4; return star(170 + q * 1.1 * Math.cos(a), 100 + q * 0.62 * Math.sin(a), r(4.5, 7.5), 1.5, 4); }).join('');
  return { name: `${r.pick(['Turning', 'Golden', 'Endless', 'Sleeping'])} Galaxy`, grand: true, areas: [
    [B, 4, ALL, stars(r, 130), 3],
    [P, 4, oval(170, 100, 164, 92), stars(r, 50), 2],
    [P, 2, arm(0, 15) + arm(PI, 15), '', 1.6],
    [B, 2, arm(0.55, 12) + arm(PI + 0.55, 12), '', 1.4],
    [R, 2, arm(1.1, 11) + arm(PI + 1.1, 11), '', 1.4],
    [G, 1, arm(1.6, 8) + arm(PI + 1.6, 8), '', 1.1],
    [A, 2, arm(2.1, 8) + arm(PI + 2.1, 8), '', 1.1],
    [R, 1, oval(170, 100, 34, 21), '', 0.8],
    [A, 0, oval(170, 100, 21, 13), line(oval(170, 100, 14, 8), '#D98412', 1.4, 0.8), 0.8],
    [AU, 2, lights, '', 1],
  ] };
}

// ── The Night Market ─────────────────────────────────────────────────────────
function lantern(x, y, k, kind) { // [paper, caps, ribs]
  const [w, h] = [[24, 21], [17, 29], [27, 15]][kind].map(v => v * k);
  return [oval(x, y, w, h), box(x - w * 0.42, y - h - 4 * k, w * 0.84, 6 * k) + box(x - w * 0.42, y + h - 2 * k, w * 0.84, 6 * k) + ribbon([[x, y + h + 3 * k], [x + 1, y + h + 20 * k]], 5 * k, 7 * k, 3) + box(x - 0.8, -4, 1.6, y - h + 2),
    many(5, i => `M${f(x)} ${f(y - h)}Q${f(x + (i - 2) * w * 0.98)} ${f(y)} ${f(x)} ${f(y + h)}`).join('')];
}
function lanterns(r) {
  const spots = [[38, 76, 1.25], [98, 46, 0.95], [162, 92, 1.45], [230, 50, 1.05], [296, 84, 1.3]].map(([x, y, k]) => [x, y + r(-8, 10), k, r.int(0, 2)]);
  const all = spots.map(q => lantern(...q));
  const cols = r.mix([[R, 2], [A, 2], [R, 1], [P, 1], [G, 1]]);
  return { name: `${r.pick(['Paper', 'Festival', 'Hanging', 'Hundred'])} Lanterns`, areas: [
    [B, 4, ALL, fill(many(24, () => oval(r(0, 340), r(0, 130), r(0.6, 1.5))).join(''), CREAM, 0.9), 3],
    [P, 3, spots.map(([x, y, k]) => oval(x, y, 38 * k)).join(''), '', 2],
    [P, 4, many(9, i => box(i * 40 - 8, 158 - [10, 24, 4, 18, 30, 8, 20, 2, 14][i], 42, 60) + poly([[i * 40 - 14, 158 - [10, 24, 4, 18, 30, 8, 20, 2, 14][i]], [i * 40 + 40, 158 - [10, 24, 4, 18, 30, 8, 20, 2, 14][i]], [i * 40 + 30, 146 - [10, 24, 4, 18, 30, 8, 20, 2, 14][i]], [i * 40 - 4, 146 - [10, 24, 4, 18, 30, 8, 20, 2, 14][i]]])).join(''), fill(many(22, i => box(6 + i * 15.5, 172 + (i % 3) * 8, 5, 7)).join(''), '#FFD672'), 2],
    ...all.map(([d, , ribs], i) => [...cols[i], d, line(ribs, INK, 1.3, 0.45), 1.3]),
    [B, 2, all.map(q => q[1]).join(''), '', 0.8],
  ] };
}
function noodles(r) {
  const bowl = r.pick([[R, 2], [B, 2], [P, 3]]);
  const ground = bowl[0] === R ? [B, 3] : [R, 3];
  const wave = (y, k) => ribbon(many(9, i => [96 + i * 18.5, y + (i % 2 ? k : -k)]), 5, 5, 6);
  return { name: `${r.pick(['Midnight', 'Warm', 'Lucky', 'Late'])} Noodles`, areas: [
    [...ground, ALL, line(many(14, i => `M${-60 + i * 30} 0l80 200`).join(''), CREAM, 1, 0.14), 3],
    [P, ground[0] === R ? 4 : 2, oval(170, 92, 124, 84), '', 2],
    [A, 3, 'M-4 166H344V204H-4Z', line('M0 176H340M0 188H340', INK, 1.2, 0.3), 1.6],
    [A, 0, many(3, i => ribbon([[128 + i * 42, 66], [120 + i * 42, 50], [134 + i * 42, 34], [124 + i * 42, 12]], 8, 3)).join(''), '', 0.8],
    [G, 3, oval(170, 92, 88, 24), '', 1],
    [A, 1, wave(84, 4) + wave(93, 5) + wave(102, 4), '', 1.3],
    [A, 0, oval(136, 88, 21, 13, -0.15), fill(oval(137, 89, 10, 6.5), '#F7B02C'), 0.8],
    [R, 1, oval(204, 84, 17, 9, 0.3) + oval(220, 93, 15, 8, 0.2), line('M194 82q10 -5 20 3M212 92q8 -4 16 2', CREAM, 2, 0.9), 0.7],
    [G, 2, many(6, i => oval(106 + i * 9 + (i > 2 ? 46 : 0), [82, 102, 106, 106, 107, 101][i], 3.6)).join('') + leaf(158, 92, -0.95, 34, 11), '', 0.7],
    [...bowl, 'M80 92A90 24 0 0 0 260 92C258 134 232 160 206 166H134C108 160 82 134 80 92Z', line('M88 112Q170 146 252 112', CREAM, 2.4, 0.9) + fill(many(7, i => star(106 + i * 21.5, 133 + [0, 7, 11, 13, 11, 7, 0][i] - 3, 6, 2.4, 6)).join(''), CREAM, 0.95), 2.2],
    [P, 1, soft(136, 162, 68, 9, 4), '', 0.5],
    [bowl[0] === B ? R : B, 1, ribbon([[206, 88], [318, 20]], 6, 7.5, 2) + ribbon([[196, 84], [300, 6]], 6, 7.5, 2), '', 0.6],
  ] };
}
function stall(r) {
  const c = r.pick([[R, 2], [P, 2], [G, 2]]);
  const second = c[0] === G ? R : G;
  const scallop = (i, w, x) => `M${f(x + i * w)} 62h${w}v20a${w / 2} ${w / 2} 0 0 1 ${-w} 0Z`;
  const fruit = (x, y, q) => many(7, i => [x + (i < 4 ? i * q * 1.8 : (i - 3.5) * q * 1.8), y - (i < 4 ? 0 : q * 1.5)]);
  const heaps = [fruit(74, 134, 7), fruit(142, 134, 7), fruit(210, 134, 7)];
  return { name: `${r.pick(['Corner', 'Evening', 'Sweet', 'Rainy'])} Stall`, areas: [
    [P, 4, ALL, fill(many(20, () => oval(r(0, 340), r(0, 60), r(0.6, 1.5))).join(''), CREAM, 0.9), 2.6],
    [B, 3, box(-4, 74, 46, 130) + box(298, 52, 50, 152) + poly([[-4, 74], [50, 74], [34, 58], [-4, 58]]), fill(many(6, i => box(i < 3 ? 10 : 312, 90 + (i % 3) * 30, 14, 15)).join(''), '#FFD672'), 1.4],
    [A, 1, box(50, 60, 240, 84), '', 1.8],
    [B, 1, box(56, 118, 228, 6) + box(50, 60, 7, 144) + box(283, 60, 7, 144), '', 0.8],
    [R, 1, heaps[0].map(([x, y]) => oval(x, y, 7)).join(''), fill(heaps[0].map(([x, y]) => oval(x - 2, y - 2, 1.8)).join(''), CREAM), 0.8],
    [second, 2, heaps[1].map(([x, y]) => oval(x, y, 7)).join(''), fill(heaps[1].map(([x, y]) => oval(x - 2, y - 2, 1.8)).join(''), CREAM), 0.8],
    [A, 3, heaps[2].map(([x, y]) => oval(x, y, 7)).join(''), fill(heaps[2].map(([x, y]) => oval(x - 2, y - 2, 1.8)).join(''), CREAM), 0.8],
    [...c, box(44, 142, 252, 62), line(many(8, i => `M${75.5 + i * 31.5} 144V204`).join(''), INK, 1.5, 0.35) + fill(many(3, i => star(106 + i * 64, 172, 13, 6, 8)).join(''), CREAM, 0.95), 2],
    [A, 0, many(5, i => scallop(i * 2, 28, 30)).join('') + many(5, i => poly([[30 + i * 56, 63], [58 + i * 56, 63], [70 + i * 44.5, 24], [48 + i * 44.5, 24]])).join(''), '', 1.3],
    [...c, many(5, i => scallop(i * 2 + 1, 28, 30)).join('') + many(5, i => poly([[58 + i * 56, 63], [86 + i * 56, 63], [92 + i * 44.5, 24], [70 + i * 44.5, 24]])).join(''), '', 1.3],
    [R, c[0] === R ? 3 : 2, oval(96, 100, 9, 11) + oval(170, 102, 9, 11) + oval(244, 100, 9, 11), line('M96 89v22M170 91v22M244 89v22', CREAM, 1.3, 0.7), 0.6],
  ] };
}
function tea(r) {
  const pot = r.pick([[B, 2], [G, 2], [P, 2]]);
  const o = pot[0] === G ? B : G;
  return { name: `${r.pick(['Jasmine', 'Evening', 'Second', 'Ginger'])} Tea`, areas: [
    [R, 2, ALL, line(many(9, i => many(12, j => oval(j * 32 - (i % 2) * 16, i * 26, 12)).join('')).join(''), CREAM, 1, 0.2), 3],
    [A, 1, oval(170, 104, 150, 88), '', 2],
    [A, 3, oval(170, 166, 156, 27), line(oval(170, 166, 143, 21) + oval(170, 166, 128, 16), INK, 1.1, 0.35), 1.2],
    [P, pot[0] === P ? 4 : 3, ribbon([[104, 62], [104, 20], [170, 6], [216, 24], [216, 66]], 8, 8), '', 0.6],
    [pot[0], pot[1] + 1, ribbon([[204, 136], [240, 112], [256, 74]], 32, 11), '', 0.8],
    [...pot, blob([[160, 56], [206, 66], [226, 100], [214, 140], [176, 160], [144, 160], [106, 140], [94, 100], [114, 66]]), line('M104 92Q160 116 216 92M102 124Q160 148 218 124', CREAM, 2, 0.85), 2.3],
    [A, 0, oval(160, 112, 23), '', 0.8],
    [R, 3, many(5, i => petal(160, 112, -PI / 2 + i * PI * 0.4, 20, 9)).join(''), fill(oval(160, 112, 4), '#FFD672'), 0.7],
    [o, 3, `M118 64Q160 38 202 64Q160 78 118 64Z${oval(160, 44, 8)}`, line('M128 63Q160 50 192 63', CREAM, 1.5, 0.6), 0.7],
    [pot[0] === P ? B : o, 1, `M256 130H312Q310 160 294 168H274Q258 160 256 130ZM30 138H82Q80 166 66 173H46Q32 166 30 138Z`, line('M259 140H309M33 147H79', INK, 1.5, 0.4), 1.1],
    [A, 2, oval(284, 130, 28, 7) + oval(56, 138, 26, 6.5), '', 0.5],
    [A, 0, ribbon([[286, 118], [279, 104], [292, 90], [284, 74]], 6, 2) + ribbon([[54, 126], [46, 108], [60, 90], [52, 68]], 7, 2), '', 0.4],
  ] };
}
function parasols(r) {
  const spots = [[64, 58, 66], [214, 30, 60], [306, 116, 68], [150, 138, 74], [24, 176, 52], [246, 198, 46]];
  const dress = [[R, 2, A, 0], [P, 2, P, 0], [A, 2, R, 2], [B, 2, B, 0], [G, 2, A, 1], [R, 1, R, 3]];
  const shift = r.int(0, 5);
  const areas = [[B, 4, ALL, line(many(30, () => { const [x, y] = [r(0, 340), r(0, 190)]; return `M${f(x)} ${f(y)}l-4 13`; }).join(''), CREAM, 1.2, 0.5), 1.6]];
  spots.forEach(([x, y, q], i) => {
    const [a, b, c, d] = dress[(i + shift) % 6];
    const n = 16; const t = r(0, 1);
    const rib = many(n, k => `M${x} ${y}L${f(x + q * Math.cos(t + k * 2 * PI / n))} ${f(y + q * Math.sin(t + k * 2 * PI / n))}`).join('');
    areas.push([a, b, poly(many(n, k => [x + q * Math.cos(t + k * 2 * PI / n), y + q * Math.sin(t + k * 2 * PI / n)])), line(rib, INK, 1.1, 0.4), 1.3]);
    areas.push([c, d, i % 2 ? poly(many(n, k => [x + q * 0.62 * Math.cos(t + k * 2 * PI / n), y + q * 0.62 * Math.sin(t + k * 2 * PI / n)])) : many(n / 2, k => wedge(x, y, q * 0.84, t + k * 4 * PI / n, t + k * 4 * PI / n + 2 * PI / n)).join(''), line(rib, INK, 1.1, 0.35) + fill(oval(x, y, q * 0.1), INK), 1]);
  });
  return { name: `${r.pick(['Rainy', 'Painted', 'Crowded', 'Summer'])} Parasols`, areas };
}
function wheel(r) {
  const [x, y, q] = [170, 88, 74];
  const n = 10; const t = r(0, 0.6);
  const cabin = many(n, (i) => { const a = t + i * 2 * PI / n; const [u, v] = [x + q * Math.cos(a), y + q * Math.sin(a)]; return `M${f(u - 9)} ${f(v + 2)}a9 8 0 0 1 18 0v3a6 6 0 0 1 -6 6h-6a6 6 0 0 1 -6 -6Z`; });
  const c = r.mix([R, B, G, P]);
  const pick = k => cabin.filter((_, i) => i % 4 === k).join('');
  const spokes = many(n, i => ribbon([[x, y], [x + q * Math.cos(t + i * 2 * PI / n), y + q * Math.sin(t + i * 2 * PI / n)]], 3.2, 3.2, 2)).join('');
  const roofs = (from, k) => many(7, i => `M${-14 + i * 54 + from} 176l27 -20l27 20Z`).filter((_, i) => i % 2 === k).join('');
  return { name: `${r.pick(['Last', 'Golden', 'Midnight', 'Starlit'])} Wheel`, grand: true, areas: [
    [P, 4, ALL, fill(many(50, () => oval(r(0, 340), r(0, 150), r(0.6, 1.5))).join(''), CREAM, 0.9), 2.6],
    [B, 3, oval(x, y, 98), '', 2],
    [P, 3, oval(x, y, 56), '', 1.4],
    [A, 1, ribbon([[x - 2, y], [x - 46, 184]], 9, 11, 2) + ribbon([[x + 2, y], [x + 46, 184]], 9, 11, 2), '', 0.8],
    [A, 2, spokes, '', 0.8],
    [AU, 2, halo(x, y, q + 4, q - 2, 1, 0, 0, PI) + halo(x, y, q + 4, q - 2, 1, 0, PI, 2 * PI) + star(x, y, 15, 7, 8), '', 1],
    ...c.map((k, i) => [k, k === P ? 1 : 2, pick(i), fill(cabin.map((_, j) => { const a = t + j * 2 * PI / n; return box(x + q * Math.cos(a) - 5, y + q * Math.sin(a) - 2, 10, 4); }).join(''), CREAM, 0.9), 0.8]),
    [R, 2, roofs(0, 0), line(many(14, i => `M${-1 + i * 27} 158l-4 18`).join(''), CREAM, 1.5, 0.5), 1],
    [G, 1, roofs(0, 1), line(many(14, i => `M${-1 + i * 27} 158l-4 18`).join(''), INK, 1.5, 0.3), 1],
    [A, 2, box(-4, 176, 348, 30), fill(many(13, i => soft(4 + i * 27, 182, 14, 24, 4)).join(''), '#6E1210', 0.75), 1.2],
  ] };
}

// ── The Aviary ───────────────────────────────────────────────────────────────
/** The panes behind a bird: rays of two tones from one point. */
function panes(x, y, n, from = 0) {
  const ray = k => many(n, i => i).filter(i => i % 2 === k).map(i => poly([[x, y], [x + 420 * Math.cos(from + i * 2 * PI / n), y + 420 * Math.sin(from + i * 2 * PI / n)], [x + 420 * Math.cos(from + (i + 1) * 2 * PI / n), y + 420 * Math.sin(from + (i + 1) * 2 * PI / n)]])).join('');
  return [ray(0), ray(1)];
}
function flamingo(r) {
  const [a, b] = panes(232, 52, 14, r(0, 1));
  const sky = r.pick([[B, 0, B, 1], [A, 0, A, 1], [G, 0, G, 1]]);
  return { name: `${r.pick(['Dawn', 'Standing', 'Rose', 'Patient'])} Flamingo`, areas: [
    [sky[0], sky[1], ALL, '', 2], [sky[2], sky[3], a, '', 1.6],
    [A, 2, oval(232, 52, 29), '', 1],
    [B, 2, 'M-4 158Q80 148 170 158T344 156V204H-4Z', line('M20 172H90M200 176H290M110 188H180', CREAM, 2, 0.6), 1.6],
    [R, 3, ribbon([[158, 128], [156, 192]], 5, 4.5, 2) + ribbon([[176, 126], [196, 146], [180, 166]], 5, 4.5, 6), '', 0.6],
    [R, 1, ribbon([[136, 98], [104, 84], [106, 56], [126, 44], [120, 24], [100, 24]], 20, 13, 9), '', 1.3],
    [R, 1, blob([[124, 86], [156, 74], [196, 82], [230, 108], [204, 126], [166, 134], [134, 122]]), '', 1.5],
    [R, 2, blob([[148, 88], [186, 88], [232, 110], [204, 118], [168, 116]]), line('M164 98Q190 98 214 110M160 106Q180 108 198 114', CREAM, 1.6, 0.6), 1],
    [P, 3, 'M102 17Q86 20 80 32Q80 42 86 46Q90 36 102 32Z', '', 0.5],
    [A, 0, oval(106, 23, 4), fill(oval(106, 23, 2), INK), 0.2],
    [G, 2, many(4, i => box(36 + i * 78 + (i > 1 ? 30 : 0), 112 + (i % 2) * 12, 3, 96)).join(''), '', 0.4],
    [G, 3, many(6, i => leaf(18 + i * 13, 200, -PI / 2 + (i - 2.5) * 0.11, 84 - (i % 3) * 16, 8)).join('') + many(6, i => leaf(262 + i * 14, 200, -PI / 2 + (i - 2.5) * 0.11, 92 - (i % 3) * 18, 8)).join(''), '', 1.5],
    [P, 2, many(4, i => soft(33 + i * 78 + (i > 1 ? 30 : 0), 104 + (i % 2) * 12, 9, 24, 4.5)).join(''), '', 0.6],
  ] };
}
function owl(r) {
  const [a] = panes(170, 90, 16, r(0, 1));
  const coat = r.pick([[P, 2, P, 3], [B, 2, B, 3], [R, 2, R, 3]]);
  const sky = coat[0] === B ? P : B;
  const side = s => blob([[170 + s * 36, 74], [170 + s * 62, 98], [170 + s * 60, 142], [170 + s * 38, 172], [170 + s * 30, 128]]);
  return { name: `${r.pick(['Watchful', 'Winter', 'Moonlit', 'Old'])} Owl`, areas: [
    [sky, 4, ALL, '', 2], [sky, 3, a, '', 1.8],
    [A, 1, oval(170, 92, 84), '', 1.6],
    [coat[0], coat[1], blob([[170, 30], [196, 30], [222, 14], [222, 54], [226, 110], [204, 162], [170, 180], [136, 162], [114, 110], [118, 54], [118, 14], [144, 30]]), '', 2],
    [A, 0, blob([[170, 92], [200, 104], [202, 138], [170, 172], [138, 138], [140, 104]]), line(many(4, i => many(5 - (i > 2 ? 2 : 0), j => `M${146 + j * 11 + (i > 2 ? 11 : 0)} ${114 + i * 13}q4 7 8 0`).join('')).join(''), '#8F4E0E', 2, 0.8), 1.3],
    [coat[2], coat[3], side(1) + side(-1), line(both(s => many(3, i => `M${170 + s * (40 + i * 4)} ${104 + i * 16}q${s * 10} 6 ${s * 16} -2`).join('')), CREAM, 1.8, 0.6), 1.4],
    [R, coat[0] === R ? 1 : 2, oval(146, 64, 24) + oval(194, 64, 24), '', 1],
    [A, 1, oval(146, 64, 15) + oval(194, 64, 15), fill(oval(146, 64, 8) + oval(194, 64, 8), INK) + fill(oval(149, 61, 2.6) + oval(197, 61, 2.6), CREAM), 0.8],
    [A, 3, 'M161 72L179 72L170 92Z' + both(s => oval(170 + s * 16, 177, 9, 6)), '', 0.5],
    [P, coat[0] === P ? 4 : 3, 'M-4 180Q90 172 170 182T344 178V192Q250 196 170 193T-4 196Z', '', 0.8],
    [G, 2, [[30, 180, -1.1], [52, 178, -0.4], [286, 180, -2.1], [312, 180, -1.3], [70, 190, 0.5], [270, 190, 2.5], [8, 184, -1.7]].map(([x, y, t]) => leaf(x, y, t, 38, 13)).join(''), '', 1.1],
  ] };
}
function toucan(r) {
  const [a] = panes(70, 200, 18, r(0, 1));
  const big = (x, y, t, k) => leaf(x, y, t, 96 * k, 30 * k);
  const sky = r.pick([[G, 0, G, 1], [B, 0, B, 1]]);
  return { name: `${r.pick(['Loud', 'Jungle', 'Morning', 'Proud'])} Toucan`, areas: [
    [sky[0], sky[1], ALL, '', 1.8], [sky[2], sky[3], a, '', 1.6],
    [G, 3, big(-4, 60, 0.3, 1) + big(344, 20, 2.7, 1.1) + big(340, 180, -2.6, 1.1) + big(10, 210, -0.8, 1.1), line(`M0 61l74 23M340 22l-84 40M338 178l-78 -48M14 206l64 -66`, CREAM, 1.6, 0.5), 1.8],
    [B, 3, ribbon([[146, 140], [122, 172], [106, 202]], 24, 17, 5), '', 0.7],
    [P, 4, blob([[150, 34], [184, 32], [204, 52], [204, 88], [196, 128], [168, 152], [138, 150], [124, 122], [126, 72]]), '', 2],
    [A, 0, blob([[168, 52], [200, 56], [204, 84], [192, 106], [170, 100], [158, 76]]), '', 0.9],
    [P, 2, blob([[132, 84], [158, 96], [166, 122], [150, 148], [130, 134], [124, 108]]), line('M136 104Q148 112 150 134M132 116Q140 124 142 138', CREAM, 1.6, 0.6), 0.9],
    [A, 2, 'M196 42Q250 20 296 50Q310 62 308 82Q292 64 262 64L202 68Z', '', 1.3],
    [R, 2, 'M202 68L262 64Q292 64 308 82Q284 78 262 80Q230 84 204 80Z', '', 0.9],
    [R, 3, 'M286 45Q310 58 308 82Q300 72 288 67Q296 56 286 45Z', '', 0.3],
    [B, 1, oval(180, 54, 9.5), fill(oval(180, 54, 5), INK) + fill(oval(182, 52, 1.7), CREAM), 0.4],
    [R, 4, 'M-4 152Q120 146 200 156T344 150V166Q250 172 190 169T-4 168Z', '', 1],
    [A, 3, oval(160, 155, 7, 8) + oval(178, 156, 7, 8), '', 0.3],
    [R, 1, many(5, i => petal(44, 128, i * PI * 0.4, 19, 9)).join('') + many(5, i => petal(262, 140, 0.4 + i * PI * 0.4, 17, 8)).join(''), fill(oval(44, 128, 5) + oval(262, 140, 4.5), '#FFD672'), 0.8],
  ] };
}
function swans(r) {
  const [a] = panes(170, 120, 20, r(0, 1));
  const sky = r.pick([[P, 1, P, 2], [R, 0, R, 1], [B, 3, B, 4]]);
  const swan = s => ribbon([[170 + s * 62, 126], [170 + s * 30, 108], [170 + s * 34, 74], [170 + s * 42, 52], [170 + s * 28, 40], [170 + s * 14, 50]], 19, 11, 9);
  const body = s => blob([[170 + s * 38, 118], [170 + s * 74, 104], [170 + s * 112, 96], [170 + s * 138, 80], [170 + s * 132, 116], [170 + s * 102, 140], [170 + s * 56, 142]]);
  return { name: `${r.pick(['Two', 'Evening', 'Faithful', 'Silent'])} Swans`, areas: [
    [sky[0], sky[1], ALL, '', 2], [sky[2], sky[3], a, '', 1.6],
    [A, 2, oval(170, 104, 54), '', 1.3],
    [B, 2, 'M-4 132H344V204H-4Z', '', 1.8],
    [B, 1, many(4, i => ribbon([[-6, 148 + i * 15], [84, 143 + i * 15], [170, 150 + i * 15], [256, 143 + i * 15], [346, 148 + i * 15]], 5, 5, 6)).join(''), '', 1],
    [A, 0, both(swan), fill(both(s => oval(170 + s * 24, 45, 2)), INK), 1.2],
    [A, 0, both(body), '', 1.8],
    [P, 0, both(s => blob([[170 + s * 66, 116], [170 + s * 100, 104], [170 + s * 130, 88], [170 + s * 118, 118], [170 + s * 88, 130]])), line(both(s => `M${170 + s * 76} 116Q${170 + s * 100} 114 ${170 + s * 120} 98M${170 + s * 82} 123Q${170 + s * 104} 120 ${170 + s * 118} 110`), '#54289F', 1.5, 0.5), 1],
    [R, 2, both(s => `M${170 + s * 18} 42Q${170 + s * 6} 46 ${170 + s * 3} 56Q${170 + s * 10} 57 ${170 + s * 18} 53Z`), '', 0.4],
    [G, 3, both(s => many(5, i => leaf(170 + s * (168 - i * 11), 204, -PI / 2 - s * (0.05 + i * 0.07), 104 - i * 15, 8)).join('')), '', 1.1],
    [G, 2, [[120, 176], [214, 182], [172, 192]].map(([x, y]) => wedge(x, y, 20, 0.3, 5.9)).join('').replace(/A(\S+) \S+/g, 'A$1 $1'), '', 0.7],
    [R, 1, [[120, 170], [214, 176]].map(([x, y]) => many(5, i => leaf(x, y, -PI / 2 + (i - 2) * 0.55, 17, 6)).join('')).join(''), '', 0.7],
  ] };
}
function hummingbird(r) {
  const [a] = panes(250, 110, 16, r(0, 1));
  const sky = r.pick([[A, 0, A, 1], [P, 0, P, 1], [B, 0, B, 1]]);
  const flower = (x, y, q, n, t) => many(n, i => petal(x, y, t + i * 2 * PI / n, q, q * 0.44)).join('');
  return { name: `${r.pick(['Quick', 'Emerald', 'Thirsty', 'Summer'])} Hummingbird`, areas: [
    [sky[0], sky[1], ALL, '', 2], [sky[2], sky[3], a, '', 1.6],
    [G, 3, ribbon([[254, 110], [268, 150], [256, 206]], 6, 8, 6) + leaf(266, 158, -0.5, 56, 17) + leaf(262, 178, 3.5, 56, 17) + ribbon([[314, 46], [326, 110], [306, 206]], 5, 7, 6), '', 1.1],
    [P, sky[0] === P ? 3 : 2, leaf(112, 84, -2.1, 92, 22) + leaf(112, 84, -1.72, 88, 20) + leaf(112, 84, -2.48, 84, 20), '', 1.4],
    [B, 2, leaf(122, 88, -1.35, 88, 20) + leaf(122, 88, -1, 76, 18) + leaf(122, 88, -0.66, 58, 15), '', 1.3],
    [B, 3, leaf(86, 130, 2.3, 62, 13) + leaf(88, 130, 2.62, 56, 12) + leaf(84, 128, 1.98, 54, 12), '', 0.9],
    [G, 2, blob([[152, 62], [172, 68], [172, 84], [152, 100], [126, 124], [90, 138], [82, 126], [100, 102], [128, 78]]), line('M104 118Q128 104 144 84M98 126Q122 120 140 104', CREAM, 1.5, 0.55), 1.6],
    [R, 2, blob([[168, 78], [170, 88], [152, 104], [134, 112], [146, 92]]), '', 0.6],
    [P, 4, 'M170 70L224 96L223 98.5L170 78Z', '', 0.4],
    [A, 0, oval(160, 72, 4.5), fill(oval(160.5, 72, 2.6), INK), 0.2],
    [R, 1, flower(254, 104, 42, 6, 0.3), line(many(6, i => `M254 104L${f(254 + 28 * Math.cos(0.3 + i * PI / 3))} ${f(104 + 28 * Math.sin(0.3 + i * PI / 3))}`).join(''), '#6E1210', 1.6, 0.5), 1.5],
    [R, 2, flower(314, 42, 27, 6, 0), '', 0.8],
    [A, 2, oval(254, 104, 12) + oval(314, 42, 8), fill(many(6, i => oval(254 + 6 * Math.cos(i * PI / 3), 104 + 6 * Math.sin(i * PI / 3), 1.5)).join(''), '#8F4E0E'), 0.6],
  ] };
}
function peacock(r) {
  const n = 15;
  const at = (i, q, m = n) => { const a = PI + 0.06 + (PI - 0.12) * i / (m - 1); return [170 + q * Math.cos(a), 172 + q * 0.98 * Math.sin(a), a]; };
  const feathers = (q, wide, k, m) => many(m, i => i).filter(i => i % 2 === k).map((i) => { const a = at(i, q, m)[2]; return petal(170, 172, a, q, wide); }).join('');
  const spot = (q, x, y, m, back) => many(m, (i) => { const [u, v, a] = at(i, q - back, m); return oval(u, v, x, y, a); }).join('');
  const [one, two] = r.pick([[G, P], [B, G], [P, G]]);
  return { name: `${r.pick(['Royal', 'Garden', 'Golden', 'Dancing'])} Peacock`, grand: true, areas: [
    [R, 3, ALL, '', 1.6], [R, 2, panes(170, 172, 30, 0.1)[0], '', 1.4],
    [one, 2, feathers(164, 21, 0, n), '', 1.6], [two, 2, feathers(164, 21, 1, n), '', 1.6],
    [A, 1, spot(164, 12, 9, n, 24), '', 1], [B, 3, spot(164, 7, 5.5, n, 22), '', 0.9],
    [two, 3, feathers(108, 19, 0, 11), '', 1.1], [one, 3, feathers(108, 19, 1, 11), '', 1.1],
    [AU, 2, spot(108, 9, 6.5, 11, 18), '', 1],
    [one === G || two === G ? (one === P || two === P ? G : P) : G, 4, 'M-4 180Q170 164 344 180V204H-4Z', '', 0.8],
    [B, 2, blob([[170, 62], [182, 70], [182, 88], [180, 106], [194, 130], [198, 160], [184, 186], [156, 186], [142, 160], [146, 130], [160, 106], [158, 88], [158, 70]]), line(many(4, i => many(3 + (i > 1 ? 1 : 0), j => `M${156 + j * 10 - (i > 1 ? 5 : 0)} ${128 + i * 12}q4 6 8 0`).join('')).join(''), CREAM, 1.6, 0.6), 1.3],
    [A, 0, oval(164, 76, 4) + oval(176, 76, 4), fill(oval(164, 76, 2) + oval(176, 76, 2), INK), 0.2],
    [A, 2, 'M166 82H174L170 91Z' + many(5, (i) => { const a = -PI / 2 + (i - 2) * 0.3; return oval(170 + 27 * Math.cos(a), 66 + 27 * Math.sin(a), 3.6) + ribbon([[170, 64], [170 + 25 * Math.cos(a), 66 + 25 * Math.sin(a)]], 2, 1.6, 2); }).join(''), '', 0.5],
  ] };
}

// ── The rooms ────────────────────────────────────────────────────────────────
const BASE = [
  ['#FFD3C7', '#FF9C86', '#E4523A', '#B51E12', '#6E1210'], ['#D5E6FA', '#8FBDF2', '#4A8FE0', '#1D5CB8', '#12305F'],
  ['#D3EBD3', '#8CCFA2', '#3FA873', '#137A4B', '#0C4633'], ['#FFEFC9', '#FFD672', '#F7B02C', '#D98412', '#8F4E0E'],
  ['#E6DCF7', '#B7A0E8', '#8259CC', '#54289F', '#2E1259'], ['#E9CF8B', '#E9CF8B', '#D9B44A', '#C79A2B', '#A87B1A'],
];
const with_ = own => BASE.map((list, i) => own[i] ?? list);
const rooms = [
  { id: 'sea', name: 'Under the Sea', style: 'mosaic', styleName: 'Mosaic', wall: '#CDE9EC',
    tones: with_({ 1: ['#D2EFF2', '#86D0DE', '#2F9DBF', '#12698C', '#0B3A57'], 0: ['#FFD9CC', '#FFA489', '#EF674A', '#C43A28', '#7A1C18'], 3: ['#FFF1D2', '#FBD98E', '#F0B14A', '#CF8527', '#8A5217'] }),
    make: [whale, octopus, jellies, reef, shoal, turtle] },
  { id: 'space', name: 'Out in Space', style: 'ink', styleName: 'Night ink', wall: '#2B2450',
    tones: with_({ 1: ['#D9E8FF', '#8DB8FF', '#3F7FF0', '#1F49A8', '#101D45'], 4: ['#E9DCFF', '#BE9CFA', '#8F5BE8', '#4B2A94', '#1F1440'], 0: ['#FFD6DC', '#FF9AA2', '#F4506A', '#B02150', '#5E1036'] }),
    make: [planet, rocket, orbits, comet, astronaut, galaxy] },
  { id: 'market', name: 'The Night Market', style: 'print', styleName: 'Block print', wall: '#F6C9A8',
    tones: with_({ 4: ['#EBD5EE', '#C58FCB', '#8E4A9E', '#5C2670', '#331243'], 1: ['#CFE4E8', '#86BCC9', '#3C87A3', '#1D5674', '#122F47'], 0: ['#FFD0BD', '#FF9170', '#E8452C', '#B3200F', '#6B100B'] }),
    make: [lanterns, noodles, stall, tea, parasols, wheel] },
  { id: 'birds', name: 'The Aviary', style: 'glass', styleName: 'Stained glass', wall: '#D9DDB8',
    tones: BASE, make: [flamingo, owl, toucan, swans, hummingbird, peacock] },
];

/** version 0 is the first visit of a player to the room; the others are what a later visit would show. */
const kept = {};
function pictureOf(room, place, version = 0) {
  const key = `${room}-${place}-${version}`;
  if (kept[key]) return kept[key];
  const r = dice(room * 1009 + place * 97 + version * 7 + 11);
  const { name, areas, grand } = rooms[room].make[place](r);
  const all = areas.reduce((t, a) => t + (a[0] === AU ? 0 : a[4] ?? 1), 0);
  const needs = [0, 0, 0, 0, 0, 0];
  areas.forEach(([c, , , , w = 1]) => { needs[c] += c === AU ? 0 : w / all * (grand ? 150 : 110); });
  const flip = version % 2 === 1;
  return (kept[key] = { name, grand, flip, needs: needs.map((v, c) => (c === AU ? (grand ? 12 : 0) : Math.round(v))), areas: areas.map(([c, t, d, more = '']) => ({ c, t, d, more })) });
}

let ids = 0;
/** The picture as SVG. painted: false shows only the outlines, as on a wall before it is painted. */
function draw(room, place, version = 0, painted = true) {
  const { style, tones } = rooms[room];
  const { areas, name, flip } = pictureOf(room, place, version);
  const id = `p${ids++}`;
  const r = dice(place * 31 + room + 5);
  const look = { mosaic: ['none', 0], ink: [CREAM, 0.9], print: ['none', 0], glass: [INK, 3] }[style];
  const out = areas.map(({ c, t, d, more }, i) => {
    if (!painted) return `<path d="${d}" fill="#FFFCF7" stroke="${c === AU ? '#A87B1A' : '#1E1A1C'}" stroke-opacity="${c === AU ? 1 : 0.36}" stroke-width="${c === AU ? 2 : 1.2}"/>`;
    const stroke = look[1] && i ? ` stroke="${style === 'ink' ? tones[c][Math.max(0, t - 2)] : look[0]}" stroke-width="${look[1]}" stroke-linejoin="round"` : '';
    return `<path d="${d}" fill="${tones[c][t]}"${stroke}/>${more ? `<clipPath id="${id}c${i}"><path d="${d}"/></clipPath><g clip-path="url(#${id}c${i})">${more}</g>` : ''}${
      style === 'print' && i ? `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" opacity=".82" transform="translate(1.1 1.1)"/>` : ''}`;
  }).join('');
  let over = '';
  if (painted && style === 'mosaic') {
    const s = 6.8;
    const [cols, rows] = [Math.ceil(340 / s), Math.ceil(200 / s)];
    const at = many(rows + 1, j => many(cols + 1, i => [i * s + r(-0.9, 0.9), j * s + r(-0.9, 0.9)]));
    const tile = (p) => { let d = ''; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (r() < p) d += poly([at[j][i], at[j][i + 1], at[j + 1][i + 1], at[j + 1][i]]); return d; };
    over = `${fill(tile(0.26), '#FFFFFF', 0.17)}${fill(tile(0.24), '#0B2233', 0.13)}${line(at.map(open).join('') + many(cols + 1, i => open(at.map(l => l[i]))).join(''), '#FBF3E2', 0.9, 0.62)}`;
  }
  if (painted && style === 'print') over = line(many(44, (i) => { const y = 2 + i * 4.6; const x = r(-40, 200); return `M${f(x)} ${f(y)}q${f(r(20, 50))} ${f(r(-3, 3))} ${f(r(60, 150))} 0`; }).join(''), CREAM, 0.9, 0.2);
  if (painted && style === 'glass') over = `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".34"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1E1A1C" stop-opacity=".16"/></linearGradient><path d="${ALL}" fill="url(#${id}g)"/>`;
  return `<svg viewBox="0 0 340 200" role="img" aria-label="${name}"><g${flip ? ' transform="matrix(-1 0 0 1 340 0)"' : ''}>${out}${over}</g></svg>`;
}
return { rooms, pictureOf, draw };
})();
if (typeof module !== 'undefined') module.exports = ROOMS;
