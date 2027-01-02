/**
 * PaintingsScreen.js: the mode Paintings: the gallery, the picture on the easel, and the
 * moment it is finished. The rules are in paintings.js and game.js, the pictures in
 * themes.js and pictures.js. It is saved after every move; there is no clock and nothing to lose.
 */
import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useAccount } from '../account';
import { useBackButton } from '../backButton';
import { random } from '../board/roll';
import { comboWindow } from '../combo';
import { createInitialState, gameReducer } from '../game';
import * as haptics from '../haptics';
import { DISPLAY, FLAT, INK, PAPER, easelGrid } from '../look';
import {
  PAINTINGS_KEY, countFrames, easelOf, filledOf, frameOf, inRoom, isFinished, isLessPainted, isPainted, nextOf, paintedOf, paintingsSave, partAgain, partOf, percentOf, pictureOf, readPaintings, roomOf,
  themeAt, totalPainted,
} from '../paintings';
import { ROOM } from '../pictures';
import * as sfx from '../sounds';
import { shareResult } from '../stats';
import { useChainPlayback } from '../useChainPlayback';
import { useLeaderboard } from '../useLeaderboard';
import { useComboTimer } from '../useComboTimer';
import { useStepSounds } from '../useStepSounds';

import Collection, { Large } from '../components/Collection';
import Easel from '../components/Easel';
import Framed, { FrameSign } from '../components/Framed';
import { KeepScreen, NameScreen, PauseScreen } from '../components/GameScreens';
import Icon from '../components/Icon';
import Picture from '../components/Picture';
import PlayBoard from '../components/PlayBoard';
import Practice from '../components/Practice';
import { Button, FRAME_NAMES, IconButton, Painting, click, lessMotion, words } from '../components/ui';

const number = n => n.toLocaleString('en-US');
const SAY_MS = 1700;

/** Something that is hung on the wall: it drops into its place. */
function useHang(yes) {
  const ref = useRef(null);
  useEffect(() => {
    if (yes && !lessMotion()) ref.current?.animate([{ transform: 'translateY(-60px) scale(1.4) rotate(-5deg)' }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' });
  }, []);
  return ref;
}

function Frame({ painting, n, hung, onOpen }) {
  const ref = useHang(hung);
  const picture = pictureOf(painting, n);
  const { name, grand } = picture;
  const ready = isPainted(painting, n);
  const started = partOf(painting, n) > 0;
  const title = ready || started ? name : grand ? 'Masterpiece' : `Number ${number(n)}`;
  const more = partAgain(painting, n);
  const note = ready && more > 0 ? `Repainting, ${Math.max(1, Math.floor(more * 100))}%` : ready ? `Number ${number(n)}` : started ? `${percentOf(painting, n)} painted` : 'Not started';
  return (
    <TouchableOpacity
      ref={ref} style={[styles.frame, hung && { zIndex: 2 }]} onPress={click(() => onOpen(n))}
      accessibilityRole="button" accessibilityLabel={`${title}. ${note}${ready ? FRAME_NAMES[frameOf(painting, n)] : ''}`}
    >
      <View style={styles.canvas}>
        <Framed frame={ready ? frameOf(painting, n) : 0} faint={!ready} glint={ready ? 250 + ((n - 1) % ROOM) * 130 : null}>
          <Picture picture={picture} filled={ready ? null : filledOf(painting, n)} />
        </Framed>
      </View>
      <Text style={styles.frameName} numberOfLines={1}>{title}</Text>
      <Text style={words.note}>{note}</Text>
    </TouchableOpacity>
  );
}

function Gallery({ painting, hung, onOpen, onAll, onBack }) {
  const insets = useSafeAreaInsets();
  const [room, setRoom] = useState(hung ? roomOf(hung) : painting.again?.[painting.n] ? roomOf(painting.n) : painting.room);
  const [shown, setShown] = useState(null); // a finished picture, large
  const list = inRoom(room);
  const ready = list.filter(n => isPainted(painting, n)).length;
  const theme = themeAt(painting, room);
  const total = totalPainted(painting);
  const next = nextOf(painting);
  const Turn = ({ by, label, off }) => (
    <TouchableOpacity style={[styles.turn, off && { opacity: 0.25 }]} disabled={off} onPress={click(() => setRoom(room + by))} accessibilityRole="button" accessibilityLabel={label}>
      <View style={by > 0 && { transform: [{ rotate: '180deg' }] }}><Icon name="back" /></View>
    </TouchableOpacity>
  );
  return (
    <View style={{ flex: 1, backgroundColor: theme?.wall ?? PAPER }}>
      <View style={[styles.column, { paddingTop: insets.top + 4, paddingBottom: insets.bottom + 14 }]}>
        <View style={styles.head}>
          <IconButton icon="back" label="Back to menu" onPress={onBack} />
          <Text style={styles.title} accessibilityRole="header">Paintings</Text>
          {total > 0 && (
            <Button
              label={`${number(total)} painted`} outline tight style={{ marginLeft: 'auto' }} onPress={onAll}
              accessibilityLabel={`${number(total)} painted. See all your paintings`}
            />
          )}
        </View>
        <View style={styles.rooms}>
          <Turn by={-1} label="The room before" off={room === 1} />
          <View style={{ alignItems: 'center' }} aria-live="polite">
            <Text style={styles.room}>{theme?.name ?? `Room ${number(room)}`}</Text>
            <Text style={words.body}>{theme && `Room ${number(room)}, `}{ready < ROOM ? `${ready} of ${ROOM} painted` : theme ? 'all painted' : 'All painted'}</Text>
          </View>
          <Turn by={1} label="The next room" off={room >= painting.room} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 6 }}>
          <View key={room} style={styles.wall}>
            {list.map(n => <Frame key={n} painting={painting} n={n} hung={n === hung} onOpen={isPainted(painting, n) ? setShown : onOpen} />)}
          </View>
          {room === painting.from && ready === 0 && ( // the first room with a theme, also for who knows the old ones
            <Text style={[words.body, { marginVertical: 14 }]}>Match marbles, and their paint fills the picture, three colours at a time: match the colours of the striped areas. Take all the time you want: everything is saved. Few moves earn a silver or gold frame.</Text>
          )}
        </ScrollView>
        <Button
          label={`${partOf(painting, next) ? 'Go on with' : 'Start'} number ${number(next)}`} wide style={{ alignSelf: 'center', width: 280, marginTop: 8 }}
          onPress={() => onOpen(next)}
        />
      </View>
      {shown && <Large painting={painting} list={paintedOf(painting)} n={shown} onShow={setShown} onClose={() => { setRoom(roomOf(shown)); setShown(null); }} onAgain={onOpen} />}
    </View>
  );
}

const WIN_MS = 1000; // a won frame waits until the picture hangs
const LAND_MS = 300; // and is this long on its way

/** Pieces of gold or silver that fly off when the frame lands. */
function sparks(layer, gold) {
  const { width, height } = layer.getBoundingClientRect();
  const many = gold ? 34 : 16;
  for (let i = 0; i < many; i++) {
    const a = (i + Math.random() * 0.8) * 2 * Math.PI / many;
    const [x, y] = [width / 2 * (1 + Math.cos(a)), height / 2 * (1 + Math.sin(a))];
    const far = 50 + Math.random() * (gold ? 110 : 60);
    const d = 6 + Math.random() * (gold ? 11 : 7);
    const node = document.createElement('i');
    const colour = (gold ? ['#FBE38C', '#DEAC42', '#FFFAE0', '#B0781E'] : ['#F7FAFC', '#B9C4D0', '#FFFFFF'])[i % (gold ? 4 : 3)];
    node.style.cssText = `position:absolute;left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px;background:${colour};box-shadow:0 0 0 1.5px ${INK}`;
    layer.appendChild(node);
    const to = k => `translate(${Math.cos(a) * far * k}px, ${Math.sin(a) * far * k + 90 * k * k}px) rotate(${45 + k * 260}deg)`;
    node.animate([{ transform: to(0), opacity: 1 }, { transform: to(0.7), opacity: 1, offset: 0.6 }, { transform: `${to(1.1)} scale(0.2)`, opacity: 1 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(0.1, 0.7, 0.5, 1)', fill: 'both' }).onfinish = () => node.remove();
  }
}

function Finished({ painting, onNext, onAgain, onHang }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { n } = painting;
  const picture = pictureOf(painting, n);
  const { name, areas } = picture;
  const frame = frameOf(painting, n);
  const work = useHang(true);
  const room = roomOf(n);
  const ready = inRoom(room).filter(one => isPainted(painting, one)).length;
  const next = nextOf(painting);
  const size = Math.max(160, Math.min(W - 32, 500, (H - insets.top - insets.bottom - (frame ? 390 : 330)) * 1.7));
  const again = painting.again?.[n]; // it was painted before
  // A frame that was won arrives by itself, after the picture.
  const won = again ? again.won : picture.goal ? frame : 0;
  const count = countFrames(painting)[won === 2 ? 'gold' : 'silver'];
  const layer = useRef(null);
  const moulding = useRef(null);
  const prize = useRef(null);
  useEffect(() => {
    sfx.playHonour(ready === ROOM && !again ? 2 : 1);
    haptics.vibrateHonour(1);
    if (!won) return undefined;
    const still = lessMotion();
    const land = () => {
      sfx.playFrame(won === 2);
      haptics.vibrateHonour(won);
      if (still) return;
      sparks(layer.current, won === 2);
      work.current.animate([{ transform: 'none' }, { transform: 'scale(0.94)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    };
    if (still) {
      const timer = setTimeout(land, 300);
      return () => clearTimeout(timer);
    }
    prize.current.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 420, delay: WIN_MS + LAND_MS + 120, easing: 'ease-out', fill: 'backwards' });
    // The sound and the sparks follow the frame itself, so they never come before it.
    const flight = moulding.current.animate([{ transform: 'scale(2.1) rotate(-9deg)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: LAND_MS, delay: WIN_MS, easing: 'ease-in', fill: 'backwards' });
    flight.onfinish = land;
    return () => { flight.onfinish = null; };
  }, []);
  const rain = useMemo(() => (
    <Painting
      width={W} height={H}
      paint={(g) => {
        const rand = random(n);
        const r = Math.min(W * 0.56, H * 0.42);
        g.paint(W / 2, H * 0.36, r, FLAT[areas[0].c % 5], 4.1);
        for (let i = 0; i < 46; i++) {
          const a = rand() * 2 * Math.PI;
          const far = r * (1.1 + rand());
          g.paint(W / 2 + Math.cos(a) * far * 0.8, H * 0.36 + Math.sin(a) * far, 4 + 13 * rand() ** 2, FLAT[Math.floor(rand() * 5)], i);
        }
      }}
    />
  ), [W, H, n]);
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">{rain}</View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.finished, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <View ref={work} style={{ width: size, zIndex: 2 }}>
          <Framed frame={frame} thick={Math.round(size * 0.07)} glint={won ? WIN_MS + LAND_MS + 250 : null} moulding={moulding}><Picture picture={picture} /></Framed>
          <View ref={layer} style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden />
        </View>
        <Text style={[words.big, { textAlign: 'center', marginTop: 20 }]} accessibilityRole="header">{name}</Text>
        <Text style={[words.body, { marginTop: 4 }]}>{again ? `Painted again in ${number(again.moves)} moves` : ready === ROOM ? `Room ${number(room)} is finished!` : `Number ${number(n)}. ${ready} of ${ROOM} in Room ${number(room)}`}</Text>
        {picture.goal && frame < 2 && <Text style={words.note}>Gold takes {picture.goal[0]} moves or fewer</Text>}
        {won > 0 && (
          <View ref={prize} style={styles.prize}>
            <FrameSign frame={won} />
            <View>
              <Text style={styles.prizeName}>{won === 2 ? 'Gold frame!' : 'Silver frame!'}</Text>
              <Text style={words.note}>{count === 1 ? 'Your first one' : `You have ${number(count)} now`}</Text>
            </View>
          </View>
        )}
        <View style={{ gap: 12, marginTop: 28 }}>
          <Button label={`${partOf(painting, next) ? 'Go on with' : 'Start'} number ${number(next)}`} wide onPress={() => onNext(next)} />
          {picture.goal && frame < 2 && <Button label="Paint it again" wide outline style={{ backgroundColor: PAPER }} onPress={onAgain} />}
          <Button label="Hang it up" wide outline style={{ backgroundColor: PAPER }} onPress={onHang} />
        </View>
      </ScrollView>
    </View>
  );
}

function Studio({ state, dispatch, onBack, onMenu, onDone }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const L = useMemo(() => easelGrid(width, height, insets.top, insets.bottom), [width, height, insets.top, insets.bottom]);
  const { painting, paused } = state;
  const { n } = painting;
  const chain = useChainPlayback(state.playback, state.boards[0]);
  const finished = isFinished(painting);
  const now = useRef({});
  now.current = { state, finished };
  useEffect(() => { if (paused) chain.finish(); }, [paused]);

  // The guided first game, as in the other modes.
  const [practice, setPractice] = useState(null); // null until it is known
  useEffect(() => { AsyncStorage.getItem('tutorialDismissed').catch(() => 'true').then(v => setPractice(v !== 'true')); }, []);

  useEffect(() => {
    const onHide = () => { if (document.hidden && !now.current.finished) dispatch({ type: 'SET_PAUSED', value: true }); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const [say, setSay] = useState('');
  useEffect(() => {
    if (!say) return undefined;
    const timer = setTimeout(() => setSay(''), SAY_MS);
    return () => clearTimeout(timer);
  }, [say]);

  // ── Moves ──────────────────────────────────────────────────────────────────
  const closer = useRef(() => {});
  const off = paused || finished || practice !== false;
  const play = (move, toGo) => {
    if (off) return;
    sfx.playMove();
    chain.finish(toGo);
    dispatch({ player: 0, ...move });
  };
  const colSlide = (col, dir, toGo) => play({ type: 'COL_SLIDE', col, dir }, toGo);
  const rowSlide = (dir, toGo) => play({ type: 'ROW_SLIDE', dir }, toGo);
  const [column, setColumn] = useState(null); // chosen with the keyboard
  const keys = useRef(null);
  keys.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || practice !== false || finished) return;
    if (/^(p|Escape)$/i.test(e.key)) { dispatch({ type: 'TOGGLE_PAUSE' }); e.preventDefault(); return; }
    if (paused || (e.key === ' ' && e.target?.getAttribute?.('role') === 'button')) return;
    const at = column ?? 2;
    const left = () => setColumn(Math.max(0, at - 1));
    const right = () => setColumn(Math.min(4, at + 1));
    const up = () => colSlide(at, 'up');
    const down = () => colSlide(at, 'down');
    const go = {
      arrowleft: left, a: left, arrowright: right, d: right, arrowup: up, w: up, arrowdown: down, s: down, ' ': () => rowSlide('right'),
    }[e.key.toLowerCase()];
    if (!go) return;
    e.preventDefault();
    closer.current();
    if (column === null) setColumn(at);
    go();
  };
  useEffect(() => {
    const onKey = e => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useStepSounds(chain.event);
  const comboBar = useComboTimer({
    match: state.lastMatch?.id, active: state.combos[0] > 0 && !chain.playing, stopped: off,
    windowMs: comboWindow('paint'), onEnd: match => dispatch({ type: 'COMBO_END', match }),
  });
  const comboOver = useRef(null);
  if (!chain.playing) comboOver.current = state.comboOver;

  return (
    <View style={StyleSheet.absoluteFill}>
      <PlayBoard
        width={width} height={height} insets={insets} mode="paint"
        board={chain.board} move={state.playback} kind={chain.kind} moveMs={chain.moveMs} event={chain.event}
        powerUps={chain.playing ? chain.powerUps : state.powerUps} comboOver={comboOver.current}
        score={0} combo={(chain.playing ? chain.combo : state.combos[0]) ?? 0} comboBar={comboBar} playing={chain.playing}
        disabled={off} paused={paused} gameOver={false} column={column}
        onColSlide={colSlide} onRowSlide={rowSlide} onDragStart={() => { closer.current(); chain.finish(); }}
        onBack={click(onBack)} onPause={click(() => dispatch({ type: 'TOGGLE_PAUSE' }))}
        studio={{
          L, say, words: `${number(n)}. ${pictureOf(painting, n).name}`,
          head: <Easel key={n} L={L} painting={painting} filled={easelOf(painting)} step={chain.step} playing={chain.playing} started={practice === false} closer={closer} onSay={setSay} onDone={onDone} />,
        }}
      />
      {paused && <PauseScreen onResume={() => dispatch({ type: 'TOGGLE_PAUSE' })} onMenu={onMenu} />}
      {practice && (
        <Practice onClose={() => { AsyncStorage.setItem('tutorialDismissed', 'true').catch(() => {}); setPractice(false); }} />
      )}
    </View>
  );
}

const OFFERED = 'accountOffered';

/** route.params.save: what is stored, as text (see paintings.js). */
export default function PaintingsScreen({ navigation, route }) {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => createInitialState('paint', 5, readPaintings(route?.params?.save)));
  const [view, setView] = useState('gallery'); // or 'all', 'easel' or 'finished'
  const [hung, setHung] = useState(null);      // the picture that was just hung up
  const { painting } = state;

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; } // only looking changes nothing
    const save = paintingsSave(state);
    AsyncStorage.getItem(PAINTINGS_KEY)
      .then(stored => (isLessPainted(save, stored) ? null : AsyncStorage.setItem(PAINTINGS_KEY, JSON.stringify(save)))).catch(() => {});
  }, [painting, state.boards[0], state.powerUps]);

  useEffect(() => { if (state.result) shareResult(state.result); }, [state.result]);

  const leaderboard = useLeaderboard(state);
  const [then, setThen] = useState(null); // what comes after the name for the leaderboard: { go }
  const goOn = () => { setThen(null); offer(then.go); };
  const skip = () => { leaderboard.skip(); goOn(); };
  const { user } = useAccount();
  const [offered, setOffered] = useState(true); // the account, once: until it is read, as if it was
  const [keeping, setKeeping] = useState(null);  // that question, and what comes after it: { go }
  useEffect(() => { AsyncStorage.getItem(OFFERED).then(v => setOffered(v === 'true')).catch(() => {}); }, []);
  function offer(go) {
    if (offered || user !== null || painting.room < 2) { go(); return; }
    setOffered(true);
    AsyncStorage.setItem(OFFERED, 'true').catch(() => {});
    setKeeping({ go });
  }
  const notNow = () => { setKeeping(null); keeping.go(); };
  /** Leaves a finished picture, after the question for a name if its room belongs on the leaderboard. */
  const leave = go => (leaderboard.asking ? setThen({ go }) : offer(go));

  const menu = () => navigation.navigate('Menu');
  const open = (n, fresh) => { dispatch({ type: 'PAINT', n, fresh }); setHung(null); setView('easel'); };
  const back = () => { if (view === 'gallery') menu(); else { setHung(view === 'finished' ? painting.n : null); setView('gallery'); } };
  const done = useCallback(() => setView('finished'), []);
  useBackButton(() => (keeping ? notNow() : then ? skip() : view === 'finished' ? leave(back) : back()));

  return (
    <View style={{ flex: 1, backgroundColor: PAPER }}>
      {view === 'gallery' && <Gallery painting={painting} hung={hung} onOpen={open} onAll={() => { setHung(null); setView('all'); }} onBack={menu} />}
      {view === 'all' && <Collection painting={painting} onBack={back} onAgain={open} />}
      {view === 'easel' && <Studio state={state} dispatch={dispatch} onBack={back} onMenu={menu} onDone={done} />}
      {view === 'finished' && <Finished painting={painting} onNext={n => leave(() => open(n))} onAgain={() => leave(() => open(painting.n))} onHang={() => leave(back)} />}
      {then && leaderboard.asking && (
        <NameScreen
          rooms={leaderboard.asking.value}
          name={{
            value: leaderboard.name, onChange: leaderboard.setName, error: leaderboard.error, busy: leaderboard.busy,
            onSave: async () => { if (await leaderboard.save()) goOn(); }, onSkip: skip,
          }}
        />
      )}
      {/* Paintings closes for it: an open game would not see what the account brings. */}
      {keeping && <KeepScreen onSkip={notNow} onAccount={() => navigation.reset({ index: 1, routes: [{ name: 'Menu' }, { name: 'Account' }] })} />}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: 16 },
  title: { fontFamily: DISPLAY, fontSize: 26, lineHeight: 34, color: INK },
  rooms: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  room: { fontFamily: DISPLAY, fontSize: 20, lineHeight: 26, color: INK },
  turn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  wall: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  frame: { width: '48.2%' },
  canvas: { marginBottom: 5 },
  frameName: { fontFamily: DISPLAY, fontSize: 14, lineHeight: 18, color: INK },
  finished: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  prize: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 30, borderWidth: 2, borderColor: INK, backgroundColor: '#FFFCF7' },
  prizeName: { fontFamily: DISPLAY, fontSize: 18, lineHeight: 23, color: INK },
});
