/**
 * useLeaderboard.js: puts games on the leaderboards. After a Timed or Daily game,
 * and when a Relax game is paused or ended, a result that belongs on the list asks
 * for a name (`asking`). Once saved, better results are saved without asking: in
 * Daily for the rest of the day, in Relax from then on, as each level is reached.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { doneKey, doneText, entryOf, joinedKey, joinedText, readDone } from './boards';
import { saveScore, scoreQualifies } from './firebase';

const NAME = 'lbPlayerName';

export function useLeaderboard(state) {
  const { mode, day, gameOver, paused, zenLevel } = state;
  const relax = mode === 'relax';
  const [asking, setAsking] = useState(null); // the entry that needs a name
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const run = useRef(0);                      // a slow answer about an earlier game must not change this one
  const saving = useRef(new Set());           // entries on their way, so none is sent twice

  const done = value => AsyncStorage.setItem(doneKey(mode), doneText(mode, day, value));
  const send = async ({ board, value }, who) => {
    const id = `${board} ${value}`;
    if (saving.current.has(id)) return false;
    saving.current.add(id);
    try {
      await saveScore(board, who, value);
      await done(value);
      return true;
    } finally { saving.current.delete(id); }
  };

  const check = async (entry, mayAsk) => {
    const no = run.current;
    const [text, joined, who] = await Promise.all([doneKey(mode), joinedKey(mode) ?? '', NAME].map(key => key && AsyncStorage.getItem(key)));
    if (entry.value <= readDone(text, mode, day)) return;
    const known = !!who && joined === joinedText(mode, day);
    if (!known && !mayAsk) return;
    // Not reachable: Relax tries again later, but a finished game has only this chance.
    const yes = await scoreQualifies(entry.board, entry.value).catch(() => (known || relax ? null : true));
    if (yes === null) return;
    if (!yes) await done(entry.value);
    else if (known) { if (await send(entry, who) && run.current === no) setSaved(true); }
    else if (run.current === no) { setName(who ?? ''); setAsking(entry); }
  };

  useEffect(() => {
    run.current++;
    setAsking(null);
    setSaved(false);
    setError(null);
    const entry = entryOf(state);
    if (entry) check(entry, gameOver || paused).catch(() => {});
    return () => { run.current++; };
  }, relax ? [gameOver, paused, zenLevel] : [gameOver]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Saves under the name. True when it is done and the player is still waiting for it. */
  const save = useCallback(async () => {
    if (!asking) return false;
    const no = run.current;
    const who = name.trim() || 'Player';
    setError(null);
    try {
      await AsyncStorage.setItem(NAME, who);
      if (!await send(asking, who)) return false; // a second tap
      if (joinedKey(mode)) await AsyncStorage.setItem(joinedKey(mode), joinedText(mode, day));
      if (run.current !== no) return false;
      setAsking(null);
      setSaved(true);
      return true;
    } catch (e) {
      if (run.current === no) setError(`Could not save: ${e?.code ?? e?.message ?? 'unknown error'}`);
      return false;
    }
  }, [asking, name]);

  const skip = useCallback(() => {
    run.current++;
    if (asking) done(asking.value).catch(() => {});
    setAsking(null);
  }, [asking]);

  return { asking, name, setName, save, skip, saved, error };
}
