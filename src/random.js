/**
 * random.js: where the rules get their chance from. Normally Math.random; the
 * Daily Challenge swaps in a seeded source, so that everybody gets the same marbles.
 */
let source = null;

export const rand = () => (source ? source() : Math.random());

/** Run `work` with another source of chance: a function that gives 0 to 1. */
export function withRandom(next, work) {
  const before = source;
  source = next;
  try { return work(); } finally { source = before; }
}
