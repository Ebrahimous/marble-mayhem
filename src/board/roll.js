/**
 * roll.js: rolling marbles. A marble's 3x3 matrix turns screen directions into
 * its own. One cell of travel is exactly a third of a turn.
 */
export const STEP   = 2 * Math.PI / 3;
export const RADIUS = 1 / STEP; // in cells

export function mul(a, b) {
  const r = new Array(9);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  }
  return r;
}
export const rotX = (t) => { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; };
export const rotY = (t) => { const c = Math.cos(t), s = Math.sin(t); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
export const rotZ = (t) => { const c = Math.cos(t), s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; };

export const REST = mul(rotX(0.62), mul(rotY(0.42), rotZ(0.3)));

/** Roll by dx, dy cells. */
export function roll(m, dx, dy) {
  if (dy) m = mul(m, rotX(dy * STEP));
  if (dx) m = mul(m, rotY(-dx * STEP));
  return m;
}
/** The pose which, rolled by dx, dy, gives m. */
export function unroll(m, dx, dy) {
  if (dx) m = mul(m, rotY(dx * STEP));
  if (dy) m = mul(m, rotX(-dy * STEP));
  return m;
}
/** Small seeded random numbers, so drawing never disturbs the game's own. */
export function random(seed) {
  let s = seed;
  return () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
/** A marble that has already rolled about. */
export function pose(rand) {
  let m = REST;
  for (let i = 0; i < 8; i++) {
    const across = rand() < 0.35;
    const d = rand() < 0.5 ? 1 : -1;
    m = roll(m, across ? d : 0, across ? 0 : d);
  }
  return m;
}
