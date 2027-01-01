/** bestCombo.js: the longest combo of RELAX, kept on the device. */
import { useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BEST_COMBO } from './progress';

export { BEST_COMBO };
const WORTH_SAYING = 10; // a first best of 2 or 3 is no news

/**
 * Saves the longest combo while it still grows, so leaving never loses it.
 * Returns the id of the last combo that ended (see comboOver) if it set the record.
 */
export function useBestCombo({ mode, combos, comboOver }) {
  const best = useRef(null);     // null until it is read
  const before = useRef(0);      // the record when this combo began
  const latest = useRef(0);
  const record = useRef(null);
  const relax = mode === 'relax';
  const combo = relax ? combos[0] : 0;
  latest.current = combo;

  const keep = () => {
    if (best.current === null || latest.current <= best.current) return;
    best.current = latest.current;
    AsyncStorage.setItem(BEST_COMBO, String(best.current)).catch(() => {});
  };
  useEffect(() => {
    if (!relax) return;
    AsyncStorage.getItem(BEST_COMBO).catch(() => null).then((v) => {
      best.current = parseInt(v, 10) || 0;
      before.current = best.current;
      keep();
    });
  }, []);
  useEffect(() => {
    if (combo === 0) before.current = best.current ?? 0;
    keep();
  }, [combo]);

  // While drawing, so that the words for the end of the combo know it at once.
  if (relax && comboOver && record.current?.of !== comboOver.id) {
    const set = best.current !== null && comboOver.count >= WORTH_SAYING && comboOver.count > before.current;
    record.current = { of: comboOver.id, set };
  }
  return record.current?.set ? record.current.of : null;
}
