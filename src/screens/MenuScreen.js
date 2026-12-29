/**
 * MenuScreen.js: the first screen. Every mode is on it, one tap away.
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

const SOLO_MODES = ['relax', 'mayhem']; // each keeps its own best: highScore_<mode>_<colours>
const number = n => n.toLocaleString('en-US');

const LOWEST = 520; // below this height everything shrinks together

/**
 * Where everything is, for any screen. The three modes are rows that share the
 * height between the title and the difficulty switch, with their marble left,
 * right and left. On a low screen, as a folded phone, the title is one line.
 */
function layout(W, H, insets) {
  const room = H - insets.top - insets.bottom;
  const k = Math.min(1, room / LOWEST);
  const h = Math.min(800, room / k);
  const big = W >= 390 && h >= 708;
  const line = h < 610;
  const w = Math.min(W / k, line ? 440 : big ? 390 : 360);
  const from = line ? 68 : big ? 140 : 118;
  const to = h - 118;                          // the top of the switch
  const pitch = Math.min(big ? 160 : 136, (to - from) / 3);
  const r = pitch * 0.35;
  const pool = pitch * 0.775;
  const first = from + (to - from - 3 * pitch) / 2 + pitch / 2;
  return {
    big, line, w, h, k, r, pool, row: pitch - 6,
    x: (W - w * k) / 2, y: insets.top + (room - h * k) / 2,
    rows: [0, 1, 2].map((n) => {
      const mid = first + n * pitch;
      return { mid, marble: n === 1 ? w - r - (w < 340 ? 8 : 22) : r + 22, poolX: w * (n === 1 ? 0.2 : 0.78), poolY: Math.min(mid, to - pool) };
    }),
  };
}

const COLOURS = [3, 2, 1]; // amber, green and blue
function background(L) {
  return (g) => {
    const rand = random(5);
    const at = (x, y) => [L.x + x * L.k, L.y + y * L.k];
    L.rows.forEach((q, i) => g.circle(...at(q.poolX, q.poolY), L.pool * L.k, FLAT[COLOURS[i]]));
    const list = L.rows.map((q, i) => {
      const [x, y] = at(q.marble, q.mid);
      return { x, y, r: L.r * L.k, c: COLOURS[i], m: pose(rand) };
    });
    list.forEach(q => g.shadow(q.x, q.y, q.r));
    g.marbles(list, PAPER);
  };
}

export default function MenuScreen({ navigation }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const L = layout(W, H, insets);
  const [best, setBest] = useState({}); // for each mode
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
      .then(all => open && setBest(Object.fromEntries(all.map((v, i) => [SOLO_MODES[i], parseInt(v, 10) || 0])))).catch(() => {});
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

  const name = [styles.name, !L.big && { fontSize: 29, lineHeight: 31 }];
  const note = [styles.note, !L.big && { fontSize: 16, lineHeight: 19, marginTop: 3 }];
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
      <View style={{ position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h, transform: [{ scale: L.k }], transformOrigin: '0% 0%' }}>
        <Text style={[styles.title, !L.big && styles.titleSmall, L.line && styles.titleLine]} accessibilityRole="header">
          {L.line ? 'Marble\u00a0Mayhem' : 'Marble\nMayhem'}
        </Text>
        {best.mayhem > 0 && (
          <Text style={[styles.best, { top: L.line ? 45 : L.big ? 110 : 94 }]}>Time Blast best <Text style={{ fontWeight: '700' }}>{number(best.mayhem)}</Text></Text>
        )}

        {Mode(0, 'Time\nBlast', '1 minute, power-ups', () => play('mayhem'))}

        <View style={[styles.row, row(1)]}>
          <Text style={name}>Relax</Text>
          <Text style={note}>No timer{best.relax > 0 ? `, best ${number(best.relax)}` : ''}</Text>
          <View style={[styles.pair, { marginTop: L.big ? 12 : 8 }]}>
            {saved && <Button label="Resume" tight={!L.big} onPress={() => play('relax', { resumeData: saved })} accessibilityLabel="Resume Relax" />}
            <Button
              label={saved ? 'New game' : 'Play'} outline={!!saved} tight={!L.big && !!saved} onPress={newRelax}
              accessibilityLabel={saved ? 'New Relax game' : 'Play Relax'}
            />
          </View>
        </View>

        {Mode(2, 'Daily', dailyWords, playDaily)}

        <Segments
          label="Difficulty" options={[[5, 'Easy'], [6, 'Hard']]} value={ballCount} style={styles.difficulty}
          onPick={(n) => { setBallCount(n); AsyncStorage.setItem('ballCount', String(n)).catch(() => {}); }}
        />
        <View style={styles.foot}>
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
  title: { position: 'absolute', left: 22, top: 10, fontFamily: DISPLAY, fontSize: 47, lineHeight: 48, color: INK },
  titleSmall: { fontSize: 38, lineHeight: 39 },
  titleLine: { top: 6, fontSize: 'min(36px, 8.8vw)', lineHeight: 38 },
  best: { position: 'absolute', left: 24, fontFamily: BODY, fontSize: 17, lineHeight: 22, color: INK },
  row: { position: 'absolute', justifyContent: 'center', alignItems: 'flex-start' },
  name: { fontFamily: DISPLAY, fontSize: 35, lineHeight: 37, color: INK },
  note: { fontFamily: BODY, fontSize: 17, lineHeight: 21, marginTop: 5, color: INK },
  pair: { flexDirection: 'row', gap: 6 },
  difficulty: { position: 'absolute', left: 22, right: 22, bottom: 66 },
  foot: { position: 'absolute', left: 12, right: 12, bottom: 6, flexDirection: 'row' },
  link: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  linkWords: { fontFamily: BODY, fontWeight: '600', fontSize: 14, lineHeight: 18, color: INK },
});
