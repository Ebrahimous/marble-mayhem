# Marblot

A marble-matching web game (React Native + Expo Web), inspired by *Lose Your Marbles*.
Live at https://marblot.pages.dev (the old address https://marble-mayhem.ebrhm.workers.dev still shows the same game, and saves without an account stay with the address they were made on)

It was called Marble Mayhem until 2026-12-29. The old web address, the GitHub repository, `package.json` and the Firebase project (`marblesmayhem`) keep the old name, and so does the mode `mayhem`: saved scores and the online leaderboard depend on it.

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

### Testing accounts

`npm run web` uses the real accounts. To test with the Firebase emulators on this computer instead, build, then run each in its own terminal:

```
firebase emulators:start --project marblesmayhem
$env:EMULATORS='true'; node tools/playtest-server.js dist 8775     # PowerShell
```

`localhost:8775` and `127.0.0.1:8775` count as two devices. After a change to `firestore.rules`: `firebase emulators:exec --project marblesmayhem "node tools/rules-check.js"`.

## Where things are

- `src/engine.js`: board rules (slides, matches, refills, AI). No React. `resolveMatchesRelax` plays the full-board modes round by round, with the power-ups inside it: each goes off with its own match.
- `src/game.js`: game state (`gameReducer`, `applySlide`). No React. Every game has five colours; RELAX adds a sixth from `SIXTH_COLOUR_LEVEL`. The `_5` and `-5` in saved keys and the leaderboard name are left from the old Easy and Hard.
- `src/daily.js`, `src/random.js`: the Daily Challenge: its seeded marbles, saving and the text to share. Its moves are in `game.js`; everything random in the rules must use `rand()`, or players get different boards.
- `src/paintings.js`: the rules of Paintings (cleared marbles become paint, three colours at a time; few moves earn a silver or gold frame; a finished picture can be painted again, and keeps its best frame), its saving, and the rooms of six pictures. Its moves are in `game.js`. `pictureOf(painting, n)` gives a picture: it differs per player.
- `src/themes.js`: the themed rooms: their pictures, colours, length and goals. A new theme goes before `mixed` in `THEMES` with its own `seed`, and never changes once it is live (`tests/themes.test.js`).
- `src/pictures.js`: the pictures of the rooms from before the themes, and of the theme `mixed`, composed from their number. Painted pictures must never change: `tests/pictures.test.js` guards them.
- `src/combo.js`: the timed combo: what it pays, when it bursts, how long it waits. Tune its numbers there.
- `src/clock.js`: the seconds of the timed modes; a pause keeps the part of the second that was left.
- `src/backButton.js`: the phone's Back button. Everything that Back should close uses `useBackButton`; nothing else may touch the browser history.
- `src/bestCombo.js`: the longest combo of RELAX, saved on the device.
- `src/playback.js`: timing for playing a chain back step by step. The reducer's result is already final; this only affects drawing.
- `src/look.js`: colours, fonts and the layout of the new design; `docs/art/style-guide.md` explains them.
- `src/install.js`: who sees the steps for adding the game to the Home Screen (iPhone and iPad, where no website can install itself). In that app Google's sign-in window cannot report back, so the account screen hides the button there.
- `src/board/spill.js`: the paint puddles of the menu, and the flood when a mode opens (timed in `MenuScreen.js`).
- `src/board/title.js`: the name of the game on the menu, drawn as paths with a real marble for the "o", and the timing of its opening (played by `playOpening` in `MenuScreen.js`).
- `src/board/`: the marbles of RELAX, TIME BLAST, Daily, Paintings and TIME ATTACK, on one WebGL canvas. `scene.js` knows where every marble is, `looks.js` draws the board and the paint behind it (the look called Spill, the only one since 2027-01-02), `effects.js` draws what each power-up does, `painter.js` and `marbleShader.js` put them on the canvas.
- `src/components/PlayBoard.js`: that canvas with the score, buttons and touch controls.
- `src/screens/GameScreen.js`: the game screen, timers, keyboard and saving. `src/useChainPlayback.js` plays a move step by step; `src/components/GameScreens.js` is pause, leave and game over. The old board (`BoardWithControls`, `useBallAnimations`) is only for the hidden modes.
- `src/screens/PaintingsScreen.js`: Paintings: gallery, easel and finished picture. `src/components/Easel.js` is the picture above the marbles, with its counters beside it, `Jar.js` the paint jar, `Picture.js` draws one picture, `Framed.js` its ink, silver or gold frame (`moulding.js` shapes and lights the metal), `Collection.js` is the page with every finished picture.
- `src/screens/MenuScreen.js`, `SettingsScreen.js`, `LeaderboardScreen.js`: the other screens, made of the parts in `src/components/ui.js`. `src/board/still.js` draws their marbles.
- `src/components/TutorialModal.js`, `src/lessons.js`: "How to play"; a board plays each lesson with the real rules.
- `src/components/Practice.js`: the guided first game, shown once before a player's first game and from "How to play". Its steps are `PRACTICE` in `src/lessons.js`; `tests/practice.test.js` checks that each does what its words say. It draws through the `guide` of `PlayBoard`, and saves nothing.
- `src/components/CrashScreen.js`: what players see instead of an empty page when the game breaks.
- `src/sounds.js`: every sound, all through one volume and limiter.
- `tools/icon/make.js`: draws the app icons and the picture of a shared link (`public/share.png`).
- `public/index.html`: the page itself, with the words and picture of a shared link; Expo fills in the title and the code.
- `src/boards.js`: the leaderboards (finished rooms of Paintings, Timed scores, Relax levels, and today's Daily, which is not shown at the moment): names, ranking, what counts. Raise `SEASON` when the scoring changes: it starts empty boards (`PAINT_SEASON` for Paintings; raise it together with `ROUND` in `src/paintings.js`, which starts everybody's paintings again). `src/useLeaderboard.js` decides when to ask for a name and when to save; `src/firebase.js` talks to Firestore.
- `src/account.js`: the optional account (email and password, or Google) that copies a player's progress to the server and back; the game itself only ever uses the save on the device. `src/progress.js` has what is kept and which save wins; `src/screens/AccountScreen.js` is its screen, opened from Settings and offered once after the first finished room of Paintings. A new kind of save that an account should keep goes into `KEYS` there and into `firestore.rules`.
- `src/stats.js`: a note without a name for each finished picture, to balance the frames. Only the live addresses send it. `node tools/frames-report.js` reads the notes and says which limits fit (`goalOf` in `src/themes.js`).
- `src/names.js`: the offensive names the leaderboard refuses and hides (English and Arabic). Add words there.
- `firestore.rules`: a copy of the database rules. The real ones live in the Firebase console: the owner must paste changes there.
- `public/sw.js`: service worker. It caches the manifest and game code but never the HTML page, so the game does not open offline yet.

Mode names in code: TIME BLAST = `mayhem` (players see "Timed"), RELAX = `relax`, TIME ATTACK = `solo-time` (not in the menu at the moment), Daily = `daily` (not in the menu at the moment), Paintings = `paint`.
The menu shows the modes of `MODES` in `MenuScreen.js`. To bring the Daily back: add it there, to the tabs of `LeaderboardScreen.js` and to `MODES` in `src/lessons.js`.
VS Computer and 2 Players are hidden by `SHOW_MULTIPLAYER_MODES` in `MenuScreen.js`.

In `scene.js` a marble has a cell and one offset from it. Swipes, falls and fingers must all go through that offset, or marbles visibly jump; `tests/scene.test.js` checks this.

## Open work

Full details and acceptance checks are in `docs/HANDOFF-2026-07.md`, section 3. Its editing and deploy workarounds are out of date; this file wins.

Bugs 1-6 and 10-20 are fixed and were play-tested on 2026-12-28 on a local build. Sound and the feel on a real phone are unchecked.

Older items:

1. Bug 7: the rules stop impossible scores, but a believable fake still gets in. That needs a server that checks games.
2. Expo 54 is paired with React Native 0.76.5, an older version than it expects. The web build works; fix before any phone app.
3. Make the game open offline: `public/sw.js` must save the HTML page, icons and first-visit game code, and store only successful responses.
