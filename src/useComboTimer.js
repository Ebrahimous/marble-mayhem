/** useComboTimer.js: the time a combo waits for the next match. */
import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

/**
 * Keeps the time a combo has left. It runs only once the last marble has landed
 * and while the game is not stopped, and calls onEnd(match) when it is used up.
 * Returns an Animated value: 1 is a full window, 0 is over.
 */
export function useComboTimer({ match, active, stopped, windowMs, onEnd }) {
  const left = useRef({ match: null, ms: 0 });
  const bar = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (left.current.match !== match) left.current = { match, ms: windowMs };
    bar.setValue(active ? Math.min(1, left.current.ms / windowMs) : 0);
    if (!active || stopped) return undefined;
    const start = Date.now();
    const anim = Animated.timing(bar, {
      toValue: 0, duration: left.current.ms, easing: Easing.linear, useNativeDriver: false,
    });
    anim.start();
    const timer = setTimeout(() => onEnd(match), left.current.ms);
    return () => {
      anim.stop();
      clearTimeout(timer);
      // Pausing keeps the time that was left.
      if (left.current.match === match) left.current.ms = Math.max(0, left.current.ms - (Date.now() - start));
    };
  }, [match, active, stopped]);
  return bar;
}
