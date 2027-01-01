/**
 * TutorialModal.js: "How to play". A small board plays each lesson by itself,
 * with the real rules and in the player's own look (lessons are in lessons.js).
 * The first page also opens the guided first game (Practice.js).
 */
import React, { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBackButton } from '../backButton';
import { COLS, ROWS, MAIN_ROW } from '../constants';
import { createInitialState, gameReducer } from '../game';
import { KEYS, LESSONS, MODES, POWER_UPS, POWER_UP_HEADS, lessonMove, lessonState } from '../lessons';
import { INK, PAPER, TRACK, DISPLAY, mix } from '../look';
import { useChoices } from '../settings';
import { useChainPlayback } from '../useChainPlayback';
import { GROUND, drawLook, rowLabel } from '../board/looks';
import { createPainter } from '../board/painter';
import { shell } from '../board/effects';
import { REST } from '../board/roll';
import { MARK, Scene } from '../board/scene';
import Practice from './Practice';
import { Button, IconButton, Painting, hasMouse, useAlone, words } from './ui';
import { placeWords } from './words';

const SWIPE_MS = 460;
const lessMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const load = (state, action) => (action.type === 'LOAD' ? action.state : gameReducer(state, action));

function Demo({ width, height, games, bar, choices }) {
  const look = choices.boardLook;
  const L = useMemo(() => {
    const y = look === 'big' ? 72 : 6;
    const p = Math.floor(Math.min((width - 24) / COLS, (height - y - 6) / ROWS));
    return { W: width, H: height, p, top: 0, y, x: (width - COLS * p) / 2, mid: y + ROWS / 2 * p, head: y - 14, buttons: height };
  }, [width, height, look]);
  const [state, dispatch] = useReducer(load, games[0], game => lessonState(game, createInitialState));
  const chain = useChainPlayback(state.playback, state.boards[0]);
  const live = useRef({});
  live.current = { state, chain, L, look, help: choices.strongShapes === 'true' };

  const host = useRef(null);
  const label = useRef(null);
  const scene = useRef(null);
  if (!scene.current) scene.current = new Scene(lessMotion());
  const finger = useRef(null);           // { move, t }: the swipe being shown
  const kick = useRef(() => {});

  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block';
    host.current.appendChild(canvas);
    const g = createPainter(canvas, true);
    let frame = 0;
    const draw = () => {
      frame = 0;
      const now = performance.now();
      const v = live.current;
      const S = scene.current;
      S.tidy(now);
      const f = finger.current;
      const u = f ? Math.min(1, (now - f.t) / SWIPE_MS) : 0;
      const by = f ? (u * u * (3 - 2 * u)) * (f.move.dir === 'right' || f.move.dir === 'down' ? 1 : -1) : 0;
      const row = f?.move.type === 'ROW_SLIDE';
      if (f) S.dragTo(row ? 'row' : 'col', row ? MAIN_ROW : f.move.col, by);
      if (!g.lost) {
        g.begin(v.L.W, v.L.H, Math.min(window.devicePixelRatio || 1, 3), GROUND[v.look]);
        drawLook(v.look, g, v.L, S, now, { help: v.help, ring: 1, scoreHalf: 0, column: null, clock: null });
        if (f) {
          const x = v.L.x + (row ? 2.5 + by : f.move.col + 0.5) * v.L.p;
          const y = v.L.y + (row ? MAIN_ROW + 0.5 : MAIN_ROW + 1.5 + by) * v.L.p;
          g.circle(x, y, v.L.p * 0.4, INK, 0.3);
          g.arc(x, y, v.L.p * 0.4, 3, 0, Math.PI, '#FFFFFF');
        }
        g.end();
      }
      if (label.current) placeWords(label.current, rowLabel(v.L, S, now));
      if (f || S.busy(now)) frame = requestAnimationFrame(draw);
    };
    kick.current = () => { if (!frame) frame = requestAnimationFrame(draw); };
    g.onRestored = () => kick.current();
    kick.current();
    return () => { cancelAnimationFrame(frame); kick.current = () => {}; g.close(); g.canvas.remove(); };
  }, []);

  useLayoutEffect(() => {
    const now = performance.now();
    scene.current.show({ board: chain.board, move: state.playback, kind: chain.kind, ms: chain.moveMs, event: chain.event }, now);
    scene.current.setPowerUps(chain.playing ? chain.powerUps ?? {} : state.powerUps, now);
    kick.current();
  });

  // The time a combo has left: full at each match, then it drains.
  const left = useRef(null);
  const draining = state.combos[0] > 0 && !chain.playing;
  useLayoutEffect(() => {
    if (!left.current) return;
    const { style } = left.current;
    style.transition = draining ? 'transform 4s linear' : 'none';
    style.transform = `scaleX(${draining || !state.combos[0] ? 0 : 1})`;
  }, [draining, state.combos[0]]);

  useEffect(() => {
    let open = true;
    const wait = ms => new Promise(done => setTimeout(done, ms));
    (async () => {
      for (let n = 0; open; n++) {
        const game = games[n % games.length];
        dispatch({ type: 'LOAD', state: lessonState(game, createInitialState) });
        await wait(1000);
        for (let i = 0; open && i < game.moves; i++) {
          const move = lessonMove(live.current.state.boards[0], game.only);
          if (!move) break;
          finger.current = { move, t: performance.now() };
          kick.current();
          await wait(SWIPE_MS);
          if (!open) return;
          finger.current = null;
          scene.current.release(performance.now());
          live.current.chain.finish(0);
          dispatch(move);
          await wait(60);
          while (open && live.current.chain.playing) await wait(60);
          await wait(420);
        }
        await wait(1300);
      }
    })();
    return () => { open = false; };
  }, [games]);

  return (
    <>
    <View style={{ width, height, borderRadius: 20, overflow: 'hidden', backgroundColor: GROUND[look] }} accessibilityLabel="A board that shows the move">
      <View ref={host} style={StyleSheet.absoluteFill} />
      <Text ref={label} style={styles.rowLabel} accessible={false} />
    </View>
    {bar && <View style={styles.bar}><View ref={left} style={styles.barLeft} /></View>}
    </>
  );
}

/** One marble of each power-up. */
function PowerUps({ help }) {
  return POWER_UPS.map(([type, text], i) => (
    <React.Fragment key={type}>
    {POWER_UP_HEADS[type] && <Text style={[words.strong, { marginTop: 8 }]}>{POWER_UP_HEADS[type]}</Text>}
    <View style={styles.power}>
      <Painting
        width={50} height={50}
        paint={(g) => {
          const bomb = type === 'tbomb';
          const q = { x: 24, y: 23, r: bomb ? 18 : 20, c: [0, 1, 2, 0, 1, 4, 3][i], u: MARK[type], n: 9, m: REST };
          g.shadow(q.x, q.y, q.r);
          g.marbles([q], PAPER, 0, help);
          if (bomb) shell(g, q);
        }}
      />
      <Text style={[words.body, styles.small, { flex: 1 }]}>{text}</Text>
    </View>
    </React.Fragment>
  ));
}

/** How the modes differ, and other ways to move. */
const Modes = () => [...MODES, ...(hasMouse() ? [KEYS] : [])].map(([name, text]) => (
  <View key={name} style={{ marginTop: 10 }}>
    <Text style={words.strong}>{name}</Text>
    <Text style={[words.body, styles.small]}>{text}</Text>
  </View>
));

export default function TutorialModal({ onClose }) {
  useBackButton(onClose);
  const alone = useAlone();
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const choices = useChoices();
  const [step, setStep] = useState(0);
  const [practising, setPractising] = useState(false);
  const lesson = LESSONS[step];
  const pages = LESSONS.length + 2; // then the power-ups and the modes
  const width = Math.min(W, 480) - 32;
  const height = Math.max(200, Math.min(560, H - insets.top - insets.bottom - 269));

  const side = W < 360 ? 90 : 100;

  if (practising) return <Practice last="Done" onClose={() => setPractising(false)} />;
  return (
    <View ref={alone} style={[StyleSheet.absoluteFill, { backgroundColor: PAPER }]} accessibilityViewIsModal>
      <View style={[styles.page, { paddingTop: insets.top + 4, paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">How to play</Text>
          <Button label="Skip" outline tight onPress={onClose} />
        </View>
        {lesson ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Demo key={`${step}${choices.boardLook}`} width={width} height={height - (lesson.bar ? 30 : 0)} games={lesson.games} bar={lesson.bar} choices={choices} />
            <Text style={[words.strong, { marginTop: 12, fontSize: 19, lineHeight: 24 }]}>{lesson.title}</Text>
            <Text style={[words.body, { minHeight: 92 }]}>{lesson.text}</Text>
          </View>
        ) : (
          <ScrollView key={step} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            <Text style={[words.strong, { fontSize: 19, lineHeight: 24 }]}>{step === LESSONS.length ? 'Power-ups' : 'The modes'}</Text>
            {step === LESSONS.length ? (
              <>
                <Text style={words.body}>Clear one to set it off. One can set off another.</Text>
                <PowerUps help={choices.strongShapes === 'true'} />
              </>
            ) : <Modes />}
          </ScrollView>
        )}
        <View style={styles.nav}>
          <View style={{ width: side }}>
            {step ? <IconButton icon="back" label="Previous page" onPress={() => setStep(n => Math.max(0, n - 1))} />
              : <Button label="Practice" outline tight onPress={() => setPractising(true)} />}
          </View>
          <View style={[styles.dots, W < 360 && { gap: 2 }]} accessibilityLabel={`Page ${step + 1} of ${pages}`}>
            {Array.from({ length: pages }, (_, i) => <View key={i} style={[styles.dot, i === step && { backgroundColor: INK }]} />)}
          </View>
          <Button label={step < pages - 1 ? 'Next' : 'Done'} style={{ width: side }} onPress={() => (step < pages - 1 ? setStep(n => Math.min(pages - 1, n + 1)) : onClose())} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 },
  title: { fontFamily: DISPLAY, fontSize: 26, lineHeight: 34, color: INK },
  rowLabel: { position: 'absolute', left: 0, top: 0, fontFamily: DISPLAY, color: INK, whiteSpace: 'nowrap', lineHeight: '1' },
  bar: { width: 142, height: 6, borderRadius: 3, marginTop: 14, marginBottom: 10, alignSelf: 'center', overflow: 'hidden', backgroundColor: TRACK },
  barLeft: { width: 142, height: 6, borderRadius: 3, backgroundColor: INK, transformOrigin: '0% 50%' },
  power: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  small: { fontSize: 16, lineHeight: 20 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: mix(PAPER, INK, 0.2) },
});
