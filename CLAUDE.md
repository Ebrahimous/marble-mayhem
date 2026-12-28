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
```

There are no automated tests yet. For play-testing, use the `playtester` agent with the server above; it blocks the online leaderboard.

## Where things are

- `src/engine.js`: board rules (slides, matches, refills, AI). No React.
- `src/screens/GameScreen.js`: game state (`gameReducer`, `applySlide`), animation (`useBallAnimations`), touch controls and the game screen.
- `src/screens/MenuScreen.js`, `LeaderboardScreen.js`: menu and leaderboard.
- `src/components/TutorialModal.js`: "How to Play".
- `src/firebase.js`: leaderboard storage (Firestore). Its rules live in the Firebase console, not in this repo.
- `public/sw.js`: service worker. It caches the manifest and game code but never the HTML page, so the game does not open offline yet.

Mode names in code: TIME BLAST = `mayhem`, RELAX = `relax`, TIME ATTACK = `solo-time` (not in the menu at the moment).
VS Computer and 2 Players are hidden by `SHOW_MULTIPLAYER_MODES` in `MenuScreen.js`.

On release of a swipe, the board tween and `dragOffset` must keep the same duration and easing (`FALL_DURATION`, `SLIDE_EASING`), or marbles visibly jump.

## Open work

Full details and acceptance checks are in `docs/HANDOFF-2026-07.md`, section 3. Its editing and deploy workarounds are out of date; this file wins.

Bugs 1-6 and 10-16 are fixed and were play-tested on 2026-12-28 on a local build. Sound and the feel on a real phone are unchecked.

Small things found while play-testing:

- Bug 17: the "x2" label on the bonus bar is never visible (`multBarOuter` clips it). Unclipped where it is, it would cover the time, so it needs a new place.
- Bug 18: after a reset, the first bomb can miss its ring, sound and vibration, and defusing can miss its sound. The "last seen" refs in `GameScreen.js` are not cleared when the reducer's counters restart.
- Bug 19: swiping the same column again within about 200 ms makes it snap by up to 21 px. It settles correctly.

Older items:

1. Bug 7: leaderboard accepts fake scores (rules change in the Firebase console).
2. Bug 8: tutorial leaves out the timed bomb and colour bomb, and describes x2 wrongly.
3. Bug 9: "teal" marble looks grey, leaderboard difficulty is not remembered, move sound plays on blocked moves (hidden multiplayer modes only).
4. Expo 54 is paired with React Native 0.76.5, an older version than it expects. The web build works; fix before any phone app.
5. Make the game open offline: `public/sw.js` must save the HTML page, icons and first-visit game code, and store only successful responses.
