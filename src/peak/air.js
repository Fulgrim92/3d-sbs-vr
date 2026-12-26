// Mountain air: the sky of a sunrise at 5200 m, the light it throws on everything, the haze in between, and the shadows close by.
// It takes the place of water.js for DIVE 4, so ctx.water is this object and modules are written exactly like the ocean ones.
//
// GLSL every module can call (vertex or fragment shader); all colours are linear light, ready for the screen (exposure is already in):
//   vec3 shade(vec3 albedo, vec3 P, vec3 N, vec3 V, float gloss, float translucency, vec3 emission)
//        the whole look of a surface: sun with shadows, sky light from all round, light from snow and cloud below, highlight, rim, haze.
//        P world position, N unit normal towards the eye's side, V = normalize(eyeP() - P). gloss 0 matt .. 1 polished,
//        translucency 0 .. 1 lets the sun through thin things (flags, wing feathers, snow edges).
//        Set these globals first if you need them: gAO (1 = open, 0 = no sky light), gSun (1; your own sun visibility, multiplies the
//        shadow map), gRim (1), gWrap (0; .0 to .5 lets light creep round the edge, for snow and fur), gShadow (1; 0 = skip the shadow map),
//        gLift (1; 0 for ground that casts nothing itself, so that shadows start right at the feet).
//   vec3 haze(vec3 colour, vec3 P)       any colour seen through the air between P and the eye
//   vec3 glow(vec3 emission, vec3 P)     light sent out by a thing, dimmed by the air (blend 'add')
//   vec3 sky(vec3 dir)                   the sky in a direction, without the sun's disc
//   vec3 sunAt(vec3 P)                   strength and colour of the sun at P: higher places are lit first, lower ones redder and later
//   vec3 ambient(vec3 N)                 light of sky, snow and cloud arriving on a surface with normal N
//   float shadow(vec3 P)                 shadow map round the viewer, 1 = lit (fades to 1 beyond about 14 m)
//   vec3 wind(vec3 P)                    air speed in m/s at P now (steady wind plus rolling gusts)
//   L_SUN  direction to the sun     CLOUD_Y  height of the top of the sea of clouds     N_DAY  0 at dawn .. 1 when the sun is well up
// JS: air.sun (Float32Array xyz), air.elev (degrees), air.age (seconds since arrival), air.day 0..1, air.wind(x, z, t) -> strength in m/s,
//     air.windDir [x, z]. Shadows: pass cast: true to ctx.mat (or cast: 'cut' if the fragment shader must discard) and use ctx.mesh / ctx.swarm.
//
// Sources: Rayleigh, Mie and ozone coefficients from Hillaire 2020 (A Scalable and Production Ready Sky and Atmosphere Rendering
// Technique); solar disc .53 degrees; mean refraction at the horizon about .5 degrees. The sunrise runs some 60 times faster than life.
import { Mesh, BufferGeometry, BufferAttribute, Scene, Data3DTexture, DataUtils, RGBAFormat, RedFormat, HalfFloatType, UnsignedByteType, UnsignedIntType, LinearFilter, ClampToEdgeWrapping, WebGLRenderTarget, DepthTexture, LessEqualCompare, Camera } from 'three';
import { ORD, fix } from '../ocean/core.js';
import { sun as skiSun } from '../ski/ride.js';
import { createLand, GLSL_LAND } from '../ski/land.js';

// THE DESCENT (dive 6, src/ski/) uses the same air with four differences: the sun is steered by ski/ride.js sun(t), the clouds lie at -930, the
// land throws a shadow on everything that shade() draws (float valley(vec3 P); set gVal = 0 to leave it out), and a second, wide shadow map takes
// over where the near one ends (about 170 m round the viewer), so that trees and towers of ice throw their long shadows. a.land = ski/land.js.
export const ALT = 5200, CLOUD = -620, SUN_AZ = 68; // metres above the sea at the viewer's eye, cloud tops below it, sun round from +z towards +x in degrees
export const GLSL_AIR = '\n#if DIVE==6\n' + GLSL_LAND + '\n#endif\n' + /*glsl*/`
uniform vec4 W[20];
uniform highp sampler3D tS;
uniform highp sampler2DShadow tSh;
#define L_SUN W[0].xyz
#define N_DAY W[0].w
#define CLOUD_Y W[8].w
#if DIVE==6
uniform highp sampler2DShadow tSf;uniform highp sampler2D tSH;float gVal=1.;
float valley(vec3 P){vec2 q=vec2(P.x-midX(P.z),P.z);return smoothstep(-1.2,1.2,P.y+.6-lerpH(tSH,q,BF,BFS));}
#endif
float gAO=1.,gSun=1.,gRim=1.,gWrap=0.,gShadow=1.,gLift=1.,gMir=0.,gCau=1.,gVeil=1.,gLit=1.;
// the sky is looked up by height and by angle round from the sun
vec3 skyLut(vec3 d,float lo){float h=max(length(d.xz),1e-4),c=dot(d.xz,W[1].xy)/h,e=atan(max(d.y/h,lo));
  return textureLod(tS,vec3(acos(clamp(c,-1.,1.))*.3183099*(39./40.)+.0125,sqrt(clamp((e+.0349)/1.6057,0.,1.))*(35./36.)+.01389,W[1].z),0.).rgb*W[1].w;}
vec3 sky(vec3 d){return skyLut(d,-.03);}
vec3 waterLight(vec3 d){return sky(d);}
vec3 sunAt(vec3 P){float y=P.y;return y<0.?mix(W[2].rgb,W[3].rgb,sat(y/800.+1.)):y<1500.?mix(W[3].rgb,W[4].rgb,y/1500.):mix(W[4].rgb,W[5].rgb,sat(y/2000.-.75));}
vec3 ambient(vec3 N){return max(W[6].rgb+W[7].rgb*N.y+W[8].rgb*dot(N.xz,W[1].xy),W[6].rgb*.15);}
// air between the eye and P: clean mountain air plus a thin veil that lies on the clouds
vec3 through(vec3 P){
  vec3 e=eyeP(),v=P-e;float D=length(v),a=v.y/8000.,b=v.y/650.;
  float n=exp(-e.y/8000.)*(abs(a)<.001?1.:(1.-exp(-a))/a),m=exp(-(e.y-CLOUD_Y)/650.)*(abs(b)<.001?1.:(1.-exp(-min(b,30.)))/b);
  return exp(-D*(W[9].rgb*n+W[9].w*min(m,3.)));
}
vec3 haze(vec3 c,vec3 P){vec3 v=P-eyeP(),T=through(P);return c*T+skyLut(v/max(length(v),1e-4),.012)*(1.-T);}
vec3 glow(vec3 c,vec3 P){return c*through(P);}
float caustic(vec3 P,float s){return 1.;}
vec3 wind(vec3 P){float g=sin(dot(P.xz,W[10].xy)*.21-uTime*1.7)+.6*sin(dot(P.xz,W[10].yx*vec2(1,-1))*.37+uTime*.83+1.)+.4*sin(uTime*3.1-dot(P.xz,W[10].xy)*.55);
  return vec3(W[10].x,0,W[10].y)*(W[10].z*(1.+.32*g))+vec3(-W[10].y,.25,W[10].x)*W[10].z*.16*sin(uTime*1.3+dot(P.xz,vec2(.31,.17)));}
#if !CAST
#if DIVE==6
// The sun is a disc: the farther away the thing that throws the shadow, the softer its edge. So the two maps are read in two parts. What stands within 8 m of P towards the sun
// (the skier, his poles, an animal beside him) comes from the small map with a fine edge. What stands farther off comes from the wide map in three steps of distance (8 to 20 m,
// 20 to 55 m, beyond): first how far off it is on the average, then the map over a disc as wide as the blur at that distance; thin tips of far trees dissolve as they do in nature.
float four(highp sampler2DShadow m,vec3 q,vec2 t){return(textureLod(m,q+vec3(t.x,t.y*.4,0),0.)+textureLod(m,q+vec3(-t.x*.4,t.y,0),0.)+textureLod(m,q+vec3(-t.x,-t.y*.4,0),0.)+textureLod(m,q+vec3(t.x*.4,-t.y,0),0.))*.25;}
float nine(vec3 q){const float t=1./2048.;float s=0.;for(int i=0;i<9;i++)s+=textureLod(tSh,q+vec3(float(i%3)-1.,float(i/3)-1.,0)*t,0.);return s*.1111111;}
float shadow(vec3 P){
  vec3 r=vec3(dot(vec4(P,1),W[17]),dot(vec4(P,1),W[18]),dot(vec4(P,1),W[19]));vec2 a=abs(r.xy);float g=max(a.x,a.y);if(g>.99)return 1.;
  vec3 q=vec3(dot(vec4(P,1),W[11]),dot(vec4(P,1),W[12]),dot(vec4(P,1),W[13]));a=abs(q.xy);float f=max(a.x,a.y),n=1.;r=r*.5+.5;
  if(f<.98){q=q*.5+.5;q.z-=.0009;n=nine(q);if(n<.999)n+=1.-nine(q-vec3(0,0,.0889));}
  if(f>.8){vec3 p=r;p.z-=.0007;vec2 t=vec2(.7/4096.);n=mix(n,1.-four(tSf,p-vec3(0,0,.0121),t)+four(tSf,p,t),smoothstep(.8,.98,f));}
  // metres to the wide map: .5 / 170 across, .5 / 120 up, .5 / 330 in depth
  const vec2 M=vec2(.00294,.00417);const vec3 Z=vec3(.0121,.0303,.0833);
  vec3 F=vec3(0);vec2 o[8];for(int i=0;i<8;i++){float k=float(i)*2.4;o[i]=vec2(cos(k),sin(k))*sqrt((float(i)+.5)*.125)*M;F.x+=textureLod(tSf,vec3(r.xy+o[i]*.72,r.z-Z.x),0.);}
  if(F.x<.001)n=0.;
  else if(F.x<7.999){
    // how far off are the things in the way, on average? 0 = 8 m, 1 = 20 m, 2 = 55 m and more; from that one width of blur
    for(int i=0;i<8;i++){vec2 c=r.xy+o[i]*.72;F.y+=textureLod(tSf,vec3(c,r.z-Z.y),0.);F.z+=textureLod(tSf,vec3(c,r.z-Z.z),0.);}
    float v=clamp((16.-F.y-F.z)/max(8.-F.x,.01),0.,2.),R=v<1.?mix(.14,.36,v):mix(.36,.72,v-1.),s=0.;
    for(int i=0;i<8;i++)s+=textureLod(tSf,vec3(r.xy+o[i]*R,r.z-Z.x),0.)+textureLod(tSf,vec3(r.xy-o[i].yx*vec2(M.x/M.y,-M.y/M.x)*R*.96,r.z-Z.x),0.);
    n*=mix(s*.0625*smoothstep(0.,1.5,F.x),1.,smoothstep(6.6,8.,F.x));} // fades into both short cuts, so that these show no edge
  return mix(clamp(n,0.,1.),1.,smoothstep(.85,.99,g));
}
#else
float shadow(vec3 P){
  vec3 q=vec3(dot(vec4(P,1),W[11]),dot(vec4(P,1),W[12]),dot(vec4(P,1),W[13]));vec2 a=abs(q.xy);float f=max(a.x,a.y);
  if(f>.98||W[10].w<=0.)return 1.;
  q=q*.5+.5;q.z-=.0009;const float t=.85/1024.;
  float s=(textureLod(tSh,q+vec3(t,t*.4,0),0.)+textureLod(tSh,q+vec3(-t*.4,t,0),0.)+textureLod(tSh,q+vec3(-t,-t*.4,0),0.)+textureLod(tSh,q+vec3(t*.4,-t,0),0.))*.25;
  return mix(s,1.,max(smoothstep(.8,.98,f),1.-W[10].w));
}
#endif
#else
float shadow(vec3 P){return 1.;}
#endif
vec3 shade(vec3 a,vec3 P,vec3 N,vec3 V,float gl,float tr,vec3 em){
  float nl=dot(N,L_SUN),s=gSun;if(gShadow>0.&&s>0.)s*=shadow(P+N*(.02+.05*(1.-sat(nl)))*gLift);
#if DIVE==6
  if(gVal>0.)s*=valley(P);
#endif
  gLit=s;
  vec3 S=sunAt(P)*s;float d=max((nl+gWrap)/(1.+gWrap),0.),b=tr*max(-nl*.8+.2,0.);
  vec3 c=a*(S*(d+b)+ambient(N)*gAO)*.3183;
  // light that went through a thin thing keeps more of its colour
  if(tr>0.)c+=a*a*S*b*.35;
  vec3 H=normalize(L_SUN+V);float nv=max(dot(N,V),0.),f=pow(1.-nv,5.);
  if(gl>0.){float p=exp2(1.+9.*gl),k=(p+2.)*.04*pow(max(dot(N,H),0.),p)*(.04+.96*pow(1.-max(dot(V,H),0.),5.))*step(0.,nl)*3.;
    vec3 R=reflect(-V,N);c+=S*k*gl+skyLut(vec3(R.x,abs(R.y),R.z),0.)*(.04+.96*f)*gl*gl*gAO;}
  // the sky behind shows round the edges, stronger against the sun
  c+=sky(-V)*f*.35*gRim*gAO;
  return haze(c+em,P);
}
`;

// the shape of the top of the sea of clouds, for the clouds themselves (peak/clouds.js) and for the land they lap against (peak/terrain.js).
// p = place, lo = finest detail wanted from the small map. Sets sL (large billows and their strength), sM (small ones), sQ (place on the small map), sW (drift)
export const SEA = { TL: 43000, TM: 9800, AL: 420, AM: 640 };
export const GLSL_SEA = /*glsl*/`
uniform highp vec4 K[4];uniform highp sampler2D tC;
vec4 sL,sM;vec2 sQ,sW;float sK;
float seaTop(vec2 p,float sp){
  vec4 z=noi(vec3(p/15000.,K[1].w),0.)-.5;sW=z.xz*900.;sQ=(p+sW)/9800.+K[0].zw;
  sL=textureLod(tC,(p+sW)/43000.+K[0].xy,max(log2(sp*.0119),0.));sM=textureLod(tC,sQ,max(log2(sp*.0522)-.4,0.));
  sK=.25+1.9*sL.a*sL.a;return CLOUD_Y+((sL.a-.42)*420.+(sM.a-.40)*640.*sK)*mix(.5,1.,smoothstep(500.,3000.,length(p)));}
`;

const V_SKY = /*glsl*/`out vec3 r;void main(){vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);gl_Position=vec4(n,.9999999,1);}`;
const F_SKY = /*glsl*/`in vec3 r;
void main(){
  vec3 d=normalize(r),c=sky(d);float m=dot(d,L_SUN);
  // stars before the light comes: one or none in every cell of a cube wrapped round the sky
  if(W[7].w>.002){vec3 a=abs(d);float f=a.x>a.y&&a.x>a.z?0.:a.y>a.z?1.:2.;vec3 q=f<.5?d.yzx:f<1.5?d.zxy:d;float s0=sign(q.z);q/=abs(q.z);
    vec2 i=floor(q.xy*46.);vec3 h=h31(dot(i,vec2(1.,157.))+(f*2.+s0)*1031.+77.);vec3 u=normalize(vec3((i+.2+.6*h.xy)/46.,s0));
    float e=length(q/length(q)-u),s=max(pix(1.)*.55,.0005),k=(pow(h.z,60.)*2.6+.07*pow(h.z,5.))*min(1.,1.6e-6/(s*s));
    c+=mix(vec3(1.,.82,.66),vec3(.72,.84,1.),fract(h.z*37.))*k*exp(-e*e/(s*s))*W[7].w*smoothstep(-.02,.3,d.y);}
  // the sun: its disc, and the glow of the air and the eye round it
  float e=acos(min(m,1.))*57.2958;c+=W[14].rgb*(smoothstep(.30,.24,e)*W[14].w+.5*exp(-e*1.1)+.07*exp(-e*.22)+W[16].x*(.9*exp(-e*.5)+.10*exp(-e*.11)));
#if DIVE==6
  // diamond dust in the air: the ring of 22 degrees round the sun, red inside, its two mock suns, and a pillar of light
  if(W[15].x>.001){vec3 x=vec3(21.6,22.,22.5),k=smoothstep(x-.7,x+.4,vec3(e))*exp(-max(e-x,0.)*.42);float h=(asin(d.y)-asin(L_SUN.y))*57.2958;vec3 y=normalize(vec3(L_SUN.z,0,-L_SUN.x));
    float a=atan(abs(dot(d,y)),dot(d.xz,normalize(L_SUN.xz)))*57.2958;vec3 g=smoothstep(x-1.1,x+.7,vec3(a))*exp(-max(a-x,0.)*.30)*exp(-h*h*.35);
    c+=W[14].rgb*W[15].x*(k*.022+g*.10+.05*exp(-a*a*2.2)*exp(-abs(h)*.16));}
#endif
  o=vec4(c+(ign(gl_FragCoord.xy)-.5)*c*.02,1);
}`;

// ---- the physics, once while loading. Heights in km
const R0 = 6371, TOP = 60, BR = [5.802e-3, 13.558e-3, 33.1e-3], BM = 2.2e-3, BO = [.650e-3, 1.881e-3, .085e-3]; // per km at sea level
const dens = (h, o) => { o[0] = Math.exp(-h / 8); o[1] = Math.exp(-h / 1.6); o[2] = Math.max(0, 1 - Math.abs(h - 25) / 15); };
const TH = 40, TM = 96, tab = new Float32Array(TH * TM * 3), dn = new Float32Array(3);
const muOf = (j) => { const x = j / (TM - 1) * 2 - 1; return Math.sign(x) * x * x; };
function tabRow(i) { // light left of a ray from height i in direction mu to space, 0 behind the earth
  const h = Math.pow(i / (TH - 1), 2) * TOP, r = R0 + h;
  for (let j = 0; j < TM; j++) {
    const mu = muOf(j), dip = -Math.sqrt(1 - Math.pow(R0 / r, 2)), end = -r * mu + Math.sqrt(r * r * (mu * mu - 1) + (R0 + TOP) ** 2), n = 40; let a = 0, b = 0, c = 0;
    for (let k = 0; k < n; k++) { const s0 = (k / n) ** 2 * end, s1 = ((k + 1) / n) ** 2 * end, s = (s0 + s1) / 2, hh = Math.sqrt(r * r + s * s + 2 * r * mu * s) - R0; dens(Math.max(hh, 0), dn); a += dn[0] * (s1 - s0); b += dn[1] * (s1 - s0); c += dn[2] * (s1 - s0); }
    // the disc sinks behind the edge of the earth over half a degree, and refraction lifts it by about as much
    const vis = Math.min(1, Math.max(0, (Math.asin(mu) - Math.asin(dip)) / .0093 + 1.4)), q = (i * TM + j) * 3; const v2 = vis * vis * (3 - 2 * vis);
    for (let x = 0; x < 3; x++) tab[q + x] = Math.exp(-(BR[x] * a + BM * 1.11 * b + BO[x] * c)) * v2;
  }
}
function light(h, mu, o) {
  const y = Math.min(1, Math.sqrt(Math.max(0, h) / TOP)) * (TH - 1), x = (Math.sign(mu) * Math.sqrt(Math.abs(mu)) * .5 + .5) * (TM - 1), i = Math.min(TH - 2, y | 0), j = Math.min(TM - 2, Math.max(0, x | 0)), fy = y - i, fx = x - j;
  for (let c = 0; c < 3; c++) { const a = (i * TM + j) * 3 + c, b = a + TM * 3; o[c] = (tab[a] * (1 - fx) + tab[a + 3] * fx) * (1 - fy) + (tab[b] * (1 - fx) + tab[b + 3] * fx) * fy; }
}
const NA = 40, NE = 36, NS = 18, E0 = -7, E1 = 16, lut = new Float32Array(NA * NE * NS * 4), lit = new Float32Array(3), T3 = new Float32Array(3);
const SUN = [1, .95, .88]; // colour of the sun above the air, eased from white
function skyRow(s, e) { // one ring of the sky for one height of the sun
  const el = (E0 + (E1 - E0) * s / (NS - 1)) * Math.PI / 180, sx = Math.cos(el), sy = Math.sin(el), th = Math.min(Math.PI / 2, (e / (NE - 1)) ** 2 * 1.6057 - .0349), dy = Math.sin(th), dh = Math.cos(th), r0 = R0 + ALT / 1000, G = .78;
  for (let a = 0; a < NA; a++) {
    const az = a / (NA - 1) * Math.PI, dx = dh * Math.cos(az), dz = dh * Math.sin(az), cs = dx * sx + dy * sy, pr = .0596831 * (1 + cs * cs), pm = .1193662 * (1 - G * G) * (1 + cs * cs) / ((2 + G * G) * Math.pow(1 + G * G - 2 * G * cs, 1.5));
    const end = -r0 * dy + Math.sqrt(r0 * r0 * (dy * dy - 1) + (R0 + TOP) ** 2), n = 30; let A = 0, B = 0, C = 0, k3 = (s * NE + e) * NA + a, r = 0, g = 0, b = 0;
    for (let k = 0; k < n; k++) {
      const s0 = (k / n) ** 2 * end, s1 = ((k + 1) / n) ** 2 * end, m = (s0 + s1) / 2, d = s1 - s0, X = m * dx, Y = r0 + m * dy, Z = m * dz, R = Math.sqrt(X * X + Y * Y + Z * Z), h = R - R0; dens(Math.max(h, 0), dn);
      A += dn[0] * d; B += dn[1] * d; C += dn[2] * d; light(h, (X * sx + Y * sy) / R, lit);
      // light scattered more than once: even in all directions, from the lit air around (a rough .22 of the first scattering, more when the sun is low)
      const up = Math.min(1, Math.max(0, (sy + .16) / .3)), ms = .030 * up * up;
      for (let c = 0; c < 3; c++) { const t = Math.exp(-(BR[c] * (A - dn[0] * d * .5) + BM * 1.11 * (B - dn[1] * d * .5) + BO[c] * C)), q = t * d * (dn[0] * BR[c] * (lit[c] * pr + ms * (c == 0 ? .75 : c == 1 ? .9 : 1)) + dn[1] * BM * (lit[c] * pm + ms)); if (c == 0) r += q; else if (c == 1) g += q; else b += q; }
    }
    const q = k3 * 4; lut[q] = r * SUN[0]; lut[q + 1] = g * SUN[1]; lut[q + 2] = b * SUN[2]; lut[q + 3] = 1;
  }
}
// what the shaders need to know for each height of the sun: sunlight at four heights, light from all round, exposure
const HS = [-800, 0, 1500, 3500], ROW = 24, key = new Float32Array(NS * ROW);
function keyRow(s) {
  const el = (E0 + (E1 - E0) * s / (NS - 1)) * Math.PI / 180, k = s * ROW, up = [0, 0, 0], fw = [0, 0, 0]; let wt = 0;
  // the ranges on the horizon hide the sun from the ridge and the clouds until it stands clear of them; the peaks look over them earlier
  for (let i = 0; i < 4; i++) { const g = Math.min(1, Math.max(0, (el * 57.2958 - [-.5, -.45, -1.7, -3.2][i]) / 1)), v = g * g * (3 - 2 * g); light((ALT + HS[i]) / 1000, Math.sin(el), T3); for (let c = 0; c < 3; c++) key[k + i * 3 + c] = T3[c] * SUN[c] * v; }
  for (let e = 1; e < NE; e++) { const t0 = ((e - .5) / (NE - 1)) ** 2 * 1.6057 - .0349, t1 = ((e + .5) / (NE - 1)) ** 2 * 1.6057 - .0349, th = Math.min(1.5708, (t0 + t1) / 2), w = Math.max(0, Math.cos(th)) * (t1 - t0) * 2 * Math.PI / NA; if (th < 0) continue;
    for (let a = 0; a < NA; a++) { const q = ((s * NE + e) * NA + a) * 4, az = a / (NA - 1) * Math.PI; wt += w * Math.sin(th); for (let c = 0; c < 3; c++) { up[c] += lut[q + c] * w * Math.sin(th); fw[c] += lut[q + c] * w * Math.cos(th) * Math.cos(az); } } }
  // irradiance as average + height + towards the sun; from below comes what snow and clouds send back (three quarters of it)
  for (let c = 0; c < 3; c++) { const u = up[c], d = .75 * (key[k + c] * Math.max(0, Math.sin(el)) + u) * .8; key[k + 12 + c] = (u + d) * .5; key[k + 15 + c] = (u - d) * .5; key[k + 18 + c] = fw[c] * .5; }
  // the eye opens up in the dusk, but not all the way: dawn stays darker than day
  const lum = .3 * key[k + 12] + .6 * key[k + 13] + .1 * key[k + 14] + .10 * (.3 * key[k + 6] + .6 * key[k + 7] + .1 * key[k + 8]); key[k + 21] = 1.75 * Math.pow(lum, -.62);
}

export function createAir(ctx, over) {
  const rr = ctx.rr, W = new Float32Array(80), sat = (x) => Math.min(1, Math.max(0, x)), half = new Uint16Array(lut.length), az = SUN_AZ * Math.PI / 180;
  const tex = new Data3DTexture(half, NA, NE, NS); tex.format = RGBAFormat; tex.type = HalfFloatType; tex.minFilter = tex.magFilter = LinearFilter; tex.wrapS = tex.wrapT = tex.wrapR = ClampToEdgeWrapping; tex.unpackAlignment = 1;
  const SKI = ctx.dive == 6, SZ = SKI ? 2048 : 1024, FZ = 4096, sh = new WebGLRenderTarget(SZ, SZ, { format: RedFormat, type: UnsignedByteType, depthBuffer: true }); sh.depthTexture = new DepthTexture(SZ, SZ, UnsignedIntType); sh.depthTexture.compareFunction = LessEqualCompare; sh.depthTexture.minFilter = sh.depthTexture.magFilter = LinearFilter;
  const wide = SKI ? new WebGLRenderTarget(FZ, FZ, { format: RedFormat, type: UnsignedByteType, depthBuffer: true }) : null, land = SKI ? createLand() : null, SA = [0, 0]; if (SKI) { wide.depthTexture = new DepthTexture(FZ, FZ, UnsignedIntType); wide.depthTexture.compareFunction = LessEqualCompare; wide.depthTexture.minFilter = wide.depthTexture.magFilter = LinearFilter; }
  const sea = { K: { value: new Float32Array(16) }, tC: { value: null } }, uniforms = { W: { value: W }, tS: { value: tex }, tSh: { value: sh.depthTexture }, ...(SKI ? { tSf: { value: wide.depthTexture }, ...land.uniforms } : {}) }, sun = new Float32Array(3), wd = [Math.sin(-1.15), Math.cos(-1.15)], WIND = 5.5;
  const cast = [], sc = new Scene(), cam = new Camera(); sc.matrixAutoUpdate = sc.matrixWorldAutoUpdate = cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false; // the shadow map: the same objects drawn once more as the sun sees them
  const a = { p: { depth: 1e6 }, land, sea, W, uniforms, surf: 1e6, objects: [], jobs: SKI ? [...land.jobs] : [], sun, elev: -4, age: 0, day: 0, windDir: wd, wind: (x, z, t) => WIND * (1 + .32 * Math.sin((x * wd[0] + z * wd[1]) * .21 - t * 1.7)), lampFollow: false, light() {}, set() {}, start() { t0 = null; }, update, pre, setQuality(q) { soft = q >= .3; }, caster, casters: sc, hold: over && over.elev };
  ctx.water = a; let t0 = 0, soft = true, turn = 0, first = true;
  function caster(o) { const m = o.material.userData.cast; if (!m) return; const s = fix(new Mesh(o.geometry, m), 0); cast.push([o, s]); sc.children.push(s); }
  function pre(r, t) {
    if (!first && !SKI && (!soft || W[43] <= 0 || (turn++ & 1))) return; first = false; // once in any case: a depth texture must exist before it is read
    for (let i = 0; i < cast.length; i++) { const c = cast[i]; c[1].geometry = c[0].geometry; c[1].visible = c[0].visible; }
    (r || rr).setRenderTarget(sh); (r || rr).clear(true, true, false); (r || rr).render(sc, cam);
    if (SKI) { for (let i = 0; i < 12; i++) { const v = W[44 + i]; W[44 + i] = W[68 + i]; W[68 + i] = v; } (r || rr).setRenderTarget(wide); (r || rr).clear(true, true, false); (r || rr).render(sc, cam); for (let i = 0; i < 12; i++) { const v = W[44 + i]; W[44 + i] = W[68 + i]; W[68 + i] = v; } }
    (r || rr).setRenderTarget(null);
  }
  const row = (i, k, f, n, x, wb = 0) => { // wb = how far the eye has got used to the yellow of the low sun
    for (let c = 0; c < 3; c++) W[i * 4 + c] = (key[k + n + c] * (1 - f) + key[k + ROW + n + c] * f) * x * (1 + wb * (c - 1.05) * .12); };
  function update(dt, time, c) {
    if (t0 === null) t0 = time; a.age = time - t0;
    let sa = Math.sin(az), ca = Math.cos(az); if (SKI) { skiSun(a.age, SA); sa = Math.sin(SA[0] * Math.PI / 180); ca = Math.cos(SA[0] * Math.PI / 180); }
    const e = a.elev = a.hold != null ? a.hold : SKI ? SA[1] : -4.2 + 18.2 * (1 - Math.exp(-a.age / 75)), el = e * Math.PI / 180, z = sat((e - E0) / (E1 - E0)) * (NS - 1), i = Math.min(NS - 2, z | 0), f = z - i, k = i * ROW, x = (key[k + 21] * (1 - f) + key[k + ROW + 21] * f) * (1 - .21 * sat((e - .5) / 6)) * (SKI ? .90 : 1), wb = SKI ? 1.5 * sat((e - 3) / 6) : sat((e - 2) / 6);
    a.day = W[3] = sat((e + 1) / 7); W[0] = sun[0] = sa * Math.cos(el); W[1] = sun[1] = Math.sin(el); W[2] = sun[2] = ca * Math.cos(el);
    W[4] = sa; W[5] = ca; W[6] = (z + .5) / NS; W[7] = x;
    for (let q = 0; q < 4; q++) row(2 + q, k, f, q * 3, x, wb);
    row(6, k, f, 12, x); row(7, k, f, 15, x); row(8, k, f, 18, x); W[31] = sat((-e - 1.2) / 3) * .9; W[35] = SKI ? -930 : CLOUD;
    W[36] = 5.8e-6 * .52; W[37] = 13.6e-6 * .52; W[38] = 33.1e-6 * .52; W[39] = 5.0e-5; // per metre: clean air at this height, and the veil on the clouds
    W[40] = wd[0]; W[41] = wd[1]; W[42] = WIND; W[43] = soft ? sat((e + .3) / .9) : 0;
    // shadow box: 28 m wide, 20 m high as the sun sees it, laid round a point in front of the viewer
    const X = SKI ? c[0] : c[0] + c[3] * 6, Y = c[1] - 1.2, Z = SKI ? c[2] + 2 : c[2] + c[5] * 6, sx = sun[0], sy = Math.max(sun[1], .02), sz = sun[2], l = Math.hypot(sx, sz), rx = sz / l, rz = -sx / l, ux = -sy * sx / l, uy = l, uz = -sy * sz / l, w = 1 / 14, h = 1 / 9;
    const A = Math.round((X * rx + Z * rz) * SZ * w / 2) / (SZ * w / 2), B = Math.round((X * ux + Y * uy + Z * uz) * SZ * h / 2) / (SZ * h / 2), D = X * sx + Y * sy + Z * sz; // whole pixels, so edges do not crawl
    W[44] = rx * w; W[45] = 0; W[46] = rz * w; W[47] = -A * w; W[48] = ux * h; W[49] = uy * h; W[50] = uz * h; W[51] = -B * h; W[52] = -sx / 45; W[53] = -sy / 45; W[54] = -sz / 45; W[55] = D / 45;
    if (SKI) { W[60] = 1 - .85 * sat((a.age - 30) / 25) * (1 - .6 * sat((a.age - 136) / 10)); const w = 1 / 170, h = 1 / 120, A = Math.round((X * rx + Z * rz) * FZ * w / 2) / (FZ * w / 2), B = Math.round((X * ux + Y * uy + Z * uz) * FZ * h / 2) / (FZ * h / 2), D = X * sx + Y * sy + Z * sz;
      W[68] = rx * w; W[69] = 0; W[70] = rz * w; W[71] = -A * w; W[72] = ux * h; W[73] = uy * h; W[74] = uz * h; W[75] = -B * h; W[76] = -sx / 330; W[77] = -sy / 330; W[78] = -sz / 330; W[79] = D / 330; }
    row(14, k, f, 3, x, wb); W[59] = 60; W[64] = Math.exp(-(((e - 1.5) / 1.8) ** 2)); // the burst of light when the sun comes over the edge
  }
  for (let i = 0; i < TH; i += 5) a.jobs.push(() => { for (let q = i; q < i + 5; q++) tabRow(q); });
  for (let s = 0; s < NS; s++) for (let e = 0; e < NE; e += 6) a.jobs.push(() => { for (let q = e; q < e + 6; q++) skyRow(s, q); });
  a.jobs.push(() => { for (let s = 0; s < NS; s++) keyRow(s); for (let i = 0; i < lut.length; i++) half[i] = DataUtils.toHalfFloat(lut[i]); tex.needsUpdate = true; });
  const tri = new BufferGeometry(); tri.setDrawRange(0, 3); const m = ctx.mat({ vs: V_SKY, fs: F_SKY, side: 'both' }); m.depthWrite = false; a.objects.push(ctx.mask(), ctx.mesh(tri, m, ORD.WATER));
  return a;
}
