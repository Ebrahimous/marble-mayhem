// Plays the same seeded games with the old code and the new code and checks
// that every board, score, combo and power-up is identical after every move.
const test = require('node:test');
const assert = require('node:assert/strict');
const { current, before, seeded, withSeed } = require('./load');

const now = current();
const old = before();

const POWERUPS = ['freeze', 'bomb', 'tbomb', 'lightning', 'multiplier', 'colorbomb', 'wild'];

// Moves come from their own generator, so they never disturb the game's.
function randomAction(rand, mode) {
  const x = rand();
  if (mode === 'mayhem' && x < 0.12) return { type: 'SPAWN_POWERUP' };
  if (mode === 'mayhem' && x < 0.16) return { type: 'TICK' };
  if (mode === 'solo-normal' && x < 0.1) return { type: 'AUTO_BALL_ADD' };
  if (mode === 'ai' && x < 0.3) return { type: 'AI_MOVE' };
  if (x > 0.98) return { type: 'SPAWN_WAVE', player: 0 };
  if (x > 0.7) return { type: 'ROW_SLIDE', player: 0, dir: rand() < 0.5 ? 'left' : 'right' };
  return { type: 'COL_SLIDE', player: 0, col: Math.floor(rand() * 5), dir: rand() < 0.5 ? 'up' : 'down' };
}

// Fill the board with power-ups far more often than the real game does, so
// bombs setting off other power-ups are covered well.
function addPowerUps(state, rand) {
  const powerUps = {};
  let boards = state.boards;
  boards[0].forEach(row => row.forEach(ball => {
    if (rand() > 0.25) return;
    const type = POWERUPS[Math.floor(rand() * POWERUPS.length)];
    powerUps[ball.id] = {
      type, timer: type === 'tbomb' ? 8 : null,
      ...(type === 'colorbomb' && { targetColor: ball.type }),
    };
  }));
  boards = boards.map(b => b.map(row => row.map(ball =>
    powerUps[ball.id]?.type === 'wild' ? { ...ball, type: 'wild' } : ball)));
  return { ...state, boards, powerUps };
}

const strip = ({ playback, ...rest }) => rest;

function compare(mode, ballCount, games, moves, crowded) {
  const seen = { moves: 0, matches: 0, chains: 0, blasts: 0 };
  for (let seed = 1; seed <= games; seed++) {
    const play = game => {
      const rand = seeded(seed * 7919);
      return withSeed(seed, () => {
        // Ids and match numbers count up for the life of the module, and both
        // versions have made the same number so far.
        let state = game.createInitialState(mode, ballCount);
        const log = [strip(state)];
        for (let i = 0; i < moves; i++) {
          if (crowded && i % 5 === 0) state = addPowerUps(state, rand);
          state = game.gameReducer(state, randomAction(rand, mode));
          log.push(strip(state));
        }
        return log;
      });
    };
    const a = play(old);
    const b = play(now);
    assert.deepEqual(b, a, `${mode}, ${ballCount} colours, seed ${seed}`);
    b.forEach((s, i) => {
      if (!i) return;
      seen.moves++;
      if (s.lastMatch && s.lastMatch !== b[i - 1].lastMatch) {
        seen.matches++;
        if (s.lastMatch.chains > 1) seen.chains++;
      }
      if (s.lastBombBlast && s.lastBombBlast !== b[i - 1].lastBombBlast) seen.blasts++;
    });
  }
  return seen;
}

for (const [mode, colours, games, moves, crowded] of [
  ['relax', 5, 1500, 40, false],
  ['relax', 6, 500, 40, false],
  ['mayhem', 5, 1000, 40, false],
  ['mayhem', 5, 1500, 40, true],
  ['mayhem', 6, 500, 40, true],
  ['solo-time', 5, 200, 40, false],
  ['solo-normal', 5, 200, 40, false],
  ['ai', 5, 60, 40, false],
]) {
  test(`${mode}, ${colours} colours${crowded ? ', many power-ups' : ''}: same as before`, (t) => {
    const seen = compare(mode, colours, games, moves, crowded);
    t.diagnostic(JSON.stringify(seen));
    assert.ok(seen.matches > 0);
  });
}
