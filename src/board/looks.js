/**
 * looks.js: draws a Scene: marbles on paper, with wet paint behind them (Spill).
 * Ported from tools/art/guide.js; the numbers are in docs/art/style-guide.md.
 *   g : painter   L : grid()   S : Scene
 *   o : { tint (the colour of the mode, for the corners), column, light, clock }
 */
import { BURST_EVERY } from '../combo';
import { COLS } from '../constants';
import { FLAT, INK, PAPER, mix } from '../look';
import { roll, random, RADIUS } from './roll';
import { clamp, out3, smooth, HONOUR_MS, MARK, POP_MS } from './scene';
import { alarm, ice, icyClock, jump, shell, under, over, flyingDouble } from './effects';

const WHITE = '#FFFFFF';

/** 0 at the first match, 1 one step before the burst. */
const fullness = s => (s < 1 ? 0 : Math.min(1, (s - 1) / Math.max(1, BURST_EVERY - 2)));

const breathe = (S, now) => (!S.still && !S.over && S.steps >= BURST_EVERY - 2 ? Math.sin(now / 900 * 2 * Math.PI) : 0);

// ── The marbles on the board ─────────────────────────────────────────────────

function board(g, L, S, now, ground) {
  const shake = S.shaking(now);
  const at = q => ({ x: L.x + q.x * L.p + shake, y: L.y + q.y * L.p });
  const list = S.marbles(now).map(q => ({
    ...at(q), r: L.p * RADIUS * q.s, c: q.c, m: q.m, u: q.u, n: q.n,
    halo: q.halo, tick: q.tick, alarm: q.alarm,
  }));
  const bombs = list.filter(q => q.u === MARK.tbomb);
  bombs.forEach((q) => { q.r *= 1 + jump(q, now, S.still); });
  list.forEach((q) => {
    if (q.halo != null) g.arc(q.x, q.y, L.p * (0.5 + 0.25 * out3(q.halo)), 3, 0, Math.PI, INK, 1 - q.halo);
  });
  S.popping(now).forEach((b) => {
    const age = now - b.at - b.wait;
    const u = clamp(age / b.len);
    if (u >= 1) return;
    const r = L.p * RADIUS * (1 - smooth(u));      // it goes at once: growing first looks like lag
    list.push({ x: L.x + b.px * L.p, y: L.y + b.py * L.p, r, c: b.c, m: b.m, u: b.u, n: b.n, dim: 0.35 * clamp(age / 30) });
  });
  list.forEach(q => g.shadow(q.x, q.y, q.r));
  g.marbles(list, ground, L.p);
  bombs.forEach((q) => { shell(g, q, S.frozen); alarm(g, L, q, now, S.still); });
}

// ── One match ────────────────────────────────────────────────────────────────

/** Behind the row: a 4 flashes all of it, a 5 sends a wave to both edges. */
function rowEffect(g, L, S, e, now) {
  const a = now - e.t;
  if (!e || e.size < 4 || e.burst || a >= 620) return;
  const { p, W, mid } = L;
  const k = S.still ? clamp(a / 150) : 1;
  const colour = FLAT[e.c];
  const band = (half, h, c, alpha) => g.rect(W / 2 - half, mid - h / 2, half * 2, h, c, alpha);
  if (e.size === 4) {
    if (a < 450) band(W / 2, p, colour, k * (1 - smooth((a - 140) / 310)));
    return;
  }
  const done = smooth((a - 330) / 290);
  const half = S.still ? W : (W / 2 + 24) * out3(a / 300);
  const h = p * (1.7 - (S.still ? 0 : 0.7 * done));
  band(half, h + 12, WHITE, k * (1 - done));
  band(Math.max(0, half - 18), h, colour, k * (1 - done));
}

const THROW = {
  4: { n: 8, ms: 450, far: [1.2, 2.6], drop: [8, 14] },
  5: { n: 16, ms: 560, far: [1.6, 4.2], drop: [10, 18] },
};
/** The drops that a 4, a 5 or a bomb throws out. */
function thrown(L, S, e, now) {
  const z = THROW[e.size];
  const u = clamp((now - e.t - 30) / (z?.ms ?? 1));
  if (S.still || !z || e.burst || u <= 0 || u >= 1) return [];
  const rand = random(e.size);
  const pick = ([a, b]) => a + (b - a) * rand();
  return Array.from({ length: z.n }, (_, i) => {
    const angle = (i + rand() * 0.6) / z.n * 2 * Math.PI;
    const far = L.p * pick(z.far) * out3(u);
    const size = pick(z.drop);
    const x0 = (rand() - 0.5) * (e.spread ?? e.size - 1) * L.p;
    const dx = Math.cos(angle) * far;
    const dy = Math.sin(angle) * far;
    return {
      x: L.x + e.x * L.p + x0 + dx, y: L.y + e.y * L.p + dy, c: e.c,
      r: size * L.p / 71 * (1 - u ** 3),
    };
  }).filter(q => q.r > 0.6);
}
const allThrown = (L, S, now) => {
  const e = S.run.at(-1);
  return [...(e ? [{ ...e, x: e.middle, y: 4.5 }] : []), ...S.splashes.map(s => ({ ...s, spread: 0 }))]
    .flatMap(s => thrown(L, S, s, now));
};

/** What a timed bomb took, where it stood: { x, y, size, scale, alpha }, or null. */
export function costLabel(L, S, now) {
  const e = S.effects.filter(one => one.type === 'boom').at(-1);
  const a = e ? now - e.t : -1;
  if (a < 130 || a >= 800) return null;
  return {
    x: L.x + Math.min(COLS - 1, Math.max(1, e.x)) * L.p, y: L.y + e.y * L.p, size: L.p * 0.95,
    scale: S.still ? 1 : 0.7 + 0.3 * clamp((a - 130) / 70), alpha: 1 - clamp((a - 650) / 150),
  };
}

/** Words in the row: a 4 or 5 shows its points, a 3 shows the combo. Null when there are none. */
export function rowLabel(L, S, now) {
  const e = S.last;
  if (!e || S.over) return null;
  const a = now - e.t;
  if (honourLabel(L, S, now)) return null;           // one label, never two
  if (e.burst) { // what it paid, over the empty board
    const v = (a - 110) / 180;
    if (v <= 0 || a >= 720) return null;
    return {
      text: `+${(e.points + e.pay).toLocaleString('en-US')}`, x: L.x + COLS / 2 * L.p, y: L.mid,
      size: L.p * Math.min(2.1, 1.42 + 0.08 * e.burst), room: COLS * L.p - 20, outline: true,
      scale: S.still ? 1 : (0.5 + 0.5 * out3(v) + 0.12 * Math.sin(clamp(v) * Math.PI)) * (1 - smooth((a - 600) / 120)),
    };
  }
  const hot = e.size > 3;
  const from = e.size >= 5 ? 50 * e.k : 0;
  if (a <= from || a >= (POP_MS + 190) * e.k) return null;
  const u = (a - from) / (hot ? 150 : 70);
  return {
    text: hot || e.combo < 2 ? `+${e.points}` : `Combo ${e.combo}`,
    x: L.x + e.middle * L.p, y: L.mid,
    size: L.p * (e.size >= 5 ? 1.06 : hot ? 0.95 : 0.72), room: e.size * L.p - 14,
    outline: true, // readable over the marbles that fall in
    scale: S.still ? 1 : hot ? 0.6 + 0.4 * clamp(u * 2) + 0.08 * Math.sin(clamp(u * 1.4 - 0.4) * Math.PI) : 0.7 + 0.3 * clamp(u),
  };
}

// ── A combo of 25, 50 or 100 ─────────────────────────────────────────────────

const RINGS = { 1: 2, 2: 4, 3: 10 };
const BITS = { 1: 36, 2: 70, 3: 130 };
const HOLD = { 1: 750, 2: 950, 3: 1400 };            // how long the number stays

/**
 * Behind the marbles: rings in every colour run out from the row, and paint
 * flies from it. At 100 a second shower comes up from below.
 */
function honour(g, L, S, now, light) {
  const one = S.honour;
  if (!one || S.still) return;
  const a = now - one.t;
  const { W, H, p, mid } = L;
  const far = corner(L) + p;
  for (let i = 0; i < RINGS[one.size]; i++) {
    const u = clamp((a - i * 95) / 720);
    if (u > 0 && u < 1) g.arc(W / 2, mid, far * out3(u), p * 0.62 * (1 - 0.5 * u), 0, Math.PI, FLAT[(i * 2 + 3) % 5], 1 - smooth((u - 0.7) / 0.3));
  }
  const rand = random(one.combo);
  const n = Math.round(BITS[one.size] * (light ? 0.5 : 1));
  const bits = Array.from({ length: n }, (_, i) => {
    const late = one.size === 3 && i % 2;            // the second shower
    const c = Math.floor(rand() * 5);
    const angle = rand() * 2 * Math.PI;
    const [reach, x0, size, wait] = [rand(), rand(), rand(), rand()];
    const u = clamp((a - 40 - (late ? 500 + 450 * wait : 0)) / (late ? 1150 : 900));
    if (u <= 0 || u >= 1) return null;
    const x = late ? W * x0 : W / 2 + Math.cos(angle) * W * (0.3 + 0.5 * reach) * out3(u);
    const y = late ? H + 20 - H * (0.6 + 0.6 * reach) * 4 * u * (1 - u) * 0.9
      : mid + Math.sin(angle) * H * (0.25 + 0.4 * reach) * out3(u) + p * 1.6 * u * u;
    return { x, y, c, r: p * (0.10 + 0.13 * size) * (1 - u ** 4), seed: i };
  }).filter(q => q && q.r > 0.6);
  bits.forEach((q) => { g.paint(q.x, q.y, q.r + 2.5, WHITE, q.seed); g.paint(q.x, q.y, q.r, FLAT[q.c], q.seed); });
}

/** The number itself, over the board. The next match sends it away, so it never blocks a player. */
export function honourLabel(L, S, now) {
  const one = S.honour;
  if (!one) return null;
  const a = now - one.t;
  const end = one.next ? Math.min(HOLD[one.size], Math.max(700, one.next - one.t)) : HOLD[one.size];
  if (a >= Math.min(end + 200, HONOUR_MS[one.size])) return null;
  const u = clamp(a / 260);
  return {
    text: String(one.combo), x: L.x + COLS / 2 * L.p, y: L.mid, size: L.p * (2.2 + 0.5 * one.size), room: COLS * L.p - 12, outline: true,
    scale: S.still ? 1 : 0.35 + 0.65 * out3(u) + 0.14 * Math.sin(u * Math.PI) + 0.25 * smooth((a - end) / 200),
    alpha: 1 - clamp((a - end) / 200),
  };
}

// ── Spill ────────────────────────────────────────────────────────────────────

const FLOOD = { from: 0.34, to: 0.88, newest: 0.70, before: 0.42, inner: 0.78, ground: 0.28 };
// The flood is wet paint. A colour keeps its shape when the next one runs over it.
const SEED = n => 1 + n * 2.3;
const corner = L => Math.hypot(L.W / 2, Math.max(L.mid, L.H - L.mid)); // from the row to the farthest corner
const floodSize = (L, s) => (s < 1 ? 0 : corner(L) * (FLOOD.from + (FLOOD.to - FLOOD.from) * fullness(s)));

/** The flood at rest, for players who asked for less motion. */
function pour(g, L, run, ground, alpha = 1) {
  const n = run.length;
  if (!n) return;
  const r = floodSize(L, n);
  if (n > 1) g.paint(L.W / 2, L.mid, r, mix(ground, FLAT[run[n - 2].c], FLOOD.before), SEED(n - 1), alpha);
  g.paint(L.W / 2, L.mid, n > 1 ? r * FLOOD.inner : r, mix(ground, FLAT[run[n - 1].c], FLOOD.newest), SEED(n), alpha);
}

function flood(g, L, S, run, now, ground) {
  const n = run.length;
  if (!n) return;
  const e = run[n - 1];
  const a = now - e.t;
  const ending = S.over ? now - S.over : 0;
  if (S.still) {
    if (a < 150 && !ending) pour(g, L, run.slice(0, -1), ground);
    pour(g, L, run, ground, ending ? 1 - ending / 150 : a / 150);
    return;
  }
  const small = floodSize(L, n - 1);
  const r = (small + (floodSize(L, n) - small) * out3(a / 340)) * (1 + 0.012 * breathe(S, now));
  const cx = L.W / 2;
  const mx = L.x + e.middle * L.p;
  const go = smooth(ending / 500);                 // at the end the colour runs up into the score
  const tx = ending ? (L.W - Math.min(L.W, 450)) / 2 + 75 : cx;
  const px = v => v + (tx - v) * go;
  const py = L.mid + (L.top + 24 - L.mid) * go;
  if (n > 1) g.paint(px(cx), py, r * (1 - go), mix(ground, FLAT[run[n - 2].c], FLOOD.before), SEED(n - 1));
  g.paint(px(mx + (cx - mx) * out3(a / 500)), py, (n > 1 ? r * FLOOD.inner * (0.25 + 0.75 * out3(a / 340)) : r) * (1 - go),
    mix(ground, FLAT[e.c], 1 - (1 - FLOOD.newest) * out3((a - 80) / 200)), SEED(n));
}

function paintDrops(g, L, B, a) {
  const u = clamp((a - 60) / 640);
  if (u <= 0 || u >= 1) return;
  const rand = random(77);
  const v = out3(u);
  const n = Math.min(120, 50 + 10 * B.burst);        // more for each burst of the same combo
  for (let i = 0; i < n; i++) {
    const angle = rand() * 2 * Math.PI;
    const far = (0.45 + 0.75 * rand()) * L.H * 0.62 * v;
    const r = (6 + 16 * rand()) * (1 - u * u * 0.6);
    const { c } = B.run[i % B.run.length];
    g.paint(L.W / 2 + Math.cos(angle) * far, L.mid + Math.sin(angle) * far, r, c === B.c ? PAPER : FLAT[c], i);
  }
}

function spill(g, L, S, now, o) {
  const { W, H, mid } = L;
  const B = S.burst;
  const a = B ? now - B.t : 0;
  const faded = S.over ? smooth((now - S.over) / 500) : 0;
  const ground = B ? mix(PAPER, FLAT[B.c], FLOOD.ground * (1 - faded)) : PAPER;
  const bursting = B && a < 800;
  g.rect(0, 0, W, H, bursting ? PAPER : ground);
  if (bursting && S.still) {
    pour(g, L, B.run.slice(0, -1), PAPER);
    g.rect(0, 0, W, H, FLAT[B.c], a / 150);
    g.rect(0, 0, W, H, ground, (a - 500) / 150);
  } else if (bursting) {
    const full = corner(L) * 1.04;
    if (a < 240) flood(g, L, S, B.run.slice(0, -1), now, PAPER);
    g.paint(W / 2, mid, full * (0.12 + 0.88 * out3(a / 240)), FLAT[B.c], 5);
    paintDrops(g, L, B, a);
    const wave = full * smooth((a - 330) / 470);
    if (wave > 0) g.paint(W / 2, mid, wave + 22, WHITE, 8);
    g.paint(W / 2, mid, wave, ground, 8);
  }
  if (o.tint != null && !bursting) { // what is left of the paint that ran over the menu
    const colour = mix(ground, FLAT[o.tint], 0.62);
    const size = Math.min(W, 520);
    g.paint(W + size * 0.02, L.top + size * 0.02, size * 0.27, colour, 4.1);
    g.paint(-size * 0.03, H - size * 0.06, size * 0.25, colour, 9.4);
  }
  ice(g, L, S, now);
  flood(g, L, S, S.run, now, ground);
  if (S.steps) rowEffect(g, L, S, S.run.at(-1), now);
  honour(g, L, S, now, o.light);
  allThrown(L, S, now).forEach((q, i) => { // the rim shows them on the flood, the colour on paper
    g.paint(q.x, q.y, q.r + Math.min(3, q.r * 0.4), WHITE, i);
    g.paint(q.x, q.y, q.r, FLAT[q.c], i);
  });
  under(g, L, S, now);
  [4, 5].forEach(row => g.rect(0, L.y + row * L.p - 1.5, W, 3, INK));
  board(g, L, S, now, ground);
  over(g, L, S, now);
  flyingDouble(g, L, S, now, ground, { x: (W - Math.min(W, 450)) / 2 + 50, y: L.top + 24 });
  if (o.clock) icyClock(g, S, now, o.clock);
}

export function drawLook(g, L, S, now, o) {
  spill(g, L, S, now, o);
  if (o.column != null) { // the column the keyboard has chosen
    const x = L.x + o.column * L.p;
    [L.y - 6, L.y + 9 * L.p + 3].forEach(y => g.rect(x + L.p * 0.25, y, L.p * 0.5, 3, INK));
  }
}
