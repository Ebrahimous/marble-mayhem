/**
 * boards.js: what goes on which leaderboard, and how a list is ranked. No React
 * and no network: firebase.js talks to the database, useLeaderboard.js decides when.
 *
 *   Timed : the score of a game
 *   Daily : the best score of the day; every day has its own list
 *   Relax : the level reached, from MIN_LEVEL on
 *   Paintings : the rooms that are all painted
 *
 * firestore.rules knows these names and limits too: change them together.
 */

import { isRude } from './names';

// Scores made under other rules cannot be compared: a new season starts empty boards.
const SEASON = 2;
const PAINT_SEASON = 3; // Paintings has its own: everybody began again (ROUND in paintings.js)
const seasonOf = board => (board === 'paint-rooms' ? PAINT_SEASON : SEASON);
export const TOP_N = 10;
export const MIN_LEVEL = 5; // of Relax; lower levels are reached in a few minutes

export const boardOf = (mode, day) => ({ mayhem: 'mayhem-5', relax: 'relax-level', paint: 'paint-rooms', daily: `daily-${day}` })[mode] ?? null;
export const collectionOf = board => `leaderboard_${board}_s${seasonOf(board)}`;

/** What this game can put on a leaderboard now: { board, value }, or null. */
export function entryOf({ mode, day, gameOver, scores, best, zenLevel, painting }) {
  const board = boardOf(mode, day);
  const value = mode === 'relax' ? zenLevel : mode === 'paint' ? painting.room - 1 : !gameOver ? 0 : mode === 'daily' ? best?.score ?? 0 : scores[0];
  return board && value >= (mode === 'relax' ? MIN_LEVEL : 1) ? { board, value } : null;
}

// On the device: the best entry that is dealt with (saved, skipped or not good
// enough), and whether later ones are saved without asking. For Daily both are
// for one day only.
export const doneKey = mode => `seasonBest_${mode === 'daily' ? 'daily' : boardOf(mode)}_s${seasonOf(boardOf(mode))}`;
export const joinedKey = mode => (mode === 'mayhem' ? null : `lbJoined_${mode}`);
export const doneText = (mode, day, value) => (mode === 'daily' ? `${day} ${value}` : String(value));
export function readDone(text, mode, day) {
  if (mode === 'daily' && !text?.startsWith(`${day} `)) return 0;
  return parseInt(mode === 'daily' ? text.slice(day.length) : text, 10) || 0;
}
export const joinedText = (mode, day) => (mode === 'daily' ? day : 'true');

/**
 * The top of a list, one line for each name: the highest first, and of equal
 * ones the earliest. Offensive names are left out. entries: [{ name, score, date, at }], at in ms.
 */
export function rank(entries) {
  const sorted = entries.filter(e => !isRude(e.name)).sort((a, b) => b.score - a.score || a.at - b.at);
  const seen = new Set();
  return sorted.filter(({ name }) => {
    const key = name.trim().toLowerCase();
    return !seen.has(key) && seen.add(key);
  }).slice(0, TOP_N);
}

/** Would this value get a place on that ranked list? */
export const fits = (value, list) => list.length < TOP_N || value > list.at(-1).score;
