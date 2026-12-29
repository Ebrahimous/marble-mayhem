SEARCH="Three screen designs for a marble matching puzzle game: Spill, The big one and The line. Each has a menu, the game in play, a moving five-step chain, an app icon, fonts and colours. Also compares the old and new rolling enamel marbles."
MARBLE='''<p>Rolling turns a marble a third of a turn per step, and because it can roll both ways, it can stop at any angle. So the old shapes sometimes end up out of sight (middle picture).</p>
<p>In the new version the shape goes all the way round: a winding band, waves, round spots, quarters, triangles, crossing bands. Every resting angle shows the same kind of mark. No settling trick is needed.</p>
<p>Blue and green are richer. Light from neighbours is now a soft edge of colour instead of ovals. If you prefer the old marble, say so; the screens work with either.</p>'''
NUMS='''<table><tr><th></th><th>Old</th><th>New</th></tr>
<tr><td>Brightness after rolling (lowest to highest)</td><td>purple 33-41, red 45-52, blue 51-64, green 59-68, yellow 72-81, ice 83-88</td><td>purple 36-44, red 46-52, blue 56-60, green 63-66, yellow 76-78, ice 86-89</td></tr>
<tr><td>Do the ranges overlap?</td><td>Yes, blue and green</td><td>No</td></tr>
<tr><td>Brightness change from rolling alone</td><td>not measured alone</td><td>2 or less</td></tr>
<tr><td>Closest two marbles, normal sight</td><td>16</td><td>18</td></tr>
<tr><td>Can't see green (red/green)</td><td>5</td><td>7</td></tr>
<tr><td>Can't see red (green/yellow)</td><td>6</td><td>8</td></tr>
<tr><td>Can't see blue (blue/green)</td><td>7</td><td>9</td></tr></table>
<p>The gaps are the worst pair found among many random resting angles and neighbours (CIEDE2000, higher is easier). The badge on a power-up stays upright while the marble rolls under it.</p>'''
_m=[('Red','#BE0F06'),('Blue','#0F6BF0'),('Green','#0AA150'),('Yellow','#FFB31F'),('Purple','#3C0A86'),('Ice','#A3E4EF')]
_o='<a href="https://github.com/google/fonts/tree/main/ofl/%s">%s</a>'
DIRS=[
dict(key='spill',name='Spill',idea='When marbles match, their colour spills out and floods the screen.',icons='Solid, rounded shapes on a black disc.',
 pal=[('Paper','#F6F1E8'),('Ink','#1E1A1C'),('Spill yellow','#FFD361'),('Spill green','#8ADFA9'),('Spill coral','#FF8B74'),('Spill blue','#8FC3FF')],
 type='Display: '+_o%('delagothicone','Dela Gothic One')+'. Text: '+_o%('familjengrotesk','Familjen Grotesk')+'. Both free for commercial use (SIL Open Font License).',
 row='Two black lines across the whole screen.',
 cel='A match of 3 makes a small pool, 4 a bigger one, 5 the biggest. Each chain step pours a new colour from the middle and pushes the others outwards. Paper then washes back in.',
 tests=[('Shelf: pass.','Flat pools of colour on cream. The marble games in the store search use jungle, wood or dark blue.'),('Universal: pass.','Circles and paint only. No place or culture.'),('Marbles first: pass, closest call at the peak.','In play nothing else has colour. At the peak the rings compete a little.'),('Playability: pass.','Plain cream behind every marble in play.')],
 drop='The outer rings. Keep only the newest two colours.'),
dict(key='big',name='The big one',idea='One huge marble holds your score, and every match feeds it.',icons='Outlines on a disc of the marble\'s own colour.',
 pal=[('Blush','#F1D8CD'),('Row white','#FFF9F4'),('Ink','#1E1A1C')]+_m[:5],
 type='Display: '+_o%('bagelfatone','Bagel Fat One')+'. Text: '+_o%('figtree','Figtree')+'. Both free for commercial use (SIL Open Font License).',
 row='A strip of light across the screen, with no lines. It flashes in the colour you matched.',
 cel='Matched marbles roll up into the big one. It takes their colour, turns, and swells: more for 4 and 5, and more with each chain step. The ring round it is the timer, or the level in Relax.',
 tests=[('Shelf: pass, strongest.','A marble wider than half the screen reads even at thumbnail size, and makes the best icon.'),('Universal: pass.','Only a marble and a number.'),('Marbles first: pass.','Even the score is a marble.'),('Playability: pass at rest.','In a long chain the big marble covers the top two rows until it shrinks back.')],
 drop='The matched marbles flying up. Pop them in place and let the big one swell.'),
dict(key='line',name='The line',idea='The match row is the only line on the screen, and it does everything: it is the timer, and it opens when you score.',icons='Sharp, solid shapes on a white square.',
 pal=[('Bone','#EFEDE6'),('Lilac grey','#C3BCCB'),('White','#FFFFFF'),('Ink','#1E1A1C'),('Open yellow','#FFD361'),('Open violet','#B99CF2')],
 type='Display: '+_o%('bigshoulders','Big Shoulders')+' Black. Text: '+_o%('barlowsemicondensed','Barlow Semi Condensed')+'. Both free for commercial use (SIL Open Font License).',
 row='The place where two plain colours meet. The thick part of the top line is the time left, or the level in Relax.',
 cel='The two lines slide apart and one flat colour opens between them. 4 and 5 push further, and so does each chain step. At five steps they are at the edges of the board.',
 tests=[('Shelf: pass.','Big condensed type and two flat halves look like a poster, not a toy box.'),('Universal: pass.','The first version had stripes that looked like flags, so they were removed.'),('Marbles first: pass, but the type is loud.','On the menu, the words come first and the marbles second.'),('Playability: pass.','The clearest match row of the three.')],
 drop='The colour opening. Move only the lines.')]
BUILD='''<p><b>One WebGL canvas for the marbles, in all three.</b> Each marble is one small shader, as on this page. It needs no marble images: about 7 KB of code. Exact rolling at any angle costs nothing extra.</p>
<p><b>Ready-made frames do not fit.</b> A marble can stop at any angle, so a fixed set of frames would have to jump or fake the roll. Even a rough set of 60 frames for 6 colours is 360 pictures. At the 4.4 KB I measured for one, that is about 1.6 MB, against a limit of 400 KB.</p>
<p><b>Neighbour light</b> is worked out from the marbles really beside each one, usually 4. If a phone struggles, draw at 2x instead of 3x first, then drop this light while marbles move.</p>
<p><b>The rest</b> is flat shapes, text and buttons in normal React Native Web views. Fonts add 21 to 30 KB for each direction. The new code needs no added library.</p>
<p><b>Risk:</b> a few old phones have no WebGL. They would need still marble pictures that slide.</p>'''
