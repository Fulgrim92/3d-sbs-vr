// The mountains and the ground of "Roof of the World": one land from the viewer's boots to 62 km away.
//
// The viewer walks some sixteen metres (../ocean/path.js), so the ground is laid out for the whole way, not for one place.
// FAR LAND, from about 2.3 km. From there the way is short enough to be a point: the mesh is a fan of columns round the origin (closer together
// towards the great peak). In every column the rows sit where the picture needs them: even steps of seen angle, one row on every skyline and one
// where the land behind it comes into sight again. The same (column, row) grid carries two textures, so a texel is about one pixel anywhere:
//   T1 = normal xz, open sky, and the angle in degrees at which the land towards the sunrise hides the sun ((v * 26) - 6). The sun always comes
//        from SUN_AZ, so a mountain's shadow at any height of the sun is one comparison, and first light creeps down the faces by itself.
//   T2 = snow cover, and the tone of the rock (or, under snow, how blue the ice is).
// Heights come from one function on the graphics chip, mount() in MOUNT: ridge lines drawn by hand (peak) or grown from a seed (giant), each with
// walls that fall away by the distance from its nearest point, fine flutings and ribs that run down the fall line, gullies, beds of hard rock,
// hanging glaciers with ice cliffs (ICE), and between the giants plain ridged noise whose slopes smooth out what lies on them.
// The mesh asks the same function for its corners and reads the answer back once.
// MIDDLE LAND, 33 m to 2.6 km: rings that grow outwards, with the same two textures. What lies deep under the clouds (DEEP) is left out.
//   Where land dips into the sea of clouds both fade into each other: ctx.shore = a small map of the land's height, r8, for clouds.js.
// CRAGS (CRAG): a torn wall of rock 1700 m ahead that stands out of the clouds, on a fine mesh of its own.
// NEAR GROUND, to 36 m from the way: long rings round the line x = 0, z = -5.6 .. 10.1. site.js ground() plus sastrugi of up to about 8 cm, beds of
//   tilted rock (within about 15 cm near the way), and flutes and ledges on the walls. One map (normal, sun angle, rock) that is finest in the
//   middle; its sun angle is slightly blurred, or thin shadows break into beads. Two small tiles of detail, ice crystals that flash, loose stones.
// Near and middle pieces are left out by what the eye sees from where it is now, far ones by direction only.
//
// Models are the look of Ama Dablam, Machapuchare and Alpamayo; no survey data were used, every height, angle and spacing is an estimate.
// Sastrugi lie along the wind with their blunt end towards it (as described in snow studies such as Filhol and Sturm 2015, Snow bedforms).
// Slope-damped noise follows Inigo Quilez' and Giliam de Carpentier's published ideas.
// ctx.ground stays site.js ground(): things that stand on the snow sink in by a few centimetres rather than float. ctx.snow(x, z) = the snow as drawn.
import { Mesh, Scene, Camera, BufferGeometry, BufferAttribute, RawShaderMaterial, GLSL3, NoBlending, CustomBlending, MaxEquation, OneFactor, WebGLRenderTarget, DataTexture, RGBAFormat, RedFormat, RGFormat, FloatType, HalfFloatType, UnsignedByteType,
  NearestFilter, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping } from 'three';
import { ORD, rng, fix } from '../ocean/core.js';
import { ground, PEAK } from './site.js';
import { SUN_AZ, CLOUD, GLSL_SEA } from './air.js';
import { offWay } from '../ocean/path.js';
import { ball } from '../ocean/mesh.js';

const RAD = Math.PI / 180, TAU = Math.PI * 2, cl = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const NC = 640, NS = 16, NR = 38, RM = 30, RF = 2300, R1 = 62000, LR = Math.log(R1 / RM), RP = 60, LP = Math.log(R1 / RP), KW = .4, TH0 = PEAK.az * RAD; // far land: columns, sectors, rows, radii (height chart, first row, last row, first sample of the profile)
const DEEP = -980; // below this the clouds hide everything
const TW = 3072, TH = 448, MW = 2048, MH = 1280, R0 = 32;
const MC = 256, MR = 40, MS = 8, MZ = 4, M0 = 33, M1 = 2560, LM = Math.log(M1 / M0), XW = 1536, XH = 640; // middle land: columns, rings, sectors, centre, radii, size of its maps
const colAz = (c) => { const x = c / NC * TAU; return TH0 + x - KW * Math.sin(x); };

// ---- the ridges. Each peak is drawn in its own frame: metres to the right as the viewer sees it, metres towards the viewer, metres above the eye
const SEG = []; let poly = 0; // ax az ah, bx bz bh, steep, flutes, rough
function peak(az, dist, steep, flute, rough, lines) {
  const s = Math.sin(az * RAD), c = Math.cos(az * RAD), W = (q) => [s * dist + c * q[0] - s * q[1], c * dist - s * q[0] - c * q[1], q[2]];
  for (const l of lines) for (let i = 0, n = poly++; i + 1 < l.length; i++) { const a = W(l[i]), b = W(l[i + 1]); SEG.push([...a, ...b, steep, flute, rough, n]); }
}
peak(PEAK.az, PEAK.dist, 1, 1, .8, [
  [[-4100, 0, -700], [-3000, 40, 480], [-2150, -30, 1230], [-1500, 0, 1760], [-1090, 20, 2330], [-640, -20, 2120], [-260, 10, 2480], [0, 0, PEAK.top], // from the left over the second summit and the saddle
    [240, 10, 2500], [640, -20, 2310], [980, 0, 1830], [1650, -30, 1500], [2350, 20, 760], [3200, 50, 60], [4300, 0, -950]], // down over the shoulder, then the long arm
  [[-1090, 20, 2330], [-1180, 420, 1700], [-1360, 1100, 900], [-1500, 2300, -500]],
  [[640, -20, 2310], [740, 380, 1780], [900, 1050, 980], [1050, 2300, -500]],
  [[-30, 520, 1960], [-90, 1000, 1290], [40, 1800, 300], [80, 2700, -600]], // a rib low on the great face
  [[1650, -30, 1500], [1850, 600, 850], [2150, 1500, -200]], [[-2150, -30, 1230], [-2350, 700, 550], [-2650, 1700, -500]],
  [[30, -260, 2500], [100, -900, 1850], [-300, -2600, 500]]]);
// a lesser giant: a long crest with shoulders and side summits, and ribs that come down towards the viewer
function giant(az, dist, top, seed, wide = 1, steep = 1) {
  const R = rng(seed), L = [[0, 0, top]], ribs = [];
  for (const s of [-1, 1]) { let x = 0, h = top, was = 0; for (let i = 0; i < 5 && h > -100; i++) { const dx = (420 + 460 * R()) * wide, k = i == 0 ? .75 + .6 * R() : was > .5 && R() < .55 ? -.32 + .4 * R() : .55 + .85 * R(); was = k; x += s * dx; h -= dx * k; L[s < 0 ? 'unshift' : 'push']([x, (R() - .5) * 60, h]); if (R() < .62 && ribs.length < 5) ribs.push([x, 0, h - 20]); } const h1 = Math.max(h, 0) + 900; L[s < 0 ? 'unshift' : 'push']([x + s * h1 * 1.1, 0, h - h1 * 1.1]); }
  peak(az, dist, steep, .9, .7 + .5 * R(), [L, ...[[60, 220 * wide, top - 330 * wide], ...ribs].map((r, i) => { const o = [r]; let [x, z, h] = r; const dr = (R() - .5) * .7; for (let k = 0; k < 2; k++) { const dz = (h + 700) * (k ? .62 : .32) + 150, sl = k ? .95 : 1.25; z += dz; x += dz * (dr + (R() - .5) * .3); h -= dz * sl; o.push([x, z, h]); } return o; })]);
}
giant(-60, 9500, 2950, 5, 1.1); giant(107, 10500, 2750, 9, 1.1); giant(32, 15500, 2350, 3, 1); giant(-101, 17000, 3450, 14, 1.5);
giant(141, 19000, 3000, 21, 1.6); giant(-148, 14000, 2650, 8, 1.3); giant(-33, 21000, 3350, 31, 1.7); giant(16, 27000, 3150, 12, 1.8);
peak(187, 3700, 1, 1, .9, [ // the mountain whose shoulder the viewer stands on
  [[0, 0, 1500], [-300, 350, 1010], [-250, 900, 560], [-60, 1600, 60], [150, 2500, -90], [120, 3300, -60], [0, 3700, -9]], [[0, 0, 1500], [600, -60, 1020], [1300, 60, 560], [2300, 250, -500]], [[0, 0, 1500], [-500, -100, 1160], [-900, 0, 1010], [-2000, 200, -200]], [[1300, 60, 560], [1150, 900, -100], [1200, 1900, -900]], [[-900, 0, 1010], [-1200, 800, 200], [-1500, 1700, -700]]]);

const at = (az, dist, x, z) => { const s = Math.sin(az * RAD), c = Math.cos(az * RAD); return [s * dist + c * x - s * z, c * dist - s * x - c * z]; };
const ICE = [[PEAK.az, PEAK.dist, -420, 560, 330, 95], [PEAK.az, PEAK.dist, 330, 820, 260, 80], [PEAK.az, PEAK.dist, -1750, 640, 300, 80], [PEAK.az, PEAK.dist, 1350, 520, 300, 85], [-60, 9500, 420, 700, 480, 120], [107, 10500, -500, 800, 480, 120], [187, 3700, -560, 420, 230, 60], [187, 3700, 420, 520, 230, 60]]
  .map((q) => { const p = at(...q); return `vec4(${p[0].toFixed(1)},${p[1].toFixed(1)},${q[4].toFixed(1)},${q[5].toFixed(1)})`; }).join();

// ---- shaders for baking
const HEAD = /*glsl*/`precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D tR,tG,tI,tM,tD,tH;uniform vec4 K;
out vec4 o;
float sat(float x){return clamp(x,0.,1.);}
float sm(float a,float b,float x){return smoothstep(a,b,x);}
const float TAU=6.2831853;
// value noise -1..1 with its slope
vec3 nd(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.);vec4 c=texelFetch(tR,ivec2(i)&255,0)*2.-1.;float k=c.x-c.y-c.z+c.w;
  return vec3(c.x+(c.y-c.x)*u.x+(c.z-c.x)*u.y+k*u.x*u.y,d*vec2(c.y-c.x+k*u.y,c.z-c.x+k*u.x));}
float ns(vec2 p){return nd(p).x;}
const mat2 RT=mat2(.8,.6,-.6,.8);
vec2 dirOf(float c){float x=c/${NC}.*TAU,a=${TH0.toFixed(6)}+x-${KW.toFixed(3)}*sin(x);return vec2(sin(a),cos(a));}
`;
const GROUND = /*glsl*/`
float drop(float d,float k){return d<=0.?0.:d<4.?k*d*d*.125:k*(d-2.);}
float site(vec2 p){float x=p.x,z=p.y,r=length(p),y=-1.65+(.10*sin(x*.52+1.3)*sin(z*.41)+.05*sin(x*1.13-z*.87)+.02*sin(x*2.9+z*2.3))*sm(.4,3.,r),l=-x-6.5;
  if(l>0.)y+=(l<5.?.055*l*l:.55*l-1.375)*sm(-14.,6.,z)-drop(l-13.,2.1);
  if(z<-5.)y+=.16*(-z-5.)-drop(-z-24.,.8);
  y-=drop(z-10.2-1.5*sin(x*.27+1.)-.7*sin(x*.71)-max(0.,-x-5.)*1.35,1.7);
  float q=x-10.5-1.3*sin(z*.31)-.5*sin(z*.83);if(q>0.)y-=drop(q,1.5)-1.38*(drop(q-5.,1.)-drop(q-11.,1.));
  return y;}
`;
const V_CRAG = GLSL_SEA + /*glsl*/`in vec4 T;out vec3 P,N;out vec4 t,f;flat out float e;
void main(){P=position;N=normal;t=T;e=asin(L_SUN.y)*57.2958;f=vec4(haze(.3*(sunAt(vec3(P.x,CLOUD_Y,P.z))*.55*sat(L_SUN.y*9.+.3)+ambient(vec3(0,.8,0))),P),(P.y-seaTop(P.xz,500.))/130.);gl_Position=proj(P);}`;
const F_CRG = /*glsl*/`in vec3 P,N;in vec4 t,f;flat in float e;
void main(){
  vec3 V=normalize(eyeP()-P),n=normalize(N);float d=length(P-eyeP());vec4 a=noid(P*vec3(1.,.8,1.),.013,d),b=noid(P*vec3(.35,1.7,.35)+a.r*9.,.031,d);
  n=normalize(n+(vec3(a.b,b.r,b.b)-.5)*1.1);
  float k=smoothstep(.40,.60,n.y+t.z*.25+(b.r-.5)*.5);
  vec3 c=mix(vec3(.045,.043,.046),vec3(.20,.17,.145),sat(b.r*.9+b.a*.5-t.z*.3-.2));
  gAO=t.y;gShadow=0.;gSun=smoothstep(-1.5,1.5,e-t.x);gWrap=.2*k;float m=sat(1.-f.w-(a.r-.5)*.7);m*=m*(3.-2.*m);
  o=vec4(mix(shade(mix(c,vec3(.86,.88,.92),k),P,n,V,0.,0.,vec3(0)),f.rgb,m),1);
}`;

// ---- the ground close by: old snow carved by the wind, with beds of tilted rock breaking through
const NW = 1024, NH = 1536, NA = [16, 22], NB = [.6, .52], NZ = 2.25, ZA = -5.6, ZB = 10.1, WA = -1.15; // its map: size, and the stretch that makes it finest along the way; ends of the way; wind
const QE = 50, QK = 42, QC = 2 * QE + 2 * QK, QR = 40, QN = 8, RN = 36; // its mesh: rings round the whole way, not round a point. Columns along each side, round each end, rings, sectors, width
const vec = (a) => `vec2(${a.map((x) => x.toFixed(4)).join()})`;
const NEARH = GROUND + /*glsl*/`
const vec2 WD=vec2(${Math.sin(WA).toFixed(5)},${Math.cos(WA).toFixed(5)});
vec2 h2(vec2 i){return texelFetch(tR,ivec2(i*vec2(37.,17.)+vec2(11.,i.x*3.))&255,0).rg;}
// one size of sastrugi: tongues of hard snow, their blunt steep nose to the wind, a long tail behind. w in tongue lengths and widths
float tongues(vec2 w,float soft){vec2 i=floor(w);float m=0.;
  for(int k=0;k<9;k++){vec2 j=i+vec2(k%3-1,k/3-1),h=h2(j),d=w-j-.5-(h-.5)*vec2(.9,.7);float a=d.x+.55,e=a-d.y*d.y*(2.2+3.*h.y);if(e>0.)m=max(m,sm(0.,.07+soft,e)*(1.-sm(.05,1.05,a))*(.35+.65*h.x));}
  return m;}
// height and how far the rock stands out of the snow (metres, below 0 under it)
vec2 near(vec2 p,float px){
  float g=site(p),r=length(p),e=.35;vec2 gr=vec2(site(p+vec2(e,0))-g,site(p+vec2(0,e))-g)/e;float sl=length(gr);
  vec2 w=vec2(dot(p,WD),dot(p,vec2(-WD.y,WD.x)));
  // sastrugi: long low ridges along the wind, blunt and undercut at the end that faces it
  float pt=sm(-.3,.4,ns(p*.21+3.)+.5*ns(p*.5)),s=0.;vec2 q=w+vec2(.45,.22)*vec2(ns(w*vec2(.5,1.1)+9.),ns(w*vec2(.4,.9)+20.))+vec2(.10,.05)*vec2(ns(w*3.1),ns(w*2.7+5.));
  s=.080*tongues(q*vec2(.40,1.15),px*1.2)*sat(.5/px*.5-.6)+.044*tongues(mat2(.98,.2,-.2,.98)*q*vec2(.95,2.5)+7.3,px*3.)*sat(.22/px*.5-.6)+.020*tongues(mat2(.98,-.17,.17,.98)*q*vec2(2.1,5.8)+3.1,px*7.)*sat(.10/px*.5-.6);
  float bed=.05*ns(w*vec2(.30,.75)+5.)+.05*ns(p*.33+8.),sn=g+.01+(s*(.15+.85*pt)+bed)*sm(.3,1.4,r)+.0014*sin(w.x*23.+3.*ns(w*1.4))*(1.-pt)*sat(.27/px*.5-.6);
  // steep snow is fluted down the fall line
  float fx=dot(p,vec2(-gr.y,gr.x))/max(sl,.1)+.5*ns(p*.45)+.12*ns(p*1.9);sn+=sm(.6,1.3,sl)*(.24*(1.-abs(sin(fx*1.35)))+.10*(1.-abs(sin(fx*3.3+1.)))*sat(1./px*.5-.5))*sat(2.3/px*.5-.5);
  // rock: thin beds standing on edge, each broken off at its own height
  vec2 c=mat2(.86,.51,-.51,.86)*p;float u=c.x/.42+.9*ns(c*vec2(.5,.35)+4.),k=floor(u),f=u-k,v=c.y/1.3+h2(vec2(k,3.)).x*7.+.3*ns(c*1.7),j=floor(v),fv=v-j;vec2 h=h2(vec2(k,j)),hn=h2(vec2(k+1.,floor(c.y/1.3+h2(vec2(k+1.,3.)).x*7.)));
  float bv=min(.05+px*4.,.6),t=mix(h.x,mix(h.x,hn.x,.5),sm(1.-bv,1.,f))-.35*sm(.06+bv,0.,min(fv,1.-fv))*h.y,edge=sm(.45,1.1,sl),roc=(.21*t+.10*f*(h.y-.35))*(1.-.92*edge)+.03*(.4-abs(ns(p*3.1)))+.016*(.4-abs(ns(p*7.3+4.)))*sat(.14/px*.5-.5);
  float o=ns(p/2.7+17.)+.55*ns(p/1.1+2.),led=ns(vec2(dot(c,vec2(.10,.04)),g*.62+.35*ns(p*.35)))+.5*ns(vec2(dot(c,vec2(.3,.1))+5.,g*1.7)),left=sm(8.,15.,-p.x)*sm(-9.,2.,p.y),b=-.23+.17*sm(.25,1.05,o)*(1.-edge)+.52*edge*sm(-.35,.55,led+.35*o+.25*sm(8.,14.,-p.x))*sm(-.05,.45,ns(p/5.5+70.)+.4*ns(p/2.1+30.)+.75*sm(8.,14.,-p.x))+left*(.55*sm(.0,.75,ns(p/5.2+47.)+.4*ns(p/1.7+6.)+.25*o)-.13);
  b-=.3*sm(2.6,1.5,r)+.3*sm(1.5,.6,length(p-vec2(-4.6,7.4)))+.9*sm(4.2,2.4,abs(p.x))*sm(7.,10.,p.y)*sm(24.,17.,p.y); // the lip in front of him is clean snow
  float path=abs(p.x+17.5+2.5*sin((p.y-4.)*.25));b-=.2*sm(1.1,.5,path)*step(0.,p.y);
  // on steep ground the beds come out as ledges one above the other
  float sw=fract(g*.72+.22*c.x+.3*ns(p*.5));roc+=b+edge*.42*(sw-1.25*sm(.72,1.,sw)*sw-.25);roc=mix(min(roc,.09+max(roc-.09,0.)*.25),roc,sm(12.,15.,r))+g; // close by it must agree with site.js, where things stand
  float m=roc-sn;return vec2(max(roc,sn)+.012*exp(-abs(m)*40.),m);}
vec2 unw(vec2 t){t=t*2.-1.;return ${vec(NA)}*t/(1.-${vec(NB)}*abs(t))+vec2(0,${NZ});}
vec2 wrp(vec2 p){p.y-=${NZ};return p/(${vec(NA)}+${vec(NB)}*abs(p))*.5+.5;}
`;
// the mountains: height at p, px = size of the smallest thing worth adding. gIce = blue ice, gRok = how rocky a part is
const MOUNT = NEARH + /*glsl*/`
float gIce,gRok,gFl,gNear=0.;
float fall(float d){return .55*d+1.9*d/(1.+d/900.);}
// far ranges: ridged noise whose slopes smooth out what lies on them, as erosion does
float ranges(vec2 p,float px){
  float s=0.,a=.5,l=6800.;vec2 q=p,d=vec2(0);q+=900.*vec2(ns(p/5200.+7.),ns(p/5200.+31.));
  for(int i=0;i<10;i++){float w=sat(l/px*.5-.8);if(w<=0.)break;vec3 n=nd(q/l+17.*float(i));float r=1.-abs(n.x)*1.5;s+=w*a*r*(i==0?1.:sat(.25+s*1.3))/(1.+dot(d,d)*.35);d+=n.yz*(n.x>0.?-1.:1.)*a;q=RT*q;d=RT*d;a*=.47;l*=.49;}
  return s;}
const vec4 IC[8]=vec4[8](${ICE});
float mount(vec2 p,float px){
  float R=length(p),b0=-1e5,b1=-1e5,S=0.,D=0.,fl=0.,ro=1.,id0=-1.,pd=1e6,ph=-1e5,pS=0.,pf=0.,pr=0.;gIce=0.;
  vec2 w=p+90.*vec2(ns(p/900.),ns(p/900.+40.))+26.*vec2(ns(p/260.+9.),ns(p/260.+70.))+9.*vec2(ns(p/90.+3.),ns(p/90.+20.));
  w=mix(p,w,sm(150.,900.,R));
  ivec2 c=ivec2(floor(vec2(fract(atan(p.x,p.y)/TAU)*256.,clamp(log(R/${R0}.)*16.8,0.,127.))));vec4 id;
  for(int i=0;i<16;i++){
    if((i&3)==0)id=texelFetch(tI,ivec2(c.x*4+(i>>2),c.y),0)*255.+.5;
    int k=int(id[i&3]);if(k==255)break;
    vec4 A=texelFetch(tG,ivec2(0,k),0),B=texelFetch(tG,ivec2(1,k),0),C=texelFetch(tG,ivec2(2,k),0),E=texelFetch(tG,ivec2(3,k),0);
    // each ridge line counts by its nearest point, the ridges among themselves by height
    if(C.y!=id0){if(ph>b0){b1=b0;b0=ph;S=pS;D=pd;fl=pf;ro=pr;}else b1=max(b1,ph);id0=C.y;pd=1e6;ph=-1e5;}
    vec2 e=B.xy-A.xy,q=w-A.xy;float L=length(e),t=sat(dot(q,e)/(L*L)),d=length(q-e*t);
    if(d<pd){pd=d;pf=B.w;pr=C.z;pS=C.w+t*L;ph=mix(mix(A.z,B.z,t),mix(E.x,E.y,t),.85*sm(80.,1000.,d))+28.*C.z*ns((A.xy+e*t)/210.)*sm(0.,300.,pS)-fall(d)*A.w;}
  }
  if(ph>b0){b1=b0;b0=ph;S=pS;D=pd;fl=pf;ro=pr;}else b1=max(b1,ph);
  // flutings run down the fall line: fine fins under the crest join into broad ribs lower down
  float h=b0;gFl=0.;
  if(b0>-1700.){
    float j=sm(0.,120.,b0-b1),x=S+60.*ns(p/420.+5.)+22.*ns(p/140.+15.),f1=1.-abs(sin(x*3.14159/88.+ns(vec2(x/300.,1.)))),f2=1.-abs(sin(x*3.14159/205.+1.5*ns(vec2(x/500.,7.)))),f3=1.-abs(sin(x*3.14159/520.+1.7*ns(vec2(x/900.,3.))));
    float hi=sm(-200.,900.,b0);
    gFl=j*fl*hi*sm(15.,140.,D)*(1.-sm(500.,1100.,D));
    h+=gFl*(30.*(f1-.4)*sat(88./px*.5-1.))+j*fl*sm(60.,420.,D)*(75.*(f2-.4)*(.4+.6*hi)*sat(205./px*.5-1.))+j*sm(200.,1100.,D)*120.*(f3-.4);
  }
  // rubble, gullies and cliffs of every size
  float am=1.,s=0.,l=760.,g0=0.,J=sm(20.,160.,b0-b1);vec2 q=p,d=vec2(0);
  for(int i=0;i<8;i++){float v=sat(l/px*.5-.8);if(v<=0.)break;vec3 n=nd(q/l+5.3*float(i));s+=v*am*(.62-abs(n.x)*1.4)/(1.+dot(d,d)*.12);d+=n.yz*(n.x>0.?-1.:1.)*am;q=RT*q;d=RT*d;am*=.5;l*=.49;}
  if(J>0.){q=vec2(S+40.*ns(p/300.+50.),D*.36);l=330.;am=1.;d=vec2(0);for(int i=0;i<6;i++){float v=sat(l/px*.5-.8);if(v<=0.)break;vec3 n=nd(q/l+3.7*float(i)+17.);g0+=v*am*(.5-abs(n.x)*1.5)/(1.+dot(d,d)*.1);d+=n.yz*(n.x>0.?-1.:1.)*am;q=mat2(.97,.12,-.24,.97)*q+3.*n.yz;am*=.52;l*=.5;}g0*=J*sm(0.,150.,D);}
  gRok=sat(.5+.9*ns(p/1300.+90.)+.5*ns(p/480.+60.))*ro;
  h+=(s*(32.+100.*gRok)+g0*(55.+75.*gRok))*sm(60.,420.,R);
  // beds of hard rock make steps
  float y=h+.20*p.x-.12*p.y+90.*ns(p/1100.+33.),st=sin(y*TAU/270.)+.4*sin(y*TAU/97.+1.);h-=st*17.*sat(gRok*1.5-.5)*(.6+.7*ns(p/430.+12.));
  // hanging glaciers: a shelf of ice that fills a hollow of the face and breaks off in a cliff
  if(R>2000.)for(int i=0;i<8;i++){vec4 c=IC[i];vec2 q=p-c.xy;if(dot(q,q)>c.z*c.z*2.5)continue;vec2 t=-normalize(c.xy);float U=dot(q,vec2(-t.y,t.x))/c.z,V=dot(q,t)/c.z-.22*ns(vec2(U*2.6,float(i)))-.10*ns(vec2(U*8.,float(i)+9.))+.55*U*U,b=sm(-1.1,-.1,V)*(1.-sm(0.,.07,V))*(1.-sm(.55,.95,abs(U)));h+=c.w*b;gIce=max(gIce,sm(-.06,.0,V)*(1.-sm(.05,.12,V))*(1.-sm(.6,.85,abs(U))));}
  // the land between
  float az=atan(p.x,p.y),tp=mix(-430.,R*tan(.0175*(2.9+1.2*sin(az*3.+2.)+.7*sin(az*7.)))*(1.-.0*R)*mix(1.,.06,sm(.75,.95,az)*(1.-sm(1.5,1.72,az))),sm(9000.,19000.,R)),g=ranges(p,px);
  g=-1500.+(tp+1500.)*g*1.12;
  float u=sat((h-g)/160.*.5+.5);h=mix(g,h,u)+160.*u*(1.-u)*.6;h-=300.*sm(260.,600.,R)*sm(2600.,1700.,R)*sm(-.1,.35,p.y/R); // ahead the ground lies deep under the clouds
  if(R<240.){vec2 n=near(p,px);gNear=n.y;h=mix(n.x,h,sm(45.,240.,R));}return h;}
vec2 polar(vec2 p){return vec2(atan(p.x,p.y)/TAU,log(length(p)/${RM}.)/${LR.toFixed(6)});}
float mh(vec2 p,float lod){vec2 h=textureLod(tM,polar(p),lod).rg;return h.x+h.y;} // coarse and fine part, so that half floats are exact enough
float rad(float c,float v){float i=floor(c),j=min(floor(v),${NR - 2}.),f=c-i,g=v-j;int a=int(i)%${NC},b=(a+1)%${NC},k=int(j);
  return mix(mix(texelFetch(tD,ivec2(a,k),0).r,texelFetch(tD,ivec2(b,k),0).r,f),mix(texelFetch(tD,ivec2(a,k+1),0).r,texelFetch(tD,ivec2(b,k+1),0).r,f),g);}
// place of a texel of the far maps, and of the middle ones
vec2 far(vec2 x){float c=mod(x.x/${TW}.*${NC}.,${NC}.);return dirOf(c)*rad(c,clamp((x.y-.5)/${TH - 1}.,0.,1.)*${NR - 1}.);}
vec2 mid(vec2 x){float c=x.x/${XW}.*${MC}.,v=clamp((x.y-.5)/${XH - 1}.,0.,1.)*${MR - 1}.,i=floor(c),j=min(floor(v),${MR - 2}.);vec2 a=vec2(i,i+1.)*${(TAU / MC).toFixed(7)};
  return mix(vec2(sin(a.x),cos(a.x)),vec2(sin(a.y),cos(a.y)),c-i)*mix(${M0}.*exp(j*${(LM / (MR - 1)).toFixed(6)}),${M0}.*exp((j+1.)*${(LM / (MR - 1)).toFixed(6)}),v-j)+vec2(0,${MZ});}
`;
const V_FULL = 'void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}';
const F_MAP = MOUNT + /*glsl*/`void main(){vec2 u=gl_FragCoord.xy/vec2(${MW},${MH});float r=${RM}.*exp(u.y*${LR.toFixed(6)}),a=u.x*TAU;float h=mount(vec2(sin(a),cos(a))*r,r*.0032),c=round(h/64.)*64.;o=vec4(c,h-c,0,1);}`;
const PROF = 640; // samples along each column when the rows are chosen; four to a texel
const F_PROF = MOUNT + /*glsl*/`void main(){vec2 d=dirOf(gl_FragCoord.x-.5);float k=floor(gl_FragCoord.y)*4.;vec4 v;for(int i=0;i<4;i++)v[i]=mh(d*${RP}.*exp((k+float(i)+.5)/${PROF}.*${LP.toFixed(6)}),0.);o=v;}`;
// the crags that stand out of the clouds ahead of the lip: a torn wall of rock, on a fine mesh of its own. p = metres to the right, metres towards the viewer
const CRAG = { az: 14, dist: 1700, nx: 76, nz: 38, dx: 11, dz: 11.5, line: [[-420, -40, -900], [-330, -20, -640], [-262, 0, -478], [-218, 8, -540], [-150, 0, -392], [-104, -6, -428], [-52, 4, -262], [0, 0, -196], [34, -4, -268], [88, 0, -300], [128, 6, -388], [186, 0, -372], [240, -10, -520], [330, 10, -590], [420, 20, -900]] };
const F_CRAG = MOUNT + /*glsl*/`
const vec3 CL[${CRAG.line.length}]=vec3[](${CRAG.line.map((a) => `vec3(${a.map((x) => x.toFixed(1)).join()})`).join()});
float crag(vec2 p,float px){
  vec2 q=p+26.*vec2(ns(p/95.),ns(p/95.+40.))+11.*vec2(ns(p/37.+9.),ns(p/37.+70.))+5.*vec2(ns(p/15.+3.),ns(p/15.+20.));float m=-1500.,S=0.,D=0.;
  for(int i=0;i<${CRAG.line.length - 1};i++){vec3 a=CL[i],b=CL[i+1];vec2 e=b.xy-a.xy,v=q-a.xy;float t=sat(dot(v,e)/dot(e,e)),d=length(v-e*t),h=mix(a.z,b.z,t)-1.75*d-50.*(1.-exp(-d/24.));if(h>m){m=h;S=a.x+t*(b.x-a.x);D=d;}}
  // buttresses run down from the crest, ledges run across, slightly tilted
  float j=sm(4.,50.,D),f=abs(fract(S/64.+.45*ns(vec2(S/120.,D/170.)))-.5)*2.,g=abs(fract(S/27.+.5*ns(vec2(S/60.,D/80.)+9.))-.5)*2.;m+=j*(34.*(f-.5)+13.*(g-.5));
  float y=(m+.22*p.x-.1*p.y+10.*ns(p/60.+3.))/30.,a=fract(y),b=fract(y*2.6+.4*ns(p/24.));m-=13.*(a-a*sm(.66,1.,a)-.33)+5.*(b-b*sm(.6,1.,b)-.3);
  return m+9.*ns(p/19.)+5.*(.4-abs(ns(p/9.+7.)));}
vec2 loc(vec2 p){const vec2 d=vec2(${Math.sin(CRAG.az * RAD).toFixed(5)},${Math.cos(CRAG.az * RAD).toFixed(5)});return vec2(dot(p,vec2(d.y,-d.x)),${CRAG.dist}.-dot(p,d));}
`;
const F_CPT = F_CRAG + /*glsl*/`void main(){vec2 p=(floor(gl_FragCoord.xy)*.5-vec2(${CRAG.nx / 2},${CRAG.nz / 2}))*vec2(${CRAG.dx},${CRAG.dz});o=vec4(crag(p,5.),0,0,1);}`;
const F_SHO = F_CRAG + /*glsl*/`void main(){vec2 u=gl_FragCoord.xy/vec2(1024.,512.);float r=${RM}.*exp(u.y*${LR.toFixed(6)}),a=u.x*TAU;vec2 p=vec2(sin(a),cos(a))*r;o=vec4((max(mh(p,1.),crag(loc(p),20.))-(${(CLOUD - 300).toFixed(1)}))/800.,0,0,1);}`;
const F_PTX = MOUNT + /*glsl*/`void main(){vec2 i=floor(gl_FragCoord.xy),p=mid(vec2(i.x*${(XW / MC).toFixed(4)},.5+i.y*${((XH - 1) / (MR - 1)).toFixed(6)}));o=vec4(mount(p,max(length(p)*.012,.8)),0,0,1);}`;
const F_PTS = MOUNT + /*glsl*/`void main(){ivec2 i=ivec2(gl_FragCoord.xy);float r=texelFetch(tD,i,0).r;o=vec4(mount(dirOf(float(i.x))*r,r*.004),0,0,1);}`;
// the rest is baked twice: for the far land and for the middle land. f = the function that places a texel, W H = size of the map
const F_HGT = (f) => MOUNT + /*glsl*/`void main(){vec2 p=${f}(gl_FragCoord.xy);o=vec4(mount(p,length(p)*.0021),gIce,gRok,gNear);}`;
// normal, open sky, then the angle at which the land towards the sun hides it
const F_NRM = (f, W, H) => MOUNT + /*glsl*/`
vec3 at(ivec2 i){vec2 x=vec2(i)+.5;vec2 p=${f}(x);return vec3(p.x,texelFetch(tH,ivec2((i.x+${W})%${W},clamp(i.y,0,${H - 1})),0).r,p.y);}
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy),e=ivec2(1,0);vec3 P=at(i),N=normalize(cross(at(i+e.yx)-at(i-e.yx),at(i+e.xy)-at(i-e.xy)));if(N.y<0.)N=-N;
  float R=length(P.xz),s=0.,b=min(R*.06,1.);
  for(int k=0;k<16;k++){float a=(float(k)+.5)*2.39996,q=R*.004+b*(k<8?90.:420.)*(.6+.4*fract(float(k)*.618)),g=mh(P.xz+q*vec2(sin(a),cos(a)),log2(1.+q*.25/(R*.004)))-P.y;g=max(g/q,0.);s+=g/sqrt(1.+g*g);}
  o=vec4(N.xz*.5+.5,1.-sat(s/16.)*.95,0);}`;
const F_HZ = (f, s0) => MOUNT + /*glsl*/`
void main(){
  vec2 p=${f}(gl_FragCoord.xy);float h=texelFetch(tH,ivec2(gl_FragCoord.xy),0).r,R=length(p),s=max(R*.004,${s0})*K.x,m=-1.;
  for(int i=0;i<14;i++){vec2 q=p+K.yz*s;float t=mh(q,max(0.,log2(s*.05/(length(q)*.0045))));m=max(m,(t-h-s*s*7.8e-8)/s);s*=K.w;}
  o=vec4(0,0,0,(atan(m)*57.2958+6.)/26.);}`;
// r = snow cover, kept as a slope through .5 so that its edge can be drawn sharp at any size; g = tone
const F_MAT = (f, W, H) => MOUNT + /*glsl*/`
void main(){
  vec2 p=${f}(gl_FragCoord.xy);vec4 H=texelFetch(tH,ivec2(gl_FragCoord.xy),0);float R=length(p),y=H.r;
  vec3 N;vec4 T=texelFetch(tM,ivec2(gl_FragCoord.xy),0);N.xz=T.xy*2.-1.;N.y=sqrt(max(0.,1.-dot(N.xz,N.xz)));
  ivec2 I=ivec2(gl_FragCoord.xy);float av=0.;for(int k=0;k<8;k++){float a=float(k)*.7854;ivec2 j=I+ivec2(round(vec2(cos(a),sin(a))*(k%2==0?2.:4.)));av+=texelFetch(tH,ivec2((j.x+${W})%${W},clamp(j.y,0,${H - 1})),0).r;}
  float cav=clamp((av*.125-y)/(R*.0035),-1.,1.); // hollows hold snow and shade, edges are blown bare
  float hi=sm(-900.,900.,y),lim=mix(.70,.39,hi)+.16*(H.b-.4)+.05*ns(p/170.)+.05*ns(p/60.+8.)-.13*cav-.10*(1.-sm(4000.,6000.,R));
  float q=(N.y+.10*(1.-T.z)-.03-lim)*4.+.5;q=max(R<120.?mix(.5-H.a*4.,q,sm(45.,110.,R)):q,H.g);float sn=sat(q);
  float b=y+.20*p.x-.12*p.y+90.*ns(p/1100.+33.);float tone=.5+.22*sin(b*TAU/270.+.6)+.13*sin(b*TAU/97.)+.12*sin(b*TAU/41.+ns(p/300.)*3.)+.15*ns(p/90.)-.32*cav;
  o=vec4(sn,mix(tone,H.g,sm(.4,.6,sn)),0,1);}`;

const V_FAR = GLSL_SEA + /*glsl*/`in vec2 T;out vec3 P;out vec2 t;out vec4 f;flat out float e;
// f = the mist that lies on the clouds and laps against the rock: its colour, and how thick it is here
void main(){P=position;t=T;e=asin(L_SUN.y)*57.2958;f=vec4(haze(.3*(sunAt(vec3(P.x,CLOUD_Y,P.z))*.55*sat(L_SUN.y*9.+.3)+ambient(vec3(0,.8,0))),P),(P.y-seaTop(P.xz,500.))/(110.+.012*length(P.xz)));gl_Position=proj(P);}`;
const F_FAR = /*glsl*/`in vec3 P;in vec2 t;in vec4 f;flat in float e;uniform sampler2D t1,t2;
void main(){
  if(f.w<-.22){o=vec4(f.rgb,1);return;} // under the clouds
  vec4 a=texture(t1,t);vec2 b=texture(t2,t).rg;vec3 N,V=normalize(eyeP()-P);N.xz=a.xy*2.-1.;
#if MID
  // fine relief from the noise volume, so that it is never stretched, however steep the wall
  float d=length(P-eyeP());vec4 n=noid(P*vec3(1.,.55,1.),.04,d);b.x+=(n.a-.5)*.5+(n.r-.5)*.5;b.y=sat(b.y+(n.a-.45)*.9+(n.b-.5)*.5);N.xz+=(n.rb-.5)*mix(.9,.25,sat(b.x));
#endif
  float w=clamp(fwidth(b.x)*.8,.05,.5),k=smoothstep(.5-w,.5+w,b.x);
  N.y=sqrt(max(.02,1.-dot(N.xz,N.xz)));N=normalize(N);
  gAO=a.z;gShadow=0.;gSun=smoothstep(-.32,.32,e-(a.w*26.-6.));gWrap=.22*k;gRim=.3;
  vec3 r=mix(vec3(.045,.044,.048),vec3(.195,.17,.15),b.y),s=mix(vec3(.86,.88,.92),vec3(.42,.62,.74),b.y);
  float m=sat(1.-f.w-(b.y-.5)*.35);m*=m*(3.-2.*m);o=vec4(mix(shade(mix(r,s,k),P,N,V,0.,0.,vec3(0)),f.rgb,m),1);
}`;

// heights are kept as the difference from the smooth plan, which half floats hold to a third of a millimetre
const F_NH = NEARH + /*glsl*/`void main(){vec2 s=vec2(${NW},${NH}),u=gl_FragCoord.xy/s,p=unw(u),q=unw(u+1./s);vec2 h=near(p,max(q.x-p.x,q.y-p.y));o=vec4(h.x-site(p),h.y,0,1);}`;
const F_NP = NEARH + /*glsl*/`void main(){vec4 q=texelFetch(tD,ivec2(gl_FragCoord.xy),0);o=vec4(near(q.xy,q.z),0,1);}`;
const F_NN = NEARH + /*glsl*/`
vec3 at(ivec2 i){vec2 p=unw((vec2(i)+.5)/vec2(${NW},${NH}));return vec3(p.x,site(p)+texelFetch(tH,clamp(i,ivec2(0),ivec2(${NW - 1},${NH - 1})),0).r,p.y);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy),e=ivec2(1,0);vec3 N=normalize(cross(at(i+e.yx)-at(i-e.yx),at(i+e.xy)-at(i-e.xy)));
  float s=0.,w=0.;for(int k=0;k<25;k++){vec2 j=vec2(k%5-2,k/5-2);float g=exp(-dot(j,j)*.8);s+=g*texelFetch(tM,clamp(i+ivec2(j),ivec2(0),ivec2(${NW - 1},${NH - 1})),0).r;w+=g;} // a little blur, or thin shadows break into beads
  o=vec4(N.xz*.5+.5,max((K.x+6.)/26.,s/w),.5+texelFetch(tH,i,0).g*5.*mix(.14,1.,sm(.3,.8,abs(N.y))));} // a gentler slope on steep ground, where one texel spans much height`;
// horizon towards the sun: every step looks at a height averaged over about its own length, which keeps the edges of the shadows whole
const F_NZ = NEARH + /*glsl*/`
void main(){vec2 u=gl_FragCoord.xy/vec2(${NW},${NH}),p=unw(u),r=(unw(u+1./vec2(${NW},${NH}))-p);float h=site(p)+texelFetch(tH,ivec2(gl_FragCoord.xy),0).r,s=K.x,m=-1.;
  for(int i=0;i<14;i++){vec2 q=p+K.yz*s,t=wrp(q);if(max(abs(t.x-.5),abs(t.y-.5))<.499){vec2 a=(unw(t+1./vec2(${NW},${NH}))-q);float g=site(q)+textureLod(tH,t,max(.8,log2(s*(K.w-1.)*.7/max(a.x,a.y)))).r;m=max(m,(g-h)/s);}s*=K.w;}
  o=vec4((atan(m-.012)*57.2958+6.)/26.);}`;
// two tiles of fine detail: wind crust with its grains, and rock with cracks, tones and lichen
const TILE = 512, NTILE = /*glsl*/`
float nt(vec2 p,float m){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 j=mod(i+1.,m);i=mod(i,m);
  #define G(a,b) texelFetch(tR,ivec2(a,b)+int(m),0).r
  return mix(mix(G(i.x,i.y),G(j.x,i.y),f.x),mix(G(i.x,j.y),G(j.x,j.y),f.x),f.y)*2.-1.;}
`;
const F_TS = NTILE + /*glsl*/`
float H(vec2 u){float s=0.;vec2 q=u+.012*vec2(nt(u*8.,8.),nt(u*8.+3.,8.));
  s+=.0040*(.5-abs(nt(q*vec2(8.,16.),16.)))+.0022*(.5-abs(nt(q*vec2(16.,32.),32.)));s+=.0009*nt(q*32.,32.)+.0011*nt(u*64.,64.)+.0009*nt(u*128.,128.);return s;}
void main(){vec2 u=gl_FragCoord.xy/${TILE}.;float e=1./${TILE}.,h=H(u);vec2 g=vec2(H(u+vec2(e,0))-h,H(u+vec2(0,e))-h)/(e*1.5);o=vec4(.5-g*.9,.5+h*70.,texelFetch(tR,ivec2(gl_FragCoord.xy)&255,0).r);}`;
const F_TR = NTILE + /*glsl*/`
float H(vec2 u){vec2 q=u+.03*vec2(nt(u*4.,4.),nt(u*4.+1.,4.));float a=.5-abs(nt(q*vec2(4,12),12.)),b=.5-abs(nt(q*vec2(12,24),24.)),c=nt(u*32.,32.),d=nt(u*64.,64.),e=nt(u*128.,128.);
  float k=1.-smoothstep(.0,.05,abs(nt(q*vec2(5,3),15.)));return .012*a+.006*b+.0022*c+.0016*d+.0009*e-.009*k;}
void main(){vec2 u=gl_FragCoord.xy/${TILE}.;float e=1./${TILE}.,h=H(u);vec2 g=vec2(H(u+vec2(e,0))-h,H(u+vec2(0,e))-h)/(e*1.9);
  float t=.5+.28*nt(u*vec2(3,16),48.)+.2*nt(u*8.,8.)+.25*nt(u*64.+.3,64.)+h*9.,l=smoothstep(.10,.32,nt(u*16.+.02*nt(u*64.,64.),16.)+.5*nt(u*5.,5.)-.15)*(.7+.3*nt(u*128.,128.));o=vec4(.5-g*.5,t,l);}`;
const V_NEAR = /*glsl*/`out vec3 P;flat out float e;void main(){P=position;e=asin(L_SUN.y)*57.2958;gl_Position=proj(P);}`;
const F_NEAR = /*glsl*/`in vec3 P;flat in float e;uniform sampler2D n1,ts,tr;uniform float Q;
void main(){
  vec3 V=eyeP()-P;float d=length(V),w=pix(d);V/=d;
  vec2 z0=vec2(P.x,P.z-${NZ});vec4 m=texture(n1,z0/(${vec(NA)}+${vec(NB)}*abs(z0))*.5+.5);vec2 q=vec2(dot(P.xz,vec2(${Math.sin(WA).toFixed(4)},${Math.cos(WA).toFixed(4)})),dot(P.xz,vec2(${(-Math.cos(WA)).toFixed(4)},${Math.sin(WA).toFixed(4)})));
  vec4 a=texture(ts,q*.667),b=vec4(.5),r;if(Q>.5&&d<6.)b=mix(b,textureLod(ts,mat2(.8,.6,-.6,.8)*q*3.1,log2(w*1587./clamp(V.y,.15,1.))),smoothstep(6.,3.5,d)); // grains, close by only
 vec2 u=m.xy*2.-1.,U=dot(u,u)<.52?P.xz:abs(u.x)>abs(u.y)?P.zy:P.xy;r=textureLod(tr,U*.53,log2(w*307.));
  float sp=smoothstep(.30,.62,dot(u,u)),k=smoothstep(.5-.04-w*2.,.5+.04+w*2.,m.a+(r.z-.5)*mix(.22,.55,sp)+(r.x-.5)*.3*sp);
  vec2 f=a.xy+b.xy*.7-.85;vec3 N;N.xz=m.xy*2.-1.;
  // snow detail lies in the wind's axes
  f=vec2(${Math.sin(WA).toFixed(4)},${Math.cos(WA).toFixed(4)})*f.x+vec2(${(-Math.cos(WA)).toFixed(4)},${Math.sin(WA).toFixed(4)})*f.y;
  N.xz+=mix(f*mix(.35,.8,r.z),(r.xy-.5)*2.4,k);N.y=sqrt(max(.04,1.-dot(N.xz,N.xz)));N=normalize(N);
  vec3 sn=vec3(.86,.88,.92)*(.90+.10*a.z+.06*(b.z-.5))*mix(vec3(1),vec3(.66,.73,.80),sp*(.35+.65*smoothstep(.35,.65,r.z))),rk=mix(vec3(.045,.044,.049),vec3(.165,.152,.145),r.z)*(.6+.75*sq(1.-abs(fract(dot(P,vec3(1.3,1.1,.8))+r.z*1.7)*2.-1.)));
  rk=mix(rk,mix(vec3(.42,.27,.07),vec3(.30,.33,.20),smoothstep(.4,.6,a.w)),r.a*.4*smoothstep(.6,.95,N.y));
  float hz=m.b*26.-6.;gSun=smoothstep(-.4,.4,e-hz);gAO=1.-.5*sat((hz-1.)/19.)*k-.35*sat((hz-1.)/19.);gWrap=.18*(1.-k);
  vec3 em=vec3(0);
  // ice crystals that happen to mirror the sun: one per cell, the cells grow with distance so that they never flicker
  float sz=exp2(ceil(log2(max(w*2.2,.004)))),z=fract(-log2(max(w*2.2,.004)));
  if(k<.5&&d<14.&&gSun>.01){vec2 g=P.xz/sz,i=floor(g);vec3 h=h31(dot(mod(i,4096.),vec2(1.,317.)));vec3 n=normalize(N+(h-.5)*1.1);float s=pow(max(dot(n,normalize(L_SUN+V)),0.),500.)*smoothstep(.45,.15,length(g-i-.5));em=sunAt(P)*s*2.2*smoothstep(14.,5.,d)*(1.-k);}
  gLift=0.;o=vec4(shade(mix(sn,rk,k),P,N,V,mix(.28,.12,k),0.,vec3(0))+em*gLit,1);
}`;
// loose stones: rough-hewn blocks, snow on top
const V_ROCK = /*glsl*/`in vec4 T;out vec3 P,N;out vec4 t;flat out float e;void main(){P=position;N=normal;t=T;e=L_SUN.y;gl_Position=proj(P);}`;
const F_ROCK = /*glsl*/`in vec3 P,N;in vec4 t;flat in float e;uniform sampler2D tr;
void main(){vec3 V=normalize(eyeP()-P),n=normalize(N);vec4 r=texture(tr,(P.xz+P.y*vec2(.8,.6))*.6+t.x*7.);n=normalize(n+vec3(r.x-.5,0,r.y-.5)*2.2);
  float k=smoothstep(.62,.74,n.y*.9+(r.z-.5)*.3+t.z*.25);vec3 c=mix(vec3(.06,.058,.062),vec3(.23,.21,.20),r.z)*(.75+.5*t.x);c=mix(c,mix(vec3(.45,.27,.06),vec3(.30,.33,.20),t.x),r.a*.42*smoothstep(.0,.6,n.y));
  gAO=t.y;gWrap=.15*k;o=vec4(shade(mix(c,vec3(.86,.88,.92),k),P,n,V,.12,0.,vec3(0)),1);}`;
function stones(R, st, most) { // place them where the wind keeps the ground bare: round the lip, on the crest, a few in the field
  const { p, N, T } = st;
  for (let tries = 0; st.i < most && tries < 900; tries++) {
    const zone = R(); let x, z, r = .05 + .16 * R() * R();
    if (zone < .34) { x = -20.6 - 2.2 * R(); z = 3 + 27 * R(); r = .25 + .5 * R(); } else if (zone < .60) { x = -9 + 21 * R(); z = 10.4 + 2.4 * R() + Math.max(0, -x - 5) * 1.35; r = .10 + .38 * R() * R(); } else if (zone < .72) { x = 10.6 + 1.6 * R(); z = -9 + 18 * R(); r = .10 + .32 * R() * R(); } else if (zone < .82) { x = -14 + 30 * R(); z = -14 - 9 * R(); r = .2 + .6 * R() * R(); } else { const a = R() * TAU, d = 2.6 + 7 * R(); x = Math.sin(a) * d; z = Math.cos(a) * d; }
    if (Math.hypot(x + 4.6, z - 7.4) < 1.7 || Math.hypot(x - 5.6, z - 5.2) < .7 || Math.hypot(x + 7.2, z + 3.4) < .7 || offWay(4, x, z) < .62 + r * 1.35) continue; st.i++;
    const cut = []; for (let k = 0; k < 9; k++) { const a = R() * TAU, y = R() * 2 - 1, s = Math.sqrt(1 - y * y); cut.push([s * Math.cos(a), y, s * Math.sin(a), (.46 + .5 * R())]); }
    const b = ball({ sub: r > .08 ? 1 : 0, disp: (X, Y, Z) => { let m = 1.05; for (const c of cut) { const d = X * c[0] + Y * c[1] + Z * c[2]; if (d > .05) m = Math.min(m, c[3] / d); } return m; } }), sx = r * (.8 + .7 * R()), sy = r * (.55 + .5 * R()), sz = r * (.8 + .7 * R()), a = R() * TAU, C = Math.cos(a), S = Math.sin(a), tx = (R() - .5) * .7, g = ground(x, z), id = R(), q = new Float32Array(b.p.length);
    for (let k = 0; k < q.length; k += 3) { const X = b.p[k] * sx, Y = b.p[k + 1] * sy + X * tx, Z = b.p[k + 2] * sz; q[k] = x + X * C + Z * S; q[k + 1] = g + sy * .2 + Y; q[k + 2] = z - X * S + Z * C; }
    if (Math.hypot(ground(x + .4, z) - ground(x - .4, z), ground(x, z + .4) - ground(x, z - .4)) < .8) for (let k = 0; k < b.i.length; k += 3) { const v = [b.i[k] * 3, b.i[k + 1] * 3, b.i[k + 2] * 3], [A, B, D] = v, ux = q[B] - q[A], uy = q[B + 1] - q[A + 1], uz = q[B + 2] - q[A + 2], wx = q[D] - q[A], wy = q[D + 1] - q[A + 1], wz = q[D + 2] - q[A + 2]; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = 1 / (Math.hypot(nx, ny, nz) || 1);
      if (Math.max(q[A + 1], q[B + 1], q[D + 1]) < g - .12 - r * .3) continue; for (const o of v) { p.push(q[o], q[o + 1], q[o + 2]); N.push(nx * l, ny * l, nz * l); T.push(id, .35 + .65 * sm(-.05, sy * .9, q[o + 1] - g), r > .3 ? .5 : 0, 0); } }
  }
  if (most < 62) return; const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('T', new BufferAttribute(new Float32Array(T), 4)); const I = new Uint16Array(p.length / 3); for (let k = 0; k < I.length; k++) I[k] = k; g.setIndex(new BufferAttribute(I, 1)); return g;
}

// a piece of land is out of sight when all its corners lie beyond one edge of the view (both seen from above)
const hull = (p) => new Float32Array(p.flat());
function inWedge(a, c, x0, z0, x1, z1) { let l = 0, r = 0; for (let i = 0; i < a.length; i += 2) { const x = a[i] - c[0], z = a[i + 1] - c[2]; if (x * z0 - z * x0 > -.3) l = 1; if (z * x1 - x * z1 > -.3) r = 1; if (l && r) return true; } return false; }

export function create(ctx) {
  const rr = ctx.rr, objects = [], jobs = []; ctx.ground = ground;
  const cam = new Camera(), sc = new Scene(), tri = new BufferGeometry(); tri.setDrawRange(0, 3); sc.matrixAutoUpdate = sc.matrixWorldAutoUpdate = cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  const q0 = fix(new Mesh(tri, null), 0); sc.children.push(q0);
  const tex = (data, w, h, format, type) => { const t = new DataTexture(data, w, h, format, type); t.needsUpdate = true; return t; };
  const target = (w, h, format, type, mip) => { const t = new WebGLRenderTarget(w, h, { format, type, depthBuffer: false, generateMipmaps: !!mip, minFilter: mip ? LinearMipmapLinearFilter : NearestFilter, magFilter: mip ? LinearFilter : NearestFilter }); t.texture.mipmapsAutoUpdate = false; t.texture.wrapS = RepeatWrapping; t.texture.wrapT = ClampToEdgeWrapping; return t; };
  const u = { tR: { value: null }, tG: { value: null }, tI: { value: null }, tM: { value: null }, tD: { value: null }, tH: { value: null } };
  const pass = (fs, over, max) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: V_FULL, fragmentShader: HEAD + fs, uniforms: { ...u, K: { value: new Float32Array(4) }, ...over }, depthTest: false, depthWrite: false, transparent: !!max, blending: max ? CustomBlending : NoBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor });
  const draw = (m, t, x, y, w, h) => { t.viewport.set(x, y, w, h); t.scissor.set(x, y, w, h); t.scissorTest = true; rr.setRenderTarget(t); q0.material = m; rr.render(sc, cam); rr.setRenderTarget(null); };
  // heavy = keeps the graphics chip busy: the loader does one of these a frame. fetch reads a picture back without making the page wait for it
  const gpu = (f) => { f.heavy = 1; jobs.push(f); }, fetch = (t, w, h, use) => { let b, ok = 0; gpu(() => { b = new Float32Array(w * h * 4); rr.readRenderTargetPixelsAsync(t(), 0, 0, w, h, b).then(() => { ok = 1; }, () => { ok = 2; }); }); jobs.push(() => { if (!ok) return false; if (ok > 1) rr.readRenderTargetPixels(t(), 0, 0, w, h, b); t().dispose(); use(b); }); };
  const tiles = (get, t, nx, ny, W, H, pre) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) gpu(() => { if (pre) pre(); const last = i == nx - 1 && j == ny - 1; if (last && t().texture.generateMipmaps) t().texture.mipmapsAutoUpdate = true; draw(get(), t(), i * W / nx, j * H / ny, W / nx, H / ny); t().texture.mipmapsAutoUpdate = false; }); };
  let M, D, HT, T1, T2, prof, edge = -2, mats = {}; const rows = new Float32Array(NC * NR);
  const NG = SEG.length, lines = []; let G = new Float32Array(NG * 16), CI = new Uint8Array(1024 * 128 * 4).fill(255);
  jobs.push(() => { // random numbers, and the ridges as a texture
    const R = rng(77), v = new Uint8Array(65536), d = new Uint8Array(262144); for (let i = 0; i < 65536; i++) v[i] = R() * 256; for (let i = 0; i < 65536; i++) { const x = i & 255, y = i >> 8, X = x + 1 & 255, Y = (y + 1 & 255) << 8; d[i * 4] = v[i]; d[i * 4 + 1] = v[y << 8 | X]; d[i * 4 + 2] = v[Y | x]; d[i * 4 + 3] = v[Y | X]; }
    u.tR.value = tex(d, 256, 256, RGBAFormat, UnsignedByteType);
  });
  jobs.push(() => {
    let run = 0, l = null; SEG.forEach((s, i) => { const L = Math.hypot(s[3] - s[0], s[4] - s[1]); if (!l || l.id != s[9]) { run = 0; lines.push(l = { id: s[9], a: i, b: i, x: 0, z: 0, r: 0, top: -1e5, k: s[6] }); } l.b = i + 1; l.top = Math.max(l.top, s[2], s[5]); G.set([s[0], s[1], s[2], s[6], s[3], s[4], s[5], s[7], 0, s[9], s[8], run], i * 16); s[10] = run; s[11] = L; run += L; });
    for (const l of lines) { const A = SEG[l.a], B = SEG[l.b - 1]; l.x = (A[0] + B[3]) / 2; l.z = (A[1] + B[4]) / 2; for (let i = l.a; i < l.b; i++) l.r = Math.max(l.r, Math.hypot(SEG[i][0] - l.x, SEG[i][1] - l.z), Math.hypot(SEG[i][3] - l.x, SEG[i][4] - l.z));
      // the crest as the lower slopes know it: blurred, so that a summit does not run down the wall as a wedge
      const crest = (x) => { let i = l.a; while (i < l.b - 1 && x > SEG[i][10] + SEG[i][11]) i++; const s = SEG[i]; return s[2] + (s[5] - s[2]) * cl((x - s[10]) / s[11], 0, 1.3); };
      for (let i = l.a; i < l.b; i++) for (const e of [0, 1]) { const x = SEG[i][10] + e * SEG[i][11]; let a = 0, w = 0; for (let j = -6; j <= 6; j++) { const q = Math.exp(-j * j / 9); a += q * crest(x + j * 130); w += q; } G[i * 16 + 12 + e] = a / w; } }
    u.tG.value = tex(G, 4, NG, RGBAFormat, FloatType);
  });
  // which ridges matter where: a chart in angle and distance, at most 16 of them in a cell
  const S = (x) => .55 * x + 1.9 * x / (1 + x / 900), dd = new Float32Array(NG), near4 = new Float32Array(1024);
  for (let y0 = 0; y0 < 128; y0 += 4) jobs.push(() => { for (let y = y0; y < y0 + 4; y++) for (let x = 0; x < 256; x++) {
    const r = R0 * Math.exp((y + .5) / 16.8), a = (x + .5) / 256 * TAU, px = Math.sin(a) * r, pz = Math.cos(a) * r, reach = r * .0333 + (r > 150 ? 85 : 20); let best = -1700, top = -1e5, n = 0;
    for (let q = 0; q < lines.length; q++) { const l = lines[q], o = q * 4, far = Math.max(0, Math.sqrt((px - l.x) * (px - l.x) + (pz - l.z) * (pz - l.z)) - l.r - reach); near4[o] = 1e9; if (l.top - S(far) * l.k < -1700) continue;
      for (let k = l.a, m = l.a * 16; k < l.b; k++, m += 16) { const ex = G[m + 4] - G[m], ez = G[m + 5] - G[m + 1], qx = px - G[m], qz = pz - G[m + 1], L2 = ex * ex + ez * ez, t = cl((qx * ex + qz * ez) / L2, 0, 1), d = dd[k] = Math.sqrt((qx - ex * t) * (qx - ex * t) + (qz - ez * t) * (qz - ez * t));
        if (d < near4[o]) { const h0 = G[m + 2], h1 = G[m + 6], H = h0 + (h1 - h0) * t, dh = Math.abs(h1 - h0) * Math.min(1, reach / Math.sqrt(L2)); near4[o] = d; near4[o + 1] = H - S(d) * l.k; near4[o + 2] = Math.min(H + dh, Math.max(h0, h1)) - S(Math.max(0, d - reach)) * l.k; near4[o + 3] = Math.max(H - dh, Math.min(h0, h1)) - S(d + reach) * l.k; } }
      best = Math.max(best, near4[o + 3] - 100); top = Math.max(top, near4[o + 1]); }
    let K = null; const at = (y * 1024 + x * 4) * 4;
    for (let q = 0; q < lines.length; q++) { const l = lines[q], o = q * 4; if (near4[o] > 1e8 || near4[o + 2] <= best) continue; for (let k = l.a; k < l.b; k++) if (dd[k] < near4[o] + reach * 2) { (K = K || []).push([k, (dd[k] - near4[o]) * 1.2 + top - near4[o + 1]]); n++; } }
    if (n > 16) { K.sort((a, b) => a[1] - b[1]); K.length = 16; K.sort((a, b) => a[0] - b[0]); } if (K) for (let i = 0; i < K.length; i++) CI[at + i] = K[i][0];
  } });
  jobs.push(() => { u.tI.value = tex(CI, 1024, 128, RGBAFormat, UnsignedByteType); M = target(MW, MH, RGFormat, HalfFloatType, true); mats.map = pass(F_MAP); mats.prof = pass(F_PROF); mats.pts = pass(F_PTS); mats.hgt = pass(F_HGT('far')); mats.xhgt = pass(F_HGT('mid')); });
  tiles(() => mats.map, () => M, 16, 5, MW, MH);
  let pr = new Float32Array(NC * PROF), W = new Float32Array(NC * PROF);
  gpu(() => { u.tM.value = M.texture; prof = target(NC, PROF / 4, RGBAFormat, FloatType); draw(mats.prof, prof, 0, 0, NC, PROF / 4); });
  fetch(() => prof, NC, PROF / 4, (b) => { for (let c = 0; c < NC; c++) for (let k = 0; k < PROF; k++) pr[c * PROF + k] = b[((k >> 2) * NC + c) * 4 + (k & 3)]; });
  const rk = (k) => RP * Math.exp((k + .5) / PROF * LP);
  for (let c0 = 0; c0 < NC; c0 += 80) jobs.push(() => { // how much of the picture every stretch of a column fills
    for (let c = c0; c < c0 + 80; c++) { let top = -.27, s = 0; const o = c * PROF;
      for (let k = 1; k < PROF; k++) { const h = pr[o + k], a = Math.atan2(h, rk(k)), up = Math.max(0, a - top); W[o + k] = (h > -720 ? 1 : .1) * Math.min(up, .02) + (up > 0 ? .0006 : .00012) + (top > a && pr[o + k - 1] / rk(k - 1) >= Math.tan(top) - 1e-5 && pr[o + k - 1] > -720 ? .010 : 0); top = Math.max(top, a); }
      for (let k = 0; k < PROF; k++) { if (rk(k) < RF * 1.07) W[o + k] = 0; s += W[o + k]; } for (let k = 0; k < PROF; k++) W[o + k] /= s; }
  });
  for (let n = 0; n < 4; n++) jobs.push(() => { const t = new Float32Array(NC); for (let k = (n & 1) * PROF / 2; k < ((n & 1) + 1) * PROF / 2; k++) { let s = 0; for (let c = 0; c < NC; c++) t[c] = W[c * PROF + k]; for (let j = -5; j < 4; j++) s += t[(j + NC) % NC]; for (let c = 0; c < NC; c++) { s += t[(c + 4) % NC] - t[(c + NC - 5) % NC]; W[c * PROF + k] = Math.max(s, 0) / 9; } } });
  for (let c0 = 0; c0 < NC; c0 += 80) jobs.push(() => {
    const N = NR - 1; for (let c = c0; c < c0 + 80; c++) { const o = c * PROF; let k = 0, s = W[o]; for (let j = 0; j < N; j++) { const want = Math.max(j / (N - 1) * .9999, 1e-6); while (s < want && k < PROF - 1) s += W[o + ++k]; rows[(1 + j) * NC + c] = rk(k + (W[o + k] > 0 ? cl(1 - (s - want) / W[o + k], 0, 1) - 1 : 0)); }
      rows[c] = RF;
      // rows next to a skyline move onto it
      let top = -1; for (let j = 2; j < NR - 1; j++) { const g = (r) => Math.log(r / RP) / LP * PROF - .5, r = rows[j * NC + c], a = Math.ceil(g((rows[(j - 1) * NC + c] + r) / 2)), b = Math.floor(g((r + rows[(j + 1) * NC + c]) / 2)); let best = -9, at = 0; for (let k = Math.max(a, 0); k <= b; k++) { const e = pr[o + k] / rk(k); if (e > best) { best = e; at = k; } } if (at > a && at < b && best > top) rows[j * NC + c] = rk(at); top = Math.max(top, best); }
      // behind a skyline one row goes to where the land comes into sight again, so that nothing hidden is stretched over the picture
      top = -1; let k0 = 0; while (rk(k0) < RF * 1.08) top = Math.max(top, pr[o + k0] / rk(k0++)); for (let k = k0, j = 2; k < PROF - 1; k++) { const e = pr[o + k] / rk(k); if (e > top) { top = e; if (pr[o + k + 1] / rk(k + 1) < e) { let m = k + 1; while (m < PROF && pr[o + m] / rk(m) < e) m++; if (m < PROF - 2 && m > k + 2) { while (j < NR - 2 && rows[(j + 1) * NC + c] < rk(m)) j++; if (rows[j * NC + c] > rk(k) * 1.0005) rows[j * NC + c] = rk(m) * .9995; else if (j < NR - 2 && rows[(j + 2) * NC + c] > rk(m)) rows[(j + 1) * NC + c] = rk(m) * .9995; } k = m - 1; } } }
    }
  });
  gpu(() => {
    const c = Math.round((SUN_AZ * RAD - TH0 + KW * Math.sin(SUN_AZ * RAD - TH0)) / TAU * NC), o = c * PROF; for (let k = 0; k < PROF; k++) edge = Math.max(edge, Math.atan2(pr[o + k], rk(k)) / RAD); // where the sun comes up, about
    D = u.tD.value = tex(rows, NC, NR, RedFormat, FloatType); prof = target(NC, NR, RGBAFormat, FloatType); draw(mats.pts, prof, 0, 0, NC, NR);
  });
  const geos = [], later = [], mid = new Float32Array(NS * 2); let lite = ctx.quality < .5 ? 1 : 0; for (let s = 0; s < NS; s++) { const a = colAz(s * NC / NS), b = colAz((s + 1) * NC / NS); mid[s * 2] = (a + b) / 2; mid[s * 2 + 1] = (b - a) / 2; const m = ctx.mesh(ctx.empty(), (mats.far = mats.far || ctx.mat({ vs: V_FAR, fs: F_FAR, defs: '#define MID 0', uniforms: { ...ctx.water.sea, t1: { value: null }, t2: { value: null } } })), ORD.SOLID + 2); objects.push(m); }
  fetch(() => prof, NC, NR, (b) => {
    const w = NC + 1, P = new Float32Array(w * NR * 3), T = new Float32Array(w * NR * 2);
    for (let j = 0; j < NR; j++) for (let c = 0; c <= NC; c++) { const k = j * NC + c % NC, r = rows[k], a = colAz(c), o = j * w + c; P[o * 3] = Math.sin(a) * r; P[o * 3 + 1] = b[k * 4] - (j ? 0 : 45); P[o * 3 + 2] = Math.cos(a) * r; T[o * 2] = c / NC; T[o * 2 + 1] = (j / (NR - 1) * (TH - 1) + .5) / TH; }
    const pa = new BufferAttribute(P, 3), ta = new BufferAttribute(T, 2), n = NC / NS;
    later.push(pa, ta, w, n);
    HT = target(TW, TH, RGBAFormat, FloatType);
  });
  for (let s0 = 0; s0 < NS; s0 += 4) jobs.push(() => { const [pa, ta, w, n] = later; for (let s = s0; s < s0 + 4; s++) { geos.push([1, 2].map((e) => { const I = new Uint16Array(n / e * (NR - 1) * 6); let k = 0; for (let j = 0; j < NR - 1; j++) for (let i = 0; i < n; i += e) { const v = j * w + s * n + i; I[k++] = v; I[k++] = v + w; I[k++] = v + e; I[k++] = v + e; I[k++] = v + w; I[k++] = v + w + e; }
      const g = new BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('T', ta); g.setIndex(new BufferAttribute(I, 1)); g.boundingSphere = objects[s].geometry.boundingSphere; return g; })); objects[s].geometry = geos[s][lite]; }
  });
  const relief = (hgt, f, W, H, s0, F, use) => { let A, B; // height, normal and open sky, horizon, snow and rock of the far or the middle land
    tiles(() => mats[hgt], () => HT, W / 192, 2, W, H);
    jobs.push(() => { u.tH.value = HT.texture; A = target(W, H, RGBAFormat, UnsignedByteType, true); B = target(W, H, RGFormat, UnsignedByteType, true); mats.nrm = pass(F_NRM(f, W, H)); mats.hz = pass(F_HZ(f, s0), null, true); mats.mat = pass(F_MAT(f, W, H)); mats.mat.uniforms.tM = { value: A.texture }; });
    const n = W / 384, m = H > 500 ? 3 : 2; tiles(() => mats.nrm, () => A, n, m, W, H);
    for (let k = 0; k < (F > 1.18 ? 4 : 3); k++) tiles(() => mats.hz, () => A, n, m, W, H, () => { const K = mats.hz.uniforms.K.value; K[0] = Math.pow(F, 14 * k); K[1] = Math.sin(SUN_AZ * RAD); K[2] = Math.cos(SUN_AZ * RAD); K[3] = F; });
    tiles(() => mats.mat, () => B, n, m, W, H); jobs.push(() => { use(A.texture, B.texture); HT.dispose(); for (const k of ['nrm', 'hz', 'mat']) mats[k].dispose(); });
  };
  // how high the land stands about the clouds, for the shore of the sea: 0..1 = 300 m below to 500 m above their level
  const shore = ctx.shore = { value: null, k: [RM, LR] }; gpu(() => { mats.sho = pass(F_SHO); const t = target(1024, 512, RedFormat, UnsignedByteType); t.texture.minFilter = t.texture.magFilter = LinearFilter; draw(mats.sho, t, 0, 0, 1024, 512); shore.value = t.texture; });
  relief('hgt', 'far', TW, TH, '12.', 1.17, (a, b) => { const x = mats.far.uniforms; x.t1.value = a; x.t2.value = b; });
  // ---- the middle land, from the edge of the ground close by to where the far land takes over: even rings, so nothing is left out wherever the viewer stands
  const midAt = (c, j) => { const r = M0 * Math.exp(j * LM / (MR - 1)), a = c / MC * TAU; return [Math.sin(a) * r, Math.cos(a) * r + MZ]; }, away = (x, z) => Math.hypot(x, z - cl(z, ZA, ZB));
  mats.mid = ctx.mat({ vs: V_FAR, fs: F_FAR, defs: '#define MID 1', uniforms: { ...ctx.water.sea, t1: { value: null }, t2: { value: null } } }); const land = []; for (let s = 0; s < MS; s++) { const m = ctx.mesh(ctx.empty(), mats.mid, ORD.SOLID + 2); land.push(m); objects.push(m); m.userData.at = hull([0, .5, 1].flatMap((f) => [0, MR - 1].map((j) => midAt((s + f) * MC / MS, j).map((x, i) => (i ? (x - MZ) * (j ? 1.1 : 1) + MZ : x * (j ? 1.1 : 1)))))); }
  gpu(() => { HT = target(XW, XH, RGBAFormat, FloatType); });
  relief('xhgt', 'mid', XW, XH, '.3', 1.2, (a, b) => { const x = mats.mid.uniforms; x.t1.value = a; x.t2.value = b; });
  gpu(() => { mats.xpts = pass(F_PTX); prof = target(MC, MR, RGBAFormat, FloatType); draw(mats.xpts, prof, 0, 0, MC, MR); });
  fetch(() => prof, MC, MR, (b) => {
    const w = MC + 1, P = new Float32Array(w * MR * 3), T = new Float32Array(w * MR * 2), n = MC / MS;
    for (let j = 0; j < MR; j++) for (let c = 0; c <= MC; c++) { const o = j * w + c, [x, z] = midAt(c, j), h = b[(j * MC + c % MC) * 4]; P[o * 3] = x; P[o * 3 + 1] = h - 1.6 * (1 - sm(RN - 2.5, RN + 1, away(x, z))); P[o * 3 + 2] = z; T[o * 2] = c / MC; T[o * 2 + 1] = (j / (MR - 1) * (XH - 1) + .5) / XH; }
    const pa = new BufferAttribute(P, 3), ta = new BufferAttribute(T, 2);
    for (let s = 0; s < MS; s++) { const I = []; for (let j = 0; j < MR - 1; j++) for (let i = 0; i < n; i++) { const v = j * w + s * n + i, y = (k) => P[k * 3 + 1]; for (const t of [[v, v + w, v + 1], [v + 1, v + w, v + w + 1]]) if (Math.max(y(t[0]), y(t[1]), y(t[2])) > DEEP) I.push(...t); }
      const g = new BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('T', ta); g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); g.boundingSphere = land[s].geometry.boundingSphere; land[s].geometry = g; }
  });
  jobs.push(() => { M.dispose(); later.length = 0; G = CI = pr = W = null; });
  // ---- the crags in the clouds
  mats.crag = ctx.mat({ vs: V_CRAG, fs: F_CRG, uniforms: ctx.water.sea }); const crag = ctx.mesh(ctx.empty(), mats.crag, ORD.SOLID + 1); objects.push(crag);
  const cw = CRAG.nx * 2 + 1, ch = CRAG.nz * 2 + 1; gpu(() => { mats.cpt = pass(F_CPT); prof = target(cw, ch, RGBAFormat, FloatType); draw(mats.cpt, prof, 0, 0, cw, ch); });
  fetch(() => prof, cw, ch, (b) => { // heights at twice the fineness of the mesh give the slopes; the sun's horizon is found by walking towards it
    const H = (i, j) => b[(cl(Math.round(j), 0, ch - 1) * cw + cl(Math.round(i), 0, cw - 1)) * 4], w = CRAG.nx + 1, n = w * (CRAG.nz + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 4), c = Math.cos(CRAG.az * RAD), s = Math.sin(CRAG.az * RAD), a = (SUN_AZ - CRAG.az) * RAD, I = [];
    for (let j = 0, k = 0; j <= CRAG.nz; j++) for (let i = 0; i <= CRAG.nx; i++, k++) { const u = i * 2, v = j * 2, x = (i - CRAG.nx / 2) * CRAG.dx, z = CRAG.dist - (j - CRAG.nz / 2) * CRAG.dz, y = H(u, v), nx = (H(u - 1, v) - H(u + 1, v)) / CRAG.dx, nz = (H(u, v + 1) - H(u, v - 1)) / CRAG.dz, l = 1 / Math.hypot(nx, 1, nz); let e = -3, o = 0;
      for (let q = 1.5; q < 60; q *= 1.18) e = Math.max(e, Math.atan2(H(u + Math.sin(a) * q, v - Math.cos(a) * q) - y, q * CRAG.dx / 2) / RAD); for (const [f, g] of [[4, 0], [-4, 0], [0, 4], [0, -4], [9, 0], [-9, 0], [0, 9], [0, -9]]) o += cl((H(u + f, v + g) - y) / (Math.hypot(f, g) * CRAG.dx * .5), 0, 2) / 8;
      P.set([x * c + z * s, y, z * c - x * s], k * 3); N.set([(nx * c + nz * s) * l, l, (nz * c - nx * s) * l], k * 3); T.set([e, 1 - Math.min(.85, o * .8), cl((H(u - 3, v) + H(u + 3, v) + H(u, v - 3) + H(u, v + 3) - 4 * y) / 60, -1, 1), 0], k * 4);
      if (i < CRAG.nx && j < CRAG.nz) for (const t of [[k, k + 1, k + w], [k + 1, k + w + 1, k + w]]) if (t.some((q) => H((q % w) * 2, (q / w | 0) * 2) > -820)) I.push(...t); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('T', new BufferAttribute(T, 4)); g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); g.boundingSphere = crag.geometry.boundingSphere; crag.geometry = g;
  });
  // ---- the ground close by. ctx.snow(x, z) = the surface as it is drawn, with its drifts and slabs (ctx.ground is the smooth plan of it)
  // columns: up the right side, round the far end, down the left side, round the near end
  const nr = new Float32Array(QR), SL = ZB - ZA, nearAt = (c, d) => { c %= QC; if (c < QE) return [d, ZA + c / QE * SL]; c -= QE; if (c <= QK) { const a = Math.PI / 2 - c / QK * Math.PI; return [Math.sin(a) * d, ZB + Math.cos(a) * d]; } c -= QK; if (c < QE) return [-d, ZB - c / QE * SL]; c -= QE; const a = -Math.PI / 2 - c / QK * Math.PI; return [Math.sin(a) * d, ZA + Math.cos(a) * d]; };
  let top = null; ctx.snow = (x, z) => {
    const e = z > ZB ? z - ZB : z < ZA ? z - ZA : 0, d = Math.sqrt(x * x + e * e); if (!top || d >= RN * .99) return ground(x, z);
    let a = e > 0 ? QE + (1 - 2 * Math.atan2(x, e) / Math.PI) * QK / 2 : e < 0 ? QE * 2 + QK + (1 + 2 * Math.atan2(x, -e) / Math.PI) * QK / 2 : x >= 0 ? (z - ZA) / SL * QE : QE + QK + (ZB - z) / SL * QE;
    const t = Math.log(d / RN * (Math.exp(3.7) - 1) + 1) / 3.7 * (QR - 1), j = Math.min(QR - 2, t | 0), i = Math.min(QC - 1, a | 0), k = (i + 1) % QC, f = a - i, g = (d - nr[j]) / (nr[j + 1] - nr[j]), o = j * QC, p = o + QC;
    return (top[o + i] * (1 - f) + top[o + k] * f) * (1 - g) + (top[p + i] * (1 - f) + top[p + k] * f) * g;
  };
  let HN, HZ, N1, S1, S2; const nmesh = []; for (let j = 0; j < QR; j++) nr[j] = RN * (Math.exp(3.7 * j / (QR - 1)) - 1) / (Math.exp(3.7) - 1);
  mats.near = ctx.mat({ vs: V_NEAR, fs: F_NEAR, uniforms: { n1: { value: null }, ts: { value: null }, tr: { value: null }, Q: { value: lite ? 0 : 1 } } }); mats.rock = ctx.mat({ vs: V_ROCK, fs: F_ROCK, uniforms: { tr: mats.near.uniforms.tr }, cast: true });
  for (let s = 0; s < QN; s++) { const m = ctx.mesh(ctx.empty(), mats.near, ORD.SOLID + 1); nmesh.push(m); objects.push(m); m.userData.at = hull([0, .25, .5, .75, 1].flatMap((f) => [0, RN].map((d) => nearAt((s + f) * QC / QN, d * 1.04)))); } const rocks = ctx.mesh(ctx.empty(), mats.rock, ORD.SOLID); objects.push(rocks);
  gpu(() => { HN = target(NW, NH, RGFormat, HalfFloatType, true); HN.texture.wrapS = ClampToEdgeWrapping; HZ = target(NW, NH, RedFormat, UnsignedByteType); N1 = target(NW, NH, RGBAFormat, UnsignedByteType, true); N1.texture.wrapS = ClampToEdgeWrapping; S1 = target(TILE, TILE, RGBAFormat, UnsignedByteType, true); S2 = target(TILE, TILE, RGBAFormat, UnsignedByteType, true); S1.texture.wrapT = S2.texture.wrapT = RepeatWrapping;
    for (const [k, f] of Object.entries({ nh: F_NH, np: F_NP, nn: F_NN, ts: F_TS, tr: F_TR })) mats[k] = pass(f); mats.nz = pass(F_NZ, null, true);
    const p = new Float32Array(QC * QR * 4); for (let j = 0; j < QR; j++) for (let c = 0; c < QC; c++) { const [x, z] = nearAt(c, nr[j]); p.set([x, z, Math.max(.02, (nr[j] + .9) * .034), 0], (j * QC + c) * 4); }
    u.tD.value = tex(p, QC, QR, RGBAFormat, FloatType); prof = target(QC, QR, RGBAFormat, FloatType); draw(mats.np, prof, 0, 0, QC, QR); });
  fetch(() => prof, QC, QR, (b) => {
    top = new Float32Array(QC * QR); for (let i = 0; i < top.length; i++) top[i] = b[i * 4];
    const w = QC + 1, P = new Float32Array(w * QR * 3), n = QC / QN; u.tH.value = HN.texture;
    for (let j = 0; j < QR; j++) for (let c = 0; c <= QC; c++) { const o = (j * w + c) * 3, [x, z] = nearAt(c, nr[j]); P[o] = x; P[o + 1] = b[(j * QC + c % QC) * 4]; P[o + 2] = z; }
    const pa = new BufferAttribute(P, 3); for (let s = 0; s < QN; s++) { const I = []; for (let j = 0; j < QR - 1; j++) for (let i = 0; i < n; i++) { const v = j * w + s * n + i, c = s * n + i; if (j || c < QE || (c >= QE + QK && c < 2 * QE + QK)) I.push(v, v + 1, v + w); I.push(v + 1, v + w + 1, v + w); }
      const g = new BufferGeometry(); g.setAttribute('position', pa); g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); g.boundingSphere = nmesh[s].geometry.boundingSphere; nmesh[s].geometry = g; }
  });
  const SR = rng(41), st = { p: [], N: [], T: [], i: 0 }; for (const m of [21, 42]) jobs.push(() => stones(SR, st, m)); jobs.push(() => { const g = stones(SR, st, 62); g.boundingSphere = rocks.geometry.boundingSphere; rocks.geometry = g; });
  tiles(() => mats.nh, () => HN, 4, 6, NW, NH);
  for (let k = 0; k < 4; k++) tiles(() => mats.nz, () => HZ, 2, 6, NW, NH, () => { const K = mats.nz.uniforms.K.value; K[0] = .035 * Math.pow(1.13, 14 * k); K[1] = Math.sin(SUN_AZ * RAD); K[2] = Math.cos(SUN_AZ * RAD); K[3] = 1.13; });
  tiles(() => mats.nn, () => N1, 2, 6, NW, NH, () => { mats.nn.uniforms.K.value[0] = edge; u.tM.value = HZ.texture; });
  tiles(() => mats.ts, () => S1, 2, 2, TILE, TILE); tiles(() => mats.tr, () => S2, 2, 2, TILE, TILE);
  jobs.push(() => { const n = mats.near.uniforms; n.n1.value = N1.texture; n.ts.value = S1.texture; n.tr.value = S2.texture; HN.dispose(); HZ.dispose(); D.dispose(); for (const k in mats) if (!['far', 'near', 'rock', 'mid', 'crag'].includes(k)) mats[k].dispose(); for (const k of ['tR', 'tG', 'tI', 'tD']) if (u[k].value) u[k].value.dispose(); });
  return { objects, jobs, dive: 4, setQuality(q) { mats.near.uniforms.Q.value = q >= .5 ? 1 : 0; lite = q < .5 ? 1 : 0; for (let s = 0; s < NS; s++) if (geos[s]) objects[s].geometry = geos[s][lite]; }, update(dt, time, c) {
    // seen in the round view of the headset: a cone of 51 degrees. Looking down, the far land shrinks to a narrow strip at the top
    const l = Math.hypot(c[3], c[5]), az = Math.atan2(c[3], c[5]), w = c[4] < 0 ? (l > .61 ? Math.acos(.61 / l) + .03 : -9) : .98, wn = c[4] < -.6 ? 9 : c[4] < -.25 ? 1.35 : .92;
    for (let s = 0; s < NS; s++) { let d = az - mid[s * 2]; d -= Math.round(d / TAU) * TAU; objects[s].visible = Math.abs(d) < mid[s * 2 + 1] + w; }
    const x1 = Math.sin(az + wn), z1 = Math.cos(az + wn), x0 = Math.sin(az - wn), z0 = Math.cos(az - wn); // the two edges of the view, seen from above
    for (let s = 0; s < QN; s++) nmesh[s].visible = wn > 3 || inWedge(nmesh[s].userData.at, c, x0, z0, x1, z1); for (let s = 0; s < MS; s++) land[s].visible = wn > 3 || inWedge(land[s].userData.at, c, x0, z0, x1, z1);
  } };
}
