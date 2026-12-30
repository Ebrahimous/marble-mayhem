// The combo rules: what counts, what it pays, when it bursts and how it ends.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { current, seeded, withSeed } = require('./load');

const game = current();
const { scoreCombo, honourOf, BURST_EVERY, BURST_BONUS, BURST_MARBLES, BURST_POWER_UP } = require(path.join(__dirname, '../src/combo.js'));
const TYPES = ['freeze', 'bomb', 'tbomb', 'lightning', 'multiplier', 'colorbomb', 'wild'];
const match = (points = 30) => ({ kind: 'match', points });
const MAIN_ROW = 4;

test('extra points grow by a quarter for each match, up to double', () => {
  let state = { combo: 0, bank: 0 };
  const banks = [];
  for (let i = 0; i < 7; i++) {
    const next = scoreCombo([match(100)], state.combo, state.bank, 1);
    assert.equal(next.gain, 100, 'the score itself gets the plain points');
    banks.push(next.bank - state.bank);
    state = next;
  }
  assert.deepEqual(banks, [0, 25, 50, 75, 100, 100, 100]);
});

test('a burst pays the bank and the bonus, and the combo goes on', () => {
  const at7 = scoreCombo(Array(BURST_EVERY - 1).fill(match(100)), 0, 0, 1);
  const at8 = scoreCombo([match(100)], at7.combo, at7.bank, 1);
  assert.deepEqual([at8.combo, at8.bank, at8.bursts], [BURST_EVERY, 0, 1]);
  assert.equal(at8.gain, 100 + at7.bank + 100 + BURST_BONUS);
  const at16 = scoreCombo(Array(BURST_EVERY).fill(match(100)), at8.combo, 0, 1);
  assert.equal(at16.steps.at(-1).burst, 2);
});

test('a burst clears the board: 10 for a marble, 50 for a power-up, and an earned reward stays', () => {
  const { engine } = game;
  for (let seed = 1; seed <= 200; seed++) {
    withSeed(seed, () => {
      const board = engine.createFullBoard();
      const size = 3 + (seed % 3);
      board[MAIN_ROW].forEach((ball, col) => { ball.type = col < size ? 'red' : 'blue'; });
      if (size === 3) board[MAIN_ROW][4].type = 'green';
      const powerUps = {
        [board[0][0].id]: { type: 'bomb' }, [board[8][4].id]: { type: 'tbomb', timer: 3 }, [board[4][1].id]: { type: 'freeze' },
      };
      const { steps, powerUps: left, board: after } = engine.resolveMatchesRelax(board, powerUps, true, 1);
      const [step] = steps;
      const prize = size > 3 ? 1 : 0;
      assert.equal(steps.length, 1);
      assert.equal(step.cleared.length, 45 - prize);
      assert.equal(step.swept, (45 - size - 2) * 10 + 2 * BURST_POWER_UP);
      assert.deepEqual(step.effects.map(e => e.type), ['freeze'], 'only the matched one goes off');
      assert.deepEqual(Object.keys(left), prize ? [String(step.made)] : []);
      assert.ok(after.flat().every(ball => ball && (ball.drop || ball.id === step.made)));
      assert.equal(engine.findMatch(after[MAIN_ROW]), null);
    });
  }
  const swept = scoreCombo([{ ...match(30), swept: 420 }], BURST_EVERY - 1, 75, 1);
  assert.equal(swept.gain, 30 + 75 + 30 + BURST_BONUS + 420);
});

test('the x2 power-up doubles match points and extras, not the burst bonus', () => {
  const one = scoreCombo([match(100)], BURST_EVERY - 1, 0, 1).gain;
  const two = scoreCombo([match(100)], BURST_EVERY - 1, 0, 2).gain;
  assert.equal(two - BURST_BONUS, 2 * (one - BURST_BONUS));
});

test('in relax each burst pays 100 more than the last; elsewhere it stays the same', () => {
  const bonuses = (grows) => {
    const { steps } = scoreCombo(Array(104).fill(match(0)), 0, 0, 1, grows);
    return steps.filter(step => step.burst).map(step => step.points);
  };
  assert.deepEqual(bonuses(true), Array.from({ length: 13 }, (_, i) => (i + 1) * BURST_BONUS));
  assert.deepEqual(bonuses(false), Array(13).fill(BURST_BONUS));
});

test('25, 50 and every 100 are celebrated, in relax only', () => {
  const run = grows => scoreCombo(Array(300).fill(match()), 0, 0, 1, grows).steps.filter(step => step.honour).map(step => [step.combo, step.honour]);
  assert.deepEqual(run(true), [[25, 1], [50, 2], [100, 3], [200, 3], [300, 3]]);
  assert.deepEqual(run(false), []);
  assert.equal(honourOf(0), 0);
});

test('a burst in relax fills the level bar, more for each one of the same combo', () => {
  // Marbles counted towards the level in all, whatever the level is now.
  const { zenXPForLevel } = game;
  const total = ({ zenLevel, zenXP }) => {
    let sum = zenXP;
    for (let level = 1; level < zenLevel; level++) sum += zenXPForLevel(level);
    return sum;
  };
  let seen = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const rand = seeded(seed * 7919);
    withSeed(seed, () => {
      const nth = 1 + (seed % 12);
      const start = { ...game.createInitialState('relax', 5), combos: [nth * BURST_EVERY - 1] };
      const move = chooseMove(start.boards[0], rand);
      const next = game.gameReducer(start, move);
      const { steps } = next.playback;
      if (!steps.length) return;
      const cleared = steps.reduce((sum, step) => sum + step.cleared.length, 0);
      const chains = Math.max(...steps.map(step => step.chain));
      const extra = steps.reduce((sum, step) => sum + step.burst, 0) * BURST_MARBLES;
      assert.ok(steps[0].burst === nth);
      assert.equal(total(next) - total(start), cleared + (chains > 1 ? (chains - 1) * 2 : 0) + extra);
      seen++;
    });
  }
  assert.ok(seen > 50);
});

// A fair player: takes a match when one swipe makes it, otherwise moves at random.
const MOVES = [{ type: 'ROW_SLIDE', player: 0, dir: 'left' }, { type: 'ROW_SLIDE', player: 0, dir: 'right' }];
for (let col = 0; col < 5; col++) ['up', 'down'].forEach(dir => MOVES.push({ type: 'COL_SLIDE', player: 0, col, dir }));
function chooseMove(board, rand) {
  const { engine } = game;
  const matches = ({ type, col, dir }) => {
    const slid = type === 'ROW_SLIDE'
      ? (dir === 'left' ? engine.slideMainRowLeft : engine.slideMainRowRight)(board)
      : (dir === 'up' ? engine.slideColumnUpWrap : engine.slideColumnDownWrap)(board, col).board;
    const row = slid[MAIN_ROW].map(ball => ball.type);
    return [0, 1, 2].some(c => row[c] === row[c + 1] && row[c] === row[c + 2]);
  };
  return MOVES.find(matches) ?? MOVES[Math.floor(rand() * MOVES.length)];
}

// Plays real games and keeps the books separately, straight from the rules.
function play(mode, games, crowded) {
  const seen = { matches: 0, bursts: 0, ends: 0, wilds: 0, best: 0 };
  for (let seed = 1; seed <= games; seed++) {
    const rand = seeded(seed * 15485863);
    withSeed(seed, () => {
      let state = game.createInitialState(mode, 5);
      let combo = 0;
      for (let i = 0; i < 60; i++) {
        if (crowded && i % 6 === 0) {
          const powerUps = {};
          state.boards[0].flat().forEach(ball => {
            if (rand() < 0.15) powerUps[ball.id] = { type: TYPES[Math.floor(rand() * 6)], timer: 8, targetColor: ball.type };
          });
          state = { ...state, powerUps, multiplierLeft: rand() < 0.3 ? 5 : 0 };
        }
        const old = state;
        state = game.gameReducer(state, chooseMove(state.boards[0], rand));
        const steps = state.playback.steps;
        const made = steps.filter(s => s.kind === 'match').length;
        const bursts = Math.floor((combo + made) / BURST_EVERY) - Math.floor(combo / BURST_EVERY);
        combo += made;
        assert.equal(state.combos[0], combo, 'a move without a match leaves the combo alone');
        if (!made) assert.deepEqual([state.scores, state.comboBank], [old.scores, old.comboBank]);
        else assert.equal(state.lastMatch.bursts, bursts);
        assert.equal(state.timeLeft, mode === 'mayhem' ? old.timeLeft + 10 * bursts : old.timeLeft, 'a burst gives time in TIME BLAST only');
        assert.ok(state.comboBank >= 0 && Number.isInteger(state.comboBank));
        const wilds = s => s.boards[0].flat().filter(ball => ball.type === 'wild');
        const before = new Set(wilds(old).map(ball => ball.id));
        const arrived = wilds(state).filter(ball => !before.has(ball.id));
        assert.equal(arrived.length, mode === 'mayhem' ? bursts : 0, 'one wild marble for each burst');
        arrived.forEach(({ id }) => {
          assert.equal(state.powerUps[id].type, 'wild');
          assert.ok(state.boards[0][MAIN_ROW].every(ball => ball.id !== id), 'not in the match row');
        });
        seen.matches += made; seen.bursts += bursts; seen.wilds += arrived.length; seen.best = Math.max(seen.best, combo);
        if (combo && rand() < 0.01) { // rarely, so that many combos reach a burst
          const total = state.scores[0] + state.comboBank;
          const stale = { type: 'COMBO_END', match: -1 };
          assert.equal(game.gameReducer(state, stale), state, 'a late timer is ignored');
          state = game.gameReducer(state, { type: 'COMBO_END', match: state.lastMatch.id });
          assert.deepEqual([state.scores[0], state.combos[0], state.comboBank], [total, 0, 0]);
          assert.equal(state.comboOver.count, combo);
          combo = 0; seen.ends++;
        }
      }
    });
  }
  return seen;
}

test('relax: real games follow the rules', t => {
  const seen = play('relax', 400, false);
  t.diagnostic(JSON.stringify(seen));
  assert.ok(seen.bursts > 50 && seen.ends > 50);
});
test('mayhem with many power-ups: real games follow the rules', t => {
  const seen = play('mayhem', 400, true);
  t.diagnostic(JSON.stringify(seen));
  assert.ok(seen.wilds > 50);
});

test('nothing is lost when the game ends during a combo', () => {
  const ready = (mode, extra) => ({ ...game.createInitialState(mode, 5), scores: [500], combos: [4], comboBank: 90, ...extra });
  const time = game.gameReducer(ready('mayhem', { timeLeft: 1, powerUps: {} }), { type: 'TICK' });
  assert.deepEqual([time.gameOver, time.scores[0], time.comboBank], [true, 590, 0]);
  const relax = game.gameReducer(ready('relax'), { type: 'ZEN_END_SESSION' });
  assert.deepEqual([relax.gameOver, relax.scores[0]], [true, 590]);
  assert.equal(game.gameReducer(ready('relax', { paused: true, lastMatch: { id: 5 } }), { type: 'COMBO_END', match: 5 }).combos[0], 4);
});

test('an old RELAX save still opens, with the same score and no running combo', () => {
  const { boards } = game.createInitialState('relax', 5);
  const state = game.createInitialState('relax', 5, { board: boards[0], score: 1234, combos: [6], zenXP: 3, zenLevel: 2, zenXPRequired: 28 });
  assert.deepEqual([state.scores[0], state.combos[0], state.comboBank, state.zenLevel], [1234, 0, 0, 2]);
});
