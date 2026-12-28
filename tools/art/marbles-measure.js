/* Colour measuring: brightness (L*), colour gap (CIEDE2000), colour-blind simulation (Machado 2009). Copied from marbles-lab.html. */
var toLin=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}, toS=v=>{v=Math.min(1,Math.max(0,v));return 255*(v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055)};
var LUT=Array.from({length:256},(_,i)=>toLin(i));
// Machado et al. 2009, full strength, on linear light
var SIM={normal:[1,0,0,0,1,0,0,0,1],
 deutan:[.367322,.860646,-.227968,.280085,.672501,.047413,-.011820,.042940,.968881],
 protan:[.152286,1.052583,-.204868,.114503,.786281,.099216,-.003882,-.048116,1.051998],
 tritan:[1.255528,-.076749,-.178779,-.078411,.930809,.147602,.004733,.691367,.303900],
 grey:[.2126,.7152,.0722,.2126,.7152,.0722,.2126,.7152,.0722]};
var app=(m,c)=>[0,1,2].map(i=>Math.min(1,Math.max(0,m[i*3]*c[0]+m[i*3+1]*c[1]+m[i*3+2]*c[2])));
function lab(c){var X=(.4124564*c[0]+.3575761*c[1]+.1804375*c[2])/.95047,Y=.2126729*c[0]+.7151522*c[1]+.072175*c[2],Z=(.0193339*c[0]+.119192*c[1]+.9503041*c[2])/1.08883;
 var f=t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116;return[116*f(Y)-16,500*(f(X)-f(Y)),200*(f(Y)-f(Z))]}
function de00(a,b){var r=Math.PI/180,C=(Math.hypot(a[1],a[2])+Math.hypot(b[1],b[2]))/2,G=.5*(1-Math.sqrt(C**7/(C**7+25**7))),a1=a[1]*(1+G),a2=b[1]*(1+G),C1=Math.hypot(a1,a[2]),C2=Math.hypot(a2,b[2]);
 var h=(y,x)=>{var t=Math.atan2(y,x)/r;return t<0?t+360:t},h1=h(a[2],a1),h2=h(b[2],a2),dh=h2-h1;if(C1*C2==0)dh=0;else if(dh>180)dh-=360;else if(dh<-180)dh+=360;
 var dL=b[0]-a[0],dC=C2-C1,dH=2*Math.sqrt(C1*C2)*Math.sin(dh/2*r),Lm=(a[0]+b[0])/2,Cm=(C1+C2)/2,hm=C1*C2==0?h1+h2:Math.abs(h1-h2)<=180?(h1+h2)/2:(h1+h2+(h1+h2<360?360:-360))/2;
 var T=1-.17*Math.cos((hm-30)*r)+.24*Math.cos(2*hm*r)+.32*Math.cos((3*hm+6)*r)-.2*Math.cos((4*hm-63)*r),SL=1+.015*(Lm-50)**2/Math.sqrt(20+(Lm-50)**2),SC=1+.045*Cm,SH=1+.015*Cm*T,
 RT=-2*Math.sqrt(Cm**7/(Cm**7+25**7))*Math.sin(60*Math.exp(-(((hm-275)/25)**2))*r);return Math.sqrt((dL/SL)**2+(dC/SC)**2+(dH/SH)**2+RT*dC/SC*dH/SH)}
var NAMES=['red','blue','green','amber','purple','ice'];
