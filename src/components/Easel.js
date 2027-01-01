/**
 * Easel.js: what Paintings shows above the marbles: the picture, with the areas that take paint
 * now in stripes, and beside it what they need, the moves left for a gold or silver frame, and the
 * paint jar. The picture opens over the marbles when it is tapped, at the start, and when an area
 * is finished; the next swipe closes it.
 * The rules are final before anything here moves: this only shows each step as it pops.
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { REST } from '../board/roll';
import { BODY, FLAT, INK, PAPER } from '../look';
import { JAR, frameFor, leftOf, openOf, pictureOf } from '../paintings';
import { GOLD, TONES } from '../pictures';
import * as sfx from '../sounds';
import * as haptics from '../haptics';
import Icon from './Icon';
import Picture, { boxesOf } from './Picture';
import { FRAMES, Painting, click, lessMotion } from './ui';
import Jar from './Jar';

const FLY_MS = 520;     // a drop of paint, from its marble to the picture
const START_MS = 2200;  // the whole picture, before the first move
const OPEN_MS = 1700;   // the whole picture, after an area is finished
const DONE_MS = 1300;   // a finished picture, before the screen changes
const GAP = 3;          // between the counters
const DROPS = 12;       // at most, for one step
const NAMES = ['Red', 'Blue', 'Green', 'Amber', 'Purple', 'Gold'];

const Dot = React.memo(({ c, d }) => (
  <Painting
    width={d} height={d} paint={g => g.marbles([{ x: d / 2, y: d / 2, r: d / 2, c, m: REST }], PAPER)}
    compose={(g, picture) => { // only the marble, without the paper around it
      g.beginPath();
      g.arc(d / 2, d / 2, d / 2 - 0.4, 0, 2 * Math.PI);
      g.clip();
      g.drawImage(picture, 0, 0, d, d);
    }}
  />
));

/** What is new beside the picture jumps into its place. */
function useJump() {
  const ref = useRef(null);
  useEffect(() => {
    if (!lessMotion()) ref.current?.animate([{ transform: 'scale(0.4)' }, { transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  }, []);
  return ref;
}

/** How many marbles of a colour the picture needs now: the marble and its number in one pill. */
const Need = ({ c, left, wide, tall, onPress }) => {
  const ref = useJump();
  const d = tall - 8;
  return (
    <TouchableOpacity
      ref={ref} style={[styles.need, { width: wide, height: tall }]} onPress={onPress} disabled={!left} hitSlop={2}
      accessibilityRole="button" accessibilityLabel={`${NAMES[c]}: ${left ? `${left} to go. Show where` : 'finished'}`}
    >
      <View style={{ width: d, alignItems: 'center' }}>
        {c === GOLD ? <View style={[styles.leaf, { width: d * 0.6, height: d * 0.6 }]} /> : <Dot c={c} d={d} />}
      </View>
      <View style={{ flex: 1, alignItems: 'center' }}>
        {left ? <Text style={[styles.count, { fontSize: Math.min(22, Math.round(tall * 0.74)) }]}>{left}</Text> : <Icon name="tick" size={Math.round(tall * 0.6)} />}
      </View>
    </TouchableOpacity>
  );
};

/** The moves left for a gold frame, and after that for a silver one. Then it is gone: nothing is lost. */
const Goal = ({ frame, left, wide, tall }) => (
  <View style={[styles.need, { width: wide, height: tall, justifyContent: 'center', gap: 6 }]} accessibilityLabel={`${left} moves left for a ${frame === 2 ? 'gold' : 'silver'} frame`}>
    <View style={[styles.frame, { borderColor: FRAMES[frame] }]} />
    <Text style={[styles.count, { fontSize: Math.min(20, Math.round(tall * 0.66)) }]}>{left}</Text>
  </View>
);

/**
 * painting: as it is after the move. step: the last step of the move to have popped.
 * started: the player sees the easel. closer: a ref that gets the function that closes the large picture.
 * onDone: the picture is finished.
 */
export default function Easel({ L, painting, filled, step, playing, started, closer, onSay, onDone }) {
  const { n } = painting;
  const picture = pictureOf(painting, n);
  const { areas, tones = TONES } = picture;
  const still = lessMotion();
  const [seen, setSeen] = useState({ filled, mix: painting.mix }); // the paint that has landed
  // Beside the picture, two columns. In layers only the colours that are wanted now have a pill.
  const wanted = openOf(picture, seen.filled);
  const colours = [0, 1, 2, 3, 4, GOLD].filter(c => (picture.layers ? wanted.some(i => areas[i].c === c) : areas.some(a => a.c === c)));
  const goal = frameFor(painting, n);
  const half = picture.layers ? colours.filter(c => c !== GOLD).length : Math.ceil((colours.length + 1) / 2);
  const columns = [colours.slice(0, half), colours.slice(half)];
  const rows = Math.max(3, half, columns[1].length + 1);

  // The picture takes the height that is there, and leaves room for the columns.
  const high = L.y - L.easel - 8;
  const closedWide = Math.min(high * 1.7, L.wide - 2 * 60 - 16);
  const pillWide = Math.min(86, Math.floor((L.wide - closedWide - 16) / 2));
  const pillTall = Math.min(36, Math.floor((high - GAP * (rows - 1)) / rows));
  const jarTall = Math.min(48, high - (columns[1].length + (goal.frame ? 1 : 0)) * (pillTall + GAP));
  const edge = L.left + (L.wide - closedWide - 16 - 2 * pillWide) / 2;
  /** Paint only rises, also when quick moves land out of order. */
  const land = (paint, mix) => setSeen(old => ({ filled: old.filled.map((v, i) => Math.max(v, paint[i])), mix }));
  const [open, setOpen] = useState(false);
  const timers = useRef(new Set());
  const layer = useRef(null);
  const jar = useRef(null);
  const canvas = useRef(null);
  const later = (fn, ms) => { const t = setTimeout(() => { timers.current.delete(t); fn(); }, ms); timers.current.add(t); return t; };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  closer.current = () => setOpen(false);

  const at = open
    ? { left: L.left, top: L.easel, width: L.wide, height: L.wide / 1.7 }
    : { left: edge, top: L.easel + (high - closedWide / 1.7) / 2, width: closedWide, height: closedWide / 1.7 };

  /** Areas that have just opened flash. */
  const flash = list => !still && list.forEach(i => canvas.current?.querySelector(`[data-open="${i}"]`)
    ?.animate([{ opacity: 1 }, { opacity: 0.1 }, { opacity: 1 }], { duration: 480, iterations: 3, easing: 'ease-in-out' }));

  /** A tap on a counter: the whole picture, where its colour goes flashes. */
  const showWhere = (c) => {
    setOpen(true);
    flash(openOf(picture, seen.filled).filter(i => areas[i].c === c));
    clearTimeout(shut.current);
    shut.current = later(() => setOpen(false), OPEN_MS);
  };

  /** Where the paint of an area lands on the screen; -1 is the jar. */
  const placeOf = (area) => {
    if (area < 0) {
      const [from, to] = [layer.current, jar.current].map(e => e.getBoundingClientRect());
      return { x: to.left - from.left + to.width / 2, y: to.top - from.top + to.height / 2 };
    }
    const b = boxesOf(picture)[area];
    const k = at.width / 340;
    return {
      x: at.left + Math.min(320, Math.max(20, b.x + b.width / 2)) * k,
      y: at.top + Math.min(186, Math.max(14, b.y + b.height * 0.7)) * k,
    };
  };

  // ── Each step, as it pops ──────────────────────────────────────────────────
  const last = useRef(step?.paint);
  useEffect(() => {
    const paint = step?.paint;
    if (!paint || paint === last.current || paint.n !== n) return;
    last.current = paint;
    if (!still) {
      paint.drops.filter((_, i) => i % Math.ceil(paint.drops.length / DROPS) === 0).forEach((drop, i) => {
        const to = placeOf(drop.area);
        const from = { x: L.x + (drop.col + 0.5) * L.p, y: L.y + (drop.row + 0.5) * L.p };
        const mid = { x: (from.x + to.x) / 2 + (i % 2 ? 40 : -40), y: to.y + (from.y - to.y) * 0.35 };
        const put = (q, scale) => ({ transform: `translate(${q.x}px, ${q.y}px) scale(${scale})` });
        const node = document.createElement('i');
        node.style.cssText = `position:absolute;left:-8px;top:-8px;width:16px;height:16px;border-radius:50%;box-shadow:0 0 0 2px #fff;background:${drop.c === GOLD ? TONES[GOLD][2] : FLAT[drop.c]}`;
        layer.current.appendChild(node);
        node.animate([put(from, 0.6), { ...put(mid, 1.25), easing: 'ease-in' }, put(to, 0.5)], { duration: FLY_MS, delay: i * 25, easing: 'ease-out', fill: 'both' })
          .onfinish = () => node.remove();
      });
    }
    later(() => land(paint.filled, paint.mix), still ? 0 : FLY_MS);
  }, [step]);
  // The jar is emptied at the end of the move.
  const before = useRef(painting.jar);
  useEffect(() => {
    if (playing || !step?.paint || step.paint.n !== n) return;
    const emptied = painting.jar < step.paint.jar && before.current !== painting.jar;
    before.current = painting.jar;
    later(() => {
      land(filled, painting.mix);
      if (emptied) { sfx.playDouble(); onSay('A colour bomb!'); }
    }, still ? 0 : FLY_MS + 60);
  }, [playing, painting]);

  // ── An area, a colour, the whole picture ───────────────────────────────────
  const was = useRef(seen.filled);
  const shut = useRef(null);
  useEffect(() => { // where to begin
    if (!started || !picture.layers) return;
    setOpen(true);
    flash(openOf(picture, filled));
    onSay('Paint the stripes!');
    shut.current = later(() => setOpen(false), START_MS);
  }, [started]);
  useEffect(() => {
    const ready = areas.map((a, i) => i).filter(i => seen.filled[i] >= areas[i].need && was.current[i] < areas[i].need);
    const before = openOf(picture, was.current);
    was.current = seen.filled;
    if (!ready.length) return;
    sfx.playWin();
    haptics.vibrateChain();
    ready.forEach((i) => {
      if (still) return;
      const q = placeOf(i);
      const ring = document.createElement('i');
      ring.style.cssText = `position:absolute;left:${q.x - 15}px;top:${q.y - 15}px;width:20px;height:20px;border-radius:50%;border:5px solid ${tones[areas[i].c][1]}`;
      layer.current.appendChild(ring);
      ring.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(8)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => ring.remove();
    });
    const fresh = openOf(picture, seen.filled).filter(i => !before.includes(i));
    if (picture.layers) flash(fresh);
    setOpen(true);
    clearTimeout(shut.current);
    if (areas.every((a, i) => seen.filled[i] >= a.need)) { later(onDone, DONE_MS); return; }
    const c = areas[ready.at(-1)].c;
    const next = picture.layers && fresh.find(i => areas[i].c !== c);
    if (next > 0) onSay(`Next colour: ${NAMES[areas[next].c]}`);
    else onSay(areas.some((a, i) => a.c === c && seen.filled[i] < a.need) ? 'Area finished!' : `${NAMES[c]} is done!`);
    shut.current = later(() => setOpen(false), OPEN_MS);
  }, [seen]);

  const slow = still ? '0ms' : '350ms';
  return (
    <>
      <TouchableOpacity
        ref={canvas} activeOpacity={1} accessibilityRole="button" accessibilityLabel="The whole picture" aria-expanded={open}
        onPress={click(() => { clearTimeout(shut.current); setOpen(!open); })}
        style={[styles.canvas, at, { transitionProperty: 'left, top, width, height', transitionDuration: slow }]}
      >
        <Picture picture={picture} filled={seen.filled} guide />
      </TouchableOpacity>
      <View style={[styles.side, { left: edge + closedWide + 10, top: L.easel, height: high }]} pointerEvents="box-none">
        {columns.map((list, side) => (
          <View key={side} style={{ width: pillWide, alignItems: 'center', justifyContent: 'center', gap: GAP }}>
            {list.map(c => <Need key={c} c={c} left={leftOf(painting, c, seen.filled)} wide={pillWide} tall={pillTall} onPress={click(() => showWhere(c))} />)}
            {side === 1 && goal.frame > 0 && <Goal {...goal} wide={pillWide} tall={pillTall} />}
            {side === 1 && (
              <View ref={jar} accessibilityLabel={`Paint jar: ${Math.min(seen.mix.length, JAR)} of ${JAR}`}>
                <Jar mix={seen.mix} height={jarTall} />
              </View>
            )}
          </View>
        ))}
      </View>
      <View ref={layer} style={[StyleSheet.absoluteFill, { zIndex: 3 }]} pointerEvents="none" aria-hidden />
    </>
  );
}

const styles = StyleSheet.create({
  canvas: { position: 'absolute', zIndex: 2, overflow: 'hidden', borderRadius: 12, boxShadow: `0 0 0 3px ${INK}` },
  side: { position: 'absolute', flexDirection: 'row', gap: 6 },
  need: { flexDirection: 'row', alignItems: 'center', paddingLeft: 2, paddingRight: 3, borderWidth: 2, borderColor: INK, borderRadius: 20, backgroundColor: '#FFFCF7' },
  frame: { width: 20, height: 16, borderWidth: 4, borderRadius: 2, boxShadow: `0 0 0 1px ${INK}, inset 0 0 0 1px ${INK}` },
  count: { fontFamily: BODY, fontWeight: '700', lineHeight: 24, color: INK },
  leaf: { borderRadius: 3, backgroundColor: TONES[GOLD][2], transform: [{ rotate: '45deg' }] },
});
