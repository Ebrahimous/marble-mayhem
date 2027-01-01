/**
 * Framed.js: a painting in its frame. Plain is a thin ink frame with a white edge around the
 * picture; silver and gold are moulded, in flat tones with the light from the top left, and gold
 * has an ornament on each corner. All are equally thick, so pictures in a row line up.
 */
import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { INK } from '../look';
import { lessMotion } from './ui';

// The tones of the four sides: top, right, bottom, left.
const METAL = {
  1: ['#F7FAFC', '#9CA9B8', '#6C7988', '#D3DBE4'],
  2: ['#FBE38C', '#C6932A', '#8C6012', '#EFC453'],
};
const WHITE = '#FFFCF7';
const sides = ([top, right, bottom, left], width) => ({
  borderWidth: width, borderTopColor: top, borderRightColor: right, borderBottomColor: bottom, borderLeftColor: left,
});

/** The moulding: an outer edge that catches the light and an inner one that lies in the shade. */
export const Moulding = React.forwardRef(({ frame, thick }, ref) => {
  const tones = METAL[frame];
  const outer = Math.round(thick * 0.6);
  const stud = Math.round(thick * 0.95);
  const at = (thick - stud) / 2;
  return (
    <View ref={ref} style={[StyleSheet.absoluteFill, { borderRadius: 2, boxShadow: `0 0 0 1.5px ${INK}` }]} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { borderRadius: 2 }, sides(tones, outer)]} />
      <View style={[{ position: 'absolute', top: outer, right: outer, bottom: outer, left: outer }, sides([tones[2], tones[3], tones[0], tones[1]], thick - outer)]} />
      <View style={{ position: 'absolute', top: thick, right: thick, bottom: thick, left: thick, boxShadow: `0 0 0 1px ${INK}` }} />
      {frame === 2 && thick > 6 && [{ top: at, left: at }, { top: at, right: at }, { bottom: at, left: at }, { bottom: at, right: at }].map((place, i) => (
        <View key={i} style={[styles.stud, place, { width: stud, height: stud }]}><View style={styles.gem} /></View>
      ))}
    </View>
  );
});

/** frame: 0 plain, 1 silver, 2 gold. faint: not painted yet. glint: ms until light runs over it once. */
export default function Framed({ frame = 0, thick = 9, faint, glint, moulding, children }) {
  const light = useRef(null);
  useEffect(() => {
    if (glint == null || lessMotion()) return;
    light.current?.animate([{ transform: 'translateX(-160%) skewX(-20deg)' }, { transform: 'translateX(420%) skewX(-20deg)' }], { duration: 750, delay: glint, easing: 'ease-in-out', fill: 'backwards' });
  }, [glint]);
  return (
    <View style={{ padding: thick, backgroundColor: WHITE, borderRadius: 2 }}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: 2, borderWidth: Math.max(3, Math.round(thick / 3)), borderColor: faint ? 'rgba(30,26,28,0.35)' : INK }]} />
      {children}
      {frame > 0 && <Moulding ref={moulding} frame={frame} thick={thick} />}
      {frame > 0 && (
        <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
          <View ref={light} style={styles.light} />
        </View>
      )}
    </View>
  );
}

/** A small empty frame, as a sign beside a number. */
export const FrameSign = ({ frame }) => (
  <View style={{ width: 25, height: 20, backgroundColor: WHITE }}><Moulding frame={frame} thick={5} /></View>
);

const styles = StyleSheet.create({
  stud: { position: 'absolute', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }], backgroundColor: '#FFF0B0', borderRadius: 1, boxShadow: `0 0 0 1px ${INK}` },
  gem: { width: '50%', height: '50%', backgroundColor: '#D7352A' },
  light: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '24%', backgroundColor: '#FFFFFF', opacity: 0.6, transform: 'translateX(-160%) skewX(-20deg)' },
});
