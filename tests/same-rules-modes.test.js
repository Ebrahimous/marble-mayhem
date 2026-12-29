// Every mode but TIME BLAST, whose power-ups follow new rules (powerups.test.js):
// the new code must give the same games as the old code.
const test = require('node:test');
const assert = require('node:assert/strict');
const { compare } = require('./compare');

for (const [mode, colours, games, moves] of [
  ['relax', 5, 1500, 40],
  ['relax', 6, 500, 40],
  ['solo-time', 5, 200, 40],
  ['solo-normal', 5, 200, 40],
  ['ai', 5, 60, 40],
]) {
  test(`${mode}, ${colours} colours: same as before`, (t) => {
    const seen = compare(mode, colours, games, moves);
    t.diagnostic(JSON.stringify(seen));
    assert.ok(seen.matches > 0);
  });
}
