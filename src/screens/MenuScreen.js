/**
 * MenuScreen.js: the first screen. Every mode is on it, one tap away. Two fixed
 * layouts, 390 and 360 wide, centred on anything bigger.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { AI_DELAY } from '../constants';
import { DAILY_KEY, DAILY_MOVES, dayOf, readDaily } from '../daily';
import { INK, PAPER, FLAT, DISPLAY, BODY } from '../look';
import { pose, random } from '../board/roll';
import Icon from '../components/Icon';
import TutorialModal from '../components/TutorialModal';
import { Button, Painting, Segments, click } from '../components/ui';

// VS Computer and 2 Players are hidden for now. True brings them back.
const SHOW_MULTIPLAYER_MODES = false;

const SOLO_MODES = ['solo-time', 'relax', 'mayhem']; // each keeps its own best: highScore_<mode>_<colours>
const number = n => n.toLocaleString('en-US');

/** Where everything is. The three modes are rows, with their marble left, right and left. */
function layout(W, H, insets) {
  const tall = H >= 834 && W >= 390;
  const w = Math.min(W, tall ? 390 : 360);
  const top = tall ? 0 : insets.top;
  const h = Math.min(H - top - (tall ? 0 : insets.bottom), tall ? 844 : 700);
  const y = top + (H - top - (tall ? 0 : insets.bottom) - h) / 2;
  const lift = [0, 0, tall ? 24 : 6]; // Daily's pool ends where the difficulty switch begins
  const rows = tall ? [281, 441, 601] : [185, 306, 427];
  return {
    tall, w, h, x: (W - w) / 2, y,
    pool: tall ? 124 : 94, r: tall ? 56 : 44, row: tall ? 150 : 114,
    rows: rows.map((mid, i) => ({ mid, poolMid: mid - lift[i], marble: w * (i === 1 ? 0.8 : 0.2), pool: w * (i === 1 ? 0.2 : 0.78) })),
  };
}

const COLOURS = [3, 2, 1]; // amber, green and blue
function background(L) {
  return (g) => {
    const rand = random(5);
    L.rows.forEach((q, i) => g.circle(L.x + q.pool, L.y + q.poolMid, L.pool, FLAT[COLOURS[i]]));
    const list = L.rows.map((q, i) => ({ x: L.x + q.marble, y: L.y + q.mid, r: L.r, c: COLOURS[i], m: pose(rand) }));
    list.forEach(q => g.shadow(q.x, q.y, q.r));
    g.marbles(list, PAPER);
  };
}

export default function MenuScreen({ navigation }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const L = layout(W, H, insets);
  const [best, setBest] = useState(0);
  const [ballCount, setBallCount] = useState(5);
  const [saved, setSaved] = useState(null);   // the RELAX game to go on with
  const [daily, setDaily] = useState(null);   // today's Daily Challenge, once started
  const [showHelp, setHelp] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('ballCount').then(v => v && setBallCount(parseInt(v, 10)));
  }, []);

  // Read again whenever the menu comes back, and for each number of colours.
  const read = useCallback(() => {
    let open = true;
    Promise.all(SOLO_MODES.map(mode => AsyncStorage.getItem(`highScore_${mode}_${ballCount}`)))
      .then(all => open && setBest(Math.max(0, ...all.map(v => parseInt(v, 10) || 0)))).catch(() => {});
    AsyncStorage.getItem(`savedRelaxGame_${ballCount}`)
      .then(v => open && setSaved(v ? JSON.parse(v) : null)).catch(() => open && setSaved(null));
    AsyncStorage.getItem(DAILY_KEY).then(v => open && setDaily(readDaily(v, dayOf()))).catch(() => {});
    return () => { open = false; };
  }, [ballCount]);
  useFocusEffect(read);
  useEffect(() => { // a new day may have begun while the game was in the background
    if (Platform.OS !== 'web') return undefined;
    const seen = () => { if (!document.hidden) read(); };
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, [read]);

  const play = (mode, extra) => navigation.navigate('Game', { mode, ballCount, ...extra });
  const newRelax = () => {
    AsyncStorage.removeItem(`savedRelaxGame_${ballCount}`).catch(() => {});
    play('relax');
  };
  const playDaily = async () => {
    const day = dayOf();
    const save = readDaily(await AsyncStorage.getItem(DAILY_KEY).catch(() => null), day);
    play('daily', { ballCount: 5, resumeData: { day, save } });
  };

  const name = [styles.name, !L.tall && { fontSize: 29, lineHeight: 31 }];
  const note = [styles.note, !L.tall && { fontSize: 16, lineHeight: 19, marginTop: 3 }];
  const row = (i) => {
    const q = L.rows[i];
    const left = i === 1;
    return { top: q.mid - L.row / 2, height: L.row, left: left ? 22 : L.w * 0.42, right: left ? L.w * 0.3 : 8 };
  };
  /** The whole row is the button, its marble included. */
  const Mode = (i, title, text, onPress) => (
    <TouchableOpacity
      style={[styles.row, { ...row(i), left: 8, paddingLeft: row(i).left - 8 }]} onPress={click(onPress)}
      accessibilityRole="button" accessibilityLabel={`${title.replace('\n', ' ')}. ${text}`}
    >
      <Text style={name}>{title}</Text>
      <Text style={note}>{text}</Text>
    </TouchableOpacity>
  );
  const dailyWords = !daily ? `${DAILY_MOVES} moves, once a day`
    : daily.movesLeft ? `${daily.movesLeft} ${daily.movesLeft === 1 ? 'move' : 'moves'} left` : `Today: ${number(daily.score)}`;

  return (
    <View style={{ flex: 1, backgroundColor: PAPER, overflow: 'hidden' }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Painting width={W} height={H} paint={background(L)} />
      </View>
      <View style={{ position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h }}>
        <Text style={[styles.title, !L.tall && styles.titleShort]} accessibilityRole="header">{'Marble\nMayhem'}</Text>
        {best > 0 && (
          <Text style={[styles.best, { top: L.tall ? 160 : 98 }]}>Best score <Text style={{ fontWeight: '700' }}>{number(best)}</Text></Text>
        )}

        {Mode(0, 'Time\nBlast', '1 minute, power-ups', () => play('mayhem'))}

        <View style={[styles.row, row(1)]}>
          <Text style={name}>Relax</Text>
          <Text style={note}>No timer</Text>
          <View style={[styles.pair, { marginTop: L.tall ? 12 : 8 }]}>
            {saved && <Button label="Resume" tight={!L.tall} onPress={() => play('relax', { resumeData: saved })} accessibilityLabel="Resume Relax" />}
            <Button
              label={saved ? 'New game' : 'Play'} outline={!!saved} tight={!L.tall && !!saved} onPress={newRelax}
              accessibilityLabel={saved ? 'New Relax game' : 'Play Relax'}
            />
          </View>
        </View>

        {Mode(2, 'Daily', dailyWords, playDaily)}

        <Segments
          label="Difficulty" options={[[5, 'Easy'], [6, 'Hard']]} value={ballCount} style={[styles.difficulty, { bottom: L.tall ? 92 : 70 }]}
          onPick={(n) => { setBallCount(n); AsyncStorage.setItem('ballCount', String(n)).catch(() => {}); }}
        />
        <View style={[styles.foot, { bottom: L.tall ? 30 : 6 }]}>
          {[['board', 'Leaderboard', () => navigation.navigate('Leaderboard')], ['help', 'How to play', () => setHelp(true)],
            ['settings', 'Settings', () => navigation.navigate('Settings')]].map(([icon, label, go]) => (
              <TouchableOpacity key={label} style={styles.link} onPress={click(go)} accessibilityRole="button" accessibilityLabel={label}>
                <Icon name={icon} />
                <Text style={styles.linkWords}>{label}</Text>
              </TouchableOpacity>
          ))}
        </View>
      </View>

      {SHOW_MULTIPLAYER_MODES && (
        <View style={[styles.pair, { position: 'absolute', top: insets.top + 4, right: 4 }]}>
          {Object.keys(AI_DELAY).map(aiDifficulty => (
            <Button key={aiDifficulty} label={`CPU ${aiDifficulty}`} tight outline onPress={() => play('ai', { aiDifficulty })} />
          ))}
          <Button label="2 players" tight outline onPress={() => play('pvp')} />
        </View>
      )}

      {showHelp && <TutorialModal onClose={() => setHelp(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { position: 'absolute', left: 22, top: 56, fontFamily: DISPLAY, fontSize: 47, lineHeight: 48, color: INK },
  titleShort: { top: 14, fontSize: 38, lineHeight: 39 },
  best: { position: 'absolute', left: 24, fontFamily: BODY, fontSize: 17, lineHeight: 22, color: INK },
  row: { position: 'absolute', justifyContent: 'center', alignItems: 'flex-start' },
  name: { fontFamily: DISPLAY, fontSize: 35, lineHeight: 37, color: INK },
  note: { fontFamily: BODY, fontSize: 17, lineHeight: 21, marginTop: 5, color: INK },
  pair: { flexDirection: 'row', gap: 6 },
  difficulty: { position: 'absolute', left: 24, right: 24 },
  foot: { position: 'absolute', left: 12, right: 12, flexDirection: 'row' },
  link: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  linkWords: { fontFamily: BODY, fontWeight: '600', fontSize: 14, lineHeight: 18, color: INK },
});
