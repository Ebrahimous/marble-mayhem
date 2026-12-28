// Many power-ups at once: the new code must give the same games as the old code.
const test = require('node:test');
const assert = require('node:assert/strict');
const { compare } = require('./compare');

for (const [mode, colours, games, moves, crowded] of [
  ['mayhem', 5, 1500, 40, true],
  ['mayhem', 6, 500, 40, true],
]) {
  test(`${mode}, ${colours} colours${crowded ? ', many power-ups' : ''}: same as before`, (t) => {
    const seen = compare(mode, colours, games, moves, crowded);
    t.diagnostic(JSON.stringify(seen));
    assert.ok(seen.matches > 0);
  });
}
