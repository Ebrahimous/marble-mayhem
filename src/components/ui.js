/** ui.js: the parts every screen outside the board is made of (docs/art/style-guide.md, 9 and 10). */
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { INK, NOTE, PAPER, DISPLAY, BODY } from '../look';
import { picture } from '../board/still';
import * as sfx from '../sounds';
import Icon from './Icon';

/** Does `fn` with the sound of a button. */
export const click = fn => () => { sfx.playClick(); fn(); };

/**
 * For a screen that lies over others: returns a ref for its outer View. While it is
 * there, the Tab key cannot reach what is behind it.
 */
export function useAlone() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const own = ref.current;
    const behind = [...(own?.parentElement?.children ?? [])].filter(other => other !== own && !other.inert);
    behind.forEach((other) => { other.inert = true; });
    return () => behind.forEach((other) => { other.inert = false; });
  }, []);
  return ref;
}

/** A still picture. paint(g) uses the calls of board/painter.js; for compose see board/still.js. */
export function Painting({ width, height, ground, paint, compose, canvasRef, style }) {
  const own = useRef(null);
  const canvas = canvasRef ?? own;
  const drawing = useRef(null);
  const job = useRef(null);
  job.current = { width, height, ground, paint, compose };
  useEffect(() => {
    drawing.current = picture(canvas.current, () => job.current);
    return drawing.current.stop;
  }, []);
  useEffect(() => { drawing.current.draw(); });
  return <canvas ref={canvas} aria-hidden="true" style={{ display: 'block', width, height, ...style }} />;
}

/** The one main button of a screen is ink; the others are an outline. */
export function Button({ label, onPress, outline, wide, tight, style, accessibilityLabel }) {
  return (
    <TouchableOpacity
      style={[styles.button, outline ? styles.outline : styles.ink, wide && styles.wide, tight && { paddingHorizontal: 13 }, style]}
      onPress={click(onPress)} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
    >
      <Text style={[styles.buttonWords, !outline && { color: '#FFFFFF' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function IconButton({ icon, label, onPress }) {
  return (
    <TouchableOpacity style={styles.icon} onPress={click(onPress)} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={icon} />
    </TouchableOpacity>
  );
}

/** Two or three choices next to each other, one of them chosen. options: [[value, name]]. */
export function Segments({ label, options, value, onPick, style }) {
  return (
    <View style={[styles.segments, style]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(([id, name]) => (
        <TouchableOpacity
          key={id} style={[styles.segment, id === value && { backgroundColor: INK }]} onPress={click(() => onPick(id))}
          accessibilityRole="radio" aria-checked={id === value}
        >
          <Text style={[styles.segmentWords, id === value && { color: '#FFFFFF' }]}>{name}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

/** A full screen on paper with Back and a title. */
export function Page({ title, onBack, children }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: PAPER }}>
      <View style={[styles.column, { flex: 1, paddingTop: insets.top + 4 }]}>
        <View style={styles.head}>
          <IconButton icon="back" label="Back" onPress={onBack} />
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 20, flexGrow: 1 }}>
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  ink: { backgroundColor: INK },
  outline: { borderWidth: 2, borderColor: INK },
  wide: { minHeight: 52, borderRadius: 26, width: 240 },
  buttonWords: { fontFamily: BODY, fontWeight: '700', fontSize: 16, color: INK },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segments: { flexDirection: 'row', height: 52, padding: 2, borderRadius: 26, borderWidth: 2, borderColor: INK, backgroundColor: PAPER },
  segment: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  segmentWords: { fontFamily: BODY, fontWeight: '600', fontSize: 17, color: INK },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  title: { fontFamily: DISPLAY, fontSize: 26, lineHeight: 34, color: INK },
});

/** Texts that several screens use. */
export const words = StyleSheet.create({
  big: { fontFamily: DISPLAY, fontSize: 35, lineHeight: 42, color: INK },
  body: { fontFamily: BODY, fontSize: 17, lineHeight: 23, color: INK },
  strong: { fontFamily: BODY, fontWeight: '700', fontSize: 17, lineHeight: 22, color: INK },
  note: { fontFamily: BODY, fontSize: 14, lineHeight: 19, color: NOTE },
});
