/** SettingsScreen.js: every choice, applied and saved at once. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { INK, PAPER, BLUSH, STRIP, FLAT, BODY, mix } from '../look';
import { onRestored, tryAgain, useAccount } from '../account';
import { useBackButton } from '../backButton';
import { BEST_COMBO } from '../bestCombo';
import { installsByHand } from '../install';
import { RELAX_RESET } from '../progress';
import { setChoice, useChoices } from '../settings';
import { pose, random, RADIUS } from '../board/roll';
import { InstallScreen, ResetScreen } from '../components/GameScreens';
import Icon from '../components/Icon';
import { Button, Page, Painting, SoundSwitches, Switch, click, words } from '../components/ui';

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

export default function SettingsScreen({ navigation }) {
  const { width: W } = useWindowDimensions();
  const inner = Math.min(W, 480) - 32;
  const choices = useChoices();
  const { user } = useAccount();
  const [install, setInstall] = useState(offer);

  const [relax, setRelax] = useState(null);   // { best, played }
  const [asking, setAsking] = useState(false);
  const [steps, setSteps] = useState(false);  // how to install it by hand
  const close = () => { setAsking(false); setSteps(false); };
  useBackButton(() => (asking || steps ? close() : navigation.goBack()));

  useEffect(() => {
    const read = async () => {
      const [score, game] = await Promise.all(['highScore_relax_5', 'savedRelaxGame_5'].map(key => AsyncStorage.getItem(key)));
      const best = parseInt(score, 10) || 0;
      setRelax({ best, played: best > 0 || !!game });
    };
    const again = () => read().catch(() => {});
    again();
    onOffer = setInstall;
    const stop = onRestored(again);
    return () => { onOffer = null; stop(); };
  }, []);

  // The saved game goes too: it would bring the old score back. So would the account, without the time of the reset.
  const resetRelax = async () => {
    await AsyncStorage.multiRemove(['savedRelaxGame_5', 'highScore_relax_5', BEST_COMBO]).catch(() => {});
    await AsyncStorage.setItem(RELAX_RESET, String(Date.now())).catch(() => {});
    tryAgain();
    setRelax({ best: 0, played: false });
    setAsking(false);
  };

  const strong = choices.strongShapes === 'true';
  if (asking) return <ResetScreen score={relax.best} onReset={resetRelax} onStay={close} />;
  if (steps) return <InstallScreen onClose={close} />;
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
      <SoundSwitches />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={words.strong}>{user ? 'Your account' : 'Keep my progress'}</Text>
          <Text style={[words.note, { overflowWrap: 'anywhere' }]}>{user ? user.email : 'With a free account, on all your devices'}</Text>
        </View>
        <Button label={user ? 'Open' : 'Account'} outline accessibilityLabel={user ? 'Open your account' : 'Account, to keep my progress'} onPress={() => navigation.navigate('Account')} />
      </View>
      {relax && (
        <View style={styles.row}>
          <View style={{ flex: 1 }} aria-live="polite">
            <Text style={words.strong}>Reset Relax</Text>
            <Text style={words.note}>{relax.played ? `Deletes your best${relax.best > 0 ? ` of ${relax.best.toLocaleString('en-US')}` : ''} and best combo, and starts a new game` : 'No score or game to reset'}</Text>
          </View>
          {relax.played && <Button label="Reset" outline accessibilityLabel="Reset Relax" onPress={() => setAsking(true)} />}
        </View>
      )}
      {(install || installsByHand(window)) && (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={words.strong}>Add to Home Screen</Text>
            <Text style={words.note}>Opens the game like an app</Text>
          </View>
          {install ? <Button label="Add" outline onPress={() => { install.prompt(); offer = null; setInstall(null); }} />
            : <Button label="Show how" outline accessibilityLabel="Show how to add to Home Screen" onPress={() => setSteps(true)} />}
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
});
