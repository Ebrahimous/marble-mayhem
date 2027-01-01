/**
 * daily.js: the Daily Challenge. Everybody gets the same board and the same new
 * marbles, and 20 moves. It can be played again: the marbles stay the same all day,
 * and the best game of the day counts. There is no timer: a combo goes on for as
 * long as every move makes a match. The moves themselves are in game.js.
 */
import { random } from './board/roll';

export const DAILY_MOVES = 20;
export const DAILY_KEY = 'dailyGame'; // where the game of the day is saved

/** The player's own date, as '2027-01-31'. */
export function dayOf(date = new Date()) {
  const two = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The chance of one move (0 is the first board) of one day: always the same. */
export function luckOf(day, move) {
  let h = 2166136261;
  for (const ch of `${day}/${move}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const next = random(h);
  next(); // the first number of near seeds is much alike
  return next;
}

/** What to keep of the marbles; restoreBoard in game.js reads it. */
export function keepBoard(s) {
  const powerUps = [];
  s.boards[0].forEach((cells, row) => cells.forEach((ball, col) => {
    if (s.powerUps[ball.id]) powerUps.push({ ...s.powerUps[ball.id], row, col });
  }));
  return { board: s.boards[0].map(cells => cells.map(({ type }) => ({ type }))), powerUps };
}
export const isBoard = board => board?.length === 9 && board.every(r => r.length === 5 && r.every(b => b?.type));

/** What to keep of a game, after every move. */
export function dailySave(s) {
  return {
    day: s.day, movesLeft: s.movesLeft, trail: s.trail, score: s.scores[0], combo: s.combos[0], bank: s.comboBank,
    attempt: s.attempt, best: s.best,
    ...keepBoard(s),
  };
}

/** Reads a save of that day. Anything else, or a damaged one, is null. */
export function readDaily(text, day) {
  try {
    const save = JSON.parse(text);
    return save.day === day && isBoard(save.board) && save.movesLeft >= 0 && Array.isArray(save.trail) ? save : null;
  } catch { return null; }
}

/** Is this game older than the one already stored? Then it must not replace it. */
export function isBehind(save, stored) {
  try {
    const { day, movesLeft, attempt = 1 } = JSON.parse(stored);
    return day > save.day || (day === save.day && (attempt - (save.attempt ?? 1) || save.movesLeft - movesLeft) > 0);
  } catch { return false; }
}

// One sign per move for the text to share: the colour that matched, or a white one for none.
const SIGNS = { red: '🔴', blue: '🔵', green: '🟢', amber: '🟡', purple: '🟣' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dateWords = day => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

export function shareText({ day, score, trail, attempt }, address) {
  const signs = trail.map(type => SIGNS[type] ?? '⚪');
  const rows = [signs.slice(0, 10), signs.slice(10)].map(r => r.join(''));
  return [`Marblot Daily, ${dateWords(day)}`, `${score.toLocaleString('en-US')} points${attempt > 1 ? `, try ${attempt}` : ''}`, ...rows, address].filter(Boolean).join('\n');
}
