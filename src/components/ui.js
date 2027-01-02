/** ui.js: the parts every screen outside the board is made of (docs/art/style-guide.md, 9 and 10). */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { INK, NOTE, PAPER, DISPLAY, BODY } from '../look';
import { picture } from '../board/still';
import * as sfx from '../sounds';
import * as haptics from '../haptics';
import Icon from './Icon';

/** Is there a mouse? Then there is most likely a keyboard too. */
export const hasMouse = () => !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

/** Did the player ask their device for less motion? */
export const lessMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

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
export function Button({ label, icon, onPress, outline, wide, tight, style, accessibilityLabel }) {
  return (
    <TouchableOpacity
      style={[styles.button, outline ? styles.outline : styles.ink, wide && styles.wide, tight && { paddingHorizontal: 13 }, icon && { flexDirection: 'row', gap: 10 }, style]}
      onPress={click(onPress)} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
    >
      {icon}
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

/** The whole row is the switch. */
export function Switch({ label, text, on, onChange, style }) {
  return (
    <TouchableOpacity style={[styles.row, style]} onPress={onChange} accessibilityRole="switch" aria-checked={on} accessibilityLabel={label}>
      <View style={{ flex: 1 }}>
        <Text style={words.strong}>{label}</Text>
        {!!text && <Text style={words.note}>{text}</Text>}
      </View>
      <View style={[styles.track, on && { backgroundColor: INK }]}>
        <View style={[styles.knob, on && { left: 24, backgroundColor: '#FFFFFF' }]} />
      </View>
    </TouchableOpacity>
  );
}

/** The whole row is the button; the arrow says that it opens something. */
export function Row({ label, text, onPress, style }) {
  return (
    <TouchableOpacity style={[styles.row, style]} onPress={click(onPress)} accessibilityRole="button" accessibilityLabel={text ? `${label}. ${text}` : label}>
      <View style={{ flex: 1 }}>
        <Text style={words.strong}>{label}</Text>
        {!!text && <Text style={[words.note, { overflowWrap: 'anywhere' }]}>{text}</Text>}
      </View>
      <Icon name="go" size={20} />
    </TouchableOpacity>
  );
}

/**
 * Sound and vibration, in Settings and on the pause screen. Both are read when the game loads.
 * A device that cannot vibrate (an iPhone) does not show that switch.
 */
export function SoundSwitches({ style }) {
  const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const [sound, setSound] = useState(() => !sfx.isMuted());
  const [vibration, setVibration] = useState(haptics.isHapticsEnabled);
  return (
    <>
      <Switch
        label="Sound" on={sound} style={style}
        onChange={() => { setSound(!sfx.toggleMuted()); sfx.playClick(); }}
      />
      {canVibrate && <Switch
        label="Vibration" on={vibration} style={style}
        onChange={click(() => { haptics.setHapticsEnabled(!vibration); setVibration(!vibration); haptics.vibrateClick(); })}
      />}
    </>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 10, borderBottomWidth: 1.5, borderBottomColor: 'rgba(30,26,28,0.14)' },
  track: { width: 52, height: 32, borderRadius: 16, borderWidth: 2, borderColor: INK },
  knob: { position: 'absolute', left: 4, top: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: INK },
  segments: { flexDirection: 'row', height: 52, padding: 2, borderRadius: 26, borderWidth: 2, borderColor: INK, backgroundColor: PAPER },
  segment: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  segmentWords: { fontFamily: BODY, fontWeight: '600', fontSize: 17, color: INK },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  title: { fontFamily: DISPLAY, fontSize: 26, lineHeight: 34, color: INK },
});

/** The frame of a painting in words, by what frameOf gives: none, silver, gold. */
export const FRAME_NAMES = ['', ', silver frame', ', gold frame'];

/** Texts that several screens use. */
export const words = StyleSheet.create({
  big: { fontFamily: DISPLAY, fontSize: 35, lineHeight: 42, color: INK },
  body: { fontFamily: BODY, fontSize: 17, lineHeight: 23, color: INK },
  strong: { fontFamily: BODY, fontWeight: '700', fontSize: 17, lineHeight: 22, color: INK },
  note: { fontFamily: BODY, fontSize: 14, lineHeight: 19, color: NOTE },
});
