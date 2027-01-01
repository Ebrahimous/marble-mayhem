/**
 * PlayBoard.js: the board of the full-board modes (RELAX, TIME BLAST, Daily), with
 * the score above it and the buttons under it. One canvas shows the marbles and
 * every effect; the words are real text on top of it.
 *
 * The rules are not here. GameScreen says what to show, and this calls back with
 * the player's moves. The guided first game (Practice.js) gives `guide`: its own
 * head and foot instead of the score and buttons, a cover(L) over the marbles, and
 * onMiss for a swipe sideways outside the middle row. Paintings gives `studio`: its own
 * layout, its picture as the head, and its words for the status line (`say` comes before
 * all others, `words` after them). It has no points: a match shows its marbles.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { COLS, ROWS, MAIN_ROW } from '../constants';
import { BURST_EVERY, BURST_SECONDS } from '../combo';
import { BOOM_COST, SIXTH_COLOUR_LEVEL } from '../game';
import { DAILY_MOVES } from '../daily';
import { INK, PAPER, WARN, FROZEN, TRACK, DISPLAY, BODY, grid } from '../look';
import { createPainter } from '../board/painter';
import { Scene } from '../board/scene';
import { drawLook, rowLabel, costLabel, honourLabel, bigText, GROUND } from '../board/looks';
import * as sfx from '../sounds';
import * as haptics from '../haptics';
import Icon from './Icon';
import { outline, placeWords, widthOf } from './words';

const DRAG_START = 6;     // px before a drag picks its direction
const BOMB_TICKS = 5;     // a timed bomb is heard in its last seconds
const number = n => n.toLocaleString('en-US');
const MORE_TIME = `Burst! +${BURST_SECONDS} seconds`;
const NEW_RECORD = 'New best combo!';
const NEW_COLOUR = 'A sixth colour!';
const clock = (sec) => { const s = Math.max(0, sec ?? 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function lessMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Counts up to the score instead of jumping. `pay` changes when a burst or the
 * end of a combo pays out: then it waits for the marbles to arrive, and swells.
 */
const Score = React.memo(({ value, pay, still, style }) => {
  const ref = useRef(null);
  const shown = useRef(value);
  const paid = useRef(pay);
  useLayoutEffect(() => {
    const from = shown.current;
    const big = paid.current !== pay;
    paid.current = pay;
    const node = ref.current;
    if (!node) return undefined;
    if (value <= from) { shown.current = value; node.textContent = number(value); return undefined; } // a new game
    const wait = big ? 280 : 0;
    const ms = big ? 380 : 180;
    const start = performance.now();
    let frame;
    const tick = () => {
      const u = Math.min(1, Math.max(0, (performance.now() - start - wait) / ms));
      shown.current = Math.round(from + (value - from) * u);
      node.textContent = number(shown.current);
      node.style.transform = big && !still ? `scale(${1 + 0.18 * Math.sin(u * Math.PI)})` : '';
      if (u < 1) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <Text ref={ref} style={style}>{number(shown.current)}</Text>;
});

const RoundButton = ({ icon, label, onPress, disabled }) => (
  <TouchableOpacity style={styles.button} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}>
    <Icon name={icon} />
  </TouchableOpacity>
);

export default function PlayBoard({
  width, height, insets, choices, mode,
  board, move, kind, moveMs, event, powerUps, comboOver, record,
  score, timeLeft, movesLeft, frozen, double, level, levelPart,
  combo, comboBar, playing,
  disabled, paused, gameOver, boom, column,
  onColSlide, onRowSlide, onDragStart, onBack, onRestart, onPause, guide, studio,
}) {
  const L = useMemo(() => studio?.L ?? grid(width, height, insets.top, insets.bottom), [studio?.L, width, height, insets.top, insets.bottom]);
  const look = choices.boardLook;
  const relax = mode === 'relax';
  const daily = mode === 'daily';
  const still = useMemo(lessMotion, []);
  const scene = useRef(null);
  if (!scene.current) scene.current = new Scene(still);

  // ── Drawing ────────────────────────────────────────────────────────────────
  const host = useRef(null);
  const label = useRef(null);
  const cost = useRef(null);       // what a timed bomb took
  const honour = useRef(null);     // the number of a combo of 25, 50 or 100
  const headline = useRef(null);   // the words on the big marble
  const view = useRef({});
  const icy = frozen > 0;
  const warn = !relax && !daily && !icy && timeLeft <= 10;
  view.current = {
    L, look, frozen, column, warn, tint: guide || studio ? null : { mayhem: 3, relax: 2, daily: 1 }[mode], ring: studio ? 0 : relax ? levelPart : daily ? movesLeft / DAILY_MOVES : Math.min(1, timeLeft / 60),
    help: choices.strongShapes === 'true', score: number(score),
    time: relax || studio ? '' : clock(timeLeft), marbles: !!studio,
  };

  const kick = useRef(() => {});
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block';
    host.current.appendChild(canvas);
    const g = createPainter(canvas, mode === 'mayhem' || mode === 'paint' || daily);
    let frame = 0;
    let last = 0;
    let ring = view.current.ring;
    let halo = '';
    // Sharp enough for a 3x screen; softer only if this device cannot keep up.
    let scale = Math.min(window.devicePixelRatio || 1, 3);
    let gaps = [];
    let tried = null;              // { scale, mean } before the last change

    const draw = () => {
      frame = 0;
      const now = performance.now();
      const S = scene.current;
      const v = view.current;
      const gap = now - last;
      if (last && gap < 100) {
        gaps.push(gap);
        if (gaps.length >= 60) {
          const mean = gaps.reduce((a, b) => a + b) / gaps.length;
          if (tried && mean > tried.mean * 0.85) { // no help: the screen itself is slow, as in battery saving
            scale = tried.scale;
            tried = { scale, mean: 0, done: true };
          } else if (!tried?.done && scale > 1 && gaps.filter(ms => ms > 21).length > 20) {
            tried = { scale, mean };
            scale = scale > 2 ? 2 : Math.max(1, scale - 0.5);
          } else if (!tried?.done) tried = null;
          gaps = [];
        }
      }
      S.tidy(now);
      const step = still ? 1 : 0.16;
      ring = Math.abs(v.ring - ring) < 0.003 ? v.ring : ring + (v.ring - ring) * step;
      const busy = S.busy(now) || ring !== v.ring;
      if (!g.lost) {
        g.begin(v.L.W, v.L.H, scale, GROUND[v.look]);
        drawLook(v.look, g, v.L, S, now, {
          tint: v.tint, help: v.help, ring, warn: v.warn, column: v.column, light: scale < 2 && window.devicePixelRatio >= 2,
          scoreHalf: v.look === 'big' ? widthOf(v.score, Math.min(40, (v.L.head - v.L.top) / 2)) / 2 : 0,
          clock: mode !== 'mayhem' || (!S.frozen && now - S.frozeAt > 500) ? null : v.look === 'big'
            ? { x: v.L.W / 2, y: v.L.head - (v.L.H < 700 ? 15 : 16), w: 122, h: v.L.H < 700 ? 18 : 24, room: 0, deep: v.L.H < 700 ? 0.15 : 0.75 } // thin snow: the score is close
            : { x: (v.L.W + Math.min(v.L.W, 450)) / 2 - 16 - widthOf(v.time, 35) / 2, y: v.L.top + 24, w: widthOf(v.time, 35) + 16, h: 34, room: 22 },
        });
        g.end();
      }
      if (label.current) {
        const w = rowLabel(v.L, S, now);
        if (w && v.marbles && w.text.startsWith('+')) w.text = S.last.burst ? 'Burst!' : `+${S.last.size}`;
        placeWords(label.current, w);
      }
      if (honour.current) placeWords(honour.current, honourLabel(v.L, S, now));
      if (cost.current) {
        const c = costLabel(v.L, S, now);
        const { style } = cost.current;
        style.visibility = c ? 'visible' : 'hidden';
        if (c) {
          style.fontSize = `${c.size}px`;
          style.opacity = c.alpha;
          style.transform = `translate(${c.x}px, ${c.y}px) translate(-50%, -50%) scale(${c.scale})`;
        }
      }
      if (headline.current) {
        const t = bigText(v.L, S, now);
        const next = `${t.dark}${t.bare}${t.ground}`;
        if (next !== halo) {
          halo = next;
          headline.current.style.setProperty('--words', t.dark ? INK : '#FFFFFF');
          headline.current.style.textShadow = t.bare ? outline(t.ground, 3) : 'none';
        }
      } else halo = '';
      last = busy ? now : 0;
      if (busy) frame = requestAnimationFrame(draw);
    };
    kick.current = () => { if (!frame) frame = requestAnimationFrame(draw); };
    g.onRestored = () => kick.current();
    const wake = kick.current;
    document.addEventListener('visibilitychange', wake);
    let open = true;
    document.fonts?.load(`20px ${DISPLAY}`).catch(() => {}).then(() => {
      if (!open) return;
      g.drawSymbols();
      kick.current();
    });
    kick.current();
    return () => {
      open = false;
      cancelAnimationFrame(frame);
      kick.current = () => {};
      document.removeEventListener('visibilitychange', wake);
      g.close();
      g.canvas.remove();
    };
  }, []);

  // Some phones show a strip of the page itself under the game: same colour.
  const covered = paused || gameOver;
  useEffect(() => {
    if (guide) return undefined; // the screen behind it has its own colour
    document.body.style.background = covered ? PAPER : GROUND[look];
    return () => { document.body.style.background = PAPER; };
  }, [look, covered]);

  // ── Telling the scene what happened ────────────────────────────────────────
  useLayoutEffect(() => {
    const now = performance.now();
    scene.current.stopped = paused || gameOver;
    const edges = scene.current.show({ board, move, kind, ms: moveMs, event }, now);
    scene.current.setPowerUps(powerUps, now);
    scene.current.setFrozen(frozen > 0, now);
    edges.forEach(side => sfx.playSpawn(side));
    kick.current();
  }, [board, move, kind, event, powerUps, !!frozen, paused, gameOver]);
  useLayoutEffect(() => {
    if (comboOver) scene.current.endCombo(performance.now());
    kick.current();
  }, [comboOver]);
  useLayoutEffect(() => {
    if (boom) scene.current.boom(boom, performance.now());
    kick.current();
  }, [boom]);
  useEffect(() => { kick.current(); });

  // ── Touch ──────────────────────────────────────────────────────────────────
  const now = useRef({});
  now.current = { p: L.p, disabled, onColSlide, onRowSlide, onDragStart, onMiss: guide?.onMiss };
  const touch = useRef({ col: 0, row: 0, axis: null });
  const responder = useRef(null);
  if (!responder.current) {
    const far = (_, g) => !now.current.disabled && (Math.abs(g.dx) > DRAG_START || Math.abs(g.dy) > DRAG_START);
    const letGo = () => { scene.current.release(performance.now()); touch.current.axis = null; kick.current(); };
    responder.current = PanResponder.create({
      onStartShouldSetPanResponder: () => !now.current.disabled,
      onStartShouldSetPanResponderCapture: () => !now.current.disabled,
      onMoveShouldSetPanResponder: far,
      onMoveShouldSetPanResponderCapture: far,
      onShouldBlockNativeResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const cell = (v, n) => Math.min(n - 1, Math.max(0, Math.floor((v ?? 0) / now.current.p)));
        touch.current = { col: cell(e.nativeEvent.locationX, COLS), row: cell(e.nativeEvent.locationY, ROWS), axis: null };
      },
      onPanResponderMove: (_, g) => {
        const { p, disabled: off } = now.current;
        const t = touch.current;
        if (off) return;
        if (!t.axis) {
          if (Math.max(Math.abs(g.dx), Math.abs(g.dy)) < DRAG_START) return;
          t.axis = Math.abs(g.dy) >= Math.abs(g.dx) ? 'col' : t.row === MAIN_ROW ? 'row' : 'none';
          if (t.axis !== 'none') now.current.onDragStart?.(); // the drag moves the final board
        }
        if (t.axis === 'none') return;
        const by = Math.max(-1, Math.min(1, (t.axis === 'row' ? g.dx : g.dy) / p));
        scene.current.dragTo(t.axis, t.axis === 'row' ? MAIN_ROW : t.col, by);
        kick.current();
      },
      onPanResponderRelease: (_, g) => {
        const { p, disabled: off } = now.current;
        const { col, row } = touch.current;
        const x = Math.abs(g.dx);
        const y = Math.abs(g.dy);
        letGo();
        if (off) return;
        if (x > y && x > p * 0.45 && row === MAIN_ROW) now.current.onRowSlide(g.dx > 0 ? 'right' : 'left', Math.max(0, 1 - x / p));
        else if (x > y && x > p * 0.45) now.current.onMiss?.();
        else if (y > x && y > p * 0.45) now.current.onColSlide(col, g.dy > 0 ? 'down' : 'up', Math.max(0, 1 - y / p));
      },
      onPanResponderTerminate: letGo,
    });
  }

  // ── The line of words under the board ──────────────────────────────────────
  const [note, setNote] = useState(null); // a burst or the end of a combo, for a moment
  useEffect(() => {
    if (event?.honour) {
      setNote(`Combo ${event.honour}!`);
      const off = setTimeout(() => setNote(null), 1800);
      return () => clearTimeout(off);
    }
    if (!event?.burst) { setNote(old => (old === NEW_COLOUR ? old : null)); return undefined; }
    const on = setTimeout(() => setNote(mode === 'mayhem' ? MORE_TIME : 'Burst!'), 200);
    const off = setTimeout(() => setNote(null), 1400);
    return () => { clearTimeout(on); clearTimeout(off); };
  }, [event]);
  useEffect(() => {
    if (!comboOver || comboOver.count < 2) return undefined;
    if (record === comboOver.id) {
      setNote(NEW_RECORD);
      sfx.playWin();
      const off = setTimeout(() => setNote(null), 2200);
      return () => clearTimeout(off);
    }
    if (!comboOver.extra || studio) return undefined;
    setNote(`Combo ${comboOver.count}  +${number(comboOver.extra)}`);
    const off = setTimeout(() => setNote(null), 1200);
    return () => clearTimeout(off);
  }, [comboOver]);
  useEffect(() => {
    if (!boom) { setNote(null); return undefined; } // a new game
    setNote(`Boom! \u2212${BOOM_COST} seconds`);
    const off = setTimeout(() => setNote(null), 1600);
    return () => clearTimeout(off);
  }, [boom]);
  const known = useRef(level);               // the level last seen, once its move has landed
  useEffect(() => {
    if (!relax || playing || known.current === level) return;
    if (known.current < SIXTH_COLOUR_LEVEL && level >= SIXTH_COLOUR_LEVEL) {
      setNote(NEW_COLOUR);
      setTimeout(() => setNote(old => (old === NEW_COLOUR ? null : old)), 2500);
    }
    known.current = level;
  }, [level, playing]);
  const [bombId, bomb] = Object.entries(powerUps ?? {}).find(([, pu]) => pu.type === 'tbomb') ?? [];
  const warned = useRef(null);               // the last timed bomb that was announced
  useEffect(() => {
    if (!bombId || warned.current === bombId) return undefined;
    warned.current = bombId;
    sfx.playAlarm();
    haptics.vibrateAlarm();
    setNote('Timed bomb!');
    const off = setTimeout(() => setNote(null), 1600);
    return () => clearTimeout(off);
  }, [bombId]);
  useEffect(() => {
    if (!bomb || bomb.timer > BOMB_TICKS) return;
    sfx.playTick(bomb.timer);
    haptics.vibrateTick();
  }, [bombId, bomb?.timer]);
  const left = BURST_EVERY - (combo % BURST_EVERY);
  const words = studio?.say || (note ?? [
    combo === 0 ? '' : combo === 1 ? 'Combo' : `Combo ${combo}${left < 3 ? `, ${left} to go` : ''}`,
    double > 0 ? `x2 ${double}` : '',
  ].filter(Boolean).join(' · ')) || studio?.words;
  const low = height < 700;
  const barWidth = low ? 142 : 170;
  const paid = useRef({ burst: 0, end: 0 }); // the last burst and combo end that paid something
  if (event?.burst) paid.current.burst = event.id;
  if (comboOver?.extra) paid.current.end = comboOver.id;
  const pay = `${paid.current.burst}/${paid.current.end}`;

  // ── Score and time ─────────────────────────────────────────────────────────
  const side = Math.max(0, (width - 450) / 2);
  const headSize = Math.min(40, (L.head - L.top) / 2);
  const timeWords = frozen > 0 ? `Frozen ${frozen}` : daily ? (movesLeft === 1 ? 'Move left' : 'Moves left') : note === MORE_TIME ? `+${BURST_SECONDS} seconds` : 'Time left';

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: GROUND[look], overflow: 'hidden' }]}>
      <View ref={host} style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false} />

      {guide ? (
        <View style={[styles.guideHead, { top: L.top, height: L.head - L.top, left: side + 16, right: side + 16 }]} pointerEvents="none">{guide.head}</View>
      ) : studio ? studio.head : look === 'spill' ? (
        <View style={[styles.top, { top: L.top + 3, left: side + 16, right: side + 16 }]} pointerEvents="none">
          <View>
            <Score value={score} pay={pay} still={still} style={[styles.figures, styles.fromLeft]} />
            <Text style={styles.small}>Score</Text>
          </View>
          <View style={styles.right}>
            {relax ? (
              <>
                <Text style={styles.level}>Level {level}</Text>
                <View style={styles.levelTrack}><View style={[styles.levelFill, { width: `${Math.round(levelPart * 100)}%` }]} /></View>
              </>
            ) : (
              <>
                <Text style={[styles.figures, (warn || icy) && { color: icy ? FROZEN : WARN }]}>{daily ? movesLeft : clock(timeLeft)}</Text>
                <Text style={[styles.small, icy && { color: FROZEN }]}>{timeWords}</Text>
              </>
            )}
          </View>
        </View>
      ) : (
        <View ref={headline} style={[styles.headline, { height: L.head }]} pointerEvents="none">
          <View style={{ position: 'absolute', top: L.top + (L.head - L.top) * 0.37 - headSize * 0.7 }}>
            <Score value={score} pay={pay} still={still} style={[styles.onMarble, { fontSize: headSize, lineHeight: headSize * 1.4 }]} />
          </View>
          <Text style={[styles.onMarble, styles.underScore, warn && [styles.lastSeconds, L.H < 700 && { fontSize: 18, lineHeight: 20 }], icy && { color: FROZEN }]}>
            {relax ? `Level ${level}` : daily ? `${movesLeft} ${movesLeft === 1 ? 'move' : 'moves'} left` : `${clock(timeLeft)} ${frozen > 0 ? 'frozen' : 'left'}`}
          </Text>
        </View>
      )}

      <Text ref={label} style={styles.rowLabel} pointerEvents="none" accessible={false} />
      {relax && <Text ref={honour} style={styles.rowLabel} pointerEvents="none" accessible={false} />}
      {mode === 'mayhem' && (
        <Text ref={cost} style={[styles.rowLabel, styles.cost]} pointerEvents="none" accessible={false}>{`\u2212${BOOM_COST}`}</Text>
      )}

      {guide?.cover(L)}

      <View
        {...responder.current.panHandlers}
        style={{ position: 'absolute', left: L.x, top: L.y, width: COLS * L.p, height: ROWS * L.p, touchAction: 'none', cursor: 'pointer' }}
        accessibilityLabel="Marble board"
      />

      {/* A clicked button must not keep the keyboard, or Space would press it again. */}
      <View onMouseDown={e => e.preventDefault()} style={[styles.bar, { top: L.buttons, left: side + 8, right: side + 8 }]}>
        {guide?.foot ?? (
        <>
        <View style={styles.barSide}>
          <RoundButton icon="back" label="Back to menu" onPress={onBack} />
          {onRestart && <RoundButton icon="restart" label="Restart" onPress={onRestart} />}
        </View>
        <View style={styles.status} pointerEvents="none">
          <Text style={[styles.statusWords, low && { fontSize: 16 }]} numberOfLines={1}>{words}</Text>
          <View style={[styles.comboTrack, { width: barWidth, opacity: combo > 0 && !daily ? 1 : 0 }]}>
            <Animated.View style={[styles.comboFill, {
              transform: [{ translateX: playing ? 0 : comboBar.interpolate({ inputRange: [0, 1], outputRange: [-barWidth, 0] }) }],
            }]} />
          </View>
        </View>
        <View style={[styles.barSide, { justifyContent: 'flex-end' }]}>
          <RoundButton icon={paused ? 'play' : 'pause'} label={paused ? 'Resume' : 'Pause'} onPress={onPause} disabled={gameOver} />
        </View>
        </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  guideHead: { position: 'absolute', justifyContent: 'center' },
  top: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  right: { alignItems: 'flex-end' },
  figures: { fontFamily: DISPLAY, fontSize: 35, lineHeight: 42, color: INK },
  fromLeft: { transformOrigin: '0% 50%' },
  small: { fontFamily: BODY, fontWeight: '600', fontSize: 16, lineHeight: 20, color: INK },
  level: { fontFamily: DISPLAY, fontSize: 24, lineHeight: 34, color: INK },
  levelTrack: { width: 120, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: TRACK, overflow: 'hidden' },
  levelFill: { height: 10, borderRadius: 5, backgroundColor: INK },

  headline: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
  onMarble: { fontFamily: DISPLAY, color: 'var(--words, #FFFFFF)', textAlign: 'center' },
  underScore: { position: 'absolute', bottom: 6, fontFamily: BODY, fontWeight: '700', fontSize: 16, lineHeight: 20 },

  lastSeconds: { fontSize: 22, lineHeight: 26, bottom: 5 },
  cost: { color: WARN, textShadow: outline('#FFFFFF', 3), visibility: 'hidden' },
  rowLabel: { position: 'absolute', left: 0, top: 0, fontFamily: DISPLAY, color: INK, whiteSpace: 'nowrap', lineHeight: '1', willChange: 'transform' },

  bar: { position: 'absolute', height: 44, flexDirection: 'row', alignItems: 'center' },
  barSide: { width: 88, flexDirection: 'row' },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  status: { flex: 1, alignItems: 'center' },
  statusWords: { fontFamily: BODY, fontWeight: '700', fontSize: 17, lineHeight: 22, minHeight: 22, color: INK },
  comboTrack: { height: 6, borderRadius: 3, marginTop: 3, backgroundColor: TRACK, overflow: 'hidden' },
  comboFill: { width: '100%', height: 6, borderRadius: 3, backgroundColor: INK },
});
