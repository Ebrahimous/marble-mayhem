/**
 * marbleShader.js: draws one marble: Wet enamel, rolling. A power-up has its
 * symbol moulded into it. Ported from tools/art/marble.js.
 *   K colour 0-5
 *   U 0 plain, 1 lightning, 2 freeze, 3 bomb, 4 timed bomb, 5 x2, 6 colour bomb, 7 wild
 */
export const VERTEX = `attribute vec2 p; varying vec2 e; uniform vec4 Q; uniform float px;
void main(){ e = p * (1.08 + px); gl_Position = vec4(Q.xy + e * Q.zw, 0., 1.); }`;

// Every kind of marble gets its own small shader. One shader for all of them
// took Windows browsers 20 seconds to prepare; these take a fraction of a second.
export const fragment = (u = 0) => `precision highp float;
const int U=${u};
varying vec2 e; uniform float px; uniform mat3 M; uniform vec3 A,B,G,CA[6],CB[6]; uniform int K; uniform float cnt,beat,dim,fade; uniform vec3 T[8]; uniform vec4 D[8]; uniform sampler2D S;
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
float glyph(vec2 u,float n){if(max(abs(u.x),abs(u.y))>.98)return 0.;float r=floor((n+.5)/8.);return texture2D(S,vec2((n-r*8.+u.x*.5+.5)/8.,(r+u.y*.5+.5)/4.)).a;}
float digit(){return cnt<8.5?cnt-1.:cnt+5.;} // 9 to 12 come after the signs
vec3 deep(){return K==3?vec3(.36,.085,.0):K==5?vec3(.015,.19,.26):A*.16+vec3(.004);}
vec3 pale(){return K==3||K==5?deep():mix(B,vec3(1.),.66);}
vec4 shade(vec2 p){
  float r=length(p);vec3 N=vec3(p,sqrt(max(1.-r*r,0.))),q=N*M;float w=px*.8/max(N.z,.22),t=2.*px;
  if(U==0){if(r>1.)return vec4(0);return vec4(lit(N,mark(q,w,K,A,B),p,1.,1.),1.);}
  // a power-up: the symbol faces you, like the shine, while the marble rolls under it
  if(r>1.)return vec4(0);float un=clamp((8.-cnt)/7.,0.,1.);vec3 base=U==7?vec3(.93):mark(q,w,K,A,mix(A,B,.40));float n=U==1?8.:U==2?9.:U==3?10.:U==5?11.:U==6?12.:13.;
  float s=U==4?mix(.76,.96,un)*(1.+.05*beat):U==5?.88:.76;if(U==4)n=digit();vec2 u=(p-vec2(.03,.09))/s/(1.-.10*(1.-N.z));
  float g=glyph(u,n),h=.045;vec2 gr=vec2(glyph(u+vec2(h,0.),n)-glyph(u-vec2(h,0.),n),glyph(u+vec2(0.,h),n)-glyph(u-vec2(0.,h),n));float m=smoothstep(.42,.58,g);vec3 in_=pale();
  if(U==7){float an=mod(atan(u.y,u.x)/1.0472+6.5,6.);int i=int(an);in_=length(u)<.30?INK*3.:i==0?CA[0]:i==1?CA[1]:i==2?CA[2]:i==3?CA[3]:i==4?CA[4]:CB[5]*.7;}
  if(U==4&&cnt<3.5){base=mix(base,vec3(1.),(cnt<1.5?.95:.80)*smoothstep(-t,t,r-(cnt<1.5?.84-.05*beat:.90)));if(K!=3&&K!=5)in_=vec3(1.);}
  vec3 c=lit(N,mix(base,in_,m),p,1.,.7);float bev=dot(gr,vec2(.63,.77))*.6;return vec4(max(c*(1.-max(bev,0.)*.75)+max(-bev,0.)*.30,0.),1.);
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
