// The timing plan: right order, right length, and each step quicker than the last.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { current, seeded, withSeed } = require('./load');

const game = current();
const { buildFrames, stepEvent, SLIDE_MS } = require(path.join(__dirname, '../src/playback.js'));

test('frames play every step in order and end on the live board', (t) => {
  const lengths = {};
  for (let seed = 1; seed <= 1500; seed++) {
    const rand = seeded(seed);
    withSeed(seed, () => {
      let state = game.createInitialState('relax', 5);
      for (let i = 0; i < 40; i++) {
        state = game.gameReducer(state, { type: 'COL_SLIDE', player: 0, col: Math.floor(rand() * 5), dir: 'down' });
        const { slid, steps } = state.playback;
        const frames = buildFrames(state.playback);
        if (steps.length === 0) { assert.equal(frames.length, 0); continue; }
        assert.equal(frames.length, 2 + steps.length * 2);
        assert.equal(frames[0].board, slid);
        assert.ok(frames[1].at >= SLIDE_MS, 'the swipe finishes before the first pop');
        assert.equal(frames.at(-1).board, null);
        assert.equal(frames.at(-2).board, null);
        frames.forEach((frame, j) => j && assert.ok(frame.at > frames[j - 1].at));
        const pops = frames.filter(frame => frame.event);
        assert.deepEqual(pops.map(frame => frame.event.n), steps.map((_, n) => n));
        pops.forEach((frame, n) => {
          assert.equal(frame.board.flat().filter(ball => !ball).length, steps[n].cleared.length);
        });
        for (let n = 2; n < pops.length; n++) {
          assert.ok(pops[n].at - pops[n - 1].at < pops[n - 1].at - pops[n - 2].at + 1e-9);
        }
        lengths[steps.length] = Math.round(frames.at(-1).at);
      }
    });
  }
  t.diagnostic(`ms per number of steps: ${JSON.stringify(lengths)}`);
});

test('each pop carries its own combo, and later events get higher ids', () => {
  const step = (kind, combo, burst = 0) => ({
    kind, combo, burst, chain: 1, points: 30, match: { type: 'red', size: 3, middle: 1.5 }, effects: [{ type: 'freeze', row: 4, col: 0 }],
    cleared: [{ id: 7, row: 4, col: 0, by: -1 }, { id: 8, row: 4, col: 1, by: -1 }, { id: 9, row: 4, col: 2, by: -1 }], board: [],
  });
  const playback = { slid: [], steps: [step('match', 7), step('match', 8, 1), step('match', 9)] };
  const events = buildFrames(playback).filter(frame => frame.event)
    .map(({ event }) => stepEvent([event], event.n));
  assert.deepEqual(events.map(e => e.combo), [7, 8, 9]);
  assert.deepEqual(events.map(e => e.label), ['COMBO 7', 'BURST!', 'COMBO 9']);
  assert.deepEqual(events[0].effects.map(e => [e.type, e.at]), [['freeze', 0]]);
  assert.ok(events[1].id > events[0].id);
  const cut = stepEvent(playback.steps, 0);
  assert.deepEqual([cut.gain, cut.count, cut.combo, cut.burst], [90, 9, 9, 1]);
});

test('a match pops the moment the finger has brought it home', () => {
  const ball = (id, type) => ({ id, type });
  const board = Array.from({ length: 9 }, (_, r) => Array.from({ length: 5 }, (__, c) => ball(r * 5 + c + 1, 'red')));
  const step = { kind: 'match', cleared: [{ ...board[4][0], row: 4, col: 0 }], board };
  assert.equal(buildFrames({ slid: board, steps: [step] }, 0)[1].at, 0);
  assert.equal(buildFrames({ slid: board, steps: [step] }, 0.5)[1].at, SLIDE_MS / 2);
  assert.equal(buildFrames({ slid: board, steps: [step] })[1].at, SLIDE_MS);
});
