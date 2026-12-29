# Builds docs/art/powerups.html with scripts and fonts inside it. Run from the project root: python tools/art/powerups-page.py
import base64
A='tools/art/'
def rd(p): return open(A+p,encoding='utf8').read()
def font(n,f,w): return "@font-face{font-family:%s;font-weight:%s;src:url(data:font/woff2;base64,%s) format('woff2')}"%(n,w,base64.b64encode(open(A+'fonts/'+f+'.woff2','rb').read()).decode())
CREDITS='; '.join(rd('fonts/OFL-%s.txt'%f).split('\n')[0].strip().replace('Copyright ','') for f in ('bagelfatone','delagothicone','figtree'))
exec(rd('powerups-text.py'))   # INTRO, WAYS, RESULTS
secs=''
for w in WAYS:
    v=w['v']; roll='' if v<0 else f'<p class="ctl"><button data-roll="{v}">Roll a column</button></p>'
    secs+=f'''<section id="w{v}"><div class="txt"><h2>{w['name']}</h2><p class="idea">{w['idea']}</p></div><div class="cols"><div>
<canvas data-big="{v}" role="img" aria-label="{w['name']}: all seven power-ups, large"></canvas></div>
<div><h3>Real size, two angles each</h3><canvas data-real="{v}" class="real" role="img" aria-label="{w['name']}: real size"></canvas><p class="cap">The last one is a plain marble.</p>
<h3>Small phone size</h3><canvas data-sim="{v}" class="sim" role="img" aria-label="{w['name']}: grey and colour-blind copies"></canvas><p class="cap">Top to bottom: grey, can't see green, can't see red.</p></div>
<div><canvas data-board="{v}" role="img" aria-label="{w['name']}: a board with five power-ups"></canvas>{roll}</div></div>
<div class="txt">{w['text']}</div></section>'''
html=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Power-up marbles</title><meta name="claude:search" content="{SEARCH}">
<!-- Fonts under the SIL Open Font License 1.1 (https://openfontlicense.org), cut down to basic letters. Copyright: {CREDITS} -->
<style>{font('Bagel','bagel','400')}{font('Dela','dela','400')}{font('FigtreeX','figtree','400 800')}
*{{box-sizing:border-box}}html{{-webkit-text-size-adjust:100%}}body{{margin:0;background:#F3F0EA;color:#1E1A1C;font:16px/1.5 FigtreeX,system-ui,sans-serif;overflow-x:hidden}}
h1,h2,h3,p,ul{{margin:0}}h1{{font-size:30px;line-height:1.15}}h2{{font-size:28px;line-height:1.15}}h3{{font-size:16px;margin:24px 18px 8px}}.wrap{{max-width:1240px;margin:0 auto}}.txt{{padding:0 18px;max-width:720px}}.txt p,.txt ul{{margin-top:8px}}.txt ul{{padding-left:20px}}.txt h3{{margin:20px 0 0}}
.top{{padding-top:32px}}.idea{{font-size:19px;line-height:1.4}}section{{padding-top:72px}}canvas{{display:block;width:100%;max-width:390px}}.real{{width:378px;max-width:calc(100vw - 12px);margin-left:9px}}.sim{{width:305px;margin-left:10px}}.cap{{padding:6px 18px 0;font-size:14px;color:#5c5659}}
.cols{{display:flex;flex-wrap:wrap;gap:16px 24px;margin-top:20px}}.cols>div{{width:390px;max-width:100vw}}.cols h3:first-child{{margin-top:0}}.ctl{{padding:12px 18px 0}}button{{font:600 15px FigtreeX,sans-serif;min-height:44px;padding:0 18px;border-radius:22px;border:1.5px solid #1E1A1C;background:none;color:inherit;cursor:pointer}}
table{{border-collapse:collapse;font-size:14px;margin-top:12px;font-variant-numeric:tabular-nums}}td,th{{text-align:left;padding:6px 12px 6px 0;border-bottom:1px solid #d9d4cc;vertical-align:top}}
</style></head><body><div class="wrap"><div class="txt top"><h1>Power-ups that are marbles</h1>{INTRO}</div>
{secs}<section id="results"><div class="txt"><h2>Results and cost</h2>{RESULTS}</div></section><p style="height:48px"></p></div>
<script>{rd('enamel.js')}</script><script>{rd('power.js')}</script><script>{rd('marbles-measure.js')}</script><script>{rd('powerups.js')}</script></body></html>
'''
assert html.count('</script>')==4
open('docs/art/powerups.html','w',encoding='utf8',newline='\n').write(html); print(len(html)//1024,'KB')
