// The far land of The Descent: a full ring of great mountains round the run, from 800 m to 45 km away, the summit he came from behind him.
//
// He travels 1.7 km through it, so this is one real relief (nothing is hung up at infinity): a mesh in rings and spokes round C, the middle of the run, whose rows are
// moved onto the ridges, with baked maps on the same rings and spokes: T1 = normal xz, open sky, steepness of the flutes; T2 = snow, tone of the rock or blueness of the ice;
// Z1 Z2 = the height of the sun in degrees at which the land first stands clear of it, for eight directions of the sun (8 .. 71 degrees round, ride.js sun()), so the
// shadows of the mountains turn with the sun.
// The heights are made as in peak/terrain.js: ridge lines, walls that fall away by the distance from them, flutes and ribs down the fall line, slope-damped noise (after
// Quilez and de Carpentier), beds of hard rock, hanging glaciers with ice cliffs. Models are the look of Ama Dablam, Machapuchare, Ganesh Himal; every number is an estimate.
// Where run.js ends its snow (800 m out) the land takes over from ground() by a small map, so the run is a spur that comes down from the summit behind.
// land.map (height, for the clouds): texture of RG half floats, sum of both = metres, u = degrees round / 360, v = log(r / R0) / LR.
import { RGBAFormat, RGFormat, RedFormat, FloatType, HalfFloatType, UnsignedByteType } from 'three';
import { ORD, rng } from '../ocean/core.js';
import { ground, mid } from './ride.js';
import { Baker, cullHull, geo, cl, sm } from './scenery-kit.js';

const RAD = Math.PI / 180, TAU = Math.PI * 2, CLOUDS = -930;
export const C = [0, 950], R0 = 300, R1 = 45000, LR = Math.log(R1 / R0);
const NC = 2048, NR = 330, NS = 32, PR = 1024, TW = 4096, TH = 1280, MW = 2048, MH = 1024, HW = 2048, HH = 640; // mesh columns, rows, sectors; heights kept in every column; maps
const AZ0 = 8, AZS = 9; // directions of the baked horizons
const BX = [-1500, 1500], BZ = [-1500, 3400], BW = 301, BH = 491, SIDE = 785, ZA = -785, ZB = 2685; // the map of the run's own ground, and how far run.js draws it itself
function base(x, z) {
  const s = cl(z, ZA, ZB), o = x - mid(s), a = Math.abs(o), dz = z - s, da = Math.max(0, a - SIDE), d = Math.hypot(da, dz), xx = mid(s) + cl(o, -SIDE, SIDE); let h = ground(xx, s);
  if (d <= 0) return [h - 9 * sm(0, 25, Math.min(SIDE - a, z - ZA, ZB - z)), 1]; // lies hidden under the snow of run.js
  const e = 6, sx = da ? (h - ground(xx - Math.sign(o) * e, s)) / e : 0, sz = dz ? (h - ground(xx, s - Math.sign(dz) * e)) / e : 0;
  return [h + (cl(sx, -1, .8) * da + cl(sz, -1, .9) * Math.abs(dz)) * Math.exp(-d / 500), 1 - sm(20, 520, d)];
}

// ---- the ridges. Each mountain in its own frame: metres to the right as seen from C, metres towards C, metres above the start
const SEG = []; let poly = 0;
function peak(az, dist, steep, flute, rough, lines) {
  const s = Math.sin(az * RAD), c = Math.cos(az * RAD), W = (q) => [s * dist + c * q[0] - s * q[1], c * dist - s * q[0] - c * q[1], q[2]];
  for (const l of lines) for (let i = 0, n = poly++; i + 1 < l.length; i++) { const a = W(l[i]), b = W(l[i + 1]); SEG.push([...a, ...b, steep, flute, rough, n]); }
}
const fit = (k, h, L) => L.map((l) => l.map((q) => [q[0] * k, q[1] * Math.abs(k), q[2] * h]));
const GREAT = [
  [[-4100, 0, -700], [-3000, 40, 480], [-2150, -30, 1230], [-1500, 0, 1760], [-1090, 20, 2330], [-640, -20, 2120], [-260, 10, 2480], [0, 0, 3050], [240, 10, 2500], [640, -20, 2310], [980, 0, 1830], [1650, -30, 1500], [2350, 20, 760], [3200, 50, 60], [4300, 0, -950]],
  [[-1090, 20, 2330], [-1180, 420, 1700], [-1360, 1100, 900], [-1500, 2300, -500]], [[640, -20, 2310], [740, 380, 1780], [900, 1050, 980], [1050, 2300, -500]],
  [[-30, 520, 1960], [-90, 1000, 1290], [40, 1800, 300], [80, 2700, -600]], [[1650, -30, 1500], [1850, 600, 850], [2150, 1500, -200]], [[-2150, -30, 1230], [-2350, 700, 550], [-2650, 1700, -500]], [[30, -260, 2500], [100, -900, 1850], [-300, -2600, 500]]];
peak(-25, 6400, 1, 1, .8, GREAT);
peak(181, 3150, 1.05, 1, .9, [ // the summit he came from; its shoulder comes down to the snow of the run, 650 m above the start
  [[0, 0, 2050], [-190, 260, 1640], [-210, 560, 1270], [-90, 900, 960], [0, 1200, 760], [0, 1420, 600], [0, 1700, 380]], [[0, 0, 2050], [330, -40, 1600], [560, 0, 1660], [900, 40, 1090], [1500, 60, 560], [2400, 250, -600]],
  [[0, 0, 2050], [-420, -80, 1700], [-900, 0, 1440], [-1500, 40, 760], [-2300, 200, -300]], [[560, 0, 1660], [620, 420, 1060], [700, 1000, 330], [820, 1800, -700]], [[-900, 0, 1440], [-1000, 600, 600], [-1250, 1500, -600]]]);
peak(-61, 1980, .95, .8, 1, [ // the near mountain on the left, beyond the slope that breaks loose
  [[-1500, 100, -760], [-1000, 0, -120], [-620, 20, 210], [-240, -10, 330], [0, 0, 640], [210, 10, 470], [520, 0, 500], [860, 20, 150], [1500, 0, -700]], [[0, 0, 640], [70, 330, 370], [20, 720, 90], [-40, 1150, -300]], [[520, 0, 500], [610, 400, 120], [650, 1000, -480]], [[-620, 20, 210], [-700, 420, -160], [-760, 900, -640]]]);
peak(112, 2500, .95, .7, 1, [[[-1300, 0, -900], [-700, 0, -420], [-260, 0, -130], [0, 0, 90], [240, 0, -110], [620, 0, -260], [1250, 0, -900]], [[0, 0, 90], [40, 380, -270], [0, 900, -760]]]);
peak(63, 3700, .95, .7, 1, [[[-1300, 0, -1200], [-700, 0, -640], [-300, 0, -430], [0, 0, -260], [330, 0, -500], [900, 0, -640], [1500, 0, -1200]], [[0, 0, -260], [-60, 420, -600], [0, 900, -1000]]]);
peak(-108, 5200, 1, 1, .8, fit(.8, .86, GREAT));
peak(141, 5600, 1, 1, .9, fit(-.78, .8, GREAT));
function giant(az, dist, top, seed, wide = 1, steep = 1) {
  const R = rng(seed), L = [[0, 0, top]], ribs = [];
  for (const s of [-1, 1]) { let x = 0, h = top, was = 0; for (let i = 0; i < 5 && h > -100; i++) { const dx = (420 + 460 * R()) * wide, k = i == 0 ? .75 + .6 * R() : was > .5 && R() < .55 ? -.32 + .4 * R() : .55 + .85 * R(); was = k; x += s * dx; h -= dx * k; L[s < 0 ? 'unshift' : 'push']([x, (R() - .5) * 60, h]); if (R() < .62 && ribs.length < 5) ribs.push([x, 0, h - 20]); } const h1 = Math.max(h, 0) + 900; L[s < 0 ? 'unshift' : 'push']([x + s * h1 * 1.1, 0, h - h1 * 1.1]); }
  peak(az, dist, steep, .9, .7 + .5 * R(), [L, ...[[60, 220 * wide, top - 330 * wide], ...ribs].map((r, i) => { const o = [r]; let [x, z, h] = r; const dr = (R() - .5) * .7; for (let k = 0; k < 2; k++) { const dz = (h + 700) * (k ? .62 : .32) + 150, sl = k ? .95 : 1.25; z += dz; x += dz * (dr + (R() - .5) * .3); h -= dz * sl; o.push([x, z, h]); } return o; })]);
}
// nothing high between 8 and 70 degrees round: there stands the sun, over the open sea of clouds
giant(-52, 9800, 3100, 5, 1.1); giant(-82, 11500, 3300, 14, 1.3); giant(-138, 9500, 2850, 8, 1.2); giant(163, 12500, 3300, 21, 1.4); giant(108, 10500, 2600, 9, 1.1); giant(125, 21000, 3500, 33, 1.7); giant(84, 15500, 1700, 3, 1.1);
giant(-6, 19000, 3100, 31, 1.5); giant(-37, 23000, 3700, 41, 1.8); giant(-68, 26000, 3800, 47, 1.8); giant(-158, 22000, 3700, 52, 1.8); giant(96, 26000, 2700, 61, 1.5); giant(-122, 24000, 3500, 71, 1.7); giant(177, 24000, 3800, 75, 1.7);
giant(15, 34000, 1150, 81, 1.7); giant(31, 38000, 1050, 85, 1.8); giant(47, 36000, 1250, 87, 1.8); giant(64, 33000, 1700, 89, 1.7);
const at = (az, dist, x, z) => { const s = Math.sin(az * RAD), c = Math.cos(az * RAD); return [s * dist + c * x - s * z, c * dist - s * x - c * z]; };
const ICE = [[-25, 6400, -420, 560, 330, 95], [-25, 6400, 330, 820, 260, 80], [-25, 6400, -1750, 640, 300, 80], [-25, 6400, 1350, 520, 300, 85], [181, 3150, -560, 420, 230, 60], [181, 3150, 330, 420, 200, 60], [-108, 5200, 260, 640, 240, 70], [141, 5600, -300, 620, 240, 70], [-52, 9800, 420, 700, 480, 120], [-61, 1980, 260, 260, 130, 32]]
  .map((q) => { const p = at(...q); return `vec4(${p[0].toFixed(1)},${p[1].toFixed(1)},${q[4].toFixed(1)},${q[5].toFixed(1)})`; });

// ---- baking
const HEAD = /*glsl*/`precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D tR,tG,tI,tM,tB,tH;uniform vec4 K;
out vec4 o;
float sat(float x){return clamp(x,0.,1.);}
float sm(float a,float b,float x){return smoothstep(a,b,x);}
const float TAU=6.2831853;
vec3 nd(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.);vec4 c=texelFetch(tR,ivec2(i)&255,0)*2.-1.;float k=c.x-c.y-c.z+c.w;
  return vec3(c.x+(c.y-c.x)*u.x+(c.z-c.x)*u.y+k*u.x*u.y,d*vec2(c.y-c.x+k*u.y,c.z-c.x+k*u.x));}
float ns(vec2 p){return nd(p).x;}
const mat2 RT=mat2(.8,.6,-.6,.8);
const float R0=${R0.toFixed(1)},LR=${LR.toFixed(6)};
vec2 ring(vec2 u){float a=u.x*TAU;return vec2(sin(a),cos(a))*R0*exp(u.y*LR);}
vec2 polar(vec2 p){return vec2(atan(p.x,p.y)/TAU,log(max(length(p),1.)/R0)/LR);}
float mh(vec2 p,float lod){vec2 h=textureLod(tM,polar(p),lod).rg;return h.x+h.y;}
`;
const MOUNT = HEAD + /*glsl*/`
float gIce,gRok,gFl;
float fall(float d){return .55*d+1.9*d/(1.+d/900.);}
float ranges(vec2 p,float px){
  float s=0.,a=.5,l=6800.;vec2 q=p,d=vec2(0);q+=900.*vec2(ns(p/5200.+7.),ns(p/5200.+31.));
  for(int i=0;i<10;i++){float w=sat(l/px*.5-.8);if(w<=0.)break;vec3 n=nd(q/l+17.*float(i));float r=1.-abs(n.x)*1.5;s+=w*a*r*(i==0?1.:sat(.25+s*1.3))/(1.+dot(d,d)*.35);d+=n.yz*(n.x>0.?-1.:1.)*a;q=RT*q;d=RT*d;a*=.47;l*=.49;}
  return s;}
const vec4 IC[${ICE.length}]=vec4[${ICE.length}](${ICE.join()});
vec2 baseAt(vec2 p){vec2 u=(p+vec2(${C[0].toFixed(1)},${C[1].toFixed(1)})-vec2(${BX[0]}.,${BZ[0]}.))/vec2(${BX[1] - BX[0]}.,${BZ[1] - BZ[0]}.)*vec2(${BW - 1}.,${BH - 1}.);if(u.x<0.||u.y<0.||u.x>${BW - 1}.||u.y>${BH - 1}.)return vec2(0);
  vec2 i=min(floor(u),vec2(${BW - 2}.,${BH - 2}.)),f=u-i;ivec2 q=ivec2(i);return mix(mix(texelFetch(tB,q,0).rg,texelFetch(tB,q+ivec2(1,0),0).rg,f.x),mix(texelFetch(tB,q+ivec2(0,1),0).rg,texelFetch(tB,q+ivec2(1,1),0).rg,f.x),f.y);}
float mount(vec2 p,float px){
  float R=length(p),b0=-1e5,b1=-1e5,S=0.,D=0.,fl=0.,ro=1.,id0=-1.,pd=1e6,ph=-1e5,pS=0.,pf=0.,pr=0.;gIce=0.;
  vec2 b=baseAt(p);if(b.y>.999){gRok=0.;gFl=0.;return b.x;}
  vec2 w=p+90.*vec2(ns(p/900.),ns(p/900.+40.))+26.*vec2(ns(p/260.+9.),ns(p/260.+70.))+9.*vec2(ns(p/90.+3.),ns(p/90.+20.));
  ivec2 c=ivec2(floor(vec2(fract(atan(p.x,p.y)/TAU)*256.,clamp(log(R/R0)*24.,0.,127.))));vec4 id;
  for(int i=0;i<16;i++){
    if((i&3)==0)id=texelFetch(tI,ivec2(c.x*4+(i>>2),c.y),0);
    int k=int(id[i&3]);if(k<0)break;
    vec4 A=texelFetch(tG,ivec2(0,k),0),B=texelFetch(tG,ivec2(1,k),0),C=texelFetch(tG,ivec2(2,k),0),E=texelFetch(tG,ivec2(3,k),0);
    if(C.y!=id0){if(ph>b0){b1=b0;b0=ph;S=pS;D=pd;fl=pf;ro=pr;}else b1=max(b1,ph);id0=C.y;pd=1e6;ph=-1e5;}
    vec2 e=B.xy-A.xy,q=w-A.xy;float L=length(e),t=sat(dot(q,e)/(L*L)),d=length(q-e*t);
    if(d<pd){pd=d;pf=B.w;pr=C.z;pS=C.w+t*L;ph=mix(mix(A.z,B.z,t),mix(E.x,E.y,t),.85*sm(80.,1000.,d))+28.*C.z*ns((A.xy+e*t)/210.)*sm(0.,300.,pS)-fall(d)*A.w;}
  }
  if(ph>b0){b1=b0;b0=ph;S=pS;D=pd;fl=pf;ro=pr;}else b1=max(b1,ph);
  float h=b0;gFl=0.;
  if(b0>-2000.){
    float j=sm(0.,120.,b0-b1),x=S+60.*ns(p/420.+5.)+22.*ns(p/140.+15.),f1=1.-abs(sin(x*3.14159/88.+ns(vec2(x/300.,1.)))),f2=1.-abs(sin(x*3.14159/205.+1.5*ns(vec2(x/500.,7.)))),f3=1.-abs(sin(x*3.14159/520.+1.7*ns(vec2(x/900.,3.)))),f0=1.-abs(sin(x*3.14159/37.+1.3*ns(vec2(x/120.,4.)+D/900.)));
    float hi=sm(-300.,800.,b0);gFl=j*fl*hi*sm(15.,140.,D)*(1.-sm(600.,1300.,D));
    h+=gFl*(34.*(f1-.4)*sat(88./px*.5-1.)+13.*(f0-.4)*sat(37./px*.5-1.))+j*fl*sm(40.,300.,D)*(95.*(f2-.4)*(.65+.35*hi)*sat(205./px*.5-1.))+j*sm(100.,700.,D)*170.*(f3-.4);
  }
  float am=1.,s=0.,l=760.,g0=0.,J=sm(20.,160.,b0-b1);vec2 q=p,d=vec2(0);
  for(int i=0;i<9;i++){float v=sat(l/px*.5-.8);if(v<=0.)break;vec3 n=nd(q/l+5.3*float(i));s+=v*am*(.62-abs(n.x)*1.4)/(1.+dot(d,d)*.12);d+=n.yz*(n.x>0.?-1.:1.)*am;q=RT*q;d=RT*d;am*=.5;l*=.49;}
  if(J>0.){q=vec2(S+40.*ns(p/300.+50.),D*.36);l=330.;am=1.;d=vec2(0);for(int i=0;i<7;i++){float v=sat(l/px*.5-.8);if(v<=0.)break;vec3 n=nd(q/l+3.7*float(i)+17.);g0+=v*am*(.5-abs(n.x)*1.5)/(1.+dot(d,d)*.1);d+=n.yz*(n.x>0.?-1.:1.)*am;q=mat2(.97,.12,-.24,.97)*q+3.*n.yz;am*=.52;l*=.5;}g0*=J*sm(0.,150.,D);}
  gRok=sat(.5+.9*ns(p/1300.+90.)+.5*ns(p/480.+60.))*ro;
  h+=s*(40.+110.*gRok)+g0*(95.+95.*gRok);
  float y=h+.20*p.x-.12*p.y+90.*ns(p/1100.+33.),st=sin(y*TAU/270.)+.4*sin(y*TAU/97.+1.);h-=st*17.*sat(gRok*1.5-.5)*(.6+.7*ns(p/430.+12.));
  for(int i=0;i<${ICE.length};i++){vec4 c=IC[i];vec2 q=p-c.xy;if(dot(q,q)>c.z*c.z*2.5)continue;vec2 t=-normalize(c.xy);float U=dot(q,vec2(-t.y,t.x))/c.z,V=dot(q,t)/c.z-.22*ns(vec2(U*2.6,float(i)))-.10*ns(vec2(U*8.,float(i)+9.))+.55*U*U,b=sm(-1.1,-.1,V)*(1.-sm(0.,.07,V))*(1.-sm(.55,.95,abs(U)));h+=c.w*b;gIce=max(gIce,sm(-.06,.0,V)*(1.-sm(.05,.12,V))*(1.-sm(.6,.85,abs(U))));}
  // the land between: deep under the clouds near by, foothills and ranges far out, low where the sun stands
  float az=atan(p.x,p.y),tp=mix(-900.,R*tan(.0175*(2.7+1.2*sin(az*3.+2.)+.7*sin(az*7.)))*mix(1.,.0,sm(-.05,.2,az)*(1.-sm(1.2,1.5,az)))-300.,sm(8000.,18000.,R)),g=ranges(p,px);
  g=-1800.+(tp+1800.)*g*1.12;
  float u=sat((h-g)/160.*.5+.5);h=mix(g,h,u)+160.*u*(1.-u)*.6;
  if(b.y>0.){float r=g0*30.*J+s*40.;h=mix(h,b.x+r*sm(1.,.3,b.y)*.8,b.y);gRok*=1.-b.y;}
  return h;}
`;
const F_MAP = MOUNT + /*glsl*/`void main(){vec2 u=gl_FragCoord.xy/vec2(${MW},${MH});vec2 p=ring(u);float h=mount(p,length(p)*.0032),c=round(h/64.)*64.;o=vec4(c,h-c,0,1);}`;
const F_PRO = HEAD + /*glsl*/`void main(){vec2 h=texture(tM,vec2((gl_FragCoord.x-.5)/${NC}.,gl_FragCoord.y/${PR}.)).rg;o=vec4(h.x+h.y);}`;
const F_HGT = MOUNT + /*glsl*/`void main(){vec2 p=ring(gl_FragCoord.xy/vec2(${TW},${TH}));o=vec4(mount(p,length(p)*.0018),gIce,gRok,gFl);}`;
const F_NRM = HEAD + /*glsl*/`
vec3 at(ivec2 i){vec2 p=ring((vec2(i)+.5)/vec2(${TW},${TH}));return vec3(p.x,texelFetch(tH,ivec2((i.x+${TW})%${TW},clamp(i.y,0,${TH - 1})),0).r,p.y);}
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy),e=ivec2(1,0);vec3 P=at(i),N=normalize(cross(at(i+e.yx)-at(i-e.yx),at(i+e.xy)-at(i-e.xy)));if(N.y<0.)N=-N;
  float R=length(P.xz),s=0.,b=min(R*.06,1.);
  for(int k=0;k<16;k++){float a=(float(k)+.5)*2.39996,q=R*.004+b*(k<8?90.:420.)*(.6+.4*fract(float(k)*.618)),g=mh(P.xz+q*vec2(sin(a),cos(a)),log2(1.+q*.25/(R*.004)))-P.y;g=max(g/q,0.);s+=g/sqrt(1.+g*g);}
  o=vec4(N.xz*.5+.5,1.-sat(s/16.)*.95,texelFetch(tH,i,0).a);}`;
// four horizons at once: how high the land stands towards the sun
const F_HZ = HEAD + /*glsl*/`
void main(){
  vec2 p=ring(gl_FragCoord.xy/vec2(${HW},${HH}));float h=mh(p,0.),R=length(p);vec4 z;
  for(int c=0;c<4;c++){float a=radians(K.x+float(c)*${AZS}.),s=max(R*.005,10.),m=-1.;vec2 d=vec2(sin(a),cos(a));
    for(int i=0;i<30;i++){vec2 q=p+d*s;float t=mh(q,max(0.,log2(s*.07/(length(q)*.0045))));m=max(m,(t-h-s*s*7.8e-8)/s);s*=1.235;}
    z[c]=atan(m);}
  o=(z*57.2958+6.)/36.;}`;
const F_MAT = HEAD + /*glsl*/`
void main(){
  vec2 p=ring(gl_FragCoord.xy/vec2(${TW},${TH}));vec4 H=texelFetch(tH,ivec2(gl_FragCoord.xy),0);float R=length(p),y=H.r;
  vec3 N;vec4 T=texelFetch(tM,ivec2(gl_FragCoord.xy),0);N.xz=T.xy*2.-1.;N.y=sqrt(max(0.,1.-dot(N.xz,N.xz)));
  ivec2 I=ivec2(gl_FragCoord.xy);float av=0.;for(int k=0;k<8;k++){float a=float(k)*.7854;ivec2 j=I+ivec2(round(vec2(cos(a),sin(a))*(k%2==0?2.:4.)));av+=texelFetch(tH,ivec2((j.x+${TW})%${TW},clamp(j.y,0,${TH - 1})),0).r;}
  float cav=clamp((av*.125-y)/(R*.0035),-1.,1.);
  float hi=sm(-900.,900.,y),lim=mix(.50,.30,hi)+.20*(H.b-.45)+.06*ns(p/170.)+.06*ns(p/60.+8.)-.17*cav;
  float q=(N.y+.10*(1.-T.z)-.03-lim)*4.+.5;q=max(q,H.g);float sn=sat(q);
  float b=y+.20*p.x-.12*p.y+90.*ns(p/1100.+33.);float tone=.5+.22*sin(b*TAU/270.+.6)+.13*sin(b*TAU/97.)+.12*sin(b*TAU/41.+ns(p/300.)*3.)+.15*ns(p/90.)-.32*cav;
  float bl=max(H.g,.55*sm(.55,.36,N.y)*sm(.1,.5,H.a)); // old ice shows where steep snow has slid off
  o=vec4(sn,mix(tone,bl,sm(.4,.6,sn)),H.a,1);}`;

const V_FAR = /*glsl*/`in vec2 T;out vec3 P;out vec2 t;flat out vec2 e;
void main(){P=position;t=T;e=vec2(asin(L_SUN.y)*57.2958,clamp((degrees(atan(L_SUN.x,L_SUN.z))-${AZ0}.)/${AZS}.,0.,6.999));gl_Position=proj(P);}`;
const F_FAR = /*glsl*/`in vec3 P;in vec2 t;flat in vec2 e;uniform sampler2D t1,t2,z1,z2;
void main(){
  if(P.y<CLOUD_Y-420.){o=vec4(haze(ambient(vec3(0,1,0))*.2,P),1);return;}
  float d=length(P-eyeP());vec4 a=texture(t1,t),b=texture(t2,t);vec3 N,V=(eyeP()-P)/d;N.xz=a.xy*2.-1.;
  // finer relief from the noise volume, never stretched, however steep the wall: gullies that run down, ledges that run across
  vec4 n=noid(P*vec3(1.,.55,1.),.0105,d),m=noid(P*vec3(.6,1.7,.6)+n.r*30.,.043,d),q=noid(P*vec3(1.,.6,1.)+m.b*4.,.0031,d);float near=smoothstep(14000.,2500.,d);
  float sl=1.-sqrt(max(0.,1.-dot(N.xz,N.xz)));
  // ledges hold snow, and dark cracks run between the beds
  float led=smoothstep(.35,.0,abs(fract((P.y+.2*P.x-.12*P.z)/23.+(n.r-.5)*3.+(m.r-.5)*1.2)-.5))*near;
  vec4 c=noid(P*vec3(1.,.24,1.)+(q.rba-.5)*260.,.0036,d); // snow that lies in the couloirs and chimneys
  b.x+=((n.r-.5)*1.0+(m.r-.5)*1.0+(q.r-.5)*.9+(c.r-.5)*1.9+led*.10+.16)*(.35+.65*near);b.y=sat(b.y+((n.b-.5)*.8+(m.a-.45)*1.2+(q.b-.5)*.9+(c.b-.5)*.5)*(.4+.6*near)-led*.12);
  float w=mix(.10,.34,smoothstep(1500.,16000.,d)),k=smoothstep(.5-w,.5+w,b.x);
  N.xz+=((n.rb-.5)*1.3+(m.br-.5)*1.3+(q.br-.5)*.8)*mix(1.,.16+.35*sl,k);
  N.y=sqrt(max(.02,1.-dot(N.xz,N.xz)));N=normalize(N);
  vec4 h1=texture(z1,t),h2=texture(z2,t);float H[8]=float[8](h1.x,h1.y,h1.z,h1.w,h2.x,h2.y,h2.z,h2.w);int i=int(e.y);float hz=mix(H[i],H[i+1],e.y-float(i))*36.-6.;
  gAO=a.z;gShadow=0.;gVal=0.;gSun=smoothstep(-.35,.35,e.x-hz);gWrap=.22*k;gRim=.3;
  vec3 r=mix(vec3(.030,.030,.036),vec3(.165,.156,.156),b.y*b.y),s=mix(vec3(.86,.88,.92),vec3(.52,.68,.78),smoothstep(.45,.95,b.y)*sl);
  o=vec4(shade(mix(r,s,k),P,N,V,0.,0.,vec3(0)),1);
}`;

export function create(ctx) {
  const objects = [], jobs = [], B = new Baker(ctx), u = {}; for (const k of ['tR', 'tG', 'tI', 'tM', 'tB', 'tH']) u[k] = { value: null };
  const land = { objects, jobs, map: { value: null } }, P = {}, pass = (fs, over, max) => B.pass(fs, { ...u, K: { value: new Float32Array(4) }, ...over }, max), NG = SEG.length, G = new Float32Array(NG * 16), CI = new Float32Array(1024 * 128 * 4).fill(-1), lines = [];
  let M, H, A, T2, Z1, Z2, prof, pr;
  jobs.push(() => { const R = rng(77), v = new Uint8Array(65536), d = new Uint8Array(262144); for (let i = 0; i < 65536; i++) v[i] = R() * 256; for (let i = 0; i < 65536; i++) { const x = i & 255, y = i >> 8, X = x + 1 & 255, Y = (y + 1 & 255) << 8; d[i * 4] = v[i]; d[i * 4 + 1] = v[y << 8 | X]; d[i * 4 + 2] = v[Y | x]; d[i * 4 + 3] = v[Y | X]; }
    u.tR.value = B.tex(d, 256, 256, RGBAFormat, UnsignedByteType); });
  const bs = new Float32Array(BW * BH * 2); for (let j0 = 0; j0 < BH; j0 += 10) jobs.push(() => { for (let j = j0; j < Math.min(BH, j0 + 10); j++) for (let i = 0; i < BW; i++) bs.set(base(BX[0] + (BX[1] - BX[0]) * i / (BW - 1), BZ[0] + (BZ[1] - BZ[0]) * j / (BH - 1)), (j * BW + i) * 2); });
  jobs.push(() => { u.tB.value = B.tex(bs, BW, BH, RGFormat, FloatType);
    let run = 0, l = null; SEG.forEach((s, i) => { const L = Math.hypot(s[3] - s[0], s[4] - s[1]); if (!l || l.id != s[9]) { run = 0; lines.push(l = { id: s[9], a: i, b: i, x: 0, z: 0, r: 0, top: -1e5, k: s[6] }); } l.b = i + 1; l.top = Math.max(l.top, s[2], s[5]); G.set([s[0], s[1], s[2], s[6], s[3], s[4], s[5], s[7], 0, s[9], s[8], run], i * 16); s[10] = run; s[11] = L; run += L; });
    for (const l of lines) { const A = SEG[l.a], B = SEG[l.b - 1]; l.x = (A[0] + B[3]) / 2; l.z = (A[1] + B[4]) / 2; for (let i = l.a; i < l.b; i++) l.r = Math.max(l.r, Math.hypot(SEG[i][0] - l.x, SEG[i][1] - l.z), Math.hypot(SEG[i][3] - l.x, SEG[i][4] - l.z));
      const crest = (x) => { let i = l.a; while (i < l.b - 1 && x > SEG[i][10] + SEG[i][11]) i++; const s = SEG[i]; return s[2] + (s[5] - s[2]) * cl((x - s[10]) / s[11], 0, 1.3); };
      for (let i = l.a; i < l.b; i++) for (const e of [0, 1]) { const x = SEG[i][10] + e * SEG[i][11]; let a = 0, w = 0; for (let j = -6; j <= 6; j++) { const q = Math.exp(-j * j / 9); a += q * crest(x + j * 130); w += q; } G[i * 16 + 12 + e] = a / w; } }
    u.tG.value = B.tex(G, 4, NG, RGBAFormat, FloatType); });
  // which ridges matter where, at most 16 in a cell of the chart
  const S = (x) => .55 * x + 1.9 * x / (1 + x / 900), dd = new Float32Array(NG), n4 = new Float32Array(1024), LOW = -2100;
  for (let y0 = 0; y0 < 128; y0 += 4) jobs.push(() => { for (let y = y0; y < y0 + 4; y++) for (let x = 0; x < 256; x++) {
    const r = R0 * Math.exp((y + .5) / 24), a = (x + .5) / 256 * TAU, px = Math.sin(a) * r, pz = Math.cos(a) * r, reach = r * .027 + 85; let best = LOW, top = -1e5, n = 0;
    for (let q = 0; q < lines.length; q++) { const l = lines[q], o = q * 4, far = Math.max(0, Math.hypot(px - l.x, pz - l.z) - l.r - reach); n4[o] = 1e9; if (l.top - S(far) * l.k < LOW) continue;
      for (let k = l.a, m = l.a * 16; k < l.b; k++, m += 16) { const ex = G[m + 4] - G[m], ez = G[m + 5] - G[m + 1], qx = px - G[m], qz = pz - G[m + 1], L2 = ex * ex + ez * ez, t = cl((qx * ex + qz * ez) / L2, 0, 1), d = dd[k] = Math.hypot(qx - ex * t, qz - ez * t);
        if (d < n4[o]) { const h0 = G[m + 2], h1 = G[m + 6], H = h0 + (h1 - h0) * t, dh = Math.abs(h1 - h0) * Math.min(1, reach / Math.sqrt(L2)); n4[o] = d; n4[o + 1] = H - S(d) * l.k; n4[o + 2] = Math.min(H + dh, Math.max(h0, h1)) - S(Math.max(0, d - reach)) * l.k; n4[o + 3] = Math.max(H - dh, Math.min(h0, h1)) - S(d + reach) * l.k; } }
      best = Math.max(best, n4[o + 3] - 100); top = Math.max(top, n4[o + 1]); }
    let K = null; const at = (y * 1024 + x * 4) * 4;
    for (let q = 0; q < lines.length; q++) { const l = lines[q], o = q * 4; if (n4[o] > 1e8 || n4[o + 2] <= best) continue; for (let k = l.a; k < l.b; k++) if (dd[k] < n4[o] + reach * 2) { (K = K || []).push([k, (dd[k] - n4[o]) * 1.2 + top - n4[o + 1]]); n++; } }
    if (n > 16) { K.sort((a, b) => a[1] - b[1]); K.length = 16; K.sort((a, b) => a[0] - b[0]); } if (K) for (let i = 0; i < K.length; i++) CI[at + i] = K[i][0];
  } });
  jobs.push(() => { u.tI.value = B.tex(CI, 1024, 128, RGBAFormat, FloatType); M = B.target(MW, MH, RGFormat, HalfFloatType, { mip: 1 }); P.map = pass(F_MAP); });
  B.tiles(jobs, () => P.map, () => M, 8, 4);
  jobs.push(() => { u.tM.value = land.map.value = M.texture; prof = B.target(NC, PR, RedFormat, FloatType); B.draw(pass(F_PRO), prof); });
  jobs.push(() => { pr = new Float32Array(NC * PR); ctx.rr.readRenderTargetPixels(prof, 0, 0, NC, PR, pr); prof.dispose(); });
  const mat = ctx.mat({ vs: V_FAR, fs: F_FAR, uniforms: { t1: { value: null }, t2: { value: null }, z1: { value: null }, z2: { value: null } } }), ps = new Float32Array((NC + 1) * NR * 3), ts = new Float32Array((NC + 1) * NR * 2);
  // rows: even steps of the logarithm, each moved onto the highest or lowest point of the land near it, so that ridges and valleys are never cut off
  const rOf = (v) => R0 * Math.exp(v * LR);
  for (let c0 = 0; c0 < NC; c0 += 128) jobs.push(() => { for (let c = c0; c < c0 + 128 + (c0 + 128 == NC ? 1 : 0); c++) { const o = c % NC, a = c / NC * TAU, sa = Math.sin(a), ca = Math.cos(a);
    const h = (v) => { const y = cl(v * PR - .5, 0, PR - 1.001), i = y | 0, f = y - i; return pr[i * NC + o] * (1 - f) + pr[(i + 1) * NC + o] * f; };
    for (let j = 0; j < NR; j++) { let v = j / (NR - 1); if (j && j < NR - 1) { const w = .5 / (NR - 1), i0 = Math.ceil((v - w) * PR), i1 = Math.floor((v + w) * PR); let b = 0, bi = -1; for (let i = Math.max(1, i0); i <= Math.min(PR - 2, i1); i++) { const q = pr[i * NC + o], q0 = pr[(i - 1) * NC + o], q1 = pr[(i + 1) * NC + o], k = q >= q0 && q >= q1 ? 2 * q - q0 - q1 + .01 : 0; if (k > b) { b = k; bi = i; } } if (bi >= 0) v = (bi + .5) / PR; }
      const r = rOf(v), k = j * (NC + 1) + c; ps[k * 3] = C[0] + sa * r; ps[k * 3 + 1] = h(v) - (r / 1000) ** 2 * .078; ps[k * 3 + 2] = C[1] + ca * r; ts[k * 2] = c / NC; ts[k * 2 + 1] = v; } } });
  // near and far halves of 32 sectors
  const n = NC / NS, half = 150; for (let s = 0; s < NS; s++) for (const [j0, j1] of [[0, half], [half, NR - 1]]) { const m = ctx.mesh(ctx.empty(), mat, ORD.SOLID + 7.5); objects.push(m);
    jobs.push(() => { const I = [], w = NC + 1; let lo = 1e9, hi = -1e9; const hid = (k) => { const x = ps[k * 3], z = ps[k * 3 + 2]; return z > ZA + 40 && z < ZB - 40 && Math.abs(x - mid(z)) < SIDE - 40; };
      for (let j = j0; j < j1; j++) for (let i = 0; i < n; i++) { const v = j * w + s * n + i, y = (k) => ps[k * 3 + 1]; for (const t of [[v, v + w, v + 1], [v + 1, v + w, v + w + 1]]) { const top = Math.max(y(t[0]), y(t[1]), y(t[2])); if (top > CLOUDS - 420 && !(hid(t[0]) && hid(t[1]) && hid(t[2]))) { I.push(...t); hi = Math.max(hi, top); lo = Math.min(lo, y(t[0]), y(t[1]), y(t[2])); } } }
      const like = m.geometry; if (!I.length) return; land.pa = land.pa || geo({ position: [ps, 3], T: [ts, 2] }); const g = like.clone(); g.boundingSphere = like.boundingSphere; g.setAttribute('position', land.pa.attributes.position); g.setAttribute('T', land.pa.attributes.T); g.setIndex(geo({ position: [new Float32Array(3e5), 3] }, I).index); g.setDrawRange(0, Infinity); m.geometry = g;
      const hull = []; for (const f of [0, 1]) for (const j of [j0, j1]) for (const y of [lo, hi]) { const a = (s + f) * n / NC * TAU, r = rOf(j / (NR - 1)) * (j == j1 ? 1.02 : .98); hull.push(C[0] + Math.sin(a) * r, y, C[1] + Math.cos(a) * r); } cullHull(ctx, m, hull); }); }
  // the maps
  jobs.push(() => { H = B.target(TW, TH, RGBAFormat, FloatType); u.tH.value = H.texture; P.hgt = pass(F_HGT); P.nrm = pass(F_NRM); P.hz = pass(F_HZ); A = B.target(TW, TH, RGBAFormat, UnsignedByteType, { mip: 1 }); T2 = B.target(TW, TH, RGBAFormat, UnsignedByteType, { mip: 1 }); Z1 = B.target(HW, HH, RGBAFormat, UnsignedByteType, { mip: 1 }); Z2 = B.target(HW, HH, RGBAFormat, UnsignedByteType, { mip: 1 }); P.mat = pass(F_MAT, { tM: { value: A.texture } }); });
  B.tiles(jobs, () => P.hgt, () => H, 16, 5); B.tiles(jobs, () => P.nrm, () => A, 8, 4);
  for (const k of [0, 1]) B.tiles(jobs, () => P.hz, () => (k ? Z2 : Z1), 8, 2, () => { P.hz.uniforms.K.value[0] = AZ0 + AZS * 4 * k; });
  B.tiles(jobs, () => P.mat, () => T2, 8, 4);
  jobs.push(() => { const U = mat.uniforms; U.t1.value = A.texture; U.t2.value = T2.texture; U.z1.value = Z1.texture; U.z2.value = Z2.texture; H.dispose(); for (const k in P) P[k].dispose(); u.tR.value.dispose(); pr = null; });
  return land;
}
