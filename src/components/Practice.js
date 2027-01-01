/**
 * Practice.js: the guided first game. The player makes the first moves on the real
 * board; a hand shows each one, and nothing else works until it is made. The steps
 * are in lessons.js. Nothing here is saved, and no clock runs.
 */
import React, { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBackButton } from '../backButton';
import { COLS, MAIN_ROW, ROWS } from '../constants';
import { createInitialState, gameReducer } from '../game';
import * as haptics from '../haptics';
import { PRACTICE, freeWords, hintMove, practiceState, sameMove } from '../lessons';
import { BODY, INK, PAPER, mix } from '../look';
import { useChoices } from '../settings';
import * as sfx from '../sounds';
import { useChainPlayback } from '../useChainPlayback';
import PlayBoard from './PlayBoard';
import { Button, hasMouse, useAlone } from './ui';

const READ_MS = 2000;   // the words after a match stay this long
const STUCK_MS = 5000;  // in the free step the hand comes after this long without a move
const NONE = {};         // no power-ups
const ONLY_ROW = 'Only the middle row slides sideways.';

const start = at => ({ at, used: [], made: 0, game: practiceState(PRACTICE[at], createInitialState) });
function reducer(s, action) {
  if (action.type === 'NEXT') return start(s.at + 1);
  const game = gameReducer(s.game, action.move);
  return { ...s, game, used: [...s.used, action.move], made: s.made + game.playback.steps.length };
}

/** A hand that swipes over and over: one cell, in the direction of the move. */
function Hand({ L, move }) {
  const ref = useRef(null);
  const row = move.type === 'ROW_SLIDE';
  const by = move.dir === 'right' || move.dir === 'down' ? 1 : -1;
  const from = { x: L.x + (row ? COLS / 2 - by / 2 : move.col + 0.5) * L.p, y: L.y + (MAIN_ROW + 0.5 - (row ? 0 : by)) * L.p };
  const to = { x: from.x + (row ? by * L.p : 0), y: from.y + (row ? 0 : by * L.p) };
  const key = [from.x, from.y, to.x, to.y].join();
  useLayoutEffect(() => {
    const at = ({ x, y }, scale) => `translate(${x}px, ${y}px) scale(${scale})`;
    const show = ref.current.animate([
      { offset: 0, opacity: 0, transform: at(from, 1.2) },
      { offset: 0.15, opacity: 1, transform: at(from, 1.2) },
      { offset: 0.25, opacity: 1, transform: at(from, 1), easing: 'ease-in-out' },
      { offset: 0.65, opacity: 1, transform: at(to, 1) },
      { offset: 0.8, opacity: 0, transform: at(to, 1.2) },
      { offset: 1, opacity: 0, transform: at(to, 1.2) },
    ], { duration: 1700, iterations: Infinity });
    return () => show.cancel();
  }, [key]);
  // The tip of the finger is at 0, 0.
  return (
    <svg
      ref={ref} aria-hidden="true" data-hand={`${move.type} ${move.col ?? ''} ${move.dir}`} width={56} height={64} viewBox="-20 -6 56 64"
      style={{ position: 'absolute', left: -20, top: -6, opacity: 0, transformOrigin: '20px 6px', overflow: 'visible' }}
    >
      <circle r={17} fill={INK} opacity={0.28} />
      <path
        d="M-5.5 0a5.5 5.5 0 0 1 11 0v20l15 3.5c5 1.2 8 4.5 7.5 9.5l-1.500 12c-.8 6-4 9-10 9H7c-4 0-7-1.5-9.5-5l-11-15.5c-3-4.5 2-9 6-6l2 2z"
        fill="#FFFFFF" stroke={INK} strokeWidth={3} strokeLinejoin="round"
      />
    </svg>
  );
}

/** What lies over the board: paper on the rows that do not matter yet, the name of the row, and the hand. */
function Cover({ L, lit, hand, nudge }) {
  const dim = (from, to) => ( // as wide as the screen, with room for the shadows
    <View style={[styles.dim, { top: from, height: to - from, opacity: lit ? 0.72 : 0 }]} />
  );
  const [top, bottom] = useLast(lit) ?? [0, ROWS - 1];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      {dim(L.y - 12, L.y + top * L.p - 2)}
      {dim(L.y + (bottom + 1) * L.p + 2, L.y + ROWS * L.p + 14)}
      <View style={[styles.tagLine, { left: L.x + 4, top: L.y + (MAIN_ROW + 1) * L.p - 1, opacity: lit ? 1 : 0 }]}>
        <Text style={styles.tag}>Middle row</Text>
      </View>
      {hand && <Hand key={nudge} L={L} move={hand} />}
    </View>
  );
}

/** The last value that was not null, so that something can fade out where it stands. */
function useLast(value) {
  const last = useRef(value);
  if (value) last.current = value;
  return last.current;
}

export default function Practice({ onClose, last = 'Play' }) {
  useBackButton(onClose);
  const alone = useAlone();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const choices = useChoices();
  const [s, dispatch] = useReducer(reducer, 0, start);
  const { game, used, made } = s;
  const step = PRACTICE[s.at];
  const chain = useChainPlayback(game.playback, game.boards[0]);
  const complete = step.free ? made >= step.matches : used.length === step.moves.length;
  const done = complete && !chain.playing;
  const end = done && s.at === PRACTICE.length - 1;

  useEffect(() => {
    if (!done || end) return undefined;
    const timer = setTimeout(() => dispatch({ type: 'NEXT' }), READ_MS);
    return () => clearTimeout(timer);
  }, [done, end]);

  // ── The move to show ───────────────────────────────────────────────────────
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    setStuck(false);
    if (!step.free || complete) return undefined;
    const timer = setTimeout(() => setStuck(true), STUCK_MS);
    return () => clearTimeout(timer);
  }, [game, complete]);
  const open = complete || chain.playing ? null // the move that is asked for now
    : step.free ? (stuck ? hintMove(game.boards[0]) : null)
      : step.moves.find(move => !used.some(one => sameMove(one, move)));

  // ── The player's moves ─────────────────────────────────────────────────────
  const [nudge, setNudge] = useState(0);     // counts the swipes that did nothing
  const [sideways, setSideways] = useState(false); // tried to slide another row
  useEffect(() => {
    if (!sideways) return undefined;
    const timer = setTimeout(() => setSideways(false), 2 * READ_MS);
    return () => clearTimeout(timer);
  }, [sideways, nudge]);
  const [column, setColumn] = useState(null); // chosen with the keyboard
  const head = useRef(null);
  const wrong = () => {
    setNudge(n => n + 1);
    head.current?.animate([0, -7, 7, -4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 260 });
  };
  const play = (move, toGo) => {
    if (complete) return;
    setSideways(false);
    if (!step.free && !step.moves.some(one => sameMove(one, move) && !used.some(two => sameMove(two, move)))) { wrong(); return; }
    sfx.playMove();
    chain.finish(toGo);
    dispatch({ type: 'MOVE', move });
  };
  const colSlide = (col, dir, toGo) => play({ type: 'COL_SLIDE', player: 0, col, dir }, toGo);
  const rowSlide = (dir, toGo) => play({ type: 'ROW_SLIDE', player: 0, dir }, toGo);

  const keys = useRef(null);
  keys.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const at = (step.free ? column : open?.col) ?? 2;
    const go = {
      ArrowLeft: () => setColumn((at + COLS - 1) % COLS), ArrowRight: () => setColumn((at + 1) % COLS),
      ArrowUp: () => colSlide(at, 'up'), ArrowDown: () => colSlide(at, 'down'), ' ': () => rowSlide('right'),
    }[e.key];
    if (!go || (e.key === ' ' && e.target?.getAttribute?.('role') === 'button')) return;
    e.preventDefault();
    if (step.free && column === null) setColumn(at);
    go();
  };
  useEffect(() => {
    const onKey = e => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!chain.event) return;
    sfx.playMatch(chain.event.count, chain.event.n);
    haptics.vibrateMatch(chain.event.maxSize, chain.event.burst > 0);
  }, [chain.event]);

  const words = done ? step.done : step.free ? (sideways ? ONLY_ROW : freeWords(Math.min(made, step.matches - 1), step.matches)) : step.words;
  return (
    <View ref={alone} style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <PlayBoard
        width={width} height={height} insets={insets} choices={{ ...choices, boardLook: 'spill' }} mode="daily"
        board={chain.board} move={game.playback} kind={chain.kind} moveMs={chain.moveMs} event={chain.event} powerUps={NONE}
        score={0} movesLeft={0} combo={0} playing={chain.playing} disabled={complete}
        column={hasMouse() && step.free && !done ? column : null}
        onColSlide={colSlide} onRowSlide={rowSlide} onDragStart={chain.finish}
        guide={{
          onMiss: () => { if (step.free) setSideways(true); wrong(); },
          head: <Text ref={head} style={[styles.words, width < 360 && { fontSize: 18, lineHeight: 23 }]} aria-live="polite">{words}</Text>,
          cover: L => <Cover L={L} lit={complete ? null : step.lit} hand={open} nudge={nudge} />,
          foot: (
            <>
              <View style={styles.side} />
              <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <View style={styles.dots} accessibilityLabel={`Step ${s.at + 1} of ${PRACTICE.length}`}>
                  {PRACTICE.map((_, i) => <View key={i} style={[styles.dot, i === s.at && { backgroundColor: INK }]} />)}
                </View>
                {hasMouse() && <Text style={styles.keys}>{done ? ' ' : step.keys}</Text>}
              </View>
              <View style={[styles.side, { alignItems: 'flex-end' }]}>
                <Button label={end ? last : 'Skip'} outline={!end} tight onPress={onClose} />
              </View>
            </>
          ),
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  words: { fontFamily: BODY, fontWeight: '700', fontSize: 20, lineHeight: 25, color: INK, textAlign: 'center' },
  dim: { position: 'absolute', left: 0, right: 0, backgroundColor: PAPER, transitionProperty: 'opacity', transitionDuration: '250ms' },
  tagLine: { position: 'absolute', transitionProperty: 'opacity', transitionDuration: '250ms' },
  tag: { fontFamily: BODY, fontWeight: '700', fontSize: 14, lineHeight: 18, color: '#FFFFFF', backgroundColor: INK, paddingHorizontal: 10, paddingBottom: 3, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  side: { width: 76 },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: mix(PAPER, INK, 0.2) },
  keys: { fontFamily: BODY, fontWeight: '600', fontSize: 14, lineHeight: 18, color: INK },
});
