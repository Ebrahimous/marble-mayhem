/** words.js: real text that is placed over a canvas. */
import { DISPLAY } from '../look';

let measure = null;
/** Width of a text in the display font, in px. */
export function widthOf(text, size) {
  measure = measure ?? document.createElement('canvas').getContext('2d');
  measure.font = `400 ${size}px ${DISPLAY}`;
  return measure.measureText(text).width;
}

/** An outline that every browser can draw. */
export const outline = (colour, px) => Array.from({ length: 16 }, (_, i) => {
  const a = i / 8 * Math.PI;
  return `${(Math.cos(a) * px).toFixed(1)}px ${(Math.sin(a) * px).toFixed(1)}px 0 ${colour}`;
}).join(',');

/** Put a label where `w` says (see rowLabel in board/looks.js), or hide it. */
export function placeWords(node, w) {
  node.style.visibility = w ? 'visible' : 'hidden';
  if (!w) return;
  if (node.textContent !== w.text) node.textContent = w.text;
  const size = Math.min(w.size, w.size * w.room / widthOf(w.text, w.size));
  node.style.opacity = w.alpha ?? 1;
  node.style.fontSize = `${size}px`;
  node.style.textShadow = w.outline ? outline('#FFFFFF', 3) : 'none';
  node.style.transform = `translate(${w.x}px, ${w.y}px) translate(-50%, -50%) scale(${w.scale})`;
}
