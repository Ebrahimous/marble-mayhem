/** GameScreens.js: what covers the board: paused, leaving and game over. */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { shareText } from '../daily';
import { INK, NOTE, PAPER, FLAT, WARN, DISPLAY, BODY, colourOf, mix } from '../look';
import { pose, random } from '../board/roll';
import Icon from './Icon';
import { Button, Painting, SoundSwitches, click, useAlone, words } from './ui';

const number = n => n.toLocaleString('en-US');

/** Paper over everything, so nobody studies the board with the clock stopped. One pool of colour. */
function Cover({ colour, children }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const alone = useAlone();
  const r = Math.min(230, W * 0.52, H * 0.34);
  return (
    <View ref={alone} style={[StyleSheet.absoluteFill, { backgroundColor: PAPER }]} accessibilityViewIsModal>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Painting width={W} height={H} paint={g => g.paint(W / 2, H * 0.42, r, FLAT[colour], 2 + colour)} />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.middle, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}
      >
        {children}
      </ScrollView>
    </View>
  );
}

export const PauseScreen = ({ onResume, onMenu }) => (
  <Cover colour={1}>
    <Text style={styles.paused} accessibilityRole="header">Paused</Text>
    <View style={styles.buttons}>
      <Button label="Resume" wide onPress={onResume} />
      <Button label="Main menu" wide outline style={styles.onPool} onPress={onMenu} />
    </View>
    <View style={styles.switches}>
      <SoundSwitches short style={styles.switch} />
    </View>
  </Cover>
);

export const LeaveScreen = ({ saved, onLeave, onStay }) => (
  <Cover colour={3}>
    <Text style={words.big} accessibilityRole="header">Leave?</Text>
    <Text style={[words.body, styles.text]}>
      {saved ? 'Your game is saved. You can go on with it from the menu.' : 'This game will be lost.'}
    </Text>
    <View style={styles.buttons}>
      <Button label="Keep playing" wide onPress={onStay} />
      <Button label="Main menu" wide outline style={styles.onPool} onPress={onLeave} />
    </View>
  </Cover>
);

export const RestartScreen = ({ onRestart, onStay }) => (
  <Cover colour={3}>
    <Text style={words.big} accessibilityRole="header">Start over?</Text>
    <Text style={[words.body, styles.text]}>This game will be lost.</Text>
    <View style={styles.buttons}>
      <Button label="Keep playing" wide onPress={onStay} />
      <Button label="Start over" wide outline style={styles.onPool} onPress={onRestart} />
    </View>
  </Cover>
);

/** How to put the game on the Home Screen of an iPhone or iPad (from Settings). */
export const InstallScreen = ({ onClose }) => (
  <Cover colour={1}>
    <Text style={[words.big, { textAlign: 'center' }]} accessibilityRole="header">Add to Home Screen</Text>
    <View style={styles.steps}>
      <Text style={words.body}>1. Tap <Text style={styles.strong}>Share</Text> <View style={styles.inWords}><Icon name="share" size={22} /></View> in your browser. If you don't see it, tap <Text style={styles.strong}>•••</Text> first.</Text>
      <Text style={words.body}>2. Scroll down and tap <Text style={styles.strong}>Add to Home Screen</Text>.</Text>
      <Text style={words.body}>3. Tap <Text style={styles.strong}>Add</Text>.</Text>
      <Text style={words.body}>The app starts new. To take your progress with you, first make an account here in Settings, and sign in to it in the app.</Text>
    </View>
    <View style={styles.buttons}>
      <Button label="Got it" wide onPress={onClose} />
    </View>
  </Cover>
);

/** Once, after the first finished room of Paintings: now there is something to lose. */
export const KeepScreen = ({ onAccount, onSkip }) => (
  <Cover colour={2}>
    <Text style={[words.big, { textAlign: 'center' }]} accessibilityRole="header">Keep your paintings safe?</Text>
    <Text style={[words.body, styles.text]}>They are only on this device. With a free account they are kept for you, also on another one. You find it in Settings at any time.</Text>
    <View style={styles.buttons}>
      <Button label="Make an account" wide onPress={onAccount} />
      <Button label="Not now" wide outline style={styles.onPool} onPress={onSkip} />
    </View>
  </Cover>
);

/** Asks before RELAX starts over (from Settings). */
export const ResetScreen = ({ score, onReset, onStay }) => (
  <Cover colour={0}>
    <Text style={[words.big, { textAlign: 'center' }]} accessibilityRole="header">Reset Relax?</Text>
    <Text style={[words.body, styles.text]}>
      Your best{score > 0 ? <> of <Text style={{ fontWeight: '700' }}>{number(score)}</Text></> : ''}, your best combo and your saved game will be deleted. This cannot be undone.
    </Text>
    <View style={styles.buttons}>
      <Button label="Keep them" wide onPress={onStay} />
      <Button label="Reset" wide outline style={styles.onPool} onPress={onReset} />
    </View>
  </Cover>
);

/** The moves of the Daily Challenge: a marble for each match, a dot for a move without one. */
function Trail({ trail }) {
  const step = 27;
  return (
    <Painting
      width={step * 10} height={step * 2 + 4} ground={PAPER} style={{ borderRadius: 16 }}
      paint={(g) => {
        const rand = random(3);
        const at = trail.map((type, i) => ({ type, x: (i % 10 + 0.5) * step, y: (Math.floor(i / 10) + 0.5) * step + 1 }));
        at.filter(q => !q.type).forEach(q => g.circle(q.x, q.y, 4, mix(PAPER, INK, 0.3)));
        const list = at.filter(q => q.type).map(q => ({ ...q, r: 10.5, c: colourOf(q.type), m: pose(rand) }));
        list.forEach(q => g.shadow(q.x, q.y, q.r));
        g.marbles(list, PAPER);
      }}
    />
  );
}

/** Gives the text to the phone's own share menu, or copies it. Returns what to tell the player. */
async function share(text) {
  if (navigator.share && navigator.maxTouchPoints > 0) {
    try { await navigator.share({ text }); return ''; } catch (e) { if (e.name === 'AbortError') return ''; }
  }
  try { await navigator.clipboard.writeText(text); return 'Copied. Paste it anywhere.'; } catch { /* the older way */ }
  const box = document.createElement('textarea');
  box.value = text;
  box.style.cssText = 'position:fixed;opacity:0;font-size:16px';
  document.body.appendChild(box);
  box.select();
  const done = document.execCommand('copy');
  box.remove();
  return done ? 'Copied. Paste it anywhere.' : 'This browser does not allow copying.';
}

const NameForm = ({ value, onChange, onSave, onSkip, error, busy, what = 'score' }) => (
  <View style={styles.name}>
    <Text style={words.strong}>Your name for the leaderboard</Text>
    <TextInput
      style={styles.input} value={value} onChangeText={onChange} placeholder="Name" placeholderTextColor={NOTE}
      accessibilityLabel="Your name for the leaderboard" maxLength={20} returnKeyType="done" onSubmitEditing={onSave} autoFocus
    />
    {error && <Text style={[words.body, { color: WARN, textAlign: 'center' }]}>{error}</Text>}
    <Button label={busy ? 'Saving…' : `Save ${what}`} wide onPress={onSave} />
    <TouchableOpacity style={styles.skip} onPress={click(onSkip)} accessibilityRole="button">
      <Text style={words.strong}>Skip</Text>
    </TouchableOpacity>
  </View>
);

/** On the way out of RELAX or of a finished picture: a level or a number of rooms that belongs on the leaderboard. */
export const NameScreen = ({ level, rooms, name }) => (
  <Cover colour={rooms ? 4 : 2}>
    <Text style={words.big} accessibilityRole="header">{rooms ? `${rooms} ${rooms === 1 ? 'room' : 'rooms'} painted` : `Level ${level}`}</Text>
    <Text style={[words.body, styles.text]}>That is a place on the leaderboard. Your next {rooms ? 'rooms' : 'levels'} will be added by themselves.</Text>
    <NameForm {...name} what={rooms ? 'rooms' : 'level'} />
  </Cover>
);

export function GameOverScreen({ title, scores, best, isNewBest, colour, daily, name, saved, onAgain, onMenu }) {
  const [told, setTold] = useState('');
  const again = daily?.attempt > 1; // then `best` is the best of the day
  return (
    <Cover colour={colour ? colourOf(colour) : 3}>
      <Text style={[words.big, { textAlign: 'center' }]} accessibilityRole="header">{title}</Text>
      <Text style={styles.score} adjustsFontSizeToFit numberOfLines={1}>{scores.map(number).join(' : ')}</Text>
      {best != null && (
        <Text style={words.body}>{isNewBest ? (again ? 'Your best today' : 'Your new best') : <>{again ? 'Best today' : 'Best score'} <Text style={{ fontWeight: '700' }}>{number(best)}</Text></>}</Text>
      )}

      {daily && (
        <View style={styles.daily}>
          <Trail trail={daily.trail} />
          <Text style={[words.body, { marginTop: 10, minHeight: 23 }]} aria-live="polite">{told || 'New marbles tomorrow.'}</Text>
        </View>
      )}

      {name && <NameForm {...name} />}
      {saved && <Text style={[words.strong, { marginTop: 14 }]}>Your score is on the leaderboard.</Text>}

      {!name && (
        <View style={styles.buttons}>
          {daily && <Button label={daily.best.attempt === daily.attempt ? 'Share result' : 'Share best'} wide onPress={async () => setTold(await share(shareText({ day: daily.day, ...daily.best }, window.location.origin)))} />}
          {onAgain && <Button label="Play again" wide onPress={onAgain} />}
          <Button label="Main menu" wide outline style={styles.onPool} onPress={onMenu} />
        </View>
      )}
    </Cover>
  );
}

const styles = StyleSheet.create({
  steps: { width: '100%', maxWidth: 320, marginTop: 16, gap: 12 },
  strong: { fontWeight: '700' },
  inWords: { display: 'inline-block', verticalAlign: 'middle', marginTop: -6 },
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  paused: { fontFamily: DISPLAY, fontSize: 47, lineHeight: 56, color: INK },
  score: { fontFamily: DISPLAY, fontSize: 'min(64px, 15vw)', lineHeight: 76, color: INK, textAlign: 'center' },
  text: { maxWidth: 300, textAlign: 'center', marginTop: 6 },
  buttons: { gap: 12, marginTop: 28 },
  switches: { width: 240, marginTop: 12, gap: 12 },
  switch: {
    minHeight: 52, paddingVertical: 3, paddingLeft: 20, paddingRight: 8, borderRadius: 26,
    borderWidth: 2, borderColor: INK, borderBottomWidth: 2, borderBottomColor: INK, backgroundColor: PAPER,
  },
  onPool: { backgroundColor: PAPER },
  daily: { marginTop: 16, alignItems: 'center' },
  name: { marginTop: 22, width: 280, alignItems: 'center', gap: 10 },
  input: {
    width: '100%', height: 48, borderRadius: 24, borderWidth: 2, borderColor: INK, backgroundColor: PAPER, paddingHorizontal: 18,
    fontFamily: BODY, fontSize: 17, color: INK, textAlign: 'center',
  },
  skip: { minHeight: 44, minWidth: 100, alignItems: 'center', justifyContent: 'center' },
});
