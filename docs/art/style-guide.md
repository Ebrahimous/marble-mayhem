# Style guide

See it live: `docs/art/style-guide.html`. Code to port: `tools/art/marble.js` (marbles and power-ups) and `tools/art/guide.js` (`grid`, `LOOKS`, timings). Sizes are CSS px. `p` is the size of one cell.

## 1. Choices

| Owner's choices | |
|---|---|
| Marble | New rolling Wet enamel. Rolls exactly with the finger. One swipe = one step. |
| Board looks | Spill and The big one, separate, picked in Settings. |
| Shared screens | Spill's menu for both. All other screens follow it. |
| Power-ups | Symbol, Shape, Surface, picked in Settings. |

| Defaults, easy to change | Why |
|---|---|
| First board look: **Spill** | It matches the menu, so the first tap feels like one game. |
| Power-ups: **Symbol** | Known symbols need no learning. |
| Stronger shapes: **off** | The normal marble is calmer. |
| App icon: **Spill's** | It matches the menu and the first board. |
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
| Warning, last 10 seconds: time text and ring | `#BE0F06` |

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
| 390 x 844 (insets 47, 34) | 71 | 135-774 | 782 | 149 to 283 | 134 |
| 360 x 640 | 57 | 76-589 | 592 | 119 to 226 | 75 |
| 443 x 647 | 57 | 81-594 | 599 | 122 to 232 | 80 |
| 657 x 816 | 76 | 79-763 | 768 | 121 to 230 | 78 |
| 1280 x 800 | 74 | 81-747 | 752 | 122 to 232 | 80 |

- Bottom bar, both looks: Back, Restart, status, Pause. Status is one line of 17 px bold: `Streak 3`, `Chain 3`, `Freeze 4`, `x2 6`. Order when several apply: Chain, Freeze, x2, Streak; show at most two.
- Text and buttons stay in a centred column: 450 px for the game, 480 px for Settings. Pools, lines and strips go to the screen edges.
- Size with `dvh`. Recalculate when the window changes.
- A marble is never bigger than its distance to the top or bottom edge of the board, so marbles that wrap round shrink away instead of being cut.

## 4. Fonts and sizes

| Use | Font | Size |
|---|---|---|
| Title | Dela Gothic One | 47 (38 below 790 high or 390 wide) |
| Mode names | Dela | 35 (29) |
| Score and time in Spill | Dela | 35 |
| Score in The big one | Dela | half the header, at most 40 |
| "Chain 3", "+30" | Dela | 0.72 `p`, shrinks to fit the matched marbles |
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
| On a match | A pool of flat colour spreads from the matched marbles | Matched marbles become beads and run into the big one, which takes their colour, turns and swells |

**Spill, quiet at the peak.** Pools dry as they spread, and only the newest is strong.

| Pool | Strength of the flat colour over paper |
|---|---|
| Newest | 100% for 80 ms, then down to 55% in 200 ms |
| The one before | 25% |
| All older | 10% |

At 55% a pool has less than half the colourfulness of a marble (17-36 against 63-81).

**The big one, capped.** Let `h = boardY - 14`.

- The lowest point stays at `h`. Growth goes up and sideways only, behind the board. The ring ends 1 px above the board.
- `r0 = round(88 + h/2)`. `r = r0 + 0.9 r0 (1 - e^(-E/3))`. `E` adds 1 for a match of 3, 1.5 for 4, 2.2 for 5. Every step grows it, and it can never pass 1.9 `r0`.
- Score and time never move or hide. The chain number appears in the match row, not on the marble. White text on red, blue, green and purple; ink on amber and ice. Green is 32% deeper here so that white reads on it. Lowest contrast measured: 4.7 to 1.
- Beads shrink to 36% of a marble within 110 ms and arrive at 300 ms. They pass over the board, never full size.

## 6. Power-ups

| | Symbol | Shape | Surface |
|---|---|---|---|
| Lightning | Moulded bolt | Split by a bright bolt | A white spark, with two short branches |
| Freeze | Snowflake | 12-sided crystal | Frosted shell, clear middle |
| Bomb | Round bomb | Dark ball, colour bulging out | Dark shell, eight round windows |
| Timed bomb | Number; it grows, and a white rim closes in from 3 | Number in a ring of beads | Number in a dark ring of eight pieces |
| x2 | Bold x2 | Two marbles | Two small marbles in a clear shell |
| Colour bomb | Seven dots in its own tone | Twelve small balls, own colour | Twelve domes, own colour |
| Wild | White, one dot of each colour | Six big balls, one of each colour | Rivers of every colour |

- **Always upright**, like the shine: symbols, numbers, beads and rings, bolts, sparks, the x2 pair. Everything else rolls.
- **Timed bomb:** starts at 8 with eight beads or pieces. One goes each second, anticlockwise from just left of the top; the last one is at the top. At 1 the centre turns white with an ink number (Shape, Surface).
- **Pulse:** only the timed bomb. Once a second at 3 and 2, twice at 1. The number grows 5% at most.
- The number stops while Freeze is on.
- Colour bomb shows its own colour, because that is the colour it clears.

## 7. Motion

Times come from `src/playback.js`; do not add others to the chain. `k = max(0.6, 1 - 0.1 n)`, where `n` is the step, from 0.

| Moment | Time | Curve |
|---|---|---|
| Swipe release | 220 ms | ease-out cubic, same as `SLIDE_EASING` |
| Pause before a pop | 70 k | |
| Pop | 130 k | grow to 110% in the first 35%, then shrink to 0 |
| Fall | 220 k | starts slow, `u^1.7`, rolling |
| Land | 90 k | |
| Pool spreads | 340 ms | ease-out cubic |
| Chain label | from 30 ms after the pop to (130 + 190) k | grows from 70% in 70 ms |
| Big marble swells and turns 63 degrees | 200 ms, from the end of the pop | ease-out cubic |
| Row flash in The big one | 500 ms | fades evenly |
| Spill dries back to paper | from 350 ms after the chain, 600 ms | ease-out cubic |
| Big marble returns | from 500 ms after the chain, 450 ms | ease-out cubic |
| Buttons, toggles, new screens | 150 ms | ease-out |

| Event | Level | Spill pool, radius in cells (older pools pushed out by) | Big one, `E` | Words | Shake |
|---|---|---|---|---|---|
| Match of 3 | small | 1.75 (+1.0) | 1 | `+30` | none |
| Match of 4 | medium | 2.35 (+1.2) | 1.5 | `+60` | none |
| Match of 5 | large | 2.9 (+1.45) | 2.2 | `+100` | none |
| Chain step 2, 3 | grows | as above, new colour each step | adds up | `Chain 2` | none |
| Chain step 4 and later | peak | as above | adds up | `Chain 4` | 4 px |
| Bomb | large | 2.2, from the bomb | 1.5 | | 6 px |
| Lightning, colour bomb | medium | 1.75, from the marble | 1 | | none |
| Timed bomb goes off | end | none | none | game over screen | 8 px |

`+` shows the points really earned. **Shake:** board only, sideways, three swings in 240 ms, dying out. Buttons and touch areas stay still. No shake while a finger is down. If a swipe comes during a chain, jump to the end state and start the swipe at once.

**Reduced motion:** same step times. Marbles still roll under the finger. Pools and big-marble colour fade in over 150 ms at their final size; no swell, turn, beads, shake or pulse. The label appears without growing.

## 8. Settings

Full screen on paper, Back at the top left. 16 px side margins, 14 px between groups. It scrolls below about 760 high. Changes apply at once and are saved on the device.

| Row | Words | Control | Suggested key: values |
|---|---|---|---|
| Board look | "Spill", "The big one" | 2 cards, preview 96 high, name bar 34 high, 10 px gap | `boardLook`: `spill`, `big` |
| Power-ups | "Symbol", "Shape", "Surface" | 3 cards, preview 84 high with lightning, timed bomb 3, bomb and wild, 8 px gap | `powerStyle`: `symbol`, `shape`, `surface` |
| Stronger shapes | "Makes the shape in each colour easier to see. Helps with colour blindness." | Switch 52 x 32, with the six marbles at 28 px showing the result | `strongShapes`: `true`, `false` |
| Sound, Vibration, Tap to move | As on the page | Switch | keep today's keys |

- Card: 16 px corners, 1.5 px grey edge. Chosen: 3 px ink edge, ink name bar, white name and a tick, so it does not depend on colour.
- Previews are drawn once by the marble code, not images. Rows are at least 56 high, and the whole row is the button.
- An unknown saved value means the default.
- "Stronger shapes" makes each shape stand out more. The marbles' average colours come slightly closer together, so it stays an option. Bombs and clusters do not carry the shape; brightness tells those apart.

## 9. Other shared screens

All: paper ground, ink text, flat pools, at most three large marbles, no boxes or borders.

| Screen | Layout |
|---|---|
| Menu | As on the page: two fixed layouts, 390 wide (from 790 high) and 360 wide, centred on bigger screens. No saved game: Relax shows one button, "Play". |
| Pause | Board covered by paper at 100%, so nobody studies it with the clock stopped. "Paused" at 47, one blue pool, then Resume (ink), End session (Relax only), Main menu (outline). |
| Game over | One pool in the last matched colour. "Time's up", "Boom" or "Session ended" at 35, score at 64, best score at 17. Name input 48 high. Play again (ink), Main menu (outline). |
| Leaderboard | Title 26. Rows 52 high, thin ink line at 14% between. Top three show a 32 px amber, ice or red marble with the place number beside it. Own row: amber pool at 55%. |
| How to play | One idea per page, a real small board, one sentence at 17, Next (ink). Use the player's own board look and power-up style. |

Buttons: 44 high at least, fully rounded, 18 px side padding. Main: ink with white text. Second: 2 px ink outline. One main button per screen.

## 10. App icon

Spill's icon: a red marble on amber, blue and coral pools over paper. Full-bleed square, no text and no built-in corners. Export 180, 192 and 512 px. For the "maskable" version, use marble radius 26% at (56%, 56%), so it stays inside the round safe area. Set `background_color` and `theme_color` to `#F6F1E8`.

## 11. Do and don't

| Do | Don't |
|---|---|
| Let marbles be the strongest colour on the screen | Put full-strength colour behind marbles that are at rest |
| Keep the ground flat and plain | Add gradients, textures, places or props |
| Show state with shape and brightness | Rely on colour alone |
| Keep the shine still while the marble rolls | Bake the shine or shadow into the turning part |
| Put new information in the bottom status line | Add badges, banners or boxes over the board |
| Use ink for every line, icon and letter | Use neon, glow, dark blue or emoji |
| Let big events look big | Shake for ordinary matches |
| Draw one picture from one light | Mix flat stickers with wet marbles |

## 12. Cost and risk

One WebGL canvas, no marble images, no new library. `marble.js` is about 8 KB compressed. If a phone is slow: draw at 2x instead of 3x, then drop neighbour light while marbles move, then drop the beads. Phones without WebGL need still marble pictures. Speed on a real phone is not measured yet.
