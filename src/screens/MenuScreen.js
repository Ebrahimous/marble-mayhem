/**
 * MenuScreen.js: the first screen. Every mode of MODES is on it, one tap away.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { AI_DELAY } from '../constants';
import { DAILY_KEY, DAILY_MOVES, dayOf, readDaily } from '../daily';
import { INK, PAPER, FLAT, DISPLAY, BODY } from '../look';
import { pose, random } from '../board/roll';
import { drawFlood, drawPuddle } from '../board/spill';
import { drawTitle, openingAt, OPENING_MS, titleMarble, WIDTH } from '../board/title';
import Icon from '../components/Icon';
import { onRestored } from '../account';
import { BEST_COMBO } from '../bestCombo';
import { PAINTINGS_KEY, nextOf, partOf, percentOf, readPaintings, totalPainted } from '../paintings';
import TutorialModal from '../components/TutorialModal';
import { Button, Painting, click, lessMotion } from '../components/ui';

// VS Computer and 2 Players are hidden for now. True brings them back.
const SHOW_MULTIPLAYER_MODES = false;

// The modes on the menu, from the top. The Daily is away for now: 'daily' at the end brings it back.
const MODES = ['paint', 'mayhem', 'relax'];

const SOLO_MODES = ['relax', 'mayhem']; // each keeps its own best: highScore_<mode>_5
const number = n => n.toLocaleString('en-US');

const LOWEST = 520; // below this height everything shrinks together

/**
 * Where everything is, for any screen. The modes are rows that share the
 * height between the title and the links, each in its own puddle of
 * paint, with the marble left and right in turn. The puddles run off a phone's
 * screen on the other side. On a low screen the title is smaller.
 */
function layout(W, H, insets) {
  const room = H - insets.top - insets.bottom;
  const k = room < LOWEST ? room / LOWEST : Math.max(1, Math.min(W / 460, room / 800, 1.4));
  const h = Math.min(800, room / k);
  const big = W >= 390 && h >= 708;
  const line = h < 610;
  const w = Math.min(W / k, line ? 440 : big ? 400 : 360);
  const from = line ? 64 : big ? 134 : 112;
  const to = h - 84;                           // above the links, with room for a drip of paint
  const pitch = Math.min(big ? 190 : 165, (to - from) / MODES.length);
  const r = Math.min(pitch * 0.33, big ? 56 : 48); // more leaves no room for the words
  const first = from + (to - from - MODES.length * pitch) / 2 + pitch / 2;
  const left = (big ? 40 : 30) + r;            // the marbles on the left
  const right = w - r - (big ? 38 : 28);
  const size = Math.min(line ? 46 : big ? 78 : 68, (w - 40) / WIDTH * 1000);
  const title = { x: 22, y: line ? 41 : big ? 80 : 66, size };
  return {
    big, line, tight: pitch < 125, w, h, k, r, title, row: pitch - 8, words: left + r + 18,
    x: (W - w * k) / 2, y: insets.top + (room - h * k) / 2,
    rows: MODES.map((_, n) => {
      const mid = first + n * pitch;
      const [a, b] = n % 2 ? [-44, Math.max(w - 8, right + r + 12)] : [14, w + 44]; // the ends of the puddle
      return { mid, marble: n % 2 ? right : left, pool: { x: (a + b) / 2, y: mid, rx: (b - a) / 2, ry: pitch * 0.47 } };
    }),
  };
}

const COLOUR = { paint: 4, mayhem: 3, relax: 2, daily: 1 }; // purple, amber, green and blue
const COLOURS = MODES.map(mode => COLOUR[mode]);
// bulges: angle, length, width. runs: where, which way, length, bead. drops: where, how far, size.
const PUDDLES = [{
  waves: 1,
  bulges: [[-0.95, 0.62, 0.42], [2.55, 0.16, 0.3]],
  runs: [[2.35, 2.0, 0.34, 0.1], [-2.55, -2.5, 0.22, 0.085]],
  drops: [[2.75, 0.2, 0.09], [-2.2, 0.2, 0.05], [-1.98, 0.14, 0.07], [2.2, 0.5, 0.045]],
  shine: [-2.75, -2.1],
}, {
  waves: 1.4,
  bulges: [[-2.35, 0.3, 0.4], [2.2, 0.26, 0.4], [0.15, 0.1, 0.4]],
  runs: [[0.62, 0.75, 0.26, 0.1], [-0.55, -0.75, 0.2, 0.08]],
  drops: [[0.3, 0.14, 0.06], [0.85, 0.34, 0.085], [-0.85, 0.24, 0.06]],
  shine: [-1.75, -1.25],
}, {
  waves: 2.1,
  bulges: [[0.95, 0.3, 0.42], [-0.8, 0.22, 0.35], [2.7, 0.1, 0.3]],
  runs: [[2.25, 1.9, 0.3, 0.1], [-2.6, -2.7, 0.2, 0.085]],
  drops: [[2.6, 0.24, 0.09], [-2.2, 0.16, 0.055]],
  shine: [-2.75, -2.1],
}, {
  waves: 1.9,
  bulges: [[-2.1, 0.2, 0.4], [0.2, 0.12, 0.4]],
  runs: [[0.7, 0.9, 0.24, 0.1], [-0.6, -0.6, 0.2, 0.08]],
  drops: [[0.4, 0.14, 0.07], [-0.8, 0.24, 0.06]],
  shine: [-1.75, -1.25],
}];

/** From the layout to the screen. */
const place = (L, { x, y, ...sizes }) => ({
  x: L.x + x * L.k, y: L.y + y * L.k, ...Object.fromEntries(Object.entries(sizes).map(([n, v]) => [n, v * L.k])),
});

/** The marbles of the menu; the last is the red one in the title. */
function marbles(L) {
  const rand = random(5);
  return [...L.rows.map((q, i) => ({ x: q.marble, y: q.mid, r: L.r, c: COLOURS[i] })), { ...titleMarble(L.title), c: 0 }]
    .map(({ c, ...q }) => ({ ...place(L, q), c, m: pose(rand) }));
}

/** One marble out of a picture of them, with its shadow. up: how high above its place it is. */
function putMarble(c, picture, q, W, up = 0) {
  const s = picture.width / W;
  const glow = c.createRadialGradient(q.x + q.r * 0.14, q.y + q.r * 0.2, q.r * 0.7, q.x + q.r * 0.14, q.y + q.r * 0.2, q.r * 1.26);
  glow.addColorStop(0, 'rgba(52,34,30,0.42)');
  glow.addColorStop(1, 'rgba(52,34,30,0)');
  c.save();
  c.globalAlpha = Math.max(0, 1 - up / (q.r * 3));
  c.fillStyle = glow;
  c.fillRect(q.x - q.r * 1.3, q.y - q.r * 1.3, q.r * 3, q.r * 3);
  c.restore();
  c.save();
  c.translate(0, -up);
  c.beginPath(); c.arc(q.x, q.y, q.r - 0.5, 0, 7); c.clip();
  const d = q.r + 1;
  c.drawImage(picture, (q.x - d) * s, (q.y - d) * s, d * 2 * s, d * 2 * s, q.x - d, q.y - d, d * 2, d * 2);
  c.restore();
}

const FLOOD_MS = 360;

/** The top of a picture, down to `height` canvas px. */
function topOf(picture, height) {
  const top = document.createElement('canvas');
  top.width = picture.width;
  top.height = height;
  top.getContext('2d').drawImage(picture, 0, 0);
  return top;
}

let opening = null; // what the opening is drawn from, while it plays

/**
 * The marble drops into the title. It plays on `canvas`, over the finished menu,
 * and its last frame is that menu itself: the canvas is emptied.
 * parts: { ground, made, L, W, H }, the menu without its title and the marbles.
 */
function playOpening(canvas, parts) {
  if (opening || !parts || lessMotion()) return;
  opening = parts;
  let start = 0; // counts from the first frame on the screen
  const draw = (t) => {
    const { ground, made, L, W, H } = opening;
    const red = marbles(L).at(-1);
    const { fall, bounce, splash } = openingAt(t);
    canvas.width = ground.width;
    canvas.height = ground.height;
    canvas.style.height = `${ground.height / ground.full * H}px`;
    const c = canvas.getContext('2d');
    c.drawImage(ground, 0, 0);
    c.scale(ground.width / W, ground.full / H);
    drawTitle(c, place(L, L.title), ground.width / W, !L.line, splash);
    putMarble(c, made, red, W, fall * (red.y + red.r * 1.3) + bounce * red.r);
  };
  const frame = () => {
    const now = performance.now();
    start = start || now;
    const t = (now - start) / OPENING_MS;
    if (t >= 1) { opening = null; canvas.width = 0; return; }
    draw(t);
    requestAnimationFrame(frame);
  };
  draw(0); // at once, or the finished title would show for a moment
  requestAnimationFrame(frame);
}

/**
 * The paint of mode i runs over the whole screen, then `go` opens the game under
 * a sheet of the same colour, which fades away. Without motion it opens at once.
 */
function flood(canvas, picture, L, W, H, i, go, done) {
  if (lessMotion()) { go(); setTimeout(done, 500); return; } // a second tap does nothing
  const colour = FLAT[COLOURS[i]];
  const c = canvas.getContext('2d');
  const s = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * s);
  canvas.height = Math.round(H * s);
  c.scale(s, s);
  const pool = place(L, L.rows[i].pool);
  const marble = marbles(L)[i];
  const sheet = document.createElement('div');
  sheet.style.cssText = `position:fixed;inset:0;z-index:50;background:${colour};opacity:0;transition:opacity 110ms linear`;
  document.body.appendChild(sheet);
  let over = false;
  const open = async () => {
    if (over) return;
    over = true;
    sheet.style.transition = 'none';
    sheet.style.opacity = 1;
    try { await go(); } finally {
      setTimeout(() => { // the game has drawn itself by now
        sheet.style.transition = 'opacity 220ms ease-out';
        sheet.style.opacity = 0;
        setTimeout(() => { sheet.remove(); done(); }, 240);
      }, 80);
    }
  };
  let start = 0; // counts from the first frame on the screen
  const frame = () => {
    if (over) return;
    const now = performance.now();
    const u = start ? (now - start) / FLOOD_MS : 0;
    start = start || now;
    drawFlood(c, PUDDLES[i], pool, colour, W, H, u);
    putMarble(c, picture, marble, W);
    if (u > 0.74) sheet.style.opacity = 1;
    if (u < 1) requestAnimationFrame(frame); else open();
  };
  frame();
  setTimeout(open, FLOOD_MS + 400); // a hidden page draws no frames
}

export default function MenuScreen({ navigation }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const L = useMemo(() => layout(W, H, insets), [W, H, insets]);
  const picture = useRef(null);
  const stage = useRef(null); // the opening plays here
  const parts = useRef(null); // what it is drawn from
  // Painted once for a size: the flood must not wait for it.
  const painting = useMemo(() => (
    <Painting
      canvasRef={picture} width={W} height={H} paint={g => g.marbles(marbles(L), PAPER)}
      compose={(c, made) => {
        c.fillStyle = PAPER;
        c.fillRect(0, 0, W, H);
        L.rows.forEach((q, i) => drawPuddle(c, PUDDLES[i], place(L, q.pool), FLAT[COLOURS[i]], c.canvas.width / W));
        const [red, ...others] = marbles(L).reverse();
        others.forEach(q => putMarble(c, made, q, W));
        const title = place(L, L.title);
        const top = Math.ceil((title.y + title.size) * c.canvas.height / H);
        const ground = Object.assign(topOf(c.canvas, top), { full: c.canvas.height });
        drawTitle(c, title, c.canvas.width / W, !L.line);
        putMarble(c, made, red, W);
        parts.current = { ground, made: topOf(made, top), L, W, H };
        if (opening) opening = parts.current; // painted again while it plays
      }}
    />
  ), [L, W, H]);
  const [best, setBest] = useState({}); // for each mode
  const [bestCombo, setBestCombo] = useState(0); // of Relax
  const [daily, setDaily] = useState(null);   // today's Daily Challenge, once started
  const [gallery, setGallery] = useState(null); // Paintings, once started
  const [showHelp, setHelp] = useState(false);
  const [chosen, setChosen] = useState(null); // the mode whose paint is running over the screen
  const cover = useRef(null);
  const busy = useRef(false);

  // Read again whenever the menu comes back.
  const read = useCallback(() => {
    let open = true;
    Promise.all(SOLO_MODES.map(mode => AsyncStorage.getItem(`highScore_${mode}_5`)))
      .then(all => open && setBest(Object.fromEntries(all.map((v, i) => [SOLO_MODES[i], parseInt(v, 10) || 0])))).catch(() => {});
    AsyncStorage.getItem(BEST_COMBO).then(v => open && setBestCombo(parseInt(v, 10) || 0)).catch(() => {});
    AsyncStorage.getItem(PAINTINGS_KEY).then(v => open && setGallery(readPaintings(v))).catch(() => {});
    AsyncStorage.getItem(DAILY_KEY).then(v => open && setDaily(readDaily(v, dayOf()))).catch(() => {});
    return () => { open = false; };
  }, []);
  useFocusEffect(read);
  useEffect(() => onRestored(read), [read]);
  useFocusEffect(useCallback(() => playOpening(stage.current, parts.current), [])); // the menu is painted by now
  useEffect(() => { // a new day may have begun while the game was in the background
    if (Platform.OS !== 'web') return undefined;
    const seen = () => { if (!document.hidden) read(); };
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, [read]);

  const play = (mode, extra) => navigation.navigate('Game', { mode, ...extra });
  /** Open a mode through its paint. */
  const enter = (i, go) => {
    if (busy.current) return;
    busy.current = true;
    setChosen(i);
    flood(cover.current, picture.current, L, W, H, i, go, () => {
      busy.current = false;
      setChosen(null);
      if (cover.current) cover.current.width = 0;
    });
  };
  /** Goes on with the saved game, if there is one. Settings can start it over. */
  const playRelax = async () => {
    let save = null;
    try { save = JSON.parse(await AsyncStorage.getItem('savedRelaxGame_5')); } catch { /* a new game */ }
    play('relax', { resumeData: save });
  };
  const playPaintings = async () => navigation.navigate('Paintings', { save: await AsyncStorage.getItem(PAINTINGS_KEY).catch(() => null) });
  const playDaily = async () => {
    const day = dayOf();
    const save = readDaily(await AsyncStorage.getItem(DAILY_KEY).catch(() => null), day);
    play('daily', { resumeData: { day, save } });
  };

  const name = [styles.name, !L.big && { fontSize: 29, lineHeight: 31 }];
  const note = [styles.note, !L.big && { fontSize: 16, lineHeight: 19, marginTop: 3 }];
  const hide = i => ({ opacity: chosen === null || chosen === i ? 1 : 0, transitionProperty: 'opacity', transitionDuration: '140ms' });
  const row = (i) => {
    const q = L.rows[i];
    const left = i % 2 === 1;
    return { top: q.mid - L.row / 2, height: L.row, left: left ? 22 : L.words, right: left ? L.w * 0.3 : 0, ...hide(i) };
  };
  /** The whole puddle is the button. */
  const Mode = (mode, title, text, score, onPress, more) => {
    const i = MODES.indexOf(mode);
    return i >= 0 && (
      <TouchableOpacity
        style={[styles.row, { ...row(i), left: 8, right: 0, paddingLeft: row(i).left - 8 }]} onPress={click(() => enter(i, onPress))}
        accessibilityRole="button" accessibilityLabel={[title, text, ...[score, more].map(one => one && `${one[0]} ${number(one[1])}`)].filter(Boolean).join('. ')}
      >
        <Text style={name}>{title}</Text>
        <Text style={note}>{text}</Text>
        <View style={styles.scores}>
          {[score, more].filter(Boolean).map(([word, value]) => (
            <Text key={word} style={[styles.score, { marginTop: L.big ? 5 : 2 }, L.tight && { fontSize: 15, lineHeight: 20 }]}>{word} <Text style={[styles.points, L.tight && { fontSize: 16 }]}>{number(value)}</Text></Text>
          ))}
        </View>
      </TouchableOpacity>
    );
  };
  const dailyWords = daily?.movesLeft ? `${daily.movesLeft} ${daily.movesLeft === 1 ? 'move' : 'moves'} left` : `${DAILY_MOVES} moves, new every day`;
  const next = gallery && nextOf(gallery);
  const paintWords = next && partOf(gallery, next) ? `Picture ${number(next)}, ${percentOf(gallery, next)} painted` : 'No timer, endless pictures';
  const painted = gallery ? totalPainted(gallery) : 0;
  const today = daily?.best ?? (daily?.movesLeft === 0 ? daily : null); // the best finished game of the day
  const bestOf = mode => (best[mode] > 0 ? ['Best', best[mode]] : null);

  return (
    <View style={{ flex: 1, backgroundColor: PAPER, overflow: 'hidden' }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {painting}
        <canvas ref={stage} width={0} height={0} aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: W, height: 0 }} />
        <canvas ref={cover} width={0} height={0} aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />
      </View>
      <View style={{ position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h, transform: [{ scale: L.k }], transformOrigin: '0% 0%' }}>
        <TouchableOpacity
          activeOpacity={1} tabIndex={-1} accessibilityRole="header" aria-label="Marblot"
          style={{ position: 'absolute', left: 22, top: 0, width: WIDTH * L.title.size / 1000, height: L.title.y }}
          onPress={() => { if (!busy.current) playOpening(stage.current, parts.current); }}
        />
        {Mode('paint', 'Paintings', paintWords, painted > 0 && ['Painted', painted], playPaintings)}
        {Mode('mayhem', 'Timed', '1 minute, power-ups', bestOf('mayhem'), () => play('mayhem'))}
        {Mode('relax', 'Relax', 'No timer', bestOf('relax'), playRelax, bestCombo > 1 && ['Best combo', bestCombo])}
        {Mode('daily', 'Daily', dailyWords, today && ['Today', today.score], playDaily)}

        <View style={[styles.foot, hide()]}>
          {[['board', 'Leaderboard', () => navigation.navigate('Leaderboard')], ['help', 'How to play', () => setHelp(true)],
            ['settings', 'Settings', () => navigation.navigate('Settings')]].map(([icon, label, go]) => (
              <TouchableOpacity key={label} style={styles.link} onPress={click(go)} accessibilityRole="button" accessibilityLabel={label}>
                <Icon name={icon} />
                <Text style={styles.linkWords}>{label}</Text>
              </TouchableOpacity>
          ))}
        </View>
      </View>

      {SHOW_MULTIPLAYER_MODES && (
        <View style={[styles.pair, { position: 'absolute', top: insets.top + 4, right: 4 }]}>
          {Object.keys(AI_DELAY).map(aiDifficulty => (
            <Button key={aiDifficulty} label={`CPU ${aiDifficulty}`} tight outline onPress={() => play('ai', { aiDifficulty })} />
          ))}
          <Button label="2 players" tight outline onPress={() => play('pvp')} />
        </View>
      )}

      {showHelp && <TutorialModal onClose={() => setHelp(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  score: { fontFamily: BODY, fontSize: 17, lineHeight: 24, color: INK },
  scores: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 },
  points: { fontFamily: DISPLAY, fontSize: 20 },
  row: { position: 'absolute', justifyContent: 'center', alignItems: 'flex-start' },
  name: { fontFamily: DISPLAY, fontSize: 35, lineHeight: 37, color: INK },
  note: { fontFamily: BODY, fontSize: 17, lineHeight: 21, marginTop: 5, color: INK },
  pair: { flexDirection: 'row', gap: 6 },
  foot: { position: 'absolute', left: 12, right: 12, bottom: 6, flexDirection: 'row' },
  link: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  linkWords: { fontFamily: BODY, fontWeight: '600', fontSize: 14, lineHeight: 18, color: INK },
});
