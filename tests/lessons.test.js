// Each lesson of "How to play" must really show what its words say.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { current, withSeed } = require('./load');

const game = current();
const { LESSONS, MODES, POWER_UPS, POWER_UP_HEADS, lessonMove, lessonState } = require(path.join(__dirname, '../src/lessons.js'));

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

test('the lessons show a column, the row, a chain, a combo, a burst, and what a 4 and a 5 leave', () => {
  const seen = LESSONS.map(({ games }) => games.map(play));
  assert.deepEqual(seen[0][0].map(s => s.match.size), [3]);
  assert.deepEqual(seen[1][0].map(s => s.match.size), [3]);
  assert.deepEqual(seen[2][0].map(s => s.match.size), [3, 3]);
  assert.ok(seen[3][0].length >= 4 && seen[3][0].every(s => !s.burst), 'the combo lesson stops before the burst');
  assert.deepEqual(seen[4][0].map(s => [s.combo, s.burst]), [[6, 0], [7, 0], [8, 1]]);
  assert.deepEqual([seen[5][0][0], seen[5][1][0]].map(s => [s.match.size, s.powerUps[s.made].type === 'colorbomb']), [[4, false], [5, true]]);
  assert.equal(POWER_UPS.length, 7);
  assert.ok(Object.keys(POWER_UP_HEADS).every(type => POWER_UPS.some(([name]) => name === type)));
});

test('the numbers in the words are those of the rules', () => {
  const { DAILY } = require(path.join(__dirname, '../src/lessons.js'));
  const { BURST_EVERY, BURST_SECONDS, comboWindow } = require(path.join(__dirname, '../src/combo.js'));
  const { DAILY_MOVES } = require(path.join(__dirname, '../src/daily.js'));
  const text = Object.fromEntries([...MODES, DAILY, ...POWER_UPS, ...LESSONS.map(l => [l.title, l.text])]);
  const says = (name, words) => assert.ok(text[name].includes(words), `${name}: ${words}`);
  says('Burst the board', `Every ${BURST_EVERY}th`);
  says('Burst the board', `${BURST_SECONDS} seconds`);
  says('Timed', `waits ${comboWindow('mayhem') / 1000} seconds`);
  says('Relax', `waits ${comboWindow('relax') / 1000} seconds`);
  says('Relax', `From level ${game.SIXTH_COLOUR_LEVEL} `);
  says('Relax', `from level ${require(path.join(__dirname, '../src/boards.js')).MIN_LEVEL} `);
  says('Daily', `${DAILY_MOVES} moves`);
  says('tbomb', `lose ${game.BOOM_COST} seconds`);
  const start = game.createInitialState('mayhem');
  says('Timed', `${start.timeLeft / 60} minute`);
  says('Timed', `every ${start.arrivesIn} seconds`);
});

// One fixed game: left to chance, about 1 in 100 has too few matches to bring in a teal marble.
test('a lesson does not change the colours of a six-colour game behind it', () => withSeed(1, () => {
  let s = game.createInitialState('relax', 6);
  play(LESSONS[3].games[0]);
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    s = game.gameReducer(s, lessonMove(s.boards[0]) ?? { type: 'COL_SLIDE', player: 0, col: i % 5, dir: 'up' });
    s.playback.steps.forEach(step => step.entered.forEach(b => seen.add(b.type)));
  }
  assert.ok(seen.has('teal'));
}));
