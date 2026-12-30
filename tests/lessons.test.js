// Each lesson of "How to play" must really show what its words say.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { current, withSeed } = require('./load');

const game = current();
const { LESSONS, POWER_UPS, lessonMove, lessonState } = require(path.join(__dirname, '../src/lessons.js'));

function play(lesson) {
  let s = lessonState(lesson, game.createInitialState);
  assert.equal(game.engine.findMatch(s.boards[0][4]), null, 'no match before the first move');
  const steps = [];
  for (let i = 0; i < lesson.moves; i++) {
    const move = lessonMove(s.boards[0], lesson.only);
    assert.ok(move, `move ${i + 1} matches`);
    s = game.gameReducer(s, move);
    steps.push(...s.playback.steps);
  }
  return steps;
}

test('the lessons show a column, the row, a burst, and what a 4 and a 5 leave', () => {
  const seen = LESSONS.map(({ games }) => games.map(play));
  assert.deepEqual(seen[0][0].map(s => s.match.size), [3]);
  assert.deepEqual(seen[1][0].map(s => s.match.size), [3]);
  assert.equal(seen[2][0].at(-1).burst, 1);
  assert.deepEqual([seen[3][0][0], seen[3][1][0]].map(s => [s.match.size, s.powerUps[s.made].type === 'colorbomb']), [[4, false], [5, true]]);
  assert.equal(POWER_UPS.length, 7);
});

// One fixed game: left to chance, about 1 in 100 has too few matches to bring in a teal marble.
test('a lesson does not change the colours of a HARD game behind it', () => withSeed(1, () => {
  let s = game.createInitialState('relax', 6);
  play(LESSONS[2].games[0]);
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    s = game.gameReducer(s, lessonMove(s.boards[0]) ?? { type: 'COL_SLIDE', player: 0, col: i % 5, dir: 'up' });
    s.playback.steps.forEach(step => step.entered.forEach(b => seen.add(b.type)));
  }
  assert.ok(seen.has('teal'));
}));
