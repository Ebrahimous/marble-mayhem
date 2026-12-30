/** SettingsScreen.js: every choice, applied and saved at once. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { INK, PAPER, BLUSH, STRIP, FLAT, BODY, mix } from '../look';
import { setChoice, useChoices } from '../settings';
import { pose, random, RADIUS } from '../board/roll';
import { ResetScreen } from '../components/GameScreens';
import Icon from '../components/Icon';
import { Button, Page, Painting, click, words } from '../components/ui';
import * as sfx from '../sounds';
import * as haptics from '../haptics';

// The browser offers to install the game once, soon after the page has loaded.
let offer = null;
let onOffer = null;
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; onOffer?.(e); });
}

function marbles(g, list, ground, near = 0, help = false) {
  const rand = random(8);
  list.forEach((q) => { q.m = pose(rand); g.shadow(q.x, q.y, q.r); });
  g.marbles(list, ground, near, help);
}

const LOOK_H = 96;
function paintLook(look, w) {
  return (g) => {
    const big = look === 'big';
    const p = Math.min(w / 5, 33);
    const y = big ? LOOK_H - p * 0.62 : LOOK_H / 2;
    if (big) {
      g.rect(0, y - p / 2, w, p, STRIP);
      const at = y - p / 2 - 69;
      g.circle(w / 2, at, 64, TRACK_FLAT);
      g.circle(w / 2, at, 61, BLUSH);
      g.marbles([{ x: w / 2, y: at, r: 57, c: 1, big: true }], BLUSH);
    } else {
      g.paint(w * 0.42, y, w * 0.42, mix(PAPER, FLAT[1], 0.42), 3.3);
      g.paint(w / 2, y, w * 0.27, mix(PAPER, FLAT[0], 0.72), 5.6);
      [-1, 1].forEach(side => g.rect(0, y + side * p / 2 - 1, w, 2, INK));
    }
    marbles(g, [3, 0, 0, 0, 1].map((c, i) => ({ x: w / 2 + (i - 2) * p, y, r: p * RADIUS, c })), big ? BLUSH : PAPER, p);
  };
}
const TRACK_FLAT = mix(BLUSH, INK, 0.16);

const paintShapes = help => g => marbles(g, [0, 1, 2, 3, 4, 5].map(c => ({ x: 15 + c * 34.5, y: 16, r: 14, c })), PAPER, 0, help);

/** A choice with a picture of it. The chosen one has a tick, not only a colour. */
function Cards({ label, options, value, onPick, width, height, ground, paint }) {
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={[words.strong, { marginBottom: 8 }]}>{label}</Text>
      <View style={styles.cards} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map(([id, name]) => {
          const on = id === value;
          return (
            <TouchableOpacity
              key={id} style={[styles.card, { width }, on && styles.chosen]} onPress={click(() => onPick(id))}
              accessibilityRole="radio" aria-checked={on} accessibilityLabel={name}
            >
              <View style={styles.preview}>
                <Painting width={width - 6} height={height} ground={ground(id)} paint={paint(id, width - 6)} />
              </View>
              <View style={[styles.cardName, on && { backgroundColor: INK }]}>
                {on && <Icon name="tick" size={18} color="#FFFFFF" />}
                <Text style={[styles.cardWords, on && { color: '#FFFFFF' }]}>{name}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/** The whole row is the switch. */
function Switch({ label, text, on, onChange, children }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onChange} accessibilityRole="switch" aria-checked={on} accessibilityLabel={label}>
      <View style={{ flex: 1 }}>
        <Text style={words.strong}>{label}</Text>
        <Text style={words.note}>{text}</Text>
        {children}
      </View>
      <View style={[styles.track, on && { backgroundColor: INK }]}>
        <View style={[styles.knob, on && { left: 24, backgroundColor: '#FFFFFF' }]} />
      </View>
    </TouchableOpacity>
  );
}

export default function SettingsScreen({ navigation }) {
  const { width: W } = useWindowDimensions();
  const inner = Math.min(W, 480) - 32;
  const choices = useChoices();
  const [tapToMove, setTapToMove] = useState(false);
  const [sound, setSound] = useState(true);
  const [vibration, setVibration] = useState(true);
  const [install, setInstall] = useState(offer);

  const [relax, setRelax] = useState(null);   // of the difficulty chosen in the menu: { colours, best, played }
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    (async () => {
      const colours = parseInt(await AsyncStorage.getItem('ballCount'), 10) || 5;
      const [score, game] = await Promise.all([`highScore_relax_${colours}`, `savedRelaxGame_${colours}`].map(key => AsyncStorage.getItem(key)));
      const best = parseInt(score, 10) || 0;
      setRelax({ colours, best, played: best > 0 || !!game });
    })().catch(() => {});
    AsyncStorage.getItem('tapToMove').then(v => setTapToMove(v === 'true'));
    AsyncStorage.getItem('soundMuted').then(v => setSound(v !== 'true'));
    AsyncStorage.getItem('hapticsEnabled').then(v => setVibration(v !== 'false'));
    onOffer = setInstall;
    return () => { onOffer = null; };
  }, []);

  const level = relax?.colours === 6 ? 'Hard' : 'Easy';
  // The saved game goes too: it would bring the old score back.
  const resetRelax = async () => {
    await AsyncStorage.multiRemove([`savedRelaxGame_${relax.colours}`, `highScore_relax_${relax.colours}`]).catch(() => {});
    setRelax({ ...relax, best: 0, played: false });
    setAsking(false);
  };

  const strong = choices.strongShapes === 'true';
  if (asking) return <ResetScreen level={level} score={relax.best} onReset={resetRelax} onStay={() => setAsking(false)} />;
  return (
    <Page title="Settings" onBack={() => navigation.goBack()}>
      <Cards
        label="Board look" options={[['spill', 'Spill'], ['big', 'The big one']]} value={choices.boardLook}
        onPick={v => setChoice('boardLook', v)} width={Math.floor((inner - 10) / 2)} height={LOOK_H}
        ground={id => (id === 'big' ? BLUSH : PAPER)} paint={paintLook}
      />
      <View style={{ height: 8 }} />
      <Switch
        label="Stronger shapes" text="Makes the shape in each colour easier to see. Helps with colour blindness." on={strong}
        onChange={click(() => setChoice('strongShapes', String(!strong)))}
      >
        <Painting width={206} height={34} paint={paintShapes(strong)} style={{ marginTop: 6 }} />
      </Switch>
      <Switch
        label="Sound" text="Marbles, matches and power-ups" on={sound}
        onChange={() => { setSound(!sfx.toggleMuted()); sfx.playClick(); }}
      />
      <Switch
        label="Vibration" text="On Android phones only" on={vibration}
        onChange={click(() => { haptics.setHapticsEnabled(!vibration); setVibration(!vibration); haptics.vibrateClick(); })}
      />
      <Switch
        label="Tap to move" text="Tap a column above or below the middle row, or the left or right of that row, as well as swiping" on={tapToMove}
        onChange={click(() => { setTapToMove(!tapToMove); AsyncStorage.setItem('tapToMove', String(!tapToMove)).catch(() => {}); })}
      />
      {relax && (
        <View style={styles.row}>
          <View style={{ flex: 1 }} aria-live="polite">
            <Text style={words.strong}>Reset Relax, {level}</Text>
            <Text style={words.note}>{relax.played ? `Deletes your ${level} best${relax.best > 0 ? ` of ${relax.best.toLocaleString('en-US')}` : ''} and starts a new game` : `No ${level} score or game to reset`}</Text>
          </View>
          {relax.played && <Button label="Reset" outline accessibilityLabel={`Reset Relax, ${level}`} onPress={() => setAsking(true)} />}
        </View>
      )}
      {install && (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={words.strong}>Add to Home Screen</Text>
            <Text style={words.note}>Opens the game like an app</Text>
          </View>
          <Button label="Add" outline onPress={() => { install.prompt(); offer = null; setInstall(null); }} />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', justifyContent: 'space-between' },
  card: { borderRadius: 16, padding: 1.5, borderWidth: 1.5, borderColor: 'rgba(30,26,28,0.35)' },
  chosen: { borderWidth: 3, padding: 0, borderColor: INK },
  preview: { borderTopLeftRadius: 13, borderTopRightRadius: 13, overflow: 'hidden' },
  cardName: { height: 34, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', borderBottomLeftRadius: 12, borderBottomRightRadius: 12 },
  cardWords: { fontFamily: BODY, fontWeight: '600', fontSize: 16, color: INK },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 10, borderBottomWidth: 1.5, borderBottomColor: 'rgba(30,26,28,0.14)' },
  track: { width: 52, height: 32, borderRadius: 16, borderWidth: 2, borderColor: INK },
  knob: { position: 'absolute', left: 4, top: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: INK },
});
