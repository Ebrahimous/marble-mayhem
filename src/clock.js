/** clock.js: the seconds of the timed modes. No React. */

const SECOND = 1000;

export const newClock = () => ({ left: SECOND });

/**
 * Calls onSecond each second until the returned function stops it. Stopping keeps
 * the part of the second that was left in clock.left, so a player who pauses again
 * and again gains no time.
 */
export function runClock(clock, onSecond, now = () => performance.now()) {
  let due = now() + clock.left;
  let timer = setTimeout(next, clock.left);
  function next() {
    // Usually a little late, which the next second makes up for. After a long
    // sleep of the device it goes on from now: those seconds were not played.
    due = Math.max(due + SECOND, now());
    timer = setTimeout(next, due - now());
    onSecond();
  }
  return () => {
    clearTimeout(timer);
    clock.left = Math.min(SECOND, Math.max(0, due - now()));
  };
}
