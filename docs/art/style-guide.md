# Style guide

See it live: `docs/art/style-guide.html`. Code to port: `tools/art/marble.js` (marbles and power-ups) and `tools/art/guide.js` (`grid`, `LOOKS`, `FLOOD`, `bigR`, timings). Sizes are CSS px. `p` is the size of one cell.

## 1. Choices

| Owner's choices | |
|---|---|
| Marble | New rolling Wet enamel. Rolls exactly with the finger. One swipe = one step. |
| Board look | Spill only, for everybody (2027-01-02). The big one and the choice in Settings are gone; what this guide still says about The big one is history. |
| Shared screens | Spill's menu for both. All other screens follow it. |
| Power-ups | Symbol. The owner dropped Shape and Surface on 2026-12-29. |

| Defaults, easy to change | Why |
|---|---|
| First board look: **Spill** | It matches the menu, so the first tap feels like one game. |
| Power-ups: **Symbol** | Known symbols need no learning. |
| No "Stronger shapes" (2027-01-02) | All testers preferred the normal marble. Its colours in section 2 are history. |
| App icon: **marble in a blot** | It shows the name, in the menu's paint. |
| One display font: **Dela Gothic One**, also in The big one and in the numbers inside marbles | One voice in every screen. 0 KB extra; keeping Bagel Fat One would add 17 KB. |
| Sixth colour: **ice** | The owner was told and has not objected. |

## 2. Colours

| Marble | Main | Shape | Flat (pools, flashes) | Shape when "Stronger shapes" is on |
|---|---|---|---|---|
| Red: winding band | `#BE0F06` | `#E43E26` | `#FF8B74` | `#FF8570` |
| Blue: waves | `#0F6BF0` | `#54A2FF` | `#8FC3FF` | `#7CBBFF` |
| Green: round spots | `#0AA150` | `#44D183` | `#8ADFA9` | `#80E3AC` |
| Amber: quarters | `#FFB31F` | `#FFD84A` | `#FFD361` | `#FFEFA6` |
| Purple: triangles | `#3C0A86` | `#6529BE` | `#B99CF2` | `#8650D8` |
| Ice: crossing bands | `#F6FFFF` | `#A3E4EF` | `#BDEDF3` | `#4FB3C8` |

| Surface | Colour |
|---|---|
| Ink: text, icons, lines | `#1E1A1C` |
| Small notes | `#5C5659` |
| Paper: Spill, menu, all shared screens | `#F6F1E8` |
| Blush: The big one | `#F1D8CD` |
| Row strip in The big one | `#FFF9F4` |
| Track behind a bar or ring | ink at 16% |
| Warning, last 10 seconds: time text and ring. In The big one the whole ring track is this at 35%, and the time grows from 16 to 22 px (18 below 700 high) instead of turning red. | `#BE0F06` |

**Light:** one soft light from the upper left, towards the viewer: `(-0.40, -0.50, 0.77)`. The white window shine and the shadow never roll. Shadow: right 0.14 r, down 0.20 r, spread 1.26 r, brown-black `rgba(52,34,30)`, 62% in the middle to 0%. Marble radius is 0.4775 `p`; one cell is a third of a turn.

## 3. One layout for both looks

They can share it. The board, marble size and buttons are identical, so switching never moves anything the player touches.

```
top, bottom = safe-area insets            bar  = max(4, bottom - 16)
over  = top + 76 + 3 + 44 + bar
p     = floor(min(76, (min(W, 480) - 35) / 5, (H - over) / 9))
slack = max(0, H - over - 9p)
boardX = (W - 5p) / 2                     boardY = top + 76 + floor(slack * 0.75)
buttonsY = min(H - bar - 44, boardY + 9p + 16)
```

| Screen | p | Board top to bottom | Buttons | Big marble radius, rest to cap | Its lowest ink |
|---|---|---|---|---|---|
| 390 x 844 (insets 47, 34) | 71 | 135-774 | 782 | 149 to 343 | 134 |
| 360 x 640 | 57 | 76-589 | 592 | 119 to 274 | 75 |
| 443 x 647 | 57 | 81-594 | 599 | 122 to 281 | 80 |
| 657 x 816 | 76 | 79-763 | 768 | 121 to 278 | 78 |
| 1280 x 800 | 74 | 81-747 | 752 | 122 to 281 | 80 |

- Bottom bar, both looks: Back, Restart (not in Relax), status, Pause. The status is centred: one line of 17 px bold (16 below 700 high), and the combo's time bar under it (section 6). Everything the player is told about a combo is there, in the same place in both looks.
- Without a combo the status shows `x2 6`, or nothing. With one it shows `Combo 5`, or `Combo 5 · x2 6`. Freeze goes beside the time, where it acts: `Frozen 4` replaces "Time left", and in The big one the time reads `0:42 frozen`.
- Text and buttons stay in a centred column: 450 px for the game, 480 px for Settings. Pools, lines and strips go to the screen edges.
- Size with `dvh`. Recalculate when the window changes.
- A marble is never bigger than its distance to the top or bottom edge of the board, so marbles that wrap round shrink away instead of being cut.

## 4. Fonts and sizes

| Use | Font | Size |
|---|---|---|
| Title | Drawn from Dela Gothic One (`src/board/title.js`) | 78 (68 below 708 high or 390 wide; 46 below 610 high), and never wider than the screen less 40 |
| Mode names | Dela | 35 (29) |
| Score and time in Spill | Dela | 35 |
| Score in The big one | Dela | half the header, at most 40 |
| "Combo 3", "+30" in the row | Dela | 0.72 `p`; "+60" 0.95 `p`; "+100" 1.06 `p`. All shrink to fit the matched marbles |
| Page headings | Dela | 26 |
| Row names, buttons | Familjen Grotesk 700 | 16-17 |
| Notes | Familjen 400 | 14 at least |
| Inputs | Familjen 400 | 16 at least |

Dela 8.8 KB + Familjen 12.4 KB = 21 KB. Both are free (SIL Open Font License; keep the licence files). The files hold basic Latin letters only, so player names in other scripts use the system font.

**Icons:** 24 x 24 grid, 2.8 line, round ends, solid where possible, ink only, no emoji. Tap area 44 x 44. Always an accessible name.

## 5. The two boards

| | Spill | The big one |
|---|---|---|
| Ground | Paper | Blush |
| Match row | Two ink lines, 3 px, full width | One light strip, `p` high, full width, no lines |
| Score, time | Top left, top right | Inside the big marble, centred; time 16 px bold below |
| Time left | Text | Text, and a ring 8 px thick, 9 px outside the marble |
| Relax | Level and a bar 120 x 10 | "Level 4" and the ring |
| Daily | Moves left, large, instead of the time. No combo bar | "12 moves left" and the ring |
| On a match | Flat colour spreads over more of the screen, and stays | Matched marbles become beads and run into the big one, which takes their colour, turns, grows, and stays grown |

**Text on the big marble.** Score and time never move or hide. White on red, blue, green and purple; ink on amber and ice. Green is 32% deeper here so that white reads on it. Lowest contrast measured: 4.7 to 1. The big marble's lowest point stays at `h = boardY - 14`; it grows up and sideways only, behind the board, and the ring ends 1 px above the board.

## 6. Combo and burst

One word for players: **Combo**. Never "Chain" or "Streak". The rules and the numbers to tune live in `src/combo.js`; this section only draws them. `N = BURST_EVERY` (8 now), `s` = matches since the last burst (1 to N). Write the drawing with `N`, never with 8.

`f(s) = min(1, (s - 1) / (N - 2))`: 0 at the first match, 1 one step before the burst.

**Time left.** A bar under the word: 170 x 6 px (142 below 700 high), 3 px radius, ink on the track colour. Full while marbles move, then it drains evenly over `comboWindow`. A match fills it at once. No colour change and no blinking. The ring in The big one is only ever the game timer.

| Moment | Status words |
|---|---|
| First match | `Combo` |
| 2 and up | `Combo 5` |
| Last two steps before a burst | `Combo 6, 2 to go`, `Combo 7, 1 to go` |
| Burst, from 200 to 1400 ms, or until the next match | `Burst!` (the row shows what it paid). In Timed `Burst! +10 seconds`, and `+10 seconds` under the time in Spill |
| Combo over, 1200 ms, no bar | `Combo 5  +161` (nothing after a combo of 1) |

**Steps. Both looks hold; nothing shrinks while the combo lives.**

| | Spill | The big one |
|---|---|---|
| Size at step `s` | Flood radius `full x (0.34 + 0.54 f)`. `full` = from the row centre to the farthest corner. | `r = r0 (1.12 + 1.18 f^1.3)`, `r0 = round(88 + h/2)`. Largest: 2.3 `r0`. |
| Colour | Newest match: inner 78% of the radius, 100% for 80 ms, then 70% within 200 ms. Match before: the rest, 42%. Never more than two colours. | The newest match's colour, on the marble only |
| Moves | 340 ms, ease-out cubic. Starts at the matched marbles, centres in 500 ms. | 200 ms from the end of the pop, turning 63 degrees |
| How far to go | The paper that is left | One small marble per match rests inside the lower edge, left and right in turn: radius 0.11 `p` (6 to 8 px), 1.5 px white rim, first one 16 px from the score, then at most 26 px apart. A match of 4 leaves one 1.3 times as big, a 5 one 1.6 times. |
| Last two steps | The edge breathes 1.2%, once in 900 ms | The marble breathes 0.8%, once in 900 ms |

At 70% the flood is stronger than the 55% first approved, to look like paint; the marbles stay clearly brighter than it.

**Matches of 3, 4 and 5.** Every match adds 1 to the combo; size changes only the moment. 0 = the pop. These effects run on their own clock, not scaled by `k`, and sit behind the board marbles. (The matched marbles' own beads in The big one still run over the board at 36%.) Colours are the flat colours; drops are the matched colour with a 3 px white rim, so they show on paper and on the flood.

| | 3 | 4 | 5 |
|---|---|---|---|
| Row label | `+30` first, then `Combo 3` | `+60`, always | `+100`, always |
| Label look | 0.72 `p`, ink with a 6 px white outline | 0.95 `p`, ink with a 6 px white outline | 1.06 `p`, same outline |
| Pop | All together, 90 k | All together, 90 k | Middle first, next two at 25 k, outer two at 50 k; each takes 40 k. Total still 90 k. |
| Row, both looks | Spill: nothing. The big one: the three emptied cells take the colour and fade in 500 ms. | The whole row, screen edge to edge, at 100% for 140 ms, gone at 450 ms | A wave, 1.7 `p` high, runs from the middle to both screen edges in 300 ms, with an 18 px white front and 6 px white edges above and below. From 330 ms it narrows to the row and fades, gone at 620 ms. |
| Spill, drops | none | 8, radius 8-14 px, 1.2-2.6 cells, 30-480 ms | 16, radius 10-18 px, 1.6-4.2 cells, 30-590 ms |
| The big one, small marbles in the matched colour | none | 8, radius 0.13-0.17 `p`, same path | 16, radius 0.16-0.21 `p`, same path |
| The big one, overshoot | 2% | 4% | 6% |
| Buzz, ms (Android) | `30` | `45` | `[30, 40, 90]` |
| Shake | none | none | none |

Drop sizes are for `p` = 71 and scale with `p`.

- **One label, never two.** A 3 shows the combo in the row, because its points are the usual ones. A 4 or 5 shows its points in the row at any combo; the combo number is already in the status line.
- **`+` is what this match added at once:** 60 or 100, doubled by x2 (`+120`, `+200`). Never the bank or the burst bonus. Careful: on a burst, `points` from `scoreCombo` already includes both, so take the match's points before they are added.
- **A 4 at the left or right:** the label sits in the middle of the emptied cells. The flash still fills the whole row, and the fifth marble rests on top of it.
- **Wild marbles:** the flash, drops, small marbles and the resting marble use the matched colour, never white or many colours. The size counts the wilds.
- **Falling marbles:** exactly the same effects at any step. The label and pops follow `k`. A new match stops the older row effect; only one shows at a time. The buzz is by size, instead of today's double pulse for a chain.
- **Relax:** the same, without x2.
- **When it is also the burst (8th, 16th match): the burst wins.** Kept: the large `+60` or `+100` and the pop from the middle out. Skipped: the row flash or wave, the drops or small marbles, the bigger resting marble and its buzz. The burst's own colour, shake and buzz `[40, 40, 60, 40, 140]` play once. The label is the payout.
- **Strength:** a 5 lasts 620 ms in one band of the screen, with 16 drops. The burst lasts up to 900 ms over the whole screen, with about 60, a shake and a new ground.
- **Reduced motion:** all five pop together. The flash (4) or the full-width 1.7 `p` band (5) fades in over 150 ms and out at the times above, without moving. The label appears at full size. No drops or small marbles. The bigger resting marble simply appears. The buzz has its own setting and stays.

**The burst.** 0 = the pop of the last match. All of it is over by 900 ms, and it is behind the board marbles.

| Time | Spill | The big one |
|---|---|---|
| 0-240 ms | The last colour fills the screen at 100% | Beads run in; the marble swells 5% |
| 60-700 ms | 60 flat paint drops, 6 to 22 px, fly out in the combo's colours; paper colour where they would match | |
| about 200 ms | | The marble breaks into 56 small ones, radius 0.08-0.18 `p`, which fly up, fall behind the board and are gone by 880 ms. The ring goes back to `r0`. |
| 250-850 ms | From 330: one wave opens from the row, white edge 22 px, and leaves the new ground | One wave of the last colour opens from the marble, and leaves the new ground |
| 300-700 ms | The score counts up and swells 18% once | The same. Score and time are ink with a 7 px ground-colour outline until the new marble is behind them. |
| 380-760 ms | | A new marble drops in from above, one 10 px bounce |

**The board during a burst.** The burst clears every marble and a new board falls in. The rules are in `src/combo.js`: 10 points for a marble, 50 for a power-up, plus 100.

- The marbles pop outward from the middle of the match, 40 ms a cell. Power-ups that were not matched do not go off.
- The whole payout, `+836`, stands over the empty board from 110 to 720 ms: 1.5 `p` high, ink with a 3 px white edge.
- The new marbles drop in from the top as full columns, 420 `k` ms each, every column 8% of that after the one to its left. All have landed about 0.9 s after the pop. A swipe before that starts at once.
- A bomb, lightning or colour bomb earned by the same match stays in its cell. In Timed one of the new marbles is wild.

**Combo 9 to 16.** The steps start again from the smallest size, but the ground keeps a tint of the burst's colour: 28% in Spill, 45% in The big one. So a second round never looks like the start. The count goes on: `Combo 9`. The next burst changes the tint.

**The combo ends.** Nothing breaks, turns grey or falls. The extra points go home:

| Look | What happens |
|---|---|
| Spill | The whole flood runs up into the score and shrinks away, 500 ms |
| The big one | The small marbles run into the score one after another, 35 ms apart, 260 ms each from 120 ms; the big marble settles to `r0` from 150 to 600 ms and keeps its colour |
| Both | The score counts up and swells 18% once, 250-650 ms; the ground tint fades in 500 ms |

A combo of 1 ends with the same movement, without words. After a burst with no new match, only the tint fades.

**Relax: a long combo gets better.** Only here, because the scores of Timed and Daily must stay comparable.

- Each burst pays 100 more than the one before and fills more of the level bar. Its payout grows from 1.5 to 2.1 `p`, it throws more paint or marbles, and its last notes go up a semitone.
- **25, 50 and every 100** are celebrated. The combo number stands over the whole board, 2.7, 3.2 or 3.7 `p` high, instead of the row label. Rings in the flat colours (2, 4, 10) run out from the row and paint or small marbles (36, 70, 130) fly behind the board. At 100 a second shower comes up from below. The status line says `Combo 100!`.
- It lasts 1.2, 1.6 or 2.4 s and never blocks: the next match sends the number away, after 700 ms at the earliest, and shows no row label before that. The combo waits 1.5 s longer, so nobody loses it by looking.
- Reduced motion: only the number, at full size, then it fades. No rings, showers or shake.
- The longest combo is kept and stands under Relax on the menu. When a combo of 10 or more that beat it ends, the status line says `New best combo!`.

**Never block.** These effects run on their own clock. A swipe during a burst starts at once. A new match during a burst starts step 1 on the new ground.

**Wet paint in Spill.** Every pool is a puddle like those of the menu (`paint` in `painter.js`): an uneven edge, six runs with a bead, a light edge at the top left, a short shine. It never covers less than its circle. The newest colour is mixed 70% into the ground, the one before 42%. From the start of a game two corners, top right and bottom left, keep paint in the colour of the mode, mixed 62%. Pause, leave and game over use the same puddle; The big one stays as it was.

**Reduced motion.** Each new size and colour cross-fades in 150 ms where it stands. No flying marbles, drops, wave, bounce, breathing, turning, swelling score or shake. Spill's burst: full colour for 500 ms, then a fade to the new ground. The big one's burst: a cross-fade to the new marble and ground. The bar still drains, because it is information.

**Sound, for phase 5.**

- Step: one short glass "tock", one note higher at each step.
- Match of 4: the tock with a second note above it. Match of 5: five quick tocks from the middle out, then one longer ring.
- Near the burst: the same tock with a soft held note under it for the last two steps, stopping when the combo ends.
- Burst: a deep, soft pop, then a quick shower of small glass clicks, and one bright note when the new board lands.
- End: two or three quick clicks going up into the score, never a falling sound.

## 7. Power-ups

| | Symbol |
|---|---|
| Lightning | Moulded bolt |
| Freeze | Snowflake |
| Bomb | Round bomb |
| Timed bomb | Not a gift, so not like the others: a dark shell with eight spikes around the marble, its number in the middle |
| x2 | Bold x2 |
| Colour bomb | Seven dots in its own tone |
| Wild | White, one dot of each colour |

- **Always upright**, like the shine: the symbols and numbers. The marble under them rolls.
- **Timed bomb:** starts at 12. The colour to match stays in the middle. A thin yellow line on the shell burns down with the time. The shell is ink; from 3 it is red (`WARN`) with a white line.
- **It arrives:** two red rings with white edges close in on it from 3.6 cells, `Timed bomb!` below the board, a low double knock and a buzz.
- **Each second:** it jumps 9%, 16% from 3, when a red ring also leaves it. It ticks from 5.
- While Freeze is on it stands still and its shell is blue (`FROZEN`).
- Colour bomb shows its own colour, because that is the colour it clears.
- **Earned:** a match of 4 leaves a bomb or lightning in the row, a match of 5 a colour bomb. That marble pops with the others and comes back 200 ms later as the power-up, in a random colour other than that of the match, as the points fade.

**When one goes off** (`src/board/effects.js`, both looks). It starts at the pop of its own match, from its own cell. Flat shapes only, no glow. The points get a white edge, to stay readable. The marbles it clears pop when it reaches them.

| Power-up | What you see | Reaches a marble after |
|---|---|---|
| Bomb | White flash, a pool of the match's colour, an ink ring and ten sharp pieces; the marbles around are pushed aside and swing back | 40 ms a cell |
| Lightning | A jagged bolt strikes from above and flickers; its column lights up in the match's colour | 14 ms a row, from the top |
| Freeze | A snowflake opens, small ones drift off behind the marbles, and ice (`#CDEFF9`) runs over the ground and melts within 750 ms. While it lasts, the clock is blue (`FROZEN`, `#0B5F8F`) in a block of ice with snow on top; Spill adds icicles and flakes, The big one turns its ring blue. The board itself looks as always. Nothing pale lies over the marbles: the owner found that blurry | |
| x2 | Two rings; the x2 marble grows and flies to the score | |
| Colour bomb | A ray to every marble of its colour, and a ring where it lands | 60 ms + 24 ms a cell, at most 180 |
| Timed bomb, made safe | Its beads fly off; a green tick with a white edge above the points | |
| Timed bomb, goes off | White flash, a light red pool with a deep red rim over most of the board, everything is pushed, shake 8 px, `−10` at its cell, `Boom! −10 seconds` below the board | |
| Wild | Twelve dots in every colour, with white rims | |

With less motion: the pools, bolt, rays, ice and tick fade where they stand; nothing flies or pushes.

## 8. Motion

Times come from `src/playback.js`; do not add others to the playback of falling marbles. `k = max(0.6, 1 - 0.1 n)`, where `n` is the step, from 0.

| Moment | Time | Curve |
|---|---|---|
| Swipe release | 100 ms for a whole cell, less if the finger did part of it, 0 if it did all. Its match pops at once: any wait feels like lag (the owner noticed 290 and 120 ms). | ease-out cubic, same as `SLIDE_EASING` |
| Pause before a pop | 70 k | |
| Pop | 90 k | shrinks to 0 at once, without growing first. In The big one the beads arrive after 200 ms. A match of 5 pops from the middle out inside the same time: starts at 0, 25 k, 50 k, each 40 k |
| Fall | 220 k | starts slow, `u^1.7`, rolling |
| Land | 90 k | |
| Row label | from the pop to (90 + 190) k | grows from 70% in 70 ms. For a 4 or 5: from 60% to 108% and back to 100% in 150 ms; a 5 starts 50 k after the pop |
| Combo steps, burst, end | section 6 | |
| Row flash | 3 in The big one 500 ms, 4 450 ms, 5 620 ms | section 6 |
| Buttons, toggles, new screens | 150 ms | ease-out |

| Event | Level | Row label | Shake |
|---|---|---|---|
| Match of 3 | small | `+30` for the first match, then `Combo 2`, `Combo 3` | none |
| Match of 4 | medium: row flash (section 6) | `+60` | none |
| Match of 5 | large, about half a burst: row wave (section 6) | `+100` | none |
| Burst | peak, the biggest moment in the game | the whole payout | 5 px |
| Bomb | large: the drops or small marbles of a match of 5, from the bomb, without the wave | | 6 px |
| Lightning, colour bomb | medium: section 7 | | none |
| Timed bomb goes off | large: section 7. It costs 10 seconds and the unpaid combo points, not the game | | 8 px |

Bombs, lightning and colour bombs do not add to the combo, so they never change the flood or the big marble's size.

`+` shows the points really earned. **Shake:** board only, sideways, three swings in 240 ms, dying out. Buttons and touch areas stay still. No shake while a finger is down. If a swipe comes while marbles are still falling, jump to the end state and start the swipe at once.

**Reduced motion:** same step times. Marbles still roll under the finger. No shake. The timed bomb does not jump, and one ring around it fades when it arrives. The label appears without growing. The combo: section 6.

## 9. Settings

Full screen on paper, Back at the top left, 16 px side margins. Few rows, the most used first, no headings. Changes apply at once and are saved on the device.

| Row | Words | Control |
|---|---|---|
| Sound | none | Switch 52 x 32 |
| Vibration, only where the device can | none | Switch |
| Account | "Keep your progress safe", or the email | Arrow, opens the account |
| Add to Home Screen, only where it can be added | "Opens the game like an app" | Arrow |
| Reset Relax, last, only when there is something to reset | "Start again from level 1" | Arrow, asks first |

Rows are at least 56 high, and the whole row is the button. At the foot of the page: one blue pool with a large blue marble, and a small amber and red one.

## 10. Other shared screens

All: paper ground, ink text, flat pools, at most three large marbles, no boxes or borders.

| Screen | Layout |
|---|---|
| Menu | Three modes in rows (`MODES` in `MenuScreen.js`; the Daily is away for now), each inside its own puddle of wet paint (`src/board/spill.js`): Paintings purple, Timed amber with its marble on the right, Relax green. A puddle bulges, has runs that end in a round bead, loose drops, a light edge at the top left and one short shine. On a phone the puddles run off the screen right, left and right. The title is wet ink; its "o" is the red marble of the icon, in a coral blot, and the l runs (not below 610 high: no room). The rows share the height between the title and the links, at most 190 each; marble radius 33% of a row, at most 56, and puddle 94% of a row. In a row: the name, one line about the mode, then its score on a line of its own (`Best` or `Today` at 17, the number at 20 in the title font). Relax has no buttons: it always goes on with the saved game. Below 708 high or 390 wide: the small letters. Below 610 high (a folded phone): the title at 46. Below 520: all of it shrinks; on a tablet all of it grows, at most 1.4 times. No saved game: Relax shows one button, "Play". |
| Opening the menu | Every time the menu opens, and when the title is tapped, 800 ms: the red marble falls into the title as its "o" (280 ms), bounces once, and the coral blot splashes out from under it, the runs last. It ends on the still title. It never blocks a tap. With reduced motion the still title shows at once. |
| Opening a mode | The tapped puddle runs over the whole screen in 360 ms, its marble and name on top, everything else fades in 140 ms. The game opens under the paint, which then fades in 220 ms. With reduced motion the game opens at once. |
| Keep your paintings safe?, once after the first finished room | Green pool, Make an account (ink), Not now (outline). |
| Account, from Settings | A page like Settings: Continue with Google (outline, with Google's sign in its own colours), "or with your email", New account or Sign in as segments, fields in the shape of the name field, one ink button. Errors in the warning red, in words. |
| Reset Relax, from Settings | Asks first: coral pool, what will be deleted, Keep them (ink), Reset (outline). |
| Pause | Board covered by paper at 100%, so nobody studies it with the clock stopped. "Paused" at 47, one blue pool, then Resume (ink), Main menu (outline), then the Sound and Vibration switches of Settings, in the shape of the buttons. |
| Game over | One pool in the last matched colour. "Time's up" or "That was today" at 35, score at 64, best score at 17. Name input 48 high, only after a new best that belongs on the leaderboard. Play again (ink), Main menu (outline). |
| Daily, over | The same, with the 20 moves as small marbles in two rows: the matched colour, or a grey dot for a move without a match. Share result (ink; Share best after a weaker retry), Play again (ink), Main menu (outline). From the second try on it shows the best of today. |
| Paintings, gallery | Title 26, then one room at a time: six pictures in two columns, unpainted ones as thin outlines on white. The wall has the colour of the room's theme, and its name stands above the pictures. Areas that take paint now have a hint of their colour; the others are faint outlines. Every frame is equally thick: a thin grey one with a white edge while unfinished, then the same in ink, or a silver or gold one (gold for every picture of the old rooms). These two are the one thing here that is not flat: they look like real gilded mouldings, lit from the top left, with mitred corners, a shadow on the wall and on the picture, and a row of beads on gold. No ornaments on the corners, no ink outline. Light runs over them once when the room opens. One main button goes on with the current picture. |
| Paintings, painted again | A tap on a finished picture in the gallery shows it large, with an outlined button to paint it again and the moves that gold and silver take. A picture that is painted again stays on the wall with its best frame; under it stands how far the new one is, and its large view also offers to start over. |
| Paintings, all finished | Opened by the outlined count at the top right of the gallery, which is there from the first finished picture on. Under the title: how many are painted, and how many gold and silver frames there are. Two columns, the newest first, same frames. A tap shows one picture as large as fits, with arrows to the newer and the older one. |
| Paintings, easel | The marbles keep their size. Above them the whole picture, always visible, and beside it two columns: a counter for each colour that is wanted now (marble and a bold number in an outlined pill), then gold leaf, the moves left for a gold or silver frame (it goes away without a word when they are used up), and the paint jar: glass with an ink lid, every marble in it a layer of its own colour. Areas that take paint now are striped in the colour of their marble, with a light edge so that small ones stand out; later ones are faint outlines. The picture opens over the marbles for a moment at the start ("Paint the stripes!"), when an area is finished ("Next colour: Green", and the new area flashes), and when it or a counter is tapped (that colour flashes); the next swipe closes it. No points, no clock. Cleared marbles fly into the picture as drops. |
| Paintings, finished | The picture in its ink frame on a pool of paint, its name, then the next picture (ink) and Hang it up (outline). A silver or gold frame that was won comes a second later: it drops onto the picture with a knock and bright notes, pieces of metal fly off (twice as many for gold), light runs over it, and a pill says which frame it is and how many there are now. With reduced motion it is simply there. |
| Paintings, themes | Each theme has its own way of drawing, which appears as an area is finished: Under the Sea is set in mosaic tiles, Out in Space gets fine light lines, The Night Market an outline that is a little off and a worn print, The Aviary thick lead lines and a shine at the end. The Open Studio is flat. |
| Leaderboard | Title 26, then Paintings, Timed and Relax side by side in one ink outline, the chosen one an ink pill. Rows 52 high, thin ink line at 14% between. Top three show a 32 px amber, ice or red marble with the place number beside it. Own row: amber pool at 55%. |
| How to play | One idea per page: a board that plays by itself with the real rules, in the player's own look, a finger mark, a title at 19 and one or two sentences at 17. The last two pages list the power-ups and explain the modes. Skip at the top, Next (ink). The first page also has Practice (outline), which opens the guided first game. |
| Guided first game | The real board in Spill, without the corner paint. One instruction at 20 (18 on narrow phones) where the score would be, at most two lines. Rows that do not matter are under paper at 72%. The middle row has a small ink label. A white hand with an ink outline shows the move. Skip (outline) turns into Play (ink) at the end. |

Buttons: 44 high at least, fully rounded, 18 px side padding. Main: ink with white text. Second: 2 px ink outline. One main button per screen.

## 11. App icon

A red marble in a blot of wet amber paint (`#FFC22E`) on blue (`#2F86FF` to `#0B57D0`): marble + blot. Full-bleed square, no text and no built-in corners. Export 180, 192 and 512 px. The "maskable" version is drawn at 74%, so the whole blot stays inside the round safe area. The browser tab gets a 48 px version, a little larger and without the loose drops. Set `background_color` and `theme_color` to `#F6F1E8`.

## 12. Do and don't

| Do | Don't |
|---|---|
| Let marbles be the strongest colour on the screen | Put full-strength colour behind marbles that are at rest (a burst may, for half a second) |
| Keep the ground flat and plain | Add gradients, textures, places or props |
| Show state with shape and brightness | Rely on colour alone |
| Keep the shine still while the marble rolls | Bake the shine or shadow into the turning part |
| Put new information in the bottom status line | Add badges, banners or boxes over the board |
| Use ink for every line, icon and letter | Use neon, glow, dark blue or emoji |
| Let big events look big | Shake for ordinary matches |
| Keep what the player has built until the combo ends, then pay it out | Shrink it back with nothing to show |
| Say Combo | Say Chain or Streak |
| Show one label in the row | Show the combo and the points there together |
| Draw one picture from one light | Mix flat stickers with wet marbles |

## 13. Cost and risk

One WebGL canvas, no marble images, no new library. `marble.js` is about 8 KB compressed. If a phone is slow: draw at 2x instead of 3x, then drop neighbour light while marbles move, then halve the small marbles in a burst. Phones without WebGL need still marble pictures. Speed on a real phone is not measured yet.
