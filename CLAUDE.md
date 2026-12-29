# Marble Mayhem

A marble-matching web game (React Native + Expo Web), inspired by *Lose Your Marbles*.
Live at https://marble-mayhem.ebrhm.workers.dev

## Rules

- **Pushing to `main` updates the live game** (Cloudflare builds it automatically). Work on a branch and ask the owner before pushing to `main`.
- **Never commit or print `.deploy/github_token`.** `.deploy/` is gitignored; keep it that way.
- Files have been cut off mid-line by past tools (it broke `public/sw.js` on the live site). After every edit, look at the diff for unexpected removals and run the checks below.
- Do not bring back continuous scrolling in RELAX. It was tried and reverted: one swipe moves one step.
- Do not save test scores: local builds use the real online leaderboard.
- One commit per fix, so a bad one can be undone alone.

## Commands

```
npm install                          # .npmrc sets legacy-peer-deps, which is needed
npm run web                          # run locally
node --check public/sw.js            # check the service worker
npx expo export --platform web       # test build, goes to dist/ (gitignored)
node tools/playtest-server.js        # serve that build safely at http://localhost:8770
node tools/perf.js                   # measure frame times on that copy, at a 4x slower processor
```

`npm test` checks the rules: it replays thousands of seeded games against the old code (13b8ecc), and checks the chain steps and the combo. Scores are compared only in the hidden modes, because the timed combo changed scoring in the others. TIME BLAST is no longer compared: its power-ups follow new rules, which `tests/powerups.test.js` checks. If the rules change on purpose, update or retire the comparison. For play-testing, use the `playtester` agent with the server above; it blocks the online leaderboard.

## Where things are

- `src/engine.js`: board rules (slides, matches, refills, AI). No React. `resolveMatchesRelax` plays the full-board modes round by round, with the power-ups inside it: each goes off with its own match.
- `src/game.js`: game state (`gameReducer`, `applySlide`). No React.
- `src/combo.js`: the timed combo: what it pays, when it bursts, how long it waits. Tune its numbers there.
- `src/playback.js`: timing for playing a chain back step by step. The reducer's result is already final; this only affects drawing.
- `src/look.js`: colours, fonts and the layout of the new design; `docs/art/style-guide.md` explains them.
- `src/settings.js`: the saved choices: board look (Spill or The big one), power-up style, stronger shapes.
- `src/board/`: the marbles of RELAX, TIME BLAST and TIME ATTACK, on one WebGL canvas. `scene.js` knows where every marble is, `looks.js` draws the two looks, `effects.js` draws what each power-up does, `painter.js` and `marbleShader.js` put them on the canvas.
- `src/components/PlayBoard.js`: that canvas with the score, buttons and touch controls.
- `src/screens/GameScreen.js`: the game screen, timers, keyboard, chain playback (`useChainPlayback`) and pop-ups. The old board (`BoardWithControls`, `useBallAnimations`) is only for the hidden modes.
- `src/screens/MenuScreen.js`, `LeaderboardScreen.js`: menu and leaderboard.
- `src/components/TutorialModal.js`: "How to Play".
- `src/firebase.js`: leaderboard storage (Firestore). Its rules live in the Firebase console, not in this repo.
- `public/sw.js`: service worker. It caches the manifest and game code but never the HTML page, so the game does not open offline yet.

Mode names in code: TIME BLAST = `mayhem`, RELAX = `relax`, TIME ATTACK = `solo-time` (not in the menu at the moment).
VS Computer and 2 Players are hidden by `SHOW_MULTIPLAYER_MODES` in `MenuScreen.js`.

In `scene.js` a marble has a cell and one offset from it. Swipes, falls and fingers must all go through that offset, or marbles visibly jump; `tests/scene.test.js` checks this.

## Open work

Full details and acceptance checks are in `docs/HANDOFF-2026-07.md`, section 3. Its editing and deploy workarounds are out of date; this file wins.

Bugs 1-6 and 10-20 are fixed and were play-tested on 2026-12-28 on a local build. Sound and the feel on a real phone are unchecked.

Older items:

1. Bug 7: leaderboard accepts fake scores (rules change in the Firebase console).
2. Bug 8: tutorial leaves out the timed bomb and colour bomb, and describes x2 wrongly.
3. Bug 9: "teal" marble looks grey, leaderboard difficulty is not remembered, move sound plays on blocked moves (hidden multiplayer modes only).
4. Expo 54 is paired with React Native 0.76.5, an older version than it expects. The web build works; fix before any phone app.
5. Make the game open offline: `public/sw.js` must save the HTML page, icons and first-visit game code, and store only successful responses.
