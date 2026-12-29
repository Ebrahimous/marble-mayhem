/* The marbles of the game: Wet enamel, rolling, and the three power-up styles, in one shader. No images.
   This is the version to build from (docs/art/style-guide.md). It replaces enamel.js and power.js, which stay as they
   are because older pages are built from them.
   c: 0 red, 1 blue, 2 green, 3 amber, 4 purple, 5 ice.   v: 0 surface, 1 symbol, 2 shape.
   u: 0 plain, 1 lightning, 2 freeze, 3 bomb, 4 timed bomb, 5 x2, 6 colour bomb, 7 wild.
   A marble's matrix m turns screen directions into its own; roll() keeps it exact at any angle. */
(function(root){
'use strict';
var STEP = 2 * Math.PI / 3;           // one cell = one third of a turn
var R = 1 / STEP;                     // radius, in cells: distance / radius is always the turn
var ICE = 5;                          // the sixth colour: change its two shades here
var A = ['#BE0F06','#0F6BF0','#0AA150','#FFB31F','#3C0A86','#F6FFFF','#FFFFFF'];
var B = ['#E43E26','#54A2FF','#44D183','#FFD84A','#6529BE','#A3E4EF','#FFFFFF'];
// "Stronger shapes" in Settings: the same shapes, in tones further from the marble. Bombs and clusters stay one tone.
var STRONG=['#FF8570','#7CBBFF','#80E3AC','#FFEFA6','#8650D8','#4FB3C8'];
function mul(a,b){var r=[];for(var i=0;i<3;i++)for(var j=0;j<3;j++)r.push(a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j]);return r}
function rot(ax,t){var c=Math.cos(t),s=Math.sin(t);return ax==='x'?[1,0,0,0,c,-s,0,s,c]:ax==='y'?[c,0,s,0,1,0,-s,0,c]:[c,-s,0,s,c,0,0,0,1]}
var REST=mul(rot('x',.62),mul(rot('y',.42),rot('z',.3)));
// roll by dx, dy cells
function roll(m,dx,dy){if(dy)m=mul(m,rot('x',dy*STEP));if(dx)m=mul(m,rot('y',-dx*STEP));return m}
var FRAG=`precision highp float;
varying vec2 e; uniform float px; uniform mat3 M; uniform vec3 A,B,G,CA[6],CB[6]; uniform int K,V,U; uniform float cnt,beat,dim,help; uniform vec3 T[8]; uniform vec4 D[8]; uniform sampler2D S;
const vec3 L=vec3(-.4034,-.5002,.7664),INK=vec3(.013,.011,.014);
float sdBox(vec2 p,vec2 b,float r){p=abs(p)-b+r;return length(max(p,0.))+min(max(p.x,p.y),0.)-r;}
float field(vec3 q,int k){
  if(k==0) return q.z-1.55*(q.x*q.x-q.y*q.y)*(1.-.35*q.z*q.z);
  if(k==1){vec3 p=q*2.9;return dot(sin(p),cos(p.yzx));}
  vec3 a=abs(q);if(k==2) return max(a.x,max(a.y,a.z))-.862;
  if(k==3) return q.x*q.y*q.z*9.;
  if(k==4) return min(a.x,min(a.y,a.z))-.215;
  return .105-min(a.x,min(a.y,a.z));}
vec3 mark(vec3 q,float w,int k,vec3 a,vec3 b){float h=.004,f=field(q,k);vec3 g=vec3(field(q+vec3(h,0,0),k),field(q+vec3(0,h,0),k),field(q+vec3(0,0,h),k))-f;g/=h;g-=q*dot(g,q);
  float d=f/max(length(g),.35);if(k==0)d=.27-abs(d);return mix(a,b,smoothstep(-w,w,d));}
float win(vec3 d){vec3 c=normalize(vec3(-.46,-.62,.80)),u=normalize(cross(vec3(.581,.814,0.),c)),v=cross(c,u);float k=dot(d,c);return k>.05?sdBox(vec2(dot(d,u),dot(d,v))/k,vec2(.33,.24),.12):9.;}
vec3 srgb(vec3 c){return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
// one enamel surface. wet: 1 sharp window, 0 a soft bloom. nb: how much neighbour light
vec3 lit(vec3 N,vec3 a,vec2 p,float wet,float nb){
  float d=dot(N,L)*.5+.5;vec3 c=a*(.13+1.0*d*d);c*=mix(vec3(1.),a+.22,.35*(1.-d));c+=a*G*.30*smoothstep(-.1,1.,dot(N,normalize(vec3(.45,.60,.25))));
  float r=length(p);for(int i=0;i<8;i++){float k=nb*D[i].z*smoothstep(.45,1.,dot(p,D[i].xy))*smoothstep(1.04,.80,r);c=mix(c,c*.5+T[i]*.55,k*.50);}
  float F=.045+.955*pow(1.-max(N.z,0.),5.);vec3 R=reflect(vec3(0,0,-1),N);c=mix(c,mix(G*.36,G*.95+.03,smoothstep(-.5,.9,dot(R,L))),min(F*.62,.5));
  float b=win(R);c+=vec3(1.,.99,.97)*mix(.34*smoothstep(1.1,-.5,b),smoothstep(.03,-.02,b)*1.25+.10*smoothstep(.75,.0,b),wet);return c;}
// twelve even points round a ball
vec3 ico(int i){float g=.8507,h=.5257;int j=i>5?i-6:i;vec3 v=j==0?vec3(0,h,g):j==1?vec3(0,-h,g):j==2?vec3(h,g,0):j==3?vec3(-h,g,0):j==4?vec3(g,0,h):vec3(-g,0,h);return i>5?-v:v;}
float tri(float x){return abs(fract(x)-.5)*4.-1.;}
float seg(vec2 p,vec2 a,vec2 b){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}
float bolt(vec2 p){return min(seg(p,vec2(.40,-1.1),vec2(-.24,.13)),min(seg(p,vec2(-.24,.13),vec2(.24,-.13)),seg(p,vec2(.24,-.13),vec2(-.40,1.1))));}
float glyph(vec2 u,float n){if(max(abs(u.x),abs(u.y))>.98)return 0.;float r=n>7.5?1.:0.;return texture2D(S,vec2((n-r*8.+u.x*.5+.5)/8.,(r+u.y*.5+.5)/2.)).a;}
vec3 deep(){return K==3?vec3(.36,.085,.0):K==5?vec3(.015,.19,.26):A*.16+vec3(.004);}
vec3 pale(){return K==3||K==5?deep():mix(B,vec3(1.),.66);}
vec4 shade(vec2 p){
  float r=length(p);vec3 N=vec3(p,sqrt(max(1.-r*r,0.))),q=N*M;float w=px*.8/max(N.z,.22),t=2.*px;vec3 own=help>.5&&U==2?mark(q,w,K,A,B):mix(A,B,.28);
  if(U==0){if(r>1.)return vec4(0);return vec4(lit(N,mark(q,w,K,A,B),p,1.,1.),1.);}
  if(V==0){ // ---- the build of the marble
    if(r>1.)return vec4(0);
    if(U==1){ // a spark inside the marble: it faces you, like the shine, while the marble rolls round it
      float d=min(bolt(p),min(seg(p,vec2(-.24,.13),vec2(-.62,.50)),seg(p,vec2(.24,-.13),vec2(.62,-.50)))+.03),e=.035*smoothstep(.45,1.,r);
      vec3 c=lit(N,mark(q,w,K,A,B),p,1.,1.);c=mix(deep(),c,smoothstep(.135-e,.135-e+t,d));return vec4(mix(vec3(1.02,1.,.86),c,smoothstep(.095-e,.095-e+t,d)),1.);}
    if(U==2){ // frost creeps in from the rim, with six-sided needles; the colour is the clear middle
      float n=0.;vec3 a=abs(q);n=abs(sin(13.*(q.x+q.y))*sin(13.*(q.y-q.z))*sin(13.*(q.z+q.x)));float f=smoothstep(.62,.80,r+.24*n-.03);
      vec3 c=lit(N,own,p,0.,.4),i=vec3(.80,.90,.95)*(.62+.48*(dot(N,L)*.5+.5))+.10*n;i=mix(i,A,.16);return vec4(mix(c,i,f),1.);}
    if(U==3){ // a dark shell with eight round windows, one at each corner of a cube, so some always face you
      float d=dot(abs(q),vec3(.57735))-.885;float in_=smoothstep(-w*.45,w*.45,d);
      vec3 s=lit(N,INK*2.4,p,1.,.35),c=lit(N,mix(A,B,K==4?.85:.35),p,.0,.0)*mix(.45,1.12,smoothstep(.0,.05,d));return vec4(mix(s,c,in_),1.);}
    if(U==4){float u=clamp((8.-cnt)/7.,0.,1.);bool last=cnt<1.5;vec3 c=lit(N,mark(q,w,K,A,mix(A,B,.45)),p,1.,.6);float g=glyph(p/(mix(.56,.74,u)*(1.+.05*beat)),cnt-1.);
      if(last)c=mix(c,vec3(.97),smoothstep(t,-t,r-.68-.03*beat));else c+=mix(A,B,.6)*.5*beat*step(cnt,3.5);
      float an=fract(atan(p.x,-p.y)/6.28318+1.)*8.,on=step(an,cnt)*smoothstep(.05,.05+2.*t,abs(fract(an+.5)-.5)*1.0);
      c=mix(c,lit(N,INK*2.2,p,1.,.2),on*smoothstep(.76-t,.76+t,r));return vec4(mix(c,last?INK:(K==3||K==5)?deep():vec3(1.),smoothstep(.45,.55,g)),1.);}
    if(U==5){ // two small marbles in a clear shell; the pair faces you, each one rolls
      vec3 bg=mix(G*.80,own,.22);vec3 c=mix(bg,G*.42+own*.25,smoothstep(.80,1.,r));vec2 ax=vec2(.445,-.13);
      for(int i=0;i<2;i++){vec2 o=(p-(i==0?ax:-ax))/.455;float l=length(o);c*=1.-.32*smoothstep(1.35,.9,length(o-vec2(.12,.2)));if(l<1.){vec3 n=vec3(o,sqrt(1.-l*l));vec3 k=lit(n,mark(n*M,w*2.,K,A,B),o,1.,0.);c=mix(c,k,smoothstep(1.,1.-t*2.,l));}}
      float b=win(reflect(vec3(0,0,-1),N));return vec4(c+vec3(1.)*(smoothstep(.03,-.02,b)*.55+.5*pow(r,9.)*smoothstep(.2,-.9,dot(normalize(p+1e-4),vec2(.6,.8)))),1.);}
    if(U==6){float m=-1.;vec3 v=vec3(0);for(int i=0;i<12;i++){vec3 k=ico(i);float d=dot(q,k);if(d>m){m=d;v=k;}}
      vec3 tq=q-v*m;float rho=length(tq)/.515;vec3 bn=normalize(v*sqrt(max(1.-rho*rho,0.02))+tq/.515);vec3 n=normalize(mix(N,M*bn,.85));
      vec3 c=lit(n,mix(A,B,.30),p,1.,.6)*(.62+.38*N.z);return vec4(mix(c,K==5?vec3(.16,.42,.50):deep()*.6,smoothstep(.90,1.0,rho)),1.);}
    {vec3 k=q*2.1+vec3(.4,1.1,.2);float f=dot(sin(k),cos(k.yzx))*1.9+q.x*1.1+12.,g=fract(f);int i=int(mod(floor(f),6.)),j=int(mod(floor(f)+1.,6.));vec3 a=vec3(0),b=vec3(0);
      for(int n=0;n<6;n++){vec3 z=n==5?vec3(.93):mix(CA[n],CB[n],.25);if(n==i)a=z;if(n==j)b=z;}return vec4(lit(N,mix(a,b,smoothstep(1.-w*3.5,1.,g)),p,1.,.4),1.);}
  }
  if(V==1){ // ---- a symbol moulded into the enamel; it faces you, like the shine, while the marble rolls under it
    if(r>1.)return vec4(0);float un=clamp((8.-cnt)/7.,0.,1.);vec3 base=U==7?vec3(.93):mark(q,w,K,A,mix(A,B,.40));float n=U==1?8.:U==2?9.:U==3?10.:U==5?11.:U==6?12.:13.;
    float s=U==4?mix(.76,.96,un)*(1.+.05*beat):U==5?.88:.76;if(U==4)n=cnt-1.;vec2 u=(p-vec2(.03,.09))/s/(1.-.10*(1.-N.z));
    float g=glyph(u,n),h=.045;vec2 gr=vec2(glyph(u+vec2(h,0.),n)-glyph(u-vec2(h,0.),n),glyph(u+vec2(0.,h),n)-glyph(u-vec2(0.,h),n));float m=smoothstep(.42,.58,g);vec3 in_=pale();
    if(U==7){float an=mod(atan(u.y,u.x)/1.0472+6.5,6.);int i=int(an);in_=length(u)<.30?INK*3.:i==0?CA[0]:i==1?CA[1]:i==2?CA[2]:i==3?CA[3]:i==4?CA[4]:CB[5]*.7;}
    if(U==4&&cnt<3.5){base=mix(base,vec3(1.),(cnt<1.5?.95:.80)*smoothstep(-t,t,r-(cnt<1.5?.84-.05*beat:.90)));if(K!=3&&K!=5)in_=vec3(1.);}
    vec3 c=lit(N,mix(base,in_,m),p,1.,.7);float bev=dot(gr,vec2(.63,.77))*.6;return vec4(max(c*(1.-max(bev,0.)*.75)+max(-bev,0.)*.30,0.),1.);}
  // ---- form: the outline itself changes
  if(U==1){ // split from top to bottom by a bolt that faces you; the halves roll behind it, the bright core shows between
    float d=bolt(p),gap=.125;if(r<=1.&&d>gap)return vec4(mix(deep(),lit(N,mark(q,w,K,A,B),p,1.,1.),smoothstep(gap+.035,gap+.035+t,d)),1.);
    if(r>.84)return vec4(0);vec3 n=vec3(p,sqrt(max(.7056-r*r,0.)))/.84;return vec4(vec3(1.,.985,.84)*(.84+.26*n.z),1.);}
  if(U==2){ // a cut crystal with twelve flat faces
    float z=9.,z2=9.,lo=-9.;vec3 n=vec3(0,0,1);for(int i=0;i<12;i++){vec3 k=M*ico(i);float v=(.835-dot(k.xy,p))/k.z;if(k.z>0.){if(v<z){z2=z;z=v;n=k;}else if(v<z2)z2=v;}else lo=max(lo,v);}
    if(z<lo)return vec4(0);float d=dot(n,L)*.5+.5;vec3 a=mix(own,vec3(.86,.94,.97),.03),c=lit(n,a,p,0.,.3)*(.80+.62*d*d);c=mix(c,vec3(.90,.97,1.),.85*smoothstep(.10,.03,z2-z)+.05*smoothstep(.45,.95,r));return vec4(c,1.);}
  if(U==5){vec2 ax=vec2(.46,-.16);vec4 o=vec4(0);for(int i=0;i<2;i++){vec2 k=(p-(i==0?ax:-ax))/.52;float l=length(k);if(l<1.){vec3 n=vec3(k,sqrt(1.-l*l));o=vec4(lit(n,mark(n*M,w*2.,K,A,B),k,1.,.0),1.);}}return o;}
  if(U==3){float z=-9.;vec3 n=N,a=INK*2.2;bool hit=false;if(r<.83){n=vec3(p,sqrt(.6889-r*r))/.83;z=n.z*.83;hit=true;}float occ=0.;
    for(int i=0;i<8;i++){float f=float(i);vec3 k=M*(vec3(mod(f,2.),mod(floor(f/2.),2.),floor(f/4.))*2.-1.)*.5774*.545;vec2 o=p-k.xy;float l=length(o);if(l<.47){float zz=k.z+sqrt(.2209-l*l);if(zz>z){z=zz;n=vec3(o,sqrt(.2209-l*l))/.47;a=mix(A,B,K==4?.75:.35);hit=true;}}}
    return hit?vec4(lit(n,a,p,1.,.4)*mix(.5,1.,smoothstep(-.1,.5,z)),1.):vec4(0);}
  if(U==4){float u=clamp((8.-cnt)/7.,0.,1.);bool last=cnt<1.5;vec4 o=vec4(0);const float C=.80;
    for(int i=0;i<8;i++){if(float(i)+.5>cnt)continue;float an=float(i)*.7854;vec2 k=(p-vec2(sin(an),-cos(an))*.845)/(.165*(1.+(cnt<3.5?.16*beat:0.)));float l=length(k);if(l<1.)o=vec4(lit(vec3(k,sqrt(1.-l*l)),INK*2.2,k,1.,0.),1.);}
    if(r<C){vec3 n=vec3(p,sqrt(C*C-r*r))/C;vec3 c=lit(n,mark(n*M,w*1.3,K,A,mix(A,B,.45)),p/C,1.,.0);if(last)c=mix(c,vec3(.97),smoothstep(t,-t,r-.57-.04*beat));float g=glyph(p/(mix(.54,.66,u)*(1.+.05*beat)),cnt-1.);o=vec4(mix(c,last?INK:(K==3||K==5)?deep():vec3(1.),smoothstep(.45,.55,g)),1.);}
    return o;}
  if(U==7){ // wild: six big balls, one of each colour; the colour bomb is twelve small ones
    float z=-9.;vec3 n=N,a=INK;for(int i=0;i<6;i++){vec3 v=i==0?vec3(1,0,0):i==1?vec3(-1,0,0):i==2?vec3(0,1,0):i==3?vec3(0,-1,0):i==4?vec3(0,0,1):vec3(0,0,-1),k=M*v*.47;vec2 o=p-k.xy;float l=length(o);
      if(l<.53){float zz=k.z+sqrt(.2809-l*l);if(zz>z){z=zz;n=vec3(o,sqrt(.2809-l*l))/.53;a=i==0?mix(CA[0],CB[0],.25):i==1?mix(CA[1],CB[1],.3):i==2?mix(CA[2],CB[2],.3):i==3?CA[3]:i==4?mix(CA[4],CB[4],.2):vec3(.93);}}}
    if(z<-8.)return vec4(0);return vec4(lit(n,a,p,1.,.4)*mix(.42,1.,smoothstep(-.05,.6,z)),1.);}
  {float R=.405,z=-9.;vec3 n=N,a=INK;bool hit=false;for(int i=0;i<12;i++){vec3 v=ico(i),k=M*v*.615;vec2 o=p-k.xy;float l=length(o);if(l<R){float zz=k.z+sqrt(R*R-l*l);if(zz>z){z=zz;n=vec3(o,sqrt(R*R-l*l))/R;hit=true;
      a=mix(A,B,.30);}}}
    if(!hit){if(r<.62)return vec4(deep()*.5,1.);return vec4(0);}float dp=smoothstep(.05,.75,z);return vec4(lit(n,a,p,1.,.5)*mix(.38,1.,dp),1.);}
}
void main(){
  vec4 s=vec4(0);
  if(U==0){float r=length(e),al=clamp((1.-r)/px+.5,0.,1.);if(al<=0.)discard;vec2 p=e*min(1.,.9995/max(r,1e-4));s=vec4(shade(p).rgb,1.);vec3 c=s.rgb;vec3 k=max(c-.78,0.);c=min(c,.78)+.22*(1.-exp(-k/.30));c=mix(c,vec3(1.),dim);gl_FragColor=vec4(srgb(c)*al,al);return;}
  for(int i=0;i<9;i++){vec2 o=(vec2(mod(float(i),3.),floor(float(i)/3.))-1.)/3.*px;vec4 v=shade(e+o);vec3 k=max(v.rgb-.78,0.);v.rgb=min(v.rgb,.78)+.22*(1.-exp(-k/.30));s+=vec4(v.rgb*v.a,v.a);}
  s/=9.;if(s.a<=0.)discard;gl_FragColor=vec4(srgb(mix(s.rgb/s.a,vec3(1.),dim))*s.a,s.a);
}`;
function lin(v){v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}
function rgb(h){return[1,3,5].map(function(i){return lin(parseInt(h.substr(i,2),16))})}
var FONT='Dela';   // the numbers and x2 inside marbles use the display font; load it first
// the symbols, drawn once in code: 1 to 8, then the seven signs
function atlas(){var n=128,c=document.createElement('canvas');c.width=n*8;c.height=n*2;var x=c.getContext('2d');x.fillStyle=x.strokeStyle='#fff';x.lineCap=x.lineJoin='round';
  function at(i,f){x.save();x.translate((i%8+.5)*n,(Math.floor(i/8)+.5)*n);x.scale(n/2,n/2);f();x.restore()}
  function dot(a,b,r){x.beginPath();x.arc(a,b,r,0,7);x.fill()}
  for(var i=1;i<9;i++)(function(i){at(i-1,function(){x.textAlign='center';x.textBaseline='alphabetic';x.scale(.01,.01);x.font='400 172px '+FONT+', system-ui, sans-serif';var m=x.measureText(i);x.fillText(i,(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)})})(i);
  at(8,function(){x.lineWidth=.1;x.beginPath();[[.22,-.82],[-.52,.14],[-.06,.14],[-.24,.82],[.52,-.2],[.06,-.2]].forEach(function(p,i){x[i?'lineTo':'moveTo'](p[0],p[1])});x.closePath();x.fill();x.stroke()});
  at(9,function(){x.lineWidth=.17;for(var k=0;k<6;k++){x.rotate(Math.PI/3);x.beginPath();x.moveTo(0,0);x.lineTo(0,-.74);x.moveTo(-.2,-.72);x.lineTo(0,-.48);x.lineTo(.2,-.72);x.stroke()}});
  at(10,function(){dot(-.1,.2,.52);x.lineWidth=.3;x.lineCap='butt';x.beginPath();x.moveTo(.18,-.1);x.lineTo(.42,-.35);x.stroke();x.lineCap='round';x.lineWidth=.13;x.beginPath();x.moveTo(.4,-.33);x.quadraticCurveTo(.5,-.72,.8,-.5);x.stroke()});
  at(11,function(){x.lineWidth=.30;x.beginPath();x.moveTo(-.76,-.12);x.lineTo(-.32,.40);x.moveTo(-.32,-.12);x.lineTo(-.76,.40);x.stroke();
    x.scale(.01,.01);x.font='400 142px '+FONT+', system-ui, sans-serif';x.textAlign='center';x.fillText('2',38,52)});
  at(12,function(){dot(0,0,.3);for(var k=0;k<6;k++){x.rotate(Math.PI/3);dot(0,-.62,.19)}});
  at(13,function(){dot(0,0,.2);for(var k=0;k<6;k++){dot(.58*Math.cos(k*Math.PI/3),.58*Math.sin(k*Math.PI/3),.25)}});return c}
function Painter(){
  var cv=this.canvas=document.createElement('canvas'),gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});if(!gl)throw new Error('no WebGL');
  function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x}
  var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 e;uniform vec4 Q;uniform float px;void main(){e=p*(1.08+px);gl_Position=vec4(Q.xy+e*Q.zw,0.,1.);}'));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);var l=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas());gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  var loc={};['px','dim','help','M','A','B','G','K','V','U','cnt','beat','T','D','Q','CA','CB'].forEach(function(n){loc[n]=gl.getUniformLocation(pr,n)});
  var a=A.map(rgb),b=B.map(rgb),light=B.map(function(h,i){return rgb(h).map(function(v,j){return Math.min(1,v*.75+a[i][j]*.45)})}),flat=function(z){return[].concat.apply([],z.slice(0,6))};gl.uniform3fv(loc.CA,flat(a));gl.uniform3fv(loc.CB,flat(b));
  var deepG=a[2].map(function(v){return v*.68});   // the big marble's green is deeper, so white text reads on it
  var strong=STRONG.map(rgb),soft=b.map(function(z,i){var g=i===2?deepG:a[i];return z.map(function(v,j){return g[j]+(v*(i===2?.68:1)-g[j])*.35})});
  // list, in device px: {x,y,r,c,m, u,v,n (timer), beat 0..1, dim 0..1, soft (big marble under text)}. near: how close counts as beside. help: Stronger shapes
  this.paint=function(w,h,list,ground,near,help){if(cv.width<w||cv.height<h){cv.width=Math.max(cv.width,w);cv.height=Math.max(cv.height,h)}var H=cv.height,Wd=cv.width;gl.viewport(0,0,Wd,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform3fv(loc.G,rgb(ground));
    list.forEach(function(q){if(q.r<.5)return;var t=new Float32Array(24),d=new Float32Array(32),n=0;if(near)list.forEach(function(o){if(o===q||n>7)return;var x=o.x-q.x,y=o.y-q.y,l=Math.hypot(x,y),k=(near*1.32-l)/(near*.3);if(k<=0||l<1)return;t.set(o.u===7?[.8,.8,.8]:light[o.c],n*3);d.set([x/l,y/l,Math.min(1,k),0],n*4);n++});
      gl.uniform3fv(loc.T,t);gl.uniform4fv(loc.D,d);gl.uniform1i(loc.K,q.c);gl.uniform1i(loc.U,q.u||0);gl.uniform1i(loc.V,q.v||0);gl.uniform1f(loc.cnt,q.n||8);gl.uniform1f(loc.beat,q.beat||0);gl.uniform3fv(loc.A,q.soft&&q.c===2?deepG:a[q.c]);gl.uniform3fv(loc.B,q.soft?soft[q.c]:help&&(!q.u||q.u===4||q.u===1||q.u===2||(q.v===1&&q.u!==7))?strong[q.c]:b[q.c]);gl.uniform1f(loc.dim,q.dim||0);gl.uniform1f(loc.help,help?1:0);gl.uniform1f(loc.px,1/q.r);gl.uniformMatrix3fv(loc.M,false,q.m||REST);
      gl.uniform4f(loc.Q,q.x/Wd*2-1,1-q.y/H*2,q.r/Wd*2,-q.r/H*2);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)});return cv};
}
root.Marble={Painter:Painter,A:A,B:B,R:R,STEP:STEP,REST:REST,roll:roll,rot:rot,mul:mul,rgb:rgb};
})(window);
