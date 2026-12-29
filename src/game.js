/**
 * game.js: game state and rules for a move, with no React in it.
 * createInitialState() makes a new game, gameReducer() applies every action.
 */

import {
  COLS, ROWS,
  CHAIN_BONUS, SCORE_PER_BALL, MAIN_ROW,
  BALL_TYPES_5, BALL_TYPES_6,
  BALL_ADD_COUNT,
} from './constants';

import {
  createInitialBoard,
  createFullBoard,
  cloneBoard,
  makeBall,
  makeStep,
  withFreshIds,
  applyGravity,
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
  spawnBallWave,
  addRandomBalls,
  setBallTypes,
  getAIMove,
} from './engine';

import { BURST_EVERY, scoreCombo } from './combo';

// ── Initial state ─────────────────────────────────────────────────────────────

// Modes that share Zen Mode's board mechanics: the board starts (and
// stays) completely full, column slides wrap top↔bottom, and matches are
// refilled in place from the top of the column (resolveMatchesRelax)
// instead of the usual gravity + main-row top-up / auto ball-add timer.
export function usesRelaxMechanics(mode) {
  return mode === 'relax' || mode === 'solo-time' || mode === 'mayhem';
}

// XP required to complete level N in Zen mode — grows ~40% per level.
export function zenXPForLevel(level) {
  return Math.floor(20 * Math.pow(1.4, level - 1));
}

export function createInitialState(mode, ballCount = 5, resumeData = null) {
  setBallTypes(ballCount === 6 ? BALL_TYPES_6 : BALL_TYPES_5);
  const isSolo = mode === 'solo-time' || mode === 'solo-normal' || mode === 'relax' || mode === 'mayhem';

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
    const count = Math.floor(Math.random() * 4); // 0, 1, 2, or 3
    const picked = allIds.sort(() => Math.random() - 0.5).slice(0, count);
    const startPowerUps = {};
    picked.forEach(id => {
      startPowerUps[id] = { type: Math.random() < 0.5 ? 'freeze' : 'bomb', timer: null };
    });
    base.powerUps = startPowerUps;
    base.freezeLeft = 0;
    base.multiplierLeft = 0;    // seconds remaining on the 2× score power-up
    base.mayhemOverReason = null;
    base.lastBombBlast    = null; // { id, row, col } — set when a bomb PU fires
    base.lastTbombDefuse  = 0;   // incremented each time a tbomb is defused by a match
  }

  if (mode === 'relax') {
    if (resumeData) {
      // Restore board + progress from a previous session
      base.boards        = [withFreshIds(resumeData.board)];
      base.scores        = [resumeData.score ?? 0];
      base.zenXP         = resumeData.zenXP ?? 0;
      base.zenLevel      = resumeData.zenLevel ?? 1;
      base.zenXPRequired = resumeData.zenXPRequired ?? zenXPForLevel(1);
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
 * The reward for a burst: one ordinary marble becomes wild. Never in the match
 * row, where it could finish a match that nobody made.
 */
function addWild(board, powerUps) {
  const free = board.flatMap((cells, row) => (row === MAIN_ROW ? [] : cells))
    .filter(ball => ball && ball.type !== 'wild' && !powerUps[ball.id]);
  if (free.length === 0) return { board, powerUps };
  const { id } = free[Math.floor(Math.random() * free.length)];
  return {
    board: board.map(cells => cells.map(ball => (ball?.id === id ? { ...ball, type: 'wild' } : ball))),
    powerUps: { ...powerUps, [id]: { type: 'wild', timer: null } },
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
  const { board: settled, cleared, chains, rawScore, sizes, steps: matchSteps = [] } =
    usesRelaxMechanics(state.mode) ? resolveMatchesRelax(slidedBoard) : settleBoard(slidedBoard);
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

  // ── Mayhem power-up effects ───────────────────────────────────────────────────
  // After settling, find which power-up balls were matched (cleared) and apply
  // their effects: freeze the timer, bomb-blast 3×3, or defuse a timed bomb.
  let powerUps = state.powerUps ?? {};
  let freezeLeft = state.freezeLeft ?? 0;
  let multiplierLeft = state.multiplierLeft ?? 0;
  const mayhemOverReason = state.mayhemOverReason ?? null;
  let lastBombBlast    = state.lastBombBlast ?? null;
  let lastTbombDefuse  = state.lastTbombDefuse ?? 0;

  const blastSteps = []; // what bombs, lightning and colour bombs did, in order
  let blastGain = 0; // raw points from bomb blasts, shared out over blastSteps

  if (state.mode === 'mayhem' && Object.keys(powerUps).length > 0) {
    // Record each PU ball's position in the post-slide (pre-settle) board
    const puPos = {};
    slidedBoard.forEach((rowArr, ri) => rowArr.forEach((ball, ci) => {
      if (ball && powerUps[ball.id]) puPos[String(ball.id)] = { row: ri, col: ci };
    }));

    // Which PU balls survived settling?
    const stillAlive = new Set();
    settled.forEach(rowArr => rowArr.forEach(ball => {
      if (ball && powerUps[ball.id]) stillAlive.add(String(ball.id));
    }));

    const newPowerUps = { ...powerUps };
    let blastBoard = boards[playerIdx];

    for (const [idStr, pu] of Object.entries(powerUps)) {
      if (stillAlive.has(idStr) || !puPos[idStr]) continue; // still on board

      delete newPowerUps[idStr]; // consume this power-up

      if (pu.type === 'freeze') {
        freezeLeft += 5; // pause the countdown for 5 s

      } else if (pu.type === 'bomb') {
        const { row: br, col: bc } = puPos[idStr];

        // Queue-based blast — supports chain reactions if a bomb is in the blast area.
        // We accumulate all destroyed cell coords first, then clear at once.
        const blastQueue = [{ row: br, col: bc }];
        const destroyedKeys = new Set(); // "row,col" strings to avoid double-processing
        const centres = []; // every bomb that went off, for the shockwave rings
        const boardBefore = blastBoard;
        const gainBefore = blastGain;

        while (blastQueue.length > 0) {
          const { row: qr, col: qc } = blastQueue.shift();
          // Record position for the visual shockwave ring
          lastBombBlast = { id: (lastBombBlast?.id ?? 0) + 1, row: qr, col: qc };
          centres.push({ row: qr, col: qc });

          for (let r = Math.max(0, qr - 1); r <= Math.min(ROWS - 1, qr + 1); r++) {
            for (let c = Math.max(0, qc - 1); c <= Math.min(COLS - 1, qc + 1); c++) {
              const key = `${r},${c}`;
              if (destroyedKeys.has(key)) continue;
              destroyedKeys.add(key);
              const ball = blastBoard[r][c];
              if (!ball) continue;
              // Every ball destroyed by the blast earns score (combo/×2
              // multipliers are applied to the step — see scoreCombo)
              blastGain += SCORE_PER_BALL;
              // If it's a power-up ball, trigger its effect
              if (newPowerUps[ball.id]) {
                const chainPu = newPowerUps[ball.id];
                delete newPowerUps[ball.id]; // consume it
                if (chainPu.type === 'freeze') {
                  freezeLeft += 5;
                } else if (chainPu.type === 'bomb') {
                  blastQueue.push({ row: r, col: c }); // chain explosion
                } else if (chainPu.type === 'tbomb') {
                  lastTbombDefuse += 1;
                } else if (chainPu.type === 'multiplier') {
                  multiplierLeft = 8; // activate 2× multiplier
                } else if (chainPu.type === 'lightning') {
                  // Clear entire column directly into destroyedKeys
                  for (let lr = 0; lr < ROWS; lr++) {
                    const lKey = `${lr},${c}`;
                    if (!destroyedKeys.has(lKey)) {
                      destroyedKeys.add(lKey);
                      if (blastBoard[lr][c]) { blastGain += SCORE_PER_BALL; }
                    }
                  }
                } else if (chainPu.type === 'colorbomb') {
                  // Destroy all balls of the target color
                  for (let cbR = 0; cbR < ROWS; cbR++) {
                    for (let cbC = 0; cbC < COLS; cbC++) {
                      const cbBall = blastBoard[cbR][cbC];
                      if (cbBall && cbBall.type === chainPu.targetColor) {
                        const cbKey = `${cbR},${cbC}`;
                        if (!destroyedKeys.has(cbKey)) {
                          destroyedKeys.add(cbKey);
                          blastGain += SCORE_PER_BALL;
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }

        // Clear all blast-affected cells at once
        let blasted = blastBoard.map(row => [...row]);
        for (const key of destroyedKeys) {
          const [r, c] = key.split(',').map(Number);
          blasted[r][c] = null;
        }
        blasted = applyGravity(blasted);
        // Refill every null cell with a fresh ball so the board stays packed
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (!blasted[r][c]) {
              const b = makeBall(); b.spawnSide = 'top'; blasted[r][c] = b;
            }
          }
        }
        blastSteps.push(makeStep('bomb', boardBefore, blasted, blastGain - gainBefore, { centres }));
        const { board: blastSettled, rawScore: blastRaw, steps: afterBlast } = resolveMatchesRelax(blasted);
        blastSteps.push(...afterBlast);
        blastBoard = blastSettled;
        blastGain += blastRaw; // bonus from any chain matches formed after blast

      } else if (pu.type === 'tbomb') {
        // Defused! Increment so GameScreen's useEffect can play the triumph sound.
        lastTbombDefuse += 1;

      } else if (pu.type === 'wild') {
        // Wild ball participated in a normal match — no extra effect needed.
        // The match already cleared it along with its run.

      } else if (pu.type === 'lightning') {
        // Clear every ball in the column the lightning ball occupied.
        const { col: lCol } = puPos[idStr];
        let bonus = 0;
        let lightBoard = blastBoard.map(row => [...row]);
        for (let r = 0; r < ROWS; r++) {
          const lBall = lightBoard[r][lCol];
          if (lBall) {
            bonus += SCORE_PER_BALL;
            if (newPowerUps[lBall.id]) {
              const lPu = newPowerUps[lBall.id];
              delete newPowerUps[lBall.id];
              if (lPu.type === 'freeze')      freezeLeft += 5;
              else if (lPu.type === 'multiplier') multiplierLeft = 8;
              else if (lPu.type === 'tbomb')   lastTbombDefuse += 1;
            }
            lightBoard[r][lCol] = null;
          }
        }
        // Gravity collapses the remaining balls, then refill from top
        lightBoard = applyGravity(lightBoard);
        for (let r = 0; r < ROWS; r++) {
          if (!lightBoard[r][lCol]) { const b = makeBall(); b.spawnSide = 'top'; lightBoard[r][lCol] = b; }
        }
        blastSteps.push(makeStep('lightning', blastBoard, lightBoard, bonus, { col: lCol }));
        blastBoard = lightBoard;
        blastGain += bonus;

      } else if (pu.type === 'multiplier') {
        // Activate 8-second 2× score multiplier.
        multiplierLeft = 8;

      } else if (pu.type === 'colorbomb') {
        // Remove every ball on the board that matches the bomb's stored colour.
        const target = pu.targetColor;
        let bonus = 0;
        let cbBoard = blastBoard.map(row =>
          row.map(ball => {
            if (ball && ball.type === target) {
              bonus += SCORE_PER_BALL;
              if (newPowerUps[ball.id]) {
                const cbPu = newPowerUps[ball.id];
                delete newPowerUps[ball.id];
                if (cbPu.type === 'freeze')      freezeLeft += 5;
                else if (cbPu.type === 'multiplier') multiplierLeft = 8;
                else if (cbPu.type === 'tbomb')   lastTbombDefuse += 1;
              }
              return null;
            }
            return ball;
          })
        );
        cbBoard = applyGravity(cbBoard);
        // Refill so the board stays packed
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (!cbBoard[r][c]) { const b = makeBall(); b.spawnSide = 'top'; cbBoard[r][c] = b; }
          }
        }
        // Nothing of that colour may be left by now, and then there is nothing to show.
        if (bonus > 0) blastSteps.push(makeStep('colorbomb', blastBoard, cbBoard, bonus, { target }));
        blastBoard = cbBoard;
        blastGain += bonus;
      }
    }

    // Chained blasts and follow-up matches can remove a power-up ball without
    // passing through the branches above. Drop every power-up whose ball is
    // gone, or an invisible timed bomb keeps counting down and ends the game.
    const onBoard = new Set();
    blastBoard.forEach(rowArr => rowArr.forEach(ball => { if (ball) onBoard.add(String(ball.id)); }));
    for (const [idStr, pu] of Object.entries(newPowerUps)) {
      if (onBoard.has(idStr)) continue;
      delete newPowerUps[idStr];
      if (pu.type === 'freeze')          freezeLeft += 5;
      else if (pu.type === 'multiplier') multiplierLeft = 8;
      else if (pu.type === 'tbomb')      lastTbombDefuse += 1;
    }

    boards[playerIdx] = blastBoard;
    powerUps = newPowerUps;
  }

  // ── Timed combo ─────────────────────────────────────────────────────────────
  // Score every step in the order it happened. A move without a match leaves
  // the combo alone: only time ends it (COMBO_END).
  let comboBank = state.comboBank ?? 0;
  let steps = [];
  if (timedCombo && cleared > 0) {
    const double = (state.multiplierLeft ?? 0) > 0 ? 2 : 1;
    // `chain` counts rounds the way the chain bonus does; it is 0 for power-up
    // steps and the matches they cause, which earn no chain bonus.
    const scored = scoreCombo([
      ...matchSteps.map((step, i) => ({ ...step, chain: i + 1, points: step.points + (i > 0 ? CHAIN_BONUS : 0) })),
      ...blastSteps.map(step => ({ ...step, chain: 0 })),
    ], combos[playerIdx], comboBank, double);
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
      // Good play earns an extra power-up: a chain, a match of 5, or getting
      // halfway to a burst.
      earnsPowerUp: chains > 1 || maxSize >= 5
        || steps.some(step => step.kind === 'match' && step.combo % BURST_EVERY === BURST_EVERY / 2),
    };
    for (let i = 0; i < scored.bursts && state.mode === 'mayhem'; i++) {
      ({ board: boards[playerIdx], powerUps } = addWild(boards[playerIdx], powerUps));
    }
  }

  // Zen Mode: accumulate XP from cleared balls; level up when bar fills.
  let zenXP         = state.zenXP         ?? 0;
  let zenLevel      = state.zenLevel      ?? 1;
  let zenXPRequired = state.zenXPRequired ?? zenXPForLevel(1);
  if (state.mode === 'relax' && cleared > 0) {
    zenXP += cleared + (chains > 1 ? (chains - 1) * 2 : 0);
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

  return {
    ...state,
    playback,
    boards,
    scores,
    combos,
    gameOver,
    winner,
    message,
    lastMatch,
    ...(timedCombo && { comboBank }),
    aiTick: playerIdx === 1 ? state.aiTick + 1 : state.aiTick,
    ...(state.mode === 'mayhem' && { powerUps, freezeLeft, multiplierLeft, mayhemOverReason, lastBombBlast, lastTbombDefuse }),
    ...(state.mode === 'relax'  && { zenXP, zenLevel, zenXPRequired }),
  };
}

// ── Reducer ───────────────────────────────────────────────────────────────────

export function gameReducer(state, action) {
  if (state.gameOver && action.type !== 'RESET' && action.type !== 'CLEAR_MESSAGE') {
    return state;
  }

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

    case 'SPAWN_WAVE': {
      // "Tap to move": tapping the centre of the main row throws a fresh
      // wave of balls onto the board instead of sliding anything.
      if (state.paused) return state;
      const { player } = action;
      if (state.mode === 'ai' && player === 1) return state;
      return applySlide(state, player, spawnBallWave(state.boards[player]));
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

    case 'ZEN_END_SESSION':
      if (state.mode !== 'relax') return state;
      return endCombo({ ...state, gameOver: true, paused: false });

    // The combo ran out of time. `match` is the match the time was measured
    // from, so a late timer can never end a combo that has just grown.
    case 'COMBO_END':
      if (state.paused || action.match !== state.lastMatch?.id) return state;
      return endCombo(state);

    case 'TICK': {
      if (state.paused || state.timeLeft == null) return state;

      if (state.mode === 'mayhem') {
        let freezeLeft = state.freezeLeft ?? 0;
        let timeLeft = state.timeLeft;
        let gameOver = false;
        let mayhemOverReason = null;
        const wasFrozen = freezeLeft > 0;

        if (freezeLeft > 0) {
          freezeLeft = Math.max(0, freezeLeft - 1); // frozen — don't tick the clock
        } else {
          timeLeft = Math.max(0, timeLeft - 1);
          if (timeLeft === 0) gameOver = true;
        }

        // Decrement timed-bomb timers; any bomb reaching 0 ends the game
        let powerUps = { ...state.powerUps };
        for (const [id, pu] of Object.entries(powerUps)) {
          if (pu.type !== 'tbomb') continue;
          if (wasFrozen) continue;
          const newTimer = pu.timer - 1;
          if (newTimer <= 0) {
            gameOver = true;
            mayhemOverReason = 'bomb';
            powerUps = { ...powerUps, [id]: { ...pu, timer: 0 } };
          } else {
            powerUps = { ...powerUps, [id]: { ...pu, timer: newTimer } };
          }
        }

        const multiplierLeft = Math.max(0, (state.multiplierLeft ?? 0) - 1);
        const next = { ...state, timeLeft, freezeLeft, multiplierLeft, powerUps, gameOver, mayhemOverReason };
        return gameOver ? endCombo(next) : next;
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
      const id = candidates[Math.floor(Math.random() * candidates.length)];
      // At most one timed bomb on the board at a time — prevent a second tbomb
      // appearing before the player has had a chance to defuse the first.
      const hasTbomb = Object.values(state.powerUps).some(p => p.type === 'tbomb');
      const roll = Math.random();
      // Weights (no tbomb): freeze 28%, bomb 22%, tbomb 20%, wild 12%, lightning 8%, multiplier 5%, colorbomb 5%
      // Weights (tbomb active): freeze 35%, bomb 30%, wild 18%, lightning 10%, multiplier 4%, colorbomb 3%
      let type;
      if (hasTbomb) {
        type = roll < 0.35 ? 'freeze'
             : roll < 0.65 ? 'bomb'
             : roll < 0.83 ? 'wild'
             : roll < 0.93 ? 'lightning'
             : roll < 0.97 ? 'multiplier'
             :                'colorbomb';
      } else {
        type = roll < 0.28 ? 'freeze'
             : roll < 0.50 ? 'bomb'
             : roll < 0.70 ? 'tbomb'
             : roll < 0.82 ? 'wild'
             : roll < 0.90 ? 'lightning'
             : roll < 0.95 ? 'multiplier'
             :                'colorbomb';
      }

      // Wild ball: mark the board ball's type as 'wild' so the engine sees it.
      if (type === 'wild') {
        const newBoards = state.boards.map((brd, bi) =>
          bi !== 0 ? brd : brd.map(row =>
            row.map(b => (b && b.id === id) ? { ...b, type: 'wild' } : b)
          )
        );
        return {
          ...state,
          boards: newBoards,
          powerUps: { ...state.powerUps, [id]: { type: 'wild', timer: null } },
        };
      }

      // Color bomb: store the ball's current colour so the effect knows what to erase.
      if (type === 'colorbomb') {
        let targetColor = null;
        board.forEach(row => row.forEach(b => { if (b && b.id === id) targetColor = b.type; }));
        return {
          ...state,
          powerUps: { ...state.powerUps, [id]: { type: 'colorbomb', timer: null, targetColor } },
        };
      }

      return {
        ...state,
        powerUps: {
          ...state.powerUps,
          [id]: { type, timer: type === 'tbomb' ? 8 : null },
        },
      };
    }

    case 'CLEAR_MESSAGE':
      return { ...state, message: '' };

    case 'RESET':
      return createInitialState(state.mode, state.ballCount);

    default:
      return state;
  }
}
