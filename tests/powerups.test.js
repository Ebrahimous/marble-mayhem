// The power-up rules of TIME BLAST: what is earned, what each one clears, when
// it goes off, and what a timed bomb costs.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { current, seeded, withSeed } = require('./load');

const game = current();
const { findMatch, resolveMatchesRelax } = game.engine;
const { ripple, buildFrames } = require(path.join(__dirname, '../src/playback.js'));

const NAMES = { r: 'red', b: 'blue', g: 'green', a: 'amber', p: 'purple', w: 'wild' };
let id = 1e6;
const row = text => [...text].map(c => ({ id: ++id, type: NAMES[c] }));
// No two neighbours alike around the match row, so only the row given can match.
const board = main => ['rbgap', 'gaprb', 'bgapr', 'aprbg', main, 'pgbra', 'bargp', 'grpab', 'apgbr'].map(t => row(t.replace(' ', '')));
const first = (b, powerUps, earn) => withSeed(3, () => resolveMatchesRelax(b, powerUps, earn).steps[0]);
const cells = step => step.cleared.map(c => `${c.row},${c.col}`).sort();

test('a wild marble joins the match that is worth most', () => {
  const find = text => { const m = findMatch(row(text)); return m && [m.from, m.size, m.type]; };
  assert.deepEqual(find('rwbbb'), [1, 4, 'blue']);
  assert.deepEqual(find('bbbwr'), [0, 4, 'blue']);
  assert.deepEqual(find('rrwbb'), [0, 3, 'red']); // both are worth 3: the left one
  assert.deepEqual(find('rwwbg'), [0, 3, 'red']);
  assert.deepEqual(find('wwwww'), [0, 5, null]);
  assert.deepEqual(find('bwbwb'), [0, 5, 'blue']);
  assert.equal(find('rrbbr'), null);
  assert.equal(find('rwbgr'), null);
});

test('without wild marbles, a match is simply 3 or more alike', () => {
  const rand = seeded(11);
  for (let i = 0; i < 20000; i++) {
    const cells5 = row([...'xxxxx'].map(() => 'rbg'[Math.floor(rand() * 3)]).join(''));
    const t = cells5.map(b => b.type);
    const from = [0, 1, 2].find(c => t[c] === t[c + 1] && t[c] === t[c + 2]);
    const found = findMatch(cells5);
    assert.equal(found?.from, from);
    if (found) assert.equal(found.size, t.slice(from).findIndex(x => x !== t[from]) === -1 ? 5 - from : t.slice(from).findIndex(x => x !== t[from]));
  }
});

test('a match of 4 leaves a bomb or lightning in the row, a match of 5 a colour bomb', () => {
  const kinds = new Set();
  const colours = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const step = withSeed(seed, () => resolveMatchesRelax(board('bbbbr'), {}, true).steps[0]);
    assert.ok(step.board[4].slice(0, 4).some(ball => ball.id === step.made));
    kinds.add(step.powerUps[step.made].type);
    colours.add(step.board.flat().find(ball => ball.id === step.made).type);
    assert.equal(step.cleared.length, 3);
    assert.equal(step.points, 60, 'it still pays for 4');
  }
  assert.deepEqual([...kinds].sort(), ['bomb', 'lightning']);
  assert.deepEqual([...colours].sort(), ['amber', 'green', 'purple', 'red'], 'any colour but that of the match');
  const five = first(board('bbbbb'), {}, true);
  const { type } = five.board[4][2];
  assert.notEqual(type, 'blue');
  assert.deepEqual(five.powerUps[five.made], { type: 'colorbomb', timer: null, targetColor: type }, 'it clears the colour it shows');
  assert.equal(five.board[4][2].id, five.made, 'in the middle');
  assert.equal(first(board('bbbrg'), {}, true).made, null);
  assert.equal(first(board('bbbbb'), {}, false).made, null, 'not in RELAX');
});

test('a bomb goes off with its own match, where it stands', () => {
  const b = board('bbbrg');
  const step = first(b, { [b[4][1].id]: { type: 'bomb' } });
  assert.deepEqual(cells(step), ['3,0', '3,1', '3,2', '4,0', '4,1', '4,2', '5,0', '5,1', '5,2']);
  assert.equal(step.points, 90);
  assert.deepEqual(step.effects.map(e => [e.type, e.row, e.col]), [['bomb', 4, 1]]);
});

test('lightning clears its column, a colour bomb its colour', () => {
  const b = board('bbbrg');
  assert.equal(first(b, { [b[4][2].id]: { type: 'lightning' } }).cleared.length, 3 + 8);
  const blues = b.flat().filter(ball => ball.type === 'blue').length;
  const step = first(b, { [b[4][2].id]: { type: 'colorbomb', targetColor: 'blue' } });
  assert.ok(step.cleared.every(ball => ball.type === 'blue') && step.cleared.length === blues);
});

test('power-ups set each other off, and nothing is hit twice', () => {
  const b = board('bbbrg');
  const step = first(b, {
    [b[4][0].id]: { type: 'bomb' }, [b[3][1].id]: { type: 'lightning' },
    [b[0][1].id]: { type: 'bomb' }, [b[8][1].id]: { type: 'freeze' }, [b[7][4].id]: { type: 'freeze' },
  });
  assert.deepEqual(step.effects.map(e => e.type), ['bomb', 'lightning', 'bomb', 'freeze']);
  assert.equal(new Set(cells(step)).size, step.cleared.length);
  assert.deepEqual(Object.keys(step.powerUps), [String(b[7][4].id)], 'the one that was not hit stays');
  const { effects, waits, length } = ripple(step);
  assert.ok(effects[1].at > 0 && effects[2].at >= effects[1].at, 'one after the other');
  assert.ok(Object.values(waits).every(ms => ms >= 0 && ms <= 400) && length <= 490);
  assert.equal(buildFrames({ slid: b, steps: [step] }, 0)[2].at, length);
});

test('a power-up that another one hits goes off too, whatever set it off', () => {
  const b = board('bbbrg');
  const red = b.flat().filter(ball => ball.type === 'red');
  const step = first(b, { [b[4][1].id]: { type: 'colorbomb', targetColor: 'red' }, [b[0][0].id]: { type: 'colorbomb', targetColor: 'green' }, [b.flat().find(ball => ball.type === 'green').id]: { type: 'lightning' } });
  assert.equal(b[0][0].type, 'red');
  assert.ok(red.length > 3);
  assert.deepEqual(step.effects.map(e => e.type), ['colorbomb', 'colorbomb', 'lightning']);
});

test('a reward shows its new colour from the moment it is made', () => {
  const b = board('bbbbb');
  const step = first(b, {}, true);
  const pop = buildFrames({ slid: b, steps: [step] }, 0)[1];
  assert.equal(pop.board[4][2].id, step.made);
  assert.equal(pop.board[4][2].type, step.board[4][2].type);
});

test('a timed bomb costs 10 seconds and the unpaid points, not the game', () => {
  const start = game.createInitialState('mayhem', 5);
  const ball = start.boards[0][2][3];
  const ready = { ...start, timeLeft: 40, scores: [500], combos: [4], comboBank: 90, powerUps: { [ball.id]: { type: 'tbomb', timer: 2 } } };
  const one = game.gameReducer(ready, { type: 'TICK' });
  assert.deepEqual([one.powerUps[ball.id].timer, one.timeLeft, one.boom], [1, 39, null]);
  const two = game.gameReducer(one, { type: 'TICK' });
  assert.deepEqual([two.timeLeft, two.scores[0], two.combos[0], two.comboBank, two.gameOver], [28, 500, 0, 0, false]);
  assert.deepEqual([two.boom.ball, two.boom.row, two.boom.col, Object.keys(two.powerUps).length], [String(ball.id), 2, 3, 0]);
  assert.deepEqual(two.boards, ready.boards);
  const frozen = game.gameReducer({ ...one, freezeLeft: 3 }, { type: 'TICK' });
  assert.deepEqual([frozen.powerUps[ball.id].timer, frozen.timeLeft, frozen.freezeLeft], [1, 39, 2]);
  const late = game.gameReducer({ ...one, timeLeft: 9 }, { type: 'TICK' });
  assert.deepEqual([late.timeLeft, late.gameOver, late.scores[0]], [0, true, 500]);
});

test('a power-up arrives every 12 seconds of play, whatever is paused', () => {
  withSeed(8, () => {
    let state = { ...game.createInitialState('mayhem', 5), powerUps: {} };
    for (let i = 1; i <= 24; i++) {
      if (i % 5 === 0) {
        state = game.gameReducer(state, { type: 'SET_PAUSED', value: true });
        assert.equal(game.gameReducer(state, { type: 'TICK' }), state);
        state = game.gameReducer(state, { type: 'SET_PAUSED', value: false });
      }
      const before = Object.keys(state.powerUps).length;
      state = game.gameReducer(state, { type: 'TICK' });
      const came = Object.keys(state.powerUps).length - before;
      assert.equal(came === 1, i % 12 === 0, `tick ${i}`);
    }
  });
});

test('only freeze, x2, wild and timed bombs arrive by themselves, one timed bomb at a time', () => {
  const seen = {};
  withSeed(5, () => {
    for (let i = 0; i < 400; i++) {
      let state = { ...game.createInitialState('mayhem', 5), powerUps: {}, timeLeft: i % 2 ? 40 : 12 };
      for (let n = 0; n < 6; n++) state = game.gameReducer(state, { type: 'SPAWN_POWERUP' });
      const types = Object.values(state.powerUps).map(p => p.type);
      assert.ok(types.filter(t => t === 'tbomb').length <= (i % 2 ? 1 : 0));
      assert.ok(state.boards[0][4].every(ball => ball.type !== 'wild'), 'never in the match row');
      types.forEach((t) => { seen[t] = (seen[t] ?? 0) + 1; });
    }
  });
  assert.deepEqual(Object.keys(seen).sort(), ['freeze', 'multiplier', 'tbomb', 'wild']);
});
