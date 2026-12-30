# Marblot

A modern remake inspired by the Windows 98 game *Lose Your Marbles*, built with React Native and Expo. It runs in the browser on phones and computers.

**Play it:** https://marble-mayhem.ebrhm.workers.dev

## How to play

- Swipe a column up or down, or swipe the golden middle row left or right. On a keyboard, left and right pick a column, up and down slide it, and Space slides the golden row.
- Line up 3 or more marbles of the same colour in the golden row to clear them.
- Longer matches, chain reactions and combos score more.

| Mode | What it is |
|---|---|
| Time Blast | 60 seconds, with power-ups and an online leaderboard |
| Relax | No timer; your game is saved so you can come back to it, and your level goes on a leaderboard |

Marbles come in 5 colours. In Relax a sixth joins at level 10.

## Run it on your computer

Install [Node.js](https://nodejs.org) (the LTS version), then in this folder:

```
npm install
npm run web
```

## Publishing

Pushing to the `main` branch on GitHub updates the live game automatically.

Notes for working on the code are in [CLAUDE.md](CLAUDE.md).
