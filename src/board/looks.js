/**
 * looks.js: draws a Scene in one of the two board looks, Spill or The big one.
 * Ported from tools/art/guide.js; the numbers are in docs/art/style-guide.md.
 *   g : painter   L : grid()   S : Scene
 *   o : { tint (the colour of the mode, for the corners in Spill), help, ring (0 to 1), warn }
 */
import { BURST_EVERY } from '../combo';
import { COLS } from '../constants';
import { FLAT, INK, PAPER, BLUSH, STRIP, WARN, FROZEN, mix } from '../look';
import { mul, rotX, rotZ, roll, random, REST, RADIUS } from './roll';
import { clamp, out3, smooth, HONOUR_MS, MARK, POP_MS } from './scene';
import { alarm, cold, ice, icyClock, jump, shell, under, over, flyingDouble } from './effects';

const WHITE = '#FFFFFF';

/** 0 at the first match, 1 one step before the burst. */
const fullness = s => (s < 1 ? 0 : Math.min(1, (s - 1) / Math.max(1, BURST_EVERY - 2)));

const breathe = (S, now) => (!S.still && !S.over && S.steps >= BURST_EVERY - 2 ? Math.sin(now / 900 * 2 * Math.PI) : 0);

// ── The marbles on the board ─────────────────────────────────────────────────

function board(g, L, S, now, ground, o, shrink) {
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
    if (!shrink && b.match) return;                // The big one turns them into beads instead
    const age = now - b.at - b.wait;
    const u = clamp(age / b.len);
    if (u >= 1) return;
    const r = L.p * RADIUS * (1 - smooth(u));      // it goes at once: growing first looks like lag
    list.push({ x: L.x + b.px * L.p, y: L.y + b.py * L.p, r, c: b.c, m: b.m, u: b.u, n: b.n, dim: 0.35 * clamp(age / 30) });
  });
  list.forEach(q => g.shadow(q.x, q.y, q.r));
  g.marbles(list, ground, L.p, o.help);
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
  4: { n: 8, ms: 450, far: [1.2, 2.6], drop: [8, 14], ball: [0.13, 0.17] },
  5: { n: 16, ms: 560, far: [1.6, 4.2], drop: [10, 18], ball: [0.16, 0.21] },
};
/** What a 4, a 5 or a bomb throws out: drops in Spill, small marbles in The big one. */
function thrown(L, S, e, now, kind) {
  const z = THROW[e.size];
  const u = clamp((now - e.t - 30) / (z?.ms ?? 1));
  if (S.still || !z || e.burst || u <= 0 || u >= 1) return [];
  const rand = random(e.size);
  const pick = ([a, b]) => a + (b - a) * rand();
  return Array.from({ length: z.n }, (_, i) => {
    const angle = (i + rand() * 0.6) / z.n * 2 * Math.PI;
    const far = L.p * pick(z.far) * out3(u);
    const size = pick(z[kind]);
    const x0 = (rand() - 0.5) * (e.spread ?? e.size - 1) * L.p;
    const dx = Math.cos(angle) * far;
    const dy = Math.sin(angle) * far;
    return {
      x: L.x + e.x * L.p + x0 + dx, y: L.y + e.y * L.p + dy, c: e.c, m: roll(REST, dx / L.p, dy / L.p),
      r: size * (kind === 'ball' ? L.p : L.p / 71) * (1 - u ** 3),
    };
  }).filter(q => q.r > 0.6);
}
const allThrown = (L, S, now, kind) => {
  const e = S.run.at(-1);
  return [...(e ? [{ ...e, x: e.middle, y: 4.5 }] : []), ...S.splashes.map(s => ({ ...s, spread: 0 }))]
    .flatMap(s => thrown(L, S, s, now, kind));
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
 * Behind the marbles: rings in every colour run out from the row, and paint (or
 * small marbles) flies from it. At 100 a second shower comes up from below.
 */
function honour(g, L, S, now, ground, light) {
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
    return { x, y, c, r: p * (0.10 + 0.13 * size) * (1 - u ** 4), m: roll(REST, (x - W / 2) / p, (y - mid) / p), seed: i };
  }).filter(q => q && q.r > 0.6);
  if (ground === null) {
    bits.forEach((q) => { g.paint(q.x, q.y, q.r + 2.5, WHITE, q.seed); g.paint(q.x, q.y, q.r, FLAT[q.c], q.seed); });
  } else {
    bits.forEach(q => g.shadow(q.x, q.y, q.r));
    g.marbles(bits, ground);
  }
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
  honour(g, L, S, now, null, o.light);
  allThrown(L, S, now, 'drop').forEach((q, i) => { // the rim shows them on the flood, the colour on paper
    g.paint(q.x, q.y, q.r + Math.min(3, q.r * 0.4), WHITE, i);
    g.paint(q.x, q.y, q.r, FLAT[q.c], i);
  });
  under(g, L, S, now);
  [4, 5].forEach(row => g.rect(0, L.y + row * L.p - 1.5, W, 3, INK));
  board(g, L, S, now, ground, o, true);
  over(g, L, S, now);
  flyingDouble(g, L, S, now, ground, { x: (W - Math.min(W, 450)) / 2 + 50, y: L.top + 24 });
  if (o.clock) icyClock(g, S, now, o.clock);
}

// ── The big one ──────────────────────────────────────────────────────────────

const BIG_POSE = mul(rotX(0.5), rotZ(0.9));
const BIG_MAX = 2.3;
/** Its lowest point never moves: it grows up and out. */
const bigSize = (L, s) => {
  const rest = Math.round(88 + L.head / 2);
  return s < 1 ? rest : rest * (1.12 + (BIG_MAX - 1.12) * fullness(s) ** 1.3);
};
const popEnd = e => e.t + POP_MS * e.k;             // when the beads reach it

/** When the last match changes the big marble's colour. */
const changes = S => popEnd(S.last) + (S.still && S.last === S.burst ? 90 : 10);
const TINT = 0.45;                                  // how much of its colour a burst leaves on the ground

/** One small marble for each match rests inside, along the lower edge, on both sides of the score. */
function inside(L, S, run, now, r, half) {
  const rows = Math.ceil(BURST_EVERY / 2);
  const gap = Math.min(26, (Math.min(L.W / 2, r) - half - 22) / Math.max(1, rows - 0.5));
  const size = Math.min(8, Math.max(6, L.p * 0.11));
  return run.map((e, i) => {
    const side = i % 2 ? 1 : -1;
    const dx = Math.min(half + 16 + (Math.floor(i / 2) % rows) * gap, r - 4) * side;
    const v = S.still ? +(now - e.t >= 300) : smooth((now - e.t - 300) / 160);
    return {
      x: L.W / 2 + dx, y: L.head - r + Math.sqrt(Math.max(0, r * r - dx * dx)) - size - 6,
      r: size * ({ 4: 1.3, 5: 1.6 }[e.size] ?? 1) * v, c: e.c, m: roll(REST, dx / 40, 0),
    };
  }).filter(q => q.r > 0.6);
}

/** Everything the words on the big marble need to know. */
export function bigText(L, S, now) {
  const e = S.last;
  const B = S.burst;
  const colour = !e || now > changes(S) ? S.colour : S.before;
  const bare = !S.still && B && !S.steps && now - popEnd(B) - 90 >= 0 && now - popEnd(B) - 90 < 415;
  // Its outline takes the new ground colour once that has reached the words.
  const ground = B && now - B.t > 400 ? mix(BLUSH, FLAT[B.c], TINT) : BLUSH;
  return { dark: bare || colour === 3 || colour === 5, bare: !!bare, ground };
}

function big(g, L, S, now, o) {
  const { W, H, p, mid, head } = L;
  const B = S.burst;
  const a = B ? now - B.t : 0;
  const ending = S.over ? now - S.over : 0;
  const e = S.last;
  const cx = W / 2;
  let ground = BLUSH;
  g.rect(0, 0, W, H, BLUSH);
  if (B) {
    const tint = mix(BLUSH, FLAT[B.c], TINT * (1 - smooth(ending / 500)));
    if (S.still) g.rect(0, 0, W, H, tint, (a - 300) / 150);
    else if (a < 900) {
      const wave = Math.hypot(cx, H) * 1.12 * smooth((a - 250) / 600);
      g.circle(cx, head, wave, FLAT[B.c]);
      g.circle(cx, head, wave * 0.86 - 20, tint);
    } else g.rect(0, 0, W, H, tint);
    ground = tint;
  }

  ice(g, L, S, now);
  g.rect(0, mid - p / 2, W, p, STRIP);
  if (e && !S.over) {
    const glow = clamp(1 - (now - e.t) / 500);
    if (e.burst) g.rect(0, mid - p / 2, W, p, FLAT[e.c], glow);
    else if (e.size === 3) g.rect(L.x + (e.middle - 1.5) * p, mid - p / 2, 3 * p, p, FLAT[e.c], glow);
    else rowEffect(g, L, S, e, now);
  }

  under(g, L, S, now);                               // behind the big marble, so the score stays readable

  // Size and colour change as the beads arrive. The last match of a round bursts it instead.
  const rest = bigSize(L, 0);
  const grown = (run) => {
    const last = run.at(-1);
    const n = run.length;
    if (!n) return rest;
    const from = bigSize(L, n - 1);
    const r = from + (bigSize(L, n) - from) * out3((now - popEnd(last)) / 200);
    return r * (1 + ({ 4: 0.04, 5: 0.06 }[last.size] ?? 0.02) * Math.sin(clamp((now - popEnd(last)) / 320) * Math.PI));
  };
  const broke = B ? now - popEnd(B) - 90 : -1;       // since the moment it breaks
  const fresh = B && !S.steps;                       // no new match since the burst
  let gone = false;
  let r;
  if (B && broke < 0) r = grown(B.run.slice(0, -1)) * (1 + (S.still ? 0 : 0.05) * clamp((broke + 90) / 90));
  else if (fresh && broke < 560) { gone = !S.still && broke < 170; r = rest; } else r = grown(S.run);
  // Less motion: the old size and colour fade into the new ones where they stand.
  let old = null;
  let part = 1;
  if (S.still && e) {
    const n = S.steps;
    const cut = ending ? S.over : fresh ? popEnd(B) + 90 : changes(S);
    r = ending ? rest : bigSize(L, n);
    old = { r: bigSize(L, ending ? n : fresh ? BURST_EVERY - 1 : n - 1), c: ending ? S.colour : S.before };
    part = clamp((now - cut) / 150);
  }
  r *= 1 + 0.008 * breathe(S, now);
  S.splashes.forEach((s) => { if (!S.still) r *= 1 + 0.05 * Math.sin(clamp((now - s.t) / 320) * Math.PI); });
  if (ending && !S.still) r = rest + (r - rest) * (1 - smooth((ending - 150) / 450));
  const drop = !S.still && fresh && broke >= 170 && broke < 560
    ? (broke < 430 ? (1 - ((broke - 170) / 260) ** 2) * -(head + 20) : -10 * Math.sin((broke - 430) / 130 * Math.PI)) : 0;

  // The ring is the game's own clock, or the level in Relax.
  const marble = (size, c, alpha) => {
    const at = head - size;
    if (!gone) g.shadow(cx + 6 - size * 0.14, at + drop + 8 - size * 0.2, (size + 34) / 1.26, alpha);
    const ring = size + 9;
    const ink = o.clock && S.frozen ? mix(INK, FROZEN, cold(S, now)) : o.warn ? WARN : INK;
    let half = Math.acos(Math.max(-1, Math.min(1, -at / ring)));
    if (ring * Math.sin(half) > cx) half = Math.asin(cx / ring);
    g.arc(cx, at, ring, 8, 0, Math.PI, ink, (o.warn ? 0.35 : 0.16) * alpha);
    if (o.ring > 0.004) g.arc(cx, at, ring, 8, Math.PI / 2 + half * (1 - o.ring), half * o.ring, ink, alpha);
    if (!gone) g.marbles([{ x: cx, y: at + drop, r: size, c, big: true, alpha, m: mul(BIG_POSE, rotX(-turn * 1.1)) }], ground);
  };
  const turn = S.still ? 0 : S.turns - 1 + (e ? out3((now - popEnd(e)) / 200) : 1);
  if (!old) marble(r, !e || now > changes(S) ? S.colour : S.before, 1);
  else if (part <= 0) { marble(old.r, old.c, 1); r = old.r; } else if (part >= 1) marble(r, S.colour, 1);
  else if (r >= old.r) { marble(old.r, old.c, 1); marble(r, S.colour, part); } // the bigger one fades
  else { marble(r, S.colour, 1); marble(old.r, old.c, 1 - part); }

  // The burst: small marbles, always behind the board.
  if (!S.still && B && broke >= 0 && broke < 680) {
    const rand = random(31);
    const s = broke / 1000;
    const bits = Array.from({ length: Math.min(110, 46 + 10 * B.burst) / (o.light ? 2 : 1) }, (_, i) => {
      const angle = (rand() * 2 - 1) * 1.45;
      const speed = 300 + 620 * rand();
      const x0 = cx + (rand() * 2 - 1) * Math.min(W, 480) * 0.42;
      const y0 = L.top * 0.5 + rand() * (head - L.top * 0.5);
      const vx = Math.sin(angle) * speed * 0.8;
      const vy = -330 + Math.cos(angle) * speed * 0.7;
      return { x: x0 + vx * s, y: y0 + vy * s + 1100 * s * s, r: p * (0.08 + 0.10 * rand()) * (1 - smooth((broke - 430) / 250)), c: B.run[i % B.run.length].c, m: roll(REST, vx * s / p, vy * s / p) };
    }).filter(q => q.r > 0.6);
    bits.forEach(q => g.shadow(q.x, q.y, q.r));
    g.marbles(bits, ground);
  }
  honour(g, L, S, now, ground, o.light);
  const thrownOut = allThrown(L, S, now, 'ball');
  thrownOut.forEach(q => g.shadow(q.x, q.y, q.r));
  g.marbles(thrownOut, ground);

  board(g, L, S, now, ground, o, S.still);
  over(g, L, S, now);
  flyingDouble(g, L, S, now, ground, { x: cx, y: L.top + (head - L.top) * 0.37 });

  // Matched marbles shrink to small beads at once, then run up into the big one, so they hide nothing.
  if (!S.still && !gone) {
    g.marbles(S.popping(now).filter(b => b.match).map((b) => {
      const age = Math.max(0, now - b.at - b.wait);
      const u = clamp(age / (200 - b.wait));
      const v = smooth(u);
      const x0 = L.x + b.px * p;
      const y0 = L.y + b.py * p;
      const s = (1 - 0.64 * out3(age / 70)) * (u > 0.85 ? 1 - (u - 0.85) / 0.15 : 1);
      return { x: x0 + (cx - x0) * v, y: y0 + (head - r * 0.2 - y0) * v, r: p * RADIUS * s, c: b.bead, m: roll(b.m, (cx - x0) * v / p, (head - y0) * v / p) };
    }), ground);
  }

  // The small marbles inside run into the score when the combo ends.
  if (!gone && !(ending && S.still)) {
    let list = inside(L, S, fresh && broke < 0 ? B.run.slice(0, -1) : S.run, now, r, Math.max(56, o.scoreHalf ?? 0));
    if (ending) {
      const at = L.top + (head - L.top) * 0.37;
      list = list.map((q, i) => {
        const v = smooth((ending - 120 - i * 35) / 260);
        return { ...q, x: q.x + (cx - q.x) * v, y: q.y + (at - q.y) * v, r: q.r * (1 - v) };
      }).filter(q => q.r > 0.6);
    }
    list.forEach(q => g.circle(q.x, q.y, q.r + 1.5, WHITE));
    g.marbles(list, ground);
  }
  if (o.clock) icyClock(g, S, now, o.clock);
}

export const GROUND = { spill: PAPER, big: BLUSH };

export function drawLook(name, g, L, S, now, o) {
  (name === 'big' ? big : spill)(g, L, S, now, o);
  if (o.column != null) { // the column the keyboard has chosen
    const x = L.x + o.column * L.p;
    [L.y - 6, L.y + 9 * L.p + 3].forEach(y => g.rect(x + L.p * 0.25, y, L.p * 0.5, 3, INK));
  }
}
