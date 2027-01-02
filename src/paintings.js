/**
 * paintings.js: the rules of Paintings, with no React in them. Every marble that is
 * cleared becomes paint: it goes into an area of its colour in the picture, or else
 * into the jar. There is no clock, no move limit and no way to lose.
 *
 * The rooms from `from` on have themes (themes.js), and their pictures are painted in layers:
 * only LAYERS areas are open at a time, each of another colour. A picture that is finished in
 * few moves gets a silver or a gold frame. Players from before the themes keep their old rooms,
 * where everything is open at once (pictures.js).
 *
 * A finished picture can be painted again, for a better frame. It stays on the wall as it is
 * meanwhile, and keeps the best frame it ever had.
 *
 * painting: { round, room, n, areas, jar, mix, from, themes, moves, frames, again, repainted }
 *   room  : the room that is open. Everything in the rooms before it is painted
 *   n     : the picture on the easel; right after the last one of a room it is still that one.
 *           A finished one with an entry in `again` is being painted again
 *   areas : for the pictures of this room that have paint, the marbles in each area
 *   jar   : marbles in the paint jar; JAR of them make a colour bomb (see addFromJar in game.js)
 *   mix   : the colour of each of them, the oldest first
 *   from  : the first room with a theme
 *   themes: the theme of each room from there to the open one
 *   moves : for the pictures of this room, the moves made on them
 *   frames: the pictures with a silver (1) or a gold (2) frame
 *   again : for the pictures that are painted again: { filled, moves }, and once it is finished
 *           `won`, the frame if it is better than the one before, otherwise 0
 *   repainted: all marbles that ever went into pictures painted again. It only grows
 */
import { isBoard, keepBoard } from './daily';
import { colourOf } from './look';
import { GOLD, ROOM, pictureAt } from './pictures';
import { nextTheme, themeOf, themedAt } from './themes';

/**
 * Everybody began again on 2027-01-02, when the frames became harder. A save of another round
 * counts as none, on a device and in an account. To start everybody again: raise ROUND and
 * SAVE_VERSION in firebase.js, so that a game that is still open in an old tab cannot bring it back.
 */
export const ROUND = 2;
export const PAINTINGS_KEY = `paintings_${ROUND}`; // where it is saved. Round 1 is still in `paintings`
export const JAR = 12;
const LAYERS = 3;
const BURST_SHARE = 3; // a burst clears the whole board: one in three of its marbles counts

export const newPaintings = () => ({ round: ROUND, room: 1, n: 1, areas: {}, jar: 0, mix: [], from: 1, themes: [nextTheme([])], moves: {}, frames: {}, again: {}, repainted: 0 });

export const roomOf = n => Math.ceil(n / ROOM);
export const inRoom = room => Array.from({ length: ROOM }, (_, i) => (room - 1) * ROOM + i + 1);
const sum = list => list.reduce((a, b) => a + b, 0);

/** The theme of a room, or undefined for a room from before the themes. */
export const themeAt = (painting, room) => themeOf(painting.themes[room - painting.from]);

/** Picture n of this player: { n, name, grand, areas }, and with a theme also { tones, style, flip, layers, goal }. */
export function pictureOf(painting, n) {
  const at = roomOf(n) - painting.from;
  if (at < 0) return pictureAt(n);
  const id = painting.themes[at];
  const version = painting.themes.slice(0, at).filter(one => one === id).length;
  return themedAt(id, (n - 1) % ROOM, version, n);
}

/** The areas that take paint now, in the order of painting. Gold leaf is always open. */
export function openOf({ areas, layers }, filled) {
  const left = areas.map((a, i) => i).filter(i => filled[i] < areas[i].need);
  if (!layers) return left;
  const seen = [];
  return left.filter((i) => {
    const { c } = areas[i];
    if (c === GOLD) return true;
    if (seen.includes(c) || seen.length === LAYERS) return false;
    return seen.push(c);
  });
}

/** The marbles in each area of picture n, as it hangs on the wall. */
export function filledOf(painting, n) {
  const { areas } = pictureOf(painting, n);
  if (roomOf(n) < painting.room) return areas.map(a => a.need);
  return painting.areas[n] ?? areas.map(() => 0);
}
/** How much of picture n is painted, 0 to 1. */
export const partOf = (painting, n) => sum(filledOf(painting, n)) / sum(pictureOf(painting, n).areas.map(a => a.need));
export const isPainted = (painting, n) => roomOf(n) < painting.room || partOf(painting, n) >= 1;

const isFull = (painting, n, filled) => pictureOf(painting, n).areas.every((a, i) => filled[i] >= a.need);
/** The marbles in each area of the picture on the easel, which may be painted again. */
export const easelOf = painting => painting.again?.[painting.n]?.filled ?? filledOf(painting, painting.n);
export const isFinished = painting => isFull(painting, painting.n, easelOf(painting));
/** How much of picture n is painted again: 0 if it is not being painted again, or ready. */
export function partAgain(painting, n) {
  const filled = painting.again?.[n]?.filled;
  return filled && !isFull(painting, n, filled) ? sum(filled) / sum(pictureOf(painting, n).areas.map(a => a.need)) : 0;
}
/** As words: never 0% once it is started, never 100% before it is done. */
export const percentOf = (painting, n) => `${Math.max(1, Math.floor(partOf(painting, n) * 100))}%`;
export const totalPainted = painting => (painting.room - 1) * ROOM + inRoom(painting.room).filter(n => isPainted(painting, n)).length;
/** Every finished picture, the newest number first. */
export const paintedOf = painting => Array.from({ length: painting.room * ROOM }, (_, i) => painting.room * ROOM - i).filter(n => isPainted(painting, n));
/** The new picture to go on with: the one on the easel, or else one that is started, or the first that is not. */
export const nextOf = painting => (isPainted(painting, painting.n) ? leftToPaint(painting) : painting.n);
function leftToPaint(painting) {
  const left = inRoom(painting.room).filter(n => !isPainted(painting, n));
  return left.find(n => partOf(painting, n) > 0) ?? left[0];
}

/** Marbles of a colour (or GOLD) that the open areas of the picture on the easel still need. */
export function leftOf(painting, colour, filled = easelOf(painting)) {
  const picture = pictureOf(painting, painting.n);
  return openOf(picture, filled).reduce((left, i) => left + (picture.areas[i].c === colour ? picture.areas[i].need - filled[i] : 0), 0);
}

/** One more move on the picture on the easel. */
export function addMove(painting) {
  const { n, again, moves } = painting;
  if (again?.[n]) return { ...painting, again: { ...again, [n]: { ...again[n], moves: again[n].moves + 1 } } };
  return { ...painting, moves: { ...moves, [n]: (moves[n] ?? 0) + 1 } };
}
/** The frame that picture n has, or can still get: { frame: 2 gold, 1 silver or 0, left: the moves left for it }. */
export function frameFor(painting, n) {
  const { goal } = pictureOf(painting, n);
  if (!goal) return { frame: 0, left: 0 };
  const made = (painting.again?.[n] ?? { moves: painting.moves[n] ?? 0 }).moves;
  const at = goal.findIndex(most => made <= most);
  return at < 0 ? { frame: 0, left: 0 } : { frame: 2 - at, left: goal[at] - made };
}
/** The frame of a finished picture. In the old rooms it was gold for a room that is all painted. */
export const frameOf = (painting, n) => (roomOf(n) < painting.from ? (roomOf(n) < painting.room ? 2 : 0) : painting.frames[n] ?? 0);

/** How many gold and silver frames there are on the walls. */
export function countFrames(painting) {
  const own = Object.values(painting.frames);
  const old = (Math.min(painting.from, painting.room) - 1) * ROOM;
  return { gold: old + own.filter(v => v === 2).length, silver: own.filter(v => v === 1).length };
}

/** The room is painted: the next one opens, with its own theme. */
const openRoom = painting => ({
  ...painting, room: painting.room + 1, areas: {}, moves: {},
  themes: painting.room + 1 < painting.from ? painting.themes : [...painting.themes, nextTheme(painting.themes)],
});

/**
 * Put another picture of the open room on the easel, or a finished one of any room, to paint it
 * again; `fresh` begins that from the start. Anything else changes nothing.
 */
export function choose(painting, n, fresh) {
  if (!(n >= 1) || roomOf(n) > painting.room) return painting;
  const again = unfinished(painting);
  if (isPainted(painting, n) && (fresh || !again[n])) again[n] = { filled: pictureOf(painting, n).areas.map(() => 0), moves: 0 };
  return { ...painting, n, again };
}
/** What is painted again and not finished yet. */
const unfinished = painting => Object.fromEntries(Object.entries(painting.again ?? {}).filter(([n, { filled }]) => !isFull(painting, +n, filled)));

/**
 * Pours what the steps of a move cleared. Each step gets `paint`, for the screen:
 * { n, filled, jar, mix, drops: [{ row, col, c, area }] }, as it stands after the step; area -1 is the jar.
 * `result` is for stats.js, when the picture is finished: { theme, place, size, moves, again }, otherwise null.
 */
export function pour(painting, steps) {
  const { n } = painting;
  const picture = pictureOf(painting, n);
  const { areas, layers } = picture;
  const old = easelOf(painting);
  const filled = [...old];
  let { jar, mix } = painting;
  const poured = steps.map((step) => {
    const drops = [];
    const drop = (ball, c) => {
      const fit = openOf(picture, filled).filter(i => areas[i].c === c);
      const area = fit.at(layers ? 0 : -1) ?? -1; // without layers what is in front first: it is never hidden
      if (area >= 0) filled[area]++; else if (c === GOLD) return; else { jar++; mix = [...mix, c]; }
      drops.push({ row: ball.row, col: ball.col, c, area });
    };
    step.cleared.filter((ball, i) => ball.by !== -2 || i % BURST_SHARE === 0)
      .forEach(ball => drop(ball, colourOf(ball.type === 'wild' ? step.match.type : ball.type)));
    // Gold leaf grows with what was done well: a match of four or more, or a combo.
    const well = (step.match.size >= 4 ? 2 : 0) + (step.combo > 1 ? 1 : 0);
    step.cleared.slice(0, well).forEach(ball => drop(ball, GOLD));
    return { ...step, paint: { n, filled: [...filled], jar, mix, drops } };
  });
  const { frame } = frameFor(painting, n);
  const more = painting.again?.[n];
  const theme = themeAt(painting, roomOf(n));
  const result = theme && isFull(painting, n, filled)
    ? { theme: theme.id, place: (n - 1) % ROOM, size: sum(areas.map(a => a.need)), moves: more ? more.moves : painting.moves[n] ?? 0, again: !!more } : null;
  if (more) {
    const next = { ...painting, jar, mix, repainted: (painting.repainted ?? 0) + sum(filled) - sum(old), again: { ...painting.again, [n]: { ...more, filled } } };
    if (!isFull(painting, n, filled)) return { steps: poured, painting: next, result };
    const won = frame > frameOf(painting, n) ? frame : 0;
    next.again[n].won = won;
    if (won) next.frames = { ...painting.frames, [n]: won };
    return { steps: poured, painting: next, result };
  }
  const next = { ...painting, jar, mix, areas: { ...painting.areas, [n]: filled } };
  if (frame && isPainted(next, n)) next.frames = { ...next.frames, [n]: frame };
  const all = inRoom(painting.room).every(one => isPainted(next, one));
  return { steps: poured, painting: all ? openRoom(next) : next, result };
}

// ── Saving ───────────────────────────────────────────────────────────────────

/** What to keep of a game, after every move. */
export const paintingsSave = s => ({ ...s.painting, ...keepBoard(s) });

const count = v => Number.isInteger(v) && v >= 0;

/** Reads a save, for createInitialState. What is damaged starts again; nothing readable is null. */
export function readPaintings(text) {
  let save;
  try { save = JSON.parse(text); } catch { return null; }
  if (save?.round !== ROUND || !count(save.room) || save.room < 1) return null;
  // A save from before the themes: they begin with the next room, or with this one if it has no paint yet.
  const isNew = count(save.from) && save.from >= 1 && save.from <= save.room + 1;
  const from = isNew ? save.from : save.room + (Object.values(save.areas ?? {}).flat().some(v => v > 0) ? 1 : 0);
  const themes = [];
  for (let i = 0; i <= save.room - from; i++) themes.push(themeOf(save.themes?.[i]) ? save.themes[i] : nextTheme(themes));
  const numbers = (list, good) => Object.fromEntries(Object.entries(list ?? {}).filter(([n, v]) => count(+n) && good(v, +n)));
  const moves = numbers(save.moves, (v, n) => count(v) && roomOf(n) === save.room);
  const frames = numbers(save.frames, v => v === 1 || v === 2);
  const areas = {};
  inRoom(save.room).forEach((n) => {
    const own = save.areas?.[n];
    const needs = pictureOf({ from, themes }, n).areas.map(a => a.need);
    if (Array.isArray(own) && own.length === needs.length && own.every(count)) areas[n] = own.map((v, i) => Math.min(v, needs[i]));
  });
  const jar = count(save.jar) ? Math.min(save.jar, JAR) : 0;
  const known = Array.isArray(save.mix) && save.mix.length === jar && save.mix.every(c => count(c) && c < GOLD);
  const mix = known ? save.mix : Array.from({ length: jar }, (_, i) => i % GOLD); // older saves have no colours
  const repainted = count(save.repainted) ? save.repainted : 0;
  let painting = { round: ROUND, room: save.room, n: save.n, areas, jar, mix, from, themes, moves, frames, again: {}, repainted };
  if (inRoom(save.room).every(n => isPainted(painting, n))) painting = openRoom(painting);
  Object.entries(save.again ?? {}).forEach(([key, one]) => {
    const n = +key;
    if (!count(n) || n < 1 || roomOf(n) > painting.room || !isPainted(painting, n)) return;
    const { areas: own } = pictureOf(painting, n);
    if (!Array.isArray(one?.filled) || one.filled.length !== own.length || !one.filled.every(count) || !count(one.moves)) return;
    painting.again[n] = { filled: one.filled.map((v, i) => Math.min(v, own[i].need)), moves: one.moves };
  });
  painting.again = unfinished(painting);
  const here = count(save.n) && (painting.again[save.n] || (roomOf(save.n) === painting.room && !isPainted(painting, save.n)));
  painting.n = here ? save.n : leftToPaint(painting);
  const marbles = isBoard(save.board) && Array.isArray(save.powerUps)
    && save.powerUps.every(p => save.board[p?.row]?.[p?.col]) ? { board: save.board, powerUps: save.powerUps } : {};
  return { ...painting, ...marbles };
}

/** Is this game less far than the one already stored, from another tab? Then it must not replace it. */
export function isLessPainted(save, stored) {
  const other = readPaintings(stored);
  const paint = one => sum(Object.values(one.areas).flat());
  return !!other && (other.room - save.room || paint(other) - paint(save) || other.repainted - (save.repainted ?? 0)) > 0;
}

/** The save `text` with the better frames that the save `other` has for the same pictures. */
export function withFramesOf(text, other) {
  const [save, from] = [text, other].map(readPaintings);
  if (!save || !from || save.from !== from.from) return text;
  const better = Object.entries(from.frames).filter(([n, frame]) => isPainted(save, +n) && frame > frameOf(save, +n)
    && save.themes[roomOf(+n) - save.from] === from.themes[roomOf(+n) - from.from]);
  return better.length ? JSON.stringify({ ...JSON.parse(text), frames: { ...save.frames, ...Object.fromEntries(better) } }) : text;
}
