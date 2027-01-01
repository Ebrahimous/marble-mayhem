// The mockup: menu, gallery, a painting in progress and a finished one. The marbles,
// the rules and the sounds are the game's own. Nothing is saved.
import { createInitialState, gameReducer } from '../../../src/game';
import { buildFrames, stepEvent, SLIDE_MS } from '../../../src/playback';
import { BURST_EVERY } from '../../../src/combo';
import { INK, PAPER, FLAT, colourOf } from '../../../src/look';
import { Scene } from '../../../src/board/scene';
import { drawLook, rowLabel } from '../../../src/board/looks';
import { createPainter } from '../../../src/board/painter';
import { picture } from '../../../src/board/still';
import { pose, random, REST } from '../../../src/board/roll';
import { drawPuddle } from '../../../src/board/spill';
import { drawTitle, titleMarble, WIDTH } from '../../../src/board/title';
import { placeWords } from '../../../src/components/words';
import * as sfx from '../../../src/sounds';
import { pictureAt, TONES, GOLD, ROOM } from './pictures';

const $ = id => document.getElementById(id);
const phone = $('phone');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const JAR = 12; // marbles that fill the paint jar

// What is painted so far: for each picture, by its number, the marbles in each area.
// The player of the mockup is in room 8: everything before number 46 hangs in the gallery.
const START = 46;
const painted = {};
const full = n => pictureAt(n).areas.map(a => a.need);
const done = n => (painted[n] ??= n < START ? full(n) : pictureAt(n).areas.map(() => 0));
painted[START] = full(START).map((need, i) => (i < 4 ? need : Math.floor(need * [0.55, 0.3, 0.7, 0.15, 0.4][i % 5])));
const sum = list => list.reduce((a, b) => a + b, 0);
const part = n => sum(done(n)) / sum(full(n));
const whole = n => part(n) >= 1;
const percent = n => `${Math.max(1, Math.floor(part(n) * 100))}%`;
const roomOf = n => Math.ceil(n / ROOM);
const inRoom = k => Array.from({ length: ROOM }, (_, i) => (k - 1) * ROOM + i + 1);
const nextOne = () => { let n = START; while (whole(n)) n++; return n; };
const total = () => { let t = START - 1; for (const n in painted) if (n >= START && whole(n)) t++; return t; };
const words = n => n.toLocaleString('en');
let current = START;
let room = roomOf(START); // the room on show in the gallery
let jar = 7;

// ── A picture ────────────────────────────────────────────────────────────────

const NS = 'http://www.w3.org/2000/svg';
const ruler = document.createElementNS(NS, 'svg');
ruler.style.cssText = 'position:absolute;width:0;height:0';
document.body.append(ruler);
const sizes = {};
/** Where each area is, kept inside the picture. */
const boxes = n => (sizes[n] ??= pictureAt(n).areas.map(({ d }) => {
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  ruler.append(path);
  const b = path.getBBox();
  path.remove();
  const [x, y] = [Math.max(0, b.x), Math.max(0, b.y)];
  return { x, y, width: Math.min(340, b.x + b.width) - x, height: Math.min(200, b.y + b.height) - y };
}));
const WAVE = `M-40 0${'q10 -7 20 0t20 0'.repeat(11)}V260H-40Z`;
const levelAt = (i, n, f) => { const b = boxes(i)[n]; return b.y + b.height * (1 - f) + (f >= 1 ? -8 : f > 0 ? 0 : 12); };
let made = 0;

/** Paint stands in each area as high as its share of marbles; a full area shows its details. */
function draw(i, finished = whole(i)) {
  const id = `p${++made}`;
  const { name, areas } = pictureAt(i);
  const some = done(i);
  return `<svg class="pic" viewBox="0 0 340 200" role="img" aria-label="${name}">${areas.map(({ c, t, need, d, more }, n) => {
    const f = finished ? 1 : some[n] / need;
    const colour = TONES[c][t];
    const clip = finished && !more ? '' : `<clipPath id="${id}-${n}"><path d="${d}"/></clipPath>`;
    const level = finished ? '' : `<path class="level" d="${WAVE}" fill="${colour}" style="transform:translateY(${levelAt(i, n, f)}px)"/>`;
    return `${clip}<g class="area${f >= 1 ? ' full' : ''}${c === GOLD ? ' gold' : ''}" data-n="${n}" style="--c:${colour}"><path class="blank" d="${d}"/>${clip && `<g clip-path="url(#${id}-${n})">${level}<g class="more">${more || ''}</g></g>`}</g>`;
  }).join('')}</svg>`;
}

// ── Screens ──────────────────────────────────────────────────────────────────

const NOTES = {
  menu: ['On the menu', 'Paintings becomes the fourth mode. Its line always shows the picture you are working on, so there is something to return to.'],
  gallery: ['The gallery', 'Every room holds six pictures. Use the arrows to walk back through everything you have painted. The sixth is a masterpiece with more areas and some gold leaf.'],
  game: ['Painting', 'Swipe the marbles. Each match pours into an area of its colour. The strip follows the paint; tap it to see the whole picture. It also opens when an area is finished, and the next swipe closes it. Gold leaf, in masterpieces only, grows with matches of four or more and with combos.'],
  finished: ['Finished', 'A calm end. The next picture is ready, and it is never the same one twice.'],
  endless: ['They never run out', 'The game composes each picture from its number, so there is always another one and everyone’s number 500 is the same. This page is only for you to judge the pictures; it would not be in the game.'],
};
let W = 0;
let H = 0;
let at = '';
function go(name) {
  if (name === at && name !== 'gallery') return;
  if (at === 'game') settle();
  at = name;
  document.querySelectorAll('.screen').forEach(s => { s.hidden = s.id !== name; });
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.go === name));
  $('note').innerHTML = `<h2>${NOTES[name][0]}</h2><p>${NOTES[name][1]}</p>`;
  ({ menu: showMenu, gallery: showGallery, game: showGame, finished: showFinished, endless: showEndless })[name]();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  sfx.playClick();
  if (b.dataset.pic) current = Number(b.dataset.pic);
  if (b.dataset.go === 'game' && whole(current)) current = nextOne();
  if (b.dataset.go === 'gallery') room = roomOf(current);
  go(b.dataset.go);
});

/** Small still marbles on a canvas. */
function marblesOn(canvas, w, h, list, ground) {
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  picture(canvas, () => ({ width: w, height: h, ground, paint: (g) => { list.forEach(q => g.shadow(q.x, q.y, q.r)); g.marbles(list, ground); } })).draw();
}

// ── Menu: as MenuScreen.js, with a fourth puddle ─────────────────────────────

const LEFT = [{
  waves: 1, bulges: [[-0.95, 0.62, 0.42], [2.55, 0.16, 0.3]], runs: [[2.35, 2.0, 0.34, 0.1], [-2.55, -2.5, 0.22, 0.085]],
  drops: [[2.75, 0.2, 0.09], [-2.2, 0.2, 0.05], [-1.98, 0.14, 0.07]], shine: [-2.75, -2.1],
}, {
  waves: 2.1, bulges: [[0.95, 0.3, 0.42], [-0.8, 0.22, 0.35], [2.7, 0.1, 0.3]], runs: [[2.25, 1.9, 0.3, 0.1], [-2.6, -2.7, 0.2, 0.085]],
  drops: [[2.6, 0.24, 0.09], [-2.2, 0.16, 0.055]], shine: [-2.75, -2.1],
}];
const RIGHT = [{
  waves: 1.4, bulges: [[-2.35, 0.3, 0.4], [2.2, 0.26, 0.4], [0.15, 0.1, 0.4]], runs: [[0.62, 0.75, 0.26, 0.1], [-0.55, -0.75, 0.2, 0.08]],
  drops: [[0.3, 0.14, 0.06], [0.85, 0.34, 0.085], [-0.85, 0.24, 0.06]], shine: [-1.75, -1.25],
}, {
  waves: 1.9, bulges: [[-2.1, 0.2, 0.4], [0.2, 0.12, 0.4]], runs: [[0.7, 0.9, 0.24, 0.1], [-0.6, -0.6, 0.2, 0.08]],
  drops: [[0.4, 0.14, 0.07], [-0.8, 0.24, 0.06]], shine: [-1.75, -1.25],
}];
function showMenu() {
  const rows = [
    ['Timed', '1 minute, power-ups', 3, null], ['Relax', 'No timer', 2, null],
    ['Paintings', whole(current) ? `${total()} painted` : `Picture ${words(current)}, ${percent(current)} painted`, 4, 'gallery'], ['Daily', '20 moves, new every day', 1, null],
  ];
  const big = H >= 708;
  const from = big ? 126 : 100;
  const pitch = Math.min(158, (H - 84 - from) / 4);
  const r = pitch * 0.33;
  const first = from + (H - 84 - from - 4 * pitch) / 2 + pitch / 2;
  const title = { x: 22, y: big ? 80 : 64, size: Math.min(big ? 78 : 64, (W - 40) / WIDTH * 1000) };
  const rand = random(5);
  const list = rows.map(([, , c], i) => ({ x: i % 2 ? W - r - 28 : 30 + r, y: first + i * pitch, r, c, m: pose(rand) }));
  const pool = i => (i % 2 ? [-44, W - 8] : [14, W + 44]);
  picture($('menuArt'), () => ({
    width: W, height: H, ground: PAPER,
    paint: g => g.marbles([...list, { ...titleMarble(title), c: 0, m: pose(random(9)) }], PAPER),
    compose: (c, all) => {
      const s = all.width / W;
      c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
      rows.forEach(([, , colour], i) => {
        const [a, b] = pool(i);
        drawPuddle(c, (i % 2 ? RIGHT : LEFT)[i >> 1], { x: (a + b) / 2, y: first + i * pitch, rx: (b - a) / 2, ry: pitch * 0.47 }, FLAT[colour], s);
      });
      drawTitle(c, title, s, big);
      [...list, titleMarble(title)].forEach((q) => {
        const glow = c.createRadialGradient(q.x + q.r * 0.14, q.y + q.r * 0.2, q.r * 0.7, q.x + q.r * 0.14, q.y + q.r * 0.2, q.r * 1.26);
        glow.addColorStop(0, 'rgba(52,34,30,0.42)'); glow.addColorStop(1, 'rgba(52,34,30,0)');
        c.fillStyle = glow; c.fillRect(q.x - q.r * 1.3, q.y - q.r * 1.3, q.r * 3, q.r * 3);
        c.save(); c.beginPath(); c.arc(q.x, q.y, q.r - 0.5, 0, 7); c.clip();
        const d = q.r + 1;
        c.drawImage(all, (q.x - d) * s, (q.y - d) * s, d * 2 * s, d * 2 * s, q.x - d, q.y - d, d * 2, d * 2);
        c.restore();
      });
    },
  })).draw();
  $('modes').innerHTML = rows.map(([name, words, , to], i) => `<${to ? 'button data-go="gallery"' : 'div'} class="mode" style="top:${first + i * pitch - pitch / 2 + 4}px;height:${pitch - 8}px;${i % 2 ? 'left:22px' : `left:${48 + 2 * r}px`}">
    <b style="font-size:${big ? 33 : 27}px">${name}</b><span>${words}</span></${to ? 'button' : 'div'}>`).join('');
}

// ── Gallery ──────────────────────────────────────────────────────────────────

let hung = -1; // the picture that was just hung up
function showGallery() {
  const list = inRoom(room);
  const ready = list.filter(whole).length;
  const last = roomOf(nextOne());
  $('roomName').textContent = `Room ${words(room)}`;
  $('count').textContent = ready === ROOM ? 'All painted' : `${ready} of ${ROOM} painted`;
  $('total').textContent = `${words(total())} painted`;
  $('before').disabled = room === 1;
  $('after').disabled = room >= last;
  $('wall').className = ready === ROOM ? 'goldFrames' : '';
  $('wall').innerHTML = list.map((n) => {
    const { name, grand } = pictureAt(n);
    const ok = whole(n);
    const tag = ok ? 'div' : 'button';
    return `<${tag} class="frame${ok ? ' ready' : ''}${n === hung ? ' hung' : ''}" ${ok ? '' : `data-go="game" data-pic="${n}"`}>${draw(n)}<b>${ok || part(n) ? name : grand ? 'Masterpiece' : `Number ${words(n)}`}</b><span>${ok ? `Number ${words(n)}` : part(n) ? `${percent(n)} painted` : 'Not started'}</span></${tag}>`;
  }).join('');
  hung = -1;
  $('reward').textContent = ready === ROOM ? 'This room is finished, so its frames are gold.' : 'Finish the room to turn its frames gold. Every fifth room also brings a new marble look.';
  const next = whole(current) ? nextOne() : current;
  $('goOn').textContent = `${part(next) ? 'Go on with' : 'Start'} number ${words(next)}`;
  $('goOn').dataset.pic = next;
  marblesOn($('iceArt'), 52, 52, [{ x: 25, y: 24, r: 21, c: 5, m: REST }], PAPER);
}
$('before').onclick = () => { room--; sfx.playClick(); showGallery(); };
$('after').onclick = () => { room++; sfx.playClick(); showGallery(); };

// ── A look at the pictures to come, only in the mockup ───────────────────────

let from = START + 3;
function showEndless() {
  $('many').innerHTML = Array.from({ length: 12 }, (_, i) => `<div class="frame ready">${draw(from + i, true)}<b>${pictureAt(from + i).name}</b><span>Number ${words(from + i)}</span></div>`).join('');
  $('endless').scrollTop = 0;
}
$('more').onclick = () => { from += 12; sfx.playClick(); showEndless(); };
$('far').onclick = () => { from = 1000 + Math.floor(Math.random() * 99000); sfx.playClick(); showEndless(); };

// ── The game ─────────────────────────────────────────────────────────────────

let L = null;
let scene = null;
let state = null;
let painter = null;
let frame = 0;
let playing = null;  // { frames, index, steps }
let timer = 0;
let comboTimer = 0;
let over = 0;        // raised when the game is left, so that late paint is dropped
const label = $('label');

function startGame() {
  state = { ...createInitialState('mayhem'), powerUps: {} }; // its clock never runs here
  scene = new Scene(still);
  playing = null;
  scene.show({ board: state.boards[0], move: null, kind: 'slide', ms: 0 }, performance.now());
}

let pan = null;     // the part of the picture in the strip: how far down it is, in px
let opened = false;
let shut = 0;
function openPicture(yes, ms) {
  opened = yes;
  clearTimeout(shut);
  $('easel').style.height = `${yes ? L.wide / 1.7 : L.strip}px`;
  $('easel').firstChild.style.transform = `translateY(${yes ? 0 : -pan}px)`;
  $('easel').setAttribute('aria-expanded', yes);
  if (ms) shut = setTimeout(() => openPicture(false), ms);
}
/** Move the strip to an area. */
function look(n) {
  const b = boxes(current)[Math.max(0, n)];
  const k = L.wide / 340;
  const all = L.wide / 1.7;
  // A tall area shows its paint line, a small one its middle.
  const f = done(current)[Math.max(0, n)] / pictureAt(current).areas[Math.max(0, n)].need;
  const to = b.height * k > L.strip ? b.y + b.height * (1 - f) : b.y + b.height / 2;
  pan = Math.max(0, Math.min(all - L.strip, to * k - L.strip / 2));
  if (!opened) $('easel').firstChild.style.transform = `translateY(${-pan}px)`;
}
$('easel').onclick = () => { sfx.playClick(); openPicture(!opened); };

function showGame() {
  over++;
  // The marbles come first: as large as in Relax, or nearly. The picture gets what is left,
  // as a strip that follows the paint and opens when it is tapped or an area is finished.
  const p = Math.floor(Math.min(76, (W - 35) / 5, (H - 152) / 9));
  const wide = Math.min(W - 24, 420);
  const strip = Math.round(Math.min(wide / 1.7, H - 48 - 9 * p - 58));
  const y = 10 + strip + 44;
  L = { W, H, p, top: 0, y, x: (W - 5 * p) / 2, mid: y + 4.5 * p, head: y - 14, buttons: H - 48, wide, strip };
  $('canvas').style.cssText = `width:${W}px;height:${H}px`;
  $('easel').style.cssText = `top:10px;width:${wide}px;left:${(W - wide) / 2}px`;
  $('easel').innerHTML = draw(current);
  pan = null;
  look(pictureAt(current).areas.findIndex((a, i) => done(current)[i] < a.need));
  openPicture(false);
  $('row').style.cssText = `top:${10 + strip + 8}px;width:${wide}px;left:${(W - wide) / 2}px`;
  $('needs').innerHTML = [0, 1, 2, 3, 4].map(c => `<div data-c="${c}"><canvas></canvas><b></b></div>`).join('');
  $('needs').querySelectorAll('canvas').forEach((one, c) => { const d = W < 380 ? 19 : 24; marblesOn(one, d, d, [{ x: d * 0.47, y: d * 0.45, r: d * 0.4, c, m: REST }], PAPER); });
  Object.assign($('board').style, { left: `${L.x}px`, top: `${y}px`, width: `${5 * p}px`, height: `${9 * p}px` });
  counts();
  if (!painter) {
    painter = createPainter($('canvas'), true);
    painter.onRestored = kick;
    document.fonts.load('20px Dela').catch(() => {}).then(() => { painter.drawSymbols(); kick(); });
  }
  if (!state) startGame();
  say(title());
  kick();
}

function paintFrame() {
  frame = 0;
  if (at !== 'game') return;
  const now = performance.now();
  scene.tidy(now);
  if (!painter.lost) {
    painter.begin(W, H, Math.min(devicePixelRatio || 1, 3), PAPER);
    drawLook('spill', painter, L, scene, now, { tint: null, help: false, ring: 0, warn: false, column: null, light: false, scoreHalf: 0, clock: null });
    painter.end();
  }
  const words = rowLabel(L, scene, now);
  const e = scene.last;
  if (words?.text.startsWith('+')) words.text = e.burst ? 'Burst!' : `+${e.size}`; // marbles, not points
  placeWords(label, words);
  if (scene.busy(now)) kick();
}
function kick() { if (!frame) frame = requestAnimationFrame(paintFrame); }

const title = () => `${words(current)}. ${pictureAt(current).name}`;
let sayTimer = 0;
function say(words, ms) {
  $('status').textContent = words;
  clearTimeout(sayTimer);
  if (ms) sayTimer = setTimeout(() => say(title()), ms);
}

const left = c => pictureAt(current).areas.reduce((n, a, i) => n + (a.c === c ? a.need - done(current)[i] : 0), 0);
const TICK = '<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17.5 19.5 7"/></svg>';
function counts() {
  $('needs').querySelectorAll('div').forEach((one, c) => {
    const n = left(c);
    one.classList.toggle('ready', n === 0);
    one.lastChild.innerHTML = n || TICK;
    one.setAttribute('aria-label', `${['Red', 'Blue', 'Green', 'Amber', 'Purple'][c]}: ${n ? `${n} to go` : 'finished'}`);
  });
  $('leaf').hidden = !pictureAt(current).areas.some(a => a.c === GOLD);
  $('leafLeft').innerHTML = left(GOLD) || TICK;
  $('paint').style.width = `${Math.min(1, jar / JAR) * 100}%`;
}

/** A drop of paint flies from a cell to a place in the phone. */
function fly(row, col, c, to, wait) {
  if (still) return;
  const from = { x: L.x + (col + 0.5) * L.p, y: L.y + (row + 0.5) * L.p };
  const d = document.createElement('i');
  d.className = 'drop';
  d.style.background = c === GOLD ? TONES[GOLD][2] : FLAT[c];
  $('game').append(d);
  const mid = { x: (from.x + to.x) / 2 + (Math.random() - 0.5) * 90, y: Math.min(from.y, to.y) + (from.y - to.y) * 0.35 };
  const put = (q, k) => ({ transform: `translate(${q.x}px,${q.y}px) scale(${k})` });
  d.animate([put(from, 0.6), { ...put(mid, 1.25), easing: 'ease-in' }, put(to, 0.5)], { duration: 520, delay: wait, easing: 'ease-out', fill: 'both' }).onfinish = () => d.remove();
}

/** Where an area is in the phone. */
function middle(n) {
  const b = boxes(current)[n];
  const e = $('easel');
  const k = L.wide / 340;
  const y = Math.min(186, b.y + b.height * 0.7) * k - (opened ? 0 : pan);
  return { x: e.offsetLeft + Math.min(320, Math.max(20, b.x + b.width / 2)) * k, y: e.offsetTop + Math.max(8, Math.min((opened ? L.wide / 1.7 : L.strip) - 8, y)) };
}

/** Everything a step cleared becomes paint: into the areas of its colour, or else the jar. */
function pour(step) {
  const { areas } = pictureAt(current);
  const some = done(current);
  const by = [[], [], [], [], [], []];
  step.cleared.forEach((ball, i) => {
    if (ball.by === -2 && i % 3) return; // a burst clears 45 marbles: a third of them count
    const c = colourOf(ball.type === 'wild' ? step.match.type : ball.type);
    by[c]?.push(ball);
  });
  // Gold leaf grows with what was done well: a match of four or more, or a combo.
  const well = (step.match?.size >= 4 ? 2 : 0) + (step.combo > 1 ? 1 : 0);
  if (left(GOLD)) by[GOLD] = step.cleared.slice(0, well);
  const game = over;
  const finished = [];
  const first = by.map((balls, c) => (balls.length ? areas.findIndex((a, k) => a.c === c && some[k] < a.need) : -1)).sort((a, b) => b - a)[0];
  if (first >= 0) look(first);
  by.forEach((balls, c) => balls.forEach((ball, i) => {
    const n = areas.findIndex((a, k) => a.c === c && some[k] < a.need);
    const wait = Math.min(i, 8) * 35;
    if (n >= 0) {
      if (++some[n] === areas[n].need) finished.push(n);
      if (i < 9) fly(ball.row, ball.col, c, middle(n), wait);
    } else if (c !== GOLD) {
      jar++;
      if (i < 5) fly(ball.row, ball.col, c, { x: $('row').offsetLeft + $('jar').offsetLeft + 30, y: L.y - 20 }, wait);
    }
  }));
  const was = current;
  setTimeout(() => {
    if (game !== over || was !== current) return;
    some.forEach((v, n) => {
      const g = $('easel').querySelector(`[data-n="${n}"]`);
      g.querySelector('.level').style.transform = `translateY(${levelAt(current, n, v / areas[n].need)}px)`;
      g.classList.toggle('full', v >= areas[n].need);
    });
    counts();
    if (finished.length) openPicture(true, whole(current) ? 0 : 1500);
    finished.forEach((n) => {
      sfx.playWin();
      const q = middle(n);
      const ring = Object.assign(document.createElement('i'), { className: 'splash' });
      ring.style.cssText = `left:${q.x}px;top:${q.y}px;border-color:${TONES[areas[n].c][1]}`;
      $('game').append(ring);
      setTimeout(() => ring.remove(), 700);
      if (!whole(current)) say(left(areas[n].c) ? 'Area finished!' : `All the ${['red', 'blue', 'green', 'amber', 'purple', 'gold'][areas[n].c]} is done!`, 1600);
    });
    if (whole(current)) setTimeout(() => { if (game === over && at === 'game') go('finished'); }, 1300);
  }, still ? 0 : 560);
}

/** A full jar turns a marble into a colour bomb, of the colour the picture needs most. */
function emptyJar() {
  if (jar < JAR || playing) return;
  jar -= JAR;
  const free = state.boards[0].flatMap((cells, row) => (row === 4 ? [] : cells)).filter(b => b.type !== 'wild' && !state.powerUps[b.id]);
  if (!free.length) return;
  const most = Math.max(...free.map(b => left(colourOf(b.type))));
  const best = free.filter(b => left(colourOf(b.type)) === most);
  const { id } = best[Math.floor(Math.random() * best.length)];
  state = { ...state, powerUps: { ...state.powerUps, [id]: { type: 'colorbomb', timer: null } } };
  scene.setPowerUps(state.powerUps, performance.now());
  sfx.playDouble();
  say('Paint jar full: a colour bomb!', 2200);
  counts();
  kick();
}

function popped(steps, n) {
  const event = stepEvent(steps, n);
  steps.forEach(pour);
  sfx.playMatch(event.count, n);
  if (event.burst) sfx.playBurst(event.burst);
  event.effects.forEach(({ type }) => ({ bomb: sfx.playBomb, lightning: sfx.playLightning, colorbomb: sfx.playColourBomb })[type]?.());
  const c = event.combo % BURST_EVERY;
  if (event.burst) say('Burst!', 1400); else if (event.combo > 1) say(`Combo ${event.combo}${BURST_EVERY - c < 3 ? `, ${BURST_EVERY - c} to go` : ''}`);
  return event;
}

function show(board, kind, ms, event, powerUps) {
  const now = performance.now();
  scene.show({ board, move: state.playback, kind, ms, event }, now).forEach(side => sfx.playSpawn(side));
  scene.setPowerUps(powerUps, now);
  kick();
}

function rest() {
  playing = null;
  emptyJar();
  clearTimeout(comboTimer);
  if (!state.combos[0]) return;
  const match = state.lastMatch?.id;
  comboTimer = setTimeout(() => {
    state = gameReducer(state, { type: 'COMBO_END', match });
    if (state.combos[0]) return;
    scene.endCombo(performance.now());
    say(title());
    kick();
  }, 4000);
}

/** Jump to the end of the move being shown, so a new swipe never waits. */
function settle() {
  if (!playing) return;
  clearTimeout(timer);
  const { shown, steps } = playing;
  const skipped = steps.slice(shown);
  const event = skipped.length ? popped(skipped, shown) : null;
  show(state.boards[0], 'catch', 90, event, state.powerUps);
  rest();
}

function move(action, toGo) {
  settle();
  clearTimeout(comboTimer);
  const next = gameReducer(state, { player: 0, ...action });
  if (next === state) { rest(); return; }
  state = next;
  sfx.playMove();
  const { playback } = state;
  const frames = buildFrames(playback, toGo);
  if (!frames.length) { show(state.boards[0], 'slide', SLIDE_MS * toGo, null, state.powerUps); rest(); return; }
  playing = { shown: 0, steps: playback.steps };
  const start = performance.now();
  const run = (i) => {
    const f = frames[i];
    const event = f.event ? popped([f.event], f.event.n) : null;
    playing.shown = f.shown;
    show(f.board ?? state.boards[0], i ? 'fall' : 'slide', f.moveMs, event, f.shown ? playback.steps[f.shown - 1].powerUps : playback.powerUps);
    if (i === frames.length - 1) { scene.setPowerUps(state.powerUps, performance.now()); rest(); return; }
    timer = setTimeout(() => run(i + 1), frames[i + 1].at - (performance.now() - start));
  };
  run(0);
}

// The finger, as in PlayBoard.js.
let touch = null;
const board = $('board');
board.addEventListener('pointerdown', (e) => {
  if (touch || whole(current)) return;
  const b = board.getBoundingClientRect();
  board.setPointerCapture(e.pointerId);
  touch = { id: e.pointerId, x: e.clientX, y: e.clientY, col: Math.min(4, Math.floor((e.clientX - b.left) / L.p)), row: Math.min(8, Math.floor((e.clientY - b.top) / L.p)), axis: null };
});
board.addEventListener('pointermove', (e) => {
  if (e.pointerId !== touch?.id) return;
  const dx = e.clientX - touch.x;
  const dy = e.clientY - touch.y;
  if (!touch.axis) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    touch.axis = Math.abs(dy) >= Math.abs(dx) ? 'col' : touch.row === 4 ? 'row' : 'none';
    if (touch.axis !== 'none') { settle(); if (opened) openPicture(false); }
  }
  if (touch.axis === 'none') return;
  scene.dragTo(touch.axis, touch.axis === 'row' ? 4 : touch.col, Math.max(-1, Math.min(1, (touch.axis === 'row' ? dx : dy) / L.p)));
  kick();
});
const letGo = (e) => {
  if (e.pointerId !== touch?.id) return;
  const { axis, col, x, y } = touch;
  const by = axis === 'row' ? e.clientX - x : e.clientY - y;
  touch = null;
  scene.release(performance.now());
  kick();
  if (e.type !== 'pointerup' || !axis || axis === 'none' || Math.abs(by) < L.p * 0.45) return;
  const toGo = Math.max(0, 1 - Math.abs(by) / L.p);
  move(axis === 'row' ? { type: 'ROW_SLIDE', dir: by > 0 ? 'right' : 'left' } : { type: 'COL_SLIDE', col, dir: by > 0 ? 'down' : 'up' }, toGo);
};
board.addEventListener('pointerup', letGo);
board.addEventListener('pointercancel', letGo);

// ── Finished ─────────────────────────────────────────────────────────────────

function showFinished() {
  if (!whole(current)) painted[current] = full(current);
  hung = current;
  over++;
  const { name, areas } = pictureAt(current);
  const ready = inRoom(roomOf(current)).filter(whole).length;
  $('work').innerHTML = draw(current);
  $('workName').textContent = name;
  $('workWords').textContent = ready === ROOM ? `Room ${words(roomOf(current))} is finished!` : `Number ${words(current)}. ${ready} of ${ROOM} in Room ${words(roomOf(current))}`;
  const c = areas.map(a => a.c % 5);
  $('onward').dataset.pic = nextOne();
  $('onward').textContent = `${part(nextOne()) ? 'Go on with' : 'Start'} number ${words(nextOne())}`;
  picture($('rain'), () => ({
    width: W, height: H, ground: PAPER,
    paint: (g) => {
      const rand = random(11);
      g.paint(W / 2, H * 0.36, W * 0.56, FLAT[c[0]], 4.1);
      for (let i = 0; i < 46; i++) {
        const a = rand() * 2 * Math.PI;
        const far = W * (0.62 + 0.55 * rand());
        g.paint(W / 2 + Math.cos(a) * far * 0.8, H * 0.36 + Math.sin(a) * far, 4 + 13 * rand() ** 2, FLAT[Math.floor(rand() * 5)], i);
      }
    },
  })).draw();
  sfx.playHonour(2);
}

// ── Size ─────────────────────────────────────────────────────────────────────

function size() {
  const small = innerWidth < 700;
  W = small ? innerWidth : 390;
  H = small ? Math.max(520, innerHeight - 56) : Math.max(620, Math.min(844, innerHeight - 48));
  phone.style.width = `${W}px`;
  phone.style.height = `${H}px`;
  const now = at || 'game';
  at = '';
  go(now);
}
addEventListener('resize', size);
size();
document.fonts.ready.then(() => { if (at === 'menu') { at = ''; go('menu'); } });
