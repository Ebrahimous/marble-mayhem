/**
 * title.js: the name of the game, for the menu. Its letters are wet ink, and its
 * "o" is the red marble of the app icon, lying in a blot of its own paint.
 *
 * The letters are the outlines of Dela Gothic One, set closer together, with runs
 * added. They are paths, so the title never waits for the font.
 * Units: 1000 to `size`, x from the left of the M, y up from the line it stands on.
 */
import { FLAT, INK } from '../look';
import { drawPuddle } from './spill';

const LETTERS = [ // where each one starts, and its outline
  [-40, 'M975 726 1053 0H794L778 518L678 0H416L314 514L299 0H40L118 726H458L545 253L621 726Z'],
  [1031, 'M681 166Q681 132 689 118Q697 104 721 98L717 4Q685 -1 662 -3Q638 -5 599 -5Q513 -5 485 34Q457 72 457 132V157Q428 75 372 35Q317 -5 231 -5Q131 -5 80 35Q30 75 30 154Q30 219 73 256Q116 293 206 307Q130 361 54 401Q114 477 191 516Q268 556 378 556Q532 556 606 490Q681 423 681 285ZM239 312Q299 319 389 319Q426 319 441 328Q456 337 456 351Q456 363 441 372Q426 380 399 380Q348 380 309 363Q270 346 239 312ZM457 236V262Q433 250 404 244Q375 237 334 231L298 225Q242 214 242 187Q242 158 294 158Q350 158 395 180Q440 201 457 236Z'],
  [1758, 'M272 398Q314 549 481 549Q510 549 537 545L505 321Q433 348 387 348Q330 348 303 314Q276 280 276 223V224L275 158Q275 87 279 0H40Q48 144 48 272Q48 400 40 546Q106 543 141 543Q178 543 242 546Z'],
  [2299, 'M704 267Q704 191 675 128Q646 64 594 27Q542 -10 477 -10Q401 -10 345 22Q289 55 261 125L232 0H40Q46 188 46 389Q46 592 40 778H266L263 655Q258 525 258 423Q285 491 340 524Q396 556 474 556Q541 556 594 516Q646 475 675 408Q704 342 704 267ZM476 273Q476 319 446 348Q415 376 370 376Q347 376 322 366Q297 355 279 332Q261 308 261 273Q261 211 289 184Q317 158 372 158Q420 158 448 190Q476 222 476 273Z'],
  [3010, 'M274 216Q274 67 276 0H40L41 113Q43 299 43 400Q43 496 41 672L40 780H276Q274 638 274 548Q274 448 275 400Q274 340 274 216Z'],
  [4040, 'M493 367Q401 373 325 376L324 270Q324 216 348 186Q371 155 431 155Q454 155 475 159Q471 122 471 84Q471 66 473 2Q429 -6 399 -8Q369 -10 321 -10Q204 -10 156 46Q107 103 107 204L108 373Q61 371 10 367V544Q62 544 98 577Q134 610 141 656H413Q362 586 300 544H493Z'],
];
const RUN = { x: 3177, top: 30, half: 96, down: 225, r: 52 }; // the l runs: its middle, half its width, how far down the bead hangs
const SHINES = [[136, 640, 116, 470], [2398, 700, 2396, 500], [3109, 700, 3107, 500]]; // from x, y to x, y

const O = { x: 3670, y: 345, r: 398 }; // the marble: it lies a little over the l and the t
export const WIDTH = 4535;             // of the whole word

const BLOT = {
  waves: 1.8,
  bulges: [[-2.62, 0.34, 0.3], [2.75, 0.2, 0.35], [1.9, 0.12, 0.3], [0.75, 0.3, 0.35], [-0.9, 0.16, 0.35]],
  runs: [[1.42, 1.55, 0.3, 0.1], [-2.35, -2.2, 0.22, 0.09], [2.3, 2.15, 0.2, 0.085]],
  drops: [[1.68, 0.34, 0.07], [-2.0, 0.17, 0.085], [-1.86, 0.2, 0.045], [2.12, 0.34, 0.06]],
  shine: [-1.95, -1.6],
};

// The opening: the marble falls, bounces once and lies still, while its paint splashes out.
export const OPENING_MS = 800;
const LAND = 0.35;   // when it lands, and where the bounce ends, as parts of the whole
const REST = 0.6;
const BOUNCE = 0.28; // how high, in radii
const part = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));

/** At t, from 0 to 1. fall: how much of the fall is left. bounce: how high it is after that, in radii. splash: how far the paint is. */
export function openingAt(t) {
  const down = part(t, 0, LAND);
  const up = part(t, LAND, REST);
  return { fall: 1 - down * down, bounce: BOUNCE * 4 * up * (1 - up), splash: part(t, LAND, 1) };
}

/** The blot on its way out from under the marble; u goes from 0 to 1, and 1 is the blot itself. */
export function blotAt(u) {
  const whole = { shape: BLOT, x: O.x + 130, rx: 900, ry: 540 };
  if (u >= 1) return whole;
  const v = part(u, 0, 0.7) - 1;
  const k = 1 + 2.4 * v ** 3 + 1.4 * v ** 2;    // a little too far, and back
  const fly = 1 - (1 - part(u, 0, 0.8)) ** 3;   // the drops
  const flow = 1 - (1 - part(u, 0.2, 1)) ** 2;  // the runs come last
  return {
    shape: {
      ...BLOT,
      runs: BLOT.runs.map(([a, turn, long, bead]) => [a, turn, long * flow, bead * flow]),
      drops: BLOT.drops.map(([a, away, r]) => [a, away * fly, r * fly]),
    },
    x: O.x + 130 * k, rx: 900 * k, ry: 540 * k,
  };
}

/** Where the marble goes, when the word starts at x and stands on the line y. */
export const titleMarble = ({ x, y, size }) => ({ x: x + O.x * size / 1000, y: y - O.y * size / 1000, r: O.r * size / 1000 });

function run(path, { x, top, half, down, r }) { // the same way round as the letters, or the overlap would be a hole
  const end = top - down;
  const neck = r * 0.6;
  path.moveTo(x + half, top);
  path.quadraticCurveTo(x + neck, top - down * 0.2, x + neck, end);
  path.lineTo(x - neck, end);
  path.quadraticCurveTo(x - neck, top - down * 0.2, x - half, top);
  path.closePath();
  path.moveTo(x + r, end);
  path.arc(x, end, r, 0, 2 * Math.PI, true);
}

/** Everything but the marble. scale: canvas px in one CSS px. runs: whether there is room for ink under the l.
 * splash: how far the blot is, in the opening. */
export function drawTitle(c, { x, y, size }, scale, runs = true, splash = 1) {
  const e = size / 1000;
  if (splash > 0) {
    const blot = blotAt(splash);
    drawPuddle(c, blot.shape, { x: x + blot.x * e, y: y - 350 * e, rx: blot.rx * e, ry: blot.ry * e }, FLAT[0], scale);
  }
  const word = new Path2D();
  LETTERS.forEach(([at, d]) => word.addPath(new Path2D(d), new DOMMatrix([1, 0, 0, 1, at, 0])));
  if (runs) run(word, RUN);
  c.save();
  c.translate(x, y);
  c.scale(e, -e);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = 22; // rounds the corners, as thick paint does
  [['rgba(52,34,30,0.18)', 26, -46], [INK, 0, 0]].forEach(([colour, dx, dy]) => {
    c.save();
    c.translate(dx, dy);
    c.fillStyle = colour;
    c.fill(word);
    if (colour === INK) { c.strokeStyle = INK; c.stroke(word); }
    c.restore();
  });
  c.strokeStyle = 'rgba(255,255,255,0.9)';
  c.lineWidth = 36;
  SHINES.forEach(([x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); });
  c.restore();
}
