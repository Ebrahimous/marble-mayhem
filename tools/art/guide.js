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
// ---------- combo numbers (rules and scores: src/combo.js) ----------
var BURST=8,WINDOW=2000,BONUS_BURST=300,T={drag:170,slide:220,pause:70,pop:130,fall:220,land:90,think:250},SIZE={3:0,4:20,5:50};
// ---------- the clips: a small game, played by a script, at the times in src/playback.js ----------
// plan: how many matches each turn makes. The board, the refills and the moves are all real.
function match(b){for(var a=0;a<3;a++){var e=a;while(e<4&&b[e+1][MID].c===b[a][MID].c)e++;if(e-a>=2)return[a,e]}return null}
function shift(b,mv){var n=b.map(function(c){return c.slice()}),i;if(mv.row){for(i=0;i<COLS;i++)n[(i+mv.d+COLS)%COLS][MID]=b[i][MID]}else for(i=0;i<ROWS;i++)n[mv.c][(i+mv.d+ROWS)%ROWS]=b[mv.c][i];return n}
var MOVES=[];[1,-1].forEach(function(d){for(var c=0;c<COLS;c++)MOVES.push({c:c,d:d});MOVES.push({row:1,d:d})});
function settle(b,q){var out=[],m;b=b.map(function(c){return c.slice()});q=q.slice();while((m=match(b))&&out.length<9){out.push({a:m[0],b:m[1],c:b[m[0]][MID].c});for(var c=m[0];c<=m[1];c++){b[c].splice(MID,1);b[c].unshift({c:FRESH[c][q[c]++%40]})}}return{b:b,q:q,m:out}}
var FRESH;
function plan(seed,want){var r=rng(seed),b=[],c,y;FRESH=[];for(c=0;c<COLS;c++){b[c]=[];FRESH[c]=[];for(y=0;y<ROWS;y++)b[c][y]={c:Math.floor(r()*5)};for(y=0;y<40;y++)FRESH[c].push(Math.floor(r()*5))}if(match(b))return null;
  var start=b,q=[0,0,0,0,0],turns=[],lastC=-1,swipes=0;for(var w=0;w<want.length;w++){var ok=null,sh=MOVES.map(function(m){return[r(),m]}).sort(function(a,b){return a[0]-b[0]}).map(function(p){return p[1]});
      function good(list,bb){var z=settle(bb,q);if(z.m.length!==want[w]||z.m[0].c===lastC||(z.m[1]&&z.m[1].c===z.m[0].c))return false;ok={list:list,z:z};return true}
      sh.some(function(m){return good([m],shift(b,m))})||sh.some(function(m){var n=shift(b,m);if(match(n))return false;return sh.some(function(k){return k!==m&&!(k.c===m.c&&!k.row&&!m.row)&&good([m,k],shift(n,k))})});
      if(!ok)return null;turns.push(ok.list);swipes+=ok.list.length;b=ok.z.b;q=ok.z.q;lastC=ok.z.m[ok.z.m.length-1].c}
  return{start:start,turns:turns,swipes:swipes,seed:seed}}
function film(p,think){var r=rng(p.seed+5),balls=[],b,t=500,ev=[],swipes=[],q=[0,0,0,0,0],n=0,bank=0;
  function ball(c,x,y,at){var o={c:c,born:at,pop:null,segs:[{t0:at,t1:at,x:x,y:y,dx:0,dy:0,m:pose(r)}]};balls.push(o);return o}
  function go(o,t0,t1,x,y,dx,dy,kind){var l=o.segs[o.segs.length-1];o.segs.push({t0:t0,t1:t1,x:x,y:y,dx:dx,dy:dy,kind:kind,m:X.roll(l.m,l.dx,l.dy)})}
  plan(p.seed,[]);b=p.start.map(function(c,x){return c.map(function(o,y){return ball(o.c,x,y,0)})});
  p.turns.forEach(function(list){list.forEach(function(mv){var t1=t+T.drag+T.slide,i;swipes.push({t:t,mv:mv});if(mv.row)for(i=0;i<COLS;i++)go(b[i][MID],t,t1,i,MID,mv.d,0,'swipe');else for(i=0;i<ROWS;i++)go(b[mv.c][i],t,t1,mv.c,i,0,mv.d,'swipe');b=shift(b,mv);
      var m,k=0;t=t1;while((m=match(b))){var v=Math.max(.6,1-.1*k),size=m[1]-m[0]+1,c;n++;t+=T.pause*v;var pts=size*10+SIZE[size],pay=0;bank+=Math.round(pts*Math.min(1,(n-1)*.25));if(n%BURST===0){pay=bank+BONUS_BURST;bank=0}
        var e={n:n,k:v,t:t,c:b[m[0]][MID].c,size:size,cx:(m[0]+m[1]+1)/2,points:pts,pay:pay};ev.push(e);for(c=m[0];c<=m[1];c++){var o=b[c][MID];o.pop=t;o.k=v;o.wait=size===5?35*v*Math.abs(c-2):0;o.len=(size===5?60:T.pop)*v}t+=T.pop*v;
        for(c=m[0];c<=m[1];c++){for(var y=MID-1;y>=0;y--)go(b[c][y],t,t+T.fall*v,c,y,0,1,'fall');b[c].splice(MID,1);var f=ball(FRESH[c][q[c]++%40],c,-1,t);go(f,t,t+T.fall*v,c,-1,0,1,'fall');b[c].unshift(f)}t+=(T.fall+T.land)*v;e.land=t;k++}
      if(!k)t+=60});t+=think||T.think});
  var end=ev[ev.length-1].land+WINDOW;
  // the free wild marble: one that stays put, away from the match row
  ev.forEach(function(e){if(e.n%BURST)return;var best=balls.filter(function(o){if(o.pop!=null||o.born>e.t)return false;var l=o.segs[o.segs.length-1];return l.t0<=e.t&&l.y+l.dy!==MID&&l.x+l.dx!==2});e.wild=best[Math.floor(best.length*.75)];if(e.wild)e.wild.wildAt=e.t+700});
  return{balls:balls,ev:ev,swipes:swipes,end:end,bank:bank,total:end+1500}}
var FILMS={A:film(plan(60539,[1,1,1,2,1,1,1,1,1])),B:film(plan(60539,[1,1,1,2])),C:film(plan(18329,[1,1,1]),1100)};
function swipeAt(u,d){u*=d/T.drag;return u<=0?0:u<1?.62*(u*u*(3-2*u)):.62+.38*out3((u-1)*T.drag/T.slide)}
// a marble is never bigger than its distance to the edge of the board, so nothing leaves the board
function edge(v,n){return clamp(Math.min(v,n-v)/X.R)}
function stateAt(F,t){var l=[];F.balls.forEach(function(b){if(t<b.born)return;var g=b.segs[0];b.segs.forEach(function(s){if(t>=s.t0)g=s});var d=g.t1-g.t0,u=d?clamp((t-g.t0)/d):1;u=g.kind==='swipe'?swipeAt(u,d):u>=1?1:Math.pow(u,1.7);
    var x=g.x+g.dx*u+.5,y=g.y+g.dy*u+.5,o={c:b.c,m:X.roll(g.m,g.dx*u,g.dy*u),pop:0,ball:b};if(b.pop!=null&&t>=b.pop){o.pop=t-b.pop+.01;o.k=b.k;o.wait=STILL?0:b.wait;o.len=STILL?T.pop*b.k:b.len}
    if(b.wildAt){var w=t-b.wildAt;if(STILL){if(w>=0)o.u=7}else{o.turn=w<0?1:w<80?1-w/80:w<200?1.12*out3((w-80)/120):w<280?1.12-.12*(w-200)/80:1;if(w>=80){o.u=7}o.halo=w>=0&&w<350?w/350:null}}
    [[0,0]].concat(g.kind==='swipe'?[[g.dx?-COLS*g.dx:0,g.dy?-ROWS*g.dy:0]]:[]).forEach(function(w){var X1=x+w[0],Y1=y+w[1];if(X1<=0||X1>=COLS||Y1<=0||Y1>=ROWS)return;var s=Math.min(edge(X1,COLS),edge(Y1,ROWS));if(s>.05)l.push(Object.assign({},o,{x:X1,y:Y1,s:s*(o.turn==null?1:Math.max(.02,o.turn))}))})});
  var ev=F.ev.filter(function(e){return t>=e.t}),last=ev[ev.length-1],score=1240;ev.forEach(function(e){score+=e.points+Math.round(e.pay*clamp((t-e.t-300)/400))});if(t>F.end)score+=Math.round(F.bank*clamp((t-F.end-250)/350));
  var f=null;F.swipes.forEach(function(s){var u=(t-s.t)/T.drag;if(u<-.6||u>1.5)return;var d=.62*clamp(u)*s.mv.d;f={x:s.mv.row?2.5+d:s.mv.c+.5,y:s.mv.row?MID+.5:(s.mv.d>0?5.6:7.2)+d,a:clamp((u+.6)/.6)*clamp((1.5-u)/.5)}});
  return{list:l,ev:ev,t:t,score:score,finger:f,over:last&&t>F.end?t-F.end:0,bank:F.bank,left:last?t<last.land?1:clamp(1-(t-last.land)/WINDOW):0}}
var PLAY=[0,2,1,4,3, 3,1,0,2,1, 1,4,4,0,2, 2,0,3,1,4, 4,1,0,3,1, 0,3,2,4,0, 3,4,1,2,2, 1,0,4,3,0, 2,3,1,0,4],HARD={3:5,9:5,14:5,16:5,24:5,26:5,32:5,40:5};
var ON={7:[1],12:[4,8],23:[7],31:[3],35:[5]};
function still(hard){var r=rng(9);return{list:PLAY.map(function(c,i){var u=ON[i]||[0];return{x:i%5+.5,y:Math.floor(i/5)+.5,c:hard&&HARD[i]!=null?HARD[i]:c,m:pose(r),s:1,pop:0,u:u[0],n:u[1]}}),ev:[],t:0,score:1240,over:0,left:0}}
// ---------- drawing ----------
var sh=(function(){var c=document.createElement('canvas');c.width=c.height=256;var x=c.getContext('2d'),g=x.createRadialGradient(128,128,50,128,128,126);g.addColorStop(0,'rgba(52,34,30,.62)');g.addColorStop(.62,'rgba(52,34,30,.26)');g.addColorStop(1,'rgba(52,34,30,0)');x.fillStyle=g;x.fillRect(0,0,256,256);return c})();
function shadow(x,q){function s(cx,cy,r){var k=r*1.26;x.drawImage(sh,cx+r*.14-k,cy+r*.2-k,k*2,k*2)}if(q.v===2&&q.u===5){s(q.x+q.r*.46,q.y-q.r*.16,q.r*.54);s(q.x-q.r*.46,q.y+q.r*.16,q.r*.54)}else s(q.x,q.y,q.r*(q.v===2&&q.u>1?.9:1))}
function marbles(x,l,ground,near,sc,noHelp){if(!l.length)return;var W=x.canvas.width,H=x.canvas.height,cv=P.paint(W,H,l.map(function(q){return Object.assign({},q,{x:q.x*sc,y:q.y*sc,r:q.r*sc})}),ground,near*sc,SET.strong&&!noHelp);x.save();x.setTransform(1,0,0,1,0,0);x.drawImage(cv,0,0,W,H,0,0,W,H);x.restore()}
function text(x,s,cx,cy,size,col,maxw,halo){x.font='400 '+size+'px Dela';var w=x.measureText(s).width;if(maxw&&w>maxw){size*=maxw/w;x.font='400 '+size+'px Dela'}x.textAlign='center';if(halo){x.strokeStyle=halo;x.lineWidth=6;x.lineJoin='round';x.strokeText(s,cx,cy+size*.37)}x.fillStyle=col;x.fillText(s,cx,cy+size*.37)}
function beat(n,t){if(STILL||n>3)return 0;return .5-.5*Math.cos(t/(n>1?1000:500)*2*Math.PI)}
function board(x,L,st,ground,sc,gone){var l=[];st.list.forEach(function(q){if(q.halo!=null){x.strokeStyle=INK;x.globalAlpha=1-q.halo;x.lineWidth=3;x.beginPath();x.arc(L.x+q.x*L.p,L.y+q.y*L.p,L.p*(.5+.25*out3(q.halo)),0,7);x.stroke();x.globalAlpha=1}});st.list.forEach(function(q){var r=L.p*X.R*q.s;if(q.pop){var u=clamp((q.pop-q.wait)/q.len);if(gone||u>=1)return;r*=u<.35?1+.1*u/.35:1.1*(1-Math.pow((u-.35)/.65,2))}
    l.push({x:L.x+q.x*L.p,y:L.y+q.y*L.p,r:r,c:q.c,m:q.m,u:q.u||0,n:q.n,v:STYLE[SET.power],beat:q.u===4?beat(q.n,st.now||0):0,dim:q.pop?.35*clamp((q.pop-q.wait)/60):0})});
  l.forEach(function(q){shadow(x,q)});marbles(x,l,ground,L.p,sc);
  if(st.finger){var f=st.finger;x.globalAlpha=f.a;x.fillStyle='rgba(255,255,255,.55)';x.strokeStyle=INK;x.lineWidth=2.5;x.beginPath();x.arc(L.x+f.x*L.p,L.y+f.y*L.p,21,0,7);x.fill();x.stroke();x.globalAlpha=1}}
// one label in the emptied cells: a 4 or 5 always shows its points, a 3 shows the combo
var LABEL={3:.72,4:.95,5:1.06};
function rowLabel(x,L,st){var e=st.ev[st.ev.length-1];if(!e)return;var a=st.t-e.t,hot=e.size>3,g=e.size===5?60*e.k:30,u=(a-g)/(hot?150:70),z=STILL?1:hot?.6+.4*clamp(u*2)+.08*Math.sin(clamp(u*1.4-.4)*Math.PI):.7+.3*clamp(u);if(a>g&&a<(T.pop+190)*e.k)text(x,hot||e.n<2?'+'+e.points:'Combo '+e.n,L.x+e.cx*L.p,L.y+4.5*L.p,L.p*LABEL[e.size]*z,INK,e.size*L.p-14,hot?'#FFFFFF':null)}
// the row behind the marbles: a 4 flashes all of it, a 5 sends a wave from the middle to both edges. A burst replaces both.
function rowFx(x,L,e,a){if(e.size<4||e.n%BURST===0||a>=620)return;var W=L.W,cy=L.y+4.5*L.p,p=L.p,c=FLAT[e.c],five=e.size===5,k=STILL?clamp(a/150):1;
  function band(w,h,col){x.fillStyle=col;x.fillRect(W/2-w,cy-h/2,w*2,h)}
  if(!five){if(a<450)fade(x,k*(1-smooth((a-140)/310)),function(){band(W/2,p,c)});return}
  var w=STILL?W:(W/2+24)*out3(a/300),h=p*(1.7-.7*(STILL?0:smooth((a-330)/290)));fade(x,k*(1-smooth((a-330)/290)),function(){band(w,h+12,'#FFFFFF');band(Math.max(0,w-18),h,c)})}
// where the combo stands: s = steps since the last burst, B = the last burst
function combo(st){var B=null,run=[];st.ev.forEach(function(e){run.push(e);if(e.n%BURST===0){B=e;B.run=run;run=[]}});return{run:run,B:B,age:B?st.t-B.t:0,s:run.length}}
function fullness(s){return s<1?0:Math.min(1,(s-1)/Math.max(1,BURST-2))}               // 0 at the first match, 1 one step before the burst
function breathe(C,st){return !STILL&&C.s>=BURST-2&&!st.over?Math.sin(st.t/900*2*Math.PI):0}   // the last two steps breathe
function smooth(u){u=clamp(u);return u*u*(3-2*u)}
function circle(x,cx,cy,r,c){if(r<=0)return;x.fillStyle=c;x.beginPath();x.arc(cx,cy,r,0,7);x.fill()}
// ---------- Spill ----------
var FLOOD={from:.34,to:.88,newest:.55,before:.30,inner:.78,ground:.28};
// reduced motion: draw each state at its final size and cross-fade in 150 ms
function fade(x,k,f){x.globalAlpha=clamp(k);f();x.globalAlpha=1}
function pour(x,L,run,ground){var n=run.length,full=Math.hypot(L.W/2,Math.max(L.y+4.5*L.p,L.H-L.y-4.5*L.p)),r=full*(FLOOD.from+(FLOOD.to-FLOOD.from)*fullness(n)),cy=L.y+4.5*L.p;if(!n)return;if(n>1)circle(x,L.W/2,cy,r,mix(ground,FLAT[run[n-2].c],FLOOD.before));circle(x,L.W/2,cy,n>1?r*FLOOD.inner:r,mix(ground,FLAT[run[n-1].c],FLOOD.newest))}
function flood(x,L,run,t,ground,end,br){var n=run.length;if(!n)return;if(STILL){var a0=t-run[n-1].t;if(a0<150&&!end){pour(x,L,run.slice(0,-1),ground)}fade(x,end?1-end/150:a0/150,function(){pour(x,L,run,ground)});return}var e=run[n-1],full=Math.hypot(L.W/2,Math.max(L.y+4.5*L.p,L.H-L.y-4.5*L.p)),cy=L.y+4.5*L.p,cx=L.W/2,a=t-e.t;
  function R(s){return s<1?0:full*(FLOOD.from+(FLOOD.to-FLOOD.from)*fullness(s))}
  var r=(R(n-1)+(R(n)-R(n-1))*out3(a/340))*(1+.012*br),g=smooth(end/500),mx=L.x+e.cx*L.p,inX=mx+(cx-mx)*out3(a/500);
  // at the end the colour runs up into the score, at the top
  var tx=end?(L.W-Math.min(L.W,450))/2+75:cx,ty=L.it+24,px=function(v){return v+(tx-v)*g},py=cy+(ty-cy)*g,k=1-g;
  if(n>1)circle(x,px(cx),py,r*k,mix(ground,FLAT[run[n-2].c],FLOOD.before));
  circle(x,px(inX),py,(n>1?r*FLOOD.inner*(.25+.75*out3(a/340)):r)*k,mix(ground,FLAT[e.c],1-(1-FLOOD.newest)*out3((a-80)/200)))}
// a match of 4 or 5 also throws white drops (Spill) or small marbles (The big one) out of the row, behind the board
var THROW={4:{n:8,ms:450,far:[1.2,2.6],drop:[8,14],ball:[.13,.17]},5:{n:16,ms:560,far:[1.6,4.2],drop:[10,18],ball:[.16,.21]}};
function thrown(L,e,a,kind){var z=THROW[e.size],l=[],r=rng(e.size),i;if(STILL||!z||e.n%BURST===0)return l;var u=clamp((a-30)/z.ms);if(u<=0||u>=1)return l;function in_(q){return q[0]+(q[1]-q[0])*r()}
  for(i=0;i<z.n;i++){var g=(i+r()*.6)/z.n*2*Math.PI,far=L.p*in_(z.far)*out3(u),d=in_(z[kind]),x0=(r()-.5)*(e.size-1)*L.p;l.push({x:L.x+e.cx*L.p+x0+Math.cos(g)*far,y:L.y+4.5*L.p+Math.sin(g)*far,r:d*(kind==='ball'?L.p:L.p/71)*(1-u*u*u),c:e.c,u:0,m:X.roll(X.REST,Math.cos(g)*far/L.p,Math.sin(g)*far/L.p)})}return l}
function drops(x,L,B,a){if(STILL)return;var r=rng(77),i,cy=L.y+4.5*L.p,u=clamp((a-60)/640);if(u<=0||u>=1)return;for(i=0;i<60;i++){var g=r()*2*Math.PI,far=(.45+.75*r())*L.H*.62,z=(6+16*r())*(1-u*u*.6),v=out3(u),e=B.run[i%B.run.length];circle(x,L.W/2+Math.cos(g)*far*v,cy+Math.sin(g)*far*v,z,e.c===B.c?PAPER:FLAT[e.c])}}
// ---------- The big one ----------
var BIGPOSE=X.mul(X.rot('x',.5),X.rot('z',.9)),BIGMAX=2.3;
// it only grows up and out: its lowest point never moves
function bigR(L,s){var r0=Math.round(88+L.head/2);return s<1?r0:r0*(1.12+(BIGMAX-1.12)*Math.pow(fullness(s),1.3))}
// one small marble for each match rests inside the big one, along its lower edge, on both sides of the score
function slots(x,L,run,t,r,half){var h=L.head,y=h-r,col=Math.ceil(BURST/2),gap=Math.min(26,(Math.min(L.W/2,r)-half-22)/Math.max(1,col-.5)),b=Math.min(8,Math.max(6,L.p*.11));return run.map(function(e,i){var c=Math.floor(i/2)%col,dx=(half+16+c*gap)*(i%2?1:-1),v=STILL?+(t-e.t>=300):smooth((t-e.t-300)/160);if(Math.abs(dx)>r-4)dx=(r-4)*(i%2?1:-1);return{x:L.W/2+dx,y:y+Math.sqrt(Math.max(0,r*r-dx*dx))-b-6,r:b*({3:1,4:1.3,5:1.6})[e.size]*v,c:e.c,u:0,m:X.roll(X.REST,dx/40,0)}}).filter(function(q){return q.r>.6})}
function wildBead(x,L,st,C,sc,x0,y0,ground){var w=C.B&&C.B.wild,a=C.age-280;if(STILL||!w||a<0||a>420)return;var at=st.list.find(function(q){return q.ball===w});if(!at)return;var u=smooth(a/420),X1=L.x+at.x*L.p,Y1=L.y+at.y*L.p,q={x:x0+(X1-x0)*u,y:y0+(Y1-y0)*u-Math.sin(u*Math.PI)*L.p*.5,r:L.p*X.R*.36,c:0,u:7,v:STYLE[SET.power],m:X.roll(X.REST,u*3,u*2)};shadow(x,q);marbles(x,[q],ground,1,sc)}
var LOOKS={
 spill:{ground:PAPER,paint:function(x,L,st,sc){var W=L.W,cy=L.y+4.5*L.p,t=st.t,C=combo(st),B=C.B,a=C.age,g=PAPER,full=Math.hypot(W/2,Math.max(cy,L.H-cy))*1.04;
    if(B)g=mix(PAPER,FLAT[B.c],FLOOD.ground*(1-smooth(st.over/500)));x.fillStyle=B&&a<800?PAPER:g;x.fillRect(0,0,W,L.H);
    if(B&&a<800&&STILL){pour(x,L,B.run.slice(0,-1),PAPER);fade(x,a/150,function(){x.fillStyle=FLAT[B.c];x.fillRect(0,0,W,L.H)});fade(x,(a-500)/150,function(){x.fillStyle=g;x.fillRect(0,0,W,L.H)})}else if(B&&a<800){if(a<240)flood(x,L,B.run.slice(0,-1),t,PAPER,0,0);circle(x,W/2,cy,full*(.12+.88*out3(a/240)),FLAT[B.c]);drops(x,L,B,a);var wv=full*smooth((a-330)/470);if(wv>0)circle(x,W/2,cy,wv+22,'#FFFFFF');circle(x,W/2,cy,wv,g)}
    flood(x,L,C.run,t,g,st.over,breathe(C,st));if(C.s){var e=C.run[C.s-1];rowFx(x,L,e,t-e.t);thrown(L,e,t-e.t,'drop').forEach(function(q){circle(x,q.x,q.y,q.r,'#FFFFFF')})}
    x.fillStyle=INK;[4,5].forEach(function(r){x.fillRect(0,L.y+r*L.p-1.5,W,3)});board(x,L,st,g,sc);wildBead(x,L,st,C,sc,W/2,cy,g);rowLabel(x,L,st)}},
 big:{ground:'#F1D8CD',paint:function(x,L,st,sc,o){var W=L.W,cy=L.y+4.5*L.p,G=this.ground,t=st.t,h=L.head,C=combo(st),B=C.B,a=C.age,ev=st.ev,last=ev[ev.length-1],i;
    x.fillStyle=G;x.fillRect(0,0,W,L.H);if(B){var tint=mix(G,FLAT[B.c],.45*(1-smooth(st.over/500)));if(STILL&&a<450)fade(x,(a-300)/150,function(){x.fillStyle=tint;x.fillRect(0,0,W,L.H)});else if(!STILL&&a<900){var wv=Math.hypot(W/2,L.H)*1.12*smooth((a-250)/600);circle(x,W/2,h,wv,FLAT[B.c]);circle(x,W/2,h,wv*.86-20,tint)}else{x.fillStyle=tint;x.fillRect(0,0,W,L.H)}G=tint}
    var turn=0;if(!STILL)ev.forEach(function(e){turn+=out3((t-e.t-T.pop*e.k)/200)});
    var glow=last?clamp(1-(t-last.t)/500):0;x.fillStyle='#FFF9F4';x.fillRect(0,cy-L.p/2,W,L.p);if(glow&&(last.size===3||last.n%BURST===0)){x.globalAlpha=glow;x.fillStyle=FLAT[last.c];if(last.n%BURST===0)x.fillRect(0,cy-L.p/2,W,L.p);else x.fillRect(L.x+(last.cx-1.5)*L.p,cy-L.p/2,3*L.p,L.p);x.globalAlpha=1}
    if(last)rowFx(x,L,last,t-last.t);
    // size and colour change as the beads arrive; the last match of a round bursts it instead
    function grown(run){var n=run.length;if(!n)return bigR(L,0);if(STILL)return bigR(L,t-run[n-1].t<T.pop*run[n-1].k+10?n-1:n);var e=run[n-1],u=out3((t-e.t-T.pop*e.k)/200),r1=bigR(L,n),r=bigR(L,n-1)+(r1-bigR(L,n-1))*u;return r*(1+({3:.02,4:.04,5:.06})[e.size]*Math.sin(clamp((t-e.t-T.pop*e.k)/320)*Math.PI))}
    var r,y,col=1,gone=false,r0=bigR(L,0);ev.forEach(function(e){if(t-e.t>T.pop*e.k+10)col=e.c});
    var bt=B?a-T.pop*B.k-90:-1,quiet=null;                                    // 0 = the moment it breaks
    if(B&&bt<0){r=grown(B.run.slice(0,-1))*(1+(STILL?0:.05)*clamp((bt+90)/90))}else if(B&&bt<560&&!C.s){gone=!STILL&&bt<170;r=r0}else r=grown(C.run);
    r*=1+.008*breathe(C,st);if(st.over)r=r0+(r-r0)*(STILL?0:1-smooth((st.over-150)/450));y=h-r;
    // reduced motion: the last look of the marble, under the new one
    if(STILL&&last){var q0=st.over&&C.s?{a:st.over,r:bigR(L,C.s),c:col}:B&&!C.s?{a:bt,r:bigR(L,B.run.length-1),c:B.run[B.run.length-2].c}:C.s?{a:t-last.t-T.pop*last.k-10,r:bigR(L,C.s-1),c:ev.length>1?ev[ev.length-2].c:1}:{a:999};if(q0.a>=0&&q0.a<150)quiet=q0}
    var drop=!STILL&&B&&bt>=170&&bt<560&&!C.s?(bt<430?(1-Math.pow((bt-170)/260,2))*-(h+20):-10*Math.sin((bt-430)/130*Math.PI)):0,ring=r+9,q=r+34;
    if(!gone)x.drawImage(sh,W/2+6-q,y+drop+8-q,q*2,q*2);
    var half=Math.acos(Math.max(-1,Math.min(1,-y/ring)));if(ring*Math.sin(half)>W/2)half=Math.asin(W/2/ring);
    x.lineCap='round';x.lineWidth=8;x.strokeStyle='rgba(30,26,28,.16)';x.beginPath();x.arc(W/2,y,ring,0,7);x.stroke();x.strokeStyle=INK;x.beginPath();x.arc(W/2,y,ring,Math.PI/2+half,Math.PI/2+half-2*half*(o.relax?.62:.70),true);x.stroke();
    if(quiet){marbles(x,[{x:W/2,y:h-quiet.r,r:quiet.r,c:quiet.c,soft:1,u:0,m:BIGPOSE}],G,1,sc,true);x.globalAlpha=quiet.a/150}
    if(!gone)marbles(x,[{x:W/2,y:y+drop,r:r,c:col,soft:1,u:0,m:X.mul(BIGPOSE,X.rot('x',-turn*1.1))}],G,1,sc,true);x.globalAlpha=1;
    // the burst: small marbles, always behind the board marbles
    if(!STILL&&B&&bt>=0&&bt<680){var rr=rng(31),bits=[],s=bt/1000;for(i=0;i<56;i++){var ang=(rr()*2-1)*1.45,sp=(300+620*rr()),px=W/2+(rr()*2-1)*W*.42,py=L.it*.5+rr()*(h-L.it*.5),vx=Math.sin(ang)*sp*.8,vy=-330+Math.cos(ang)*sp*.7;bits.push({x:px+vx*s,y:py+vy*s+1100*s*s,r:L.p*(.08+.10*rr())*(1-smooth((bt-430)/250)),c:B.run[i%B.run.length].c,u:0,m:X.roll(X.REST,vx*s/L.p,vy*s/L.p)})}bits=bits.filter(function(b){return b.r>.6});bits.forEach(function(b){shadow(x,b)});marbles(x,bits,G,1,sc,true)}
    if(last){var th=thrown(L,last,t-last.t,'ball').filter(function(q){return q.r>.6});th.forEach(function(q){shadow(x,q)});marbles(x,th,G,1,sc,true)}
    board(x,L,st,G,sc,!STILL);
    // matched marbles shrink to small beads at once, then run up into the big one, so they hide nothing
    var fly=[];st.list.forEach(function(b){if(STILL||!b.pop)return;var u=clamp((b.pop-b.wait)/(300-b.wait));if(b.pop>=300)u=1;if(u>=1||(B&&B.t+T.pop*B.k+90<t&&C.s===0))return;var v=smooth(u),s=1-.64*out3((b.pop-b.wait)/110),x0=L.x+b.x*L.p,y0=L.y+b.y*L.p;fly.push({x:x0+(W/2-x0)*v,y:y0+(h-r*.2-y0)*v,r:L.p*X.R*s*(u>.85?1-(u-.85)*6:1),c:b.c,u:0,m:X.roll(b.m,(W/2-x0)*v/L.p,(h-y0)*v/L.p)})});marbles(x,fly,G,1,sc);
    var size=Math.min(40,(h-L.it)*.5),at=L.it+(h-L.it)*.37;
    // the small marbles inside: they burst out at the burst, or run into the score when the combo ends
    x.font='400 '+size+'px Dela';var shown=B&&!C.s&&bt<0?B.run.slice(0,-1):C.run,in_=gone?[]:slots(x,L,shown,t,r,Math.max(56,x.measureText(st.score.toLocaleString('en-US')).width/2));
    if(st.over&&STILL)in_=[];if(st.over)in_=in_.map(function(q,i){var v=smooth((st.over-120-i*35)/260);return Object.assign(q,{x:q.x+(W/2-q.x)*v,y:q.y+(at-q.y)*v,r:q.r*(1-v)})}).filter(function(q){return q.r>.6});
    in_.forEach(function(q){circle(x,q.x,q.y,q.r+1.5,'#FFFFFF')});marbles(x,in_,G,1,sc,true);
    rowLabel(x,L,st);
    var bare=!STILL&&B&&!C.s&&bt>=0&&bt<415?G:null,dark=col===3||col===5||bare,ink=dark?INK:'#fff',half2=gone||drop?r0*.75:Math.sqrt(Math.max(0,r*r-Math.pow(at+size*.4-y,2))),pay=B&&!C.s?clamp((a-300)/400):st.over&&C.s>1?clamp((st.over-250)/350):0;
    text(x,st.score.toLocaleString('en-US'),W/2,at,size*(1+(STILL?0:.18)*Math.sin(pay*Math.PI)),ink,2*half2-20,bare);
    x.font='700 16px FamiljenX';x.textAlign='center';if(bare){x.lineWidth=6;x.strokeText(o.relax?'Level 4':'0:42 left',W/2,h-11)}x.fillStyle=ink;x.fillText(o.relax?'Level 4':'0:42 left',W/2,h-11);wildBead(x,L,st,C,sc,W/2,h-20,G)}}
};
// the status line under the board: the combo, and how long it lives
function status(st){var n=st.ev.length,C=combo(st),B=C.B;if(!n)return{t:'',b:0};if(st.over)return st.over<1200&&n>1?{t:'Combo '+n+'  +'+st.bank,b:0,pay:1}:{t:'',b:0};if(B&&!C.s&&C.age>200&&C.age<1400)return{t:'Burst! +'+B.pay,b:st.left,pay:1};
  var to=BURST-C.s;return{t:n<2?'Combo':'Combo '+n+(C.s&&to<3?', '+to+' to go':''),b:st.left}}
// ---------- icons ----------
var IC={back:{l:['M15 4.5 7.5 12l7.5 7.5']},pause:{f:['M6 4.5h4v15H6z','M14 4.5h4v15h-4z']},restart:{l:['M19 13a7 7 0 1 1-2.3-6.2','M17.6 2.8v4.6H13']},settings:{l:['M3.5 7h9M18.5 7h2M3.5 17h2M11.5 17h9'],f:['M15.5 4.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z','M8.5 14.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z']},board:{f:['M3.5 20v-8h5v8z','M9.5 20V4h5v16z','M15.5 20v-5.5h5V20z']},help:{l:['M8 8.6a4 4 0 1 1 6.2 3.3c-1.5 1-2.2 1.7-2.2 3.4'],f:['M12 18.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6z']},tick:{l:['M5 12.5 10 17.5 19.5 7']}};
function icon(n,s){var i=IC[n],o='<svg viewBox="0 0 24 24" width="'+(s||24)+'" height="'+(s||24)+'" aria-hidden="true">';(i.f||[]).forEach(function(p){o+='<path d="'+p+'" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'});(i.l||[]).forEach(function(p){o+='<path d="'+p+'" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'});return o+'</svg>'}
function btn(n,l){return'<button class="ib" aria-label="'+l+'">'+icon(n)+'</button>'}
// ---------- screens ----------
function hud(look,o,L){var top=look==='spill'?'<div class="a-top" style="top:'+(L.it+3)+'px"><div><b class="score">1,240</b><i class="sub">Score</i></div><div class="r">'+(o.relax?'<b class="sm">Level 4</b><u><s style="width:62%"></s></u>':'<b>0:42</b><i>Time left</i>')+'</div></div>':'';
  return top+'<div class="bar" style="top:'+L.bar+'px"><span>'+btn('back','Back')+btn('restart','Restart')+'</span><em class="st"><b></b><u><s></s></u></em>'+btn('pause','Pause')+'</div>'}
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
function Phone(el){var a=el.dataset.phone.split(' ');this.el=el;this.kind=a[0];this.look=a[1];this.W=390;this.H=844;this.it=47;this.ib=34;this.o={relax:false};el.innerHTML='<canvas></canvas><div class="ui"></div>';this.cv=el.firstChild;this.ui=el.lastChild;this.film=a[2]||'A';this.t=a[3]?moment(this.film,a[3]):0;this.build()}
Phone.prototype={build:function(){var W=this.W,H=this.H,s=this.sc=this.kind==='still'?2:Math.min(3,Math.max(2,window.devicePixelRatio||1)),c=this.cv,e=this.el;c.width=W*s;c.height=H*s;c.style.width=e.style.width=W+'px';c.style.height=e.style.height=H+'px';this.L=grid(W,H,this.it,this.ib);
    e.className='phone '+(this.kind==='menu'||this.kind==='settings'?'spill':this.look)+' '+this.kind+((this.kind==='menu'?!menuBox(W,H).tall:H<700)?' short':'');var u=this.ui.style,mb=menuBox(W,H),cw=this.kind==='menu'?mb.w:Math.min(W,this.kind==='settings'?480:450);u.left=(W-cw)/2+'px';u.right='auto';u.width=cw+'px';u.top=this.kind==='menu'?mb.y+'px':0;u.bottom='auto';u.height=(this.kind==='menu'?mb.h:H)+'px';this.ui.innerHTML=this.kind==='menu'?MENU:this.kind==='settings'?settings(cw):hud(this.look,this.o,this.L);this.ui.querySelectorAll('[data-prev]').forEach(preview);this.draw(this.t)},
  draw:function(t,now){var x=this.cv.getContext('2d');this.t=t;x.setTransform(this.sc,0,0,this.sc,0,0);if(this.kind==='settings'){x.fillStyle=PAPER;x.fillRect(0,0,this.W,this.H);return}if(this.kind==='menu')return menuPaint(x,this.W,this.H,this.sc);
    var F=FILMS[this.film],st=this.kind==='play'?still(this.look==='big'):stateAt(F,t);st.now=now||0;var k=this.on&&!STILL?shake(st):0;x.fillStyle=LOOKS[this.look].ground;x.fillRect(0,0,this.W,this.H);x.translate(k,0);LOOKS[this.look].paint(x,this.L,st,this.sc,this.o);
    var s=this.ui.querySelector('.score'),c=this.ui.querySelector('.st'),z=status(st);if(s){s.textContent=st.score.toLocaleString('en-US');var B=combo(st),u=B.B&&!B.s?clamp((B.age-300)/400):st.over?clamp((st.over-350)/300):0;s.style.transform=STILL?'':'scale('+(1+.18*Math.sin(u*Math.PI))+')'}
    c.firstChild.textContent=z.t;c.className='st'+(z.pay?' pay':'');c.lastChild.style.visibility=z.b?'':'hidden';c.lastChild.firstChild.style.width=z.b*100+'%'}};
// shake: the burst, bombs, and a timed bomb going off. Sideways only, and the buttons stay still.
function shake(st){var C=combo(st);if(!C.B)return 0;var u=(C.age-90)/240;return u<0||u>=1?0:5*(1-u)*Math.sin(u*6*Math.PI)}
// the key moments of the still strip
function moment(f,k){var F=FILMS[f],m=/^(n|e)(\d+)(?:\+(\d+))?$/.exec(k);return m[1]==='n'?F.ev[m[2]-1].t+(+m[3]||0):F.end+(+m[2])}
function sheet(c){var v=+c.dataset.sheet,W=390,p=78,s=3,r=rng(21),x=c.getContext('2d'),l=[],k,row;c.width=W*s;c.height=(5*p+8)*s;x.setTransform(s,0,0,s,0,0);x.fillStyle=PAPER;x.fillRect(0,0,W,5*p+8);
  var A=[[1,0],[2,1],[3,2],[5,3],[6,5]],B=[[4,4,8],[4,1,3],[4,0,1],[7,0],[0,2]];for(row=0;row<4;row++)for(k=0;k<5;k++){var b=(row<2?A:B)[k];l.push({x:(k+.5)*p,y:(row+.5)*p,r:33.9,c:row%2&&b[0]&&b[0]<7?(b[1]+3)%6:b[1],u:b[0],n:b[2],v:v,m:pose(r)})}
  A.concat(B.slice(0,4)).forEach(function(b,i){l.push({x:W/9*(i+.5),y:4.5*p,r:W/9*.47,c:b[1],u:b[0],n:b[2],v:v,m:pose(r)})});l.forEach(function(q){shadow(x,q)});marbles(x,l,PAPER,1,s,!SET.strong);
  var y0=Math.round((4*p+6)*s),d=x.getImageData(0,y0,c.width,c.height-y0),a=d.data;for(var i=0;i<a.length;i+=4)a[i]=a[i+1]=a[i+2]=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];x.putImageData(d,0,y0)}
function refresh(){phones.forEach(function(p){p.build()});document.querySelectorAll('[data-sheet]').forEach(sheet)}
function start(){P=new X.Painter();document.querySelectorAll('[data-phone]').forEach(function(e){phones.push(new Phone(e))});document.querySelectorAll('[data-sheet]').forEach(sheet);
  document.querySelectorAll('[data-icon]').forEach(function(c){var n=+c.dataset.icon,s=3,x=c.getContext('2d');c.width=c.height=n*s;x.scale(s,s);x.fillStyle=PAPER;x.fillRect(0,0,n,n);[[.30,.36,.74,0],[.42,.45,.56,1],[.52,.53,.42,3]].forEach(function(r){x.fillStyle=FLAT[r[3]];x.beginPath();x.arc(n*r[0],n*r[1],n*r[2],0,7);x.fill()});var l=[{x:n*.57,y:n*.57,r:n*.29,c:0,u:0,m:pose(rng(12))}];shadow(x,l[0]);marbles(x,l,'#FFD361',1,s,true)});
  document.addEventListener('click',function(e){var b=e.target.closest('[data-set]');if(b){var a=b.dataset.set.split(':');SET[a[0]]=a[0]==='strong'?!SET.strong:a[1];refresh();fit();var again=document.querySelector('[data-set="'+b.dataset.set+'"]');if(again)again.focus({preventScroll:true});return}
    b=e.target.closest('[data-relax]');if(b){var on=b.dataset.on!=='1';b.dataset.on=on?'1':'0';b.textContent=on?'Show Time Blast':'Show Relax';phones.forEach(function(p){if(p.kind==='play'&&p.look===b.dataset.relax){p.o.relax=on;p.build()}});return}
    b=e.target.closest('[data-play]');if(b){var g=b.dataset.play.split(' '),fig=b.closest('figure'),p=phones.find(function(p){return fig.contains(p.el)}),same=p.on&&p.film===g[1];p.on=!same;p.film=g[1];fig.querySelectorAll('[data-play]').forEach(function(q){q.textContent=q===b&&!same?'Stop':q.dataset.name});var me=p.run=(p.run||0)+1,t0=null;if(same)return;requestAnimationFrame(function f(n){if(me!==p.run)return;if(t0===null)t0=n;p.draw((n-t0)%FILMS[p.film].total);requestAnimationFrame(f)})}});
  document.querySelectorAll('[data-still]').forEach(function(b){b.checked=STILL;b.onchange=function(){STILL=b.checked;refresh();fit()}});
  document.querySelectorAll('[data-size]').forEach(function(s){s.onchange=function(){var a=s.value.split('x');phones.forEach(function(p){p.W=+a[0];p.H=+a[1];p.it=+a[2];p.ib=+a[3];p.build()});fit()}});
  function fit(){var w=Math.min(document.documentElement.clientWidth,390);document.querySelectorAll('.slot').forEach(function(s){var p=s.firstElementChild,k=Math.min(1,w/p.offsetWidth);p.style.transform=k<1?'scale('+k+')':'';s.style.height=p.offsetHeight*k+'px'})}
  fit();addEventListener('resize',fit);window.guide={phones:phones,FILMS:FILMS,plan:plan,film:film,moment:moment,combo:combo,BURST:BURST,SET:SET,refresh:refresh,grid:grid,bigR:bigR,P:P,X:X,pose:pose,rng:rng,PLAY:PLAY,stateAt:stateAt,FLAT:FLAT}}
Promise.all(['400 20px Dela','700 20px FamiljenX'].map(function(f){return document.fonts.load(f)})).then(start,start);
})();
