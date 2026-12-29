/* Wet enamel, made to roll. One small shader per marble, no images.
   Orders: red, blue, green, amber, purple, ice, 6 = wild. A marble's matrix turns screen directions into its own. */
(function (root) {
'use strict';
var STEP = 2 * Math.PI / 3;           // one cell = one third of a turn
var R = 1 / STEP;                     // radius, in cells: distance / radius is always the turn
var ICE = 5;                          // the sixth colour: change its two shades here
var A = ['#BE0F06','#0F6BF0','#0AA150','#FFB31F','#3C0A86','#F6FFFF','#FFFFFF'];
var B = ['#E43E26','#54A2FF','#44D183','#FFD84A','#6529BE','#A3E4EF','#FFFFFF'];
var FRAG = `precision highp float;
varying vec2 e; uniform float px, dim; uniform mat3 M; uniform vec3 A,B,G; uniform int K; uniform vec3 T[8]; uniform vec4 D[8]; uniform vec3 W[5];
const vec3 L=vec3(-.4034,-.5002,.7664);
float sdBox(vec2 p,vec2 b,float r){p=abs(p)-b+r;return length(max(p,0.))+min(max(p.x,p.y),0.)-r;}
float field(vec3 q){
  if(K==0) return q.z-1.55*(q.x*q.x-q.y*q.y)*(1.-.35*q.z*q.z);                   // one band that winds round the whole marble
  if(K==1){vec3 p=q*2.9;return dot(sin(p),cos(p.yzx));}        // soft waves
  if(K==2){vec3 a=abs(q);return max(a.x,max(a.y,a.z))-.862;}                      // six round spots
  if(K==3) return q.x*q.y*q.z*9.;                                               // quarters
  if(K==4){vec3 a=abs(q);return min(a.x,min(a.y,a.z))-.215;}                      // eight triangles
  vec3 a=abs(q);return .105-min(a.x,min(a.y,a.z));                               // three crossing bands
}
vec3 pal(vec3 q,float w){
  if(K==6){vec3 u=abs(q);float m=max(u.x,max(u.y,u.z));                             // wild: white, one spot of every colour
    vec3 c=u.x==m?(q.x>0.?W[0]:W[1]):u.y==m?(q.y>0.?W[2]:W[3]):(q.z>0.?W[4]:W[0]);return mix(vec3(.95),c,smoothstep(-w,w,(m-.80)*1.6));}
  float h=.004,f=field(q);
  vec3 g=vec3(field(q+vec3(h,0,0)),field(q+vec3(0,h,0)),field(q+vec3(0,0,h)))-f;g/=h;g-=q*dot(g,q);
  float d=f/max(length(g),.35); if(K==0) d=.27-abs(d);
  return mix(A,B,smoothstep(-w,w,d));
}
float win(vec3 d){vec3 c=normalize(vec3(-.46,-.62,.80)),u=normalize(cross(vec3(.581,.814,0.),c)),v=cross(c,u);float k=dot(d,c);
  return k>.05?sdBox(vec2(dot(d,u),dot(d,v))/k,vec2(.33,.24),.12):9.;}
vec3 srgb(vec3 c){return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){
  float r=length(e),al=clamp((1.-r)/px+.5,0.,1.);if(al<=0.)discard;
  vec2 p=e*min(1.,.9995/max(r,1e-4));vec3 N=vec3(p,sqrt(max(1.-dot(p,p),0.)));
  vec3 a=pal(N*M,px*.8/max(N.z,.22));
  float d=dot(N,L)*.5+.5;vec3 c=a*(.13+1.0*d*d);c*=mix(vec3(1.),a+.22,.35*(1.-d));
  float rim=1.-N.z;
  c+=a*G*.30*smoothstep(-.1,1.,dot(N,normalize(vec3(.45,.60,.25))));             // light bounced up from the surface
  vec2 n2=normalize(p+1e-5);
  for(int i=0;i<8;i++){float k=D[i].z*smoothstep(.45,1.,dot(p,D[i].xy))*smoothstep(1.04,.80,r);
    c=mix(c,c*.5+T[i]*.55,k*.50);}                                               // light from the marbles beside it
  float F=.045+.955*pow(rim,5.);vec3 Rf=reflect(vec3(0,0,-1),N);
  vec3 env=mix(G*.36,G*.95+.03,smoothstep(-.5,.9,dot(Rf,L)));
  c=mix(c,env,min(F*.62,.5));
  float b=win(Rf);
  c+=vec3(1.,.99,.97)*(smoothstep(.03,-.02,b)*1.25+.10*smoothstep(.75,.0,b));       // the window, and its wet halo
  vec3 k=max(c-.78,0.);c=min(c,.78)+.22*(1.-exp(-k/.30));
  c=mix(c,vec3(1.),dim);
  gl_FragColor=vec4(srgb(c)*al,al);
}`;
function lin(v){v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}
function rgb(h){return[1,3,5].map(function(i){return lin(parseInt(h.substr(i,2),16))})}
function mul(a,b){var r=[];for(var i=0;i<3;i++)for(var j=0;j<3;j++)r.push(a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j]);return r}
function rot(ax,t){var c=Math.cos(t),s=Math.sin(t);return ax==='x'?[1,0,0,0,c,-s,0,s,c]:ax==='y'?[c,0,s,0,1,0,-s,0,c]:[c,-s,0,s,c,0,0,0,1]}
var REST=mul(rot('x',.62),mul(rot('y',.42),rot('z',.3)));
// roll by dx, dy cells
function roll(m,dx,dy){if(dy)m=mul(m,rot('x',dy*STEP));if(dx)m=mul(m,rot('y',-dx*STEP));return m}
function Painter(){
  var cv=this.canvas=document.createElement('canvas'),gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});
  if(!gl)throw new Error('no WebGL');
  function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x}
  var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 e;uniform vec4 Q;uniform float px;void main(){e=p*(1.+px);gl_Position=vec4(Q.xy+e*Q.zw,0.,1.);}'));
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(pr,0,'p');
  gl.vertexAttribPointer(gl.getAttribLocation(pr,'p'),2,gl.FLOAT,false,0,0);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  var U={};['px','dim','M','A','B','G','K','T','D','W','Q'].forEach(function(n){U[n]=gl.getUniformLocation(pr,n)});
  var a=A.map(rgb),b=B.map(rgb),lit=B.map(function(h,i){return rgb(h).map(function(v,j){return Math.min(1,v*.75+a[i][j]*.45)})});
  gl.uniform3fv(U.W,[].concat(a[0],a[1],a[2],a[3],a[4]));
  // list: {x,y,r (device px), c, m, dim?}; near = how close counts as beside (device px)
  this.paint=function(w,h,list,ground,near){
    if(cv.width<w||cv.height<h){cv.width=Math.max(cv.width,w);cv.height=Math.max(cv.height,h)}
    var H=cv.height,Wd=cv.width;gl.viewport(0,0,Wd,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform3fv(U.G,rgb(ground));
    list.forEach(function(q){if(q.r<.5)return;var t=new Float32Array(24),d=new Float32Array(32),n=0;
      if(near)list.forEach(function(o){if(o===q||n>7||o.r<.5)return;var x=o.x-q.x,y=o.y-q.y,l=Math.hypot(x,y),k=(near*1.32-l)/(near*.3);if(k<=0||l<1)return;k=Math.min(1,k);t.set(lit[o.c],n*3);d.set([x/l,y/l,k,0],n*4);n++});
      gl.uniform3fv(U.T,t);gl.uniform4fv(U.D,d);gl.uniform1i(U.K,q.c);gl.uniform3fv(U.A,a[q.c]);gl.uniform3fv(U.B,b[q.c]);gl.uniform1f(U.px,1/q.r);gl.uniform1f(U.dim,q.dim||0);
      gl.uniformMatrix3fv(U.M,false,q.m||REST);gl.uniform4f(U.Q,q.x/Wd*2-1,1-q.y/H*2,q.r/Wd*2,-q.r/H*2);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)});
    return cv};
}
root.Enamel={Painter:Painter,A:A,B:B,R:R,STEP:STEP,REST:REST,roll:roll,rot:rot,mul:mul};
})(window);
