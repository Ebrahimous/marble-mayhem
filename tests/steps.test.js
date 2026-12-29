// The playback steps must tell the true story of a move: start at the slid
// board, end at the final board, and add up to the points that were scored.
const test = require('node:test');
const assert = require('node:assert/strict');
const { current, seeded, withSeed } = require('./load');

const game = current();
const TYPES = ['freeze', 'bomb', 'tbomb', 'lightning', 'multiplier', 'colorbomb', 'wild'];
const ids = board => board.map(row => row.map(ball => ball.id));

// Rebuild the next board from a step's lists alone, without using step.board.
function replay(grid, step) {
  const next = grid.map(row => [...row]);
  step.cleared.forEach(b => { assert.equal(grid[b.row][b.col], b.id); next[b.row][b.col] = null; });
  step.fell.forEach(b => { assert.equal(grid[b.row][b.col], b.id); next[b.row][b.col] = null; });
  [...step.fell.map(b => [b.toRow, b.toCol, b.id]), ...step.entered.map(b => [b.row, b.col, b.id])]
    .forEach(([row, col, id]) => { assert.equal(next[row][col], null); next[row][col] = id; });
  return next;
}

function check(mode, games, crowded) {
  const kinds = {};
  let longest = 0;
  for (let seed = 1; seed <= games; seed++) {
    const rand = seeded(seed * 104729);
    withSeed(seed, () => {
      let state = game.createInitialState(mode, 5);
      for (let i = 0; i < 40; i++) {
        if (crowded && i % 4 === 0) {
          const powerUps = {};
          state.boards[0].flat().forEach(ball => {
            if (rand() > 0.2) return;
            const type = TYPES[Math.floor(rand() * TYPES.length)];
            powerUps[ball.id] = { type, timer: 8, targetColor: ball.type };
            if (type === 'wild') ball.type = 'wild';
          });
          state = { ...state, powerUps, multiplierLeft: rand() < 0.3 ? 5 : 0 };
        }
        const old = state;
        state = game.gameReducer(state, rand() < 0.3
          ? { type: 'ROW_SLIDE', player: 0, dir: rand() < 0.5 ? 'left' : 'right' }
          : { type: 'COL_SLIDE', player: 0, col: Math.floor(rand() * 5), dir: rand() < 0.5 ? 'up' : 'down' });

        const { base, slid, steps } = state.playback;
        assert.equal(base, old.boards[0]);
        let grid = ids(slid);
        steps.forEach(step => {
          grid = replay(grid, step);
          assert.deepEqual(grid, ids(step.board));
          assert.equal(step.cleared.length, step.entered.length);
          assert.ok(step.cleared.length > 0 && Number.isInteger(step.points));
          kinds[step.kind] = (kinds[step.kind] ?? 0) + 1;
          step.effects.forEach(({ type }) => { kinds[type] = (kinds[type] ?? 0) + 1; });
          if (step.made) kinds.made = (kinds.made ?? 0) + 1;
          assert.ok(!step.made || step.board[4].some(ball => ball.id === step.made), 'the reward stays in the row');
        });
        assert.deepEqual(grid, ids(state.boards[0]), 'last step is the final board');
        assert.equal(steps.reduce((sum, step) => sum + step.points, 0), state.scores[0] - old.scores[0]);
        const chains = steps.filter(step => step.chain > 0).length;
        assert.equal(chains, state.lastMatch !== old.lastMatch ? state.lastMatch.chains : 0);
        longest = Math.max(longest, steps.length);
        if (rand() < 0.2) state = game.gameReducer(state, { type: 'COMBO_END', match: state.lastMatch?.id });
      }
    });
  }
  return { ...kinds, longest };
}

test('relax: steps rebuild every move', t => t.diagnostic(JSON.stringify(check('relax', 2000, false))));
test('mayhem with many power-ups: steps rebuild every move', t => {
  const seen = check('mayhem', 2000, true);
  t.diagnostic(JSON.stringify(seen));
  ['match', 'made', ...TYPES].forEach(kind => assert.ok(seen[kind] > 50, kind));
});
