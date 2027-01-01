/**
 * playback.js: turns the steps of a move into timed frames for the screen.
 *
 * The reducer has already worked out the final board. These frames only decide
 * what is drawn, and when, on the way there.
 */

import { MAIN_ROW } from './constants';

// A swipe's own match pops the moment the swipe is home: any wait feels like lag.
export const SLIDE_MS = 100; // a swipe of a whole cell; less if the finger did part of it
const PAUSE_MS = 70;         // still moment before each pop that falling marbles make
export const POP_MS = 90;           // matched marbles pop, gaps stay open
const FALL_MS  = 220;        // marbles drop into the gaps
const DROP_MS  = 420;        // a whole new board drops in after a burst...
export const DROP_STEP = 0.08; // ...each column this part of that time after the one before it
const LAND_MS  = 90;         // landing, before the next step begins

/**
 * How long a power-up takes to reach a marble it clears, in ms: a blast spreads
 * out, a bolt runs down its column, a colour bomb reaches the near ones first.
 */
function reach(effect, { row, col }) {
  const far = Math.hypot(row - effect.row, col - effect.col);
  if (effect.type === 'bomb') return 40 * far;
  if (effect.type === 'lightning') return 14 * row;
  return Math.min(180, 60 + 24 * far);
}

/**
 * When everything in a step happens, in ms after its pop.
 *   waits   : { ballId: ms } for each marble that a power-up or a burst cleared
 *   effects : the step's effects, each with `at` and the cells it cleared
 *   length  : until the last marble has popped
 */
export function ripple({ cleared, effects = [], match }) {
  const waits = {};
  const timed = [];
  const start = ball => (ball.by >= 0 ? timed[ball.by].at + reach(effects[ball.by], ball) : 0);
  // An effect is always listed after the one that set it off.
  effects.forEach((effect) => {
    const source = cleared.find(ball => ball.row === effect.row && ball.col === effect.col);
    timed.push({ ...effect, at: Math.min(320, source ? start(source) : 0), cells: [] });
  });
  cleared.forEach((ball) => {
    // A burst runs out from the middle of its match.
    if (ball.by === -2) waits[ball.id] = 40 * Math.hypot(ball.row - MAIN_ROW, ball.col + 0.5 - match.middle);
    if (!(ball.by >= 0)) return;
    waits[ball.id] = Math.min(400, start(ball));
    timed[ball.by].cells.push({ row: ball.row, col: ball.col, at: waits[ball.id] });
  });
  return { waits, effects: timed, length: Math.max(0, ...Object.values(waits)) + POP_MS };
}

// Each step is a little quicker than the last, down to 60% of the time.
const speed = n => Math.max(0.6, 1 - 0.1 * n);

/**
 * left: the part of the cell the marbles still have to slide, 0 to 1.
 * Returns [{ at, moveMs, board, event }].
 *   at     : ms after the move
 *   moveMs : how long marbles take to reach their cells in this frame
 *   board  : board to draw; null means the live board
 *   event  : on pop frames, the step being popped (n: its place in line, k: its speed)
 *   shown  : how many steps have popped, so the score can keep pace
 * The last frame only marks the end. A move that clears nothing has no frames.
 */
export function buildFrames({ slid, steps }, left = 1) {
  if (steps.length === 0) return [];
  const slide = SLIDE_MS * left;
  const frames = [{ at: 0, moveMs: slide, board: slid, event: null, shown: 0 }];
  let at = slide;
  let board = slid;
  steps.forEach((step, n) => {
    const k = speed(n);
    const gone = new Set(step.cleared.map(ball => ball.id));
    const reward = step.made && step.board.flat().find(ball => ball.id === step.made); // already in its new colour
    const gaps = board.map(row => row.map(ball => (ball && gone.has(ball.id) ? null : ball && ball.id === step.made ? reward : ball)));
    if (n > 0) at += PAUSE_MS * k;
    frames.push({ at, moveMs: FALL_MS * k, board: gaps, event: { ...step, n, k }, shown: n + 1 });
    at += ripple(step).length * k;
    const last = n === steps.length - 1;
    const fall = step.burst ? DROP_MS : FALL_MS;
    frames.push({ at, moveMs: fall * k, board: last ? null : step.board, event: null, shown: n + 1 });
    at += (fall * (step.burst ? 1 + 4 * DROP_STEP : 1) + LAND_MS) * k;
    board = step.board;
  });
  frames.push({ at, moveMs: SLIDE_MS, board: null, event: null, shown: steps.length });
  return frames;
}

/** One match as the board shows it: its colour, size, middle and points. */
function matchOf(step) {
  return {
    type: step.match.type ?? 'amber', // nothing but wild marbles
    size: step.match.size,
    middle: step.match.middle,
    combo: step.combo,
    points: step.own,               // what it earned by itself
    burst: step.burst,
    honour: step.honour ?? 0,       // a combo to celebrate, see combo.js
    pay: step.points - step.own,    // what a burst added: the bank and the bonus
  };
}

let stepEventId = 0; // unique, and always higher for a later step

/**
 * What the screen needs to celebrate one or more steps popping together.
 * `n` is the place of the first of them in the move.
 */
export function stepEvent(steps, n) {
  const played = steps.map(ripple);
  const cleared = steps.flatMap(step => step.cleared);
  const { combo } = steps.at(-1);
  const burst = Math.max(0, ...steps.map(step => step.burst));
  return {
    id: ++stepEventId,
    n,
    k: steps[0].k ?? 1,
    matches: steps.map(matchOf),
    gain: steps.reduce((sum, step) => sum + step.points, 0),
    chains: Math.max(...steps.map(step => step.chain)),
    combo,
    burst,
    honour: steps.reduce((top, step) => ((step.honour ?? 0) > (top?.honour ?? 0) ? step : top), null)?.combo ?? 0, // the combo to celebrate
    label: burst ? 'BURST!' : combo > 1 ? `COMBO ${combo}` : '',
    maxSize: Math.max(0, ...steps.map(step => step.match.size)),
    count: cleared.length,
    waits: Object.assign({}, ...played.map(r => r.waits)),
    effects: played.flatMap(r => r.effects),
    made: steps.map(step => step.made).filter(Boolean), // marbles that became power-ups
  };
}
