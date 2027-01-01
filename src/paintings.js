/**
 * paintings.js: the rules of Paintings, with no React in them. Every marble that is
 * cleared becomes paint: it goes into an area of its colour in the picture, or else
 * into the jar. There is no clock, no move limit and no way to lose.
 *
 * painting: { room, n, areas, jar, mix }
 *   room  : the room that is open. Everything in the rooms before it is painted
 *   n     : the picture on the easel; right after the last one of a room it is still that one
 *   areas : for the pictures of this room that have paint, the marbles in each area
 *   jar   : marbles in the paint jar; JAR of them make a colour bomb (see addFromJar in game.js)
 *   mix   : the colour of each of them, the oldest first
 */
import { isBoard, keepBoard } from './daily';
import { colourOf } from './look';
import { GOLD, ROOM, pictureAt } from './pictures';

export const PAINTINGS_KEY = 'paintings'; // where it is saved
export const JAR = 12;
const BURST_SHARE = 3; // a burst clears the whole board: one in three of its marbles counts

export const newPaintings = () => ({ room: 1, n: 1, areas: {}, jar: 0, mix: [] });

export const roomOf = n => Math.ceil(n / ROOM);
export const inRoom = room => Array.from({ length: ROOM }, (_, i) => (room - 1) * ROOM + i + 1);
const sum = list => list.reduce((a, b) => a + b, 0);

/** The marbles in each area of picture n. */
export function filledOf(painting, n) {
  const { areas } = pictureAt(n);
  if (roomOf(n) < painting.room) return areas.map(a => a.need);
  return painting.areas[n] ?? areas.map(() => 0);
}
/** How much of picture n is painted, 0 to 1. */
export const partOf = (painting, n) => sum(filledOf(painting, n)) / sum(pictureAt(n).areas.map(a => a.need));
export const isPainted = (painting, n) => roomOf(n) < painting.room || partOf(painting, n) >= 1;
export const isFinished = painting => isPainted(painting, painting.n);
/** As words: never 0% once it is started, never 100% before it is done. */
export const percentOf = (painting, n) => `${Math.max(1, Math.floor(partOf(painting, n) * 100))}%`;
export const totalPainted = painting => (painting.room - 1) * ROOM + inRoom(painting.room).filter(n => isPainted(painting, n)).length;
/** Every finished picture, the newest number first. */
export const paintedOf = painting => Array.from({ length: painting.room * ROOM }, (_, i) => painting.room * ROOM - i).filter(n => isPainted(painting, n));
/** The picture to go on with: the one on the easel, or else the first that is not painted. */
export const nextOf = painting => (isFinished(painting) ? inRoom(painting.room).find(n => !isPainted(painting, n)) : painting.n);

/** Marbles of a colour (or GOLD) that the picture on the easel still needs. */
export function leftOf(painting, colour, filled = filledOf(painting, painting.n)) {
  return pictureAt(painting.n).areas.reduce((left, a, i) => left + (a.c === colour ? a.need - filled[i] : 0), 0);
}

/** Put another picture of the open room on the easel. Anything else changes nothing. */
export const choose = (painting, n) => (roomOf(n) === painting.room && !isPainted(painting, n) ? { ...painting, n } : painting);

/**
 * Pours what the steps of a move cleared. Each step gets `paint`, for the screen:
 * { n, filled, jar, mix, drops: [{ row, col, c, area }] }, as it stands after the step; area -1 is the jar.
 */
export function pour(painting, steps) {
  const { n } = painting;
  const { areas } = pictureAt(n);
  const filled = [...filledOf(painting, n)];
  let { jar, mix } = painting;
  const poured = steps.map((step) => {
    const drops = [];
    const drop = (ball, c) => {
      const area = areas.findLastIndex((a, i) => a.c === c && filled[i] < a.need); // what is in front first: it is never hidden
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
  const all = inRoom(painting.room).every(one => isPainted(next, one));
  return { steps: poured, painting: all ? { ...next, room: painting.room + 1, areas: {} } : next };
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
  const areas = {};
  inRoom(save.room).forEach((n) => {
    const own = save.areas?.[n];
    const needs = pictureAt(n).areas.map(a => a.need);
    if (Array.isArray(own) && own.length === needs.length && own.every(count)) areas[n] = own.map((v, i) => Math.min(v, needs[i]));
  });
  const jar = count(save.jar) ? Math.min(save.jar, JAR) : 0;
  const known = Array.isArray(save.mix) && save.mix.length === jar && save.mix.every(c => count(c) && c < GOLD);
  const mix = known ? save.mix : Array.from({ length: jar }, (_, i) => i % GOLD); // older saves have no colours
  const painting = { room: save.room, n: save.n, areas, jar, mix };
  if (inRoom(save.room).every(n => isPainted(painting, n))) Object.assign(painting, { room: save.room + 1, areas: {} });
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
