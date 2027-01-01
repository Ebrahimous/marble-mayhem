/** LeaderboardScreen.js: the ten best of Paintings, Timed and Relax. Daily is ready here too, for when it is back on the menu. */
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useBackButton } from '../backButton';
import { fetchLeaderboard } from '../firebase';
import { MIN_LEVEL, boardOf } from '../boards';
import { dateWords, dayOf } from '../daily';
import { NAME } from '../progress';
import { INK, FLAT, PAPER, DISPLAY, mix } from '../look';
import { pose, random } from '../board/roll';
import { Button, Page, Painting, Segments, words } from '../components/ui';

const PLACE = [3, 5, 0]; // the marbles of the top three: amber, ice and red
const paintPlace = i => (g) => {
  const q = { x: 18, y: 17, r: 15, c: PLACE[i], m: pose(random(5 + i)) };
  g.shadow(q.x, q.y, q.r);
  g.marbles([q], PAPER);
};

export default function LeaderboardScreen({ navigation }) {
  const { width } = useWindowDimensions();
  useBackButton(() => navigation.goBack());
  const [me, setMe] = useState('');
  const [mode, setMode] = useState('paint');
  const [lists, setLists] = useState({}); // for each board: the entries, 'failed' or nothing yet
  const [again, setAgain] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(NAME).then(v => setMe((v ?? '').trim().toLowerCase())).catch(() => {});
  }, []);
  const day = dayOf();
  const board = boardOf(mode, day);
  useFocusEffect(useCallback(() => {
    let open = true;
    const put = got => open && setLists(all => ({ ...all, [board]: got }));
    fetchLeaderboard(board).then(put).catch(() => put('failed'));
    return () => { open = false; };
  }, [board, again]));
  const list = lists[board];

  const retry = () => { setLists(all => ({ ...all, [board]: undefined })); setAgain(n => n + 1); };
  return (
    <Page title="Leaderboard" onBack={() => navigation.goBack()}>
      <Segments label="Mode" options={[['paint', 'Paintings'], ['mayhem', 'Timed'], ['relax', 'Relax']]} value={mode} onPick={setMode} style={{ marginTop: 10 }} />
      <Text style={[words.body, { marginLeft: 8, marginVertical: 12 }]}>
        {{ mayhem: 'The ten best scores', daily: `Today, ${dateWords(day)}`, relax: 'The ten highest levels', paint: 'The most rooms painted' }[mode]}
      </Text>
      {!list && <Text style={[words.body, styles.middle]}>Loading scores…</Text>}
      {list === 'failed' && (
        <View style={styles.middle}>
          <Text style={[words.body, { textAlign: 'center', marginBottom: 14 }]}>The scores could not be loaded. Check your connection.</Text>
          <Button label="Try again" onPress={retry} />
        </View>
      )}
      {list?.length === 0 && <Text style={[words.body, styles.middle]}>{{ relax: `No levels yet. Reach level ${MIN_LEVEL} to be the first.`, paint: 'No rooms yet. Paint the six pictures of a room to be the first.' }[mode] ?? `No scores ${mode === 'daily' ? 'today' : 'yet'}. Yours can be the first.`}</Text>}
      {Array.isArray(list) && list.map((entry, i) => {
        const mine = !!me && entry.name.trim().toLowerCase() === me;
        return (
          <View key={entry.name} style={[styles.row, mine && { backgroundColor: mix(PAPER, FLAT[3], 0.55) }]}>
            <View style={styles.place}>
              {i < 3 && <Painting width={36} height={36} paint={paintPlace(i)} ground={PAPER} style={{ position: 'absolute', borderRadius: 18 }} />}
              <Text style={[styles.number, i < 3 && styles.onMarble, i === 2 && { color: '#FFFFFF' }]}>{i + 1}</Text>
            </View>
            <Text style={[words.body, { flex: 1 }]} numberOfLines={1}>{entry.name}</Text>
            {width >= 380 && mode !== 'daily' && <Text style={words.note}>{entry.date ?? ''}</Text>}
            <Text style={styles.score}>{mode === 'relax' ? `Level ${entry.score}` : mode === 'paint' ? `${entry.score} ${entry.score === 1 ? 'room' : 'rooms'}` : Number(entry.score).toLocaleString('en-US')}</Text>
          </View>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  middle: { alignSelf: 'center', alignItems: 'center', marginTop: 60, maxWidth: 300 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 8, borderRadius: 14, borderBottomWidth: 1.5, borderBottomColor: 'rgba(30,26,28,0.14)' },
  place: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: DISPLAY, fontSize: 17, lineHeight: 22, color: INK },
  onMarble: { fontSize: 16 },
  score: { fontFamily: DISPLAY, fontSize: 18, lineHeight: 24, color: INK, minWidth: 76, textAlign: 'right' },
});
