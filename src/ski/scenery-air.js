// What hangs in the air along The Descent: the mist he lands in under the chasm, haze between the trunks with shafts of sun, steam over the lake, and the avalanche.
//
// All of it is one march through a density that is a pure function of place and time, drawn once a frame into a panorama round the viewer (finer near the horizon)
// in three layers by distance (0-14, 14-45, 45- m), each with its own mean depth, so that trees and rocks stand in it and both eyes see it in depth.
//
// THE AVALANCHE. A slab breaks along a crack 370 m up the left flank at T0. Powder clouds of dry-snow avalanches run at 20 to 60 m/s and stand 20 to 60 m high (McClung and Schaerer, The Avalanche
// Handbook, from memory); this one reaches 44 m/s, comes down behind and beside him, is turned by the valley floor and passes him on the left with some 25 m/s, 15 m away at the least.
// The cloud is described by arrival(): the time its front reaches a place; everything else follows from the age of the cloud there: height, thickness, how far it has settled.
// Its billows are the cellular noise of the core at three sizes, carried along with it; light is followed through it towards the sun.
import { BufferGeometry, RGBAFormat, HalfFloatType, DataUtils } from 'three';
import { ORD, rng, GLSL_BASE } from '../ocean/core.js';
import { GLSL_AIR } from '../peak/air.js';
import { ground, mid, fall } from './ride.js';
import { Baker, sm, vn, geo, gridI } from './scenery-kit.js';

// the panorama: angle round, and height angle from straight down to straight up, finer near the horizon
const PANO = /*glsl*/`
float upOf(float v){float t=v*2.-1.;return radians(40.*t+50.*t*t*t);}
float vOf(float e){float q=degrees(e)/50.;const float p=.8,s=.5163978;return .5+s*sinh(asinh(1.5*q/(p*s))/3.);}
`;
const PW = 1280, PH = 640, QX = 896, QY = 448, LAY = 3, O0 = -460, OW = 620, Q0 = 735, QW = 1225;
export const T0 = 113.2;
const F_AIR = PANO + /*glsl*/`
uniform sampler2D tG;uniform vec4 A; // A = time, how much of the avalanche 0..1, of the mist 0..1, -
in vec2 uv;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;layout(location=3) out vec4 o3;
// metres right of the middle of the run, height over the snow, z
vec3 place(vec3 P){float v=(P.z-${Q0}.)/${QW}.;vec4 a=texture(tG,vec2(.5,v));float o=P.x-a.g;return vec3(o,P.y-(a.b-.47*P.z)-texture(tG,vec2((o-(${O0}.))/${OW}.,v)).r,P.z);}
float arrival(vec3 q){float dz=q.z-clamp(q.z,1262.,1345.),r=length(vec2(max(q.x+372.,0.),2.5*dz))+max(-372.-q.x,0.)*8.,k=clamp((q.x+62.)/46.,0.,.9995);return ${T0}+(r<61.6?sqrt(r*.1274):2.8+(r-61.6)/44.)+2.2*k*k*k/(1.-k*k);}
// thickness of the avalanche's cloud; hint = how far it is safe to step where there is nothing
float cloud(vec3 P,int fine,out float hint,out float up){
  vec3 q=place(P);hint=30.;up=1.;if(q.y<-3.){hint=-1.;return 0.;}if(q.y>75.)return 0.;
  vec3 m=P-vec3(13.,-6.,9.)*A.x;vec4 n=noi(m*.0085,0.);float a=A.x-arrival(q)+(n.r-.5)*2.4;if(a<=0.){hint=clamp(-a*16.,2.,30.);return 0.;}
  float run=sat((A.x-${T0})/7.),H=(9.+27.*run)*(1.-exp(-a*1.0))*exp(-a*.040)*smoothstep(1650.,1500.,P.z)*(.72+.85*n.g);
  // towards the run it does not end at a wall: it sinks in a round, torn slope, which is never nearer to him than the wall was
  if(A.x>116.&&q.x>-90.){float s=sat((-15.-q.x-30.*sat(noi(m*.028+vec3(.31,.7,.12),0.).g*1.5-.35))/36.);H*=mix(1.,sqrt(s*(2.-s)),smoothstep(116.,121.,A.x));}
  float y=q.y/max(H,.5);if(y>1.9){hint=max((q.y-1.9*H)*.6,2.);return 0.;}
  vec3 w=m+vec3(0,-a*1.6,0);vec4 b=noi(w*.021+n.rba*.10,0.);float lump=b.g*.62+n.r*.25;if(fine>0){vec4 c=noi(w*.062+b.rba*.09+vec3(0,-A.x*.012,0),0.);lump+=c.g*.30;if(fine>1)lump+=noi(w*.19+c.rba*.08,0.).g*.13;else lump+=.06;}else lump+=.21;
  up=sat(y/(lump*1.35));float s=lump*1.45-y*1.02-.12/(1.+a*2.);hint=2.;return smoothstep(0.,.13,s)*.42*exp(-a*.055)*exp(-max(A.x-128.,0.)*.13)*mix(1.,.45,sat(y));
}
float height(vec3 P){float v=(P.z-${Q0}.)/${QW}.;vec4 a=texture(tG,vec2(.5,v));return P.y-(a.b-.47*P.z)-texture(tG,vec2((P.x-a.g-(${O0}.))/${OW}.,v)).r;}
float mist(vec3 P){
  vec3 q=place(P);vec3 w=vec3(P.x+A.x*1.1,P.y-A.x*.10,P.z-A.x*.5);vec4 n=noi(w*.012,0.),m=noi(w*.045+n.rba*.12,0.);float k=smoothstep(.25,.75,n.r*.62+m.r*.38),d=0.;
  d+=.040*smoothstep(788.,824.,P.z)*smoothstep(915.,868.,P.z)*exp(-max(q.y,0.)/7.)*k*1.15;           // the bank he lands in
  d+=.0042*smoothstep(840.,940.,P.z)*smoothstep(1300.,1230.,P.z)*exp(-max(q.y,0.)/16.)*(.45+1.1*k);   // the forest's breath
  float bed=(texture(tG,vec2(.5,(P.z-${Q0}.)/${QW}.)).b-.47*P.z);if(P.z>748.&&P.z<804.)d+=.085*smoothstep(749.,758.,P.z)*smoothstep(803.,790.,P.z)*smoothstep(-13.,-27.,P.y-bed+(m.r-.5)*14.)*(.5+k);  // the chasm
  if(P.z>1540.){float e=smoothstep(1560.,1640.,P.z);d+=.050*e*exp(-max(q.y,0.)/(.5+1.9*n.r*n.r*4.))*smoothstep(.42,.72,m.r*.6+n.b*.4)*smoothstep(.02,.16,q.y);d+=.0007*e*exp(-max(q.y,0.)/12.)*step(0.,q.y);}   // steam over the ice
  return d;}
void main(){
  float e=upOf(uv.y),az=uv.x*6.2831853;vec3 d=vec3(sin(az)*cos(e),sin(e),cos(az)*cos(e)),E=uC.xyz;
  vec4 S[3];float Z[3];for(int i=0;i<3;i++){S[i]=vec4(0,0,0,1);Z[i]=0.;}
  ivec2 ip=ivec2(gl_FragCoord.xy)&3;ivec2 i0=ip&1,i1=ip>>1;float j=(float(4*(2*(i0.x^i0.y)+i0.y)+2*(i1.x^i1.y)+i1.y)+.5)/16.,c=dot(d,L_SUN);
  // where this ray meets the ground: nothing has to be looked for behind it, and no layer may stand so near to it that the two cut through each other
  float tg=900.;{float t0=0.,h0=1.6;for(int i=0;i<26;i++){float t1=.9*pow(1.28,float(i)),h=height(E+d*t1);if(h<0.){tg=t0+(t1-t0)*h0/max(h0-h,1e-4);break;}if(h>90.&&d.y>0.)break;t0=t1;h0=h;}}
  if(A.y>0.){
    float t=1.5+j*1.5,ph=.32+.55*pow(sat(c*.5+.5),4.)+1.5*pow(sat(c),12.);
    for(int i=0;i<72;i++){
      if(t>560.||t>tg*1.02+1.)break;vec3 P=E+d*t;float hint,up,q=cloud(P,t<150.?2:1,hint,up);if(hint<0.&&t>12.)break;hint=abs(hint);float ds=q>0.?max(1.3,t*.020):max(hint*(.6+.2*j),t*.016);
      if(q>0.){int L=t<14.?0:t<45.?1:2;
        float f,g,s=cloud(P+L_SUN*3.5,1,f,g)*6.+cloud(P+L_SUN*11.,0,f,g)*11.+cloud(P+L_SUN*27.,0,f,g)*20.;
        // light that has been scattered many times goes on deeper than the direct beam; hollows between the billows are open to less of the sky
        vec3 sun=sunAt(P)*valley(P)*(ph*(exp(-s*.75)+.24*exp(-s*.16))),amb=(ambient(vec3(0,1,0))*(.30+.70*up)+ambient(vec3(0,-1,0))*.35)*.3183*exp(-q*1.2);
        float a=1.-exp(-q*ds*A.y);vec3 C=haze(vec3(.90,.93,.96)*(sun*.62+amb*.95),P);S[L].rgb+=S[L].a*a*C;Z[L]+=S[L].a*a*t;S[L].a*=1.-a;if(S[2].a<.02||S[1].a<.02)break;}
      t+=ds;}
  }
  if(A.z>0.){
    float ph=.14+.22*pow(sat(c*.5+.5),3.)+.55*pow(sat(c),8.)+.7*pow(sat(c),40.),t=.8;const int N=15;
    for(int i=0;i<N;i++){if(t>=tg)break;float t1=min(.8*pow(230.,float(i+1)/float(N)),tg),ds=t1-t;t=mix(t,t1,j);vec3 P=E+d*t;float y=height(P);if(y<-1.5&&t>4.||y>70.)break;float q=mist(P);
      if(q>1e-5){int L=t<14.?0:t<45.?1:2;vec3 C=haze(sunAt(P)*valley(P)*shadow(P)*ph+ambient(vec3(0,1,0))*.24,P);float a=1.-exp(-q*ds*A.z);S[L].rgb+=S[L].a*a*C;Z[L]+=S[L].a*a*t;S[L].a*=1.-a;}
      t=t1;}
  }
  for(int i=0;i<3;i++){float a=1.-S[i].a;Z[i]=a>.0005?Z[i]/max(dot(vec3(a),vec3(.3333)),1e-4):(i==0?10.:i==1?30.:120.);Z[i]=min(Z[i],max(tg*.90,.5));}
  o0=vec4(S[0].rgb,1.-S[0].a);o1=vec4(S[1].rgb,1.-S[1].a);o2=vec4(S[2].rgb,1.-S[2].a);o3=vec4(Z[0],Z[1],Z[2],0.);
}`;
// the march is jittered over 4 x 4 pixels: the mean of exactly such a square (four taps between pixels) takes the pattern out again
const F_MEAN = /*glsl*/`precision highp float;in vec2 uv;uniform highp sampler2D t0,t1,t2,t3;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;layout(location=3) out vec4 o3;
void main(){vec2 e=1./vec2(textureSize(t0,0)),a=uv-e*.5,b=uv+e*1.5;a.y=max(a.y,e.y);b.y=min(b.y,1.-e.y);
#define M(t) (textureLod(t,a,0.)+textureLod(t,vec2(b.x,a.y),0.)+textureLod(t,vec2(a.x,b.y),0.)+textureLod(t,b,0.))*.25
  o0=M(t0);o1=M(t1);o2=M(t2);o3=M(t3);}`;
const V_SHOW = PANO + /*glsl*/`out vec3 r;flat out int L;void main(){int k=gl_VertexID%3;L=2-gl_VertexID/3;vec2 n=vec2(k&1,k>>1)*4.-1.;r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);gl_Position=vec4(n,.5,1);}`;
const F_SHOW = PANO + /*glsl*/`in vec3 r;flat in int L;uniform highp sampler2D t0,t1,t2,t3;
vec4 lay(vec2 p){return L==0?textureLod(t0,p,0.):L==1?textureLod(t1,p,0.):textureLod(t2,p,0.);}
vec2 at(vec3 d){return vec2(atan(d.x,d.z)*.15915494,vOf(asin(clamp(d.y,-1.,1.))));}
void main(){vec3 d=normalize(r);vec2 u=at(d);float z=max(textureLod(t3,u,0.)[L],1.);d=normalize(d*z+eyeP()-uC.xyz);u=at(d);u=vec2(u.x,clamp(u.y,.004,.996))-.5/vec2(textureSize(t3,0));
  vec4 c=lay(u);
  if(c.a<.003)discard;z=textureLod(t3,u,0.)[L]*dot(d,uF.xyz);gl_FragDepth=clamp((1.0000067-.4000013/z)*.5+.5,0.,.9999998);
  o=vec4(c.rgb*(1.+(ign(gl_FragCoord.xy)-.5)*.02),c.a);}`;

// the crack: the slab above stands higher by its thickness, a blue-shadowed step that runs along the flank
const V_CRACK = /*glsl*/`uniform float uT;out vec3 P,N;out float k;void main(){P=position;N=normal;k=(uT-${(T0 - .9).toFixed(1)})*150.-part.x;gl_Position=proj(P);}`;
const F_CRACK = /*glsl*/`in vec3 P,N;in float k;void main(){if(k<0.)discard;vec3 V=normalize(eyeP()-P);float n=noid(P,.6,length(eyeP()-P)).r;gAO=.55;o=vec4(shade(vec3(.55,.66,.76)*(.7+.5*n),P,facing(N,V),V,0.,0.,vec3(0)),1);}`;

export function create(ctx) {
  const jobs = [], B = new Baker(ctx), tG = { value: null }, A = { value: new Float32Array(4) }, E = new Float32Array(24), u = { t0: { value: null }, t1: { value: null }, t2: { value: null }, t3: { value: null } }, uT = { value: 0 };
  const GW = 512, GH = 1024, g = new Uint16Array(GW * GH * 4), H = DataUtils.toHalfFloat; let T, T2, P, M; const v = { t0: { value: null }, t1: { value: null }, t2: { value: null }, t3: { value: null } };
  for (let q = 0; q < 16; q++) jobs.push(() => { for (let j = q * 64; j < q * 64 + 64; j++) { const z = Q0 + QW * (j + .5) / GH, m = mid(z), f = fall(z); for (let i = 0; i < GW; i++) { const k = (j * GW + i) * 4; g[k] = H(ground(m + O0 + OW * (i + .5) / GW, z) - f); g[k + 1] = H(m); g[k + 2] = H(f + .47 * z); } } });
  jobs.push(() => { tG.value = B.tex(g, GW, GH, RGBAFormat, HalfFloatType, true); T = [0, 1].map(() => B.target(PW, PH, RGBAFormat, HalfFloatType, { linear: 1, count: 4 })); M = B.pass(F_MEAN, v); T2 = [0, 1].map(() => B.target(QX, QY, RGBAFormat, HalfFloatType, { linear: 1, count: 4 }));
    P = B.pass('#define FRAG 0\n#define DIVE 6\n#define CAST 0\n#define SUNLIT 1\n' + GLSL_BASE + GLSL_AIR + F_AIR, { ...ctx.water.uniforms, U: { value: E }, tN: ctx.tN, tG, A }); });
  const full = new BufferGeometry(); full.setDrawRange(0, 9); full.boundingSphere = ctx.empty().boundingSphere; const show = ctx.mesh(full, ctx.mat({ vs: V_SHOW, fs: F_SHOW, blend: 'mix', side: 'both', uniforms: u }), ORD.MIX - 2);
  const crack = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_CRACK, fs: F_CRACK, side: 'both', uniforms: { uT } }), ORD.SOLID + 1);
  jobs.push(() => { const R = rng(12), p = [], n = [], q = [], I = [], m = 260; for (let i = 0; i <= m; i++) { const z = 1235 + 150 * i / m, o = -371 + 9 * vn(z * .06, 1, 2) + 3.5 * vn(z * .31, 4, 2) + 1.2 * (R() - .5) + 26 * sm(1262, 1235, z) + 26 * sm(1358, 1385, z), x = mid(z) + o, y = ground(x, z), h = 2.1 * sm(1235, 1250, z) * sm(1385, 1368, z); p.push(x, y - .3, z, x - .9, y + h, z); n.push(.95, -.2, .1, .95, -.2, .1); q.push(Math.abs(z - 1306), 0, 0, 0, Math.abs(z - 1306), 1, 0, 0); if (i < m) { const v = i * 2; I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } } crack.geometry = geo({ position: [p, 3], normal: [n, 3], part: [q, 4] }, I, crack.geometry); });
  show.visible = false; let was = -1;
  return { objects: [show, crack], jobs, update(dt, t, c) { const a = ctx.water.age, z = c[2]; uT.value = a; crack.visible = a > T0 - 1 && a < 134; A.value[0] = a; A.value[1] = a > T0 ? 1 - sm(136, 148, a) : 0; A.value[2] = Math.max(sm(690, 720, z) * sm(1310, 1225, z), sm(131, 135, a)); // both come and go softly
    show.visible = !!T && A.value[1] + A.value[2] > 0;
    if (!show.visible || globalThis.FILM && FILM.dry > 3 || was === a) return; was = a; E.set([c[0], c[1], c[2], t, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 3, 2 / PW, 2 / PH, 0, 0, 0, 0]); const R = A.value[1] ? T : T2; B.draw(P, R[0]); for (let i = 0; i < 4; i++) { v['t' + i].value = R[0].textures[i]; u['t' + i].value = R[1].textures[i]; } B.draw(M, R[1]); } };
}
