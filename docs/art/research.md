# Art research

Checked 28 December 2026. **[seen]** = I looked at real screenshots or video. **[read]** = text only.
Player comments come from Apple's public US review feed: about 450 to 500 recent reviews per game, found by keyword, so counts are rough.

## What the best ones share

- **One idea you can name.** Threes: [cards with tiny faces](https://apps.apple.com/us/app/id779157948). Metaballs: [soft blobs that melt together](https://apps.apple.com/us/app/id6761600536). I Love Hue: [only colour](https://apps.apple.com/us/app/id1081075274). [seen]
- **A quiet background.** Those three, [Holedown](https://apps.apple.com/us/app/id1297270249) and [finity.](https://apps.apple.com/us/app/finity/id1071698434) use flat or near-flat colour behind the pieces. [seen]
- **Large pieces and close-up material.** Metaballs fills the screen with two or three shiny shapes on plain grey. It looks modern with no scenery at all. [seen]
- **Colour plus a calm mark.** finity. puts one small, tone-on-tone shape on each tile. [seen] Two Dots has [symbols you can switch on](https://accessible.games/accessible-player-experiences/access-patterns/distinguish-this-from-that/). [read]
- **Taking things away.** The Threes makers tried monsters, obstacles and flashy symbols, then [dropped them](https://gamedeveloper.com/design/-i-threes-i-co-creator-wohlwend-on-the-value-of-minimalist-game-design). [read]

Awards, from Apple's pages: [2026](https://www.apple.com/newsroom/2026/06/apple-reveals-winners-of-the-2026-apple-design-awards/) BALL x PIT and Metaballs were **finalists**, Delight and Fun. [2025](https://developer.apple.com/design/awards/2025/) puffies. was a finalist, Inclusivity. [2024](https://developer.apple.com/design/awards/2024/) finity. was a finalist, Interaction.
[BALL x PIT](https://apps.apple.com/us/app/id6738703497) and [puffies.](https://apps.apple.com/us/app/id1659992476) are detailed and busy, so they are not models for our look. [seen]

## What is overused [seen]

- **Small plastic balls on a winding path, in a jungle or toy world:** [Marble Master](https://apps.apple.com/us/app/id1573755134), [Woka Woka](https://apps.apple.com/us/app/id1081008476).
- **Trays, conveyors and thick blue banners:** [Marble Sort](https://apps.apple.com/us/app/id6754558455), [Beads Out](https://apps.apple.com/us/app/id6745879781), [Marble Match](https://apps.apple.com/us/app/id6503286309).
- **Balls in tubes on a dark screen:** [Ball Sort](https://apps.apple.com/us/app/id1494648714).
- **Glossy bubbles with a stamped symbol, plus a mascot:** [Panda Pop](https://apps.apple.com/us/app/id700970012), [Dream Blast](https://apps.apple.com/us/app/id1432579280).
- **Faces, candy, crowns, bevelled blocks:** [Fruit Merge](https://apps.apple.com/us/app/id6471572249), [Candy Crush](https://apps.apple.com/us/app/id553834731), [Royal Match](https://apps.apple.com/us/app/id1482155847), [Block Blast](https://apps.apple.com/us/app/id1617391485).
- **Watch this one:** [Marble Slide](https://apps.apple.com/us/app/id6849704214), released 22 December 2026, has clear glass marbles with a white swirl in a wooden tray on dark blue. Clear glass with a swirl is no longer enough to be ours.

## What players say [read]

- **Similar colours lose players.** After [Beads Out](https://apps.apple.com/us/app/id6745879781) changed its look, at least 15 reviews disliked it. Many could no longer tell colours apart.
- **Marks that spin cannot be read.** About 8 [Marble Master](https://apps.apple.com/us/app/id1573755134) reviews ask for colour-blind help. One says its symbols never stop spinning.
- **Clutter ruins calm games.** Many [Two Dots](https://apps.apple.com/us/app/id880178264) reviews miss its simple look, though most blame pop-ups.
- **Strong effects tire people.** Some [Block Blast](https://apps.apple.com/us/app/id1617391485) reviews dislike the flashes and shaking. A [Puzzle Dazzle review](https://www.gamegrin.com/reviews/puzzle-dazzle-review) found it too bright, with distracting backgrounds.
- **Calm colour is loved.** Nearly half of the [I Love Hue](https://apps.apple.com/us/app/id1081075274) reviews use words like calm, relaxing or soothing.

## Outside games

- Solid glass looks [darker where it is thick and lighter where it is thin](https://www.mdpi.com/2076-0752/8/1/15/htm). [read] In [Heike Brachlow's work](https://www.heikebrachlow.com/colour) this gives one colour many tones, with no pattern. [seen]
- Glass needs [bright edges on a dark background and dark edges on a light one](https://sekonic.com/classroom/whiteline-and-blackline-lighting/). [read] One marble image will not suit both.
- See-through [toy blocks on plain white](https://www.red-dot.org/project/twipea-7209-7206) and [matching balls in soft window light](https://elements.envato.com/jumping-marbles-loop-3d-animation-R3LVPMU) look fresh through light, not decoration. [seen, still images]

## The original: Lose Your Marbles (1997)

Studied from the owner's copy. Nothing from it is in this repo.

**Why the splash works.** The camera is low and close, so the front marbles are about 200 px wide on a 640 px screen. They almost touch. Each has one bold shape, one hot highlight, and small reflections of its neighbours. The ground is plain grey. Tones run from near black to near white inside every marble.

**What survives at 71 px.** I shrank four splash marbles to 71 px. The bold shape, highlight and dark-to-light range stay clear. Neighbour reflections shrink to one or two soft spots of colour, so ours should be simple tints, not tiny pictures. At a quarter of that size, only the main colour and biggest shape remain.

**What should go.** Hard computer-made chrome, harsh black shadows, speckled colour, camouflage-like blotches, realistic dirt, grass and wood, and the flame-coloured title.

**Marble sheet: 5 marbles, 15 frames each, confirmed.** In play they are only about 28 px wide. The highlight stays still while the pattern rolls. Brightness runs from 0 (black) to 100 (white):

| Marble | Average | Range while rolling | Darkest to lightest areas |
|---|---|---|---|
| Red/blue | 44 | 42-46 | 18-53 |
| Green | 53 | 41-71 | 28-78 |
| Black/white | 54 | 38-62 | 3-98 |
| Blue/white | 60 | 50-68 | 18-93 |
| Orange | 65 | 63-66 | 31-87 |

So the averages differ less than they seem to: green and black/white are nearly equal. Contrast separates those two. Rolling also makes green jump by 30. Our current colours: purple 44, **red 53, blue 56**, green 64, amber 72, "teal" 80. Red and blue are almost the same brightness.

**Boards.** All five mark the match row with two rough horizontal lines. Two of the five also close the ends.

**Sounds.** The three line-up sounds do lengthen: 30, 62 and 85 ms for 3, 4 and 5. They do not get louder (average level -8.0, -8.5 and -9.4 dB). I measured them but cannot hear them.

## The gap we can own

**Big, calm marbles that nearly touch, share one light, and carry a soft tint of the marbles beside them, so the board looks like one living object.**

None of the games above does this in the screenshots I saw.

## Five rules

1. **Marbles first.** Fill the width, nearly touching, on one plain surface. *Evidence: the splash, Metaballs.*
2. **Brightness separates colours too.** Aim for steps of about 8 or more between all six, and test in grey. *Evidence: the table, Beads Out.*
3. **One bold shape per marble, close to its own colour.** It must read at 71 px. If marbles roll, brightness should stay within about 5. *Evidence: the shrink test, finity., green's jump of 30.*
4. **One light for everything.** The highlight stays still, even if the marble rolls. Neighbours add a soft tint only. Edges are made for a light or a dark surface. *Evidence: the marble sheet, the splash, glass photography.*
5. **Quiet until something happens.** Two confident lines mark the match row. Flash and shake are saved for big moments. *Evidence: the original boards, Two Dots, Block Blast.*

The numbers in rules 2 and 3 are my starting targets, to be tested in step 2.
