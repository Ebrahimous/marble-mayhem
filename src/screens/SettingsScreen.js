/** SettingsScreen.js: a few rows, the most used first. Every change is saved at once. */
import React, { useEffect, useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { FLAT } from '../look';
import { onRestored, tryAgain, useAccount } from '../account';
import { useBackButton } from '../backButton';
import { BEST_COMBO } from '../bestCombo';
import { installsByHand } from '../install';
import { RELAX_RESET } from '../progress';
import { pose, random } from '../board/roll';
import { InstallScreen, ResetScreen } from '../components/GameScreens';
import { Page, Painting, Row, SoundSwitches, words } from '../components/ui';

// The browser offers to install the game once, soon after the page has loaded.
let offer = null;
let onOffer = null;
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; onOffer?.(e); });
}

const ART_H = 170;
/** Wet paint and three marbles at the foot of the page. */
const paintFoot = w => (g) => {
  const rand = random(8);
  g.paint(w * 0.5, 96, 62, FLAT[1], 2);
  const list = [[0.5, 92, 34, 1], [0.24, 132, 17, 3], [0.77, 126, 21, 0]].map(([x, y, r, c]) => ({ x: w * x, y, r, c, m: pose(rand) }));
  list.forEach(q => g.shadow(q.x, q.y, q.r));
  g.marbles(list, FLAT[1]);
};

export default function SettingsScreen({ navigation }) {
  const { width: W } = useWindowDimensions();
  const inner = Math.min(W, 480) - 32;
  const { user } = useAccount();
  const [install, setInstall] = useState(offer);

  const [relax, setRelax] = useState(null);   // { best, played, reset }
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
    setRelax({ best: 0, played: false, reset: true });
    setAsking(false);
  };

  if (asking) return <ResetScreen score={relax.best} onReset={resetRelax} onStay={close} />;
  if (steps) return <InstallScreen onClose={close} />;
  const addIt = () => { if (install) { install.prompt(); offer = null; setInstall(null); } else setSteps(true); };
  return (
    <Page title="Settings" onBack={() => navigation.goBack()}>
      <SoundSwitches />
      <Row label="Account" text={user ? user.email : 'Keep your progress safe'} onPress={() => navigation.navigate('Account')} />
      {(install || installsByHand(window)) && <Row label="Add to Home Screen" text="Opens the game like an app" onPress={addIt} />}
      {relax?.played && <Row label="Reset Relax" text="Start again from level 1" onPress={() => setAsking(true)} />}
      <Text style={[words.note, { marginTop: 10 }]} aria-live="polite">{relax?.reset ? 'Relax starts again from level 1.' : ''}</Text>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Painting width={inner} height={ART_H} paint={paintFoot(inner)} />
      </View>
    </Page>
  );
}
