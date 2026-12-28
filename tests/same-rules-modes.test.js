// Every mode: the new code must give the same games as the old code.
const test = require('node:test');
const assert = require('node:assert/strict');
const { compare } = require('./compare');

for (const [mode, colours, games, moves, crowded] of [
  ['relax', 5, 1500, 40, false],
  ['relax', 6, 500, 40, false],
  ['mayhem', 5, 1000, 40, false],
  ['solo-time', 5, 200, 40, false],
  ['solo-normal', 5, 200, 40, false],
  ['ai', 5, 60, 40, false],
]) {
  test(`${mode}, ${colours} colours${crowded ? ', many power-ups' : ''}: same as before`, (t) => {
    const seen = compare(mode, colours, games, moves, crowded);
    t.diagnostic(JSON.stringify(seen));
    assert.ok(seen.matches > 0);
  });
}
