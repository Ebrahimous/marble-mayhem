# Builds docs/art/screens.html with scripts and fonts inside it. Run from the project root: python tools/art/screens-page.py
import base64
A='tools/art/'
def rd(p): return open(A+p,encoding='utf8').read()
def font(n,f,w): return "@font-face{font-family:%s;font-weight:%s;src:url(data:font/woff2;base64,%s) format('woff2')}"%(n,w,base64.b64encode(open(A+'fonts/'+f+'.woff2','rb').read()).decode())
FONTS=''.join([font('Dela','dela','400'),font('Bagel','bagel','400'),font('Shoulders','shoulders','900'),font('FamiljenX','familjen','400 700'),font('FigtreeX','figtree','400 800'),font('BarlowX','barlow','600')])
exec(open(A+'screens-text.py',encoding='utf8').read())   # DIRS, NUMS: the words on the page
import glob
CREDITS='; '.join(open(f,encoding='utf8').readline().strip().replace('Copyright ','') for f in sorted(glob.glob(A+'fonts/OFL-*.txt')))
def pal(p): return ''.join('<span><i style="background:%s"></i>%s</span>'%(h,n) for n,h in p)
secs=''
for i,d in enumerate(DIRS):
    secs+=f'''<section id="{d['key']}"><div class="txt"><h2>{d['name']}</h2><p class="idea">{d['idea']}</p></div>
<div class="phones"><figure><figcaption>Menu</figcaption><div class="slot"><div data-phone="{i} menu"></div></div></figure>
<figure><figcaption>In play</figcaption><div class="slot"><div data-phone="{i} play"></div></div><p class="ctl"><button data-relax="{i}">Show Relax</button><button data-small="{i}">Show 360 x 640</button></p></figure>
<figure><figcaption>Chain of five</figcaption><div class="slot"><div data-phone="{i} peak"></div></div><p class="ctl"><button data-play="{i}">Play the clip</button></p></figure></div>
<div class="info"><div><h3>App icon</h3><div class="icons"><canvas data-icon="{i}" data-size="160" class="big"></canvas><div class="home"><u></u><u></u><u></u><u></u><u></u><canvas data-icon="{i}" data-size="60"></canvas><u></u><u></u></div></div>
<h3>Power-ups</h3><canvas data-powers="{i}" class="pw"></canvas><p class="cap">Bomb, lightning, freeze, x2, colour bomb, timed bomb, wild. {d['icons']}</p></div>
<div><h3>Palette</h3><div class="pal">{pal(d['pal'])}</div><h3>Type</h3><p>{d['type']}</p><h3>Match row</h3><p>{d['row']}</p><h3>Celebration</h3><p>{d['cel']}</p></div>
<div><h3>Four tests</h3><ul>{''.join('<li><b>%s</b> %s</li>'%t for t in d['tests'])}</ul><h3>Drop first if slow</h3><p>{d['drop']}</p></div></div></section>
'''
html=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Three directions for the screens</title><meta name="claude:search" content="{SEARCH}">
<!-- Fonts under the SIL Open Font License 1.1 (https://openfontlicense.org), cut down to basic letters. Copyright: {CREDITS} -->
<style>{FONTS}
{rd('screens.css')}</style></head><body><div class="wrap">
<div class="txt top"><h1>Three directions</h1><p>All use the Wet enamel marble, rolling. Each has a menu, the game in play, and a moving clip: one rolling swipe, then a chain of five at the game's real timings.</p><p class="jump"><a href="#marble">The marble</a>{''.join('<a href="#%s">%s</a>'%(d['key'],d['name']) for d in DIRS)}<a href="#build">How to build it</a></p></div>
<section id="marble"><div class="txt"><h2>The marble, old and new</h2>{MARBLE}</div>
<div class="phones cmp"><figure><figcaption>Your pick, before any roll</figcaption><img src="img/enamel-board.webp" width="390" height="659" alt="The chosen Wet enamel board"></figure>
<figure><figcaption>Your pick, after many rolls</figcaption><img src="img/roll-old.webp" width="390" height="659" alt="Old marbles in mixed resting positions"></figure>
<figure><figcaption>New, after the same rolls</figcaption><img src="img/roll-new.webp" width="390" height="659" alt="New marbles in mixed resting positions"></figure></div>
<div class="txt faces"><h3>New marble, one roll at a time</h3><img src="img/roll-faces.webp" width="750" height="620" alt="Each colour in six resting positions">{NUMS}</div></section>
{secs}<section id="build"><div class="txt"><h2>How to build it</h2>{BUILD}</div></section>
</div><script>{rd('enamel.js')}</script><script>{rd('screens.js')}</script></body></html>
'''
assert html.count('</script>')==2
open('docs/art/screens.html','w',encoding='utf8',newline='\n').write(html); print(len(html)//1024,'KB')
