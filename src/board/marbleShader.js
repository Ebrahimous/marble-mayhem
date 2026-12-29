/**
 * marbleShader.js: draws one marble: Wet enamel, rolling, with the three styles
 * of power-up. Ported from tools/art/marble.js; change the look there first.
 *   K colour 0-5   V style: 0 surface, 1 symbol, 2 shape
 *   U 0 plain, 1 lightning, 2 freeze, 3 bomb, 4 timed bomb, 5 x2, 6 colour bomb, 7 wild
 */
export const VERTEX = `attribute vec2 p; varying vec2 e; uniform vec4 Q; uniform float px;
void main(){ e = p * (1.08 + px); gl_Position = vec4(Q.xy + e * Q.zw, 0., 1.); }`;

// Every kind of marble gets its own small shader. One shader for all of them
// took Windows browsers 20 seconds to prepare; these take a fraction of a second.
export const fragment = (u = 0, v = 0) => `precision highp float;
const int U=${u}; const int V=${v};
varying vec2 e; uniform float px; uniform mat3 M; uniform vec3 A,B,G,CA[6],CB[6]; uniform int K; uniform float cnt,beat,dim,help,fade; uniform vec3 T[8]; uniform vec4 D[8]; uniform sampler2D S;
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
float glyph(vec2 u,float n){if(max(abs(u.x),abs(u.y))>.98)return 0.;float r=floor((n+.5)/8.);return texture2D(S,vec2((n-r*8.+u.x*.5+.5)/8.,(r+u.y*.5+.5)/4.)).a;}
float digit(){return cnt<8.5?cnt-1.:cnt+5.;} // 9 to 12 come after the signs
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
    if(U==4){float u=clamp((8.-cnt)/7.,0.,1.);bool last=cnt<1.5;vec3 c=lit(N,mark(q,w,K,A,mix(A,B,.45)),p,1.,.6);float g=glyph(p/(mix(.56,.74,u)*(1.+.05*beat)),digit());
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
    float s=U==4?mix(.76,.96,un)*(1.+.05*beat):U==5?.88:.76;if(U==4)n=digit();vec2 u=(p-vec2(.03,.09))/s/(1.-.10*(1.-N.z));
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
    if(r<C){vec3 n=vec3(p,sqrt(C*C-r*r))/C;vec3 c=lit(n,mark(n*M,w*1.3,K,A,mix(A,B,.45)),p/C,1.,.0);if(last)c=mix(c,vec3(.97),smoothstep(t,-t,r-.57-.04*beat));float g=glyph(p/(mix(.54,.66,u)*(1.+.05*beat)),digit());o=vec4(mix(c,last?INK:(K==3||K==5)?deep():vec3(1.),smoothstep(.45,.55,g)),1.);}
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
  if(U==0){float r=length(e),al=clamp((1.-r)/px+.5,0.,1.);if(al<=0.)discard;al*=fade;vec2 p=e*min(1.,.9995/max(r,1e-4));s=vec4(shade(p).rgb,1.);vec3 c=s.rgb;vec3 k=max(c-.78,0.);c=min(c,.78)+.22*(1.-exp(-k/.30));c=mix(c,vec3(1.),dim);gl_FragColor=vec4(srgb(c)*al,al);return;}
  for(int i=0;i<9;i++){vec2 o=(vec2(mod(float(i),3.),floor(float(i)/3.))-1.)/3.*px;vec4 v=shade(e+o);vec3 k=max(v.rgb-.78,0.);v.rgb=min(v.rgb,.78)+.22*(1.-exp(-k/.30));s+=vec4(v.rgb*v.a,v.a);}
  s/=9.;if(s.a<=0.)discard;gl_FragColor=vec4(srgb(mix(s.rgb/s.a,vec3(1.),dim))*s.a,s.a);
}`;

/** The symbols and numbers inside power-ups, drawn once: 1 to 8, then the seven signs. */
export function drawSymbols() {
  const n = 128;
  const canvas = document.createElement('canvas');
  canvas.width = n * 8;
  canvas.height = n * 4;
  const x = canvas.getContext('2d');
  const font = size => `400 ${size}px Dela, system-ui, sans-serif`;
  const TURN = Math.PI / 3;
  x.fillStyle = x.strokeStyle = '#fff';
  x.lineCap = x.lineJoin = 'round';
  const at = (i, draw) => {
    x.save();
    x.translate((i % 8 + 0.5) * n, (Math.floor(i / 8) + 0.5) * n);
    x.scale(n / 2, n / 2);
    draw();
    x.restore();
  };
  const dot = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  const line = (...points) => {
    x.beginPath();
    points.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  };

  for (let i = 1; i <= 12; i++) {
    at(i < 9 ? i - 1 : i + 5, () => {
      x.textAlign = 'center';
      x.scale(0.01, 0.01);
      x.font = font(i < 10 ? 172 : 118);
      const m = x.measureText(i);
      x.fillText(i, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    });
  }
  at(8, () => { // lightning
    x.lineWidth = 0.1;
    line([0.22, -0.82], [-0.52, 0.14], [-0.06, 0.14], [-0.24, 0.82], [0.52, -0.2], [0.06, -0.2]);
    x.closePath(); x.fill(); x.stroke();
  });
  at(9, () => { // freeze
    x.lineWidth = 0.17;
    for (let k = 0; k < 6; k++) {
      x.rotate(TURN);
      line([0, 0], [0, -0.74]); x.stroke();
      line([-0.2, -0.72], [0, -0.48], [0.2, -0.72]); x.stroke();
    }
  });
  at(10, () => { // bomb
    dot(-0.1, 0.2, 0.52);
    x.lineWidth = 0.3; x.lineCap = 'butt';
    line([0.18, -0.1], [0.42, -0.35]); x.stroke();
    x.lineCap = 'round'; x.lineWidth = 0.13;
    x.beginPath(); x.moveTo(0.4, -0.33); x.quadraticCurveTo(0.5, -0.72, 0.8, -0.5); x.stroke();
  });
  at(11, () => { // x2
    x.lineWidth = 0.3;
    line([-0.76, -0.12], [-0.32, 0.4]); x.stroke();
    line([-0.32, -0.12], [-0.76, 0.4]); x.stroke();
    x.scale(0.01, 0.01); x.font = font(142); x.textAlign = 'center'; x.fillText('2', 38, 52);
  });
  at(12, () => { // colour bomb
    dot(0, 0, 0.3);
    for (let k = 0; k < 6; k++) { x.rotate(TURN); dot(0, -0.62, 0.19); }
  });
  at(13, () => { // wild
    dot(0, 0, 0.2);
    for (let k = 0; k < 6; k++) dot(0.58 * Math.cos(k * TURN), 0.58 * Math.sin(k * TURN), 0.25);
  });
  return canvas;
}
