/** lessons.js: the small games that "How to play" plays by itself, and the guided first game. They use the real rules. */
import { BALL_TYPES_5, COLS, MAIN_ROW, ROWS } from './constants';
import {
  findMatch, slideColumnDownWrap, slideColumnUpWrap, slideMainRowLeft, slideMainRowRight, withFreshIds,
} from './engine';

/**
 * A board with this match row, and nothing special around it. below: the marble under
 * the middle. sides: the marbles beside the middle, one row above the match row.
 * above: the three marbles in the middle of that row.
 */
function boardWith(row, below, sides, above) {
  const board = Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (__, c) => ({
    type: r === MAIN_ROW ? row[c] : BALL_TYPES_5[(c * 2 + r) % 5],
  })));
  if (below) board[MAIN_ROW + 1][2].type = below;
  if (sides) [1, 3].forEach((c) => { board[MAIN_ROW - 1][c].type = sides; });
  if (above) [1, 2, 3].forEach((c) => { board[MAIN_ROW - 1][c].type = above; });
  return board;
}

export const LESSONS = [
  {
    title: 'Swipe a column', text: 'Up or down, one step at a time. Three of a colour in the middle row make a match.',
    games: [{ luck: 'a', board: boardWith(['blue', 'red', 'green', 'red', 'amber'], 'red'), moves: 1, only: 'COL_SLIDE' }],
  },
  {
    title: 'Slide the middle row', text: 'Left or right. The marble at the end comes in on the other side. Only this row moves sideways.',
    games: [{ luck: 'b', board: boardWith(['green', 'green', 'blue', 'amber', 'green']), moves: 1, only: 'ROW_SLIDE' }],
  },
  {
    title: 'One match can make another', text: 'The marbles above and below close the gap. If they match too, that pays extra and adds to your combo.',
    games: [{ luck: 'chain0', board: boardWith(['blue', 'red', 'green', 'red', 'amber'], 'red', 'green'), moves: 1, only: 'COL_SLIDE' }],
  },
  {
    title: 'Keep the combo going', text: 'Match again before the bar runs out. Matches earn up to double, and the extra is paid at the end. A swipe without a match is fine.',
    bar: true,
    games: [{ luck: 'combo648', moves: 4 }],
  },
  {
    title: 'Burst the board', text: 'Every 8th match of a combo clears the whole board and pays the extra at once. In every mode but Relax it leaves a wild marble. In Timed it also gives 10 seconds.',
    bar: true,
    games: [{ luck: 'burst8', combo: 5, moves: 3 }],
  },
  {
    title: 'Match 4 or 5', text: 'In every mode but Relax, four leave a bomb or lightning. Five leave a colour bomb. It takes another colour: clear it to set it off.',
    games: [
      { luck: 'd', board: boardWith(['red', 'red', 'green', 'red', 'amber'], 'red'), moves: 1 },
      { luck: 'e', board: boardWith(['blue', 'blue', 'green', 'blue', 'blue'], 'blue'), moves: 1 },
    ],
  },
];

/** The power-ups, on a page of their own. [name of the power-up, words] */
export const POWER_UPS = [
  ['bomb', 'Bomb. Clears the marbles around it.'],
  ['lightning', 'Lightning. Clears its whole column.'],
  ['colorbomb', 'Colour bomb. Clears every marble of its colour.'],
  ['wild', 'Wild. Matches any colour. A burst leaves one too.'],
  ['freeze', 'Freeze. Stops the clock and the timed bomb for 5 seconds.'],
  ['multiplier', 'Double. Matches pay twice for 8 seconds.'],
  ['tbomb', 'Timed bomb, with spikes. Clear it before it reaches 0, or lose 10 seconds and the unpaid combo points.'],
];

/** Words above some of the power-ups. */
export const POWER_UP_HEADS = {
  bomb: 'From a match of 4 or 5', wild: 'By themselves, in Timed', tbomb: 'Watch out, in Timed',
};

/** The last page: how the modes differ. */
export const MODES = [
  ['Paintings', 'No clock and no way to lose. The marbles you clear pour their paint into a picture, and there is always another picture. Matches of 4 and 5 leave power-ups, and paint that is left over fills a jar that makes a colour bomb. Everything is saved, and the rooms you finish can go on the leaderboard.'],
  ['Timed', 'You start with 1 minute, and bursts give more. A new power-up or timed bomb turns up every 12 seconds. A combo waits 2 seconds for the next match.'],
  ['Relax', 'No clock and no power-ups. The marbles you clear fill the level bar, and each burst of a combo pays more than the last. From level 10 there is a sixth colour. A combo waits 4 seconds. Your game is saved, and from level 5 your level can go on the leaderboard.'],
];
/** For the end of MODES when the Daily is back on the menu (MenuScreen.js). */
export const DAILY = ['Daily', '20 moves, and the same marbles for everybody. Every swipe is a move, and one without a match ends the combo. Play again as often as you like: your best of the day counts.'];
export const KEYS = ['Keyboard', 'Left and right choose a column, up and down move it. Space slides the middle row. P pauses.'];

/**
 * The state of a lesson's game: a Daily Challenge that never ends, so its luck is
 * always the same. combo: the matches it already has.
 */
export function lessonState({ luck, board, combo = 0 }, createInitialState) {
  const state = createInitialState('daily', 5, { day: `lesson ${luck}`, save: null });
  return { ...state, movesLeft: 999, combos: [combo], boards: board ? [withFreshIds(board)] : state.boards };
}

const MOVES = [
  ...['left', 'right'].map(dir => ({ type: 'ROW_SLIDE', player: 0, dir })),
  ...[2, 1, 3, 0, 4].flatMap(col => ['up', 'down'].map(dir => ({ type: 'COL_SLIDE', player: 0, col, dir }))),
];
/** The board after a move, before anything matches. */
export function slid(board, { type, col, dir }) {
  if (type === 'ROW_SLIDE') return (dir === 'left' ? slideMainRowLeft : slideMainRowRight)(board);
  return (dir === 'up' ? slideColumnUpWrap : slideColumnDownWrap)(board, col).board;
}
/** The next move to show: the one with the largest match, or null when none matches. */
export function lessonMove(board, only) {
  return MOVES.filter(move => !only || move.type === only)
    .map(move => ({ move, size: findMatch(slid(board, move)[MAIN_ROW])?.size ?? 0 }))
    .sort((a, b) => b.size - a.size).find(({ size }) => size > 0)?.move ?? null;
}

/** The first of the fewest moves that lead to a match, or null when that takes more than four. */
export function hintMove(board) {
  const leads = (from, more) => (more ? MOVES.find(move => leads(slid(from, move), more - 1)) : lessonMove(from));
  for (let more = 0; more < 4; more++) {
    const move = leads(board, more);
    if (move) return move;
  }
  return null;
}

const swipe = (n, dir) => ({ type: 'COL_SLIDE', player: 0, col: n, dir });

/**
 * The guided first game: the player makes each move, and no other move works.
 *   moves : what to do, in any order      lit : the rows that are not dimmed
 *   words : before the match              done : after it      keys : for a keyboard
 * The last step is free: any move works, until `matches` matches are made.
 */
export const PRACTICE = [
  {
    words: "These 3 reds don't count yet. Swipe them down to the middle row.", done: 'A match! Only the middle row counts.', keys: 'Or press the down arrow',
    lit: [3, 4], moves: [swipe(1, 'down'), swipe(2, 'down'), swipe(3, 'down')],
    luck: 'p1', board: boardWith(['purple', 'blue', 'amber', 'green', 'amber'], null, null, 'red'),
  },
  {
    words: 'The middle row also slides sideways. Swipe it right.', done: 'The marble at the end came in on the other side.', keys: 'Or press Space',
    lit: [4, 4], moves: [{ type: 'ROW_SLIDE', player: 0, dir: 'right' }],
    luck: 'b', board: boardWith(['green', 'green', 'blue', 'amber', 'green']),
  },
  {
    words: 'Swipe this red up, and watch the 3 greens above it.', done: 'The gap closed: 2 matches from 1 swipe!', keys: 'Or press the up arrow',
    lit: [3, 5], moves: [swipe(2, 'up')],
    luck: 'chain0', board: boardWith(['blue', 'red', 'green', 'red', 'amber'], 'red', 'green'),
  },
  { free: true, matches: 3, done: "That's it. You are ready to play!", keys: 'Or use the arrow keys and Space' },
];

/** The words of the free step, with this many matches made. */
export function freeWords(made, matches) {
  return made === 0 ? `Your turn! Make ${matches} matches in the middle row.` : `Good! ${matches - made} more to go.`;
}

/** The game of a step. The free one has no power-ups, and nothing in it is saved. */
export function practiceState(step, createInitialState) {
  return step.free ? createInitialState('relax') : lessonState(step, createInitialState);
}

/** Is it the same move? */
export const sameMove = (a, b) => a.type === b.type && a.col === b.col && a.dir === b.dir;
