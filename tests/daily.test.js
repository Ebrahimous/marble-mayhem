// The Daily Challenge: the same for everybody, 20 moves, one try, and a combo
// that lasts as long as every move matches.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { current, seeded, withSeed } = require('./load');

const game = current();
const { dayOf, dailySave, readDaily, shareText, isBehind, DAILY_MOVES } = require(path.join(__dirname, '../src/daily.js'));
const start = (day, save) => game.createInitialState('daily', 5, { day, save });
const look = s => JSON.stringify([dailySave(s), s.gameOver]);
const moveOf = r => (r() < 0.3 ? { type: 'ROW_SLIDE', player: 0, dir: r() < 0.5 ? 'left' : 'right' }
  : { type: 'COL_SLIDE', player: 0, col: Math.floor(r() * 5), dir: r() < 0.5 ? 'up' : 'down' });

test('the same moves give everybody the same game, also after a break', () => {
  let ends = 0;
  for (let n = 0; n < 300; n++) {
    const day = dayOf(new Date(2027, 0, 1 + n));
    let a = withSeed(n + 1, () => start(day));
    let b = withSeed(n + 999, () => start(day));
    const r = seeded(n * 77 + 5);
    for (let i = 0; i < DAILY_MOVES; i++) {
      assert.equal(look(a), look(b));
      assert.equal(a.gameOver, false);
      const move = moveOf(r);
      const was = a;
      a = withSeed(i, () => game.gameReducer(a, move));
      b = withSeed(i + 50, () => game.gameReducer(start(day, readDaily(JSON.stringify(dailySave(b)), day)), move));
      const steps = a.playback.steps;
      assert.equal(a.movesLeft, was.movesLeft - 1);
      assert.equal(a.trail.at(-1), steps[0]?.match.type ?? null);
      if (steps.length && a.movesLeft) assert.equal(a.combos[0], was.combos[0] + steps.length);
      else { assert.deepEqual([a.combos[0], a.comboBank], [0, 0]); ends++; }
    }
    assert.equal(look(a), look(b));
    assert.equal(a.gameOver, true);
    ['RESET', 'TICK', 'SPAWN_WAVE'].forEach(type => assert.equal(game.gameReducer(a, { type, player: 0 }), a));
  }
  assert.ok(ends > 300);
});

test('days differ, and a save counts only on its own day', () => {
  const boards = new Set(Array.from({ length: 200 }, (_, n) => look(start(dayOf(new Date(2027, 0, 1 + n)))).slice(20)));
  assert.equal(boards.size, 200);
  const save = JSON.stringify(dailySave(start('2027-01-31')));
  assert.ok(readDaily(save, '2027-01-31'));
  [[save, '2027-02-01'], [null, '2027-01-31'], ['{', '2027-01-31'], ['{"day":"2027-01-31"}', '2027-01-31']]
    .forEach(([text, day]) => assert.equal(readDaily(text, day), null));
});

test('an older game never replaces a newer one', () => {
  const save = (day, movesLeft) => ({ day, movesLeft });
  const behind = (a, b) => isBehind(save(...a), JSON.stringify(save(...b)));
  assert.equal(behind(['2027-01-31', 19], ['2027-01-31', 0]), true);
  assert.equal(behind(['2027-01-31', 3], ['2027-02-01', 20]), true);
  assert.equal(behind(['2027-01-31', 5], ['2027-01-31', 6]), false);
  assert.equal(behind(['2027-02-01', 20], ['2027-01-31', 0]), false);
  assert.equal(isBehind(save('2027-01-31', 20), null), false);
});

test('it does not change the chance of other games', () => {
  const free = () => withSeed(9, () => JSON.stringify(game.createInitialState('relax', 5).boards[0].map(r => r.map(b => b.type))));
  const before = free();
  game.gameReducer(start('2027-01-31'), { type: 'ROW_SLIDE', player: 0, dir: 'left' });
  assert.equal(free(), before);
});

test('the text to share', () => {
  const trail = ['red', null, 'blue', 'green', 'amber', 'purple', ...Array(14).fill(null)];
  assert.equal(shareText({ day: '2027-01-31', score: 1240, trail }, 'https://example.com'),
    'Marble Mayhem Daily, 31 Jan\n1,240 points\n🔴⚪🔵🟢🟡🟣⚪⚪⚪⚪\n⚪⚪⚪⚪⚪⚪⚪⚪⚪⚪\nhttps://example.com');
});
