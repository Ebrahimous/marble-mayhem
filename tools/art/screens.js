/* Three directions for the full screens. Needs enamel.js. Everything is drawn from one marble shader, flat shapes and type. */
(function(){
'use strict';
var X=Enamel,INK='#1E1A1C',COLS=5,ROWS=9,MID=4;
var painter;
// ---------- the scripted move: a rolling swipe, then a five-step chain ----------
// matches, in order: first column, last column, colour
var CH=[[1,3,0],[0,2,1],[1,4,3],[0,3,2],[0,4,4]],SLIDECOL=2;
var T={hold:500,drag:380,slide:220,pause:70,pop:130,fall:220,land:90,after:1500};
var BONUS={3:0,4:20,5:50};
function rng(s){return function(){s=s+0x6D2B79F5|0;var t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function mixedPose(r){var m=X.REST;for(var i=0;i<8;i++){var h=r()<.35,d=r()<.5?1:-1;m=X.roll(m,h?d:0,h?0:d)}return m}
function makeScript(){
  var r=rng(41),id=0,g=[],c,y;
  function ball(col,row,k,at){return{id:id++,c:k,m:mixedPose(r),moves:[],x:col,y:row,born:at||0,pop:null}}
  // colours each column needs, from the match row upwards
  var need=[[],[],[],[],[]];CH.forEach(function(s){for(c=s[0];c<=s[1];c++)need[c].push(s[2])});
  var after=[];for(c=0;c<COLS;c++){after[c]=[];for(y=0;y<ROWS;y++)after[c][y]=null;need[c].slice(0,5).forEach(function(k,i){after[c][MID-i]=k})}
  var fixed={'0,0':3,'0,1':0,'3,0':1,'4,0':0,'4,1':2,'4,2':1};Object.keys(fixed).forEach(function(k){var p=k.split(',');if(after[p[0]][p[1]]==null)after[p[0]][p[1]]=fixed[k]});
  var low=[[3,0,4,2],[4,1,2,1],[0,3,4,3],[4,2,1,0],[1,3,0,4]];
  for(c=0;c<COLS;c++)for(y=0;y<4;y++)after[c][5+y]=low[c][y];
  for(c=0;c<COLS;c++)for(y=0;y<ROWS;y++){ // undo the swipe on its column to get the start
    var row=c===SLIDECOL?(y-1+ROWS)%ROWS:y;g.push(ball(c,row,after[c][y]))}
  var t=T.hold,end=T.hold+T.drag+T.slide;
  g.forEach(function(b){if(b.x===SLIDECOL)b.moves.push({t0:t,t1:end,dy:1,kind:'swipe'})});
  var pos={};g.forEach(function(b){pos[b.x+','+(b.x===SLIDECOL?(b.y+1)%ROWS:b.y)]=b});
  var ev=[],fresh=[[1,4,0,2,3],[3,1,2,4,0],[2,4,1,0,1],[4,0,3,1,2],[0,2,4,3,1]],nf=[0,0,0,0,0];t=end;
  CH.forEach(function(s,n){var k=Math.max(.6,1-.1*n);t+=T.pause*k;var size=s[1]-s[0]+1;
    ev.push({n:n,t:t,k:k,c:s[2],size:size,a:s[0],b:s[1],cx:(s[0]+s[1]+1)/2,points:(size*10+BONUS[size])*(n+1)});
    for(c=s[0];c<=s[1];c++){pos[c+',4'].pop=t;pos[c+',4'].k=k}
    t+=T.pop*k;
    for(c=s[0];c<=s[1];c++){for(y=MID;y>0;y--){var b=pos[c+','+(y-1)];b.moves.push({t0:t,t1:t+T.fall*k,dy:1,kind:'fall'});pos[c+','+y]=b}
      var q=ball(c,-1,fresh[c][nf[c]++],t);q.moves.push({t0:t,t1:t+T.fall*k,dy:1,kind:'fall'});g.push(q);pos[c+',0']=q}
    t+=(T.fall+T.land)*k});
  return{balls:g,ev:ev,end:t,total:t+T.after};
}
var S=makeScript();
var SCORE0=1240;
function clamp(v){return v<0?0:v>1?1:v}
function out3(u){return 1-Math.pow(1-clamp(u),3)}
function swipeAt(t){var u=(t-T.hold)/T.drag;if(u<=0)return 0;if(u<1)return .62*(u*u*(3-2*u));return .62+.38*out3((t-T.hold-T.drag)/T.slide)}
// where every marble is at time t, in cells
function stateAt(t){var list=[];S.balls.forEach(function(b){if(t<b.born)return;var dy=0;
    b.moves.forEach(function(m){if(t<=m.t0)return;var u=clamp((t-m.t0)/(m.t1-m.t0));dy+=m.kind==='swipe'?swipeAt(t):u>=1?1:Math.pow(u,1.7)});
    var o={x:b.x+.5,y:b.y+dy+.5,c:b.c,m:X.roll(b.m,0,dy),s:1,pop:0,id:b.id};
    if(b.pop!=null&&t>=b.pop){o.pop=t-b.pop;o.k=b.k}
    if(o.y>ROWS+.5)o.y-=ROWS;
    function edge(y){return clamp(Math.min(y,ROWS-y)+.5)}
    o.s=edge(o.y);
    if(o.y>ROWS-.5){list.push(Object.assign({},o,{y:o.y-ROWS,s:edge(o.y-ROWS)}))}
    if(o.s>.22)list.push(o)});
  var past=S.ev.filter(function(e){return t>=e.t});
  return{list:list,ev:past,t:t,score:SCORE0+past.reduce(function(a,e){return a+e.points},0),finger:t>T.hold-120&&t<T.hold+T.drag+60?{x:SLIDECOL+.5,y:2.1+Math.min(.62,swipeAt(t)),a:clamp((t-T.hold+120)/120)*clamp((T.hold+T.drag+60-t)/60)}:null};
}
// a still board for "in play": mixed resting faces, no match in the middle row
var PLAY=[0,2,1,4,3, 3,1,0,2,1, 1,4,4,0,2, 2,0,3,1,4, 4,1,0,3,1, 0,3,2,4,0, 3,4,1,2,2, 1,0,4,3,0, 2,3,1,0,4];
var PU={7:'bolt',12:'timed',16:'bomb',33:'x2',28:'freeze',40:'cbomb'};
function stillState(small){var r=rng(9),l=[];PLAY.forEach(function(c,i){l.push({x:i%5+.5,y:Math.floor(i/5)+.5,c:i===23?6:c,m:mixedPose(r),s:1,pop:0,pu:i===23?null:PU[i]})});return{list:l,ev:[],t:0,score:SCORE0,finger:null}}
// ---------- icons: one set of outlines, three ways to draw them ----------
var IC={
 back:{l:['M15 4.5 7.5 12l7.5 7.5']},pause:{f:['M6 4.5h4v15H6z','M14 4.5h4v15h-4z']},
 restart:{l:['M19 13a7 7 0 1 1-2.3-6.2','M17.6 2.8v4.6H13']},play:{f:['M7.5 4.5v15l12-7.5z']},
 settings:{l:['M3.5 7h9M18.5 7h2M3.5 17h2M11.5 17h9'],f:['M15.5 4.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z','M8.5 14.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z']},
 board:{f:['M3.5 20v-8h5v8z','M9.5 20V4h5v16z','M15.5 20v-5.5h5V20z']},
 help:{l:['M8 8.6a4 4 0 1 1 6.2 3.3c-1.5 1-2.2 1.7-2.2 3.4'],f:['M12 18.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6z']},
 bomb:{f:['M10.5 7.6a6.8 6.8 0 1 1 0 13.6 6.8 6.8 0 0 1 0-13.6z'],l:['M15.2 9.2 17.6 6.6','M19.2 2.6v1.6M21.6 5.2h-1.4']},
 bolt:{f:['M14 2 5 13.6h5.6L9.6 22 19 9.8h-6z']},
 freeze:{l:['M12 2.8v18.4M4 7.4l16 9.2M20 7.4 4 16.6','M9.4 4.4 12 7l2.6-2.6M9.4 19.6 12 17l2.6 2.6']},
 cbomb:{f:['M12 8.4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2z','M12 2.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M12 17.8a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M5.2 5.9a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M18.8 5.9a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M5.2 14.1a2 2 0 1 1 0 4 2 2 0 0 1 0-4z','M18.8 14.1a2 2 0 1 1 0 4 2 2 0 0 1 0-4z']}};
function icon(name,d,size){var i=IC[name],s=D[d].icon,cap=s.sharp?'butt':'round',j=s.sharp?'miter':'round',o='<svg viewBox="0 0 24 24" width="'+(size||24)+'" height="'+(size||24)+'" aria-hidden="true">';
  (i.f||[]).forEach(function(p){o+='<path d="'+p+'" fill="'+(s.outline?'none':'currentColor')+'" stroke="currentColor" stroke-width="'+(s.outline?s.w:s.sharp?0:1.6)+'" stroke-linejoin="'+j+'"/>'});
  (i.l||[]).forEach(function(p){o+='<path d="'+p+'" fill="none" stroke="currentColor" stroke-width="'+s.w+'" stroke-linecap="'+cap+'" stroke-linejoin="'+j+'"/>'});return o+'</svg>'}
function drawIcon(x,name,d,cx,cy,size,col){var i=IC[name],s=D[d].icon,line=s.outline&&name!=='bomb';x.save();x.translate(cx-size/2,cy-size/2);x.scale(size/24,size/24);x.fillStyle=x.strokeStyle=col;x.lineCap=s.sharp?'butt':'round';x.lineJoin=s.sharp?'miter':'round';
  (i.f||[]).forEach(function(p){p=new Path2D(p);if(line){x.lineWidth=s.w+.3;x.stroke(p)}else{x.fill(p);if(!s.sharp){x.lineWidth=1.4;x.stroke(p)}}});
  (i.l||[]).forEach(function(p){x.lineWidth=name==='freeze'?2.3:s.w+.4;x.stroke(new Path2D(p))});x.restore()}
// power-up badge: stays upright like the highlight, while the marble rolls under it
function badge(x,d,q,r,num){var s=D[d].icon,cx=q.x,cy=q.y+r*.06,name=q.pu,fg,sz=r*(s.sharp?.92:.86);x.save();
  if(d===0){x.fillStyle=INK;x.beginPath();x.arc(cx,cy,r*.62,0,7);x.fill();fg='#fff'}
  else if(d===1){x.fillStyle=['#7E0903','#06358A','#04602D','#A85B00','#25055A','#2E7F8E'][q.c];x.beginPath();x.arc(cx,cy,r*.64,0,7);x.fill();x.lineWidth=r*.06;x.strokeStyle='rgba(255,255,255,.9)';x.stroke();fg='#fff'}
  else{x.fillStyle='#fff';x.fillRect(cx-r*.56,cy-r*.56,r*1.12,r*1.12);fg=INK}
  if(name==='x2'||name==='timed'){x.fillStyle=fg;x.textAlign='center';x.textBaseline='alphabetic';var f=r*(d===2?1.0:name==='x2'?.6:.74);x.font=D[d].weight+' '+f+'px '+D[d].font;
    x.fillText(name==='x2'?(d===2?'X2':'x2'):(num||'7'),cx,cy+f*(d===2?.35:.36));
    if(name==='timed'){x.strokeStyle=d===2?'#D21508':'#FFC93C';x.lineWidth=r*.11;x.lineCap=s.sharp?'butt':'round';if(d===2){x.beginPath();x.moveTo(cx-r*.56,cy+r*.505);x.lineTo(cx+r*.22,cy+r*.505);x.stroke()}else{x.beginPath();x.arc(cx,cy,r*.62,-Math.PI/2,Math.PI*.9);x.stroke()}}}
  else drawIcon(x,name,d,cx,cy,sz,fg);x.restore()}
// ---------- shared drawing ----------
var shadowCv=(function(){var c=document.createElement('canvas');c.width=c.height=256;var x=c.getContext('2d'),g=x.createRadialGradient(128,128,50,128,128,126);g.addColorStop(0,'rgba(52,34,30,.62)');g.addColorStop(.62,'rgba(52,34,30,.26)');g.addColorStop(1,'rgba(52,34,30,0)');x.fillStyle=g;x.fillRect(0,0,256,256);return c})();
function shadow(x,cx,cy,r,a){x.globalAlpha=a==null?1:a;var q=r*1.26;x.drawImage(shadowCv,cx+r*.14-q,cy+r*.2-q,q*2,q*2);x.globalAlpha=1}
function marbles(x,list,ground,near,sc){ // list in css px
  var W=x.canvas.width,H=x.canvas.height;var cv=painter.paint(W,H,list.map(function(q){return{x:q.x*sc,y:q.y*sc,r:q.r*sc,c:q.c,m:q.m,dim:q.dim}}),ground,near*sc);
  x.save();x.setTransform(1,0,0,1,0,0);x.drawImage(cv,0,0,W,H,0,0,W,H);x.restore()}
function drawBoard(x,d,L,st,ground,sc,skipPop){var l=[];st.list.forEach(function(q){var r=L.p*X.R*q.s;
    if(q.pop){var u=q.pop/(130*(q.k||1));if(skipPop||u>=1)return;r*=u<.35?1+.1*u/.35:1.1*(1-Math.pow((u-.35)/.65,2))}
    l.push({x:L.x+q.x*L.p,y:L.y+q.y*L.p,r:r,c:q.c,m:q.m,pu:q.pu,dim:q.pop?.35*clamp(q.pop/60):0})});
  l.forEach(function(q){shadow(x,q.x,q.y,q.r)});marbles(x,l,ground,L.p,sc);
  l.forEach(function(q){if(q.pu)badge(x,d,q,q.r)});
  if(st.finger){var f=st.finger;x.globalAlpha=f.a;x.fillStyle='rgba(255,255,255,.55)';x.strokeStyle=INK;x.lineWidth=2.5;x.beginPath();x.arc(L.x+f.x*L.p,L.y+f.y*L.p,21,0,7);x.fill();x.stroke();x.globalAlpha=1}}
function text(x,d,s,cx,cy,size,col,align,maxw){x.font=D[d].weight+' '+size+'px '+D[d].font;var w=x.measureText(s).width;if(maxw&&w>maxw){size*=maxw/w;x.font=D[d].weight+' '+size+'px '+D[d].font}x.textAlign=align||'center';x.textBaseline='alphabetic';x.fillStyle=col;x.fillText(s,cx,cy+size*D[d].mid);}
var FLAT=['#FF8B74','#8FC3FF','#8ADFA9','#FFD361','#B99CF2','#BDEDF3'];   // the marbles' colours as flat paint
var EASY=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
// ---------- the three directions ----------
var D=[
{ key:'spill',name:'Spill',font:'Dela',weight:400,mid:.37,ground:'#F6F1E8',icon:{w:2.8},
  layout:function(W,H,safe){var top=safe+72,bot=safe?70:52,p=Math.min((W-35)/5,(H-top-bot)/9,71);return{p:p,x:(W-5*p)/2,y:top+(H-top-bot-9*p)/2,W:W,H:H}},
  paint:function(x,L,st,sc){var W=L.W,H=L.H,cy=L.y+4.5*L.p,G=this.ground;x.fillStyle=G;x.fillRect(0,0,W,H);
    var ev=st.ev,t=st.t;
    ev.forEach(function(e,i){var u=out3((t-e.t)/340),R=({3:1.75,4:2.35,5:2.9})[e.size]*L.p*u;for(var j=i+1;j<ev.length;j++)R+=({3:1.0,4:1.2,5:1.45})[ev[j].size]*L.p*out3((t-ev[j].t)/340);
      x.fillStyle=FLAT[e.c];x.beginPath();x.arc(L.x+e.cx*L.p,cy,R,0,7);x.fill()});
    if(t>S.end+350){x.fillStyle=G;x.beginPath();x.arc(W/2,cy,out3((t-S.end-350)/600)*H*.66,0,7);x.fill()}
    x.fillStyle=INK;[4,5].forEach(function(r){x.fillRect(0,L.y+r*L.p-1.5,W,3)});
    drawBoard(x,0,L,st,G,sc);
    var e=ev[ev.length-1];if(e){var a=t-e.t,vis=a<(130+190)*e.k;if(vis&&a>30){var w=e.size*L.p-14,s=clamp((a-30)/70);text(x,0,e.n?'Chain '+(e.n+1):'+'+e.points,L.x+e.cx*L.p,cy,L.p*.72*(.7+.3*s),INK,'center',w)}}},
  hud:function(m,relax){return '<div class="a-top"><div><b class="score">1,240</b><i class="chain">Streak 3</i></div><div class="r">'+(relax?'<b class="sm">Level 4</b><u><s style="width:62%"></s></u>':'<b>0:42</b><i>Time left</i>')+'</div></div><div class="bar">'+btn('back',0,'Back')+btn('restart',0,'Restart')+btn('pause',0,'Pause')+'</div>'},
  menu:function(){return '<h3>Marble<br>Mayhem</h3><p class="best">Best score <b>12,480</b></p><button class="m1"><b>Time Blast</b><span>1 minute, power-ups</span></button><div class="m2"><b>Relax</b><span>No timer</span><button class="ink">Resume</button><button class="ghost">New game</button></div>'+seg()+'<div class="foot">'+foot(0)+'</div>'},
  menuPaint:function(x,W,H,sc){var k=H/844;x.fillStyle=this.ground;x.fillRect(0,0,W,H);
    [[W*.80,H*.375,205*k,3],[W*.19,H*.625,185*k,2]].forEach(function(c){x.fillStyle=FLAT[c[3]];x.beginPath();x.arc(c[0],c[1],c[2],0,7);x.fill()});
    var l=[{x:W*.27,y:H*.375,r:62*k,c:3},{x:W*.79,y:H*.60,r:62*k,c:2},{x:W*.92,y:H*.125,r:46*k,c:0},{x:W*.055,y:H*.80,r:0,c:1}];rolled(l);l.forEach(function(q){shadow(x,q.x,q.y,q.r)});marbles(x,l,this.ground,1,sc)},
  appIcon:function(x,n,sc){x.fillStyle='#F6F1E8';x.fillRect(0,0,n,n);[[.30,.36,.74,0],[.42,.45,.56,1],[.52,.53,.42,3]].forEach(function(r){x.fillStyle=FLAT[r[3]];x.beginPath();x.arc(n*r[0],n*r[1],n*r[2],0,7);x.fill()});var l=[{x:n*.60,y:n*.60,r:n*.30,c:0}];rolled(l);shadow(x,l[0].x,l[0].y,l[0].r);marbles(x,l,'#FFD361',1,sc)}
},
{ key:'big',name:'The big one',font:'Bagel',weight:400,mid:.35,ground:'#F1D8CD',icon:{w:2.3,outline:1},
  layout:function(W,H,safe){var top=(safe?166:112),bot=safe?33:12,p=Math.min((W-35)/5,(H-top-bot)/9,71);return{p:p,x:(W-5*p)/2,y:top+(H-top-bot-9*p)/2,W:W,H:H,br:safe?150:118,by:safe?6:-14}},
  paint:function(x,L,st,sc,o){var W=L.W,H=L.H,cy=L.y+4.5*L.p,G=this.ground,t=st.t,ev=st.ev;x.fillStyle=G;x.fillRect(0,0,W,H);
    var R=L.br,turn=0,col=1,cur=null;ev.forEach(function(e){var a=clamp((t-e.t-(130)*e.k)/200);if(a>0){var b=a<1?1+.9*Math.sin(a*Math.PI)*.35:1;R+=({3:26,4:36,5:52})[e.size]*L.p/71*(1-Math.pow(1-a,2))*b;turn+=out3(a);cur=e;if(a>.25)col=e.c}});
    if(t>S.end+500)R=L.br+(R-L.br)*(1-out3((t-S.end-500)/450));
    var last=ev[ev.length-1],glow=last?clamp(1-(t-last.t)/500):0;
    x.fillStyle='#FFF9F4';x.fillRect(0,cy-L.p/2-1,W,L.p+2);if(glow){x.globalAlpha=glow;x.fillStyle=FLAT[last.c];x.fillRect(0,cy-L.p/2-1,W,L.p+2);x.globalAlpha=1}
    drawBoard(x,1,L,st,G,sc,true);
    // matched marbles fly into the big one
    var fly=[];st.list.forEach(function(q){if(!q.pop)return;var u=q.pop/300;if(u>=1)return;var v=u*u*(3-2*u),x0=L.x+q.x*L.p,y0=L.y+q.y*L.p;fly.push({x:x0+(W/2-x0)*v,y:y0+(L.by+R*.55-y0)*v,r:L.p*X.R*(1+.18*Math.sin(u*Math.PI))*(u>.8?1-(u-.8)*3:1),c:q.c,m:X.roll(q.m,(W/2-x0)*v/L.p,(L.by+R*.55-y0)*v/L.p)})});
    var M=X.mul(BIGPOSE,X.rot('x',-turn*1.1)),ring=R+9;
    shadow(x,W/2,L.by,R);
    x.lineCap='round';x.lineWidth=8;x.strokeStyle='rgba(30,26,28,.16)';x.beginPath();x.arc(W/2,L.by,ring,0,7);x.stroke();
    var a0=Math.acos(Math.min(1,(-L.by+0)/ring)),half=Math.PI-Math.asin(Math.min(1,Math.max(-1,(-L.by)/ring)))*0;x.strokeStyle=INK;x.beginPath();var span=Math.PI*(o&&o.relax?.62:.70);x.arc(W/2,L.by,ring,Math.PI,Math.PI-span,true);x.stroke();
    marbles(x,[{x:W/2,y:L.by,r:R,c:col,m:M}],G,1,sc);
    if(fly.length){fly.forEach(function(q){shadow(x,q.x,q.y,q.r,.6)});marbles(x,fly,G,L.p,sc)}
    var tc=col===3||col===5?INK:'#fff',grow=Math.min(1.9,R/L.br),bot=L.by+R;
    if(cur&&cur.n){text(x,1,String(cur.n+1),W/2,L.by+R*.42,R*.72,tc);text(x,1,'chain',W/2,L.by+R*.78,R*.17,tc)}
    else{text(x,1,st.score.toLocaleString('en-US'),W/2,L.by+R*(L.br<130?.60:.555),L.br*.37,tc);x.font='700 13px FigtreeX';x.fillStyle=tc;x.textAlign='center';x.fillText(o&&o.relax?'Level 4':'0:42 left',W/2,L.by+R*(L.br<130?.88:.835))}},
  hud:function(m,relax){return '<div class="b-l">'+btn('back',1,'Back')+btn('restart',1,'Restart')+'</div><div class="b-r">'+btn('pause',1,'Pause')+'<i class="st"><b>3</b>streak</i></div>'},
  menu:function(){return '<h3>Marble<br>Mayhem</h3><p class="best">Best score 12,480</p><button class="row m1"><span class="k"></span><span><b>Time Blast</b><em>1 minute, power-ups</em></span></button><div class="row m2"><span class="k"></span><span><b>Relax</b><em>No timer</em></span><button class="ink">Resume</button></div><button class="new">Start a new Relax game</button>'+seg()+'<div class="foot">'+foot(1)+'</div>'},
  menuPaint:function(x,W,H,sc){var k=H/844;x.fillStyle=this.ground;x.fillRect(0,0,W,H);var l=[{x:W/2,y:H*.215,r:222*k,c:1,m:BIGPOSE}];shadow(x,l[0].x,l[0].y,l[0].r);marbles(x,l,this.ground,1,sc);
    var r=40*k;l=[{x:24+r+4*k,y:H*.582,r:r,c:0},{x:24+r+4*k,y:H*.703,r:r,c:2}];rolled(l);
    l.forEach(function(q){x.fillStyle='#FFF9F4';x.beginPath();x.roundRect(24,q.y-44*k,W-48,88*k,44*k);x.fill()});l.forEach(function(q){shadow(x,q.x,q.y,q.r,.7)});marbles(x,l,'#FFF9F4',1,sc)},
  appIcon:function(x,n,sc){x.fillStyle='#F1D8CD';x.fillRect(0,0,n,n);var l=[{x:n*.60,y:n*.40,r:n*.56,c:1,m:BIGPOSE}];shadow(x,l[0].x,l[0].y,l[0].r);marbles(x,l,'#F1D8CD',1,sc);l=[{x:n*.20,y:n*.80,r:n*.155,c:0}];rolled(l);shadow(x,l[0].x,l[0].y,l[0].r);marbles(x,l,'#F1D8CD',1,sc)}
},
{ key:'line',name:'The line',font:'Shoulders',weight:900,mid:.355,ground:'#EFEDE6',low:'#C3BCCB',icon:{w:3,sharp:1},
  layout:function(W,H,safe){var top=safe+(safe?52:50),bot=safe?98:62,p=Math.min((W-35)/5,(H-top-bot)/9,71);return{p:p,x:(W-5*p)/2,y:top+(H-top-bot-9*p)/2,W:W,H:H}},
  paint:function(x,L,st,sc,o){var W=L.W,H=L.H,cy=L.y+4.5*L.p,G=this.ground,t=st.t,ev=st.ev,h=L.p/2;x.fillStyle=G;x.fillRect(0,0,W,cy);x.fillStyle=this.low;x.fillRect(0,cy,W,H-cy);
    // the two lines slide apart and one colour opens between them; each step pushes them further
    var q=h,back=t>S.end+400?1-out3((t-S.end-400)/420):1,e0=ev[ev.length-1];ev.forEach(function(e){q+=({3:.55,4:.85,5:1.5})[e.size]*L.p*out3((t-e.t)/260)});q=h+(q-h)*back;
    var fill=function(c){x.fillStyle=c;x.fillRect(0,cy-q,W,q*2)};fill('#fff');
    if(e0&&back>0){var pv=ev[ev.length-2];if(pv&&back===1)fill(FLAT[pv.c]);var g=out3((t-e0.t)/200);x.globalAlpha=Math.min(1,back*5);x.fillStyle=FLAT[e0.c];x.fillRect(0,cy-q*g,W,q*2*g);x.globalAlpha=1}
    x.fillStyle=INK;var f=o&&o.relax?.62:.70;x.fillRect(0,cy-q-1,W,2);x.fillRect(0,cy-q-5,W*f,7);x.fillRect(0,cy+q-1,W,2);
    drawBoard(x,2,L,st,G,sc);
    var e=ev[ev.length-1];if(e){var a=t-e.t;if(a>20&&a<(130+190)*e.k){var w=e.size*L.p-10,n=e.n?'CHAIN X'+(e.n+1):'+'+e.points;text(x,2,n,L.x+e.cx*L.p,cy,L.p*1.12*(.8+.2*clamp((a-20)/60)),INK,'center',w)}}},
  hud:function(m,relax){return '<div class="c-top">'+btn('back',2,'Back')+btn('restart',2,'Restart')+'<i class="chain">STREAK 3</i>'+btn('pause',2,'Pause')+'</div><div class="c-bot"><b class="score">1,240</b><b class="tm">'+(relax?'LEVEL 4':'0:42')+'</b></div>'},
  menu:function(){return '<h3>Marble Mayhem</h3><p class="best">Best score 12,480</p><button class="m1"><b>TIME BLAST</b><span>1 minute, power-ups</span></button><div class="m2"><b>RELAX</b><span>No timer</span><button class="ink">Resume</button><button class="ghost">New game</button></div>'+seg()+'<div class="foot">'+foot(2)+'</div>'},
  menuPaint:function(x,W,H,sc){var p=W/5.5,cy=H*.445,h=p/2+1;x.fillStyle=this.ground;x.fillRect(0,0,W,cy);x.fillStyle=this.low;x.fillRect(0,cy,W,H-cy);x.fillStyle='#fff';x.fillRect(0,cy-h,W,h*2);x.fillStyle=INK;x.fillRect(0,cy-h-6,W,7);x.fillRect(0,cy+h-1,W,2);
    var l=[];[3,0,2,4,1,3,0].forEach(function(c,i){l.push({x:W/2+(i-3)*p,y:cy,r:p*X.R,c:c})});rolled(l);l.forEach(function(q){shadow(x,q.x,q.y,q.r)});marbles(x,l,'#FFFFFF',p,sc)},
  appIcon:function(x,n,sc){x.fillStyle='#EFEDE6';x.fillRect(0,0,n,n/2);x.fillStyle='#C3BCCB';x.fillRect(0,n/2,n,n/2);x.fillStyle=FLAT[3];x.fillRect(0,n*.2,n,n*.6);x.fillStyle=INK;x.fillRect(0,n*.17,n,n*.045);x.fillRect(0,n*.785,n,n*.045);var p=n*.60,l=[{x:n*.5-p,y:n*.5,r:p*X.R,c:2},{x:n*.5,y:n*.5,r:p*X.R,c:0},{x:n*.5+p,y:n*.5,r:p*X.R,c:1}];rolled(l);l.forEach(function(q){shadow(x,q.x,q.y,q.r)});marbles(x,l,'#FFD361',p,sc)}
}];
var BIGPOSE=X.mul(X.rot('x',.5),X.rot('z',.9));
function rolled(l){var r=rng(5);l.forEach(function(q){q.m=q.m||mixedPose(r)})}
function btn(n,d,label){return '<button class="ib" aria-label="'+label+'">'+icon(n,d)+'</button>'}
function seg(){return '<div class="seg" role="group" aria-label="Difficulty"><button class="on">Easy</button><button>Hard</button></div>'}
function foot(d){return '<button>'+icon('board',d)+'<span>Leaderboard</span></button><button>'+icon('help',d)+'<span>How to play</span></button><button>'+icon('settings',d)+'<span>Settings</span></button>'}
// ---------- one phone screen ----------
function Phone(el,d,kind){this.el=el;this.d=d;this.kind=kind;this.W=390;this.H=844;this.relax=false;el.className='phone '+D[d].key+' '+kind;this.cv=document.createElement('canvas');this.ui=document.createElement('div');this.ui.className='ui';el.append(this.cv,this.ui);this.build()}
Phone.prototype={
  build:function(){var W=this.W,H=this.H;this.sc=Math.min(3,Math.max(2,window.devicePixelRatio||1));this.cv.width=W*this.sc;this.cv.height=H*this.sc;this.cv.style.width=W+'px';this.cv.style.height=H+'px';this.el.style.width=W+'px';this.el.style.height=H+'px';this.el.classList.toggle('short',H<700);
    this.L=D[this.d].layout(W,H,H<700?0:47);this.ui.innerHTML=this.kind==='menu'?D[this.d].menu():D[this.d].hud(0,this.relax);this.draw(this.t)},
  draw:function(t){var x=this.cv.getContext('2d'),d=D[this.d];this.t=t;x.setTransform(this.sc,0,0,this.sc,0,0);
    if(this.kind==='menu')return d.menuPaint(x,this.W,this.H,this.sc);
    var st=this.kind==='play'?stillState():stateAt(t);d.paint(x,this.L,st,this.sc,{relax:this.relax});
    var s=this.ui.querySelector('.score'),c=this.ui.querySelector('.chain'),n=st.ev.length;if(s)s.textContent=st.score.toLocaleString('en-US');
    if(c&&this.kind==='peak'){c.textContent=n>1?(this.d===2?'CHAIN X':'Chain ')+n:this.d===2?'STREAK 3':'Streak 3';c.classList.toggle('hot',n>1)}var k=this.ui.querySelector('.st');if(k&&this.kind==='peak'){k.style.visibility=n>1?'hidden':'';this.ui.style.color=n>3&&t<S.end+560?'#fff':''}}
};
// the frame shown when the clip is stopped: the fifth step has just popped
var last=S.ev[4],PEAK=last.t+T.pop*last.k+26;
function start(){painter=new X.Painter();
  var phones=[].map.call(document.querySelectorAll('[data-phone]'),function(e){var a=e.dataset.phone.split(' ');var p=new Phone(e,+a[0],a[1]);if(a[1]==='peak')p.draw(PEAK+(p.d===1?180:0));return p});
  document.querySelectorAll('[data-icon]').forEach(function(c){var n=+c.dataset.size||180,s=3;c.width=c.height=n*s;var x=c.getContext('2d');x.scale(s,s);D[+c.dataset.icon].appIcon(x,n,s)});
  document.querySelectorAll('[data-powers]').forEach(function(c){var d=+c.dataset.powers,s=3,n=354;c.width=n*s;c.height=58*s;var x=c.getContext('2d');x.scale(s,s);x.fillStyle=D[d].ground;x.fillRect(0,0,n,58);var l=['bomb','bolt','freeze','x2','cbomb','timed',null].map(function(p,i){return{x:25+i*50.6,y:27,r:23.5,c:[0,4,1,3,2,0,6][i],pu:p}});rolled(l);l.forEach(function(q){shadow(x,q.x,q.y,q.r)});marbles(x,l,D[d].ground,1,s);l.forEach(function(q){if(q.pu)badge(x,d,q,q.r)})});
  // the clip plays while it is on screen, and stops at the peak
  phones.forEach(function(p){if(p.kind!=='peak')return;var b=document.querySelector('[data-play="'+p.d+'"]'),on=false,run=0;
    function go(){var me=++run,t0=null;requestAnimationFrame(function tick(now){if(me!==run||!on)return;if(t0===null)t0=now;p.draw((now-t0)%S.total);requestAnimationFrame(tick)})}
    function set(v){on=v;run++;b.textContent=v?'Stop at the peak':'Play the clip';if(v)go();else p.draw(PEAK+(p.d===1?180:0))}
    b.onclick=function(){b.dataset.used=1;set(!on)};
    new IntersectionObserver(function(e){if(!e[0].isIntersecting)run++;else if(on)go();else if(!EASY&&!b.dataset.used){b.dataset.used=1;set(true)}},{threshold:.35}).observe(p.el);p.set=set});
  document.querySelectorAll('[data-relax]').forEach(function(b){b.onclick=function(){var p=phones.find(function(q){return q.d==b.dataset.relax&&q.kind==='play'});p.relax=!p.relax;b.textContent=p.relax?'Show Time Blast':'Show Relax';p.build()}});
  document.querySelectorAll('[data-small]').forEach(function(b){b.onclick=function(){var d=b.dataset.small,s=b.dataset.on!=='1';b.dataset.on=s?'1':'0';b.textContent=s?'Show 390 x 844':'Show 360 x 640';phones.forEach(function(p){if(p.d==d&&p.kind!=='peak'){p.W=s?360:390;p.H=s?640:844;p.build()}});fit()}});
  function fit(){var w=Math.min(document.documentElement.clientWidth,390);document.querySelectorAll('.slot').forEach(function(s){var p=s.firstElementChild,k=Math.min(1,w/p.offsetWidth);p.style.transform=k<1?'scale('+k+')':'';s.style.height=p.offsetHeight*k+'px'})}
  fit();addEventListener('resize',fit);window.lab={phones:phones,S:S,PEAK:PEAK,stateAt:stateAt,D:D,painter:painter,shadow:shadow,rng:rng,mixedPose:mixedPose,marbles:marbles};
}
(document.fonts?Promise.all(['400 20px Dela','400 20px Bagel','900 20px Shoulders','700 20px FigtreeX'].map(function(f){return document.fonts.load(f)})):Promise.resolve()).then(start,start);
})();
