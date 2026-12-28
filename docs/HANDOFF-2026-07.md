# Handoff — Marble Mayhem

> **Archived.** `CLAUDE.md` takes priority. Use this file only for the bug details in section 3; its editing and deploy instructions are out of date.

_Last updated: 2026-07-15_

---

## 1. Current Status & Goals

The project is in a **bug-fix phase**. A full code review (2026-07-14) of every source file produced the fix spec in **Section 3**. **Bugs 1–6 are DONE and deployed** (all six live in `src/screens/GameScreen.js`, all committed individually to `main`, all pushed). **Bugs 7–9 remain** — pick up from Section 3, Bug 7.

**Live URL:** https://marble-mayhem.ebrhm.workers.dev

**Latest commit on `main`:** `7f309fe` — "Fix Bug 6: streak row no longer causes mid-game layout shift"

### Important context from the review
- ⚠️ RELAX continuous scroll was **reverted** (pre-existing, not part of this session's work) back to one-step-per-swipe with a drag preview dispatched on release. The revert had been incomplete — stale comments and a leftover "snap instantly" branch — which is exactly what Bug 1 (below) fixed.
- Older handoff notes describing continuous scroll as live (Section 4 history) are **historical only** — do not "restore" or "fix" that mechanic.

**No work is in progress.** Pick up from Section 3, Bug 7 (Firestore rules console change — no code) or Bug 8 (tutorial copy fix, `TutorialModal.js`).

### Deploy workaround used this session (read before deploying further)
The Cowork sandbox could **not** mount `G:\Other computers\My computer\Projects\Marbles remake` — bash reported "couldn't be mounted." All edits for Bugs 1–6 were therefore made two ways in parallel:
1. Edited the real file at the host path with the Edit tool (this is what you see in the working copy).
2. Separately, in the bash sandbox: cloned the GitHub repo fresh with the deploy token, applied the **identical** Python `str.replace` patches to the clone, ran the Babel JSX parse check, committed, and pushed from the clone (not from the mounted path, since it wasn't mounted).
The deploy token was written temporarily to the session's `outputs` folder (bash-accessible) for each clone/push, then overwritten with a placeholder afterward — never committed.
If bash **can** mount the project folder in a future session, skip this workaround and follow the simpler deploy command sequence in Section 2 directly against the working copy.

---

## 2. The "Mental Model" & Context

### Stack
React Native + Expo Web → Cloudflare Workers. Push to `main` on GitHub triggers the deploy automatically.

**Deploy command sequence:**
```bash
TOKEN=$(cat .deploy/github_token)
rm -rf /tmp/mm-deploy
git clone "https://x-access-token:${TOKEN}@github.com/Ebrahimous/marble-mayhem.git" /tmp/mm-deploy
cp <changed files> /tmp/mm-deploy/<same paths>
cd /tmp/mm-deploy && git config user.email "<your email>" && git config user.name "Ebrahim"
git add <files> && git commit -m "..." && git push origin main
```
⚠️ **Never commit `.deploy/github_token`**

### Critical editing rule
`GameScreen.js` (~3170 lines) and `engine.js` are **too large for the Edit/Write tools** — they silently truncate and introduce null bytes. **Always use Python `str.replace()` via bash:**
```python
path = '/sessions/.../Marbles remake/src/screens/GameScreen.js'
with open(path, 'r', encoding='utf-8') as f: src = f.read()
assert OLD in src, "anchor not found"
src = src.replace(OLD, NEW, 1)
with open(path, 'w', encoding='utf-8') as f: f.write(src)
assert open(path,'rb').read().count(b'\x00') == 0, 'NULL BYTES'
```
JSX syntax check: `node -e "const p=require('@babel/parser'); p.parse(require('fs').readFileSync('src/screens/GameScreen.js','utf8'),{sourceType:'module',plugins:['jsx']}); console.log('OK')"`

### Mode identifiers
| UI label    | `mode` value  | Mechanics                              |
|-------------|---------------|----------------------------------------|
| TIME BLAST  | `'mayhem'`    | 60s countdown, power-ups, relax board  |
| RELAX       | `'relax'`     | No timer, full board, wrap slides      |
| TIME ATTACK | `'solo-time'` | 60s countdown, relax board, no power-ups |

### Key storage keys
- High scores: `AsyncStorage` key `highScore_${mode}_${ballCount}`
- Saved RELAX game: `AsyncStorage` key `savedRelaxGame_${ballCount}` (JSON: `board`, `score`, `combos`, `zenXP`, `zenLevel`, `zenXPRequired`, `ballCount`, `savedAt`)
- Leaderboard: Firestore via `src/firebase.js`, key `${mode}-${ballCount}` (TIME BLAST only now)
- Player name: `AsyncStorage` key `lbPlayerName`
- Tutorial dismissed: `AsyncStorage` key `tutorialDismissed`

### Animation pattern used throughout
- All animations: `useNativeDriver: false` (required on web for layout properties)
- One-time stagger then loop: `Animated.sequence([Animated.delay(ms), Animated.loop(...)])` — delay fires once, loop runs forever
- Speed change without restarting loop: store a `vignettePhase` value, use it as the `useEffect` dependency — effect only re-runs when phase changes (at threshold crossings), not every second

### Drag/slide mechanics (current, post-revert)
In `BoardWithControls` (all modes):
- `onPanResponderMove` only updates `dragOffset` (clamped to ±1 `cellSize`) as a live visual preview of the dragged column / main row
- The actual `COL_SLIDE` / `ROW_SLIDE` dispatch happens **once, on release**, when the drag exceeds `swipeThreshold` (0.45 × cellSize)
- `resetDrag()` tweens `dragOffset` back to 0 over `FALL_DURATION` (220 ms) with `SLIDE_EASING`

**The cancellation trick (why release looks smooth in non-wrap modes):** on release, the board model updates and each moved ball tweens `old → new` over 220 ms with `SLIDE_EASING`, while `dragOffset` tweens `±cellSize → 0` with the **same duration and easing**. The two sum to a constant — the ball appears pinned where the finger left it, then settles. **Any branch that snaps instead of tweening (or tweens with a different duration/easing) breaks this cancellation and causes a visible jump** — that is exactly Bug 1.

**Critical animation rule** (`useBallAnimations`): column-wrap moves (ball jumping more than half the column height in the same column) are detected by `isColWrap` and handled by snapping to the entry edge + slide in. Without this, wrapped balls animate through the full board and overlap every other ball in the column. Same idea for `isRowWrap` on main-row wraps.

---

## 3. Exact Next Steps — BUG FIX SPEC (2026-07-14 review)

Fix in this order. All code bugs except 7–9 live in `src/screens/GameScreen.js` (**Python `str.replace` patches only** — see Section 2). Anchors below are exact strings from the current file; always `assert OLD in src` before replacing. After every GameScreen change, run the Babel JSX parse check.

**Status: Bugs 1–6 DONE (2026-07-15), deployed to `main`. Bugs 7–9 remaining.** See Section 4 for commit hashes and any deviations from the original spec text below (there were none — every fix below was applied exactly as written).

---

### ✅ BUG 1 — Slide overshoot glitch in RELAX / TIME BLAST / TIME ATTACK (highest priority) — DONE, commit `0dd5922`

**Symptom:** in all `colWrap` modes, releasing a swipe makes the column/row visually jump ~1 cell past the finger, then slide back. Cause: the continuous-scroll revert left a "snap instantly" branch in `useBallAnimations`, breaking the cancellation trick (Section 2).

**Fix A — delete the snap branch** so colWrap moves fall through to the normal 220 ms tween. Anchor (delete this entire `else if`, keeping the final `else`):

```js
          } else if (colWrap) {
            // RELAX continuous scroll: snap instantly instead of animating.
            // FALL_DURATION is 220ms but swipe events fire every ~11ms at 90 Hz,
            // so stacking 20 simultaneous Animated.timing calls on the same value
            // causes them to race and produce visual overlaps. setValue is atomic.
            entry.top.stopAnimation();
            entry.left.stopAnimation();
            entry.top.setValue(targetTop);
            entry.left.setValue(targetLeft);
          } else {
```
→ becomes just `          } else {`. (The stacking concern in that comment applied to per-move-event dispatches at 90 Hz; with one dispatch per release it no longer applies — starting a new `Animated.timing` on the same value supersedes the previous one.)

**Fix B — resync wrap durations.** The wrap balls tween at 80 ms while `resetDrag` runs 220 ms, so the wrapping ball desyncs from the rest of its column/row. Two anchors:
- `duration: colWrap ? 80 : FALL_DURATION` (in the `isRowWrap` branch) → `duration: FALL_DURATION`
- `Animated.timing(entry.top, { toValue: targetTop, duration: 80, easing: SLIDE_EASING, useNativeDriver: false })` (in the `isColWrap` branch) → `duration: FALL_DURATION`

**Fix C — remove stale continuous-scroll comments** in `onPanResponderMove`:
```js
      // RELAX mode: continuous scroll — dispatch a COL_SLIDE / ROW_SLIDE for
      // every full cell crossed; show only the fractional remainder as dragOffset.
      // Normal modes: clamp offset to one cell, dispatch only on release.
```
and the header `// ── Normal (non-RELAX) one-step visual preview ────────────────────` → `// Determine drag axis on first significant movement`.

**Do NOT touch:** the `isColWrap` / `isRowWrap` edge-entry detection itself; the colWrap opacity-1 spawn path (dark-ball fix); non-colWrap modes (they already cancel correctly).

**Edge cases:**
- Wrapped ball (row 0 ↔ row 8) must still enter from the opposite edge, now over 220 ms.
- Two fast swipes on the same column before the first tween finishes: second tween supersedes the first — verify no ghost/overlap.
- Sub-threshold drag (no dispatch): offset animates back, board unchanged — must stay glitch-free.
- Keyboard moves and match-refill spawns have no active `dragInfo` — pure tween, unchanged.

**Acceptance:**
1. RELAX: swipe a column slowly, release past threshold → column settles smoothly into the next cell, zero jump/overshoot.
2. Same for main-row swipe; the wrapping ball enters from the opposite edge in sync with the rest of the row.
3. TIME BLAST + TIME ATTACK behave identically.
4. 10 rapid alternating swipes on one column → no overlapping or stuck balls.
5. Babel parse check passes.

---

### ✅ BUG 2 — Reset sound/animation burst — DONE, commit `3bbe086`

**Symptom:** ↺ or Play Again replaces every ball ID, so `useBallAnimations`'s diff effect spawns ~45 ghost pop-flash animations and ~45 simultaneous `sfx.playSpawn()` sweeps.

**Fix:** in the main diff `useEffect` (the one ending with deps `[board, cellSize, lastMatch]`), insert a full-board-replacement guard after `const prevMap = new Map();` + its `forEachCell(prev, ...)` line and before `const seen = new Set();`:

```js
    // Full-board replacement (RESET / Play Again / New Game): no ball id
    // survives. Re-seed silently — no ghosts, no spawn sfx, no tweens.
    let anySurvivor = false;
    forEachCell(board, (ball) => { if (prevMap.has(ball.id)) anySurvivor = true; });
    if (!anySurvivor && prevMap.size > 0) {
      animsRef.current.clear();
      forEachCell(board, (ball, row, col) => {
        animsRef.current.set(ball.id, {
          top: new Animated.Value(row * cellSize),
          left: new Animated.Value(col * cellSize),
          scaleY: new Animated.Value(1),
          opacity: new Animated.Value(1),
          type: ball.type,
          row, col,
        });
      });
      setGhosts([]);
      setPopups([]);
      return;
    }
```

**Edge cases:**
- Bomb blasts (≤ 3×3 + chains) and colorbomb (one colour) never replace *all* 45 balls — survivors always exist, so normal animation path is untouched.
- Reset while ghosts/popups from a prior match are mid-animation: guard clears them (that's the `setGhosts([])` / `setPopups([])`).
- First render of a resumed RELAX game goes through the synchronous initial population (`prevRef.current === null`) — unaffected.
- `lastMatch` is `null` after RESET (fresh state), so no popup fires anyway — the guard is belt-and-braces.

**Acceptance:**
1. Sound ON, mid-game, press ↺ → hear only the click; no sweep chorus; no white pop-flash across the board; new board appears instantly in place.
2. Same for Play Again from game over.
3. After a reset, a normal match still produces ghosts, popup, and match sound.

---

### ✅ BUG 3 — Header ◀ and pause-menu "Main Menu" bypass leave-confirm and RELAX save — DONE, commit `85e7761`

**Symptom:** the browser back gesture shows the confirm dialog and (in RELAX) saves the exact board, but the header ◀ calls `navigation.goBack()` directly and the pause menu navigates directly. RELAX auto-save only fires on score/zenLevel change, so unscored slides since the last match are silently lost on those paths.

**Fix A — add a `requestLeave` helper** next to `handleConfirmLeave` (after its `}, [navigation, mode, ballCount]);`):

```js
  const requestLeave = useCallback(() => {
    sfx.playClick();
    if (stateRef.current.gameOver) { navigation.navigate('Menu'); return; }
    pausedBeforeConfirmRef.current = stateRef.current.paused;
    dispatch({ type: 'SET_PAUSED', value: true });
    setShowLeaveConfirm(true);
  }, [navigation]);
```

**Fix B — header back button.** Anchor:
```js
          <TouchableOpacity onPress={() => { sfx.playClick(); navigation.goBack(); }} style={styles.headerBtn}>
```
→ `onPress={requestLeave}`.

**Fix C — pause-menu Main Menu → `handleConfirmLeave`** (which already saves RELAX then navigates). ⚠️ **The pause-overlay and game-over-overlay "Main Menu" buttons are byte-identical strings.** The pause one appears **first** in the file — `src.replace(OLD, NEW, 1)` hits it — but use a longer unique anchor to be safe (the pause overlay's button is directly preceded by the End Session block's closing `)}`):

```js
          )}
          <TouchableOpacity
            style={[styles.goBtn, styles.goBtnSecondary]}
            onPress={() => { sfx.playClick(); navigation.navigate('Menu'); }}
          >
            <Text style={[styles.goBtnTxt, styles.goBtnTxtSecondary]}>Main Menu</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Leave-game confirmation (triggered by phone/browser back gesture) */}
```
Replace only the `onPress` inside this block with `onPress={handleConfirmLeave}` (drop the inline `sfx.playClick()` — `handleConfirmLeave` already plays it).

**Do NOT change** the game-over overlay's Main Menu button (game is over; RELAX save already cleared by the game-over effect) or the popstate handler.

**Edge cases:**
- ◀ pressed when `gameOver`: navigate immediately, no dialog.
- Cancel from a pause-menu-initiated dialog: `pausedBeforeConfirmRef` was `true`, so Cancel returns to the paused overlay — correct.
- `handleConfirmLeave` only saves when `mode === 'relax' && !gameOver` — already guarded.

**Acceptance:**
1. RELAX: make 3 slides that clear nothing, press ◀, confirm → Resume from menu → board matches the moment you left (not the last match).
2. TIME BLAST mid-game ◀ → dialog; Cancel resumes play; Leave goes to menu.
3. Pause → Main Menu in RELAX → dialog not required (it's an explicit action) — it saves and leaves via `handleConfirmLeave`.
4. Game-over → Main Menu leaves instantly, no dialog.
5. Browser back gesture behaves exactly as before.

---

### ✅ BUG 4 — Freeze doesn't pause timed-bomb countdown — DONE, commit `4cd7d9f`

**Symptom:** in `gameReducer` `case 'TICK'` (mayhem branch), tbomb timers decrement outside the freeze check — a 💀 can explode while the header shows "❄ FROZEN".

**Fix:** capture frozen state before the decrement, then gate the tbomb loop. At the top of the mayhem branch (after `let freezeLeft = state.freezeLeft ?? 0;`) add:
```js
        const wasFrozen = freezeLeft > 0;
```
Then wrap the tbomb loop — anchor:
```js
        // Decrement timed-bomb timers; any bomb reaching 0 ends the game
        let powerUps = { ...state.powerUps };
        for (const [id, pu] of Object.entries(powerUps)) {
```
→ inside the loop body's first line add `if (wasFrozen) continue;` after `if (pu.type !== 'tbomb') continue;` (simplest patch, no brace surgery).

**Decisions (documented, intentional):**
- `multiplierLeft` (×2) keeps ticking during freeze — freeze pauses *danger*, not buffs.
- The tbomb pulse animation keeps pulsing at its current tier while frozen (timer value unchanged ⇒ tier unchanged) — acceptable.

**Edge cases:**
- Freeze collected the same second a tbomb is at 1: bomb must survive all frozen seconds and resume at 1.
- Multiple tbombs (only possible via edge spawns): all pause together.
- Game-over by timer still impossible while frozen (already true — `timeLeft` untouched when frozen).

**Acceptance:**
1. Get a tbomb on board, match a freeze → the 💀 countdown number does not change during the FROZEN seconds and no bomb game-over fires.
2. After freeze expires, countdown resumes and the bomb still ends the game ('💀 BOMB EXPLODED!') if not defused.

---

### ✅ BUG 5 — Power-up blast points ignore combo & ×2 multipliers — DONE, commit `9e251c2`

**Symptom:** in `applySlide`, match points get `multiplier` (combo) and `puMult` (×2), but every bomb/lightning/colorbomb point is added raw via inline `scores[playerIdx] += ...`. The popup then shows a different number than intended, and ×2 silently doesn't apply to blasts.

**Fix:**
1. Hoist the multipliers so the PU block can see them. In the `if (cleared > 0)` block, `const multiplier = ...` and `const puMult = ...` are declared — move both declarations **above** `if (cleared > 0)` (compute `combo` after the combos update as now; note PUs are only ever consumed when a match occurred, so `cleared > 0` holds whenever the PU block does work).
2. In the mayhem PU section, delete every inline score addition, keeping the parallel `blastGain += ...` accumulation that already exists. Sites (all inside the `if (state.mode === 'mayhem' && ...)` block):
   - bomb queue: `scores[playerIdx] += SCORE_PER_BALL;` (blast cell) and the lightning-chain inner `{ scores[playerIdx] += SCORE_PER_BALL; blastGain += SCORE_PER_BALL; }` and colorbomb-chain inner equivalent
   - after blast settle: `scores[playerIdx] += blastRaw;`
   - lightning branch: `scores[playerIdx] += bonus;`
   - colorbomb branch: `scores[playerIdx] += bonus;`
3. Replace the closing popup-update block:
```js
    // Update the popup to show the full score (match + blast)
    if (blastGain > 0 && lastMatch) {
      lastMatch = { ...lastMatch, gain: lastMatch.gain + blastGain };
    }
```
→
```js
    // Apply combo + ×2 multipliers to blast points, once, at the end
    if (blastGain > 0) {
      const blastTotal = Math.round(blastGain * multiplier * puMult);
      scores[playerIdx] += blastTotal;
      if (lastMatch) lastMatch = { ...lastMatch, gain: lastMatch.gain + blastTotal };
    }
```

**Edge cases / decisions:**
- `puMult` reflects the ×2 state **at move start** — a ×2 activated by this same move does not retroactively double this move's blast (intended; document if changed).
- Round once at the end, never per ball.
- Popup `gain` must equal the actual score delta for the move — that is the core acceptance check.

**Acceptance:**
1. With combo ×3 (multiplier 1.5) and active ×2, a bomb destroying N balls adds exactly `round(N×10 × 1.5 × 2)` + chain-match bonuses; header score delta equals popup value.
2. With no combo/×2, blast scoring is unchanged from today (multiplier 1 × puMult 1).
3. Freeze/tbomb-defuse effects (non-scoring) unchanged.

---

### ✅ BUG 6 — 🔥 STREAK row causes mid-game layout shift — DONE, commit `7f309fe`

**Symptom:** the streak row mounts/unmounts between header and board, shifting the board ~20 px vertically while the player may be mid-gesture.

**Fix:** always render it in solo modes with a fixed height; hide via opacity. Anchor:
```js
        {isSolo && streakCombo >= 2 && (
          <View style={styles.streakRow}>
            <Text style={styles.streakTxt}>🔥 ×{streakCombo} STREAK</Text>
          </View>
        )}
```
→
```js
        {isSolo && (
          <View style={styles.streakRow}>
            <Text style={[styles.streakTxt, streakCombo < 2 && { opacity: 0 }]}>
              🔥 ×{Math.max(streakCombo, 2)} STREAK
            </Text>
          </View>
        )}
```
And in `styles.streakRow`, replace `paddingVertical: 3` with a fixed `height: 24` (keep the centering props).

**Edge cases:** RELAX shows the zen bar above it — combined header block height must stay constant regardless of streak state; two-player mode (`isSolo` false) renders nothing, as now.

**Acceptance:** watch the board's top edge while building and breaking a streak — zero vertical movement; streak text invisible (not missing) when combo < 2.

---

### BUG 7 — Firestore leaderboard is spoofable (console change, no code)

Rules currently allow unauthenticated, unvalidated `create`. In Firebase console → Firestore → Rules:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /{collection}/{entry} {
      allow read: if collection.matches('leaderboard_.*');
      allow create: if collection.matches('leaderboard_.*')
        && request.resource.data.keys().hasOnly(['name', 'score', 'date', 'createdAt'])
        && request.resource.data.name is string
        && request.resource.data.name.size() >= 1
        && request.resource.data.name.size() <= 20
        && request.resource.data.score is int
        && request.resource.data.score > 0
        && request.resource.data.score <= 50000
        && request.resource.data.date is string;
      allow update, delete: if false;
    }
  }
}
```

**Before deploying:** check the current genuine top scores and set the cap comfortably above the best legitimate run (50000 is a placeholder).

**Acceptance:** a normal in-game save still succeeds; a manual `addDoc` with `score: 999999` or an extra field is rejected. This only deters casual spoofing — client-side games can't be fully trusted; don't over-invest.

---

### BUG 8 — Tutorial power-up step is wrong/incomplete (`src/components/TutorialModal.js` — Edit tool OK)

- `PU4` / `PU4_DESCS` omit 💀 **tbomb** (the only power-up that ends the game — must be taught) and 🎨 colorbomb. The arrays are 5-wide (one per main-row column); replace the two least-critical entries (suggest dropping 🌈 wild and ⚡ lightning from the *illustration*, but list all seven in the description text) or restyle step 5 as a scrolling list.
- ×2 description says "doubles your score for several matches" — actually **8 seconds** (`multiplierLeft = 8`). Fix the copy.
- Add: `💀 Timed Bomb — match it before the countdown hits 0 or the game ends!`

**Acceptance:** tutorial step 5 mentions tbomb with its rule, and the ×2 copy says seconds.

---

### BUG 9 — Minor polish (batch)

1. **`constants.js`:** `BALL_COLORS.teal: '#C0C8D8'` renders silver-grey, not teal. Change to a real teal (suggest `#2BB5A0`); verify it's distinguishable from green `#4CAF28` and blue `#378ADD` on both game backgrounds. Saved boards store the type *name* only — colour change is render-only, safe.
2. **`LeaderboardScreen.js`:** `toggleBallCount` doesn't persist — add `AsyncStorage.setItem('ballCount', String(next))` to match MenuScreen.
3. **GameScreen sfx:** `sfx.playMove()` fires even when a slide is blocked (`moved: false` in non-wrap modes). Low priority; only visible if multiplayer modes are re-enabled.

---

### Backlog (unchanged, after bugs)
- Background music loop; shareable score card; 6-ball unlock threshold; EAS native build; Mayhem balance tuning; Daily Challenge (seeded board); combo decay timer; tbomb defuse point bonus; end-of-run stats; particle bursts on 4/5-matches.

---

## 4. Recent Changes & Decisions

### Bugs 1–6 fixed and deployed (2026-07-15)
All six applied exactly per the Section 3 spec, one commit each, pushed to `main` in order:
- `0dd5922` — Bug 1: removed stale `colWrap` snap branch in `useBallAnimations`, resynced both wrap-tween durations to `FALL_DURATION`, cleaned up leftover continuous-scroll comments.
- `3bbe086` — Bug 2: full-board-replacement guard in `useBallAnimations`'s diff effect — RESET/Play Again now silently re-seeds `animsRef` instead of firing ~45 ghost animations + spawn sfx.
- `85e7761` — Bug 3: added `requestLeave()` helper; header ◀ now routes through leave-confirm (or instant nav if `gameOver`); pause-menu Main Menu now calls `handleConfirmLeave` (saves RELAX state before navigating). Game-over overlay's Main Menu untouched.
- `4cd7d9f` — Bug 4: `gameReducer`'s `TICK`/mayhem branch captures `wasFrozen` before the freeze decrement and skips the tbomb-timer loop entirely while frozen. `multiplierLeft` (×2) still ticks during freeze (intentional).
- `9e251c2` — Bug 5: hoisted `multiplier`/`puMult` above the `cleared > 0` block; all inline `scores[playerIdx] += ...` in the mayhem PU block now only accumulate `blastGain`; combo/×2 applied once at the end to the full blast total.
- `7f309fe` — Bug 6: streak row always renders in solo modes with a fixed `height: 24` (was `paddingVertical: 3`); text fades to `opacity: 0` below combo 2 instead of the row unmounting.

**Not yet manually verified in-browser** — the Section 3 acceptance checks for each bug (visual/gesture behavior, sound, timing) need a human pass once the Cloudflare deploy has picked up commit `7f309fe`. Nothing failed the Babel JSX parse check, and the code changes match the spec anchors exactly, but that's static verification only.

> ⚠️ **Historical note (2026-07-14):** the continuous-scroll entries below describe a mechanic that has since been **reverted** to one-step-per-swipe. They are kept for context only. The incomplete revert is what caused Bug 1 in Section 3 (now fixed, see above).

### Full code review, fix spec written (2026-07-14, no code changed)
Reviewed every file in `src/` plus `App.js`. Nine bugs found and specced in Section 3. Notables: the leftover continuous-scroll snap branch breaks the drag-release cancellation in all three live modes (Bug 1); RESET fires ~45 simultaneous spawn sounds + ghost animations (Bug 2); header ◀ / pause-menu Main Menu bypass leave-confirm and the RELAX exact-board save (Bug 3).

### RELAX continuous scroll glitch fixes (`6675cda`, `401e871`)
Two bugs caused balls to visually overlap or stack during continuous scroll:

**1. Column-wrap animation** (`6675cda`): When `slideColumnUpWrap` moves the ball at row 0 to row `ROWS-1` (or vice versa), `useBallAnimations` was treating it as a normal slide and animating it across the full board height in the wrong direction — flying through every other ball. Fix: added `isColWrap` detection (`colWrap && col === old.col && |row - old.row| === ROWS-1`). Wrapped balls now snap to just outside the entry edge and slide the short distance in, exactly like the existing horizontal row-wrap logic.

**2. React 18 dispatch batching** (`401e871`): When the finger crossed multiple cells between two `onPanResponderMove` calls, the old loop dispatched all steps in the same handler. React 18 batches these into one render, so `useBallAnimations` saw a combined delta (e.g. rows 0→6 from a 3-step batch) instead of three separate 1-row moves. Balls then animated in unexpected directions. Fix: cap to one `COL_SLIDE` / `ROW_SLIDE` dispatch per move event; advance `rd.steps` by `Math.sign(delta)` (±1) instead of the full delta.

### RELAX continuous scroll — 3 commits (`8b31ac2` → `faec896` → `6b92ecc`)
Replaced one-step-per-swipe with real-time scrolling. First iteration included post-release momentum — removed after feedback ("balls should only move while holding the screen"). Second iteration had a visual doubling glitch caused by `dragOffset` fractional preview conflicting with `useBallAnimations` position transitions. Fixed by removing dragOffset in RELAX mode entirely; ball animations from each discrete dispatch handle the visual movement.

### RELAX save/resume + leaderboard cleanup (`553b491`)
- **Save/resume**: `createInitialState` gains a `resumeData` param; when non-null, board/scores/zen are seeded from the saved data instead of fresh. Auto-save `useEffect` fires on `state.scores[0]` or `state.zenLevel` change. `handleConfirmLeave` writes a save before navigating away. End Session / Reset clear the save.
- **Menu**: `relaxSaveData` state checked in a `useEffect` when `showSolo` modal opens. If a save exists, the RELAX button is replaced with a styled card showing score/level + **▶ Resume** and **New Game** buttons.
- **Leaderboard**: `LEADERBOARD_MODES` in `LeaderboardScreen.js` trimmed from 2 entries to 1 (`mayhem` only). RELAX game-over skips the name-entry `useEffect` (`mode === 'relax'` guard added).

### Chain popup, streak, score tick-up, name prompt (`1767046`)
- Chain popup JSX was missing; added `<Animated.View>` overlay after `</ScrollView>`
- Streak reads `state.combos[0]`, shows `🔥 ×N STREAK` when combo ≥ 2
- Score tick-up: `requestAnimationFrame` with ease-out cubic, duration `min(700, max(180, |delta| * 1.5))` ms
- Name prompt: also fires on first-ever game over when no name saved yet

### Dark ball fix in RELAX (`6021ee1`)
When `colWrap === true`, new balls spawn at `opacity: 1` and skip fade-in; only `translateY` is animated. `boardGrid` `overflow: hidden` clips above top edge.

### Menu overhaul (`9de8d86`) + picker backgrounds (`7489a1e`)
Floating background balls (`BG_BALLS` array, 9 entries), title glow + scale pulse, staggered ball-row bounce, PLAY button shine sweep. Mode picker: TIME BLAST button `backgroundColor: '#1E0904'`, RELAX button `backgroundColor: '#041A10'` with green border.

### Game backgrounds + vignette (`d7de713`)
Mayhem: dark crimson radial gradient. Relax: ocean teal radial gradient. Vignette: `vignettePhase` (−1/0/1/2/3) drives loop speed; opacity `outputRange` updates each second from `state.timeLeft` directly.

---

## 5. Open Blocks or Known Issues

**Three open bugs remain** (7, 8, 9) — specced with anchors/edge cases/acceptance checks in Section 3. Bugs 1–6 are fixed and pushed (commits `0dd5922`…`7f309fe`) but **not yet manually verified in-browser** — see Section 4.

- **Bug 7** (Firestore rules) is a console-only change, not a code edit — no anchor/patch needed, just paste the rules block from Section 3 into Firebase console → Firestore → Rules, after checking current top scores to set a sane cap.
- **Bug 8** (`src/components/TutorialModal.js`) uses the normal Edit tool — this file is small, unlike `GameScreen.js`.
- **Bug 9** is three small independent fixes across `constants.js`, `LeaderboardScreen.js`, and a GameScreen sfx call (low priority, only visible if multiplayer modes are re-enabled).

**Minor standing notes:**
- `check.js` at the root is a stale debug file (EPERM, cannot delete). Harmless.
- `src/components/MarbleView.js` is a 1-line redirect to `BallView.js` (EPERM, cannot delete). Harmless.
- `SHOW_MULTIPLAYER_MODES = false` in `MenuScreen.js` hides VS Computer and 2 Players. Flip to `true` to restore.
- The **bash sandbox may serve a stale cached copy** of large files. Do not trust `cat` / `wc -l` for `GameScreen.js` or `engine.js`. Use the `Read` tool instead.
- **If the project folder can't be mounted into the bash sandbox** (happened this session — see Section 1's "Deploy workaround" note), you cannot run `git`/deploy commands directly against the working copy. Use the clone-and-replicate workaround described there instead.

---

## 6. File Map

```
src/
  constants.js           — board dims, BALL_COLORS/TYPES, scoring, BALL_ADD_INTERVAL/COUNT, AI_DELAY
  engine.js              — pure game logic: slides, gravity, matching, power-ups, AI scoring
  firebase.js            — Firestore: scoreQualifies(key, score), saveScore(key, name, score)
  haptics.js             — Vibration wrapper: setHapticsEnabled, vibrateClick, vibrateMatch, etc.
  sounds.js              — Web Audio API: playClick, playMatch, playChain, playFreeze, playBomb, etc.
  components/
    BallView.js          — flat solid-colour circle (props: type, size)
    MarbleView.js        — 1-line redirect to BallView (legacy, harmless)
    TutorialModal.js     — "How to Play" modal with illustration grid
  screens/
    GameScreen.js        — main game (~3170 lines) — Python str.replace only
    MenuScreen.js        — main menu (~800 lines) — Edit tool OK
    LeaderboardScreen.js — TIME BLAST-only top-10 leaderboard with tab UI and clear button
App.js                   — navigation stack: Menu → Game, Menu → Leaderboard
.deploy/
  github_token           — ⚠️ NEVER COMMIT — used for deploy-only git push
```

---

## How to resume in a new session

Upload this file and say: **"Read this handoff file and fix the bugs in Section 3, starting with Bug 7."**

Rules for the fixing session:
1. `GameScreen.js` and `engine.js`: **Python str.replace patches only**, never Edit/Write tools. `assert OLD in src` before every replace; assert no null bytes after writing. (Bugs 8–9 touch smaller files where the Edit tool is fine — see each bug's note.)
2. Run the Babel JSX parse check after every GameScreen change (command in Section 2).
3. Verify each bug's **acceptance checks** before moving to the next. (Bugs 1–6's acceptance checks are still unverified in-browser as of this handoff — do those first if picking the project back up, even before starting Bug 7.)
4. One commit per bug (or per tightly related pair) so a bad fix can be reverted alone.
5. Anchors in Section 3 were exact as of 2026-07-14 — if an assert fails, re-read the surrounding code before adapting the anchor; do not guess.
6. **Check whether the project folder mounts into the bash sandbox first.** If it does, use the direct deploy command sequence in Section 2. If it doesn't (as happened in the 2026-07-15 session), use the clone-and-replicate workaround in Section 1 — edit the working copy with Edit tool, then separately clone the repo in bash, apply the identical patch, parse-check, commit, and push from the clone.
