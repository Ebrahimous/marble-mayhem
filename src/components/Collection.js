/** Collection.js: every picture the player has finished, the newest first, and one of them large, to look at or to paint again. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBackButton } from '../backButton';
import { DISPLAY, INK, PAPER } from '../look';
import { countFrames, frameOf, paintedOf, partAgain, pictureOf, roomOf } from '../paintings';
import Framed, { FrameSign } from './Framed';
import Icon from './Icon';
import Picture from './Picture';
import { Button, FRAME_NAMES, IconButton, click, useAlone, words } from './ui';

const number = n => n.toLocaleString('en-US');

/** One picture as large as it fits, with the ones before and after it. onAgain(n, fresh): paint it again. */
export function Large({ painting, list, n, onShow, onClose, onAgain }) {
  useBackButton(onClose);
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const alone = useAlone();
  const at = list.indexOf(n);
  const keys = useRef(null);
  keys.current = (e) => {
    const go = { ArrowLeft: list[at - 1], ArrowRight: list[at + 1] }[e.key];
    if (go) onShow(go); else if (e.key === 'Escape') onClose();
  };
  useEffect(() => {
    const onKey = e => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const Turn = ({ to, label, flip }) => (
    <TouchableOpacity
      style={[styles.turn, !to && { opacity: 0.25 }]} disabled={!to} onPress={click(() => onShow(to))}
      accessibilityRole="button" accessibilityLabel={label}
    >
      <View style={flip && { transform: [{ rotate: '180deg' }] }}><Icon name="back" /></View>
    </TouchableOpacity>
  );
  const size = Math.max(160, Math.min(W - 32, 900, (H - insets.top - insets.bottom - (partAgain(painting, n) ? 350 : 290)) * 1.7));
  const { goal } = pictureOf(painting, n);
  const part = partAgain(painting, n); // it is being painted again already
  return (
    <View ref={alone} style={[StyleSheet.absoluteFill, { backgroundColor: PAPER, paddingTop: insets.top + 4, paddingBottom: insets.bottom + 14 }]}>
      <View style={styles.head}><IconButton icon="back" label="Back to your paintings" onPress={onClose} /></View>
      <View style={styles.middle}>
        <View style={{ width: size }}>
          <Framed key={n} frame={frameOf(painting, n)} thick={Math.round(size * 0.065)} glint={250}><Picture picture={pictureOf(painting, n)} /></Framed>
        </View>
        <View style={styles.under}>
          <Turn to={list[at - 1]} label="The newer picture" />
          <View style={{ flex: 1, alignItems: 'center' }} aria-live="polite">
            <Text style={styles.largeName} accessibilityRole="header">{pictureOf(painting, n).name}</Text>
            <Text style={words.body}>Number {number(n)}, Room {number(roomOf(n))}{FRAME_NAMES[frameOf(painting, n)]}</Text>
          </View>
          <Turn to={list[at + 1]} label="The older picture" flip />
        </View>
        <Button
          label={part ? `Go on, ${Math.max(1, Math.floor(part * 100))}% repainted` : 'Paint it again'} wide outline
          style={{ width: 280, marginTop: 18 }} onPress={() => onAgain(n)}
        />
        {part > 0 && <Button label="Start over" wide outline style={{ width: 280, marginTop: 10 }} onPress={() => onAgain(n, true)} />}
        {goal && <Text style={[words.note, styles.goal]}>Gold: up to {goal[0]} moves. Silver: up to {goal[1]}.{'\n'}It always keeps its best frame.</Text>}
      </View>
    </View>
  );
}

export default function Collection({ painting, onBack, onAgain }) {
  const insets = useSafeAreaInsets();
  const list = useMemo(() => paintedOf(painting), [painting]);
  const { gold, silver } = countFrames(painting);
  const [shown, setShown] = useState(null);
  useBackButton(onBack);
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[styles.column, { paddingTop: insets.top + 4 }]}>
        <View style={styles.head}>
          <IconButton icon="back" label="Back to the rooms" onPress={onBack} />
          <Text style={styles.title} accessibilityRole="header">Your paintings</Text>
        </View>
        <View style={styles.counts}>
          <Text style={words.body}>{number(list.length)} painted</Text>
          {[[2, gold, 'gold'], [1, silver, 'silver']].map(([frame, many, name]) => many > 0 && (
            <View key={name} style={styles.counted} accessibilityLabel={`${number(many)} ${name} ${many === 1 ? 'frame' : 'frames'}`}>
              <FrameSign frame={frame} /><Text style={words.strong}>{number(many)}</Text>
            </View>
          ))}
        </View>
        {/* Only the rows near the screen are drawn: there may be hundreds. */}
        <FlatList
          data={list} numColumns={2} keyExtractor={String} initialNumToRender={6} windowSize={5}
          showsVerticalScrollIndicator={false} columnWrapperStyle={{ justifyContent: 'space-between' }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: insets.bottom + 20 }}
          renderItem={({ item: n }) => (
            <TouchableOpacity
              style={styles.frame} onPress={click(() => setShown(n))}
              accessibilityRole="button" accessibilityLabel={`${pictureOf(painting, n).name}. Number ${number(n)}${FRAME_NAMES[frameOf(painting, n)]}`}
            >
              <View style={styles.canvas}><Framed frame={frameOf(painting, n)}><Picture picture={pictureOf(painting, n)} /></Framed></View>
              <Text style={styles.name} numberOfLines={1}>{pictureOf(painting, n).name}</Text>
              <Text style={words.note}>Number {number(n)}</Text>
            </TouchableOpacity>
          )}
        />
      </View>
      {shown && <Large painting={painting} list={list} n={shown} onShow={setShown} onClose={() => setShown(null)} onAgain={onAgain} />}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: 16 },
  title: { fontFamily: DISPLAY, fontSize: 26, lineHeight: 34, color: INK },
  frame: { width: '48.2%', marginBottom: 12 },
  canvas: { marginBottom: 5 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 16, paddingBottom: 8 },
  counted: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { fontFamily: DISPLAY, fontSize: 14, lineHeight: 18, color: INK },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  under: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 480, paddingHorizontal: 8, marginTop: 24 },
  largeName: { fontFamily: DISPLAY, fontSize: 24, lineHeight: 30, color: INK, textAlign: 'center' },
  goal: { textAlign: 'center', marginTop: 10 },
  turn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
