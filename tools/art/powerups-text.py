SEARCH='Three ways to make the seven power-ups part of the wet enamel marbles, compared with the black badges of today: new shape, moulded symbol, new surface.'
INTRO='''<p>Today every power-up is a normal marble with a black badge on it. Below are three ways to make the marble itself the power-up. My pick comes first after today's version.</p>'''
WAYS=[
dict(v=-1,name='Today: black badges',idea='Easy to read, but the badge is flat while everything around it is round and wet.',text='<p>All badges share one black disc, so from a distance they look like the same thing.</p>'),
dict(v=2,name='1. New shape (my pick)',idea='The marble changes shape to show what it does.',text='''<ul>
<li><b>Lightning:</b> split from top to bottom by a bright bolt. It clears its column.</li><li><b>Freeze:</b> a cut crystal in the marble's colour.</li>
<li><b>Bomb:</b> a dark ball with its colour pushing out.</li><li><b>Timed bomb:</b> a number inside a ring of dark beads. One bead goes each second. The number grows, and the centre turns white at 1.</li>
<li><b>x2:</b> two marbles in one place.</li><li><b>Colour bomb:</b> a cluster of its own colour, because that colour is what it clears.</li><li><b>Wild:</b> a cluster of every colour.</li></ul>
<p>The bolt, the number with its beads, and the x2 pair always face you, like the shine does. The rest rolls.</p><p><b>Weakness:</b> the board is less even, because some power-ups are smaller or not round.</p>'''),
dict(v=1,name='2. Moulded symbol',idea="The symbols you know, pressed into the enamel in the marble's own tones.",text='''<p>The symbol faces you while the marble rolls under it. The timed bomb's number grows and a white rim closes in.</p><p><b>Weakness:</b> it is still an icon on a ball, only a better-made one. x2 is hard to read when small.</p>'''),
dict(v=0,name='3. New surface',idea='Every marble stays round. Only its material changes.',text='''<p>A crack, a frosted shell, a dark shell with windows, two small marbles in glass, beads, and rivers of every colour.</p><p><b>Weakness:</b> the crack and the dark shell can turn their quiet side to you, so they are the easiest to miss.</p>'''),
]
RESULTS='''<table><tr><th></th><th>Match colour kept</th><th>Type found in grey</th></tr>
<tr><td>New shape</td><td>576 of 576</td><td>623 of 660</td></tr><tr><td>Moulded symbol</td><td>576 of 576</td><td>539 of 660</td></tr><tr><td>New surface</td><td>576 of 576</td><td>529 of 660</td></tr></table>
<p>Tested at the small phone size, at 12 random angles for each colour. "Type found" is a simple computer comparison without colour, so use it to compare the three, not as a score for people.</p>
<p>In New shape, wild and colour bomb look alike in pure grey: both are clusters. With the common kinds of colour blindness, wild still shows mixed colours.</p>
<p>All three are drawn by the same code that draws the marbles, with no image files. On this fast computer a board with five power-ups took about 0.05 ms longer to draw. A real phone has not been tested.</p>'''
