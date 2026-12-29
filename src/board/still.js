/**
 * still.js: pictures of marbles that do not move, for the menu and the other
 * screens. One hidden painter makes them all, because phones allow few of them.
 */
import { DISPLAY, PAPER } from '../look';
import { createPainter } from './painter';

let painter = null;
const pictures = new Set(); // functions that draw a picture again
const all = () => pictures.forEach(draw => draw());

/** Keeps `canvas` drawn. Returns { draw, stop }; job() gives { width, height, ground, paint(g) } and perhaps
 * compose(context, picture): how the picture gets on the canvas. */
export function picture(canvas, job) {
  if (!painter) {
    painter = createPainter(document.createElement('canvas'));
    painter.onRestored = all;
    document.fonts?.load(`20px ${DISPLAY}`).catch(() => {}).then(() => { painter.drawSymbols(); all(); });
  }
  const draw = () => {
    const { width, height, ground = PAPER, paint, compose } = job();
    if (painter.lost || !width || !height) return;
    painter.begin(width, height, Math.min(window.devicePixelRatio || 1, 3), ground);
    paint(painter);
    painter.end();
    canvas.width = painter.canvas.width;
    canvas.height = painter.canvas.height;
    const c = canvas.getContext('2d');
    if (!compose) { c.drawImage(painter.canvas, 0, 0); return; }
    c.scale(canvas.width / width, canvas.height / height);
    compose(c, painter.canvas);
  };
  pictures.add(draw);
  return { draw, stop: () => pictures.delete(draw) };
}
