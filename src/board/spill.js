/**
 * spill.js: puddles of wet paint, for the menu. A puddle is a soft box that
 * bulges here and there, with runs that end in a round bead, and loose drops.
 * The box itself is always covered with paint, so words are safe in it.
 *
 * Angles go clockwise from the right, as on a circle pressed into the box.
 * Lengths are parts of `size`, half the height of the box.
 */
const CORNER = 2.5; // 2 is an ellipse, more is squarer
const POINTS = 120;
const TURN = 2 * Math.PI;

/** The place on the edge in direction a, seen from the middle. */
function edge({ bulges, waves = 1 }, a, rx, ry) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  let k = (Math.abs(c) ** CORNER + Math.abs(s) ** CORNER) ** (-1 / CORNER);
  k *= 1 + 0.018 * waves * (2 + Math.sin(3 * a + waves) + Math.sin(5 * a + 2 * waves));
  let far = 0;
  bulges.forEach(([at, long, wide]) => {
    const d = Math.atan2(Math.sin(a - at), Math.cos(a - at)) / wide;
    far += long * Math.exp(-d * d);
  });
  far *= Math.min(rx, ry);
  return [c * (rx * k + far), s * (ry * k + far)];
}

/** The puddle without its runs and drops. */
function body(shape, { x, y, rx, ry }, path = new Path2D()) {
  const at = [];
  for (let i = 0; i < POINTS; i++) {
    const [dx, dy] = edge(shape, i / POINTS * TURN, rx, ry);
    at.push([x + dx, y + dy]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  path.moveTo(...mid(at[POINTS - 1], at[0]));
  at.forEach((p, i) => path.quadraticCurveTo(...p, ...mid(p, at[(i + 1) % POINTS])));
  path.closePath();
  return path;
}

/** Everything of a puddle, as one path. */
function whole(shape, box) {
  const { x, y, rx, ry } = box;
  const size = Math.min(rx, ry);
  const path = body(shape, box);
  shape.runs.forEach(([a, turn, long, bead]) => {
    const [ex, ey] = edge(shape, a, rx, ry);
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const r = bead * size;
    const l = long * size;
    const to = (along, side) => [x + ex + c * along - s * side, y + ey + s * along + c * side];
    path.moveTo(...to(-r * 1.6, -r * 2.6));           // wide where it leaves the puddle
    path.quadraticCurveTo(...to(l * 0.3, -r * 0.35), ...to(l, -r * 0.62));
    path.lineTo(...to(l, r * 0.62));
    path.quadraticCurveTo(...to(l * 0.3, r * 0.35), ...to(-r * 1.6, r * 2.6));
    path.closePath();
    const [bx, by] = to(l, 0);
    path.moveTo(bx + r, by);
    path.arc(bx, by, r, 0, TURN);
  });
  shape.drops.forEach(([a, away, r, turn = 0]) => {
    const [ex, ey] = edge(shape, a, rx, ry);
    const l = Math.hypot(ex, ey);
    const px = x + ex + ex / l * away * size;
    const py = y + ey + ey / l * away * size;
    path.moveTo(px + Math.cos(turn) * r * size, py + Math.sin(turn) * r * size);
    path.ellipse(px, py, r * size, r * size * 0.84, turn, 0, TURN);
  });
  return path;
}

/** Paints a puddle on `c`, scaled by `scale`: thick, wet and lit from the top left like the marbles. */
export function drawPuddle(c, shape, box, colour, scale) {
  const path = whole(shape, box);
  const layer = document.createElement('canvas');
  layer.width = c.canvas.width;
  layer.height = c.canvas.height;
  const g = layer.getContext('2d');
  /** The part of the paint that another copy, moved by (dx, dy), leaves free: one side of its edge. */
  const side = (dx, dy, tint) => {
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, layer.width, layer.height);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = tint;
    g.fill(path);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    g.translate(dx, dy);
    g.fill(path);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(layer, 0, 0); c.restore();
  };
  const u = box.ry / 78; // everything a little finer on a small puddle
  c.save();
  c.translate(2 * u, 4 * u);
  c.fillStyle = 'rgba(52,34,30,0.15)';
  c.fill(path);
  c.translate(-2 * u, -4 * u);
  c.fillStyle = colour;
  c.fill(path);
  side(-3.5 * u, -5.5 * u, 'rgba(52,34,30,0.06)');
  side(-1.6 * u, -2.6 * u, 'rgba(52,34,30,0.10)');
  side(1.6 * u, 2.4 * u, 'rgba(255,255,255,0.42)');
  // the shine: a short stroke and a dot that follow the edge
  c.strokeStyle = 'rgba(255,255,255,0.72)';
  c.lineCap = 'round';
  c.lineWidth = 5 * u;
  const [from, to] = shape.shine;
  const inside = (a) => {
    const [dx, dy] = edge(shape, a, box.rx, box.ry);
    const l = Math.hypot(dx, dy);
    const n = [dx / box.rx ** 2, dy / box.ry ** 2]; // the way in, straight across the edge
    const m = Math.hypot(...n);
    return l ? [box.x + dx - n[0] / m * 12 * u, box.y + dy - n[1] / m * 12 * u] : [box.x, box.y];
  };
  c.beginPath();
  for (let i = 0; i <= 14; i++) c.lineTo(...inside(from + (to - from) * i / 14));
  c.stroke();
  c.beginPath();
  c.lineTo(...inside(to + (to - from) * 0.32));
  c.lineTo(...inside(to + (to - from) * 0.33));
  c.stroke();
  c.restore();
}

const ease = u => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

/** The same puddle on its way to cover a screen of W by H; u goes from 0 to 1. */
export function drawFlood(c, shape, { x, y, rx, ry }, colour, W, H, u) {
  const all = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.05;
  const k = ease(Math.min(1, u));
  c.fillStyle = colour;
  c.fill(body(shape, { x, y, rx: rx + (Math.max(all, rx) - rx) * k, ry: ry + (all - ry) * k }));
}
