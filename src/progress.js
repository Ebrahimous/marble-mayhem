/**
 * progress.js: what an account keeps of a player's progress, and what happens when two
 * devices differ. No React, no network and no storage: account.js moves the data.
 *
 * progress: { paintings, relaxGame, relaxBest, relaxCombo, relaxReset, timedBest, name, nameAt }
 *   paintings, relaxGame : the saves as text, as they are on the device; '' for none
 *   the others           : whole numbers, 0 for none
 *   relaxReset           : when Relax was last reset, in ms. An older game of Relax must not come back
 *   name                 : for the leaderboard, as it was typed last; nameAt is when, in ms
 *
 * firestore.rules knows these names and sizes too: change them together.
 */
import { isBoard } from './daily';
import { PAINTINGS_KEY, isLessPainted, readPaintings, withFramesOf } from './paintings';

export const BEST_COMBO = 'bestCombo_relax';
export const RELAX_RESET = 'relaxReset';
export const NAME = 'lbPlayerName';
export const NAME_AT = 'lbNameAt';
export const NAME_MAX = 20; // characters

/** Where each part is saved on the device. */
export const KEYS = {
  paintings: PAINTINGS_KEY,
  relaxGame: 'savedRelaxGame_5',
  relaxBest: 'highScore_relax_5',
  relaxCombo: BEST_COMBO,
  relaxReset: RELAX_RESET,
  timedBest: 'highScore_mayhem_5',
  name: NAME,
  nameAt: NAME_AT,
};
const TEXTS = ['paintings', 'relaxGame', 'name'];
const MOST = 100000; // characters in a text; a real save has a few thousand

const whole = v => (Number.isSafeInteger(Number(v)) && Number(v) > 0 ? Number(v) : 0);

function relaxOf(text) {
  try {
    const game = JSON.parse(text);
    return isBoard(game.board) && Number.isFinite(game.score) ? game : null;
  } catch { return null; }
}

/** Makes progress of anything: what is missing or damaged counts as none. */
export function clean(from) {
  const text = (v, good) => (typeof v === 'string' && v.length <= MOST && good(v) ? v : '');
  return {
    paintings: text(from?.paintings, readPaintings),
    relaxGame: text(from?.relaxGame, relaxOf),
    name: text(from?.name, v => v.length <= NAME_MAX),
    ...Object.fromEntries(Object.keys(KEYS).filter(part => !TEXTS.includes(part)).map(part => [part, whole(from?.[part])])),
  };
}
export const NONE = clean(null);

export const isSame = (a, b) => Object.keys(KEYS).every(part => a[part] === b[part]);
/** Is there anything that a player would miss? */
export const hasProgress = p => !isSame({ ...p, relaxReset: 0, nameAt: 0 }, NONE);

/**
 * The best of both: the paintings that are further along with the best frames of both, the higher scores, and of Relax
 * the game with more points. Of equal ones `mine` stays. Nobody loses by it, and
 * doing it twice changes nothing more.
 * The name is the newest one. Of names from before the accounts nobody knows the age: then the
 * alphabet decides, so that all devices end up with the same one.
 */
export function merge(mine, theirs) {
  const [most, least] = theirs.paintings && (!mine.paintings || isLessPainted(readPaintings(mine.paintings), theirs.paintings))
    ? [theirs.paintings, mine.paintings] : [mine.paintings, theirs.paintings];
  const paintings = least ? withFramesOf(most, least) : most;
  const relaxReset = Math.max(mine.relaxReset, theirs.relaxReset);
  const newer = theirs.nameAt - mine.nameAt || (theirs.name > mine.name ? 1 : -1);
  const named = theirs.name && (!mine.name || newer > 0) ? theirs : mine;
  const [a, b] = [mine, theirs].map(p => (p.relaxReset === relaxReset ? p : NONE));
  return {
    paintings,
    relaxGame: (relaxOf(b.relaxGame)?.score ?? -1) > (relaxOf(a.relaxGame)?.score ?? -1) ? b.relaxGame : a.relaxGame,
    relaxBest: Math.max(a.relaxBest, b.relaxBest),
    relaxCombo: Math.max(a.relaxCombo, b.relaxCombo),
    relaxReset,
    timedBest: Math.max(mine.timedBest, theirs.timedBest),
    name: named.name,
    nameAt: named.nameAt,
  };
}
