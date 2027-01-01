/**
 * Easel.js: what Paintings shows above the marbles: the picture as a strip that follows
 * the paint, and a thin row with what its open areas need, the moves left for a gold or silver
 * frame, and the paint jar. The strip opens
 * to the whole picture when it is tapped or an area is finished; the next swipe closes it.
 * The rules are final before anything here moves: this only shows each step as it pops.
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { REST } from '../board/roll';
import { BODY, FLAT, INK, PAPER } from '../look';
import { JAR, frameFor, leftOf, nextArea, openOf, pictureOf } from '../paintings';
import { GOLD, TONES } from '../pictures';
import * as sfx from '../sounds';
import * as haptics from '../haptics';
import Icon from './Icon';
import Picture, { boxesOf } from './Picture';
import { FRAMES, Painting, click, lessMotion } from './ui';
import Jar from './Jar';

const FLY_MS = 520;     // a drop of paint, from its marble to the picture
const OPEN_MS = 1500;   // the whole picture, after an area is finished
const DONE_MS = 1300;   // a finished picture, before the screen changes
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

/** How many marbles of a colour the picture still needs: the marble and its number in one pill. */
const Need = ({ c, left, wide }) => {
  const d = Math.round(wide * 0.39);
  return (
    <View style={[styles.need, { width: wide, height: d + 8 }]} accessibilityLabel={`${NAMES[c]}: ${left ? `${left} to go` : 'finished'}`}>
      <View style={{ width: d, alignItems: 'center' }}>
        {c === GOLD ? <View style={[styles.leaf, { width: d * 0.56, height: d * 0.56 }]} /> : <Dot c={c} d={d} />}
      </View>
      <View style={{ flex: 1, alignItems: 'center' }}>
        {left ? <Text style={[styles.count, { fontSize: Math.round(wide * 0.34) }]}>{left}</Text> : <Icon name="tick" size={Math.round(wide * 0.3)} />}
      </View>
    </View>
  );
};

/** The moves left for a gold frame, and after that for a silver one. Then it is gone: nothing is lost. */
const Goal = ({ frame, left }) => (
  <View style={[styles.need, styles.goal]} accessibilityLabel={`${left} moves left for a ${frame === 2 ? 'gold' : 'silver'} frame`}>
    <View style={[styles.frame, { borderColor: FRAMES[frame] }]} />
    <Text style={[styles.count, { fontSize: 19 }]}>{left}</Text>
  </View>
);
const GOAL_WIDE = 70;

/**
 * painting: as it is after the move. step: the last step of the move to have popped.
 * closer: a ref that gets the function that closes the strip. onDone: the picture is finished.
 */
export default function Easel({ L, painting, filled, step, playing, closer, onSay, onDone }) {
  const { n } = painting;
  const picture = pictureOf(painting, n);
  const { areas, tones = TONES } = picture;
  const still = lessMotion();
  const jarWide = 34;
  const gap = L.wide < 350 ? 4 : 6;
  const k = L.wide / 340;
  const tall = L.wide / 1.7;

  const [seen, setSeen] = useState({ filled, mix: painting.mix }); // the paint that has landed
  // A pill for each colour: in layers only those of the open areas; then the moves for the frame, and the jar.
  const wanted = openOf(picture, seen.filled).map(i => areas[i].c);
  const colours = [0, 1, 2, 3, 4, GOLD].filter(c => (picture.layers ? wanted.includes(c) : areas.some(a => a.c === c)));
  const goal = frameFor(painting, n);
  const pill = Math.min(66, Math.floor((L.wide - jarWide - (goal.frame ? GOAL_WIDE + gap : 0)) / Math.max(1, colours.length) - gap));
  /** Paint only rises, also when quick moves land out of order. */
  const land = (paint, mix) => setSeen(old => ({ filled: old.filled.map((v, i) => Math.max(v, paint[i])), mix }));
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState(() => nextArea(picture, filled)); // the area in the strip
  const timers = useRef(new Set());
  const layer = useRef(null);
  const jar = useRef(null);
  const later = (fn, ms) => { const t = setTimeout(() => { timers.current.delete(t); fn(); }, ms); timers.current.add(t); return t; };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  closer.current = () => setOpen(false);

  // A tall area shows the top of its paint, a small one its middle.
  const box = boxesOf(picture)[target];
  const part = seen.filled[target] / areas[target].need;
  const middle = (part > 0 && box.height * k > L.strip ? box.y + box.height * (1 - part) : box.y + box.height / 2) * k;
  const pan = open ? 0 : Math.max(0, Math.min(tall - L.strip, middle - L.strip / 2));
  const shown = open ? tall : L.strip;

  /** Where the paint of an area lands on the screen; -1 is the jar. */
  const placeOf = (area) => {
    if (area < 0) return { x: L.left + (jar.current?.offsetLeft ?? 0) + jarWide / 2, y: L.y - 22 };
    const b = boxesOf(picture)[area];
    return {
      x: L.left + Math.min(320, Math.max(20, b.x + b.width / 2)) * k,
      y: L.easel + Math.max(8, Math.min(shown - 8, Math.min(186, b.y + b.height * 0.7) * k - pan)),
    };
  };

  // ── Each step, as it pops ──────────────────────────────────────────────────
  const last = useRef(step?.paint);
  useEffect(() => {
    const paint = step?.paint;
    if (!paint || paint === last.current || paint.n !== n) return;
    last.current = paint;
    const first = paint.drops.find(drop => drop.area >= 0);
    if (first) setTarget(first.area);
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
  useEffect(() => {
    const ready = areas.map((a, i) => i).filter(i => seen.filled[i] >= areas[i].need && was.current[i] < areas[i].need);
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
    setTarget(old => (seen.filled[old] < areas[old].need ? old : nextArea(picture, seen.filled))); // what is left to paint
    setOpen(true);
    clearTimeout(shut.current);
    if (areas.every((a, i) => seen.filled[i] >= a.need)) { later(onDone, DONE_MS); return; }
    const c = areas[ready.at(-1)].c;
    onSay(areas.some((a, i) => a.c === c && seen.filled[i] < a.need) ? 'Area finished!' : `${NAMES[c]} is done!`);
    shut.current = later(() => setOpen(false), OPEN_MS);
  }, [seen]);

  const slow = still ? '0ms' : '350ms';
  return (
    <>
      <TouchableOpacity
        activeOpacity={1} accessibilityRole="button" accessibilityLabel="The whole picture" aria-expanded={open}
        onPress={click(() => { clearTimeout(shut.current); setOpen(!open); })}
        style={[styles.strip, { left: L.left, top: L.easel, width: L.wide, height: shown, transitionProperty: 'height', transitionDuration: slow }]}
      >
        <Picture picture={picture} filled={seen.filled} style={{ transform: `translateY(${-pan}px)`, transition: `transform ${slow} ease-out` }} />
      </TouchableOpacity>
      <View style={[styles.row, { left: L.left, top: L.easel + L.strip + 4, width: L.wide, gap }]} pointerEvents="none">
        {colours.map(c => <Need key={c} c={c} left={leftOf(painting, c, seen.filled)} wide={pill} />)}
        {goal.frame > 0 && <Goal {...goal} />}
        <View ref={jar} style={{ width: jarWide, alignItems: 'center' }} accessibilityLabel={`Paint jar: ${Math.min(seen.mix.length, JAR)} of ${JAR}`}>
          <Jar mix={seen.mix} height={38} />
        </View>
      </View>
      <View ref={layer} style={[StyleSheet.absoluteFill, { zIndex: 3 }]} pointerEvents="none" aria-hidden />
    </>
  );
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', zIndex: 2, overflow: 'hidden', borderRadius: 12, boxShadow: `0 0 0 3px ${INK}` },
  row: { position: 'absolute', height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  need: { flexDirection: 'row', alignItems: 'center', paddingLeft: 2, paddingRight: 3, borderWidth: 2, borderColor: INK, borderRadius: 20, backgroundColor: '#FFFCF7' },
  goal: { width: GOAL_WIDE, height: 32, justifyContent: 'center', gap: 6 },
  frame: { width: 20, height: 16, borderWidth: 4, borderRadius: 2, boxShadow: `0 0 0 1px ${INK}, inset 0 0 0 1px ${INK}` },
  count: { fontFamily: BODY, fontWeight: '700', lineHeight: 24, color: INK },
  leaf: { borderRadius: 3, backgroundColor: TONES[GOLD][2], transform: [{ rotate: '45deg' }] },
});
