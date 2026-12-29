/** LeaderboardScreen.js: the ten best TIME BLAST scores, for each difficulty. */
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { fetchLeaderboard } from '../firebase';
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
  const [ballCount, setBallCount] = useState(null);
  const [me, setMe] = useState('');
  const [boards, setBoards] = useState({}); // for each difficulty: a list, 'failed' or nothing yet
  const [again, setAgain] = useState(0);

  // It opens on the difficulty the player plays; looking at the other one changes nothing.
  useEffect(() => {
    AsyncStorage.getItem('ballCount').then(v => setBallCount(parseInt(v, 10) || 5)).catch(() => setBallCount(5));
    AsyncStorage.getItem('lbPlayerName').then(v => setMe((v ?? '').trim().toLowerCase())).catch(() => {});
  }, []);
  useFocusEffect(useCallback(() => {
    if (!ballCount) return undefined;
    let open = true;
    const put = board => open && setBoards(all => ({ ...all, [ballCount]: board }));
    fetchLeaderboard(`mayhem-${ballCount}`).then(put).catch(() => put('failed'));
    return () => { open = false; };
  }, [ballCount, again]));

  const list = boards[ballCount];
  const retry = () => { setBoards(all => ({ ...all, [ballCount]: undefined })); setAgain(n => n + 1); };
  return (
    <Page title="Leaderboard" onBack={() => navigation.goBack()}>
      <Text style={[words.body, { marginLeft: 8 }]}>Time Blast, the ten best</Text>
      <Segments label="Difficulty" options={[[5, 'Easy'], [6, 'Hard']]} value={ballCount} onPick={setBallCount} style={{ marginVertical: 14 }} />
      {!list && <Text style={[words.body, styles.middle]}>Loading scores…</Text>}
      {list === 'failed' && (
        <View style={styles.middle}>
          <Text style={[words.body, { textAlign: 'center', marginBottom: 14 }]}>The scores could not be loaded. Check your connection.</Text>
          <Button label="Try again" onPress={retry} />
        </View>
      )}
      {list?.length === 0 && <Text style={[words.body, styles.middle]}>No scores yet. Yours can be the first.</Text>}
      {Array.isArray(list) && list.map((entry, i) => {
        const mine = !!me && entry.name.trim().toLowerCase() === me;
        return (
          <View key={entry.name} style={[styles.row, mine && { backgroundColor: mix(PAPER, FLAT[3], 0.55) }]}>
            <View style={styles.place}>
              {i < 3 && <Painting width={36} height={36} paint={paintPlace(i)} ground={PAPER} style={{ position: 'absolute', borderRadius: 18 }} />}
              <Text style={[styles.number, i < 3 && styles.onMarble, i === 2 && { color: '#FFFFFF' }]}>{i + 1}</Text>
            </View>
            <Text style={[words.body, { flex: 1 }]} numberOfLines={1}>{entry.name}</Text>
            {width >= 380 && <Text style={words.note}>{entry.date ?? ''}</Text>}
            <Text style={styles.score}>{Number(entry.score).toLocaleString('en-US')}</Text>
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
