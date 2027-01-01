// The guided first game must do what its words say, whatever order the player swipes in.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { current, withSeed } = require('./load');

const game = current();
const { PRACTICE, freeWords, hintMove, practiceState } = require(path.join(__dirname, '../src/lessons.js'));
const { findMatch } = game.engine;
const orders = list => (list.length < 2 ? [list] : list.flatMap((one, i) => orders(list.filter((_, j) => j !== i)).map(rest => [one, ...rest])));

test('each guided step matches with its last move only, in any order', () => {
  const matches = PRACTICE.filter(step => !step.free).map((step) => {
    const sizes = orders(step.moves).map((moves) => {
      let s = practiceState(step, game.createInitialState);
      assert.equal(findMatch(s.boards[0][4]), null, 'no match before the first move');
      moves.forEach((move, i) => {
        s = game.gameReducer(s, move);
        if (i < moves.length - 1) assert.equal(s.playback.steps.length, 0, 'no early match');
      });
      assert.equal(Object.keys(s.powerUps).length, 0);
      return s.playback.steps.map(one => [one.match.type, one.match.size]);
    });
    sizes.forEach(one => assert.deepEqual(one, sizes[0]));
    return sizes[0];
  });
  assert.deepEqual(matches, [[['red', 3]], [['green', 3]], [['red', 3], ['green', 3]]]);
});

test('the first step starts with three in a row outside the middle row', () => {
  const [board] = practiceState(PRACTICE[0], game.createInitialState).boards;
  assert.equal(findMatch(board[3]).size, 3);
});

test('the words fit in two lines', () => {
  const all = PRACTICE.flatMap(step => [step.words, step.done]).filter(Boolean);
  [...all, freeWords(0, 3), freeWords(2, 3)].forEach(words => assert.ok(words.length <= 64, words));
});

test('the free step always has a hint, and following it makes the matches', t => withSeed(7, () => {
  const step = PRACTICE.at(-1);
  let slowest = 0;
  for (let n = 0; n < 500; n++) {
    let s = practiceState(step, game.createInitialState);
    let made = 0;
    for (let i = 0; made < step.matches; i++) {
      assert.ok(i < 12, 'not too many moves');
      const start = performance.now();
      const move = hintMove(s.boards[0]);
      slowest = Math.max(slowest, performance.now() - start);
      assert.ok(move, 'there is a hint');
      s = game.gameReducer(s, move);
      assert.ok(!s.powerUps, 'no power-ups');
      made += s.playback.steps.length;
    }
  }
  t.diagnostic(`slowest hint ${slowest.toFixed(1)} ms`);
}));
