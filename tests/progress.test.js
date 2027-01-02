// What an account keeps, and what wins when two devices differ.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./load');

const { KEYS, NONE, clean, hasProgress, isSame, merge } = require('../src/progress.js');
const { newPaintings, pictureOf } = require('../src/paintings.js');

const board = Array.from({ length: 9 }, () => Array.from({ length: 5 }, () => ({ type: 'red' })));
const relax = score => JSON.stringify({ board, score, zenLevel: 2 });
const painted = (room, marbles = 0) => {
  const save = { ...newPaintings(), room, n: (room - 1) * 6 + 1 };
  while (save.themes.length < room) save.themes.push(save.themes[0]);
  if (marbles) save.areas = { [save.n]: pictureOf(save, save.n).areas.map((a, i) => (i ? 0 : marbles)) };
  return JSON.stringify(save);
};
const of = parts => clean(parts);

test('a damaged or missing save counts as none', () => {
  for (const bad of [null, undefined, {}, { paintings: '{', relaxGame: '{"board":[]}', relaxBest: -4, timedBest: 'x', relaxCombo: 1.5 }, { paintings: 7, relaxGame: {} }, { relaxGame: 'x'.repeat(200000) }]) {
    assert.deepEqual(clean(bad), NONE);
  }
  assert.ok(!hasProgress(NONE) && !hasProgress({ ...NONE, relaxReset: 5 }) && hasProgress(of({ timedBest: '1' })));
  assert.equal(of({ timedBest: '900' }).timedBest, 900); // the device keeps numbers as text
});

test('the further paintings and the higher scores win, from either side', () => {
  const a = of({ paintings: painted(2), relaxGame: relax(50), relaxBest: 900, relaxCombo: 3, timedBest: 10 });
  const b = of({ paintings: painted(1, 2), relaxGame: relax(70), relaxBest: 80, relaxCombo: 9, timedBest: 20 });
  const both = { ...a, relaxGame: b.relaxGame, relaxCombo: 9, timedBest: 20 };
  assert.deepEqual(merge(a, b), both);
  assert.deepEqual(merge(b, a), both);
  assert.equal(merge(of({ paintings: painted(1, 1) }), of({ paintings: painted(1, 3) })).paintings, painted(1, 3));
});

test('paintings from before everybody began again do not come back, and the rest stays', () => {
  const { round, ...first } = JSON.parse(painted(9));
  const old = { paintings: JSON.stringify(first), relaxBest: 900, timedBest: 10, name: 'Sara' };
  const fresh = of({ paintings: painted(1, 2) });
  for (const both of [merge(fresh, of(old)), merge(of(old), fresh)]) {
    assert.deepEqual([both.paintings, both.relaxBest, both.timedBest, both.name], [fresh.paintings, 900, 10, 'Sara']);
  }
});

test('a better frame from either device is kept', () => {
  const withFrames = frames => JSON.stringify({ ...JSON.parse(painted(2)), frames });
  const [a, b] = [of({ paintings: withFrames({ 1: 2, 2: 1 }) }), of({ paintings: withFrames({ 2: 2 }) })];
  for (const both of [merge(a, b), merge(b, a)]) {
    assert.deepEqual(JSON.parse(both.paintings).frames, { 1: 2, 2: 2 });
    assert.ok(isSame(merge(both, a), both) && isSame(merge(both, b), both));
  }
});

test('nothing is lost to an empty device, and merging again changes nothing', () => {
  const a = of({ paintings: painted(3), relaxGame: relax(5), relaxBest: 5, relaxCombo: 2, relaxReset: 7, timedBest: 3 });
  assert.deepEqual(merge(NONE, a), a);
  assert.deepEqual(merge(a, NONE), { ...a });
  assert.ok(isSame(merge(merge(a, NONE), a), a));
});

test('a reset of Relax holds on every device, and touches nothing else', () => {
  const old = of({ paintings: painted(2), relaxGame: relax(5000), relaxBest: 5000, relaxCombo: 12, timedBest: 30 });
  const reset = of({ relaxReset: 1000, relaxGame: relax(10), relaxBest: 10 });
  for (const both of [merge(old, reset), merge(reset, old)]) {
    assert.deepEqual(both, { ...old, relaxGame: relax(10), relaxBest: 10, relaxCombo: 0, relaxReset: 1000 });
  }
});

test('the newest name wins, and devices with old names agree on one', () => {
  const [old, fresh] = [of({ name: 'Sara', nameAt: 5 }), of({ name: 'Sara B', nameAt: '9' })];
  assert.equal(merge(old, fresh).name, 'Sara B');
  assert.deepEqual(merge(fresh, old), fresh);
  const [a, b] = [of({ name: 'Omar' }), of({ name: 'Lina' })]; // from before the accounts
  const account = merge(a, NONE);
  assert.equal(account.name, 'Omar');
  assert.ok(isSame(merge(b, account), account) && isSame(merge(account, b), account));
  assert.ok(hasProgress(a) && !hasProgress(of({ nameAt: 5 })) && of({ name: 'x'.repeat(21) }).name === '');
});

test('the database rules know every part of a save', () => {
  const rules = fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8');
  const names = [...rules.match(/function isSave[\s\S]*?hasOnly\(\[(.*?)\]\)/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  assert.deepEqual(names.sort(), ['version', 'updatedAt', ...Object.keys(KEYS)].sort());
});
