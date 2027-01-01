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
 * painting: { room, n, areas, jar, mix, from, themes, moves, frames }
 *   room  : the room that is open. Everything in the rooms before it is painted
 *   n     : the picture on the easel; right after the last one of a room it is still that one
 *   areas : for the pictures of this room that have paint, the marbles in each area
 *   jar   : marbles in the paint jar; JAR of them make a colour bomb (see addFromJar in game.js)
 *   mix   : the colour of each of them, the oldest first
 *   from  : the first room with a theme
 *   themes: the theme of each room from there to the open one
 *   moves : for the pictures of this room, the moves made on them
 *   frames: the pictures with a silver (1) or a gold (2) frame
 */
import { isBoard, keepBoard } from './daily';
import { colourOf } from './look';
import { GOLD, ROOM, pictureAt } from './pictures';
import { nextTheme, themeOf, themedAt } from './themes';

export const PAINTINGS_KEY = 'paintings'; // where it is saved
export const JAR = 12;
const LAYERS = 3;
const BURST_SHARE = 3; // a burst clears the whole board: one in three of its marbles counts

export const newPaintings = () => ({ room: 1, n: 1, areas: {}, jar: 0, mix: [], from: 1, themes: [nextTheme([])], moves: {}, frames: {} });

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

/** The marbles in each area of picture n. */
export function filledOf(painting, n) {
  const { areas } = pictureOf(painting, n);
  if (roomOf(n) < painting.room) return areas.map(a => a.need);
  return painting.areas[n] ?? areas.map(() => 0);
}
/** How much of picture n is painted, 0 to 1. */
export const partOf = (painting, n) => sum(filledOf(painting, n)) / sum(pictureOf(painting, n).areas.map(a => a.need));
export const isPainted = (painting, n) => roomOf(n) < painting.room || partOf(painting, n) >= 1;
export const isFinished = painting => isPainted(painting, painting.n);
/** As words: never 0% once it is started, never 100% before it is done. */
export const percentOf = (painting, n) => `${Math.max(1, Math.floor(partOf(painting, n) * 100))}%`;
export const totalPainted = painting => (painting.room - 1) * ROOM + inRoom(painting.room).filter(n => isPainted(painting, n)).length;
/** Every finished picture, the newest number first. */
export const paintedOf = painting => Array.from({ length: painting.room * ROOM }, (_, i) => painting.room * ROOM - i).filter(n => isPainted(painting, n));
/** The picture to go on with: the one on the easel, or else the first that is not painted. */
export const nextOf = painting => (isFinished(painting) ? inRoom(painting.room).find(n => !isPainted(painting, n)) : painting.n);

/** Marbles of a colour (or GOLD) that the open areas of the picture on the easel still need. */
export function leftOf(painting, colour, filled = filledOf(painting, painting.n)) {
  const picture = pictureOf(painting, painting.n);
  return openOf(picture, filled).reduce((left, i) => left + (picture.areas[i].c === colour ? picture.areas[i].need - filled[i] : 0), 0);
}

/** One more move on the picture on the easel. */
export const addMove = painting => ({ ...painting, moves: { ...painting.moves, [painting.n]: (painting.moves[painting.n] ?? 0) + 1 } });
/** The frame that picture n has, or can still get: { frame: 2 gold, 1 silver or 0, left: the moves left for it }. */
export function frameFor(painting, n) {
  const { goal } = pictureOf(painting, n);
  if (!goal) return { frame: 0, left: 0 };
  const made = painting.moves[n] ?? 0;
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

/** Put another picture of the open room on the easel. Anything else changes nothing. */
export const choose = (painting, n) => (roomOf(n) === painting.room && !isPainted(painting, n) ? { ...painting, n } : painting);

/**
 * Pours what the steps of a move cleared. Each step gets `paint`, for the screen:
 * { n, filled, jar, mix, drops: [{ row, col, c, area }] }, as it stands after the step; area -1 is the jar.
 */
export function pour(painting, steps) {
  const { n } = painting;
  const picture = pictureOf(painting, n);
  const { areas, layers } = picture;
  const filled = [...filledOf(painting, n)];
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
  const next = { ...painting, jar, mix, areas: { ...painting.areas, [n]: filled } };
  const { frame } = frameFor(painting, n);
  if (frame && isPainted(next, n)) next.frames = { ...next.frames, [n]: frame };
  const all = inRoom(painting.room).every(one => isPainted(next, one));
  return { steps: poured, painting: all ? openRoom(next) : next };
}

// ── Saving ───────────────────────────────────────────────────────────────────

/** What to keep of a game, after every move. */
export const paintingsSave = s => ({ ...s.painting, ...keepBoard(s) });

const count = v => Number.isInteger(v) && v >= 0;

/** Reads a save, for createInitialState. What is damaged starts again; nothing readable is null. */
export function readPaintings(text) {
  let save;
  try { save = JSON.parse(text); } catch { return null; }
  if (!count(save?.room) || save.room < 1) return null;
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
  let painting = { room: save.room, n: save.n, areas, jar, mix, from, themes, moves, frames };
  if (inRoom(save.room).every(n => isPainted(painting, n))) painting = openRoom(painting);
  const here = count(save.n) && roomOf(save.n) === painting.room && !isPainted(painting, save.n);
  painting.n = here ? save.n : inRoom(painting.room).find(n => !isPainted(painting, n));
  const marbles = isBoard(save.board) && Array.isArray(save.powerUps)
    && save.powerUps.every(p => save.board[p?.row]?.[p?.col]) ? { board: save.board, powerUps: save.powerUps } : {};
  return { ...painting, ...marbles };
}

/** Is this game less far than the one already stored, from another tab? Then it must not replace it. */
export function isLessPainted(save, stored) {
  const other = readPaintings(stored);
  const paint = one => sum(Object.values(one.areas).flat());
  return !!other && (other.room - save.room || paint(other) - paint(save)) > 0;
}
