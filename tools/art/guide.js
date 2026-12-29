/* Draws the style guide page: menu, Settings, both boards and the power-ups. Needs marble.js.
   grid(), LOOKS and MOTION hold the numbers in docs/art/style-guide.md; port those. */
(function(){
'use strict';
var X=Marble,INK='#1E1A1C',PAPER='#F6F1E8',FLAT=['#FF8B74','#8FC3FF','#8ADFA9','#FFD361','#B99CF2','#BDEDF3'],COLS=5,ROWS=9,MID=4,P;
var SET={look:'spill',power:'symbol',strong:false},STYLE={surface:0,symbol:1,shape:2};
var STILL=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function clamp(v){return v<0?0:v>1?1:v}
function out3(u){return 1-Math.pow(1-clamp(u),3)}
function mix(a,b,k){function h(s,i){return parseInt(s.substr(i,2),16)}return'#'+[1,3,5].map(function(i){return Math.round(h(a,i)+(h(b,i)-h(a,i))*k).toString(16).padStart(2,'0')}).join('')}
function rng(s){return function(){s=s+0x6D2B79F5|0;var t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function pose(r){var m=X.REST;for(var i=0;i<8;i++){var h=r()<.35,d=r()<.5?1:-1;m=X.roll(m,h?d:0,h?0:d)}return m}
// ---------- one grid for both looks ----------
function grid(W,H,it,ib){var bar=Math.max(4,ib-16),over=it+76+3+44+bar,p=Math.floor(Math.min(76,(Math.min(W,480)-35)/5,(H-over)/9)),slack=Math.max(0,H-over-9*p),y=it+76+Math.floor(slack*.75);
  return{W:W,H:H,p:p,x:(W-5*p)/2,y:y,bar:Math.min(H-bar-44,y+9*p+16),it:it,head:y-14}}
// ---------- the clip: a rolling swipe, then a chain of five, at the times in src/playback.js ----------
var CH=[[1,3,0],[0,2,1],[1,4,3],[0,3,2],[0,4,4]],SLIDECOL=2,T={hold:500,drag:380,slide:220,pause:70,pop:130,fall:220,land:90,after:1600},BONUS={3:0,4:20,5:50};
var S=(function(){var r=rng(41),g=[],c,y;function ball(col,row,k,at){return{c:k,m:pose(r),moves:[],x:col,y:row,born:at||0,pop:null}}
  var need=[[],[],[],[],[]];CH.forEach(function(s){for(c=s[0];c<=s[1];c++)need[c].push(s[2])});var after=[];for(c=0;c<COLS;c++){after[c]=[];for(y=0;y<ROWS;y++)after[c][y]=null;need[c].slice(0,5).forEach(function(k,i){after[c][MID-i]=k})}
  var fixed={'0,0':3,'0,1':0,'3,0':1,'4,0':0,'4,1':2,'4,2':1};Object.keys(fixed).forEach(function(k){var p=k.split(',');if(after[p[0]][p[1]]==null)after[p[0]][p[1]]=fixed[k]});
  var low=[[3,0,4,2],[4,1,2,1],[0,3,4,3],[4,2,1,0],[1,3,0,4]];for(c=0;c<COLS;c++)for(y=0;y<4;y++)after[c][5+y]=low[c][y];
  for(c=0;c<COLS;c++)for(y=0;y<ROWS;y++)g.push(ball(c,c===SLIDECOL?(y-1+ROWS)%ROWS:y,after[c][y]));
  var t=T.hold,end=T.hold+T.drag+T.slide;g.forEach(function(b){if(b.x===SLIDECOL)b.moves.push({t0:t,t1:end,kind:'swipe'})});var pos={};g.forEach(function(b){pos[b.x+','+(b.x===SLIDECOL?(b.y+1)%ROWS:b.y)]=b});
  var ev=[],fresh=[[1,4,0,2,3],[3,1,2,4,0],[2,4,1,0,1],[4,0,3,1,2],[0,2,4,3,1]],nf=[0,0,0,0,0];t=end;
  CH.forEach(function(s,n){var k=Math.max(.6,1-.1*n);t+=T.pause*k;var size=s[1]-s[0]+1;ev.push({n:n,t:t,k:k,c:s[2],size:size,cx:(s[0]+s[1]+1)/2,points:(size*10+BONUS[size])*(n+1)});for(c=s[0];c<=s[1];c++){pos[c+',4'].pop=t;pos[c+',4'].k=k}t+=T.pop*k;
    for(c=s[0];c<=s[1];c++){for(y=MID;y>0;y--){var b=pos[c+','+(y-1)];b.moves.push({t0:t,t1:t+T.fall*k,kind:'fall'});pos[c+','+y]=b}var q=ball(c,-1,fresh[c][nf[c]++],t);q.moves.push({t0:t,t1:t+T.fall*k,kind:'fall'});g.push(q);pos[c+',0']=q}t+=(T.fall+T.land)*k});
  return{balls:g,ev:ev,end:t,total:t+T.after}})();
function swipeAt(t){var u=(t-T.hold)/T.drag;return u<=0?0:u<1?.62*(u*u*(3-2*u)):.62+.38*out3((t-T.hold-T.drag)/T.slide)}
// a marble is never bigger than its distance to the edge of the board, so nothing leaves the board
function edge(y){return clamp(Math.min(y,ROWS-y)/X.R)}
function stateAt(t){var l=[];S.balls.forEach(function(b){if(t<b.born)return;var dy=0;b.moves.forEach(function(m){if(t<=m.t0)return;var u=clamp((t-m.t0)/(m.t1-m.t0));dy+=m.kind==='swipe'?swipeAt(t):u>=1?1:Math.pow(u,1.7)});
    var o={x:b.x+.5,y:b.y+dy+.5,c:b.c,m:X.roll(b.m,0,dy),pop:0};if(b.pop!=null&&t>=b.pop){o.pop=t-b.pop+.01;o.k=b.k}if(o.y>ROWS+.5)o.y-=ROWS;
    [o.y,o.y-ROWS].forEach(function(y){var s=edge(y);if(s>.05&&y>0&&y<ROWS)l.push(Object.assign({},o,{y:y,s:s}))})});
  var ev=S.ev.filter(function(e){return t>=e.t});return{list:l,ev:ev,t:t,score:1240+ev.reduce(function(a,e){return a+e.points},0),finger:t>T.hold-120&&t<T.hold+T.drag+60?{x:SLIDECOL+.5,y:2.1+Math.min(.62,swipeAt(t)),a:clamp((t-T.hold+120)/120)*clamp((T.hold+T.drag+60-t)/60)}:null}}
var PLAY=[0,2,1,4,3, 3,1,0,2,1, 1,4,4,0,2, 2,0,3,1,4, 4,1,0,3,1, 0,3,2,4,0, 3,4,1,2,2, 1,0,4,3,0, 2,3,1,0,4],HARD={3:5,9:5,14:5,16:5,24:5,26:5,32:5,40:5};
var ON={7:[1],12:[4,8],23:[7],31:[3],35:[5]};
function still(hard){var r=rng(9);return{list:PLAY.map(function(c,i){var u=ON[i]||[0];return{x:i%5+.5,y:Math.floor(i/5)+.5,c:hard&&HARD[i]!=null?HARD[i]:c,m:pose(r),s:1,pop:0,u:u[0],n:u[1]}}),ev:[],t:0,score:1240}}
// ---------- drawing ----------
var sh=(function(){var c=document.createElement('canvas');c.width=c.height=256;var x=c.getContext('2d'),g=x.createRadialGradient(128,128,50,128,128,126);g.addColorStop(0,'rgba(52,34,30,.62)');g.addColorStop(.62,'rgba(52,34,30,.26)');g.addColorStop(1,'rgba(52,34,30,0)');x.fillStyle=g;x.fillRect(0,0,256,256);return c})();
function shadow(x,q){function s(cx,cy,r){var k=r*1.26;x.drawImage(sh,cx+r*.14-k,cy+r*.2-k,k*2,k*2)}if(q.v===2&&q.u===5){s(q.x+q.r*.46,q.y-q.r*.16,q.r*.54);s(q.x-q.r*.46,q.y+q.r*.16,q.r*.54)}else s(q.x,q.y,q.r*(q.v===2&&q.u>1?.9:1))}
function marbles(x,l,ground,near,sc,noHelp){if(!l.length)return;var W=x.canvas.width,H=x.canvas.height,cv=P.paint(W,H,l.map(function(q){return Object.assign({},q,{x:q.x*sc,y:q.y*sc,r:q.r*sc})}),ground,near*sc,SET.strong&&!noHelp);x.save();x.setTransform(1,0,0,1,0,0);x.drawImage(cv,0,0,W,H,0,0,W,H);x.restore()}
function text(x,s,cx,cy,size,col,maxw){x.font='400 '+size+'px Dela';var w=x.measureText(s).width;if(maxw&&w>maxw){size*=maxw/w;x.font='400 '+size+'px Dela'}x.textAlign='center';x.fillStyle=col;x.fillText(s,cx,cy+size*.37)}
function beat(n,t){if(STILL||n>3)return 0;return .5-.5*Math.cos(t/(n>1?1000:500)*2*Math.PI)}
function board(x,L,st,ground,sc,gone){var l=[];st.list.forEach(function(q){var r=L.p*X.R*q.s;if(q.pop){var u=q.pop/(T.pop*q.k);if(gone||u>=1)return;r*=u<.35?1+.1*u/.35:1.1*(1-Math.pow((u-.35)/.65,2))}
    l.push({x:L.x+q.x*L.p,y:L.y+q.y*L.p,r:r,c:q.c,m:q.m,u:q.u||0,n:q.n,v:STYLE[SET.power],beat:q.u===4?beat(q.n,st.now||0):0,dim:q.pop?.35*clamp(q.pop/60):0})});
  l.forEach(function(q){shadow(x,q)});marbles(x,l,ground,L.p,sc);
  if(st.finger){var f=st.finger;x.globalAlpha=f.a;x.fillStyle='rgba(255,255,255,.55)';x.strokeStyle=INK;x.lineWidth=2.5;x.beginPath();x.arc(L.x+f.x*L.p,L.y+f.y*L.p,21,0,7);x.fill();x.stroke();x.globalAlpha=1}}
function chainLabel(x,L,st){var e=st.ev[st.ev.length-1];if(!e)return;var a=st.t-e.t;if(a>30&&a<(T.pop+190)*e.k)text(x,e.n?'Chain '+(e.n+1):'+'+e.points,L.x+e.cx*L.p,L.y+4.5*L.p,L.p*.72*(.7+.3*clamp((a-30)/70)),INK,e.size*L.p-14)}
// the big marble only grows up and out: its lowest point never moves
function bigR(L,ev,t){var E=0;ev.forEach(function(e){var a=clamp((t-e.t-T.pop*e.k)/200);E+=({3:1,4:1.5,5:2.2})[e.size]*out3(a)});var r0=Math.round(88+L.head/2),back=t>S.end+500?1-out3((t-S.end-500)/450):1;return{r0:r0,r:r0+r0*.9*(1-Math.exp(-E/3))*back}}
var BIGPOSE=X.mul(X.rot('x',.5),X.rot('z',.9));
var LOOKS={
 spill:{ground:PAPER,paint:function(x,L,st,sc){var W=L.W,cy=L.y+4.5*L.p,ev=st.ev,t=st.t;x.fillStyle=PAPER;x.fillRect(0,0,W,L.H);
    // newest pool: 100% colour as it lands, then dries to 55%. The one before: 25%. Older ones: 10%.
    ev.forEach(function(e,i){var R=({3:1.75,4:2.35,5:2.9})[e.size]*L.p*out3((t-e.t)/340),k=1-.45*out3((t-e.t-80)/200);for(var j=i+1;j<ev.length;j++){R+=({3:1.0,4:1.2,5:1.45})[ev[j].size]*L.p*out3((t-ev[j].t)/340);var to=j===i+1?.25:.10;k+=(to-k)*out3((t-ev[j].t)/200)}
      x.fillStyle=mix(PAPER,FLAT[e.c],k);x.beginPath();x.arc(L.x+e.cx*L.p,cy,R,0,7);x.fill()});
    if(t>S.end+350){x.fillStyle=PAPER;x.beginPath();x.arc(W/2,cy,out3((t-S.end-350)/600)*Math.hypot(W,L.H)*.62,0,7);x.fill()}
    x.fillStyle=INK;[4,5].forEach(function(r){x.fillRect(0,L.y+r*L.p-1.5,W,3)});board(x,L,st,PAPER,sc);chainLabel(x,L,st)}},
 big:{ground:'#F1D8CD',paint:function(x,L,st,sc,o){var W=L.W,cy=L.y+4.5*L.p,G=this.ground,t=st.t,ev=st.ev,h=L.head;x.fillStyle=G;x.fillRect(0,0,W,L.H);
    var turn=0,col=1,R=bigR(L,ev,t),r=R.r;ev.forEach(function(e){var a=clamp((t-e.t-T.pop*e.k)/200);turn+=out3(a);if(a>.05)col=e.c});
    var last=ev[ev.length-1],glow=last?clamp(1-(t-last.t)/500):0;x.fillStyle='#FFF9F4';x.fillRect(0,cy-L.p/2,W,L.p);if(glow){x.globalAlpha=glow;x.fillStyle=FLAT[last.c];x.fillRect(0,cy-L.p/2,W,L.p);x.globalAlpha=1}
    var y=h-r,ring=r+9,q=r+34;x.drawImage(sh,W/2+6-q,y+8-q,q*2,q*2);
    var half=Math.acos(Math.max(-1,Math.min(1,-y/ring)));if(ring*Math.sin(half)>W/2)half=Math.asin(W/2/ring);
    x.lineCap='round';x.lineWidth=8;x.strokeStyle='rgba(30,26,28,.16)';x.beginPath();x.arc(W/2,y,ring,0,7);x.stroke();x.strokeStyle=INK;x.beginPath();x.arc(W/2,y,ring,Math.PI/2+half,Math.PI/2+half-2*half*(o.relax?.62:.70),true);x.stroke();
    marbles(x,[{x:W/2,y:y,r:r,c:col,soft:1,u:0,m:X.mul(BIGPOSE,X.rot('x',-turn*1.1))}],G,1,sc,true);
    board(x,L,st,G,sc,true);
    // matched marbles shrink to small beads at once, then run up into the big one, so they hide nothing
    var fly=[];st.list.forEach(function(b){if(!b.pop)return;var u=b.pop/300;if(u>=1)return;var v=u*u*(3-2*u),s=1-.64*out3(b.pop/110),x0=L.x+b.x*L.p,y0=L.y+b.y*L.p;fly.push({x:x0+(W/2-x0)*v,y:y0+(h-r*.2-y0)*v,r:L.p*X.R*s*(u>.85?1-(u-.85)*6:1),c:b.c,u:0,m:X.roll(b.m,(W/2-x0)*v/L.p,(h-y0)*v/L.p)})});marbles(x,fly,G,1,sc);
    chainLabel(x,L,st);
    var ink=col===3||col===5?INK:'#fff',size=Math.min(40,(h-L.it)*.5),at=L.it+(h-L.it)*.37,half2=Math.sqrt(Math.max(0,r*r-Math.pow(at+size*.4-y,2)));text(x,st.score.toLocaleString('en-US'),W/2,at,size,ink,2*half2-20);
    x.font='700 16px FamiljenX';x.textAlign='center';x.fillStyle=ink;x.fillText(o.relax?'Level 4':'0:42 left',W/2,h-11)}}
};
// ---------- icons ----------
var IC={back:{l:['M15 4.5 7.5 12l7.5 7.5']},pause:{f:['M6 4.5h4v15H6z','M14 4.5h4v15h-4z']},restart:{l:['M19 13a7 7 0 1 1-2.3-6.2','M17.6 2.8v4.6H13']},settings:{l:['M3.5 7h9M18.5 7h2M3.5 17h2M11.5 17h9'],f:['M15.5 4.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z','M8.5 14.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z']},board:{f:['M3.5 20v-8h5v8z','M9.5 20V4h5v16z','M15.5 20v-5.5h5V20z']},help:{l:['M8 8.6a4 4 0 1 1 6.2 3.3c-1.5 1-2.2 1.7-2.2 3.4'],f:['M12 18.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6z']},tick:{l:['M5 12.5 10 17.5 19.5 7']}};
function icon(n,s){var i=IC[n],o='<svg viewBox="0 0 24 24" width="'+(s||24)+'" height="'+(s||24)+'" aria-hidden="true">';(i.f||[]).forEach(function(p){o+='<path d="'+p+'" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'});(i.l||[]).forEach(function(p){o+='<path d="'+p+'" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'});return o+'</svg>'}
function btn(n,l){return'<button class="ib" aria-label="'+l+'">'+icon(n)+'</button>'}
// ---------- screens ----------
function hud(look,o,L){var top=look==='spill'?'<div class="a-top" style="top:'+(L.it+3)+'px"><div><b class="score">1,240</b><i class="sub">Score</i></div><div class="r">'+(o.relax?'<b class="sm">Level 4</b><u><s style="width:62%"></s></u>':'<b>0:42</b><i>Time left</i>')+'</div></div>':'';
  return top+'<div class="bar" style="top:'+L.bar+'px"><span>'+btn('back','Back')+btn('restart','Restart')+'</span><em class="st">Streak 3</em>'+btn('pause','Pause')+'</div>'}
var MENU='<h3>Marble<br>Mayhem</h3><p class="best">Best score <b>12,480</b></p><button class="m1"><b>Time Blast</b><span>1 minute, power-ups</span></button><div class="m2"><b>Relax</b><span>No timer</span><button class="ink">Resume</button><button class="ghost">New game</button></div><div class="seg" role="group" aria-label="Difficulty"><button class="on">Easy</button><button>Hard</button></div><div class="foot"><button>'+icon('board')+'<span>Leaderboard</span></button><button>'+icon('help')+'<span>How to play</span></button><button>'+icon('settings')+'<span>Settings</span></button></div>';
// two fixed layouts: 390 wide (790 or taller) and 360 wide; centred in anything bigger
function menuBox(W,H){var tall=H>=790&&W>=390,w=Math.min(W,tall?390:360),h=Math.min(H,tall?844:700);return{tall:tall,x:(W-w)/2,y:(H-h)/2,w:w,h:h}}
function menuPaint(x,W0,H0,sc){var b=menuBox(W0,H0),W=b.w,H=b.tall?844:640,k=b.tall?1:.76;x.fillStyle=PAPER;x.fillRect(0,0,W0,H0);x.translate(b.x,b.y);[[W*.80,H*.375,205*k,3],[W*.19,H*.625,185*k,2]].forEach(function(c){x.fillStyle=FLAT[c[3]];x.beginPath();x.arc(c[0],c[1],c[2],0,7);x.fill()});
  var r=rng(5),l=[{x:W*.27,y:H*.375,r:62*k,c:3},{x:W*.79,y:H*.60,r:62*k,c:2},{x:W*.92,y:H*.125,r:46*k,c:0}];l.forEach(function(q){q.u=0;q.m=pose(r);shadow(x,q);q.x+=b.x;q.y+=b.y});marbles(x,l,PAPER,1,sc)}
function card(g,v,name,w,h){return'<button class="card" role="radio" aria-checked="'+(SET[g]===v)+'" data-set="'+g+':'+v+'" style="width:'+w+'px"><canvas data-prev="'+g+':'+v+'" data-w="'+(w-6)+'" data-h="'+h+'"></canvas><span>'+icon('tick',18)+name+'</span></button>'}
function toggle(name,note,on,attr,extra){return'<button class="row" role="switch" aria-checked="'+on+'" '+(attr||'')+'><span><b>'+name+'</b><i>'+note+'</i>'+(extra||'')+'</span><u class="sw"></u></button>'}
function settings(W){var in_=W-32,a=Math.floor((in_-10)/2),b=Math.floor((in_-16)/3);
  return'<div class="bar2">'+btn('back','Back')+'<h3>Settings</h3></div><div class="list"><h4 id="s1">Board look</h4><div class="cards" role="radiogroup" aria-labelledby="s1">'+card('look','spill','Spill',a,96)+card('look','big','The big one',a,96)+'</div><h4 id="s2">Power-ups</h4><div class="cards" role="radiogroup" aria-labelledby="s2">'+card('power','symbol','Symbol',b,84)+card('power','shape','Shape',b,84)+card('power','surface','Surface',b,84)+'</div>'+
  toggle('Stronger shapes','Makes the shape in each colour easier to see. Helps with colour blindness.',SET.strong,'data-set="strong:x"','<canvas data-prev="strong:x" data-w="206" data-h="34"></canvas>')+toggle('Sound','Marbles, matches and power-ups',true)+toggle('Vibration','Android only',true)+toggle('Tap to move','Tap a column or the middle row instead of swiping',false)+'</div>'}
function preview(c){var g=c.dataset.prev.split(':'),w=+c.dataset.w,h=+c.dataset.h,s=3,x=c.getContext('2d'),l=[],r=rng(8),i;c.width=w*s;c.height=h*s;c.style.width=w+'px';c.style.height=h+'px';x.setTransform(s,0,0,s,0,0);function go(gr,near){l.forEach(function(q){q.m=q.m||pose(r);shadow(x,q)});marbles(x,l,gr,near,s)}
  if(g[0]==='look'){var p=Math.min(w/5,33),big=g[1]==='big',cy=big?h-p*.62:h*.5;x.fillStyle=LOOKS[g[1]].ground;x.fillRect(0,0,w,h);
    if(big){x.fillStyle='#FFF9F4';x.fillRect(0,cy-p/2,w,p);var R=60,y=cy-p/2-9-R;x.strokeStyle='rgba(30,26,28,.16)';x.lineWidth=4;x.beginPath();x.arc(w/2,y,R+4,0,7);x.stroke();x.strokeStyle=INK;x.beginPath();x.arc(w/2,y,R+4,Math.PI*.95,Math.PI*.38,true);x.stroke();marbles(x,[{x:w/2,y:y,r:R,c:1,u:0,soft:1,m:BIGPOSE}],LOOKS.big.ground,1,s,true);text(x,'1,240',w/2,y+R*.62,19,'#fff')}
    else{x.fillStyle=mix(PAPER,FLAT[1],.25);x.beginPath();x.arc(w*.5,cy,w*.47,0,7);x.fill();x.fillStyle=mix(PAPER,FLAT[0],.55);x.beginPath();x.arc(w*.5,cy,w*.30,0,7);x.fill();x.fillStyle=INK;x.fillRect(0,cy-p/2-1,w,2);x.fillRect(0,cy+p/2-1,w,2)}
    [3,0,0,0,1].forEach(function(k,i){l.push({x:w/2+(i-2)*p,y:cy,r:p*X.R,c:k,u:0})});return go(LOOKS[g[1]].ground,p)}
  if(g[0]==='power'){x.fillStyle='#fff';x.fillRect(0,0,w,h);r0=Math.min(21,w/5);[[1,0,-1,-.98],[4,1,1,-.98,3],[3,2,-1,.98],[7,0,1,.98]].forEach(function(b){l.push({x:w/2+b[2]*(r0+3),y:h/2+b[3]*(r0*.98),r:r0,c:b[1],u:b[0],n:b[4],v:STYLE[g[1]]})});return go('#FFFFFF',1)}
  x.fillStyle=PAPER;x.fillRect(0,0,w,h);for(i=0;i<6;i++)l.push({x:15+i*34.5,y:16,r:14,c:i,u:0});go(PAPER,1)}
var r0;
var phones=[];
function Phone(el){var a=el.dataset.phone.split(' ');this.el=el;this.kind=a[0];this.look=a[1];this.W=390;this.H=844;this.it=47;this.ib=34;this.o={relax:false};el.innerHTML='<canvas></canvas><div class="ui"></div>';this.cv=el.firstChild;this.ui=el.lastChild;this.t=this.kind==='peak'?peak(this.look):0;this.build()}
Phone.prototype={build:function(){var W=this.W,H=this.H,s=this.sc=Math.min(3,Math.max(2,window.devicePixelRatio||1)),c=this.cv,e=this.el;c.width=W*s;c.height=H*s;c.style.width=e.style.width=W+'px';c.style.height=e.style.height=H+'px';this.L=grid(W,H,this.it,this.ib);
    e.className='phone '+(this.kind==='menu'||this.kind==='settings'?'spill':this.look)+' '+this.kind+((this.kind==='menu'?!menuBox(W,H).tall:H<700)?' short':'');var u=this.ui.style,mb=menuBox(W,H),cw=this.kind==='menu'?mb.w:Math.min(W,this.kind==='settings'?480:450);u.left=(W-cw)/2+'px';u.right='auto';u.width=cw+'px';u.top=this.kind==='menu'?mb.y+'px':0;u.bottom='auto';u.height=(this.kind==='menu'?mb.h:H)+'px';this.ui.innerHTML=this.kind==='menu'?MENU:this.kind==='settings'?settings(cw):hud(this.look,this.o,this.L);this.ui.querySelectorAll('[data-prev]').forEach(preview);this.draw(this.t)},
  draw:function(t,now){var x=this.cv.getContext('2d');this.t=t;x.setTransform(this.sc,0,0,this.sc,0,0);if(this.kind==='settings'){x.fillStyle=PAPER;x.fillRect(0,0,this.W,this.H);return}if(this.kind==='menu')return menuPaint(x,this.W,this.H,this.sc);
    var st=this.kind==='play'?still(this.look==='big'):stateAt(t);st.now=now||0;var k=SHAKE&&this.kind==='peak'&&!STILL?shake(st.ev,t):0;x.fillStyle=LOOKS[this.look].ground;x.fillRect(0,0,this.W,this.H);x.translate(k,0);LOOKS[this.look].paint(x,this.L,st,this.sc,this.o);
    if(this.kind==='peak'){var s=this.ui.querySelector('.score'),n=st.ev.length,c=this.ui.querySelector('.st');if(s)s.textContent=st.score.toLocaleString('en-US');c.textContent=n>1?'Chain '+n:'Streak 3'}}};
// shake: bombs, and chain step 4 and later. Sideways only, and the buttons stay still.
var SHAKE=false;function shake(ev,t){var e=ev[ev.length-1];if(!e||e.n<3)return 0;var u=(t-e.t)/240;return u>=1?0:4*(1-u)*Math.sin(u*6*Math.PI)}
var last=S.ev[4],PEAK=last.t+T.pop*last.k+22;function peak(){return PEAK}
function sheet(c){var v=+c.dataset.sheet,W=390,p=78,s=3,r=rng(21),x=c.getContext('2d'),l=[],k,row;c.width=W*s;c.height=(5*p+8)*s;x.setTransform(s,0,0,s,0,0);x.fillStyle=PAPER;x.fillRect(0,0,W,5*p+8);
  var A=[[1,0],[2,1],[3,2],[5,3],[6,5]],B=[[4,4,8],[4,1,3],[4,0,1],[7,0],[0,2]];for(row=0;row<4;row++)for(k=0;k<5;k++){var b=(row<2?A:B)[k];l.push({x:(k+.5)*p,y:(row+.5)*p,r:33.9,c:row%2&&b[0]&&b[0]<7?(b[1]+3)%6:b[1],u:b[0],n:b[2],v:v,m:pose(r)})}
  A.concat(B.slice(0,4)).forEach(function(b,i){l.push({x:W/9*(i+.5),y:4.5*p,r:W/9*.47,c:b[1],u:b[0],n:b[2],v:v,m:pose(r)})});l.forEach(function(q){shadow(x,q)});marbles(x,l,PAPER,1,s,!SET.strong);
  var y0=Math.round((4*p+6)*s),d=x.getImageData(0,y0,c.width,c.height-y0),a=d.data;for(var i=0;i<a.length;i+=4)a[i]=a[i+1]=a[i+2]=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];x.putImageData(d,0,y0)}
function refresh(){phones.forEach(function(p){p.build()});document.querySelectorAll('[data-sheet]').forEach(sheet)}
function start(){P=new X.Painter();document.querySelectorAll('[data-phone]').forEach(function(e){phones.push(new Phone(e))});document.querySelectorAll('[data-sheet]').forEach(sheet);
  document.querySelectorAll('[data-icon]').forEach(function(c){var n=+c.dataset.icon,s=3,x=c.getContext('2d');c.width=c.height=n*s;x.scale(s,s);x.fillStyle=PAPER;x.fillRect(0,0,n,n);[[.30,.36,.74,0],[.42,.45,.56,1],[.52,.53,.42,3]].forEach(function(r){x.fillStyle=FLAT[r[3]];x.beginPath();x.arc(n*r[0],n*r[1],n*r[2],0,7);x.fill()});var l=[{x:n*.57,y:n*.57,r:n*.29,c:0,u:0,m:pose(rng(12))}];shadow(x,l[0]);marbles(x,l,'#FFD361',1,s,true)});
  document.addEventListener('click',function(e){var b=e.target.closest('[data-set]');if(b){var a=b.dataset.set.split(':');SET[a[0]]=a[0]==='strong'?!SET.strong:a[1];refresh();fit();var again=document.querySelector('[data-set="'+b.dataset.set+'"]');if(again)again.focus({preventScroll:true});return}
    b=e.target.closest('[data-relax]');if(b){var on=b.dataset.on!=='1';b.dataset.on=on?'1':'0';b.textContent=on?'Show Time Blast':'Show Relax';phones.forEach(function(p){if(p.kind==='play'&&p.look===b.dataset.relax){p.o.relax=on;p.build()}});return}
    b=e.target.closest('[data-play]');if(b){var p=phones.find(function(p){return p.kind==='peak'&&p.look===b.dataset.play});p.on=!p.on;b.textContent=p.on?'Stop at the peak':'Play the clip';var me=p.run=(p.run||0)+1,t0=null;SHAKE=true;if(!p.on){SHAKE=false;p.draw(peak(p.look));return}requestAnimationFrame(function f(n){if(me!==p.run)return;if(t0===null)t0=n;p.draw((n-t0)%S.total);requestAnimationFrame(f)})}});
  document.querySelectorAll('[data-size]').forEach(function(s){s.onchange=function(){var a=s.value.split('x');phones.forEach(function(p){p.W=+a[0];p.H=+a[1];p.it=+a[2];p.ib=+a[3];p.build()});fit()}});
  function fit(){var w=Math.min(document.documentElement.clientWidth,390);document.querySelectorAll('.slot').forEach(function(s){var p=s.firstElementChild,k=Math.min(1,w/p.offsetWidth);p.style.transform=k<1?'scale('+k+')':'';s.style.height=p.offsetHeight*k+'px'})}
  fit();addEventListener('resize',fit);window.guide={phones:phones,S:S,PEAK:PEAK,SET:SET,refresh:refresh,grid:grid,bigR:bigR,P:P,X:X,pose:pose,rng:rng,PLAY:PLAY,stateAt:stateAt,FLAT:FLAT}}
Promise.all(['400 20px Dela','700 20px FamiljenX'].map(function(f){return document.fonts.load(f)})).then(start,start);
})();
