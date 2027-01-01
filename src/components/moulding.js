/**
 * moulding.js: pictures of a silver and a gold frame, made by lighting a shape.
 * The shape is the height of the wood at every point: a profile from the outer edge (0) to the
 * picture (1), and on gold a row of beads. One small square frame is made per look and size;
 * paintMoulding cuts it up and puts it around any picture, with the sides repeated.
 */
const SIDE = 5;        // the length of a side between the corners, in widths of the frame
const BEADS = { at: 0.79, every: 0.2, r: 0.095 }; // `every` fits SIDE a whole number of times

// Points [from the outer edge, height], joined smoothly.
const PROFILE = {
  1: [[0, 0], [0.05, 0.3], [0.13, 0.36], [0.19, 0.3], [0.22, 0.24], [0.3, 0.16], [0.48, 0.1], [0.66, 0.15], [0.74, 0.24], [0.78, 0.22], [0.84, 0.31], [0.9, 0.3], [1, 0.1]],
  2: [[0, 0], [0.04, 0.2], [0.1, 0.25], [0.15, 0.2], [0.17, 0.17], [0.24, 0.32], [0.36, 0.44], [0.48, 0.41], [0.58, 0.28], [0.65, 0.17], [0.69, 0.12], [0.89, 0.12], [0.92, 0.17], [0.96, 0.15], [1, 0.04]],
};
// From shade to light.
const METAL = {
  1: [[0, 34, 34, 38], [0.22, 92, 94, 100], [0.45, 160, 163, 168], [0.65, 212, 214, 217], [0.82, 244, 245, 245], [1, 255, 255, 255]],
  2: [[0, 46, 24, 4], [0.22, 110, 66, 14], [0.45, 176, 120, 30], [0.65, 222, 172, 66], [0.82, 248, 218, 128], [1, 255, 250, 224]],
};
const LIGHT = [-0.46, -0.66, 0.59];

const smooth = t => t * t * (3 - 2 * t);
function along(points, x) {
  let i = 1;
  while (i < points.length - 1 && points[i][0] < x) i++;
  const [a, b] = [points[i - 1], points[i]];
  return { a, b, t: Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))) };
}

function draw(frame, wide) {
  const size = wide * (2 + SIDE);
  const profile = Float32Array.from({ length: 1025 }, (_, i) => {
    const { a, b, t } = along(PROFILE[frame], i / 1024);
    return a[1] + (b[1] - a[1]) * smooth(t);
  });
  const end = 2 + SIDE;
  const height = (px, py) => {
    const [x, y] = [Math.min(px, end - px), Math.min(py, end - py)];
    const d = Math.min(x, y);
    const h = profile[Math.round(Math.min(1, Math.max(0, d)) * 1024)];
    if (frame !== 2) return h;
    // Beads sit at the same steps from every corner, so one of them is exactly in the corner.
    const run = Math.max(x, y) - BEADS.at;
    const off = run - Math.round(run / BEADS.every) * BEADS.every;
    const far = (off * off + (d - BEADS.at) ** 2) / BEADS.r ** 2;
    return far < 1 ? Math.max(h, 0.1 + 0.13 * Math.sqrt(1 - far)) : h;
  };
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const image = g.createImageData(size, size);
  const e = 0.5 / wide;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      if (i >= wide && i < size - wide && j >= wide && j < size - wide) continue; // the picture is there
      const [x, y] = [(i + 0.5) / wide, (j + 0.5) / wide];
      const nx = (height(x - e, y) - height(x + e, y)) / (2 * e);
      const ny = (height(x, y - e) - height(x, y + e)) / (2 * e);
      const long = Math.hypot(nx, ny, 1);
      const lit = (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) / long;
      // Grooves are darker than the ridges around them.
      const r = 0.05;
      const deep = (height(x - r, y) + height(x + r, y) + height(x, y - r) + height(x, y + r)) / 4 - height(x, y);
      const shine = Math.max(0, lit) ** 14 * 0.3;
      const tone = Math.min(1, Math.max(0, 0.21 + 0.68 * Math.max(0, lit) + shine - 2.2 * Math.max(0, deep) + 0.5 * Math.max(0, -deep)));
      const { a, b, t } = along(METAL[frame], tone);
      const at = (j * size + i) * 4;
      for (let k = 0; k < 3; k++) image.data[at + k] = a[k + 1] + (b[k + 1] - a[k + 1]) * t;
      image.data[at + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

const made = {};
/** Draws the frame on a canvas that is `width` by `height` points, `thick` points wide. */
export function paintMoulding(canvas, frame, thick, width, height) {
  const wide = thick <= 7 ? 20 : thick <= 14 ? 40 : thick <= 32 ? 64 : 96; // pixels across the frame
  const from = made[`${frame}-${wide}`] ??= draw(frame, wide);
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  // Every piece begins and ends on a whole pixel, or hairlines show between them.
  const [W, H, t] = [width, height, thick].map(v => Math.round(v * dpr));
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const far = wide * (1 + SIDE);
  for (const [x, fromX] of [[0, 0], [W - t, far]]) {
    for (const [y, fromY] of [[0, 0], [H - t, far]]) g.drawImage(from, fromX, fromY, wide, wide, x, y, t, t);
  }
  const cuts = (long) => {
    const many = Math.max(1, Math.round(long / (t * SIDE)));
    return Array.from({ length: many + 1 }, (_, i) => t + Math.round(long * i / many));
  };
  cuts(W - 2 * t).forEach((x, i, all) => {
    if (i) for (const [y, fromY] of [[0, 0], [H - t, far]]) g.drawImage(from, wide, fromY, wide * SIDE, wide, all[i - 1], y, x - all[i - 1], t);
  });
  cuts(H - 2 * t).forEach((y, i, all) => {
    if (i) for (const [x, fromX] of [[0, 0], [W - t, far]]) g.drawImage(from, fromX, wide, wide, wide * SIDE, x, all[i - 1], t, y - all[i - 1]);
  });
}
