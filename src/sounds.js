/**
 * sounds.js — synthesized glass-marble sound effects.
 *
 * No audio asset files: every effect is generated on the fly with the Web
 * Audio API using short sine/triangle tones, bright high harmonics, and fast
 * exponential decays — evoking the bright "clink" and "ring" of glass
 * marbles knocking together.
 *
 * Safe to import and call from anywhere (engine, reducers, components). On
 * platforms without Web Audio (native/SSR) every function is a silent no-op,
 * so this can be wired in now and revisited for native builds later.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const MUTE_KEY = 'soundMuted';

let ctx = null;
let muted = false;
let loaded = false;

// Lazily load the persisted mute preference (once).
function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(MUTE_KEY).then(v => { muted = v === 'true'; });
}
if (typeof window !== 'undefined') ensureLoaded(); // at once: the first tap must know it already

export function isMuted() {
  ensureLoaded();
  return muted;
}

export function setMuted(v) {
  muted = !!v;
  loaded = true;
  AsyncStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
}

export function toggleMuted() {
  setMuted(!isMuted());
  return muted;
}

// Lazily create (and resume) the shared AudioContext. Browsers only allow
// this inside a user-gesture handler, which is how every sound here is
// triggered (taps, swipes, button presses).
function getCtx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

const VOLUME = 0.8;
let out = null; // the one way out: volume, then a limiter so that many sounds together never crackle

function wayOut(ac) {
  if (out) return out;
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 4;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;
  out = ac.createGain();
  out.gain.value = VOLUME;
  out.connect(limiter);
  limiter.connect(ac.destination);
  return out;
}

/** A little higher or lower each time, so the same sound never seems copied. */
const vary = (by = 0.025) => 1 + (Math.random() * 2 - 1) * by;

/**
 * Play a bright glass "ping": a fundamental tone plus a couple of higher
 * inharmonic partials (glass rings brighter & less harmonically than metal),
 * each with a fast attack and exponential decay.
 */
function ping(freq, { dur = 0.18, gain = 0.18, delay = 0, harmonics = [1, 2.76, 4.5] } = {}) {
  ensureLoaded();
  if (muted) return;
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;

  harmonics.forEach((mult, i) => {
    const osc = ac.createOscillator();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq * mult, t0);

    const g = ac.createGain();
    const peak = gain / (i + 1);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(g);
    g.connect(wayOut(ac));
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  });
}

/** A short pitch sweep — used for balls flying in from the top/bottom edges. */
function sweep(f0, f1, { dur = 0.18, gain = 0.09, delay = 0 } = {}) {
  ensureLoaded();
  if (muted) return;
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;

  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f0, t0);
  osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);

  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(g);
  g.connect(wayOut(ac));
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A low, dull tone — used for the penalty ball landing on the opponent. */
function thud({ dur = 0.22, gain = 0.25, delay = 0 } = {}) {
  ensureLoaded();
  if (muted) return;
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;

  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(170, t0);
  osc.frequency.exponentialRampToValueAtTime(60, t0 + dur);

  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(g);
  g.connect(wayOut(ac));
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// ── Public sound effects ────────────────────────────────────────────────────

/** Light marble clink — played when a column/row slide is attempted. */
export function playMove() {
  ping(1900 * vary(0.05), { dur: 0.09, gain: 0.10, harmonics: [1, 2.4] });
}

/**
 * Bright pop/chime — played when a match clears, scaled by ball count.
 * `step` is its place in a chain: each one sounds a whole tone higher.
 */
export function playMatch(cleared = 3, step = 0) {
  const base = (1100 + Math.min(cleared, 6) * 60) * Math.pow(2, Math.min(step, 7) / 6) * vary(0.01);
  ping(base, { dur: 0.30, gain: 0.22, harmonics: [1, 2, 3] });
  ping(base * 1.5, { dur: 0.22, gain: 0.12, delay: 0.04, harmonics: [1, 2] });
}

/** Ascending bell arpeggio — played for chain reactions (chains >= 2). */
export function playChain(chains = 2) {
  const notes = [880, 1175, 1568, 1976, 2349];
  const n = Math.min(chains + 1, notes.length);
  for (let i = 0; i < n; i++) {
    ping(notes[i], { dur: 0.35, gain: 0.18, delay: i * 0.09, harmonics: [1, 2.4, 4] });
  }
}

/**
 * New ball flying onto the board: a quick pitch sweep in the direction the
 * ball travels — falling pitch for balls dropping in from the top, rising
 * pitch for balls floating up from the bottom.
 */
export function playSpawn(side = 'top') {
  const v = vary(0.05);
  if (side === 'bottom') sweep(500 * v, 1500 * v, { dur: 0.16, gain: 0.07 });
  else sweep(1700 * v, 600 * v, { dur: 0.16, gain: 0.07 });
}

/** Dull thud — a penalty ball lands on the opponent's board. */
export function playPenalty() {
  thud({ dur: 0.22, gain: 0.25 });
}

/** Cheerful ascending chime — round won. */
export function playWin() {
  [880, 1175, 1568, 2349].forEach((f, i) =>
    ping(f, { dur: 0.5, gain: 0.2, delay: i * 0.12, harmonics: [1, 2, 3] }));
}

/** Descending minor chime — round lost. */
export function playLose() {
  [660, 587, 494, 392].forEach((f, i) =>
    ping(f, { dur: 0.5, gain: 0.18, delay: i * 0.13, harmonics: [1, 1.5] }));
}

/** Neutral two-note chime — a draw, or a solo round simply ending. */
export function playRoundEnd() {
  [660, 660].forEach((f, i) =>
    ping(f, { dur: 0.4, gain: 0.16, delay: i * 0.18, harmonics: [1, 2] }));
}

/** Soft tick — generic UI button press (menus, pause, reset, toggles). */
export function playClick() {
  ping(1200 * vary(), { dur: 0.07, gain: 0.09, harmonics: [1, 2] });
}

/** Icy crystalline shimmer — played when a freeze power-up is matched. */
export function playFreeze() {
  // A descending cascade of cold, glassy tones with high-shimmer harmonics.
  [2400, 1900, 1500, 1100].forEach((f, i) =>
    ping(f, { dur: 0.40, gain: 0.12, delay: i * 0.055, harmonics: [1, 2.5, 4.2] }));
}

/**
 * Triumphant last-second save — played when a timed bomb is defused by a match.
 * Fast rising arpeggio that accelerates and peaks in a bright shimmer burst.
 */
export function playTbombDefuse() {
  ensureLoaded();
  if (muted) return;
  const ac = getCtx();
  if (!ac) return;
  // Rising arpeggio — each note comes in faster than the last
  [880, 1175, 1568, 2349, 3136].forEach((f, i) =>
    ping(f, { dur: 0.45, gain: 0.20, delay: i * 0.055, harmonics: [1, 2, 3.5] }));
  // Final shimmer burst at the peak
  ping(4186, { dur: 0.35, gain: 0.12, delay: 0.30, harmonics: [1, 2] });
}

/** A timed bomb arrives: a low double knock, unlike the bright notes of the power-ups. */
export function playAlarm() {
  [196, 185, 196, 185].forEach((f, i) =>
    ping(f, { dur: 0.16, gain: 0.3, delay: i * 0.12, harmonics: [1, 2, 3.1] }));
}

/** It ticks in its last seconds, higher from 3. */
export function playTick(left) {
  ping(left < 4 ? 1480 : 990, { dur: 0.06, gain: left < 4 ? 0.22 : 0.14, harmonics: [1, 2.4] });
}

/** A sharp falling crackle: lightning runs down its column. */
export function playLightning() {
  [3200, 2300, 2750, 1500, 1900, 800].forEach((f, i) =>
    ping(f, { dur: 0.10, gain: 0.13, delay: i * 0.022, harmonics: [1, 2.7, 5.3] }));
}

/** Quick rising drops, one after the other: a colour bomb reaches its marbles. */
export function playColourBomb() {
  [523, 659, 784, 988, 1175, 1397].forEach((f, i) =>
    ping(f, { dur: 0.22, gain: 0.13, delay: i * 0.035, harmonics: [1, 2] }));
}

/** A burst: a deep soft pop, a shower of small glass clicks, then one bright note as the new board lands, higher for each burst of a combo. */
export function playBurst(nth = 1) {
  const up = 2 ** (Math.min(nth - 1, 7) / 12);
  ping(98, { dur: 0.5, gain: 0.3, harmonics: [1, 2] });
  for (let i = 0; i < 14; i++) ping(1500 + (i * 733) % 1900, { dur: 0.09, gain: 0.07, delay: 0.05 + i * 0.022, harmonics: [1, 2.76] });
  [784, 1175, 1568].forEach((f, i) => ping(f * up, { dur: 0.7, gain: 0.12, delay: 0.85 + i * 0.03, harmonics: [1, 2] }));
}

/** A combo of 25 (1), 50 (2) or 100 (3): a run of glass notes up a chord, longer each time, with a held chord on top. */
export function playHonour(size) {
  const run = [523, 659, 784, 1047, 1319, 1568, 2093, 2637, 3136].slice(0, 3 + 2 * size);
  run.forEach((f, i) => ping(f, { dur: 0.35, gain: 0.17, delay: i * 0.07, harmonics: [1, 2, 3] }));
  const at = run.length * 0.07;
  [523, 784, 1047, 1319].slice(0, 1 + size).forEach(f => ping(f, { dur: 0.5 + 0.4 * size, gain: 0.13, delay: at, harmonics: [1, 2] }));
  if (size < 3) return;
  ping(65, { dur: 1.1, gain: 0.32, harmonics: [1, 2] });
  ping(98, { dur: 1.3, gain: 0.28, delay: at, harmonics: [1, 2] });
  for (let i = 0; i < 22; i++) ping(1600 + (i * 733) % 2100, { dur: 0.1, gain: 0.06, delay: at + 0.1 + i * 0.04, harmonics: [1, 2.76] });
}

/** A silver or gold frame lands on a painting: a knock, then bright notes; gold has more, and glitter. */
export function playFrame(gold) {
  ping(131, { dur: 0.3, gain: 0.34, harmonics: [1, 2.4] });
  (gold ? [1047, 1319, 1568, 2093] : [1047, 1568]).forEach((f, i) => ping(f, { dur: gold ? 0.9 : 0.5, gain: 0.15, delay: 0.06 + i * 0.08, harmonics: [1, 2, 3] }));
  if (!gold) return;
  ping(262, { dur: 1.2, gain: 0.16, delay: 0.3, harmonics: [1, 2] });
  for (let i = 0; i < 16; i++) ping(2100 + (i * 733) % 2100, { dur: 0.1, gain: 0.05, delay: 0.35 + i * 0.045, harmonics: [1, 2.76] });
}

/** The same bright note twice, the second one higher: x2. */
export function playDouble() {
  [988, 1976].forEach((f, i) => ping(f, { dur: 0.35, gain: 0.16, delay: i * 0.11, harmonics: [1, 2, 3] }));
}

/** Low explosion thud + debris scatter — played when a bomb power-up fires. */
export function playBomb() {
  ensureLoaded();
  if (muted) return;
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime;

  // Deep impact thud (noise burst + low sine)
  const buf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
  const noise = ac.createBufferSource();
  noise.buffer = buf;
  const noiseGain = ac.createGain();
  noiseGain.gain.setValueAtTime(0.45, t0);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
  noise.connect(noiseGain);
  noiseGain.connect(wayOut(ac));
  noise.start(t0);

  // Low boom sine
  const boom = ac.createOscillator();
  boom.type = 'sine';
  boom.frequency.setValueAtTime(90, t0);
  boom.frequency.exponentialRampToValueAtTime(30, t0 + 0.35);
  const boomGain = ac.createGain();
  boomGain.gain.setValueAtTime(0.35, t0);
  boomGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
  boom.connect(boomGain);
  boomGain.connect(wayOut(ac));
  boom.start(t0);
  boom.stop(t0 + 0.4);

  // Debris pings (scattered high-frequency crackles)
  [900, 1300, 700, 1700, 500].forEach((f, i) =>
    ping(f, { dur: 0.18, gain: 0.07, delay: 0.04 + i * 0.035, harmonics: [1, 2] }));
}
