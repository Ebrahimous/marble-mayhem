/**
 * painter.js: puts circles, bands, shadows and marbles on one canvas, in the
 * order they are asked for. Sizes are CSS px. Uses WebGL; a device without it
 * gets a plainer 2D version with the same calls.
 *
 *   begin(W, H, scale, ground) ... rect circle arc shadow marbles ... end()
 */
import { MAIN, SHAPE, STRONG } from '../look';
import { REST } from './roll';
import { VERTEX, fragment, drawSymbols } from './marbleShader';

const hex = new Map();
function rgb(colour) { // '#rrggbb' to 0..1, as it is on screen
  if (!hex.has(colour)) hex.set(colour, [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16) / 255));
  return hex.get(colour);
}
const toLight = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lin = colour => rgb(colour).map(toLight);

// Colours and shapes that are simply filled: a band, a circle, a soft shadow or an arc.
const FLAT_VERTEX = `attribute vec2 p; attribute vec2 q; attribute vec4 c; attribute vec4 k; uniform vec2 size;
varying vec2 e; varying vec4 colour; varying vec4 kind;
void main(){ e = q; colour = c; kind = k; gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.); }`;
const FLAT_FRAGMENT = `precision highp float; varying vec2 e; varying vec4 colour; varying vec4 kind;
void main(){ float a = 1., r = length(e);
  if (kind.x > 3.5) a = clamp(kind.z - length(vec2(max(abs(e.x) - kind.y, 0.), e.y)) + .5, 0., 1.); // line: half its length y, half its width z
  else if (kind.x > 2.5) { // arc: radius y, half its width z, half its angle w; its middle points along +x
    float an = abs(atan(e.y, e.x));
    float d = an < kind.w ? abs(r - kind.y) : length(vec2(e.x, abs(e.y)) - kind.y * vec2(cos(kind.w), sin(kind.w)));
    a = clamp(kind.z - d + .5, 0., 1.);
  } else if (kind.x > 1.5) { // shadow
    float t = clamp((r * 128. - 50.) / 76., 0., 1.); a = t < .62 ? mix(.62, .26, t / .62) : mix(.26, 0., (t - .62) / .38);
  } else if (kind.x > .5) a = clamp(kind.y - r + .5, 0., 1.);
  a *= colour.a; gl_FragColor = vec4(colour.rgb * a, a); }`;
const FLOATS = 12;

/** Starts preparing a program. checked() waits until it is ready, and reports errors. */
function prepare(gl, vertex, frag) {
  const add = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, add(gl.VERTEX_SHADER, vertex));
  gl.attachShader(p, add(gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(p, 0, 'p');
  gl.linkProgram(p);
  return p;
}
function checked(gl, p) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('\n'));
  }
  return p;
}

// The two tones of each colour as light, ready to send.
const A = MAIN.map(lin);
const B = SHAPE.map(lin);
const HELP = STRONG.map(lin);
const GLOW = B.map((b, i) => b.map((v, j) => Math.min(1, v * 0.75 + A[i][j] * 0.45))); // what a marble throws on its neighbours
// The big marble has text on it: a calmer shape, and a deeper green so that white reads on it.
const DEEP = 0.68;
const BIG_A = A.map((a, i) => (i === 2 ? a.map(v => v * DEEP) : a));
const BIG_B = B.map((b, i) => b.map((v, j) => BIG_A[i][j] + (v * (i === 2 ? DEEP : 1) - BIG_A[i][j]) * 0.35));

class GLPainter {
  constructor(canvas, gl) {
    this.canvas = canvas;
    this.gl = gl;
    this.flat = new Float32Array(FLOATS * 6 * 400);
    this.count = 0;
    this.near = new Float32Array(24);
    this.where = new Float32Array(32);
    this.setup();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.setup(); this.onRestored?.(); });
  }

  setup() {
    const { gl } = this;
    this.lost = false;
    this.special = new Map(); // the shader of each power-up
    this.symbols = null;
    this.parallel = gl.getExtension('KHR_parallel_shader_compile');
    this.square = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.square);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.list = gl.createBuffer();
    this.flatProgram = checked(gl, prepare(gl, FLAT_VERTEX, FLAT_FRAGMENT));
    this.flatSize = gl.getUniformLocation(this.flatProgram, 'size');
    this.flatParts = [['p', 2, 0], ['q', 2, 2], ['c', 4, 4], ['k', 4, 8]].map(([n, size, at]) => [gl.getAttribLocation(this.flatProgram, n), size, at * 4]);
    this.plain = this.marbleProgram(prepare(gl, VERTEX, fragment()));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  marbleProgram(id) {
    const { gl } = this;
    checked(gl, id);
    const at = {};
    ['px', 'dim', 'fade', 'help', 'M', 'A', 'B', 'G', 'K', 'cnt', 'beat', 'T', 'D', 'Q', 'CA', 'CB'].forEach((n) => { at[n] = gl.getUniformLocation(id, n); });
    gl.useProgram(id);
    gl.uniform3fv(at.CA, A.flat());
    gl.uniform3fv(at.CB, B.flat());
    return { id, at };
  }

  /** Get the power-ups of one style ready, so none has to wait when it first appears. */
  loadPowerUps(style) {
    for (let u = 1; u <= 7; u++) this.powerUp(u, style);
  }

  /**
   * The shader of one power-up, or null while the browser still prepares it:
   * until then it is drawn as a plain marble, and the game never waits.
   */
  powerUp(u, v) {
    const { gl, parallel } = this;
    const key = `${u}/${v}`;
    let one = this.special.get(key);
    if (!one) {
      one = { id: prepare(gl, VERTEX, fragment(u, v)), made: null };
      this.special.set(key, one);
      if (!this.symbols) {
        this.symbols = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.symbols);
        this.drawSymbols();
      }
    }
    if (one.made) return one.made;
    if (parallel && !gl.isContextLost() && !gl.getProgramParameter(one.id, parallel.COMPLETION_STATUS_KHR)) {
      this.waiting = this.waiting ?? setTimeout(() => { this.waiting = null; this.onRestored?.(); }, 30);
      return null;
    }
    one.made = this.marbleProgram(one.id);
    return one.made;
  }

  /** Again once the display font has arrived: the numbers are drawn with it. */
  drawSymbols() {
    const { gl } = this;
    if (!this.symbols) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawSymbols());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  begin(W, H, scale, ground) {
    const { canvas, gl } = this;
    const w = Math.round(W * scale);
    const h = Math.round(H * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    this.scale = scale;
    this.w = w;
    this.h = h;
    this.count = 0;
    gl.viewport(0, 0, w, h);
    const c = rgb(ground);
    gl.clearColor(c[0], c[1], c[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  quad(x, y, hw, hh, qx, qy, colour, alpha, k0, k1, k2, k3, turn, spin = 0) {
    if (alpha <= 0) return;
    if (this.count === 400) this.flush();
    const s = this.scale;
    const c = rgb(colour);
    const cos = turn ? Math.cos(turn) : 1;
    const sin = turn ? Math.sin(turn) : 0;
    const sc = Math.cos(spin);
    const ss = Math.sin(spin);
    let i = this.count * 6 * FLOATS;
    const f = this.flat;
    for (let n = 0; n < 6; n++) {
      const a = n === 1 || n === 3 || n === 4 ? 1 : -1;
      const b = n === 2 || n === 4 || n === 5 ? 1 : -1;
      f[i++] = x * s + a * hw * sc - b * hh * ss; f[i++] = y * s + a * hw * ss + b * hh * sc;
      f[i++] = a * qx * cos + b * qy * sin; f[i++] = b * qy * cos - a * qx * sin;
      f[i++] = c[0]; f[i++] = c[1]; f[i++] = c[2]; f[i++] = Math.min(1, alpha);
      f[i++] = k0; f[i++] = k1; f[i++] = k2; f[i++] = k3;
    }
    this.count++;
  }

  rect(x, y, w, h, colour, alpha = 1) {
    if (w <= 0 || h <= 0) return;
    const s = this.scale;
    this.quad(x + w / 2, y + h / 2, w * s / 2, h * s / 2, 0, 0, colour, alpha, 0, 0, 0, 0);
  }

  circle(x, y, r, colour, alpha = 1) {
    if (r <= 0) return;
    const d = r * this.scale;
    this.quad(x, y, d + 1, d + 1, d + 1, d + 1, colour, alpha, 1, d, 0, 0);
  }

  shadow(x, y, r, alpha = 1) {
    const d = r * 1.26 * this.scale;
    this.quad(x + r * 0.14, y + r * 0.2, d, d, 1, 1, '#34221e', alpha, 2, 0, 0, 0);
  }

  /** Part of a ring with round ends. middle: the angle it is centred on, clockwise from the right. */
  arc(x, y, r, width, middle, half, colour, alpha = 1) {
    const d = r * this.scale;
    const w = width * this.scale / 2;
    this.quad(x, y, d + w + 1, d + w + 1, d + w + 1, d + w + 1, colour, alpha, 3, d, w, Math.min(half, Math.PI), middle);
  }

  /** A straight line with round ends. */
  line(x1, y1, x2, y2, width, colour, alpha = 1) {
    if (width <= 0) return;
    const s = this.scale;
    const long = Math.hypot(x2 - x1, y2 - y1) * s / 2;
    const w = width * s / 2;
    this.quad((x1 + x2) / 2, (y1 + y2) / 2, long + w + 1, w + 1, long + w + 1, w + 1, colour, alpha, 4, long, w, 0, 0, Math.atan2(y2 - y1, x2 - x1));
  }

  flush() {
    if (!this.count) return;
    const { gl } = this;
    gl.useProgram(this.flatProgram);
    gl.uniform2f(this.flatSize, this.w, this.h);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.list);
    gl.bufferData(gl.ARRAY_BUFFER, this.flat.subarray(0, this.count * 6 * FLOATS), gl.DYNAMIC_DRAW);
    this.flatParts.forEach(([at, size, offset]) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, FLOATS * 4, offset);
    });
    gl.drawArrays(gl.TRIANGLES, 0, this.count * 6);
    this.flatParts.forEach(([at]) => { if (at) gl.disableVertexAttribArray(at); });
    this.count = 0;
  }

  /**
   * list: { x, y, r, c, m, u, v, n (timer), beat, dim, big, alpha (not for power-ups) }.
   * near: cells this far apart light each other, 0 for none. help: Stronger shapes.
   */
  marbles(list, ground, near = 0, help = false) {
    if (!list.length) return;
    this.flush();
    const { gl, scale } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.square);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const G = lin(ground);
    const groups = new Map([[this.plain, []]]);       // marbles with the same shader together
    list.forEach((q) => {
      if (q.r <= 0.3) return;
      const made = (q.u && this.powerUp(q.u, q.v || 0)) || this.plain;
      if (!groups.has(made)) groups.set(made, []);
      groups.get(made).push(q);
    });
    groups.forEach((some, { id, at }) => {
      gl.useProgram(id);
      gl.uniform3fv(at.G, G);
      some.forEach((q) => {
        this.neighbours(q, list, near);
        gl.uniform3fv(at.T, this.near);
        gl.uniform4fv(at.D, this.where);
        const u = q.u || 0;
        const v = q.v || 0;
        const strong = help && !q.big && (u === 0 || u === 1 || u === 2 || u === 4 || (v === 1 && u !== 7));
        gl.uniform1i(at.K, q.c);
        gl.uniform3fv(at.A, (q.big ? BIG_A : A)[q.c]);
        gl.uniform3fv(at.B, (q.big ? BIG_B : strong ? HELP : B)[q.c]);
        if (u) {
          gl.uniform1f(at.cnt, Math.max(1, q.n ?? 8)); // there is no picture for 0
          gl.uniform1f(at.beat, q.beat || 0);
          gl.uniform1f(at.help, help ? 1 : 0);
        }
        gl.uniform1f(at.dim, q.dim || 0);
        gl.uniform1f(at.fade, q.alpha ?? 1);
        gl.uniform1f(at.px, 1 / (q.r * scale));
        gl.uniformMatrix3fv(at.M, false, q.m || REST);
        gl.uniform4f(at.Q, q.x * scale / this.w * 2 - 1, 1 - q.y * scale / this.h * 2, q.r * scale / this.w * 2, -q.r * scale / this.h * 2);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    });
  }

  neighbours(q, list, near) {
    this.where.fill(0);
    if (!near) return;
    let n = 0;
    for (let i = 0; i < list.length && n < 8; i++) {
      const o = list[i];
      const x = o.x - q.x;
      const y = o.y - q.y;
      if (o === q || Math.abs(x) > near * 1.32 || Math.abs(y) > near * 1.32) continue;
      const l = Math.hypot(x, y);
      const k = (near * 1.32 - l) / (near * 0.3);
      if (k <= 0 || l < 1) continue;
      const light = o.u === 7 ? [0.8, 0.8, 0.8] : GLOW[o.c];
      this.near.set(light, n * 3);
      this.where[n * 4] = x / l;
      this.where[n * 4 + 1] = y / l;
      this.where[n * 4 + 2] = Math.min(1, k);
      n++;
    }
  }

  end() { this.flush(); }

  /** Give the graphics memory back at once; phones allow only a few canvases. */
  close() { clearTimeout(this.waiting); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

const SIGNS = ['', '⚡︎', '✻', '●', '', '×2', '✿', '★'];

/** For devices without WebGL: the same colours and places, without the rolling shapes. */
class FlatPainter {
  constructor(canvas) { this.canvas = canvas; this.x = canvas.getContext('2d'); }

  begin(W, H, scale, ground) {
    const { canvas, x } = this;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    x.setTransform(scale, 0, 0, scale, 0, 0);
    this.rect(0, 0, W, H, ground);
  }

  fill(colour, alpha) { this.x.globalAlpha = Math.max(0, Math.min(1, alpha)); this.x.fillStyle = colour; }

  rect(x, y, w, h, colour, alpha = 1) { this.fill(colour, alpha); this.x.fillRect(x, y, w, h); }

  circle(x, y, r, colour, alpha = 1) {
    if (r <= 0) return;
    this.fill(colour, alpha);
    this.x.beginPath(); this.x.arc(x, y, r, 0, 7); this.x.fill();
  }

  shadow(x, y, r, alpha = 1) { this.circle(x + r * 0.14, y + r * 0.2, r, '#34221e', alpha * 0.3); }

  arc(x, y, r, width, middle, half, colour, alpha = 1) {
    const c = this.x;
    c.globalAlpha = alpha; c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, r, middle - half, middle + half); c.stroke();
  }

  line(x1, y1, x2, y2, width, colour, alpha = 1) {
    if (width <= 0) return;
    const c = this.x;
    c.globalAlpha = Math.max(0, Math.min(1, alpha)); c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  }

  marbles(list) {
    const c = this.x;
    list.forEach((q) => {
      if (q.r <= 0.3) return;
      const g = c.createRadialGradient(q.x - q.r * 0.35, q.y - q.r * 0.45, q.r * 0.1, q.x, q.y, q.r);
      g.addColorStop(0, q.u === 7 ? '#FFFFFF' : SHAPE[q.c]);
      g.addColorStop(1, q.u === 7 ? '#D8D4D0' : MAIN[q.c]);
      this.circle(q.x, q.y, q.r, g, q.alpha ?? 1);
      const sign = q.u === 4 ? String(q.n) : SIGNS[q.u || 0];
      if (!sign) return;
      c.fillStyle = q.c === 3 || q.c === 5 || q.u === 7 ? '#1E1A1C' : '#FFFFFF';
      c.font = `400 ${q.r}px Dela, system-ui, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(sign, q.x, q.y);
    });
  }

  drawSymbols() {}
  end() { this.x.globalAlpha = 1; }
  close() {}
}

/** style: the power-ups to get ready now (0 to 2), or null for none. */
export function createPainter(canvas, style = null) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return new FlatPainter(canvas);
  try {
    const painter = new GLPainter(canvas, gl);
    if (style != null) painter.loadPowerUps(style);
    return painter;
  } catch (e) {
    console.warn('Marbles: using the plain drawing.', e);
    const spare = document.createElement('canvas'); // a canvas cannot change its kind
    spare.className = canvas.className;
    spare.style.cssText = canvas.style.cssText;
    canvas.replaceWith(spare);
    return new FlatPainter(spare);
  }
}
