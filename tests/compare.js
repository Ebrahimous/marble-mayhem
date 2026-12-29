// For the same-rules test.
// Plays the same seeded games with the old code and the new code and checks
// that every board is identical after every move. Scores and combos
// are compared only in the modes that did not get the timed combo; combo.test.js
// checks the new scoring.
const assert = require('node:assert/strict');
const { current, before, seeded, withSeed } = require('./load');

const now = current();
const old = before();

// Moves come from their own generator, so they never disturb the game's.
function randomAction(rand, mode) {
  const x = rand();
  if (mode === 'solo-normal' && x < 0.1) return { type: 'AUTO_BALL_ADD' };
  if (mode === 'ai' && x < 0.3) return { type: 'AI_MOVE' };
  if (x > 0.98) return { type: 'SPAWN_WAVE', player: 0 };
  if (x > 0.7) return { type: 'ROW_SLIDE', player: 0, dir: rand() < 0.5 ? 'left' : 'right' };
  return { type: 'COL_SLIDE', player: 0, col: Math.floor(rand() * 5), dir: rand() < 0.5 ? 'up' : 'down' };
}

const strip = ({ playback, ...state }) => {
  if (!now.usesRelaxMechanics(state.mode)) return state;
  const { scores, combos, comboBank, comboOver, message, lastMatch, ...rest } = state;
  return { ...rest, matched: lastMatch && { chains: lastMatch.chains, maxSize: lastMatch.maxSize } };
};

function compare(mode, ballCount, games, moves) {
  const seen = { moves: 0, matches: 0, chains: 0 };
  for (let seed = 1; seed <= games; seed++) {
    const play = game => {
      const rand = seeded(seed * 7919);
      return withSeed(seed, () => {
        // Ids and match numbers count up for the life of the module, and both
        // versions have made the same number so far.
        let state = game.createInitialState(mode, ballCount);
        const log = [strip(state)];
        let last = state.lastMatch;
        for (let i = 0; i < moves; i++) {
          state = game.gameReducer(state, randomAction(rand, mode));
          // End every combo at once, so no burst adds a wild marble to the board.
          if (game === now) state = now.gameReducer(state, { type: 'COMBO_END', match: state.lastMatch?.id });
          log.push(strip(state));
          if (game === now && state.lastMatch !== last) {
            last = state.lastMatch;
            seen.matches++;
            if (last.chains > 1) seen.chains++;
          }
        }
        return log;
      });
    };
    const a = play(old);
    const b = play(now);
    assert.deepEqual(b, a, `${mode}, ${ballCount} colours, seed ${seed}`);
    seen.moves += moves;
  }
  return seen;
}

module.exports = { compare };
