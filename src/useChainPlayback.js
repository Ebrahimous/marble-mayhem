/** useChainPlayback.js: shows a move step by step. The reducer's result is already final. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildFrames, stepEvent, SLIDE_MS } from './playback';

const CATCH_UP_DURATION = 90; // ms — glide to the final board when a drag cuts playback short
/**
 * Plays a move's steps back in order. The game state is already final, so this
 * only chooses what to draw. finish() jumps to the end, so a new swipe never
 * has to wait for a chain.
 */
export function useChainPlayback(playback, liveBoard) {
  const left = useRef(1); // how much of the cell the newest swipe still has to slide
  const frames = useMemo(() => (playback ? buildFrames(playback, left.current) : []).map(frame => (
    frame.event ? { ...frame, event: stepEvent([frame.event], frame.event.n) } : frame
  )), [playback]);
  const [pos, setPos] = useState({ playback: null, index: 0, cutShort: false });
  const [cutEvent, setCutEvent] = useState(null); // the steps skipped by finish()
  const timer = useRef(null);

  const last = frames.length - 1;
  const here = pos.playback === playback ? pos : { index: 0, cutShort: false };
  const playing = here.index < last;
  const frame = frames[here.index];
  const shown = frame && !here.cutShort ? frame.shown : Infinity;

  const now = useRef({});
  now.current = { playback, last, playing, shown };

  useEffect(() => {
    if (last < 0) return undefined;
    const start = Date.now();
    const next = (index) => {
      if (index > last) return;
      timer.current = setTimeout(() => {
        setPos({ playback, index, cutShort: false });
        next(index + 1);
      }, frames[index].at - (Date.now() - start));
    };
    next(1);
    return () => clearTimeout(timer.current);
  }, [frames]);

  /** Call before a move. toGo: the part of the cell the finger has not covered. */
  const finish = useCallback((toGo = 1) => {
    left.current = toGo;
    const { playback: pb, last: end, playing: busy, shown: done } = now.current;
    if (!busy) return;
    now.current.playing = false;
    clearTimeout(timer.current);
    const skipped = pb.steps.slice(done);
    if (skipped.length) setCutEvent(stepEvent(skipped, done));
    setPos({ playback: pb, index: end, cutShort: true });
  }, []);

  // The newest step to have popped, whether played or skipped over. Ids only go
  // up, so an old step is never picked again and celebrated a second time.
  const newest = useRef(null);
  const popped = here.cutShort ? [] : frames.slice(0, here.index + 1).map(f => f.event);
  [cutEvent, ...popped].forEach((e) => {
    if (e && e.id > (newest.current?.id ?? 0)) newest.current = e;
  });

  const steps = playback?.steps ?? [];
  const waiting = steps.slice(shown); // steps not popped yet

  return {
    board: frame?.board ?? liveBoard,
    kind: here.cutShort ? 'catch' : here.index === 0 ? 'slide' : 'fall',
    moveMs: here.cutShort ? CATCH_UP_DURATION : frame?.moveMs ?? SLIDE_MS,
    pending: waiting.reduce((sum, step) => sum + step.points, 0),
    pendingBursts: waiting.filter(step => step.burst).length,
    waitingFor: type => waiting.some(step => step.effects.some(effect => effect.type === type)),
    powerUps: shown > 0 ? steps.slice(0, shown).at(-1)?.powerUps : playback?.powerUps, // while playing
    step: steps.slice(0, shown).at(-1), // the last one to have popped
    event: newest.current,
    combo: shown > 0 ? steps.slice(0, shown).at(-1)?.combo : playback?.combo, // while playing
    playing,
    finish,
  };
}
