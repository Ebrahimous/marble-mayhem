/**
 * settings.js: how the player wants the board to look. Saved on the device.
 * An unknown saved value counts as the default.
 */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHOICES } from './look';

const values = Object.fromEntries(Object.entries(CHOICES).map(([key, list]) => [key, list[0]]));
const listeners = new Set();
let loading = null;

const tell = () => listeners.forEach(fn => fn({ ...values }));

function load() {
  loading = loading ?? Promise.all(Object.keys(CHOICES).map(async (key) => {
    const saved = await AsyncStorage.getItem(key).catch(() => null);
    if (CHOICES[key].includes(saved)) values[key] = saved;
  })).then(tell);
}

export function setChoice(key, value) {
  if (!CHOICES[key]?.includes(value)) return;
  values[key] = value;
  AsyncStorage.setItem(key, value).catch(() => {});
  tell();
}

/** { boardLook, powerStyle, strongShapes }, always up to date. */
export function useChoices() {
  const [now, setNow] = useState({ ...values });
  useEffect(() => {
    listeners.add(setNow);
    load();
    setNow({ ...values });
    return () => { listeners.delete(setNow); };
  }, []);
  return now;
}
