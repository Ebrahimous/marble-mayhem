# Builds docs/art/marbles.html, with tools/art/marbles.js inside it. Run from the project root.
N={'glass':([46,57,66,78,33,91],[27,13,8,14]),'enamel':([48,56,64,75,38,84],[24,11,11,11]),'metal':([46,56,65,77,36,78],[24,15,9,11]),'frost':([52,61,70,81,42,93],[27,12,10,12]),'liquid':([49,57,65,73,41,76],[24,11,11,10]),'flat':([48,57,67,78,38,91],[26,12,10,13])}
W={'glass':['red/green','green/yellow','blue/green'],'enamel':['red/green','green/yellow','blue/green'],'metal':['green/yellow','green/yellow','blue/green'],'frost':['red/green','green/yellow','blue/green'],'liquid':['red/green','green/yellow','blue/green'],'flat':['red/green','green/yellow','blue/green']}
L=[('glass','Deep glass','Solid coloured glass that light falls into, with one soft shape inside and the marbles beside it caught in the edge.',1,'dark'),
('enamel','Wet enamel','Thick, wet-looking colour on a pale surface, with sharp reflections of its neighbours.',1,'light'),
('liquid','Level','A clear shell part-filled with colour. Each colour always has its own fill height.',0,'dark'),
('frost','Soft light','Frosted glass lit from behind. No hard shine; colour spills onto the surface.',0,'light'),
('flat','Flat cut','Flat colour, one shape, one highlight, and a thin edge in the colours next door.',0,'light'),
('metal','Two finishes','Coloured metal. The shape is polished and the rest is satin.',1,'dark')]
out=[]
for i,(k,n,d,sp,bg) in enumerate(L):
    l,m=N[k]
    names=['Red','Blue','Green','Yellow','Purple','Ice']
    o=sorted(range(6),key=lambda j:l[j])
    cells=''.join(f'<figure><i style="background-image:url(img/{k}-small.webp);background-position:{j*25}% 0" role="img" aria-label="{t}"></i><figcaption>{t}</figcaption></figure>' for j,t in enumerate(['Quarter size','Grey','No green*','No red*','No blue*']))
    out.append(f'''<section id="{k}">
<div class="txt"><h2><b>{i+1}</b> {n}</h2><p>{d}</p><p class="tags">{'<em>Answers the splash question</em>' if sp else ''}<span>{bg.capitalize()} surface</span></p></div>
<img class="large" src="img/{k}-large.webp" width="390" height="260" alt="{n}: all six colours, large">
<img class="board" src="img/{k}-board.webp" width="390" height="659" alt="{n}: 5 by 9 board" loading="lazy">
<div class="small">{cells}</div>
<div class="nums"><p><b>Brightness, 0 to 100:</b> {', '.join(f'{names[j]} {l[j]}' for j in o)}</p>
<p><b>Closest two colours:</b> normal {m[0]}, no green {m[1]} ({W[k][0]}), no red {m[2]} ({W[k][1]}), no blue {m[3]} ({W[k][2]})</p></div>
</section>''')
html='''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Six marble looks</title><meta name="claude:search" content="Six marble styles for a colour-matching puzzle game, shown side by side: glass, enamel, liquid, frosted, flat and metal. Each has large marbles, a 5 by 9 board and colour-blind checks. Two boards can be dragged to compare rolling with sliding.">
<style>
*{box-sizing:border-box}body{margin:0;background:#f7f6f4;color:#1d1d21;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-x:hidden}
.wrap{width:min(100%,390px);margin:0 auto}.txt,.nums,.intro{padding:0 18px}h1{font-size:22px;line-height:1.2;margin:28px 0 8px}h2{font-size:22px;line-height:1.2;margin:0 0 4px}h2 b{color:#8a8a90;font-weight:600;margin-right:4px}
p{margin:0 0 10px}section{padding:44px 0 0}.tags{display:flex;gap:8px;flex-wrap:wrap;font-size:13px}.tags>*{font-style:normal;border:1px solid #cfccc6;border-radius:99px;padding:3px 10px}.tags em{background:#1d1d21;color:#fff;border-color:#1d1d21}
img,canvas{display:block;width:100%;height:auto}.board{margin-top:8px}
.small{display:flex;flex-wrap:wrap;gap:12px 14px;padding:14px 18px 6px}.small figure{margin:0;width:97.5px}.small i{display:block;width:97.5px;height:164.75px;background-size:500% 100%}figcaption{font-size:12px;margin-top:4px;color:#55555c}
.nums{font-size:14px;color:#3a3a40}a{color:inherit}.drag{touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;aspect-ratio:390/659;background:#1B1D21 url(img/glass-board.webp) 0 0/100% 100%}.drag:active{cursor:grabbing}
.hint{padding:14px 18px}.note{font-size:14px;color:#55555c;padding:28px 18px 48px}
@media(min-width:1000px){.wrap{width:900px}section{display:grid;grid-template-columns:390px 390px;gap:14px 60px;align-content:start}.txt,.nums,.small{padding-left:0;padding-right:0}.board{grid-column:2;grid-row:1/6;margin:0}.txt,.large,.small,.nums{grid-column:1}.intro,.note{padding-left:0;padding-right:0;max-width:640px}
#roll .txt{grid-column:1/3}#roll .try{grid-column:auto}}
</style></head><body><div class="wrap">
<div class="intro"><h1>Six marble looks</h1><p>Same marbles in the same places on every board, so only the look changes. The two lines mark the match row.</p><p><a href="#roll">Try rolling and not rolling</a></p></div>
'''+'\n'.join(out)+'''
<section id="roll"><div class="txt"><h2>Roll or slide?</h2><p>Drag any column up or down, or the middle row left or right. One swipe moves one step. Nothing clears here; this is only for feel. To scroll the page, use the space between the boards.</p></div>
<div class="try"><div class="hint"><b>A. Rolls</b><br>Marbles turn exactly as far as your finger moves. The shine stays still.</div><canvas class="drag" id="dragRoll" aria-label="Board where marbles roll"></canvas></div>
<div class="try"><div class="hint"><b>B. Slides</b><br>Marbles move without turning.</div><canvas class="drag" id="dragSlide" aria-label="Board where marbles slide"></canvas></div>
</section>
<p class="note">* Simulated colour blindness, full strength: no green (deuteranopia), no red (protanopia), no blue (tritanopia). "Closest two colours" is the measured gap between the two most alike marbles (CIEDE2000); higher is easier. The colours on 45 marbles are averages over the whole marble.</p>
</div>
<script>/*ENGINE*/</script><script>
(function(){var boards=[];['dragRoll','dragSlide'].forEach(function(id,i){var c=document.getElementById(id);
try{boards.push(new Marbles.Drag(c,0,i===0))}catch(e){var p=document.createElement('p');p.className='hint';p.textContent='This browser cannot show the draggable board (it needs WebGL 2).';c.replaceWith(p)}});
var t;addEventListener('resize',function(){clearTimeout(t);t=setTimeout(function(){boards.forEach(function(b){b.redraw()})},200)});window.boards=boards})();
</script></body></html>
'''
js=open('tools/art/marbles.js',encoding='utf8').read()
assert '</script' not in js
html=html.replace('/*ENGINE*/',js)
open('docs/art/marbles.html','w',encoding='utf8',newline='\n').write(html.replace('The colours on 45 marbles are averages over the whole marble.','Both use the average colour of each whole marble.'))
