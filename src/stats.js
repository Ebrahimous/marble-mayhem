/**
 * stats.js: one small note for each finished picture of Paintings, so that the limits of the gold
 * and silver frames can follow what players really do (tools/frames-report.js reads them).
 * A note says which picture, how many marbles it took, the moves, and whether it was painted
 * again. No name, no account, nothing about the device.
 * Only the live game sends them. One that does not arrive is forgotten.
 */
import { sendResult } from './firebase';

const LIVE = ['marblot.pages.dev', 'marble-mayhem.ebrhm.workers.dev'];

/** result: what pour gives for a finished picture. */
export function shareResult(result) {
  if (!LIVE.includes(window.location.hostname) && window.__emulators !== true) return;
  sendResult(result).catch(() => {}); // the game goes on without it
}
