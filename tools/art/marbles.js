/* Marble looks: a small ray tracer. World unit = one marble radius.
   x right, y down the screen, z towards the viewer. No outside libraries. */
(function (root) {
'use strict';
var P = 2 * Math.PI / 3; // marble spacing: a marble rolls one third of a turn per step

var FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 o;
uniform vec2 uOrg; uniform float uScale, uH, uOff, uRoll, uPitch;
uniform ivec2 uDim; uniform int uLook, uAA, uKind, uLane, uMatch;
uniform sampler2D uTex;            // per marble: 3 rows of rotation, colour in w of row 0
uniform vec3 uA[6]; uniform vec3 uB[6];
uniform vec3 uBg, uLine;
#define P uPitch
const vec3 L = normalize(vec3(-.50,-.62,.95));
struct Ball { vec3 c; float r; int id; int col; };
Ball nb[9]; bool gHit; // did the last ray land on a neighbour?
float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }

Ball getBall(vec2 p,int dc,int dr){
  float fx=p.x/P, fy=p.y/P; int c,r; float ox=0.,oy=0.;
  if(uKind==2){ r=int(floor(fy))+dr; if(r==uLane) ox=uOff; c=int(floor(fx-ox))+dc; }
  else { c=int(floor(fx))+dc; if(uKind==1&&c==uLane) oy=uOff; r=int(floor(fy-oy))+dr; }
  Ball b; b.r=0.; b.id=-1; b.col=0; b.c=vec3(0);
  float kx=float(c)+.5+ox, ky=float(r)+.5+oy;
  float s=clamp(min(min(kx,float(uDim.x)-kx),min(ky,float(uDim.y)-ky))+.5,0.,1.);
  bool lane=(uKind==1&&c==uLane)||(uKind==2&&r==uLane);
  if(s<=0.||(!lane&&(c<0||r<0||c>=uDim.x||r>=uDim.y))) return b;
  int cc=((c%uDim.x)+uDim.x)%uDim.x, rr=((r%uDim.y)+uDim.y)%uDim.y;
  b.id=rr*uDim.x+cc; b.r=s; b.c=vec3(kx*P,ky*P,s);
  b.col=int(texelFetch(uTex,ivec2(b.id,0),0).w+.5); if(lane) b.id+=1000;
  return b;
}
// screen point -> the marble's own space, so shapes turn with it
vec3 obj(vec3 q,int id){
  if(id>=1000){ id-=1000; float a=uOff*uRoll, c=cos(a), s=sin(a);
    if(uKind==1) q=vec3(q.x, q.y*c-q.z*s, q.y*s+q.z*c);
    else if(uKind==2) q=vec3(q.x*c-q.z*s, q.y, q.x*s+q.z*c); }
  return vec3(dot(texelFetch(uTex,ivec2(id,0),0).xyz,q),dot(texelFetch(uTex,ivec2(id,1),0).xyz,q),dot(texelFetch(uTex,ivec2(id,2),0).xyz,q));
}
// one bold shape per colour; > 0 inside
float shape(vec3 q,int c){
  if(c==0) return .30-abs(q.y);                       // one broad band
  if(c==1) return q.y+.30*sin(3.1*q.x);               // a wave
  if(c==2) return abs(q.z)-.76;                       // a round spot, front and back
  if(c==3) return q.x+.02;                            // half and half
  if(c==4){ vec2 u=q.xy; if(q.z<0.) u.y=-u.y; float k=max(max(u.y,dot(u,vec2(.866,-.5))),dot(u,vec2(-.866,-.5))); // a soft triangle, front and back
    return min(.40-mix(k,length(u)*.62,.30),abs(q.z)-.25); }
  return .13-abs(abs(q.y)-.36);                       // two bands
}
float sdBox(vec2 p,vec2 b,float r){ p=abs(p)-b+r; return length(max(p,0.))+min(max(p.x,p.y),0.)-r; }
vec2 plate(vec3 d,vec3 c,float rot){ vec3 u=normalize(cross(vec3(sin(rot),cos(rot),0.),c)), v=cross(c,u); float k=dot(d,c);
  return k>.05?vec2(dot(d,u),dot(d,v))/k:vec2(9.); }
// the studio: one big soft window, one thin strip opposite
vec3 env(vec3 d,float blur){
  bool dark=uLook==0||uLook==2||uLook==4;
  float b=sdBox(plate(d,normalize(vec3(-.46,-.62,.80)),.62),vec2(.33,.24),.12);
  float w=1.-smoothstep(-.02-blur,.03+blur,b); bool met=uLook==2;
  if(met){ float h=dot(d,normalize(vec3(-.35,-.75,.45))); return vec3(.05,.052,.06)+vec3(.95,.96,1.)*smoothstep(-.25,.85+blur*.3,h)*1.05+vec3(.35,.40,.5)*smoothstep(.35,.95,-h)+vec3(1.,.985,.96)*w*5.; }
  if(dark) return vec3(.03,.033,.04)+vec3(.10,.105,.12)*smoothstep(-.4,.9,dot(d,L))+vec3(1.,.985,.96)*w*17.;
  return mix(vec3(.30,.30,.32),vec3(.80,.80,.81),smoothstep(-.5,.9,dot(d,L)))+vec3(1.,.99,.97)*w*26.;
}
vec3 surfaceL(vec2 p,bool lines){
  vec3 c=uBg; vec2 e=(p-vec2(uDim)*P*.5)/float(uDim.x)/P;
  c*=1.+.10*dot(e,vec2(-.5,-.6));
  float m=float(uMatch)*P;
  if(lines&&uMatch>=0){
    float a=min(abs(p.y-m),abs(p.y-m-P));
    c=mix(c,uLine,1.-smoothstep(.052,.052+1.6/uScale,a));
  }
  vec3 add=vec3(0); float sh=1.;
  for(int i=0;i<9;i++) if(nb[i].r>.01){ Ball b=nb[i]; vec2 d=(p-b.c.xy)/b.r; vec2 dir=normalize(-L.xy);
    float ao=exp(-dot(d,d)*.75); float ds=length(d-dir*.55);
    float s=smoothstep(1.45,.35,ds);
    bool glassy=uLook==0||uLook==3||uLook==4;
    sh*=1.-(uLook==5?0.:uLook==3?.10:.62)*s; sh*=1.-(uLook==5?0.:uLook==3?.18:.5)*ao;
    if(glassy){ float g=exp(-pow(length(d-dir*(uLook==3?.2:1.02)),2.)*(uLook==3?1.1:5.)); add+=uA[b.col]*g*(uLook==3?-.0:uLook==0?.22:.15); 
      if(uLook==3) c=mix(c,c*(uA[b.col]*.75+.25)*1.12,clamp(g*1.25,0.,1.)); }
  }
  return c*sh+add;
}
vec3 surface(vec2 p){ return surfaceL(p,false); }
vec3 pal(vec3 q,int c,float w){ return mix(uA[c],uB[c],smoothstep(-w,w,shape(q,c))); }
// how a marble looks when seen in another marble
vec3 simple(vec3 n,Ball b){ vec3 c=pal(obj(n,b.id),b.col,.03); float d=.5+.5*dot(n,L);
  return c*(.18+.95*d*d)+env(reflect(vec3(0,0,-1),n),.1)*.03; }
vec3 trace(vec3 ro,vec3 rd,int self,float blur){
  float t=1e9; vec3 n; int hit=-1;
  for(int i=0;i<9;i++) if(nb[i].r>.01&&i!=self){ vec3 oc=ro-nb[i].c; float b=dot(oc,rd), q=b*b-dot(oc,oc)+nb[i].r*nb[i].r;
    if(q>0.){ float u=-b-sqrt(q); if(u>1e-3&&u<t){ t=u; hit=i; n=(oc+rd*u)/nb[i].r; } } }
  gHit=hit>=0; if(gHit) return simple(n,nb[hit]);
  vec3 e=env(rd,blur); if(rd.z<-.02){ vec2 p=(ro-rd*ro.z/rd.z).xy; e=mix(e,surface(p),smoothstep(.0,.6,-rd.z)); }
  return e;
}
float fres(float c,float f){ return f+(1.-f)*pow(1.-c,5.); }
// colour bouncing from the marbles beside this one
vec3 bounce(vec3 pos,vec3 N,float k){ vec3 s=vec3(0); for(int i=0;i<9;i++) if(i!=4&&nb[i].r>.01){ vec3 d=nb[i].c-pos; float l2=dot(d,d);
  s+=uA[nb[i].col]*max(dot(N,d)/sqrt(l2),0.)*nb[i].r*nb[i].r/l2; } return s*k; }

vec3 deepGlass(vec3 N,Ball b,float j){
  vec3 V=vec3(0,0,1); vec3 T=refract(-V,N,1./1.5); float len=-2.*dot(N,T);
  vec3 A=uA[b.col],B=uB[b.col]; vec3 ext=-log(clamp(A,.012,.97)); vec3 c=vec3(0), tr=vec3(1);
  const int K=14; float dt=len/float(K); 
  for(int i=0;i<K;i++){ vec3 x=N+T*(float(i)+.05+j)*dt; float r2=dot(x,x);
    vec3 q=obj(x,b.id); float s=smoothstep(-.05,.05,shape(q/max(sqrt(r2),.55),b.col))*smoothstep(.30,.42,r2)*smoothstep(.97,.88,r2);
    float bl=dot(x,L), path=-bl+sqrt(max(bl*bl-r2+1.,0.));
    float focus=1.+3.4*pow(max(-bl,0.),2.2);
    vec3 li=exp(-ext*path*.62)*focus*.80;
    float dens=mix(.85,5.0,s); vec3 al=mix(A,B,s);
    vec3 e=al*li*(1.-exp(-dens*dt)); c+=tr*e; tr*=exp(-(ext*.62+dens*.55)*dt); }
  vec3 X=N+T*len, D=refract(T,-X,1.5); if(D==vec3(0)) D=reflect(T,-X);
  c+=tr*trace(b.c+X*b.r*1.001,D,4,.1)*1.0;
  float F=fres(N.z,.045); vec3 R=reflect(-V,N);
  vec3 rf=trace(b.c+N*b.r,R,4,.0);
  return c*(1.-F)+rf*F*1.2+rf*.12*smoothstep(.50,.95,1.-N.z*N.z);
}
vec3 enamel(vec3 N,Ball b){
  vec3 V=vec3(0,0,1),R=reflect(-V,N); vec3 a=pal(obj(N,b.id),b.col,1.5/uScale);
  float d=dot(N,L)*.5+.5; vec3 c=a*(.10+1.04*d*d); c*=mix(vec3(1.),a+.25,.35*(1.-d));
  c+=a*bounce(b.c+N*b.r,N,.9)+bounce(b.c+N*b.r,N,.05);
  float F=fres(N.z,.045); vec3 rf=trace(b.c+N*b.r,R,4,0.);
  float e=1.-N.z*N.z; F=gHit?min(F*1.5+.24*smoothstep(.42,.85,e),1.):F*.75;
  return c*(1.-F)+rf*F;
}
vec3 metal(vec3 N,Ball b,vec2 px,float si){
  vec3 V=vec3(0,0,1); float s=smoothstep(-.012,.012,shape(obj(N,b.id),b.col)); float ro=mix(.30,.07,s); vec3 c=vec3(0);
  for(int i=0;i<4;i++){ vec3 h=vec3(hash(vec3(px,si*7.+float(i))),hash(vec3(px.yx,si*5.+float(i)+3.3)),hash(vec3(px+9.,si*3.+float(i)+7.7)))*2.-1.;
    vec3 n=normalize(N+h*ro*.62); vec3 R=reflect(-V,n); if(dot(R,N)<0.) R=reflect(R,N);
    c+=min(trace(b.c+N*b.r,R,4,ro*.6),vec3(5.)); }
  c*=.25; vec3 F0=mix(uA[b.col],uB[b.col],s*.6); vec3 F=F0+(1.-F0)*pow(1.-N.z,5.)*.6;
  float d=dot(N,L)*.5+.5; return c*F+F0*mix(.10+.50*d*d,.16+.42*d*d,s);
}
vec3 frost(vec3 N,Ball b){
  vec3 q=obj(N,b.id); float s=smoothstep(-.10,.10,shape(q,b.col)); vec3 A=uA[b.col],B=uB[b.col];
  float th=N.z; vec3 a=mix(A,B,s*(.35+.65*th));
  vec3 thin=mix(a,vec3(1.),.34); vec3 deep=a;
  vec3 c=mix(thin,deep,smoothstep(.05,.75,th));
  float up=.74+.46*smoothstep(-.6,1.,dot(N,normalize(vec3(.30,.45,.70)))); c*=up;           // light arrives from behind
  c+=A*.35*smoothstep(.45,.0,th)*smoothstep(-.2,.9,dot(normalize(N.xy+1e-4),normalize(vec2(.5,.75))));
  c=mix(c,a*.72,smoothstep(.16,.0,th)*.5);
  c+=bounce(b.c+N*b.r,N,.16);
  c+=vec3(1.)*pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),40.)*.10;
  return c;
}
vec3 liquid(vec3 N,Ball b,vec2 p){
  vec3 V=vec3(0,0,1); vec2 e=(p-b.c.xy)/b.r; float r=length(e); const float ri=.885; vec3 A=uA[b.col],B=uB[b.col];
  float lv=float[6](-.10,-.26,.05,-.42,-.58,-.02)[b.col];
  vec3 back=surface(p+e*.35)*.9+vec3(.02,.022,.026); vec3 c=back+A*.035;
  if(r<ri){ float z=sqrt(ri*ri-r*r); float tilt=.20; float yF=e.y+tilt*z, yB=e.y-tilt*z; // front and back of the still top
    float front=smoothstep(-.012,.012,yF-lv), any=smoothstep(-.012,.012,yB-lv);
    float depth=clamp((e.y-lv)/1.2,0.,1.); float g=pow(max(dot(normalize(vec3(e,z*.6)),normalize(vec3(.5,.62,.1))),0.),2.5);
    vec3 body=mix(A*1.12,A*.70,depth)+B*g*.55; body*=.84+.26*z;
    vec3 top=mix(A,B,.75)*1.05;
    c=mix(c,body,front); c=mix(c,top,clamp(any-front,0.,1.)+0.);
    float edge=smoothstep(.022,.0,abs(yF-lv)); c+=B*edge*.35; }
  float sh=smoothstep(ri-.03,ri+.01,r); c=mix(c,c*.55+vec3(.05,.055,.065)+bounce(b.c+N*b.r,N,.42),sh);
  float F=fres(N.z,.045); vec3 rf=trace(b.c+N*b.r,reflect(-V,N),4,0.);
  return c*(1.-F)+rf*(F*.9+.05*smoothstep(.5,.95,r));
}
vec3 flatCut(Ball b,vec2 p){
  vec2 e=(p-b.c.xy)/b.r; float w=1.2/uScale; vec3 N=vec3(e,sqrt(max(1.-dot(e,e),0.)));
  vec3 c=pal(obj(N,b.id),b.col,w); 
  for(int i=0;i<9;i++) if((i==1||i==3||i==5||i==7)&&nb[i].r>.01){ vec2 n=normalize(nb[i].c.xy-b.c.xy);
    float k=smoothstep(-w,w,length(e+n*.125)-1.015); c=mix(c,mix(c*.55+.28,uA[nb[i].col],.60),k); }
  float h=sdBox(mat2(.79,.61,-.61,.79)*(e-vec2(-.43,-.50)),vec2(.20,.085),.085); return mix(c,vec3(1.),1.-smoothstep(-w,w,h));
}
vec3 toneMap(vec3 c){ vec3 k=max(c-.78,0.); return min(c,.78)+.22*(1.-exp(-k/.30)); }
vec3 srgb(vec3 c){ return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); }
void main(){
  vec2 fc=vec2(gl_FragCoord.x,uH-gl_FragCoord.y); vec3 sum=vec3(0);
  for(int j=0;j<uAA;j++) for(int i=0;i<uAA;i++){
    vec2 s=(vec2(float(i),float(j))+.5)/float(uAA)-.5; vec2 p=(fc+s-uOrg)/uScale;
    for(int k=0;k<9;k++) nb[k]=getBall(p,k%3-1,k/3-1);
    Ball b=nb[4]; vec2 e=b.r>.01?(p-b.c.xy)/b.r:vec2(9.); float r2=dot(e,e); vec3 c;
    if(r2>=1.) c=surfaceL(p,true);
    else { vec3 N=vec3(e,sqrt(1.-r2)); vec2 px=fc+s;
      if(uLook==0) c=deepGlass(N,b,(float((i*uAA+j)*7%(uAA*uAA))+.5)/float(uAA*uAA)*.95); else if(uLook==1) c=enamel(N,b); else if(uLook==2) c=metal(N,b,px,float(i+j*uAA));
      else if(uLook==3) c=frost(N,b); else if(uLook==4) c=liquid(N,b,p); else c=flatCut(b,p); }
    sum+=uLook==5?clamp(c,0.,1.):toneMap(max(c,0.));
  }
  o=vec4(srgb(sum/float(uAA*uAA)),1.);
}`;

var lin = function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
var rgb = function (h) { return [1, 3, 5].map(function (i) { return lin(parseInt(h.substr(i, 2), 16)); }); };

// order: red, blue, green, amber, purple, ice. a = main colour, b = its shape
var LOOKS = [
  { key: 'glass',  a: ['#CC1D15','#2C87FE','#25B668','#FFBA24','#591AB2','#CCEBF1'], b: ['#E96149','#94CBFE','#86EBA8','#FFE47C','#924AED','#FBFBFB'], bg: '#1B1D21', line: '#E9E6DF' },
  { key: 'enamel', a: ['#C81A12','#1E7BEF','#1FB160','#FFBE34','#471490','#F4FFFF'], b: ['#EC5A42','#69AEFF','#68DE94','#FFE158','#7C3DD0','#A9EAF2'], bg: '#EAE6DF', line: '#26262A' },
  { key: 'metal',  a: ['#E72119','#1F80F6','#24B968','#FFC846','#651FC6','#B4E4EE'], b: ['#FF745D','#87C1FF','#87EDAA','#FFEFA3','#A860FE','#FFFFFF'], bg: '#17181B', line: '#D8D4CC' },
  { key: 'frost',  a: ['#D81F17','#308EF7','#26C06D','#FFC63C','#6229B3','#D7F3F8'], b: ['#B1110E','#1769DD','#199956','#FB9D0A','#3F1186','#A1DFEA'], bg: '#F3F1EC', line: '#2B2B30' },
  { key: 'liquid', a: ['#EF231A','#398CFE','#2BD679','#FDBE26','#641FC6','#E2F9FC'], b: ['#FF7F6A','#99D0FE','#A4FFC8','#FDE68C','#A55DFF','#FFFFFF'], bg: '#22252B', line: '#E9E6DF' },
  { key: 'flat',   a: ['#D61F17','#308EF8','#28C872','#FFC83A','#571FA0','#C6EAF0'], b: ['#B0110E','#1769DE','#1A9F58','#FFA625','#3F1478','#EFF9FA'], bg: '#EFE9DF', line: '#1F1F24' }
];
var BOARD = [0,1,1,0,0, 1,0,3,1,4, 2,4,4,0,2, 3,2,0,1,3, 2,1,3,2,4, 4,0,2,4,0, 3,4,3,1,3, 4,0,2,1,3, 2,1,3,4,2];

function mul(a, b) { var r = []; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) r.push(a[i*3]*b[j] + a[i*3+1]*b[3+j] + a[i*3+2]*b[6+j]); return r; }
function rot(ax, t) { var c = Math.cos(t), s = Math.sin(t); return ax === 'x' ? [1,0,0,0,c,-s,0,s,c] : ax === 'y' ? [c,0,s,0,1,0,-s,0,c] : [c,-s,0,s,c,0,0,0,1]; }
// resting pose per colour (world -> marble)
var POSE = [mul(rot('x', .25), rot('z', .50)), mul(rot('x', .1), rot('z', .45)), mul(rot('y', -.30), rot('x', .30)), mul(rot('y', .1), rot('z', -.75)), mul(rot('z', .2), mul(rot('y', -.16), rot('x', .16))), mul(rot('x', .12), rot('z', -.55))];

function Engine(canvas) {
  var gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
  if (!gl) throw new Error('no WebGL2');
  function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }
  var pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  var U = {}; function u(n) { return n in U ? U[n] : (U[n] = gl.getUniformLocation(pr, n)); }
  var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST); });
  var flat = function (l) { return new Float32Array([].concat.apply([], l.map(rgb))); };
  // s: {look, cols, rows, colors, mats?, match, kind, lane, off, roll}, view: {w,h,scale,ox,oy,aa}
  this.draw = function (s, v, tiles) {
    var n = s.cols * s.rows, d = new Float32Array(n * 12), k = LOOKS[s.look];
    for (var i = 0; i < n; i++) { var m = s.mats ? s.mats[i] : POSE[s.colors[i]];
      for (var r = 0; r < 3; r++) { var o = (r * n + i) * 4; d[o] = m[r*3]; d[o+1] = m[r*3+1]; d[o+2] = m[r*3+2]; d[o+3] = s.colors[i]; } }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 3, 0, gl.RGBA, gl.FLOAT, d);
    if (canvas.width !== v.w || canvas.height !== v.h) { canvas.width = v.w; canvas.height = v.h; }
    gl.viewport(0, 0, v.w, v.h);
    gl.uniform2f(u('uOrg'), v.ox, v.oy); gl.uniform1f(u('uScale'), v.scale); gl.uniform1f(u('uH'), v.h); gl.uniform1f(u('uPitch'), P);
    gl.uniform2i(u('uDim'), s.cols, s.rows); gl.uniform1i(u('uLook'), s.look); gl.uniform1i(u('uAA'), v.aa);
    gl.uniform1i(u('uKind'), s.kind || 0); gl.uniform1i(u('uLane'), s.lane || 0); gl.uniform1f(u('uOff'), s.off || 0);
    gl.uniform1f(u('uRoll'), s.roll ? P : 0); gl.uniform1i(u('uMatch'), s.match == null ? -1 : s.match);
    gl.uniform3fv(u('uA'), flat(k.a)); gl.uniform3fv(u('uB'), flat(k.b)); gl.uniform3fv(u('uBg'), rgb(k.bg)); gl.uniform3fv(u('uLine'), rgb(k.line));
    tiles = tiles || 1; if (tiles > 1) gl.enable(gl.SCISSOR_TEST); else gl.disable(gl.SCISSOR_TEST);
    for (var t = 0; t < tiles; t++) { if (tiles > 1) { var y0 = Math.floor(v.h*t/tiles), y1 = Math.floor(v.h*(t+1)/tiles); gl.scissor(0, y0, v.w, y1-y0); } gl.drawArrays(gl.TRIANGLES, 0, 3); if (tiles > 1) gl.finish(); }
  };
}

/* A board you can drag. roll=true: marbles turn exactly as far as they travel. */
function Drag(canvas, look, roll) {
  var STEP = 71, GLIDE = 220, eng, off = 0, kind = 0, lane = 0, anim = 0, start = null, aa = 2, slow = 0;
  var cols = BOARD.slice(), mats = cols.map(function (c) { return POSE[c]; });
  var css = function () { return canvas.getBoundingClientRect().width / 390 || 1; };
  function draw(final) {
    var d = root.devicePixelRatio || 1, s = css() * Math.min(d, final ? 3 : 2);
    eng.draw({ look: look, cols: 5, rows: 9, colors: cols, mats: mats, match: 4, kind: kind, lane: lane, off: off, roll: roll },
      { w: Math.round(390*s), h: Math.round(659*s), scale: STEP/P*s, ox: 17.5*s, oy: 10*s, aa: final ? 3 : aa }, final ? 6 : 1);
  }
  function commit() { // the drag has reached off = -1, 0 or 1
    var n = Math.round(off); if (n) {
      var ids = []; for (var i = 0; i < (kind === 1 ? 9 : 5); i++) ids.push(kind === 1 ? i*5 + lane : lane*5 + i);
      var L = ids.length, c = ids.map(function (i) { return cols[i]; }), turn = kind === 1 ? rot('x', n*P) : rot('y', -n*P);
      var m = ids.map(function (i) { return roll ? mul(mats[i], turn) : mats[i]; });
      ids.forEach(function (id, i) { var j = (i - n + L) % L; cols[id] = c[j]; mats[id] = m[j]; }); }
    off = 0; kind = 0; anim = 0; }
  function glide(to) {
    var from = off, t0 = performance.now(), last = t0, dur = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : GLIDE, me = anim = {}; me.to = to;
    (function tick(now) { if (anim !== me) return; now = now || t0; var u = Math.min(1, Math.max(0, (now - t0)/dur)); off = from + (to - from)*(1 - Math.pow(1 - u, 3));
      if (now - last > 26 && ++slow > 5) aa = 1; last = now;
      if (u >= 1) { off = to; commit(); draw(true); } else { draw(false); requestAnimationFrame(tick); } })();
  }
  function finish() { if (anim) { off = anim.to; commit(); } }
  function pt(e) { var r = canvas.getBoundingClientRect(), k = css(); return [(e.clientX - r.left)/k, (e.clientY - r.top)/k]; }
  canvas.addEventListener('pointerdown', function (e) { if (start || (e.button && e.pointerType === 'mouse')) return; finish(); start = { p: pt(e), id: e.pointerId, t: e.timeStamp }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', function (e) { if (!start || e.pointerId !== start.id) return; var p = pt(e), dx = p[0] - start.p[0], dy = p[1] - start.p[1];
    if (!kind) { if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return; var r = Math.floor((start.p[1] - 10)/STEP), c = Math.floor((start.p[0] - 17.5)/STEP);
      if (Math.abs(dx) > Math.abs(dy)) { if (r !== 4) return; kind = 2; lane = 4; } else { kind = 1; lane = Math.max(0, Math.min(4, c)); } }
    off = Math.max(-1, Math.min(1, (kind === 1 ? dy : dx)/STEP)); if (!start.q) { start.q = 1; requestAnimationFrame(function () { if (start) { start.q = 0; if (kind) draw(false); } }); } });
  function up(e) { if (!start || e.pointerId !== start.id) return; var quick = e.timeStamp - start.t < 260; start = null; if (!kind) return;
    glide(e.type === 'pointercancel' ? 0 : Math.abs(off) > (quick ? .12 : .35) ? Math.sign(off) : 0); }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { eng = new Engine(canvas); draw(true); });
  eng = new Engine(canvas); draw(true);
  this.redraw = function () { if (!anim && !start) draw(true); };
  this.state = function () { return { cols: cols.slice(), mats: mats, off: off, kind: kind, lane: lane, aa: aa }; };
}
root.Marbles = { Drag: Drag, Engine: Engine, LOOKS: LOOKS, BOARD: BOARD, POSE: POSE, P: P, mul: mul, rot: rot };
})(typeof window === 'undefined' ? globalThis : window);
