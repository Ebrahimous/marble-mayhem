# Builds docs/art/style-guide.html with scripts and fonts inside it. Run from the project root: python tools/art/guide-page.py
import base64
A='tools/art/'
def rd(p): return open(A+p,encoding='utf8').read()
def font(n,f,w): return "@font-face{font-family:%s;font-weight:%s;src:url(data:font/woff2;base64,%s) format('woff2')}"%(n,w,base64.b64encode(open(A+'fonts/'+f+'.woff2','rb').read()).decode())
CREDITS='; '.join(rd('fonts/OFL-%s.txt'%f).split('\n')[0].strip().replace('Copyright ','') for f in ('delagothicone','familjengrotesk'))
def phone(cap,k,extra=''): return f'<figure><figcaption>{cap}</figcaption><div class="slot"><div data-phone="{k}"></div></div>{extra}</figure>'
def ctl(s): return f'<p class="ctl">{s}</p>'
def look(k,name,text): return f'''<section id="{k}"><div class="txt"><h2>{name}</h2>{text}</div><div class="phones">{phone('In play','play '+k,ctl(f'<button data-relax="{k}">Show Relax</button>'))}{phone('Combo clips','clip '+k+' A n6+900',ctl(f'<button data-play="{k} A" data-name="Combo to the burst">Combo to the burst</button><button data-play="{k} B" data-name="Ends at 5">Ends at 5</button>'))}</div></section>'''
def strip(k,name): return f'<h3 class="txt" style="margin:28px 0 0">{name}</h3><div class="strip" tabindex="0" role="group" aria-label="{name}: key moments">'+''.join(phone(c,f'still {k} {m}') for c,m in MOMENTS)+'</div>'
def sized(k,name): return phone(name+': 3, 4 and 5 in turn','size '+k+' C n3+150',ctl(f'<button data-play="{k} C" data-name="Play 3, 4, 5">Play 3, 4, 5</button>'))
def sizestrip(k,name): return f'<h3 class="txt" style="margin:28px 0 0">{name}, 0.15 s after the pop starts</h3><div class="strip" tabindex="0" role="group" aria-label="{name}: 3, 4 and 5">'+''.join(phone(f'Match of {n+2}',f'still {k} C n{n}+150') for n in (1,2,3))+'</div>'
def pw(v,name,text): return f'<figure><figcaption><b>{name}</b></figcaption><canvas class="sheet" data-sheet="{v}" role="img" aria-label="{name} power-ups"></canvas><div class="txt"><p>{text}</p></div></figure>'
exec(rd('guide-text.py'))
html=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Style guide</title><meta name="claude:search" content="{SEARCH}">
<!-- Fonts under the SIL Open Font License 1.1 (https://openfontlicense.org), cut down to basic letters. Copyright: {CREDITS} -->
<style>{font('Dela','dela','400')}{font('FamiljenX','familjen','400 700')}
{rd('guide.css')}</style></head><body><div class="wrap"><div class="txt top"><h1>Style guide</h1>{INTRO}<p class="ctl" style="padding-left:0"><select data-size aria-label="Screen size"><option value="390x844x47x34">390 x 844</option><option value="360x640x0x0">360 x 640</option><option value="443x647x0x0">443 x 647</option><option value="657x816x0x0">657 x 816</option><option value="1280x800x0x0">1280 x 800</option></select> <label style="display:inline-flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" data-still>Reduced motion</label></p></div>
<section id="shared"><div class="txt"><h2>Menu and Settings</h2>{SHARED}</div><div class="phones">{phone('Menu, for both looks','menu')}{phone('Settings','settings')}</div></section>
{look('spill','Spill',SPILL)}{look('big','The big one',BIG)}
<section id="combo"><div class="txt"><h2>Combo and burst</h2>{COMBO}</div>{strip('spill','Spill')}{strip('big','The big one')}</section>
<section id="sizes"><div class="txt"><h2>Matches of 3, 4 and 5</h2>{SIZES}</div><div class="phones">{sized('spill','Spill')}{sized('big','The big one')}</div>{sizestrip('spill','Spill')}{sizestrip('big','The big one')}</section>
<section id="power"><div class="txt"><h2>Power-ups</h2>{POWER}</div><div class="phones">{pw(1,'Symbol (default)',SYMBOL)}{pw(2,'Shape',SHAPE)}{pw(0,'Surface',SURFACE)}</div></section>
<section id="icon"><div class="txt"><h2>App icon</h2>{ICON}<p class="icons"><canvas data-icon="180" style="width:160px;height:160px;border-radius:36px"></canvas><canvas data-icon="60" style="width:60px;height:60px;border-radius:14px"></canvas></p></div></section><p style="height:48px"></p></div>
<script>{rd('marble.js')}</script><script>{rd('guide.js')}</script></body></html>
'''
assert html.count('</script>')==2
open('docs/art/style-guide.html','w',encoding='utf8',newline='\n').write(html); print(len(html)//1024,'KB')
