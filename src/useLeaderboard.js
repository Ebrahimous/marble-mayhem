/**
 * useLeaderboard.js: puts games on the leaderboards. After a Timed or Daily game,
 * at each new level of Relax and after each room of Paintings, a result that belongs on
 * the list asks for a name (`asking`); in Relax the screen waits with that until the
 * player leaves, in Paintings until the finished picture is left. Once saved, better
 * results are saved without asking: in Daily for the rest of the day, in Relax and
 * Paintings from then on.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { doneKey, doneText, entryOf, joinedKey, joinedText, readDone } from './boards';
import { saveScore, scoreQualifies } from './firebase';
import { isRude } from './names';
import { NAME, NAME_AT } from './progress';

export function useLeaderboard(state) {
  const { mode, day, gameOver, zenLevel, painting } = state;
  const step = { relax: zenLevel, paint: painting?.room }[mode]; // modes without an end: what counts there
  const [asking, setAsking] = useState(null); // the entry that needs a name
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);    // the player waits for the save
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

  const check = async (entry) => {
    const no = run.current;
    const [text, joined, stored] = await Promise.all([doneKey(mode), joinedKey(mode) ?? '', NAME].map(key => key && AsyncStorage.getItem(key)));
    if (entry.value <= readDone(text, mode, day)) return;
    const who = stored && !isRude(stored) ? stored : null; // a name from before the filter is asked again
    const known = !!who && joined === joinedText(mode, day);
    // Not reachable: Relax and Paintings try again later, but a finished game has only this chance.
    const yes = await scoreQualifies(entry.board, entry.value).catch(() => (known || step ? null : true));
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
    setBusy(false);
    const entry = entryOf(state);
    if (entry) check(entry).catch(() => {});
    return () => { run.current++; };
  }, [gameOver, step]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Saves under the name. True when it is done and the player is still waiting for it. */
  const save = useCallback(async () => {
    if (!asking || busy) return false;
    const no = run.current;
    const who = name.trim() || 'Player';
    if (isRude(who)) { setError('Please choose another name.'); return false; }
    setError(null);
    setBusy(true);
    try {
      await AsyncStorage.multiSet([[NAME, who], [NAME_AT, String(Date.now())]]);
      if (!await send(asking, who)) return false; // a second tap
      if (joinedKey(mode)) await AsyncStorage.setItem(joinedKey(mode), joinedText(mode, day));
      if (run.current !== no) return false;
      setAsking(null);
      setSaved(true);
      return true;
    } catch (e) {
      if (run.current === no) {
        setError(e?.code === 'unavailable' ? 'Not saved. Check your connection and try again.' : `Could not save: ${e?.code ?? e?.message ?? 'unknown error'}`);
      }
      return false;
    } finally { if (run.current === no) setBusy(false); }
  }, [asking, name, busy]);

  const skip = useCallback(() => {
    run.current++;
    if (asking) done(asking.value).catch(() => {});
    setAsking(null);
    setBusy(false);
  }, [asking]);

  return { asking, name, setName, save, skip, saved, error, busy };
}
