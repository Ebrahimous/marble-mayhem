/**
 * combo.js: the combo rules, with no React in them.
 *
 * Every match adds 1 to the combo, whether a swipe or falling marbles made it.
 * Bombs, lightning and colour bombs add nothing themselves. A combo lives until
 * COMBO_WINDOW runs out after the last marble lands; the screen keeps that time
 * and sends COMBO_END. The extra points a combo earns wait in a bank, which is
 * paid into the score by a burst, by the end of the combo or by the end of the
 * game, so they are never lost.
 *
 * A burst also clears the whole board: every marble pays, and a new board falls
 * in (see resolveMatchesRelax). x2 does not double what a burst pays.
 *
 * In RELAX a long combo gets better and better: each burst pays the bonus once more
 * than the one before and counts as extra marbles for the level, and some combos
 * are celebrated (honourOf). Timed and Daily keep the plain burst: their scores
 * must stay comparable.
 *
 * The numbers here are first guesses, to be tuned by playing.
 */

export const BURST_EVERY = 8;   // a burst at combo 8, 16, 24...
export const BURST_BONUS = 100; // points for each burst, on top of the marbles it clears
export const BURST_SECONDS = 10; // it gives in TIME BLAST, as many as a timed bomb takes
export const BURST_POWER_UP = 50; // a power-up it clears; an ordinary marble pays the usual 10
export const BURST_MARBLES = 10; // for the level of RELAX: 10 for the first burst, 20 for the second...
export const HONOUR_WAIT = 1500; // ms more for the next match while a combo is celebrated
const STEP_BONUS = 0.25;        // extra score per combo step...
const MAX_BONUS  = 1;           // ...up to double

/** How long a combo waits for the next match, in ms. */
export const comboWindow = mode => (mode === 'relax' || mode === 'paint' ? 4000 : 2000);

/** How big the moment is at this combo: 1 at 25, 2 at 50, 3 at every 100, otherwise 0. */
export const honourOf = combo => (combo > 0 && combo % 100 === 0 ? 3 : combo === 50 ? 2 : combo === 25 ? 1 : 0);

/** Share of extra points at this combo: 0 for a first match, 1 from combo 5. */
export const comboBonus = combo => Math.min(Math.max(combo - 1, 0) * STEP_BONUS, MAX_BONUS);

/**
 * Score the steps of one move.
 *   combo, bank : as they stood before the move
 *   double      : 2 while the x2 power-up is active, otherwise 1
 *   grows       : in RELAX, see above
 * Returns the new combo and bank, the points to add to the score now, how many
 * bursts there were, and the steps with their real points, combo and burst.
 * `own` is what a step earned by itself, without the bank and the burst bonus.
 */
export function scoreCombo(steps, combo, bank, double, grows = false) {
  let gain = 0;
  let bursts = 0;
  const scored = steps.map(step => {
    if (step.kind === 'match') combo += 1;
    const own = step.points * double;
    let points = own;
    bank += Math.round(points * comboBonus(combo));
    const burst = step.kind === 'match' && combo % BURST_EVERY === 0 ? combo / BURST_EVERY : 0;
    if (burst) {
      points += bank + BURST_BONUS * (grows ? burst : 1) + (step.swept ?? 0);
      bank = 0;
      bursts += 1;
    }
    gain += points;
    return { ...step, points, own, combo, burst, honour: grows && step.kind === 'match' ? honourOf(combo) : 0 };
  });
  return { steps: scored, combo, bank, gain, bursts };
}
