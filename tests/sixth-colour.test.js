// RELAX gets harder: from a high level on, the new marbles come in six colours.
const test = require('node:test');
const assert = require('node:assert/strict');
const { current, withSeed } = require('./load');

const game = current();
const LEVEL = game.SIXTH_COLOUR_LEVEL;
const { lessonMove } = require('../src/lessons.js');

/** Plays some moves and returns the end and the colours that came in, before and after the level. */
function play(state, moves) {
  const early = new Set();
  const late = new Set();
  for (let i = 0; i < moves; i++) {
    const seen = state.zenLevel >= LEVEL ? late : early; // the move that reaches it still brings five
    state = game.gameReducer(state, lessonMove(state.boards[0]) ?? { type: 'COL_SLIDE', player: 0, col: i % 5, dir: 'up' });
    state.playback.steps.forEach(step => step.entered.forEach(ball => seen.add(ball.type)));
  }
  return { state, early, late };
}
const nearly = () => {
  const { boards } = game.createInitialState('relax');
  const zenXPRequired = game.zenXPForLevel(LEVEL - 1);
  return { board: boards[0], score: 5, zenLevel: LEVEL - 1, zenXP: zenXPRequired - 30, zenXPRequired };
};

test('the sixth colour comes in at its level, not before', () => withSeed(3, () => {
  const { state, early, late } = play(game.createInitialState('relax', 5, nearly()), 600);
  assert.ok(state.zenLevel >= LEVEL);
  assert.ok(early.size > 0 && !early.has('teal'));
  assert.ok(late.has('teal'));
}));

test('a saved game goes on with its colours, and a new one starts with five', () => withSeed(4, () => {
  const saved = { ...nearly(), zenLevel: LEVEL, zenXPRequired: game.zenXPForLevel(LEVEL) };
  const on = game.createInitialState('relax', 5, saved);
  assert.ok(play(on, 300).late.has('teal'));
  const fresh = game.gameReducer(on, { type: 'RESET' });
  assert.equal(fresh.ballCount, 5);
  assert.equal(fresh.zenLevel, 1);
  assert.ok(!fresh.boards[0].flat().some(ball => ball.type === 'teal'));
}));
