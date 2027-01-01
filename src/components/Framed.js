/**
 * Framed.js: a painting in its frame. Plain is a thin ink frame with a white edge around the
 * picture; silver and gold are shaped metal (moulding.js), and cast a shadow on the wall and on the
 * picture. All are equally thick, so pictures in a row line up.
 */
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { INK } from '../look';
import { paintMoulding } from './moulding';
import { lessMotion } from './ui';

const WHITE = '#FFFCF7';
const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 };

/** The metal itself, drawn again when its size changes. */
function Metal({ frame, thick }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    let drawn = '';
    const draw = () => {
      const { offsetWidth: w, offsetHeight: h } = canvas; // not the size on the screen: the frame may be flying
      if (!w || !h || drawn === `${w} ${h}`) return;
      drawn = `${w} ${h}`;
      paintMoulding(canvas, frame, thick, w, h);
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [frame, thick]);
  return <canvas ref={ref} style={{ ...FILL, width: '100%', height: '100%' }} />;
}

/** The metal, and its shadows. */
export const Moulding = React.forwardRef(({ frame, thick }, ref) => (
  <div ref={ref} style={{ ...FILL, pointerEvents: 'none', boxShadow: `0 ${thick * 0.12}px ${thick * 0.2}px rgba(30,20,10,0.45), ${thick * 0.15}px ${thick * 0.4}px ${thick * 0.8}px rgba(30,20,10,0.3)` }}>
    <div style={{ ...FILL, top: thick, right: thick, bottom: thick, left: thick, boxShadow: `inset ${thick * 0.1}px ${thick * 0.2}px ${thick * 0.35}px rgba(20,12,6,0.55)` }} />
    <Metal frame={frame} thick={thick} />
  </div>
));

/** frame: 0 plain, 1 silver, 2 gold. faint: not painted yet. glint: ms until light runs over it once. */
export default function Framed({ frame = 0, thick = 11, faint, glint, moulding, children }) {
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
  light: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '24%', backgroundColor: '#FFFFFF', opacity: 0.6, transform: 'translateX(-160%) skewX(-20deg)' },
});
