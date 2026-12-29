/* Draws the power-up page. Needs enamel.js, power.js, marbles-measure.js. */
(function(){
'use strict';
var X=Enamel,G='#F3F0EA',INK='#1E1A1C',P,OLD,DPR=Math.min(3,Math.max(2,window.devicePixelRatio||1)),STILL=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var U={plain:0,bolt:1,freeze:2,bomb:3,timed:4,x2:5,cbomb:6,wild:7};
function rng(s){return function(){s=s+0x6D2B79F5|0;var t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function pose(r){var m=X.REST;for(var i=0;i<8;i++){var h=r()<.35,d=r()<.5?1:-1;m=X.roll(m,h?d:0,h?0:d)}return m}
var sh=(function(){var c=document.createElement('canvas');c.width=c.height=256;var x=c.getContext('2d'),g=x.createRadialGradient(128,128,50,128,128,126);g.addColorStop(0,'rgba(52,34,30,.62)');g.addColorStop(.62,'rgba(52,34,30,.26)');g.addColorStop(1,'rgba(52,34,30,0)');x.fillStyle=g;x.fillRect(0,0,256,256);return c})();
function shadow(x,q){function s(cx,cy,r){var k=r*1.26;x.drawImage(sh,cx+r*.14-k,cy+r*.2-k,k*2,k*2)}
  if(q.v===2&&q.u===U.x2){s(q.x+q.r*.46,q.y-q.r*.16,q.r*.54);s(q.x-q.r*.46,q.y+q.r*.16,q.r*.54)}else s(q.x,q.y,q.r*(q.v===2&&q.u>1?.9:1))}
// today's badge, as shown on the screens page
var IC={bomb:{f:['M10.5 7.6a6.8 6.8 0 1 1 0 13.6 6.8 6.8 0 0 1 0-13.6z'],l:['M15.2 9.2 17.6 6.6','M19.2 2.6v1.6M21.6 5.2h-1.4']},bolt:{f:['M14 2 5 13.6h5.6L9.6 22 19 9.8h-6z']},freeze:{l:['M12 2.8v18.4M4 7.4l16 9.2M20 7.4 4 16.6','M9.4 4.4 12 7l2.6-2.6M9.4 19.6 12 17l2.6 2.6']},
 cbomb:{f:['M12 8.4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2z','M12 2.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M12 17.8a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M5.2 5.9a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M18.8 5.9a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M5.2 14.1a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M18.8 14.1a2 2 0 1 1 0 4 2 2 0 0 1 0-4z']}};
function badge(x,q){if(!q.u||q.u===U.wild)return;var n=Object.keys(U)[q.u],r=q.r,cy=q.y+r*.06;x.save();x.fillStyle=INK;x.beginPath();x.arc(q.x,cy,r*.62,0,7);x.fill();x.fillStyle=x.strokeStyle='#fff';
  if(n==='x2'||n==='timed'){var f=r*(n==='x2'?.6:.74);x.font='400 '+f+'px Dela';x.textAlign='center';x.fillText(n==='x2'?'x2':q.n,q.x,cy+f*.36);if(n==='timed'){x.strokeStyle='#FFC93C';x.lineWidth=r*.11;x.lineCap='round';x.beginPath();x.arc(q.x,cy,r*.62,-Math.PI/2,Math.PI*.9);x.stroke()}}
  else{x.translate(q.x-r*.43,cy-r*.43);x.scale(r*.86/24,r*.86/24);x.lineCap=x.lineJoin='round';(IC[n].f||[]).forEach(function(p){p=new Path2D(p);x.fill(p);x.lineWidth=1.4;x.stroke(p)});(IC[n].l||[]).forEach(function(p){x.lineWidth=n==='freeze'?2.3:3;x.stroke(new Path2D(p))})}x.restore()}
function beat(n,t){if(STILL||n>3)return 0;var p=n>1?1000:500;return .5-.5*Math.cos(t/p*2*Math.PI)}
function draw(cv,w,h,list,near,lines){var s=cv.width/w,x=cv.getContext('2d');x.setTransform(s,0,0,s,0,0);x.fillStyle=G;x.fillRect(0,0,w,h);if(lines){x.fillStyle=INK;lines.forEach(function(y){x.fillRect(0,y-1.5,w,3)})}
  list.forEach(function(q){shadow(x,q)});var old=list[0].v===-1;
  var c=old?null:P.paint(cv.width,cv.height,list.map(function(q){return{x:q.x*s,y:q.y*s,r:q.r*s,c:q.c,m:q.m,u:old?0:q.u,v:old?1:q.v,n:q.n,beat:q.beat}}),G,near*s);
  x.setTransform(1,0,0,1,0,0);if(old)c=OLD.paint(cv.width,cv.height,list.map(function(q){return{x:q.x*s,y:q.y*s,r:q.r*s,c:q.u===7?6:q.c,m:q.m}}),G,near*s);x.drawImage(c,0,0,cv.width,cv.height,0,0,cv.width,cv.height);x.setTransform(s,0,0,s,0,0);if(old)list.forEach(function(q){badge(x,q)})}
function size(cv,w,h){cv.width=Math.round(w*DPR);cv.height=Math.round(h*DPR);cv.style.aspectRatio=w+'/'+h}
var BIG=[['bolt',4],['freeze',1],['bomb',0],['timed',2,7],['timed',2,3],['timed',2,1],['x2',3],['cbomb',2],['wild',0]];
function big(cv,v){var p=124,r=rng(3),l=BIG.map(function(b,i){return{x:9+(i%3+.5)*p,y:62+Math.floor(i/3)*(p+24),r:56,c:b[1],u:U[b[0]],n:b[2],v:v,m:pose(r)}});size(cv,390,444);return function(t){l.forEach(function(q){q.beat=q.u===4?beat(q.n,t):0});draw(cv,390,444,l,0);var x=cv.getContext('2d');x.font='500 14px FigtreeX';x.fillStyle=INK;x.textAlign='center';['Lightning','Freeze','Bomb','Timed bomb, 7','3 left','1 left','x2','Colour bomb','Wild'].forEach(function(s,i){x.fillText(s,9+(i%3+.5)*p,62+Math.floor(i/3)*(p+24)+76)})}}
// real size: two rolled angles of each; col 5 of the last rows is a plain marble
var REAL=[['bolt',0],['freeze',4],['bomb',1],['x2',2],['cbomb',3],['timed',0,7],['timed',4,3],['timed',1,1],['wild',0],['plain',2]];
function real(p,v,seed){var r=rng(seed||17),l=[];[0,1,2,3].forEach(function(row){for(var k=0;k<5;k++){var b=REAL[(row>1?5:0)+k];l.push({x:8+(k+.5)*p,y:4+(row+.5)*p,r:p*X.R,c:b[1],u:U[b[0]],n:b[2],v:v,m:pose(r)})}});return l}
function small(cv,v){var l=real(71,v);size(cv,378,298);draw(cv,378,298,l,0)}
function sims(cv,v){var p=57,w=p*5+20,h=p*2+12,l=real(p,v).filter(function(q){return q.y<p||(q.y>2*p&&q.y<3*p)});l.forEach(function(q){if(q.y>p)q.y-=p});var t=document.createElement('canvas');size(t,w,h);draw(t,w,h,l,0);size(cv,w,h*3);var x=cv.getContext('2d');['grey','deutan','protan'].forEach(function(k,i){var d=t.getContext('2d').getImageData(0,0,t.width,t.height),a=d.data;for(var j=0;j<a.length;j+=4){var o=app(SIM[k],[LUT[a[j]],LUT[a[j+1]],LUT[a[j+2]]]);for(var z=0;z<3;z++)a[j+z]=toS(o[z])}x.putImageData(d,0,i*t.height)})}
// a board as in a Time Blast game: five power-ups, mixed resting angles
var PLAY=[0,2,1,4,3, 3,1,0,2,1, 1,4,4,0,2, 2,0,3,1,4, 4,1,0,3,1, 0,3,2,4,0, 3,4,1,2,2, 1,0,4,3,0, 2,3,1,0,4],PU={6:['freeze'],12:['timed',3],23:['wild'],27:['bomb'],35:['bolt']};
function Board(cv,v){var r=rng(9),b=PLAY.map(function(c,i){var u=PU[i];return{k:i%5,y:Math.floor(i/5),c:c,u:u?U[u[0]]:0,n:u&&u[1],m:pose(r)}}),col=0,off=0;size(cv,390,659);
  this.draw=function(t){var l=[];b.forEach(function(q){var y=q.y+.5+(q.k===col?off:0),m=q.k===col&&off?X.roll(q.m,0,off):q.m;[y,y-9].forEach(function(y){var s=Math.max(0,Math.min(1,Math.min(y,9-y)+.5));if(s>.2)l.push({x:17.5+(q.k+.5)*71,y:10+y*71,r:71*X.R*s,c:q.c,u:q.u,n:q.n,v:v,m:m,beat:q.u===4?beat(q.n,t):0})})});draw(cv,390,659,l,71,[10+284,10+355])};
  this.set=function(c,o){col=c;off=o};this.commit=function(){b.forEach(function(q){if(q.k===col){q.m=X.roll(q.m,0,1);q.y=(q.y+1)%9}});off=0};
  var me=this,next=0;this.roll=function(){if(me.busy)return;me.busy=true;var c=[1,2,3,0,4][next++%5],t0=null;requestAnimationFrame(function f(now){if(t0===null)t0=now;var u=STILL?1:Math.min(1,(now-t0)/220);me.set(c,1-Math.pow(1-u,3));if(u<1){me.draw(now);requestAnimationFrame(f)}else{me.commit();me.busy=false;me.draw(now)}})}}
function start(){P=new Power.Painter();OLD=new X.Painter();var live=[],boards={};
  document.querySelectorAll('canvas[data-big]').forEach(function(c){var f=big(c,+c.dataset.big);f(0);live.push([c,f])});
  document.querySelectorAll('canvas[data-real]').forEach(function(c){small(c,+c.dataset.real)});document.querySelectorAll('canvas[data-sim]').forEach(function(c){sims(c,+c.dataset.sim)});
  document.querySelectorAll('canvas[data-board]').forEach(function(c){var b=boards[c.dataset.board]=new Board(c,+c.dataset.board);b.draw(0);live.push([c,function(t){if(!b.busy)b.draw(t)}])});
  document.querySelectorAll('button[data-roll]').forEach(function(b){b.onclick=function(){boards[b.dataset.roll].roll()}});
  if(!STILL)live.forEach(function(p){if(+(p[0].dataset.big||p[0].dataset.board)<0)return;var run=0;new IntersectionObserver(function(e){var me=++run;if(!e[0].isIntersecting)return;var last=0;requestAnimationFrame(function f(t){if(me!==run)return;if(t-last>32){last=t;p[1](t)}requestAnimationFrame(f)})}).observe(p[0])});
  window.page={boards:boards,painter:P,pose:pose,rng:rng,U:U,draw:draw,PLAY:PLAY,live:live,real:real}}
Promise.all(['400 20px Bagel','400 20px Dela','500 20px FigtreeX'].map(function(f){return document.fonts.load(f)})).then(start,start);
})();
