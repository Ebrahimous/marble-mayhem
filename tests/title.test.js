// The opening of the menu: it must end on the still title, in time.
const test = require('node:test');
const assert = require('node:assert/strict');
require('./load.js');
const { OPENING_MS, blotAt, openingAt } = require('../src/board/title.js');

test('the opening is short and ends on the still title', () => {
  assert.ok(OPENING_MS < 900);
  assert.deepEqual(openingAt(0), { fall: 1, bounce: 0, splash: 0 });
  assert.deepEqual(openingAt(1), { fall: 0, bounce: 0, splash: 1 });
});

test('the paint waits for the marble, and nothing jumps', () => {
  let before = openingAt(0);
  for (let i = 1; i <= 1000; i++) {
    const now = openingAt(i / 1000);
    if (now.splash > 0) assert.equal(now.fall, 0);
    ['fall', 'bounce', 'splash'].forEach(k => assert.ok(Math.abs(now[k] - before[k]) < 0.01, `${k} at ${i}`));
    before = now;
  }
});

test('the blot arrives where it stays', () => {
  const near = blotAt(0.99999);
  const still = blotAt(1);
  ['x', 'rx', 'ry'].forEach(k => assert.ok(Math.abs(near[k] - still[k]) < 0.1, k));
  ['runs', 'drops'].forEach(k => near.shape[k].forEach((one, i) => one.forEach((v, j) => assert.ok(Math.abs(v - still.shape[k][i][j]) < 0.001))));
});
