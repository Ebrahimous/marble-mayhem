/** lessons.js: the small games that "How to play" plays by itself. They use the real rules. */
import { BALL_TYPES_5, COLS, MAIN_ROW, ROWS } from './constants';
import {
  findMatch, slideColumnDownWrap, slideColumnUpWrap, slideMainRowLeft, slideMainRowRight, withFreshIds,
} from './engine';

/** A board with this match row, and nothing special around it. below: the marble under the middle. */
function boardWith(row, below) {
  return Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (__, c) => ({
    type: r === MAIN_ROW ? row[c] : r === MAIN_ROW + 1 && c === 2 && below ? below : BALL_TYPES_5[(c * 2 + r) % 5],
  })));
}

export const LESSONS = [
  {
    title: 'Swipe a column', text: 'Up or down, one step at a time. Three of a colour in the middle row make a match.',
    games: [{ luck: 'a', board: boardWith(['blue', 'red', 'green', 'red', 'amber'], 'red'), moves: 1, only: 'COL_SLIDE' }],
  },
  {
    title: 'Slide the middle row', text: 'Left or right. The marble at the end comes in on the other side.',
    games: [{ luck: 'b', board: boardWith(['green', 'green', 'blue', 'amber', 'green']), moves: 1, only: 'ROW_SLIDE' }],
  },
  {
    title: 'Keep the combo going', text: 'Match again before the bar runs out. Every match pays more. The 8th bursts the whole board. In Timed it also gives 10 seconds.',
    bar: true,
    games: [{ luck: 'combo648', moves: 7 }],
  },
  {
    title: 'Match 4 or 5', text: 'Four leave a bomb or lightning. Five leave a colour bomb. Match them to set them off.',
    games: [
      { luck: 'd', board: boardWith(['red', 'red', 'green', 'red', 'amber'], 'red'), moves: 1 },
      { luck: 'e', board: boardWith(['blue', 'blue', 'green', 'blue', 'blue'], 'blue'), moves: 1 },
    ],
  },
];

/** The power-ups, as on the last page. [name of the power-up, words] */
export const POWER_UPS = [
  ['bomb', 'Bomb. Clears the marbles around it.'],
  ['lightning', 'Lightning. Clears its whole column.'],
  ['colorbomb', 'Colour bomb. Clears every marble of its colour.'],
  ['wild', 'Wild. Matches any colour.'],
  ['freeze', 'Freeze. Stops the clock for 5 seconds.'],
  ['multiplier', 'Double. Matches pay twice for 8 seconds.'],
  ['tbomb', 'Timed bomb, with spikes. Match it before it reaches 0, or lose 10 seconds and the unpaid combo points.'],
];

/** The state of a lesson's game: a Daily Challenge that never ends, so its luck is always the same. */
export function lessonState({ luck, board }, createInitialState) {
  const state = createInitialState('daily', 5, { day: `lesson ${luck}`, save: null });
  return { ...state, movesLeft: 999, boards: board ? [withFreshIds(board)] : state.boards };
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
