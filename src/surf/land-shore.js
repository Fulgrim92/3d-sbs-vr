// Between the wave and the island: the barrier reef with its white breakers, the lagoon behind it, low palm islets (motu) on the reef, coconut palms along
// the beaches, high islands on the horizon, and a waterfall in one of the valleys. World frame as in land-isle.js.
import { BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, Sphere } from 'three';
import { ORD, rng } from '../ocean/core.js';
import { sheet, merge, tube, ball } from '../ocean/mesh.js';
import { Parts, herd } from './land-parts.js';
import { GLSL_MIST, C, NX, NZ, X0, Z0, fbm, vn } from './land-isle.js';

const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const PASS = 1420; // z of the gap in the reef, where the deep water of the bay runs out
export const reefX = (z) => 1010 + 46 * Math.sin(z / 410 + .6) + 60 * vn(z / 260, 4.4) + 18 * vn(z / 70, 1.7);
// islets: middle, half length along the reef, half width
const MOTU = [[1085, 930, 235, 48], [1100, 1960, 260, 50], [1120, 2950, 210, 42], [1095, -420, 180, 40], [1110, -1650, 280, 52], [1130, 4050, 200, 40]];
export function motuY(x, z) { let h = -1; for (const [a, b, l, w] of MOTU) { const u = (z - b) / l, v = (x - a - 20 * Math.sin(u * 2.1 + b)) / (w * (1 + .3 * vn(z / 60, b))), r = Math.sqrt(u * u + v * v); h = Math.max(h, 2.9 * (1 - r ** 3) + .35 * vn(x / 14, z / 14)); } return h; }

const inst = (geo, list) => { const g = new InstancedBufferGeometry(); g.setIndex(geo.index); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4); list.forEach((q, i) => { a.set(q.slice(0, 4), i * 4); b.set(q.slice(4, 8), i * 4); }); g.setAttribute('aP', new InstancedBufferAttribute(a, 4)); g.setAttribute('aS', new InstancedBufferAttribute(b, 4)); g.instanceCount = list.length; g.boundingSphere = new Sphere(); return g; };

// coconut palm, 1 unit tall: a trunk that leans and rises again, 16 fronds with separate leaflets
function palm(rnd, M = 11, F = 17, wide = 1) {
  const P = [], lean = .16, top = [lean, .93, 0]; P.push(tube({ pts: [[0, -.02, 0, .017], [lean * .55, .3, 0, .0125], [lean * .95, .65, 0, .0105], [top[0], top[1], 0, .010]], seg: M > 6 ? [7, 5] : [3, 3], id: 0, flex: 0 }));
  const p = [], q = [], I = [], n = [], v3 = (a, b, c, t, s, nx, ny, nz) => { p.push(a, b, c); q.push(t, s, 1, t); n.push(nx, ny, nz); return p.length / 3 - 1; };
  for (let f = 0; f < F; f++) {
    const a = f * 2.4 + rnd() * .3, rise = 1.15 - 1.75 * (f / (F - 1)) + rnd() * .15, L = .40 + .06 * rnd(), ca = Math.cos(a), sa = Math.sin(a); let x = 0, y = 0, e = rise, px = 0, py = 0;
    for (let k = 0; k <= M; k++) {
      const t = k / M; px = x; py = y; x += Math.cos(e) * L / M; y += Math.sin(e) * L / M; e -= 11 / M * (.16 + .10 * t) * (1.1 - .3 * rnd());
      if (k < 1) continue; const w = .15 * wide * Math.sin(Math.PI * Math.min(1, t * .8 + .16)) * (.85 + .3 * rnd());
      for (const s of [1, -1]) { // each leaflet hangs from the rib, swept towards the tip
        const o = (X, Y, Z) => [top[0] + ca * X - sa * Z, top[1] + Y, sa * X + ca * Z], A = o(px, py, 0), B = o(x, y, 0), D = o(x + w * .45, y - w * (.55 + .25 * rnd()), s * w), h = .5, nx = -sa * s * h * .5, nz = ca * s * h * .5;
        I.push(v3(...A, t, 0, nx, .85, nz), v3(...B, t, 0, nx, .85, nz), v3(...D, t, 1, nx, .85, nz));
      }
    }
  }
  P.push({ p, q, i: I, n }); return merge(P);
}
const V_PALM = GLSL_MIST + /*glsl*/`uniform vec4 G;in vec4 aP,aS;out vec4 c; // aP = foot, height; aS = turn, seed, darkness
void main(){vec3 p=position,n=normal;float id=float(partId(part)),t=part.w;
  float g=sin(G.y*1.3+aS.y*9.)+.5*sin(G.y*2.9+aS.y*23.+t*2.);p.xz+=vec2(.8,.6)*id*t*t*.018*g;p.y+=id*t*t*.012*sin(G.y*2.3+aS.y*17.+float(gl_VertexID)*.01);
  float a=aS.x,s=sin(a),e=cos(a);p.xz=vec2(p.x*e+p.z*s,p.z*e-p.x*s);n.xz=vec2(n.x*e+n.z*s,n.z*e-n.x*s);
  vec3 P=aP.xyz-vec3(G.x,0,0)+p*aP.w,V=eyeP()-P;float D=length(V);V/=D;
  vec3 k=id<.5?vec3(.085,.070,.055):mix(vec3(.050,.085,.016),vec3(.135,.155,.035),part.y*.7+.3*fract(aS.y*7.));gShadow=0.;gAO=id<.5?.7:.55+.45*t;gRim=.2;gWrap=.3;
  // the crown never gets thinner than the picture can show: leaflets widen with distance
  c=vec4(mist(shade(k,P,nrm(n),V,id<.5?0.:.35,id<.5?0.:.6,vec3(0)),P),1.);gl_Position=proj(P);}`;
const F_FLAT = /*glsl*/`in vec4 c;void main(){o=c;}`;
const V_BUSH = GLSL_MIST + /*glsl*/`uniform vec4 G;in vec4 aP,aS;out vec4 c;
void main(){vec3 n=nrm(position),P=aP.xyz-vec3(G.x,0,0)+position*aS.xyz*aP.w,V=eyeP()-P;float D=length(V);V/=D;vec4 z=noi(P*.11+aS.w+vec3(G.x*.11,0,0),0.);
  n=nrm(n+(z.rbr-.5)*1.4);gShadow=0.;gAO=mix(.35,1.,sat(position.y*.8+.5))*(.5+z.g*.7);gWrap=.2;gRim=.2;
  c=vec4(mist(shade(mix(vec3(.026,.052,.012),vec3(.085,.115,.026),z.g),P,n,V,.1,.1,vec3(0)),P),1.);gl_Position=proj(P);}`;

const V_MOTU = /*glsl*/`uniform vec4 G;out vec3 P,N;void main(){P=position-vec3(G.x,0,0);N=normal;gl_Position=proj(P);}`;
const F_MOTU = GLSL_MIST + /*glsl*/`uniform vec4 G;in vec3 P,N;
void main(){vec3 X=P+vec3(G.x,0,0),V=eyeP()-P;float D=length(V);V/=D;vec4 a=noid(X,.06,D),b=noid(X,.4,D);gShadow=0.;gRim=.1;
  vec3 sand=mix(vec3(.62,.55,.43),vec3(.76,.70,.58),a.b)*(.9+.2*b.r);sand=mix(sand*vec3(.55,.52,.48),sand,smoothstep(.28,.75,P.y+(a.r-.5)*.4));
  o=vec4(mist(shade(mix(sand,vec3(.045,.065,.020),smoothstep(1.7,2.3,P.y+(a.r-.5)*.8)),P,nrm(N+(b.rgb-.5)*.3),V,.1,0.,vec3(0)),P),1);}`;

// lagoon: shallow water over coral sand. It lies a hand's breadth higher than the sea outside, as the breakers keep filling it
const V_LAG = /*glsl*/`uniform vec4 G;out vec3 P;out vec2 k;void main(){P=position-vec3(G.x,0,0);k=color.rg;gl_Position=proj(P);}`;
const F_LAG = GLSL_MIST + /*glsl*/`uniform vec4 G;in vec3 P;in vec2 k; // k.x = across the lagoon 0 reef .. 1 beach, k.y = deep water of the pass
void main(){vec3 X=P+vec3(G.x,0,0),V=eyeP()-P;float D=length(V);V/=D;
  vec4 a=noid(X,.0023,D),b=noid(vec3(X.x,0,X.z*.6),.017,D),c=noid(vec3(X.xz,G.y*.4),.07,D);
  float heads=smoothstep(.56,.66,b.g*.6+a.b*.5)*smoothstep(.02,.12,k.x),deep=max(smoothstep(.35,.70,sin(3.1416*k.x)*.75+(a.r-.5)*.9)*.55,k.y);
  vec3 L=(sunAt(P)*max(L_SUN.y,.12)*.9+ambient(vec3(0,1,0)))*.3183;
  vec3 w=mix(vec3(.30,.78,.70),vec3(.035,.47,.55),deep);w=mix(w,vec3(.012,.14,.26),k.y*.85);w=mix(w,vec3(.06,.24,.22),heads*.7);
  vec3 n=nrm(vec3((c.r-.5)*.22,1.,(c.b-.5)*.22));vec3 R=reflect(-V,n);R.y=abs(R.y)+.06;
  float f=.02+.45*pow(1.-max(dot(n,V),0.),5.);
  vec3 col=mix(w*L*1.25,sky(nrm(R)),f)+sunAt(P)*pow(max(dot(nrm(R),L_SUN),0.),90.)*.8;
  // lace of foam that drifts in from the reef
  col=mix(col,L*2.1,smoothstep(.075,.0,k.x)*smoothstep(.42,.62,b.r*.5+c.g*.5)*.9*(1.-k.y));
  o=vec4(mist(haze(col,P),P),1);}`;

// breakers: rows of swell that climb the reef's outer slope, topple and run in as white water. One strip per row, all the way along the reef
const ROWS = 5, PERIOD = 11.5;
const BR = /*glsl*/`uniform vec4 G;in vec4 aP;
float n1(vec2 p,float s){return noi(vec3(p,s),0.).r;}
// s = where the row is, metres past the reef's lip (- outside), h = height, b = how broken, z = place along the reef
void row(float z,out float s,out float h,out float b,out float gap){
  float u=G.y/PER+aP.x/ROWS_,i=floor(u),f=fract(u);s=-190.+285.*f+(n1(vec2(z*.0011,i*.37),.3)-.5)*70.;
  gap=smoothstep(70.,190.,abs(z-ZPASS));float e=n1(vec2(z*.0023,i*.61),.7),m=n1(vec2(z*.011,i*.23),.1);
  float top=mix(1.5,3.3,e)*mix(.45,1.,gap),t0=-34.+52.*(m-.5);
  b=smoothstep(t0-6.,t0+10.,s)*gap;h=top*smoothstep(-190.,-45.,s)*mix(1.,.62*smoothstep(95.,-10.,s),smoothstep(t0,t0+45.,s));
}
`.replace(/PER\b/, PERIOD.toFixed(1)).replace('ROWS_', ROWS + '.').replace('ZPASS', PASS + '.');
const V_BRK = BR + /*glsl*/`out vec3 P,N;out vec4 k;
void main(){float z=position.z,v=part.x,s,h,b,g;row(z,s,h,b,g);
  // section: long back, steep front that curls while it breaks
  float x=mix(-26.,14.,v),c=x>0.?exp(-x*x/18.):exp(-x*x/110.);float lip=b*(1.-smoothstep(4.,30.,s+20.))*c*c;
  P=vec3(position.x+s+x+lip*2.6-G.x,h*c*(1.+.25*lip)-.25,z);float e=x>0.?-x/9.:-x/55.;N=nrm(vec3(-h*c*e,1.,0.));k=vec4(v,b,h*c,s);gl_Position=proj(P);}`;
const F_BRK = GLSL_MIST + /*glsl*/`uniform vec4 G;in vec3 P,N;in vec4 k;
void main(){vec3 X=P+vec3(G.x,0,0),V=eyeP()-P,n=nrm(N);float D=length(V);V/=D;
  vec4 a=noid(vec3(X.x-k.w,X.y*2.,X.z),.05,D),b=noid(vec3(X.x-k.w,X.y*2.-G.y*1.5,X.z),.21,D);
  float fr=smoothstep(.62,.72,k.x),fo=k.y*smoothstep(.30,.48,a.g*.5+b.g*.4+.55*fr*k.y+.25*smoothstep(.3,.65,k.x)-.12);
  vec3 L=(sunAt(P)*max(dot(n,L_SUN)*.6+.4,.0)+ambient(n))*.3183,up=sunAt(P)*.3183;
  vec3 w=mix(vec3(.010,.10,.14),vec3(.05,.42,.42),smoothstep(.4,2.6,k.z)*smoothstep(.35,.65,k.x))*(L+up*.5);
  vec3 q=nrm(n+(a.rbr-.5)*.3),R=reflect(-V,q);R.y=abs(R.y);w=mix(w,sky(R),.02+.6*pow(1.-max(dot(q,V),0.),5.));
  o=vec4(mist(haze(mix(w,L*2.75*(.72+.4*b.g),fo),P),P),1);if(k.z<.02&&fo<.02)discard;}`;
// spray that the wind tears off the falling crest
const V_SPR = BR + /*glsl*/`out vec3 P;out vec4 k;void main(){float z=position.z,v=part.x,s,h,b,g;row(z,s,h,b,g);float y=v*(1.6+3.2*n1(vec2(z*.02,G.y*.05),.4))*h*.55;
  P=vec3(position.x+s+2.-v*v*7.-G.x,h*.7+y,z);k=vec4(v,b*(1.-smoothstep(-10.,45.,s)),h,s);gl_Position=proj(P);}`;
const F_SPR = GLSL_MIST + /*glsl*/`uniform vec4 G;in vec3 P;in vec4 k;void main(){vec3 X=P+vec3(G.x,0,0);float D=distance(P,eyeP());
  vec4 a=noid(vec3(X.x*.5,X.y-G.y*1.2,X.z)+vec3(0,k.w*.1,0),.055,D),b=noid(vec3(X.x*.5,X.y-G.y*2.,X.z),.17,D);
  float w=k.y*(1.-k.x)*smoothstep(0.,.12,k.x)*smoothstep(.36,.70,a.g*.6+b.g*.4+(1.-k.x)*.22)*.8;if(w<.004)discard;
  vec3 L=(sunAt(P)*.75+ambient(vec3(0,1,0)))*.3183;o=vec4(mist(haze(L*2.5,P),P)*w,w);}`;

// waterfall: a thread of white that comes apart as it falls
const V_FALL = /*glsl*/`uniform vec4 G;out vec3 P;out vec4 q;void main(){P=position-vec3(G.x,0,0);q=part;gl_Position=proj(P);}`;
const F_FALL = GLSL_MIST + /*glsl*/`uniform vec4 G;in vec3 P;in vec4 q;void main(){float D=distance(P,eyeP()),y=P.y+G.y*17.;
  vec4 a=noid(vec3(q.y*.9,y*.012,3.),1.,D),b=noid(vec3(q.y*2.3,y*.034,7.),1.,D);float e=1.-abs(q.y),w=smoothstep(.0,.45,e)*smoothstep(.20,.62,a.r*.6+b.g*.5+e*.35-.1*q.x)*mix(.95,.45,q.x)*smoothstep(0.,.06,q.x)*smoothstep(1.,.9,q.x)*(.45+.8*b.r);
  if(q.z*32767.>1.5)w=.13*pow(e,1.5)*smoothstep(0.,.3,q.x)*smoothstep(1.,.45,q.x)*(.5+a.g); // mist at its foot
  vec3 L=(sunAt(P)*.4+ambient(vec3(0,1,0))*1.1)*.3183;w*=.72;o=vec4(mist(haze(L*1.5,P),P)*w,w);}`;

// high islands far out: only their outline, in the haze
const V_FAR = /*glsl*/`uniform vec4 G;out vec3 P,N;out vec4 k;void main(){P=position-vec3(G.x,0,0);N=normal;k=color;gl_Position=proj(P);}`;
const F_FAR = GLSL_MIST + /*glsl*/`in vec3 P,N;in vec4 k;void main(){vec3 V=normalize(eyeP()-P);gShadow=0.;gRim=0.;gAO=k.r;o=vec4(mist(shade(vec3(.045,.075,.030),P,nrm(N),V,0.,0.,vec3(0)),P),1);}`;

export function createShore(ctx, G, isle) {
  const objects = [], jobs = [], rnd = rng(31), u = { G }, E = () => ctx.empty();
  const add = (o, order) => { const m = ctx.mesh(E(), ctx.mat({ uniforms: u, ...o }), order); objects.push(m); return m; };
  const parts = new Parts(G), many = (n, o, order) => { const m = ctx.mat({ uniforms: u, ...o }); return Array.from({ length: n }, () => { const q = ctx.mesh(E(), m, order); objects.push(q); return q; }); };
  const palms = { vs: V_PALM, fs: F_FLAT, side: 'both' }, mPalm = many(6, palms, ORD.SOLID + 4), mGrove = many(16, palms, ORD.SOLID + 4), mBush = many(6, { vs: V_BUSH, fs: F_FLAT }, ORD.SOLID + 4), mMotu = add({ vs: V_MOTU, fs: F_MOTU }, ORD.SOLID + 5), mLag = add({ vs: V_LAG, fs: F_LAG, side: 'both' }, ORD.SOLID + 7), mBrk = add({ vs: V_BRK, fs: F_BRK, side: 'both' }, ORD.SOLID + 5), mFar = add({ vs: V_FAR, fs: F_FAR, side: 'both' }, ORD.SOLID + 7);
  const mSpr = add({ vs: V_SPR, fs: F_SPR, blend: 'mix', side: 'both' }, ORD.MIX + 4), mFall = add({ vs: V_FALL, fs: F_FALL, blend: 'mix', side: 'both' }, ORD.WATER + 1);
  jobs.push(() => {
    const L = [], far = [], B = [], put = (x, z, y, hmin, hmax, to = L) => to.push([x, y - .2, z, hmin + (hmax - hmin) * rnd(), rnd() * 6.283, rnd(), 0, 0]);
    for (const [a, b, l, w] of MOTU) for (let i = 0; i < l * 1.0; i++) { const x = a + (rnd() * 2 - 1) * w * 1.4, z = b + (rnd() * 2 - 1) * l, y = motuY(x, z); if (y < 1.25) continue; if (rnd() < .62) put(x, z, y, 9, 17); if (y > 1.7) B.push([x + 4 * rnd(), y + .4, z + 4 * rnd(), 1.6 + 2.4 * rnd(), 1 + .5 * rnd(), .75 + .4 * rnd(), 1 + .5 * rnd(), rnd() * 9]); }
    for (let i = 0; i < 2600; i++) { const z = -3600 + 8600 * rnd(); let x = 1500, y; while (x < 3400 && (y = isle.height(x, z)) < 1.6) x += 8; x += 6 + 90 * rnd() ** 2; y = isle.height(x, z); if (y > 1 && y < 30) put(x, z, y, 10, 19, far); }
    herd(parts, mPalm, palm(rnd, 8), L, 20); herd(parts, mGrove, palm(rnd, 4, 13, 1.25), far, 20); herd(parts, mBush, merge([ball({ sub: 2, disp: (x, y, z) => 1 + .30 * vn(x * 2.3 + 5, y * 2.3 + z * 3.1) + .2 * vn(x * 6 + 5, y * 5 + z * 7.1) })]), B, 6);
  });
  jobs.push(() => {
    const P = []; for (const [a, b, l, w] of MOTU) P.push(sheet(90, 26, false, (s, t) => { const z = b + (s * 2 - 1) * l * 1.15, x = a + (t * 2 - 1) * w * 1.9; return [x, motuY(x, z), z]; })); for (const p of P) turnUp(p); mMotu.geometry = merge(P);
    // the lagoon, from the reef to the beach
    const c = [], g = sheet(420, 40, false, (s, t) => { const z = -5200 + 12000 * s, x0 = reefX(z) + 26; let x1 = 1500; while (x1 < 3600 && isle.height(x1, z) < .4) x1 += 40; const e = ss(150, 60, Math.abs(z - PASS)), bay = Math.max(e, ss(260, 120, Math.abs(z - PASS)) * ss(.6, 1, t)); c.push(t, bay, 0, 1); return [x0 + (x1 + 60 - x0) * t, .22, z]; }); g.c = c; turnUp(g); mLag.geometry = merge([g]);
    const zs = 520, strip = sheet(zs, 18, false, (s, t) => { const z = -3400 + 7800 * s; return [reefX(z), 0, z, t, 0, 0]; }); const list = []; for (let i = 0; i < ROWS; i++) list.push([i, 0, 0, 0, 0, 0, 0, 0]); const geo = merge([strip]); mBrk.geometry = inst(geo, list);
    mSpr.geometry = inst(merge([sheet(zs, 5, false, (s, t) => { const z = -3400 + 7800 * s; return [reefX(z), 0, z, t, 0, 0]; })]), list);
  });
  jobs.push(() => { // far islands: degrees round from +z, km away, half width and height in m
    const P = []; for (const [az, d, w, h, sd] of [[-11, 17, 3300, 820, 3], [-19.5, 23, 2600, 520, 9], [171, 26, 5200, 900, 5]]) { const a = az * Math.PI / 180, cx = Math.sin(a) * d * 1000, cz = Math.cos(a) * d * 1000, rx = Math.cos(a), rz = -Math.sin(a);
      const g = sheet(120, 14, false, (s, t) => { const u = s * 2 - 1, r = Math.max(0, 1 - Math.abs(u) ** 1.7) * (.42 + .42 * fbm(u * 2.1 + sd, sd, 5) + .5 * Math.exp(-(((u + .15) / .22) ** 2))), y = h * r * (1 - t) + 2, f = 1400 * t * (1 + .6 * vn(u * 9 + sd, t * 3)); return [cx + rx * u * w - Math.sin(a) * f, y * (1 + .25 * vn(u * 16, t * 5 + sd)), cz + rz * u * w - Math.cos(a) * f]; }); turnUp(g); g.c = []; for (let v = 0; v < g.p.length / 3; v++) g.c.push(.8, 0, 0, 1); P.push(g); }
    mFar.geometry = merge(P);
  });
  jobs.push(() => { // the steepest long drop of a stream that he can see
    const H = isle.H, S = isle.stream, rec = isle.rec, eye = [600, 4, 520], seen = (x, y, z) => { for (let i = 1; i < 60; i++) { const f = 1 - i / 60 * .75; if (isle.height(eye[0] + (x - eye[0]) * f, eye[2] + (z - eye[2]) * f) > eye[1] + (y - eye[1]) * f + 2) return false; } return true; };
    const best = []; for (let k = 0; k < NX * NZ; k++) { if (S[k] < 5500 || H[k] < 200) continue; const i = k % NX, j = k / NX | 0, x = X0 + i * C, z = Z0 + j * C, az = Math.atan2(x - eye[0], z - eye[2]) * 57.3; if (x > 4600 || az < 28 || az > 118) continue; let b = k; for (let q = 0; q < 14; q++) b = rec[b]; const drop = H[k] - H[b]; if (drop < 130) continue; best.push([drop * (1.4 - Math.hypot(x - eye[0], z - eye[2]) / 5000), k]); }
    best.sort((a, b) => b[0] - a[0]); const P = [], used = []; isle.falls.length = 0;
    for (const [, k] of best) { const x = X0 + k % NX * C, z = Z0 + (k / NX | 0) * C; if (used.some((u) => Math.hypot(u[0] - x, u[1] - z) < 420) || !seen(x, H[k], z)) continue; const pts = []; let b = k; for (let q = 0; q < 15; q++) { pts.push([X0 + b % NX * C, H[b], Z0 + (b / NX | 0) * C]); b = rec[b]; } if (!seen(...pts[9])) continue; used.push([x, z]); isle.falls.push(pts[5]);
      const dx = x - eye[0], dz = z - eye[2], l = Math.hypot(dx, dz), rx = dz / l, rz = -dx / l, sm = pts.map((p, i) => { const a = pts[Math.max(0, i - 2)], c = pts[Math.min(14, i + 2)]; return p.map((v, e) => (a[e] + 2 * v + c[e]) / 4); }), W = 1.7 + l * .0007;
      P.push(sheet(28, 4, false, (s, t) => { const f = s * 13.99, i = f | 0, g = f - i, e = t * 2 - 1, w = W * (1 + 1.1 * s); const p = [0, 1, 2].map((e) => sm[i][e] * (1 - g) + sm[i + 1][e] * g); return [p[0] + rx * w * e - dx / l * 16, p[1] + 7, p[2] + rz * w * e - dz / l * 16, s, e, 0]; }, 1));
      const f = sm[14]; P.push(sheet(8, 8, false, (s, t) => { const e = t * 2 - 1; return [f[0] + rx * 60 * e - dx / l * 24, f[1] - 10 + 75 * s, f[2] + rz * 60 * e - dz / l * 24, s, e, 0]; }, 2)); if (used.length == 2) break; }
    if (P.length) mFall.geometry = merge(P);
  });
  return { objects, jobs, parts };
}
// sheets of ground: normals up
function turnUp(g) { for (let k = 0; k < g.i.length; k += 3) { const a = g.i[k] * 3, b = g.i[k + 1] * 3, c = g.i[k + 2] * 3, p = g.p; if ((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]) < 0) { const s = g.i[k + 1]; g.i[k + 1] = g.i[k + 2]; g.i[k + 2] = s; } } }
