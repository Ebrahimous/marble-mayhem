/**
 * playback.js: turns the steps of a move into timed frames for the screen.
 *
 * The reducer has already worked out the final board. These frames only decide
 * what is drawn, and when, on the way there.
 */

// A swipe's own match pops the moment the swipe is home: any wait feels like lag.
export const SLIDE_MS = 100; // a swipe of a whole cell; less if the finger did part of it
const PAUSE_MS = 70;         // still moment before each pop that falling marbles make
export const POP_MS = 90;           // matched marbles pop, gaps stay open
const FALL_MS  = 220;        // marbles drop into the gaps
const LAND_MS  = 90;         // landing, before the next step begins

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
    const gaps = board.map(row => row.map(ball => (ball && gone.has(ball.id) ? null : ball)));
    if (n > 0) at += PAUSE_MS * k;
    frames.push({ at, moveMs: FALL_MS * k, board: gaps, event: { ...step, n, k }, shown: n + 1 });
    at += POP_MS * k;
    const last = n === steps.length - 1;
    frames.push({ at, moveMs: FALL_MS * k, board: last ? null : step.board, event: null, shown: n + 1 });
    at += (FALL_MS + LAND_MS) * k;
    board = step.board;
  });
  frames.push({ at, moveMs: SLIDE_MS, board: null, event: null, shown: steps.length });
  return frames;
}

/** One match as the board shows it: its colour, size, middle and points. */
function matchOf(step) {
  const cols = step.cleared.map(ball => ball.col);
  return {
    type: step.cleared.find(ball => ball.type !== 'wild')?.type ?? 'amber',
    size: cols.length,
    middle: (Math.min(...cols) + Math.max(...cols) + 1) / 2, // in cells from the left
    combo: step.combo,
    points: step.own,               // what it earned by itself
    burst: step.burst,
    pay: step.points - step.own,    // what a burst added: the bank and the bonus
  };
}

let stepEventId = 0; // unique, and always higher for a later step

/**
 * What the screen needs to celebrate one or more steps popping together.
 * `n` is the place of the first of them in the move.
 */
export function stepEvent(playback, steps, n) {
  const cleared = steps.flatMap(step => step.cleared);
  const matches = steps.filter(step => step.kind === 'match');
  const combo = matches.at(-1)?.combo ?? 0; // 0 when only power-ups went off
  const burst = Math.max(0, ...matches.map(step => step.burst));
  return {
    id: ++stepEventId,
    n,
    k: steps[0].k ?? 1,
    matches: matches.map(matchOf),
    gain: steps.reduce((sum, step) => sum + step.points, 0),
    chains: Math.max(...steps.map(step => step.chain)),
    combo,
    burst,
    label: burst ? 'BURST!' : combo > 1 ? `COMBO ${combo}` : '',
    maxSize: Math.max(0, ...steps.flatMap(step => step.sizes ?? [])),
    count: cleared.length,
    centres: steps.flatMap(step => step.centres ?? []),
    powerUps: cleared.map(ball => playback.powerUps[ball.id]?.type).filter(Boolean),
  };
}
