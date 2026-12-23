// The living air of the mountain dive: the sea of clouds in the valleys, wisps between the peaks, snow banners on the summits, high
// cirrus, snow blowing low over the ground and ice crystals glittering round the viewer.
//
// SEA. One mesh of rings and spokes round the viewer, 250 m to 58 km out, only the 195 degrees he is looking at. The spokes snap to a fixed
//   step, so the mesh can turn with the head without a vertex ever sliding. One small map, baked once, tiles over it at three sizes (43, 9.8
//   and 1.9 km): height, slope and, because the sun never leaves its place round the compass, how high the billows stand in the way of the
//   sun. So a pixel knows its shadow from any sun height without a single step of marching. Rings run from far to near: the painter's
//   order lets the crests be soft.
//   Where land stands in it the sea thins out along ctx.shore (the height of the land, from terrain.js), so no hard line shows.
// AIR. Everything is lit by air.js only. Clouds scatter forward: droplets of 5 to 20 micrometres send most light on within a few degrees of its
//   way, which makes the silver lining (Bohren and Huffman 1983); the droplet phase function here is a two-lobe estimate made by eye.
// PACE. Clouds run some 15 times faster than life, like the sunrise around them; blowing snow near the viewer runs at its true speed.
// SNOW. Drifting snow: grains hop (saltation) within about a decimetre of the ground and gather into snakes that run along the wind,
//   threshold wind some 7 m/s at 10 m height (Li and Pomeroy 1997). Banner of the summit: snow and cloud torn off the crest into the lee.
import { BufferGeometry, BufferAttribute, DataTexture, RGBAFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { ORD } from '../ocean/core.js';
import { SUN_AZ, CLOUD, SEA, GLSL_SEA } from './air.js';
import { ground as flat, PEAK, CREST } from './site.js';

// ---- the cloud map: domes upon domes, r g slope, b tangent of the horizon towards the sun, a height
const N = 512, { TL, TM, AL, AM } = SEA, TS = 1900, AS = 95, G = 1.6, HZ = .8;
const OCT = [[9, .56], [21, .27], [47, .13], [101, .06]];
function cells(rnd) { return OCT.map(([n]) => { const c = new Float32Array(n * n * 4); for (let i = 0; i < n * n; i++) { c[i * 4] = .1 + .8 * rnd(); c[i * 4 + 1] = .1 + .8 * rnd(); c[i * 4 + 2] = 1 / Math.pow(.78 + .45 * rnd(), 2); c[i * 4 + 3] = .55 + .45 * rnd(); } return c; }); }
function dome(c, n, u, v) {
  const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let m = 0;
  for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = (i + a + n) % n, Y = (j + b + n) % n, k = (Y * n + X) * 4, dx = i + a + c[k] - x, dy = j + b + c[k + 1] - y, q = 1 - (dx * dx + dy * dy) * c[k + 2]; if (q > 0) { let h = Math.sqrt(q) * (.5 + .5 * q) * c[k + 3]; h *= h; h *= h; m += h * h; } }
  return Math.sqrt(Math.sqrt(Math.sqrt(m))); // round domes that melt into each other
}
const glsl = (x) => x.toFixed(6);
const COMMON = '#define TL ' + glsl(TL) + '\n#define TM ' + glsl(TM) + '\n#define TS ' + glsl(TS) + '\n#define AL ' + glsl(AL) + '\n#define AM ' + glsl(AM) + '\n#define AS ' + glsl(AS) + '\n#define GM ' + glsl(G * 2) + '\n#define HZ ' + glsl(HZ) + '\n#define SR 30.\n#define SL .131\nuniform highp vec4 B[6];uniform sampler2D tL;\n';

// the shadow of a great mountain on the clouds: a long triangle that shrinks as the sun climbs. B = place, height over the clouds, half width
const PEAKS = /*glsl*/`
float peaks(vec3 P){
  float s=1.,se=max(L_SUN.y,.004)/length(L_SUN.xz);vec2 h=normalize(L_SUN.xz);
  for(int i=0;i<6;i++){vec2 q=P.xz-B[i].xy;float a=-dot(q,h),b=abs(q.x*h.y-q.y*h.x);s*=1.-smoothstep(-500.,200.,a)*smoothstep(-120.-.006*max(a,0.),120.+.006*max(a,0.),B[i].z*(1.-b/B[i].w)-max(a,0.)*se-(P.y-CLOUD_Y));}
  return s;
}`;
const V_SEA = GLSL_SEA + PEAKS + /*glsl*/`out vec3 P,Tr,In,Su;out vec4 u,l;out vec4 e;out float l2;out vec2 q0;
void main(){
  float a=K[1].z+position.x,r=position.y,sp=position.z;q0=vec2(a*.1591549,log(r/SR)*SL);vec2 d=vec2(sin(a),cos(a)),p=d*r;
  // slow bending of the whole pattern makes the billows swell and roll
  float top=seaTop(p,sp),y=top-CLOUD_Y,k=sK;vec4 L=sL,m=sM;P=vec3(p.x,top,p.y);u=vec4(sQ,(p+sW*.6)/TS+K[1].xy);
  l=vec4((L.rg-.5)*GM*(AL/TL)/(AM/TM),L.b,k);l2=m.a;
  vec3 v=P-eyeP();float D=length(v);v/=D;Tr=through(P);Tr*=1.-smoothstep(24000.,54000.,r);
  In=mix(skyLut(v,.012),sky(v),smoothstep(12000.,50000.,r))*(1.-Tr);Su=sunAt(P)*peaks(P);
  // how squarely the smooth surface faces the eye: crests fade where it turns away
  vec2 g=l.xy+(m.rg-.5)*GM*k;e=vec4(dot(normalize(vec3(-g.x,1.,-g.y)),-v)/(-v.y+.012),smoothstep(500.,3800.,r),y/AM,mix(.80,1.,smoothstep(7000.,15000.,r)));
  gl_Position=proj(P);
}`;
const F_SEA = /*glsl*/`uniform highp sampler2D tC;in vec3 P,Tr,In,Su;in vec4 u,l;in vec4 e;in float l2;in vec2 q0;
void main(){
  vec3 V=normalize(eyeP()-P);
  // the lumps stand out from the mesh: look them up a little nearer or farther by their height (parallax)
  float b=(texture(tC,u.xy,-.4).a-l2)*AM*l.w;vec2 o2=V.xz*clamp(b,-160.,160.)*1.3;
  vec4 m=texture(tC,u.xy+o2/TM,-.7),s=texture(tC,u.zw+o2/TS,-.5);
  float a=max(smoothstep(.0,.55,e.x+(s.a-.35)*.5),e.w);a*=smoothstep(-15.,95.,P.y+920.-textureLod(tL,q0,0.).r*800.+(s.a-.4)*70.);if(a<.004){o=vec4(0);return;}
  float h=sat(e.z*.9+.40+(s.a-.4)*.3);
  // mist lies in the hollows and smooths them
  vec2 g=l.xy+((m.rg-.5)*l.w+(s.rg-.5)*(AS/TS)/(AM/TM)*(.4+.6*h)*mix(.55,1.2,e.y))*GM*(.8+.5*h);vec3 N=normalize(vec3(-g.x,1.,-g.y));
  // the sun against the three baked horizons
  float se=max(L_SUN.y,.0)/length(L_SUN.xz)+.012;
  float sh=smoothstep(-.06,.04,se-l.z*HZ*(AL/TL)/(AM/TM))*mix(.75+.25*h,smoothstep(-.09,.05,se-m.b*HZ*l.w)*smoothstep(-.30,.08,se-s.b*HZ*(AS/TS)/(AM/TM)),.35+.65*e.y); // seen from close by, light seeps through the small billows
  float nl=dot(N,normalize(vec3(L_SUN.x,max(L_SUN.y,.03),L_SUN.z)));
  float c=sat(dot(-V,L_SUN)),thin=1.-sat(e.x*.8+(s.a-.4)*.4),fw=(.03+.97*thin*thin)*(.9*pow(c,5.)+2.0*pow(c,40.));
  vec3 S=Su*(sh*(max((nl+.28)/1.28,0.)*mix(.8,1.18,h)+fw)+.05*h);
  vec3 A=ambient(N)*mix(.26,1.,h)*(.82+.6*dot(N.xz,W[1].xy)*smoothstep(8.,0.,L_SUN.y*57.))*vec3(.82,.96,1.14);
  vec3 C=.95*.3183*(S+A);
  C=C*Tr+In;o=vec4(C+(ign(gl_FragCoord.xy)-.5)*C*.02,1)*a;
}`;

// a veil of mist over the sea: softens the line where it laps against the rock and fills the hollows with glow
const V_MIST = GLSL_SEA + PEAKS + /*glsl*/`out vec3 c;out vec4 u;out vec3 q0;
void main(){
  float a=K[1].z+position.x,r=position.y;vec2 p=vec2(sin(a),cos(a))*r;
  vec3 P=vec3(p.x,seaTop(p,position.z*2.)+75.+.004*r,p.y);q0=vec3(a*.1591549,log(r/SR)*SL,P.y);
  vec3 v=normalize(P-eyeP()),T=through(P);float f=sat(dot(v,L_SUN));
  c=(sunAt(P)*peaks(P)*(.15+.22*pow(f,5.)+.30*pow(f,28.))+ambient(vec3(0,.7,0))*.3183*.95)*T+skyLut(v,.012)*(1.-T);
  u=vec4(p/3300.+K[0].zw*2.,uTime*.006,.62*smoothstep(250.,700.,r)*(1.-.28*smoothstep(1500.,4000.,r))*smoothstep(30000.,14000.,r));gl_Position=proj(P);
}`;
const F_MIST = /*glsl*/`in vec3 c,q0;in vec4 u;void main(){vec4 n=noi(u.xyz,0.);float A=u.w*smoothstep(0.,150.,q0.z+920.-textureLod(tL,q0.xy,0.).r*800.)*smoothstep(.30,.85,n.r*.75+n.b*.25);o=vec4(c,1)*A;}`;

// ---- wisps: sheets that face the viewer and bulge towards him. part = place, distance they drift; color = half width, half height, seed, speed
const V_WISP = /*glsl*/`out vec3 q,Tr,In,Su,Am;out vec4 k;out vec2 uv;flat out vec4 sd;
void main(){
  float s=fract(color.z+uTime*color.w/part.w);vec3 C=part.xyz+vec3(W[10].x,0,W[10].y)*(s-.5)*part.w,f=C-uC.xyz;f.y=0.;f=normalize(f);vec3 R=vec3(f.z,0,-f.x);
  uv=position.xy;vec3 P=C+R*uv.x*color.x+vec3(0,1,0)*(uv.y+.25*sin(uv.x*2.6+color.z*40.))*color.y-f*(1.-uv.x*uv.x)*color.x*.3;
  q=vec3(uv.x*color.x,uv.y*color.y*1.6,color.z*3000.)+vec3(-uTime*color.w*.35,0,uTime*color.w*.12);
  vec3 v=P-eyeP();float D=length(v);v/=D;Tr=through(P);In=skyLut(v,.012)*(1.-Tr);Su=sunAt(P);Am=ambient(vec3(0,.6,0))*.3183;
  float c=sat(dot(v,L_SUN));k=vec4(smoothstep(0.,.22,s)*smoothstep(1.,.78,s)*smoothstep(250.,600.,D),.26+1.1*pow(c,6.)+2.4*pow(c,32.),dot(L_SUN,R),L_SUN.y);
  sd=vec4(1./(color.y*4.4),0,0,0);gl_Position=proj(P);
}`;
const F_WISP = /*glsl*/`in vec3 q,Tr,In,Su,Am;in vec4 k;in vec2 uv;flat in vec4 sd;
void main(){
  float r=dot(uv,uv),e=1.-r;if(e<=.0){o=vec4(0);return;}
  vec4 a=noi(q*sd.x*.5,0.),b=noi(q*sd.x*1.7+a.r*.35,0.);
  float d=(a.r-.5)*1.5+(b.r-.5)*.70+(b.b-.5)*.25+e*1.05-.60;if(d<=.0){o=vec4(0);return;}
  // how much cloud lies between here and the sun: one look towards it
  float u=noi((q+vec3(k.z,k.w+.25,0)*.22/sd.x)*sd.x*.5,0.).r*1.5-.75+e*.7-.55-uv.x*k.z*.5-uv.y*.25,A=1.-exp(-d*d*4.5);
  vec3 c=Su*(k.y*exp(-max(u,0.)*2.6)*(1.-.45*A)+.04)*.62+Am*(.75+.25*uv.y);
  A*=k.x*.86;o=vec4(c*Tr+In,1)*A;
}`;

// ---- banners of snow and cloud on the lee side of high summits. part = summit, length; color = height, seed, strength
const V_BAN = /*glsl*/`out vec3 c,Tr,In;out vec4 q;
void main(){
  float s=position.x,t=position.y;vec3 w=vec3(W[10].x,0,W[10].y),n=vec3(-w.z,0,w.x);float h=color.x*(.10+.90*pow(s,.75));
  vec3 P=part.xyz+w*(s*part.w-color.x*.25)+vec3(0,1,0)*(h*(t-.35)+color.x*(.32*s-.05+.10*s*sin(s*7.-uTime*.35+color.y*9.)))+n*color.x*(.5*t*s+.35*s*sin(s*5.-uTime*.27+color.y*5.));
  q=vec4(s*part.w*color.w-uTime*mix(48.,1900.,step(9.,color.w)),h*t*color.w,s,t);vec3 v=P-eyeP();v=normalize(v);Tr=through(P);In=skyLut(v,.012)*(1.-Tr);float m=sat(dot(v,L_SUN));
  c=sunAt(P)*(.30+.9*pow(m,6.)+.06*t)*.75+ambient(vec3(0,.5,0))*.3183;Tr*=color.z;gl_Position=proj(P);
}`;
const F_BAN = /*glsl*/`in vec3 c,Tr,In;in vec4 q;
void main(){
  vec4 a=noi(vec3(q.x/4600.,q.y/1900.+q.z*.12,uTime*.012),0.),b=noi(vec3(q.x/2700.+a.r*.12,q.y/560.+a.b*.10,.4),0.);
  float e=1.-q.w*q.w,d=max(.40+.5*exp(-q.z*9.)+(a.r-.5)*2.4+(b.r-.5)*1.1*sqrt(q.z)+(b.b-.5)*.5,0.);d*=e*smoothstep(0.,.05,q.z)*pow(1.-q.z,1.6)*(1.6+.4*q.w);if(d<=.002){o=vec4(0);return;}
  float A=(1.-exp(-d*2.2))*smoothstep(0.,.3,e);o=vec4(c*(.62+.38*sat(.5+.6*q.w+(b.r-.5)*1.5))*Tr+In,1)*A;
}`;

// ---- cirrus: ice clouds some 6 km above the viewer, painted on far sheets; the banks are laid out in create()
const V_CIR = /*glsl*/`out vec3 d,c;out float m;
void main(){d=position;m=part.x;vec3 Q=uC.xyz+d*(6200./(d.y+.05));float k=sat(dot(d,L_SUN));
  c=(sunAt(vec3(0,3500,0))*(.17+.50*pow(k,5.)+.9*pow(k,30.))+ambient(vec3(0,-.5,0))*.12+sky(vec3(L_SUN.x,.03,L_SUN.z))*.22)*through(Q);
  gl_Position=proj(uC.xyz+d*50000.);}`;
const F_CIR = /*glsl*/`in vec3 d,c;in float m;
void main(){
  // a flat layer seen from below; fibres are drawn out along the high wind and hook where the crystals fall into slower air
  vec2 p=normalize(d).xz/(d.y+.07);p=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34);p.x-=uTime*.004;
  vec4 a=noi(vec3(p*vec2(.07,.11),.31),0.);float x=p.x+(a.b-.5)*1.6,y=p.y+(a.r-.5)*1.5+.10*sin(p.x*1.7+a.b*5.);
  vec4 f=noi(vec3(x*.10,y*.46,.12+a.r*.3),0.),g=noi(vec3(x*.33+f.r*.25,y*1.25+f.b*.3,.7),0.);
  float A=max((f.r-.5)*1.3+(f.b-.5)*.6+(g.r-.5)*.75+(g.b-.5)*.55+(g.a-.5)*.22+(a.r-.5)*1.0+.55*m-.12,0.);A=(1.-exp(-A*A*1.5-A*.18))*m;if(A<.003){o=vec4(0);return;}
  o=vec4(c*A,A*.42);
}`;

// ---- rays: bands of lit and shaded air fanning out from a sun that stands behind far peaks and cloud towers
const V_RAY = /*glsl*/`out vec3 c;
void main(){
  float a=position.x,r=position.y;vec3 X=normalize(vec3(L_SUN.z,0,-L_SUN.x)),Y=cross(L_SUN,X);Y*=sign(Y.y);
  float n=noi(vec3(cos(a)*.31,sin(a)*.31,uTime*.0035),0.).r+.6*noi(vec3(cos(a)*1.2,sin(a)*1.2,uTime*.005+.4),0.).r,e=degrees(asin(L_SUN.y));
  vec3 d=L_SUN*cos(r)+(X*cos(a)+Y*sin(a))*sin(r);
  c=W[14].rgb*(.045+.07*W[16].x)*pow(smoothstep(.55,1.15,n),1.5)*smoothstep(-.3,1.,e)*smoothstep(6.5,2.5,e)*smoothstep(.02,.10,r)*exp(-r*4.2)*smoothstep(.62,.45,r)*smoothstep(-.35,.15,sin(a)+.1);
  gl_Position=proj(uC.xyz+d*52000.);
}`;
const F_RAY = /*glsl*/`in vec3 c;void main(){o=vec4(c*(1.+(ign(gl_FragCoord.xy)-.5)*.3),0);}`;

// ---- blowing snow. Snakes of drift: long along the wind, narrow across it, strong only where a gust passes
const SNAKE = /*glsl*/`
float snake(vec3 P,out float fine){
  vec2 w=W[10].xy;float a=dot(P.xz,w),b=dot(P.xz,vec2(-w.y,w.x)),t=uTime*W[10].z;
  vec4 n=noi(vec3((a-t*.55)*.028,b*.055,uTime*.02),0.);b+=(n.r-.5)*2.2;
  vec4 m=noi(vec3((a-t*.92)*.030,b*.56,n.b*.12+.2),0.);vec4 f=noi(vec3((a-t*1.1)*.13,b*2.1,.6),0.);fine=f.r*.6+f.b*.5-.05;
  float g=length(wind(P).xz)/W[10].z;
  return smoothstep(.50,.80,m.r*.8+m.b*.25+(n.r-.5)*.35)*smoothstep(.38,1.35,g+(n.b-.5)*.5);
}`;
const V_DRIFT = SNAKE + /*glsl*/`out vec3 P,c;out vec2 k;
void main(){
  P=position;vec3 v=P-eyeP();float D=length(v);v/=D;float m=sat(dot(v,L_SUN));
  c=haze(sunAt(P)*(.20+.55*pow(m,3.)+1.3*pow(m,14.))*(.15+.85*shadow(P))*mix(.2,.8,smoothstep(-.055,.045,L_SUN.y))+ambient(vec3(0,1,0))*.3183,P);
  k=vec2(part.x*smoothstep(.9,2.4,D),1./max(-v.y,.16));gl_Position=proj(P);
}`;
const F_DRIFT = SNAKE + /*glsl*/`in vec3 P,c;in vec2 k;
void main(){float f,d=snake(P,f)*k.x;if(d<.01){o=vec4(0);return;}d*=.12+2.2*f*f;float A=1.-exp(-d*k.y*.27);o=vec4(c,1)*A;}`;

// grains hopping in the drift, and diamond dust: thin ice plates that tumble as they sink and flash when they mirror the sun
const V_DUST = SNAKE + /*glsl*/`flat out vec4 c;
void main(){
  float id=float(gl_VertexID);vec3 h=h31(id*1.31+7.),g=h31(id*2.17+91.);vec3 P;float b,s;
  if(part.w>.5){ // a hop: up steeply, long flat way down
    float t=uTime*part.z+h.x,i=floor(t),f=t-i;vec3 r=h31(i*3.7+id);
    P=position+vec3(W[10].x,0,W[10].y)*(f-.5)*part.y+vec3((r.x-.5)*.5,part.x*(f-.5)+.02+(.03+.10*r.y*r.y)*4.*f*(1.-f),(r.z-.5)*.5);
    float q,d=snake(P,q);b=d*(.4+q)*smoothstep(0.,.15,f)*smoothstep(1.,.8,f)*.25;s=.0035;
  }else{
    vec3 B=vec3(9.,4.6,9.);P=(fract(h+vec3(W[10].x*.55,-.16-.1*g.x,W[10].y*.55)*uTime/B)-.5)*B;
    P+=.10*vec3(sin(uTime*(.5+g.y)+g.x*6.),.4*sin(uTime*.7+g.z*6.),cos(uTime*(.4+g.z)+g.y*6.))+uC.xyz+vec3(0,.35,0);
    // two kinds: plates that lie nearly level and rock, and crystals that tumble freely
    float a=uTime*(1.1+1.8*g.z)+g.x*6.28,l=h.y>.45?1.:.22;vec3 n=nrm(vec3(sin(a)*l,l<.5?1.:cos(a*.83+h.x*9.),cos(a*1.13+h.z*5.)*l)),V=normalize(eyeP()-P),H=normalize(V+L_SUN);
    float m=sat(dot(-V,L_SUN));b=.035+.10*pow(m,8.)+4.5*exp(-(1.-abs(dot(n,H)))*150.)*(.4+.6*g.y);s=.0022+.002*g.x*g.x;
    vec3 e=abs(P-uC.xyz-vec3(0,.35,0))/B;b*=smoothstep(.5,.38,max(e.x,max(e.y,e.z)))*smoothstep(-1.6,-.9,P.y-uC.y);
  }
  vec3 v=toView(P);float D=length(v),x=s*2./max(pix(D),1e-5),z=clamp(x*1.6,2.2,6.);b*=min(1.,x*x*5./(z*z))*smoothstep(.35,.9,D);
  vec3 tint=part.w>.5?vec3(1):mix(vec3(1),.55+.75*cos(6.28*(g.y+vec3(0,.33,.67))),.35);
  c=vec4((sunAt(P)*tint*(part.w>.5?.35:1.)+(part.w>.5?ambient(vec3(0,1,0))*.3:vec3(0)))*b,z);gl_PointSize=z;gl_Position=b>.004&&v.z>.25?projV(v):vec4(2,2,2,1);
}`;
const F_DUST = /*glsl*/`flat in vec4 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);o=vec4(c.rgb*sq(max(1.-r,0.)),0);}`;

// where the wisps hang: degrees round from +z, metres away, height, half width, half height, speed (m/s). The low ones float over the
// clouds, the high ones between the peaks
const WISPS = [[-38, 1500, -150, 520, 60, 16], [22, 1300, -140, 420, 48, 18], [62, 1700, -170, 560, 62, 15], [118, 1900, -190, 600, 70, 16], [-120, 2100, -200, 700, 75, 15],
  [4, 3600, -330, 900, 110, 30], [38, 4300, -380, 1200, 120, 28], [84, 5200, -400, 1500, 130, 30], [-55, 4200, -300, 1100, 140, 28], [160, 4800, -330, 1300, 140, 28],
  [-24, 5600, 250, 1300, 170, 34], [16, 7600, 420, 1500, 190, 36], [-80, 6400, 350, 1500, 190, 34]];
// summits that fly a banner: x, y, z, length, height, strength. The great peak first
const DEG = Math.PI / 180, hill = (az, r, y, ...q) => [Math.sin(az * DEG) * r, y - 25, Math.cos(az * DEG) * r, ...q];
export const BAN = [[Math.sin(PEAK.az * DEG) * PEAK.dist, PEAK.top - 25, Math.cos(PEAK.az * DEG) * PEAK.dist, 3600, 820, 1], hill(33, 15500, 2350, 4200, 900, .8), hill(-148, 14000, 2650, 4000, 900, .9)];
// mountains that throw a long shadow on the clouds, as in terrain.js: degrees, metres away, top, half width
const GREAT = [[PEAK.az, PEAK.dist, PEAK.top, 3300], [-60, 9500, 2950, 3200], [107, 10500, 2750, 3000], [33, 15500, 2350, 2400], [141, 19000, 3000, 3500], [16, 27000, 3150, 3700]];
// banks of cirrus on the flat layer above: x, z (in heights of the layer), length, width, turn (degrees), strength
const CIRRUS = [[1.9, 2.6, 3.4, 1.0, 20, 1], [-1.6, 3.6, 3.0, .9, 28, .9], [3.6, -.6, 2.6, .9, 10, .9], [-.6, .7, 1.9, .5, 30, .6], [-3.4, -1.0, 2.4, .9, 24, .7], [.8, -3.2, 2.8, .8, 16, .7]];

export function create(ctx) {
  const objects = [], jobs = [], { K, tC } = ctx.water.sea, rnd = ctx.rnd, wd = ctx.water.windDir;
  const fr = (x) => x - Math.floor(x);
  const px = new Uint8Array(N * N * 4), H = new Float32Array(N * N), tex = new DataTexture(px, N, N, RGBAFormat, UnsignedByteType); tex.wrapS = tex.wrapT = RepeatWrapping; tex.magFilter = LinearFilter; tex.minFilter = LinearMipmapLinearFilter; tex.generateMipmaps = true;
  const uniforms = { tL: ctx.shore || { value: null }, K, tC, B: { value: new Float32Array(GREAT.flatMap((g) => [Math.sin(g[0] * DEG) * g[1], Math.cos(g[0] * DEG) * g[1], g[2] - CLOUD, g[3]])) } }, mat = (o) => ctx.mat({ uniforms, defs: COMMON, side: 'both', ...o });
  const add = (m, order, points) => { const o = ctx.mesh(ctx.empty(), m, order, points); objects.push(o); return o; };

  // bake: heights, then slope and horizon
  const C = cells(rnd), W2 = 2 * Math.PI;
  for (let r = 0; r < N; r += 8) jobs.push(() => { for (let j = r; j < r + 8; j++) for (let i = 0; i < N; i++) {
    const u = i / N + .02 * Math.sin(W2 * (2 * j / N + .3)) + .009 * Math.sin(W2 * 5 * j / N), v = j / N + .02 * Math.sin(W2 * (i / N * 2 + .6)) + .009 * Math.sin(W2 * (5 * i / N + .2)), big = .5 + .22 * Math.cos(W2 * (u + v + .1)) + .16 * Math.cos(W2 * (2 * u - v + .4)) + .14 * Math.cos(W2 * (u - 3 * v + .7));
    let h = 0, up = 1; for (let o = 0; o < 4; o++) { const d = dome(C[o], OCT[o][0], u, v); h += OCT[o][1] * d * up; up = up * (.45 + .6 * d); }
    H[j * N + i] = h * (.45 + .75 * big); } });
  const sx = Math.sin(SUN_AZ * Math.PI / 180), sz = Math.cos(SUN_AZ * Math.PI / 180), M = N - 1, steps = []; for (let s = 1.5; s < 170; s = s * 1.17 + .4) steps.push([Math.round(s * sx), Math.round(s * sz), AM / (Math.hypot(Math.round(s * sx), Math.round(s * sz)) * TM / N)]);
  for (let r = 0; r < N; r += 8) jobs.push(() => { const q = AM / (2 * TM / N) / (2 * G) * 255, by = (x) => Math.max(0, Math.min(255, x)); for (let j = r; j < r + 8; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, h = H[k]; let t = 0; for (let s = 0; s < steps.length; s++) { const a = steps[s], x = (H[((j + a[1]) & M) * N + ((i + a[0]) & M)] - h) * a[2]; if (x > t) t = x; }
    px[k * 4] = by(127.5 + (H[j * N + ((i + 1) & M)] - H[j * N + ((i - 1) & M)]) * q); px[k * 4 + 1] = by(127.5 + (H[((j + 1) & M) * N + i] - H[((j - 1) & M) * N + i]) * q); px[k * 4 + 2] = by(t / HZ * 255); px[k * 4 + 3] = by(h * 255); } });
  jobs.push(() => { tex.needsUpdate = true; tC.value = tex; });

  // the sea
  const SP = 132, STEP = 3.4 / SP, sea = add(mat({ vs: V_SEA, fs: F_SEA, blend: 'mix' }), ORD.MIX - 4), mist = add(mat({ vs: V_MIST, fs: F_MIST, blend: 'mix' }), ORD.MIX - 3);
  const rings = (sea, SP, RG, STEP) => jobs.push(() => { const R = []; for (let j = 0; j <= RG; j++) R.push(250 * Math.pow(58000 / 250, Math.pow(j / RG, .92))); R.reverse();
    const p = new Float32Array((SP + 1) * (RG + 1) * 3), I = new Uint16Array(SP * RG * 6); let k = 0, q = 0;
    for (let j = 0; j <= RG; j++) for (let i = 0; i <= SP; i++) { p[k++] = (i - SP / 2) * STEP; p[k++] = R[j]; p[k++] = Math.abs(R[Math.min(RG, j + 1)] - R[Math.max(0, j - 1)]) / 2; }
    for (let j = 0; j < RG; j++) for (let i = 0; i < SP; i++) { const v = j * (SP + 1) + i; I.set([v, v + 1, v + SP + 1, v + SP + 1, v + 1, v + SP + 2], q); q += 6; }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(new BufferAttribute(I, 1)); g.boundingSphere = sea.geometry.boundingSphere; sea.geometry = g; });
  rings(sea, SP, 54, STEP); rings(mist, SP / 2, 26, STEP * 2);

  // little helper: triangles from lists of numbers
  const fill = (o, p, q, c, I) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); if (q) g.setAttribute('part', new BufferAttribute(new Float32Array(q), 4)); if (c) g.setAttribute('color', new BufferAttribute(new Float32Array(c), 4)); if (I) g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); g.boundingSphere = o.geometry.boundingSphere; o.geometry = g; };
  const grid = (I, v, nu, nv) => { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v + j * (nu + 1) + i; I.push(a, a + 1, a + nu + 1, a + nu + 1, a + 1, a + nu + 2); } };

  const cir = add(mat({ vs: V_CIR, fs: F_CIR, blend: 'mix' }), ORD.WATER + 2);
  jobs.push(() => { const p = [], q = [], I = [], nu = 72, nv = 14; // rings from 4 degrees up to the zenith
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const e = (4 + 86 * Math.pow(j / nv, 1.5)) * DEG, a = i / nu * W2, x = Math.sin(a) * Math.cos(e), z = Math.cos(a) * Math.cos(e), y = Math.sin(e), X = x / (y + .07), Z = z / (y + .07); let m = 0;
      for (const b of CIRRUS) { const c = Math.cos(b[4] * DEG), s = Math.sin(b[4] * DEG), dx = X - b[0], dz = Z - b[1], u = (dx * c + dz * s) / b[2], w = (dz * c - dx * s) / b[3]; m = Math.max(m, b[5] * Math.max(0, 1 - Math.pow(u * u + w * w, .8))); }
      p.push(x, y, z); q.push(m * Math.min(1, j / 2.5), 0, 0, 0); }
    const T = []; grid(T, 0, nu, nv); for (let k = 0; k < T.length; k += 3) if (q[T[k] * 4] + q[T[k + 1] * 4] + q[T[k + 2] * 4] > 0) I.push(T[k], T[k + 1], T[k + 2]); fill(cir, p, q, null, I); });

  const ray = add(mat({ vs: V_RAY, fs: F_RAY, blend: 'add' }), ORD.WATER + 3);
  jobs.push(() => { const p = [], I = [], R = [.02, .06, .12, .2, .3, .42, .62]; for (const r of R) for (let i = 0; i <= 60; i++) p.push(i / 60 * W2, r, 0); grid(I, 0, 60, R.length - 1); fill(ray, p, null, null, I); });

  const wisp = add(mat({ vs: V_WISP, fs: F_WISP, blend: 'mix' }), ORD.MIX - 2);
  jobs.push(() => { const p = [], q = [], c = [], I = []; WISPS.sort((a, b) => b[1] - a[1]).forEach((w, k) => { const v = p.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 8; i++) { p.push(i / 4 - 1, j / 2 - 1, 0); q.push(Math.sin(w[0] * DEG) * w[1], w[2], Math.cos(w[0] * DEG) * w[1], w[3] * 3.2); c.push(w[3], w[4], fr(k * .618), w[5]); } grid(I, v, 8, 4); }); fill(wisp, p, q, c, I); });

  const ban = add(mat({ vs: V_BAN, fs: F_BAN, blend: 'mix' }), ORD.MIX - 1);
  // and small ones, a few metres long, where the wind tears loose snow off the crest on the left
  const PUFF = [.18, .42, .7].map((t, i) => { const c = CREST(t); return [c[0] + .3, c[1] + .1, c[2], 13 + 3 * i, 2.6 + .4 * i, .75, 260]; });
  jobs.push(() => { const p = [], q = [], c = [], I = []; [...BAN, ...PUFF].forEach((b, k) => { const v = p.length / 3; for (let j = 0; j <= 6; j++) for (let i = 0; i <= 20; i++) { p.push(Math.pow(i / 20, 1.3), j / 3 - 1, 0); q.push(b[0], b[1], b[2], b[3]); c.push(b[4], k * .37 + .1, b[5], b[6] || 1); } grid(I, v, 20, 6); }); fill(ban, p, q, c, I); });

  // the drift lies on the ground, a hand high, and flies on where the ground falls away under it
  const drift = add(mat({ vs: V_DRIFT, fs: F_DRIFT, blend: 'mix' }), ORD.MIX), dust = add(mat({ vs: V_DUST, fs: F_DUST, blend: 'add' }), ORD.ADD - 1, true);
  const hop = (x, z) => (ctx.ground || flat)(x, z);
  jobs.push(() => { const p = [], q = [], I = [], nu = 44, nv = 28; for (let j = 0; j <= nv; j++) { const b = (j / nv - .5) * 32; let y = -1e9, was = 0; for (let i = 0; i <= nu; i++) { const a = (i / nu - .5) * 34, x = wd[0] * a - wd[1] * b + 1, z = wd[1] * a + wd[0] * b + 4, h = hop(x, z), l = Math.max(Math.abs(i / nu * 2 - 1), Math.abs(j / nv * 2 - 1));
      y = Math.max(h, y - .10); const up = i ? (y - was) / .77 : 0; was = y; p.push(x, y + .06, z); q.push(Math.min(1, (1 - l) * 5) * Math.max(0, 1 - Math.max(0, y - h - .1) / 4.5) * Math.max(0, Math.min(1, (y + 3.6) / 1.4)) / (1 + 14 * up * up), 0, 0, 0); } } grid(I, 0, nu, nv); fill(drift, p, q, null, I); });
  const DUST = 2100, HOP = 1400; let qual = ctx.quality == null ? 1 : ctx.quality;
  const level = () => { const n = qual < .5 ? 700 + 2800 * qual | 0 : DUST + HOP; dust.geometry.setDrawRange(DUST - (n * .6 | 0), n); ray.visible = qual > .3; mist.visible = qual > .25; }; // fewer points, taken evenly from both kinds
  jobs.push(() => { const p = [], q = []; for (let i = 0; i < DUST; i++) { p.push(0, 0, 0); q.push(0, 0, 0, 0); }
    for (let i = 0; i < HOP; i++) { const r = 1.2 + 10 * Math.pow(rnd(), .8), a = rnd() * W2, x = Math.sin(a) * r, z = Math.cos(a) * r, L = .5 + 1.1 * rnd(), h0 = hop(x - wd[0] * L / 2, z - wd[1] * L / 2), h1 = hop(x + wd[0] * L / 2, z + wd[1] * L / 2); p.push(x, (h0 + h1) / 2, z); q.push(h1 - h0, L, 4.2 / L, 1); }
    fill(dust, p, q, null, null); level(); });

  return { objects, jobs, dive: 4, setQuality(q) { qual = q; if (dust.geometry.attributes.part) level(); },
    update(dt, t, c) {
      const x = wd[0], z = wd[1], k = K.value; // the pattern moves with the wind, so its coordinates run against it
      k[0] = fr(-x * 45 * t / TL); k[1] = fr(-z * 45 * t / TL); k[2] = fr(-x * 60 * t / TM); k[3] = fr(-z * 60 * t / TM); k[4] = fr(-x * 75 * t / TS); k[5] = fr(-z * 75 * t / TS);
      k[6] = Math.round(Math.atan2(c[3], c[5]) / STEP) * STEP; k[7] = fr(t * .0022);
    } };
}
