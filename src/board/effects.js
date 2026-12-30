/**
 * effects.js: what each power-up looks like when it goes off, in both looks.
 *   under() draws behind the marbles, over() in front of them.
 * An effect is { type, x, y (in cells), t, c, k, cells: [{ row, col, at }] }, see
 * Scene.celebrate. With less motion, things fade where they stand.
 */
import { ROWS } from '../constants';
import { FLAT, INK, FROZEN, MAIN, PAPER, WARN } from '../look';
import { BOMB_SECONDS } from '../game';
import { random, roll, REST, RADIUS } from './roll';
import { ALARM_MS, TICK_MS, clamp, out3, smooth } from './scene';

const WHITE = '#FFFFFF';
const ICE = '#CDEFF9';
const ICE_LINE = '#2A93BD';
const FROST_MS = 450;

/** 0 when the clock runs, 1 when Freeze has stopped it. */
export const cold = (S, now) => (S.frozen ? clamp((now - S.frozeAt) / 300) : 1 - clamp((now - S.frozeAt) / 450));

const place = (L, e) => [L.x + e.x * L.p, L.y + e.y * L.p];
const fade = (a, from, to) => 1 - clamp((a - from) / (to - from));

function snowflake(g, x, y, r, turn, width, colour, alpha) {
  for (let i = 0; i < 6; i++) {
    const t = turn + i * Math.PI / 3;
    const dx = Math.cos(t);
    const dy = Math.sin(t);
    g.line(x, y, x + dx * r, y + dy * r, width, colour, alpha);
    [-0.7, 0.7].forEach(bend => g.line(x + dx * r * 0.55, y + dy * r * 0.55,
      x + dx * r * 0.55 + Math.cos(t + bend) * r * 0.36, y + dy * r * 0.55 + Math.sin(t + bend) * r * 0.36, width * 0.8, colour, alpha));
  }
}

// ── Behind the marbles ───────────────────────────────────────────────────────

/** Ice runs over the ground from the marble that was matched, and melts at once: only the clock stays frozen. */
export function ice(g, L, S, now) {
  const e = S.effects.filter(one => one.type === 'freeze').at(-1);
  const a = e ? now - e.t : -1;
  const alpha = fade(a, 320, 750);
  if (a < 0 || alpha <= 0) return;
  if (!S.still && a < FROST_MS) {
    const [x, y] = place(L, e);
    const r = Math.hypot(L.W, L.H) * out3(a / FROST_MS);
    g.circle(x, y, r + 14, WHITE, alpha);
    g.circle(x, y, r, ICE, alpha);
  } else g.rect(0, 0, L.W, L.H, ICE, S.still ? Math.min(alpha, a / 150) : alpha);
}

/**
 * The clock is stuck in a block of ice, with snow on top, icicles and snowflakes.
 * box: the middle and size of its figures. `room` is how far the icicles may hang, `deep` how thick the snow is.
 */
export function icyClock(g, S, now, { x, y, w, h, room, deep = 0.85 }) {
  const part = cold(S, now);
  if (part <= 0) return;
  const grow = S.still ? 1 : S.frozen ? out3(part) : part;
  const alpha = S.still || !S.frozen ? part : 1;
  const left = x - w / 2;
  const u = h / 40;
  // Everything is drawn twice: first a little bigger in blue, then in its own colour.
  const block = (more, colour) => g.line(left + h * 0.3, y, x + w / 2 - h * 0.3, y, (h + more) * grow, colour, alpha);
  const icicles = (more, colour) => [[0.10, 0.62], [0.21, 1], [0.32, 0.5]].forEach(([at, long]) => {
    const X = left + w * at;
    for (let i = 0; i <= 8; i++) g.circle(X, y + h * 0.42 + room * long * grow * i / 8, (4.6 * (1 - i / 8) + 0.5) * u + more, colour, alpha);
  });
  const v = deep * grow;
  const top = y - h * 0.42 * grow;
  const snow = (more, colour) => {
    g.line(left + h * 0.3, top, x + w / 2 - h * 0.3, top, 7 * v + more * 2, colour, alpha);
    [[0.13, 5], [0.25, 7], [0.38, 5], [0.56, 7.5], [0.7, 5.5], [0.84, 6.5]]
      .forEach(([at, r]) => g.circle(left + w * at, top, r * v + more, colour, alpha));
  };
  if (room) icicles(1.5, ICE_LINE);
  block(3, ICE_LINE);
  snow(1.5, ICE_LINE);
  if (room) icicles(0, '#A5DFF3');
  block(0, '#E4F7FD');
  snow(0, WHITE);
  if (room) [[14, -6, 9], [31, 10, 6], [11, 20, 6]].forEach(([dx, dy, r], i) => {
    const turn = i + (S.still ? 0 : now / 2600);
    snowflake(g, left - dx * u, y + dy * u, r * grow, turn, 4.5, WHITE, alpha);
    snowflake(g, left - dx * u, y + dy * u, r * grow, turn, 2, ICE_LINE, alpha);
  });
}

const UNDER = {
  // The flakes stay behind: anything lying on the marbles makes them unclear.
  freeze(g, L, S, e, a, x, y) {
    if (S.still) return;
    const u = clamp(a / 800);
    if (u >= 1) return;
    const rand = random(19);
    for (let i = 0; i < 9; i++) {                  // flakes that fly out and drift down
      const t = (i + rand()) / 9 * 2 * Math.PI;
      const far = L.p * (1.2 + 1.9 * rand()) * out3(u);
      snowflake(g, x + Math.cos(t) * far, y + Math.sin(t) * far + L.p * 0.9 * u * u,
        L.p * (0.13 + 0.10 * rand()) * (1 - u ** 3), t + u * 2, 2.5, ICE_LINE, 1 - u ** 3);
    }
  },
  bomb(g, L, S, e, a, x, y) {
    const { p } = L;
    const r = p * (S.still ? 1.6 : 0.6 + 1.5 * out3(a / 240));
    const alpha = fade(a, 120, 380);
    g.circle(x, y, r + 9 * alpha, WHITE, alpha);
    g.circle(x, y, r, FLAT[e.c], alpha);
  },
  lightning(g, L, S, e, a, x) {
    const alpha = fade(a, 160, 420);
    const { p } = L;
    g.rect(x - p * 0.62, 0, p * 1.24, L.H, WHITE, alpha);
    g.rect(x - p * 0.5, 0, p, L.H, FLAT[e.c], alpha);
  },
  colorbomb(g, L, S, e, a, x, y) {
    if (S.still) return;
    const u = clamp(a / 420);
    if (u < 1) g.arc(x, y, L.p * 7 * out3(u), L.p * 0.7 * (1 - u), 0, Math.PI, FLAT[e.c], 1 - u);
  },
  boom(g, L, S, e, a, x, y) {
    const r = L.p * (S.still ? 3 : 0.6 + 6.5 * out3(a / 420));
    const alpha = fade(a, 160, 620);
    g.circle(x, y, r + 16, WARN, alpha);
    g.circle(x, y, r, FLAT[0], alpha);             // light enough to read the score and time on it
  },
};

// ── In front of the marbles ──────────────────────────────────────────────────

/** A jagged line from the top of the board to the bottom, new every 90 ms. */
function bolt(L, a, x) {
  const rand = random(5 + Math.floor(a / 90));
  const n = 11;
  return Array.from({ length: n + 1 }, (_, i) => [
    x + (i % 2 ? 1 : -1) * L.p * (0.10 + 0.24 * rand()),
    L.y - L.p * 0.1 + (ROWS + 0.2) * L.p * i / n,
  ]);
}

const OVER = {
  bomb(g, L, S, e, a, x, y) {
    const { p } = L;
    if (a < 110) g.circle(x, y, p * (S.still ? 1.1 : 0.5 + 0.8 * out3(a / 110)), WHITE, 0.95 * fade(a, 50, 110));
    if (S.still) return;
    const u = clamp((a - 30) / 330);
    if (u <= 0 || u >= 1) return;
    g.arc(x, y, p * (0.7 + 1.7 * out3(u)), 12 * (1 - u), 0, Math.PI, INK, 1);
    for (let i = 0; i < 10; i++) {                 // sharp pieces, flying out
      const t = (i + 0.3) / 10 * 2 * Math.PI;
      const far = p * (0.9 + 1.9 * out3(u));
      const long = p * 0.42 * (1 - u);
      g.line(x + Math.cos(t) * far, y + Math.sin(t) * far, x + Math.cos(t) * (far + long), y + Math.sin(t) * (far + long), 6 * (1 - u), INK);
    }
  },
  lightning(g, L, S, e, a, x) {
    const alpha = S.still ? fade(a, 150, 350) : 1;
    const thin = S.still ? 1 : fade(a, 170, 330);
    if (alpha <= 0 || thin <= 0) return;
    const points = bolt(L, S.still ? 0 : a, x);
    const reach = S.still ? points.length : Math.ceil(clamp(a / 80) * points.length); // it strikes from above
    const draw = (width, colour) => {
      for (let i = 1; i < reach; i++) g.line(...points[i - 1], ...points[i], width * thin, colour, alpha);
      [3, 6, 9].forEach((i) => {                   // short branches
        if (i >= reach) return;
        const side = i % 2 ? 1 : -1;
        g.line(...points[i], points[i][0] + side * L.p * 0.55, points[i][1] + L.p * 0.42, width * 0.6 * thin, colour, alpha);
      });
    };
    draw(17, INK);
    draw(9, '#FFE27A');
    draw(4, WHITE);
  },
  freeze(g, L, S, e, a, x, y) {
    if (S.still) return;
    const big = [L.p * (0.4 + 1.6 * out3(a / 260)), a / 1400]; // wider than the points that cover its middle
    snowflake(g, x, y, ...big, 13, WHITE, fade(a, 180, 360));
    snowflake(g, x, y, ...big, 6, ICE_LINE, fade(a, 180, 360));
  },
  multiplier(g, L, S, e, a, x, y) {
    const u = clamp(a / 300);
    if (u < 1) [-0.32, 0.32].forEach(dx => g.arc(x + dx * L.p, y, L.p * (S.still ? 0.8 : 0.4 + 0.8 * out3(u)), 7 * (1 - u), 0, Math.PI, MAIN[e.c], 1 - u));
  },
  colorbomb(g, L, S, e, a, x, y) {
    e.cells.forEach(({ row, col, at }) => {        // a ray to each marble of its colour
      const hit = Math.max(1, (at - e.at) * e.k);  // when it arrives
      const X = L.x + (col + 0.5) * L.p;
      const Y = L.y + (row + 0.5) * L.p;
      const go = S.still ? 1 : clamp(a / hit);
      const back = S.still ? 0 : smooth((a - hit) / 160);
      const alpha = S.still ? fade(a, 150, 350) : 1;
      if (back < 1 && alpha > 0) {
        const ray = (width, colour) => g.line(x + (X - x) * back, y + (Y - y) * back, x + (X - x) * go, y + (Y - y) * go, width, colour, alpha);
        ray(9, WHITE);
        ray(5, MAIN[e.c]);
      }
      const u = clamp((a - hit) / 300);
      if (!S.still && u > 0 && u < 1) g.arc(X, Y, L.p * (0.3 + 0.5 * out3(u)), 6 * (1 - u), 0, Math.PI, MAIN[e.c], 1);
    });
  },
  // Made safe: the ring opens, its beads fly off, and a tick says so.
  tbomb(g, L, S, e, a, x, y) {
    const u = clamp(a / 420);
    for (let i = 0; i < 8 && u < 1 && !S.still; i++) {
      const t = i * Math.PI / 4;
      const far = L.p * (0.45 + 1.1 * out3(u));
      g.circle(x + Math.cos(t) * far, y + Math.sin(t) * far, 6 * (1 - u * u), INK);
    }
    const alpha = fade(a, 400, 560);
    const grow = S.still ? 1 : out3(a / 180);
    const Y = y - L.p * 0.95;                      // above the points
    const r = L.p * 0.5 * grow;
    [[15, WHITE], [8, MAIN[2]]].forEach(([width, colour]) => [[-0.45, 0.02, -0.12, 0.36], [-0.12, 0.36, 0.48, -0.34]]
      .forEach(([a1, b1, a2, b2]) => g.line(x + a1 * r, Y + b1 * r, x + a2 * r, Y + b2 * r, width * grow, colour, alpha)));
  },
  wild(g, L, S, e, a, x, y) {
    const u = clamp(a / 420);
    if (u >= 1) return;
    for (let i = 0; i < 12; i++) {
      const t = (i + 0.5) / 12 * 2 * Math.PI;
      const far = L.p * (i % 2 ? 1.9 : 1.2) * (S.still ? 1 : out3(u));
      const r = L.p * 0.16 * (S.still ? 1 : 1 - u ** 3);
      const alpha = S.still ? 1 - u : 1;
      g.circle(x + Math.cos(t) * far, y + Math.sin(t) * far, r + 2.5, WHITE, alpha);
      g.circle(x + Math.cos(t) * far, y + Math.sin(t) * far, r, MAIN[i % 5], alpha);
    }
  },
  boom(g, L, S, e, a, x, y) {
    if (a < 130) g.circle(x, y, L.p * (S.still ? 1.2 : 0.5 + 1.6 * out3(a / 130)), WHITE, fade(a, 60, 130));
    const u = clamp(a / 520);
    if (S.still || u >= 1) return;
    g.arc(x, y, L.p * (0.8 + 5 * out3(u)), 18 * (1 - u), 0, Math.PI, WARN, 1);
    const v = clamp(a / 360);                      // the pieces are gone before they look like marks on the marbles
    const rand = random(41);
    for (let i = 0; i < 12 && v < 1; i++) {
      const t = (i + rand()) / 12 * 2 * Math.PI;
      const far = L.p * (1.5 + 3.5 * rand()) * out3(v);
      const r = L.p * (0.08 + 0.12 * rand()) * (1 - v ** 3);
      const Y = y + Math.sin(t) * far;
      // Only over the marbles: on the buttons and figures they would look like part of them.
      if (Y > L.y + r && Y < L.y + ROWS * L.p - r) g.circle(x + Math.cos(t) * far, Y, r, i % 3 ? INK : WARN);
    }
  },
};

// ── The timed bomb ───────────────────────────────────────────────────────────

/** How much bigger a timed bomb is just after each second. */
export const jump = (q, now, still) => {
  const a = q.tick == null ? 1 : clamp((now - q.tick) / TICK_MS);
  return still ? 0 : (q.n < 4 ? 0.16 : 0.09) * (1 - out3(a));
};

/**
 * What makes it a danger and not a gift: a dark shell with spikes around the
 * marble, and the time it has left burning down on the shell. The colour stays
 * in the middle, because that is what the player must match. Red from 3.
 */
export function shell(g, { x, y, r, n }, frozen = false) {
  const colour = frozen ? FROZEN : n < 4 ? WARN : INK;
  const spikes = (more, c) => {
    for (let i = 0; i < 8; i++) {
      const dx = Math.cos((i + 0.5) * Math.PI / 4) * r;
      const dy = Math.sin((i + 0.5) * Math.PI / 4) * r;
      [[1.02, 0.34], [1.13, 0.2], [1.24, 0.08]]     // each part thinner: a sharp point
        .forEach(([to, width]) => g.line(x + dx * 0.95, y + dy * 0.95, x + dx * to, y + dy * to, r * (width + more), c));
    }
  };
  spikes(0.14, PAPER);                              // a pale edge, to stand out from dark marbles
  g.arc(x, y, r * 0.9, r * 0.42, 0, Math.PI, PAPER);
  spikes(0, colour);
  g.arc(x, y, r * 0.89, r * 0.29, 0, Math.PI, colour);
  const left = clamp(n / BOMB_SECONDS) * Math.PI;   // it burns down from the top
  g.arc(x, y, r * 0.89, r * 0.07, -Math.PI / 2 - left + Math.PI * 2, left, frozen || n < 4 ? WHITE : FLAT[3]);
}

/** Rings that close in on a timed bomb when it arrives, and one that leaves it at each of its last seconds. */
export function alarm(g, L, q, now, still) {
  const ring = (r, width, alpha) => {
    g.arc(q.x, q.y, r, width + 5, 0, Math.PI, WHITE, alpha);
    g.arc(q.x, q.y, r, width, 0, Math.PI, WARN, alpha);
  };
  const a = q.alarm == null ? ALARM_MS : now - q.alarm;
  if (a < ALARM_MS && still) ring(L.p * 0.85, 6, fade(a, ALARM_MS - 200, ALARM_MS));
  else {
    [0, 220].forEach((wait) => {
      const u = (a - wait) / 560;
      if (u > 0 && u < 1) ring(L.p * (0.62 + 3 * (1 - out3(u))), 7, clamp(u * 6) * fade(u, 0.85, 1));
    });
  }
  const v = q.tick == null || q.n > 3 ? 1 : (now - q.tick) / TICK_MS;
  if (!still && v < 1) ring(L.p * (0.6 + 0.5 * out3(v)), 5 * (1 - v), 1 - v);
}

const each = (table, g, L, S, now) => S.effects.forEach((e) => {
  const a = now - e.t;
  if (a >= 0) table[e.type]?.(g, L, S, e, a, ...place(L, e));
});
export const under = (g, L, S, now) => each(UNDER, g, L, S, now);
export const over = (g, L, S, now) => each(OVER, g, L, S, now);

/** x2: its marble grows, then flies to the score it doubles. */
export function flyingDouble(g, L, S, now, ground, score) {
  if (S.still) return;
  S.effects.forEach((e) => {
    const a = now - e.t;
    if (e.type !== 'multiplier' || a < 0 || a >= 620) return;
    const [x0, y0] = place(L, e);
    const u = smooth((a - 200) / 420);
    const x = x0 + (score.x - x0) * u;
    const y = y0 + (score.y - y0) * u - L.p * 0.8 * out3(a / 200) * (1 - u);
    const r = L.p * RADIUS * (0.6 + 0.6 * out3(a / 200)) * (1 - 0.55 * u);
    g.shadow(x, y, r);
    g.marbles([{ x, y, r, c: e.c, u: 5, m: roll(REST, u * 2, 0) }], ground);
  });
}
