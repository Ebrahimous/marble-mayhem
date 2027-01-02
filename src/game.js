/**
 * game.js: game state and rules for a move, with no React in it.
 * createInitialState() makes a new game, gameReducer() applies every action.
 */

import {
  COLS,
  CHAIN_BONUS, MAIN_ROW,
  BALL_TYPES_5, BALL_TYPES_6,
  BALL_ADD_COUNT,
} from './constants';

import {
  createInitialBoard,
  createFullBoard,
  cloneBoard,
  withFreshIds,
  slideColumnUp,
  slideColumnDown,
  slideColumnUpWrap,
  slideColumnDownWrap,
  slideMainRowLeft,
  slideMainRowRight,
  isBoardFull,
  settleBoard,
  resolveMatchesRelax,
  addPenaltyBall,
  addRandomBalls,
  setBallTypes,
  getAIMove,
} from './engine';

import { BURST_EVERY, BURST_MARBLES, scoreCombo, BURST_SECONDS } from './combo';
import { DAILY_MOVES, luckOf } from './daily';
import { JAR, addMove, choose, isFinished, leftOf, newPaintings, pour } from './paintings';
import { colourOf } from './look';
import { rand, withRandom } from './random';

// ── Power-ups of TIME BLAST ───────────────────────────────────────────────────

const FREEZE_SECONDS = 5;
const DOUBLE_SECONDS = 8;
export const BOMB_SECONDS = 12;
export const BOOM_COST = 10; // seconds a timed bomb takes when it goes off

// Bombs, lightning and colour bombs are earned with matches of 4 and 5. These
// turn up by themselves, each as often as its number says.
const ARRIVAL_SECONDS = 12;
const ARRIVALS = [['freeze', 35], ['tbomb', 25], ['wild', 22], ['multiplier', 18]];

function pickArrival(allowTimedBomb) {
  const list = ARRIVALS.filter(([type]) => allowTimedBomb || type !== 'tbomb');
  let roll = rand() * list.reduce((sum, [, weight]) => sum + weight, 0);
  return (list.find(([, weight]) => (roll -= weight) < 0) ?? list[0])[0];
}

// ── Initial state ─────────────────────────────────────────────────────────────

// Modes that share Zen Mode's board mechanics: the board starts (and
// stays) completely full, column slides wrap top↔bottom, and matches are
// refilled in place from the top of the column (resolveMatchesRelax)
// instead of the usual gravity + main-row top-up / auto ball-add timer.
export function usesRelaxMechanics(mode) {
  return mode === 'relax' || mode === 'solo-time' || mode === 'mayhem' || mode === 'daily' || mode === 'paint';
}

/** Modes in which matches of 4 and 5 leave a power-up, and a burst a wild marble. */
const earnsPowerUps = mode => mode === 'mayhem' || mode === 'daily' || mode === 'paint';

/** From this level on, the new marbles of RELAX come in six colours. */
export const SIXTH_COLOUR_LEVEL = 10;

// XP required to complete level N in Zen mode — grows ~40% per level.
export function zenXPForLevel(level) {
  return Math.floor(20 * Math.pow(1.4, level - 1));
}

/** The marbles and power-ups of a save (see keepBoard in daily.js). */
function restoreBoard(save) {
  const board = withFreshIds(save.board);
  const powerUps = {};
  save.powerUps.forEach(({ row, col, ...powerUp }) => { powerUps[board[row][col].id] = powerUp; });
  return { board, powerUps };
}

/** A Daily Challenge from its first move, or from a save (see dailySave). earlier: the game before, when it is played again. */
function createDaily(day, save, earlier) {
  setBallTypes(BALL_TYPES_5);
  const { board, powerUps } = save ? restoreBoard(save) : { board: withRandom(luckOf(day, 0), createFullBoard), powerUps: {} };
  const attempt = save?.attempt ?? (earlier?.attempt ?? 0) + 1;
  const best = save?.best ?? earlier?.best // the best finished game of the day: { score, trail, attempt }
    ?? (save?.movesLeft === 0 ? { score: save.score, trail: save.trail, attempt } : null);
  return {
    attempt, best,
    mode: 'daily', ballCount: 5, boards: [board], day, powerUps,
    movesLeft: save?.movesLeft ?? DAILY_MOVES,
    trail: save?.trail ?? [],            // for each move the colour that matched, or null
    scores: [save?.score ?? 0], combos: [save?.combo ?? 0], comboBank: save?.bank ?? 0, comboOver: null,
    gameOver: save?.movesLeft === 0,
    freezeLeft: 0, multiplierLeft: 0,
    winner: null, message: '', lastMatch: null, aiTick: 0, ballAddTick: 0, selectedCol: 0, paused: false, timeLeft: null,
  };
}

/** resumeData: a saved RELAX game, { day, save } for the Daily Challenge, or what readPaintings gives. */
export function createInitialState(mode, ballCount = 5, resumeData = null) {
  if (mode === 'daily') return createDaily(resumeData.day, resumeData.save);
  setBallTypes(ballCount === 6 ? BALL_TYPES_6 : BALL_TYPES_5);
  const isSolo = mode === 'solo-time' || mode === 'solo-normal' || mode === 'relax' || mode === 'mayhem' || mode === 'paint';

  // Build the board(s) first so we can read the actual ball IDs for Mayhem seeding.
  const boards = usesRelaxMechanics(mode)
    ? [createFullBoard()]
    : isSolo ? [createInitialBoard()] : [createInitialBoard(), createInitialBoard()];

  const base = {
    mode,
    ballCount,
    boards,
    scores:      isSolo ? [0] : [0, 0],
    combos:      isSolo ? [0] : [0, 0],
    gameOver:    false,
    winner:      null,
    message:     '',
    lastMatch:   null,
    aiTick:      0,
    ballAddTick: 0,   // bumped each time the auto ball-add timer fires (solo)
    selectedCol: 0,   // keyboard-selected column on P1's board
    paused:      false,
    timeLeft:    (mode === 'solo-time' || mode === 'mayhem') ? 60 : null,
  };

  if (usesRelaxMechanics(mode)) {
    base.comboBank = 0;    // extra points the running combo has earned so far
    base.comboOver = null; // { id, count, extra }: the last combo that ended
  }

  if (mode === 'mayhem') {
    // Seed the board with 0–3 random power-ups (freeze or bomb only — no
    // tbomb at start, so the player isn't immediately under threat).
    const allIds = [];
    boards[0].forEach(row => row.forEach(ball => { if (ball) allIds.push(ball.id); }));
    const count = Math.floor(rand() * 4); // 0, 1, 2, or 3
    const picked = allIds.sort(() => rand() - 0.5).slice(0, count);
    const startPowerUps = {};
    picked.forEach(id => {
      startPowerUps[id] = { type: rand() < 0.5 ? 'freeze' : 'bomb', timer: null };
    });
    base.powerUps = startPowerUps;
    base.freezeLeft = 0;
    base.arrivesIn = ARRIVAL_SECONDS; // counted in ticks, so a pause does not start it again
    base.multiplierLeft = 0;    // seconds remaining on the 2× score power-up
    base.boom = null;           // { id, ball, row, col }: the last timed bomb that went off
  }

  if (mode === 'paint') {
    const { board, powerUps, ...painting } = resumeData ?? newPaintings();
    Object.assign(base, { painting, powerUps: {}, freezeLeft: 0, multiplierLeft: 0 });
    if (board) {
      const kept = restoreBoard({ board, powerUps });
      base.boards = [kept.board];
      base.powerUps = kept.powerUps;
    }
  }

  if (mode === 'relax') {
    if (resumeData) {
      // Restore board + progress from a previous session
      base.boards        = [withFreshIds(resumeData.board)];
      base.scores        = [resumeData.score ?? 0];
      base.zenXP         = resumeData.zenXP ?? 0;
      base.zenLevel      = resumeData.zenLevel ?? 1;
      base.zenXPRequired = resumeData.zenXPRequired ?? zenXPForLevel(1);
      if (base.zenLevel >= SIXTH_COLOUR_LEVEL) base.ballCount = 6;
    } else {
      base.zenXP         = 0;
      base.zenLevel      = 1;
      base.zenXPRequired = zenXPForLevel(1); // 20
    }
  }

  return base;
}

// Monotonically increasing id for each match-clear "event" (a slide/spawn
// or auto ball-add that clears at least one ball). Used to give each
// floating score popup a unique key so it animates even when the gain
// value happens to repeat.
let matchSeqCounter = 0;
let comboOverCounter = 0;

/** Close the running combo, if there is one, and pay its bank into the score. */
function endCombo(state) {
  const count = state.combos[0];
  if (!usesRelaxMechanics(state.mode) || count === 0) return state;
  return {
    ...state,
    scores: [state.scores[0] + state.comboBank],
    combos: [0],
    comboBank: 0,
    comboOver: { id: ++comboOverCounter, count, extra: state.comboBank },
  };
}

/**
 * The reward for a burst: one marble of the new board is wild. Never in the match
 * row, where it could finish a match that nobody made.
 */
function addWild(board, powerUps) {
  const free = board.flatMap((cells, row) => (row === MAIN_ROW ? [] : cells))
    .filter(ball => ball && ball.type !== 'wild' && !powerUps[ball.id]);
  if (free.length === 0) return { board, powerUps };
  const { id } = free[Math.floor(rand() * free.length)];
  return {
    board: board.map(cells => cells.map(ball => (ball?.id === id ? { ...ball, type: 'wild' } : ball))),
    powerUps: { ...powerUps, [id]: { type: 'wild', timer: null } },
  };
}

/** A full paint jar makes one marble a colour bomb, of the colour the picture needs most. Not in the match row. */
function addFromJar(board, powerUps, painting) {
  const free = board.flatMap((cells, row) => (row === MAIN_ROW ? [] : cells))
    .filter(ball => ball && ball.type !== 'wild' && !powerUps[ball.id]);
  const need = ball => leftOf(painting, colourOf(ball.type));
  const most = Math.max(...free.map(need));
  const best = free.filter(ball => need(ball) === most);
  if (best.length === 0) return { powerUps, painting };
  const { id, type } = best[Math.floor(rand() * best.length)];
  return {
    powerUps: { ...powerUps, [id]: { type: 'colorbomb', timer: null, targetColor: type } },
    painting: { ...painting, jar: painting.jar - JAR, mix: painting.mix.slice(JAR) },
  };
}

// ── Shared move logic ─────────────────────────────────────────────────────────

function applySlide(state, playerIdx, slidedBoard) {
  const boards   = state.boards.map(b => cloneBoard(b));
  const scores   = [...state.scores];
  const combos   = [...(state.combos ?? boards.map(() => 0))];
  let gameOver   = false;
  let winner     = null;
  let message    = '';
  let lastMatch  = state.lastMatch;

  // Resolve matches, top up the main row, and keep settling until stable
  // (catches chain matches formed by newly-spawned balls). Zen Mode uses
  // its own resolver — the board is always full, so cleared balls are
  // replaced by a fresh ball dropping in from the top of the column instead
  // of the usual gravity + main-row top-up.
  const earns = earnsPowerUps(state.mode);
  const { board: settled, cleared, chains, rawScore, sizes, steps: matchSteps = [], powerUps: left } =
    usesRelaxMechanics(state.mode) ? resolveMatchesRelax(slidedBoard, state.powerUps, earns, BURST_EVERY - (combos[playerIdx] % BURST_EVERY)) : settleBoard(slidedBoard);
  boards[playerIdx] = settled;

  // The full-board modes score with a timed combo instead, once power-ups have
  // had their turn (see below).
  const timedCombo = usesRelaxMechanics(state.mode);
  if (timedCombo) {
    // Nothing to do yet.
  } else if (cleared > 0) {
    // Consecutive matching moves build a combo streak (resets on a move
    // that clears nothing); each combo step adds +25% score, capped at
    // +100% from combo 5 onward.
    combos[playerIdx] = (combos[playerIdx] ?? 0) + 1;
    const combo = combos[playerIdx];
    const multiplier = 1 + Math.min(combo - 1, 4) * 0.25;

    // rawScore already accounts for match-size (3/4/5) scaling — see
    // resolveMatches() / MATCH_SIZE_BONUS in constants.js.
    const rawGain = rawScore + (chains > 1 ? (chains - 1) * CHAIN_BONUS : 0);
    const gain = Math.round(rawGain * multiplier);
    scores[playerIdx] += gain;

    const comboTxt = combo > 1 ? ` ×${combo} COMBO` : '';
    message = chains > 1 ? `${chains}× CHAIN! +${gain}${comboTxt}` : `+${gain}${comboTxt}`;

    // Drive the floating score popup shown over the matched balls — see
    // useBallAnimations()'s `popups` handling. maxSize (3/4/5) and chains
    // pick the "big match" / "chain" celebration styling.
    lastMatch = {
      id: ++matchSeqCounter,
      player: playerIdx,
      gain,
      chains,
      combo,
      maxSize: sizes.length ? Math.max(...sizes) : 0,
    };

    // One penalty ball per chain-round (head-to-head modes only)
    if (boards.length > 1) {
      const opponent = 1 - playerIdx;
      for (let i = 0; i < chains && !gameOver; i++) {
        const { board: penBoard, gameOver: lost } = addPenaltyBall(boards[opponent]);
        boards[opponent] = penBoard;
        if (lost) { gameOver = true; winner = playerIdx; }
      }
    }
  } else {
    // A move that clears nothing breaks that player's combo streak.
    combos[playerIdx] = 0;
  }

  // Solo "Challenge" mode ends once the board is completely full — stuck
  if (state.mode === 'solo-normal' && isBoardFull(boards[playerIdx])) {
    gameOver = true;
  }

  // Bombs, lightning and colour bombs have already cleared their marbles (see
  // resolveMatchesRelax). What is left to do is what freeze and x2 change.
  let powerUps = left ?? {};
  let freezeLeft = state.freezeLeft ?? 0;
  let multiplierLeft = state.multiplierLeft ?? 0;
  matchSteps.forEach(step => step.effects?.forEach(({ type }) => {
    if (type === 'freeze') freezeLeft += FREEZE_SECONDS;
    if (type === 'multiplier') multiplierLeft = DOUBLE_SECONDS;
  }));

  // ── Timed combo ─────────────────────────────────────────────────────────────
  // Score every step in the order it happened. A move without a match leaves
  // the combo alone: only time ends it (COMBO_END).
  let comboBank = state.comboBank ?? 0;
  let steps = [];
  let { timeLeft } = state;
  if (timedCombo && cleared > 0) {
    const double = (state.multiplierLeft ?? 0) > 0 ? 2 : 1;
    const scored = scoreCombo(
      matchSteps.map((step, i) => ({ ...step, chain: i + 1, points: step.points + (i > 0 ? CHAIN_BONUS : 0) })),
      combos[playerIdx], comboBank, double, state.mode === 'relax',
    );
    ({ steps, bank: comboBank } = scored);
    scores[playerIdx] += scored.gain;
    combos[playerIdx] = scored.combo;
    message = `+${scored.gain}`;
    const maxSize = Math.max(...sizes);
    lastMatch = {
      id: ++matchSeqCounter,
      player: playerIdx,
      gain: scored.gain,
      chains,
      combo: scored.combo,
      maxSize,
      bursts: scored.bursts,
    };
    if (state.mode === 'mayhem') timeLeft += scored.bursts * BURST_SECONDS;
    for (let i = 0; i < scored.bursts && earns; i++) {
      ({ board: boards[playerIdx], powerUps } = addWild(boards[playerIdx], powerUps));
    }
  }

  // Paintings: what was cleared becomes paint.
  let painting = state.mode === 'paint' ? addMove(state.painting) : null;
  let result = null; // of a finished picture, for stats.js
  if (state.mode === 'paint' && steps.length) {
    ({ painting, steps, result } = pour(painting, steps));
    if (painting.jar >= JAR && !isFinished(painting)) ({ powerUps, painting } = addFromJar(boards[playerIdx], powerUps, painting));
  }

  // Zen Mode: accumulate XP from cleared balls; level up when bar fills.
  let zenXP         = state.zenXP         ?? 0;
  let zenLevel      = state.zenLevel      ?? 1;
  let zenXPRequired = state.zenXPRequired ?? zenXPForLevel(1);
  if (state.mode === 'relax' && cleared > 0) {
    zenXP += cleared + (chains > 1 ? (chains - 1) * 2 : 0)
      + steps.reduce((sum, step) => sum + step.burst * BURST_MARBLES, 0);
    while (zenXP >= zenXPRequired) {
      zenXP        -= zenXPRequired;
      zenLevel      += 1;
      zenXPRequired  = zenXPForLevel(zenLevel);
    }
  }

  // How the move looked, step by step, for the screen to play back. The boards
  // and scores above are already final; nothing here feeds back into the rules.
  const playback = usesRelaxMechanics(state.mode) ? {
    base: state.boards[playerIdx],
    slid: slidedBoard,
    powerUps: state.powerUps ?? {},
    freezeLeft: state.freezeLeft ?? 0,
    multiplierLeft: state.multiplierLeft ?? 0,
    combo: state.combos[playerIdx], // before the move; each step has its own
    steps,
  } : null;

  const next = {
    ...state,
    playback,
    boards,
    scores,
    combos,
    gameOver,
    winner,
    message,
    lastMatch,
    ...(timedCombo && { comboBank, timeLeft }),
    aiTick: playerIdx === 1 ? state.aiTick + 1 : state.aiTick,
    ...(earns && { powerUps, freezeLeft, multiplierLeft }),
    ...(state.mode === 'paint' && { painting, result }),
    ...(state.mode === 'relax'  && { zenXP, zenLevel, zenXPRequired, ballCount: zenLevel >= SIXTH_COLOUR_LEVEL ? 6 : state.ballCount }),
  };
  if (state.mode !== 'daily') return next;

  // The Daily Challenge counts moves: one without a match ends the combo.
  const movesLeft = state.movesLeft - 1;
  const after = { ...next, movesLeft, trail: [...state.trail, steps[0]?.match.type ?? null], gameOver: movesLeft === 0 };
  const done = cleared === 0 || movesLeft === 0 ? endCombo(after) : after;
  if (movesLeft > 0 || done.scores[0] <= (done.best?.score ?? -1)) return done;
  return { ...done, best: { score: done.scores[0], trail: done.trail, attempt: done.attempt } };
}

// ── Reducer ───────────────────────────────────────────────────────────────────

export function gameReducer(state, action) {
  if (state.mode !== 'daily') return reduce(state, action);
  if (action.type === 'RESET') { // the same marbles again, or those of a new day
    const day = action.day ?? state.day;
    if (day !== state.day) return createDaily(day);
    return state.trail.length ? createDaily(day, null, state) : state;
  }
  return withRandom(luckOf(state.day, state.trail.length + 1), () => reduce(state, action));
}

function reduce(state, action) {
  setBallTypes(state.ballCount === 6 ? BALL_TYPES_6 : BALL_TYPES_5); // another game may have run meanwhile
  if (state.gameOver && action.type !== 'RESET' && action.type !== 'CLEAR_MESSAGE') {
    return state;
  }
  if (state.mode === 'paint' && isFinished(state.painting) && /_SLIDE$/.test(action.type)) return state;

  switch (action.type) {

    case 'COL_SLIDE': {
      if (state.paused) return state;
      const { player, col, dir } = action;
      if (state.mode === 'ai' && player === 1) return state;
      // Zen Mode/Time Attack: the board is always full, so a column slide wraps
      // the end ball around to the other side instead of shifting into empty
      // space (same idea as the main row's left/right wrap).
      const slideFns = usesRelaxMechanics(state.mode)
        ? { up: slideColumnUpWrap, down: slideColumnDownWrap }
        : { up: slideColumnUp, down: slideColumnDown };
      const { board, moved } = slideFns[dir](state.boards[player], col);
      if (!moved) return state;
      return applySlide(state, player, board);
    }

    case 'ROW_SLIDE': {
      if (state.paused) return state;
      const { player, dir } = action;
      if (state.mode === 'ai' && player === 1) return state;
      const board = (dir === 'left' ? slideMainRowLeft : slideMainRowRight)(state.boards[player]);
      return applySlide(state, player, board);
    }

    case 'AUTO_BALL_ADD': {
      // Global solo-mode timer: every BALL_ADD_INTERVAL ms, BALL_ADD_COUNT
      // balls drop into random columns regardless of player input. Any
      // matches this triggers still score (with match-size scaling +
      // chain bonus), but don't affect the player's combo streak since
      // the player didn't make a move.
      if (state.paused) return state;
      const boards = state.boards.map(b => cloneBoard(b));
      const { board: settled, chains, rawScore, sizes } = settleBoard(addRandomBalls(boards[0], BALL_ADD_COUNT));
      boards[0] = settled;

      const scores = [...state.scores];
      let message = state.message;
      let lastMatch = state.lastMatch;
      if (rawScore > 0) {
        const gain = rawScore + (chains > 1 ? (chains - 1) * CHAIN_BONUS : 0);
        scores[0] += gain;
        message = chains > 1 ? `${chains}× CHAIN! +${gain}` : `+${gain}`;
        lastMatch = {
          id: ++matchSeqCounter,
          player: 0,
          gain,
          chains,
          combo: 0,
          maxSize: sizes.length ? Math.max(...sizes) : 0,
        };
      }

      let gameOver = state.gameOver;
      if (state.mode === 'solo-normal' && isBoardFull(boards[0])) gameOver = true;

      return { ...state, boards, scores, message, lastMatch, gameOver, ballAddTick: state.ballAddTick + 1 };
    }

    case 'AI_MOVE': {
      if (state.mode !== 'ai' || state.paused) return state;
      const move = getAIMove(state.boards[1]);
      let board;
      if (move.type === 'col') {
        const { board: b, moved } = (move.dir === 'up' ? slideColumnUp : slideColumnDown)(
          state.boards[1], move.col
        );
        if (!moved) return { ...state, aiTick: state.aiTick + 1 };
        board = b;
      } else {
        board = (move.dir === 'left' ? slideMainRowLeft : slideMainRowRight)(state.boards[1]);
      }
      return applySlide(state, 1, board);
    }

    case 'SELECT_COL':
      if (state.paused) return state;
      return {
        ...state,
        selectedCol: Math.max(0, Math.min(COLS - 1, state.selectedCol + action.delta)),
      };

    case 'TOGGLE_PAUSE':
      return { ...state, paused: !state.paused };

    case 'SET_PAUSED':
      return { ...state, paused: action.value };

    // The combo ran out of time. `match` is the match the time was measured
    // from, so a late timer can never end a combo that has just grown.
    case 'COMBO_END':
      if (state.paused || action.match !== state.lastMatch?.id) return state;
      return endCombo(state);

    case 'TICK': {
      if (state.paused || state.timeLeft == null) return state;

      if (state.mode === 'mayhem') {
        const wasFrozen = (state.freezeLeft ?? 0) > 0; // the clock and the bomb stand still
        const freezeLeft = Math.max(0, (state.freezeLeft ?? 0) - 1);
        const multiplierLeft = Math.max(0, (state.multiplierLeft ?? 0) - 1);
        let timeLeft = wasFrozen ? state.timeLeft : Math.max(0, state.timeLeft - 1);
        let { boom, comboBank } = state;
        const powerUps = { ...state.powerUps };
        for (const [id, pu] of Object.entries(state.powerUps)) {
          if (pu.type !== 'tbomb' || wasFrozen) continue;
          if (pu.timer > 1) { powerUps[id] = { ...pu, timer: pu.timer - 1 }; continue; }
          // It goes off: its marble is ordinary again, but time and the unpaid
          // points of the combo are gone.
          delete powerUps[id];
          timeLeft = Math.max(0, timeLeft - BOOM_COST);
          comboBank = 0;
          const row = state.boards[0].findIndex(cells => cells.some(ball => String(ball?.id) === id));
          const col = state.boards[0][row]?.findIndex(ball => String(ball?.id) === id) ?? 0;
          boom = { id: (state.boom?.id ?? 0) + 1, ball: id, row, col };
        }

        const gameOver = timeLeft === 0;
        const next = { ...state, timeLeft, freezeLeft, multiplierLeft, powerUps, boom, comboBank, gameOver };
        const after = gameOver || boom !== state.boom ? endCombo(next) : next;
        return state.arrivesIn > 1
          ? { ...after, arrivesIn: state.arrivesIn - 1 }
          : gameReducer({ ...after, arrivesIn: ARRIVAL_SECONDS }, { type: 'SPAWN_POWERUP' });
      }

      const timeLeft = Math.max(0, state.timeLeft - 1);
      return timeLeft === 0
        ? endCombo({ ...state, timeLeft, gameOver: true })
        : { ...state, timeLeft };
    }

    case 'SPAWN_POWERUP': {
      if (state.mode !== 'mayhem' || state.paused || state.gameOver) return state;
      const board = state.boards[0];
      const existing = new Set(Object.keys(state.powerUps));
      const candidates = [];
      board.forEach(row => row.forEach(ball => {
        if (ball && !existing.has(String(ball.id))) candidates.push(ball.id);
      }));
      if (candidates.length === 0) return state;
      const id = candidates[Math.floor(rand() * candidates.length)];
      // Never two timed bombs at once, nor one that could not go off in time.
      const type = pickArrival(state.timeLeft > BOMB_SECONDS
        && !Object.values(state.powerUps).some(p => p.type === 'tbomb'));

      // Never in the match row, where it could finish a match nobody made.
      if (type === 'wild') {
        const wild = addWild(board, state.powerUps);
        return { ...state, boards: [wild.board], powerUps: wild.powerUps };
      }

      return {
        ...state,
        powerUps: {
          ...state.powerUps,
          [id]: { type, timer: type === 'tbomb' ? BOMB_SECONDS : null },
        },
      };
    }

    // Paintings: go on with picture n, or paint it again. The marbles stay as they are.
    case 'PAINT': {
      const painting = choose(state.painting, action.n, action.fresh);
      return { ...endCombo(state), painting, result: null, paused: false, playback: null, lastMatch: null, comboOver: null };
    }

    case 'CLEAR_MESSAGE':
      return { ...state, message: '' };

    case 'RESET':
      return createInitialState(state.mode); // five colours again

    default:
      return state;
  }
}
