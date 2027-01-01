/** useStepSounds.js: what is heard and felt when a step of a move pops, in every full-board mode. */
import { useEffect } from 'react';
import * as sfx from './sounds';
import * as haptics from './haptics';

/** step: see stepEvent in playback.js. */
export function useStepSounds(step) {
  useEffect(() => {
    if (!step) return;
    sfx.playMatch(step.count, step.n);
    const went = new Set(step.effects.map(effect => effect.type));
    if (step.burst) sfx.playBurst(step.burst);
    const honour = Math.max(...step.matches.map(match => match.honour));
    if (honour) sfx.playHonour(honour);
    if (went.has('bomb')) sfx.playBomb();
    if (went.has('lightning')) sfx.playLightning();
    if (went.has('colorbomb')) sfx.playColourBomb();
    if (went.has('freeze')) sfx.playFreeze();
    if (went.has('multiplier')) sfx.playDouble();
    if (went.has('tbomb')) sfx.playTbombDefuse();
    went.delete('wild');
    if (honour) haptics.vibrateHonour(honour);
    else if (went.size) haptics.vibratePowerUp();
    else haptics.vibrateMatch(step.maxSize, step.burst > 0);
  }, [step]);
}
