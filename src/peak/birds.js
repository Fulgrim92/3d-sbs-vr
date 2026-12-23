// Birds of the ridge: a bearded vulture (and its mate far out) riding the lift, a flock of alpine choughs, a skein of bar-headed geese.
//
// ONE RIG FOR ALL. Every bird is built by the same few functions below from a table of measures: body and head as a loft, the arm of the
// wing as an aerofoil covered with small feathers, then real separate feathers on top (fewer in the far levels; 10 primaries, the secondaries, greater coverts, 8 or 12 tail
// feathers), each a cambered strip that knows its root (attribute rt = root x, y, z and its angle, 0 = straight back, 1.57 = straight out).
// The vertex shader (RIG) moves them in the order of the real joints: feather, wrist, elbow and shoulder, and folds the wing for a dive or a rest.
//   iC = beat phase, beat strength, fold 0..1, load (lift / weight: bends the wing tips up)     iD = head yaw, pitch, roll, and tail steering
//   (vulture) or legs out 0..1 (chough). On the ground (fold 1) phase and strength swing the legs instead.
//
// FLIGHT. The vultures fly along closed curves worked out once while loading: the ground track is given, the speed over the ground follows from
// a constant energy (v^2 / 2 + g y) and the wind, and pitch, bank and load from the acceleration of the air path, so tan(bank) = v^2 / (g r) holds
// everywhere and the bird points into its own airstream while the wind carries it along. The choughs are flown one by one as small gliders with
// lift, drag, stall and a limited rate of roll; each minds its seven nearest neighbours, whatever their distance.
//
// Sources. Bearded vulture: span 2.31 to 2.83 m, mass 4.5 to 7.8 kg, tail .43 to .52 m, wing chord .72 to .91 m (Ferguson-Lees and Christie, as quoted
// in Wikipedia). Wing area .80 m2, best glide about 1:15 and sink about .9 m/s at 13 m/s are estimates for this size and thin air (.72 kg/m3).
// Wing beats: Pennycuick 1996, f = m^(3/8) g^(1/2) b^(-23/24) S^(-1/3) rho^(-3/8): vulture 2.9 Hz, chough 6.3 Hz, goose about 5 Hz for steady level flight;
// the vulture's lazy single strokes are taken slower (2 Hz, estimate), the geese at 4.5 Hz (estimate). Alpine chough: .37 m, .19 to .24 kg, wing .25 to .27 m;
// wing area .062 m2 (estimate). Seven topological neighbours: Ballerini et al. 2008 (PNAS 105, 1232), found for starlings, borrowed for the choughs.
// Geese: V with the wing beat running back along the arms so that each wing tip follows the wavy path of the one ahead: Portugal et al. 2014 (Nature 505, 399),
// measured on ibises; they pass 130 m away, closer than such a flock would come, so that a headset can still show them; spacing from the theory of a fixed wing's wake (tips level or slightly overlapping), loosened a little.
import { BufferAttribute } from 'three';
import { ORD } from '../ocean/core.js';
import { loft, fin, ball, tube, merge, normals, n as num, smooth } from '../ocean/mesh.js';
import { ground as siteGround, CHORTEN, POLE } from './site.js';
import { POST, POLE2, EDGE } from './camp.js';

const G = 9.81, TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), sat = (x) => cl(x, 0, 1), ss = smooth;
// ids of the parts
const BODY = 0, EYE = 2, BILL = 3, SKIN = 4, SEC = 5, PRI = 6, TAIL = 7, LEG = 8, COV = 9, BEARD = 10;

// ---- building
// one feather: root [x, y, z], angle a, length, half width w, rows along it; out = share of the narrow outer vane, notch = where the outer half gets slimmer
function feather({ at, a, len, w, rows = 8, id, g = 0, out = .36, notch = 0, slim = .6, tip = .8, crown = .1, tilt = .06, droop = 0, base = .5 }) {
  const p = [], q = [], i = [], r = [], sa = Math.sin(a), ca = Math.cos(a);
  for (let k = 0; k <= rows; k++) {
    let t = k / rows; t = 1 - Math.pow(1 - t, 1.35); const cut = notch ? 1 - (1 - slim) * ss(notch, notch + .14, t) : 1;
    const W = w * 2 * (base + (1 - base) * ss(0, .35, t)) * (t > tip ? Math.pow(Math.max(0, 1 - ((t - tip) / (1 - tip)) ** 2), .62) : 1);
    for (let c = -1; c <= 1; c++) {
      const e = c < 0 ? -W * (1 - out) * cut : c > 0 ? W * out * (notch ? .5 + .5 * cut : 1) : 0, l = t * len;
      p.push(at[0] + sa * l + ca * e, at[1] + (c ? 0 : w * crown) + e * tilt + droop * t * t * len, at[2] - ca * l + sa * e); q.push(t, c, id, g); r.push(at[0], at[1], at[2], a);
    }
  }
  for (let k = 0; k < rows; k++) for (let c = 0; c < 2; c++) { const v = k * 3 + c; i.push(v, v + 1, v + 3, v + 1, v + 4, v + 3); }
  return { p, q, i, r };
}
const own = (part) => { part.r = []; for (let v = 0; v < part.p.length; v += 3) part.r.push(part.p[v], part.p[v + 1], part.p[v + 2], 0); return part; };
function flip(a) { const m = { p: a.p.slice(), q: a.q, i: a.i.slice(), r: a.r.slice() }; for (let v = 0; v < m.p.length; v += 3) m.p[v] = -m.p[v]; for (let v = 0; v < m.r.length; v += 4) m.r[v] = -m.r[v]; for (let k = 0; k < m.i.length; k += 3) { const s = m.i[k]; m.i[k] = m.i[k + 1]; m.i[k + 1] = s; } return m; }
function finish(parts) { let n = 0; for (const a of parts) n += a.p.length / 3; const R = new Float32Array(n * 4); let k = 0; for (const a of parts) { R.set((a.r || own(a).r), k); k += a.r.length; } const g = merge(parts); g.setAttribute('rt', new BufferAttribute(R, 4)); return g; }
const mix = (a, b, t) => a + (b - a) * t, hyp2 = (a, b) => Math.sqrt(a * a + b * b), hyp3 = (a, b, c) => Math.sqrt(a * a + b * b + c * c); // Math.hypot boxes its arguments: garbage in every frame

// a wing from a table: x = [body, wrist, end of the hand], le(x) = leading edge z, arm = depth of the covered part, sec / pri = lists of feathers
function wing(s, k, parts) {
  const add = (f) => parts.push(f, flip(f)), [x0, xw, x1] = s.x, y = s.y, fine = k > .6, low = k < .3, e = k * (s.res || 1);
  const q = (x) => s.le(x) - s.arm(x) * .55; // where the quills are rooted
  const skin = own(fin({ id: SKIN, seg: [num(16, e, low ? 3 : 4), num(6, e, 2)], thick: s.thick, tip: .3, lead: (t, o = []) => { const x = mix(x0, x1, t); o[0] = x; o[1] = y; o[2] = s.le(x); return o; }, trail: (t, o = []) => { const x = mix(x0, x1, t); o[0] = x; o[1] = y - s.thick * .1; o[2] = s.le(x) - s.arm(x) * (low ? 1.5 : 1); return o; }, cup: (t, c) => -s.thick * .55 * Math.sin(Math.PI * Math.pow(c, .7)) * (1 - .6 * t) }));
  add(skin);
  const nS = num(s.nS, k, low ? 2 : 5), nP = num(s.nP, Math.sqrt(k), low ? 3 : 6), dS = s.nS / nS, dP = Math.sqrt(s.nP / nP);
  for (let i = 0; i < nS; i++) { const u = i / (nS - 1), x = mix(x0 + .02 * xw, xw * .98, u); add(feather({ at: [x, y - s.thick * .18, q(x)], a: mix(-.06, .13, u), len: s.secL(u) - (s.le(x) - q(x)), w: s.secW * dS, rows: num(6, e, low ? 1 : 2), id: SEC, g: u, out: .42, tip: .84, droop: -.02, tilt: .05 })); }
  for (let i = 0; i < nP; i++) {
    const g = i / (nP - 1), x = mix(xw, x1 * .985, Math.pow(g, .9)), a = s.priA(g);
    add(feather({ at: [x, y - s.thick * (.12 + .16 * g), mix(q(xw), s.le(x1) - s.arm(x1) * .35, g)], a, len: s.priL(g), w: s.priW * mix(1.05, .8, g) * dP, rows: num(10, e, low ? 2 : 3), id: PRI, g, out: mix(.42, .27, g), notch: g > .35 ? mix(.62, .4, g) : 0, slim: .62, tip: .74, base: .62, tilt: .05 }));
  }
  if (fine) for (const up of [1, -1]) { // greater coverts lie over the roots of the flight feathers, above and below
    for (let i = 0; i < s.nC; i++) { const u = i / (s.nC - 1), x = mix(x0 + .05 * xw, x1 * .97, u), h = Math.max(0, (x - xw) / (x1 - xw)); add(feather({ at: [x, y + s.thick * (up > 0 ? .16 : -.34) * (1 - .5 * h), s.le(x) - s.arm(x) * .62], a: h > 0 ? mix(.12, 1.05, h) : .02 + .1 * u, len: s.covL * (1 - .1 * h), w: s.covW, rows: 3, id: COV, g: up > 0 ? 1 : 0, out: .45, tip: .6, tilt: .05 * up, droop: -.05 * up })); }
  }
}
function tail(s, k, parts) { const N = num(s.n || 12, k < .3 ? .2 : Math.sqrt(k), 2); for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1, m = Math.abs(u); parts.push(feather({ at: [u * s.r + 1e-5, s.y - m * s.w * .10, s.z], a: u * s.fan, len: s.L(m), w: s.w * Math.sqrt((s.n || 12) / N) * 1.1, rows: num(8, k * (s.n ? .6 : 1), 3), id: TAIL, g: m, out: .5, tip: s.tip, base: .6, tilt: -.07 * Math.sign(u) })); } }

const V = { // bearded vulture, metres
  wing: { x: [.055, .63, .90], y: .045, thick: .050, nS: 18, nP: 10, nC: 16, covL: .120, covW: .027, secW: .036, priW: .043,
    le: (x) => .15 + .10 * ss(.08, .60, x) - .075 * ss(.62, .92, x), arm: (x) => .205 - .05 * ss(.1, .5, x) - .135 * ss(.52, .90, x),
    secL: (u) => .385 - .015 * u - .02 * ss(.3, 0, u), priA: (g) => .14 + 1.20 * Math.pow(g, .74), priL: (g) => .325 + .325 * Math.pow(Math.sin(Math.min(1, g / .84) * Math.PI / 2), 1.2) - .12 * ss(.82, 1, g) },
  tail: { r: .038, y: .012, z: -.27, w: .033, fan: .235, tip: .70, L: (m) => .47 - .17 * Math.pow(m, 1.15) }
};
function vulture(k) {
  const L = 1.16, K = [[.44, .013, .040, .006], [.415, .024, .054, -.003], [.385, .033, .064, -.012], [.35, .038, .069, -.018], [.31, .042, .066, -.030], [.265, .054, .066, -.052], [.21, .076, .073, -.086], [.14, .100, .088, -.118], [.05, .112, .094, -.136], [-.05, .106, .088, -.132], [-.16, .084, .070, -.106], [-.26, .056, .046, -.066], [-.35, .026, .026, -.028]];
  const body = loft({ len: L, id: BODY, from: .5 - .44 / L, to: .5 + .35 / L, nose: .03, tail: .06, crowd: .25, seg: [num(40, k, 9), num(20, k, 6)], keys: K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) }), P = [body];
  // the bill: deep, long, with a strong hook
  P.push(loft({ len: L, id: BILL, from: .5 - .515 / L, to: .5 - .425 / L, nose: .1, tail: .02, seg: [num(12, k, 4), num(10, k, 5)], keys: [[.515, .004, .010, -.012], [.505, .007, .020, -.012], [.485, .0105, .033, .000], [.455, .0135, .040, .002], [.425, .016, .045, .001]].map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .55]) }));
  if (k > .5) {
    for (const s of [1, -1]) P.push(ball({ r: .0112, sub: 2, id: EYE, at: [s * .0268, .042, .396], squash: [.55, 1, 1] }));
    for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1; P.push(tube({ id: BEARD, seg: [3, 3], end: 'round', pts: [[u * .010, .008, .446, .0036], [u * .014, -.016, .452 + .006 * Math.cos(i * 5), .0030], [u * .018 + .003 * Math.sin(i * 9), -.050 + .012 * Math.abs(u) + .006 * Math.sin(i * 7), .438 + .008 * Math.cos(i * 4), .0006]] })); }
    // feathered legs and feet, tucked under the tail
    for (const s of [1, -1]) { P.push(loft({ len: L, id: BODY, from: .5 + .06 / L, to: .5 + .30 / L, nose: .3, tail: .2, seg: [9, 9], keys: [[.06, .028, -.085, -.150], [.16, .034, -.078, -.142], [.25, .020, -.052, -.094], [.30, .012, -.045, -.068]].map((r) => [.5 + r[0] / L, r[1], r[2], r[3]]) }));
      const o = P[P.length - 1].p; for (let v = 0; v < o.length; v += 3) o[v] += s * .046;
      for (let t = -1; t < 2; t++) P.push(tube({ id: LEG, seg: [3, 4], pts: [[s * .046, -.056, -.285, .008], [s * .046 + t * .012, -.055, -.325, .008], [s * .046 + t * .014, -.066, -.362, .003]] })); }
  }
  tail(V.tail, k, P); return P;
}
const C = { // alpine chough
  wing: { res: .62, x: [.018, .150, .225], y: .014, thick: .016, nS: 9, nP: 10, nC: 0, covL: .04, covW: .012, secW: .0135, priW: .0125,
    le: (x) => .040 + .022 * ss(.03, .15, x) - .020 * ss(.155, .23, x), arm: (x) => .066 - .012 * ss(.06, .14, x) - .042 * ss(.13, .225, x), secL: (u) => .140 - .004 * u, priA: (g) => .16 + 1.20 * Math.pow(g, .9), priL: (g) => .110 + .095 * Math.pow(Math.sin(Math.min(1, g / .82) * Math.PI / 2), 1.2) - .035 * ss(.75, 1, g) },
  tail: { n: 8, r: .010, y: .004, z: -.075, w: .0145, fan: .20, tip: .84, L: (m) => .150 - .018 * m * m }
};
function chough(k) {
  const L = .37, K = [[.130, .006, .024, .012], [.118, .0135, .031, .003], [.100, .0175, .034, -.003], [.080, .0185, .030, -.010], [.055, .026, .028, -.024], [.020, .034, .031, -.036], [-.020, .033, .028, -.037], [-.060, .023, .018, -.025], [-.095, .010, .008, -.008]], low = k < .3;
  const P = [loft({ len: L, id: BODY, from: .5 - .130 / L, to: .5 + .095 / L, nose: .05, tail: .08, crowd: .1, seg: [num(18, k, 6), num(10, k, low ? 4 : 5)], keys: K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) })];
  if (!low) P.push(loft({ len: L, id: BILL, from: .5 - .160 / L, to: .5 - .124 / L, nose: .2, tail: .02, seg: [num(5, k, 2), num(6, k, 3)], keys: [[.160, .001, .010, .006], [.150, .0035, .018, .009], [.137, .005, .0225, .0105], [.124, .0065, .025, .011]].map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) }));
  if (k > .6) for (const s of [1, -1]) P.push(ball({ r: .0040, sub: 1, id: EYE, at: [s * .0148, .0195, .112], squash: [.6, 1, 1] }));
  if (!low) for (const s of [1, -1]) { const x = s * .014, S = k > .6 ? 4 : 3; P.push(tube({ id: LEG, seg: [3, S], end: 'open', pts: [[x, -.022, -.018, .0075], [x, -.044, -.026, .0036], [x, -.056, -.018, .0026], [x, -.100, -.012, .0026]] }));
    if (k > .6) for (const [dx, dz] of [[-.009, .026], [0, .031], [.009, .026], [0, -.018]]) P.push(tube({ id: LEG, seg: [2, 3], pts: [[x, -.099, -.012, .0026], [x + dx * .5, -.0985, -.012 + dz * .5, .0024], [x + dx, -.101, -.012 + dz, .0010]] })); }
  tail(C.tail, k, P); wing(C.wing, k, P); return finish(P);
}
function goose() { // seen from 120 m and more: few triangles, right outline. Wings are single sheets
  const L = .74, P = [loft({ len: L, id: BODY, from: 0, to: 1, nose: .05, tail: .05, seg: [9, 5], keys: [[0, .008, .030, .014], [.06, .026, .046, -.002], [.12, .022, .036, -.006], [.30, .026, .032, -.024], [.42, .070, .058, -.066], [.62, .084, .062, -.086], [.82, .050, .044, -.046], [1, .030, .012, .000]] })];
  const p = [], q = [], i = [], S = [[.05, .13, -.16], [.30, .17, -.13], [.50, .13, -.13], [.74, -.05, -.12]];
  S.forEach((s, k) => { p.push(s[0], .035, s[1], s[0], .035, s[2]); q.push(k / 3, 0, SKIN, 0, k / 3, 1, SKIN, 1); if (k) i.push(k * 2 - 2, k * 2, k * 2 - 1, k * 2, k * 2 + 1, k * 2 - 1); });
  const w = own({ p, q, i }); P.push(w, flip(w)); return finish(P);
}

// ---- the rig. Macros of each species: SHX SHY shoulder, WRX WRZ wrist, FEA feather length that sets the bend, NECK (pivot height, from z, to z), FLAP and HAND
// stroke of arm and hand in radians, DIH angle of the held wing, TLZ root of the tail, BEND how soft the feathers are
const RIG = /*glsl*/`in vec4 rt;
void rot(inout vec2 p,inout vec2 n,vec2 at,float a){float c=cos(a),s=sin(a);p-=at;p=at+vec2(c*p.x-s*p.y,s*p.x+c*p.y);n=vec2(c*n.x-s*n.y,s*n.x+c*n.y);}
void rig(inout vec3 p,inout vec3 n,vec4 C,vec4 D){
  int id=partId(part);float s=rt.x<0.?-1.:1.,am=C.y*(1.-smoothstep(.55,.95,C.z)),dn=sin(C.x),up=max(-dn,0.),load=C.w+am*1.5*dn;
  if(id==4||id==5||id==6||id==9){
    vec3 r=vec3(abs(rt.x),rt.yz);p.x*=s;n.x*=s;float f=clamp(C.z+am*.26*up,0.,1.),full=smoothstep(.45,1.,f),b=1.42*f,h=smoothstep(WRX*.84,WRX*1.02,r.x),w=clamp((r.x-SHX)/(WRX-SHX),0.,1.);
    if(id!=4){
      // the feather bends under its load, the outermost most, and closes up as the hand folds
      vec2 d=p.xz-r.xz;float k=load*BEND*(id==6?.35+part.w:.18);if(id==9)k=load*BEND*.1;p.y+=k*dot(d,d)/FEA;n.xz-=d*2.*k/FEA;n=nrm(n);
      rot(p.xz,n.xz,r.xz,h*b*(1.-rt.w/1.42)+(id==6?.05*(load-1.)*(part.w-.4):0.));
    }
    // wrist: sweeps back, and lags behind the arm in the stroke
    rot(p.xz,n.xz,vec2(WRX,WRZ),-b*h);
    rot(p.xy,n.xy,vec2(WRX,SHY),h*(-.07+.035*load+am*(HAND*cos(C.x-1.)-.45*up)-.05*f));
    // arm: brings the wrist forward for a fast glide, folds up at rest
    rot(p.xz,n.xz,vec2(SHX,.0),smoothstep(0.,.4,w)*.55*f*(1.-full));p.x-=(min(r.x,WRX)-SHX)*.86*full;
    // twist: the leading edge goes down in the downstroke; when steering one wing gets more lift than the other
    rot(p.yz,n.yz,vec2(SHY,WRZ*.6),w*(.26*am*dn+TWIST));
    float a=FLAP*am*(cos(C.x)+.12)+DIH+.02*(load-1.);
    rot(p.xy,n.xy,vec2(SHX,SHY),a*smoothstep(SHX*.7,SHX*2.,r.x)*(1.-full)-full*1.12*smoothstep(.0,.3,w+.3));
    p.x*=s;n.x*=s;
  }else if(id==7){
    float a=abs(rt.w);rot(p.xz,n.xz,rt.xz,rt.w*SPREAD);vec2 d=p.xz-rt.xz;p.y+=.10*load*dot(d,d)*BEND/FEA;
    rot(p.xy,n.xy,vec2(0.,rt.y),STEER);
  }else if(id==8){
    #ifdef LEGS
    float e=LEGS;p=mix(vec3(s*.010,-.012,-.030)+(p-vec3(s*.014,-.022,-.018))*.55,p,e);rot(p.yz,n.yz,vec2(-.022,-.018),(1.-e)*1.62+sin(C.x+(s>0.?0.:3.1416))*.5*C.y*smoothstep(.9,1.,C.z)*e);
    #endif
  }else{
    // neck: turned over its whole length, so nothing breaks
    float w=smoothstep(NECK.y,NECK.z,position.z);vec2 z=vec2(0,NECK.x);
    rot(p.xy,n.xy,z,-D.z*w);rot(p.yz,n.yz,NECK.xy,-D.y*w);rot(p.zx,n.zx,vec2(NECK.y,0),D.x*w);
  }
  p.y-=.05*FLAP*WRX*am*cos(C.x);
}
`;
const D_V = '#define SHX .075\n#define SHY .045\n#define WRX .63\n#define WRZ .20\n#define FEA .6\n#define BEND .17\n#define NECK vec3(.0,.17,.37)\n#define FLAP .52\n#define HAND .34\n#define DIH -.03\n#define TWIST D.w*s*.13\n#define SPREAD (.28*(load-1.)-.35*C.z)\n#define STEER D.w*.55\n';
const D_C = '#define SHX .022\n#define SHY .014\n#define WRX .150\n#define WRZ .052\n#define FEA .2\n#define BEND .20\n#define NECK vec3(.004,.05,.10)\n#define FLAP .85\n#define HAND .5\n#define DIH .07\n#define TWIST 0.\n#define SPREAD (.55*(load-.8)*(1.-C.z)-.6*C.z)\n#define STEER D.z*.25\n#define LEGS D.w\n';
const D_G = '#define SHX .06\n#define SHY .035\n#define WRX .36\n#define WRZ .12\n#define FEA .4\n#define BEND .1\n#define NECK vec3(.0,.17,.37)\n#define FLAP .62\n#define HAND .42\n#define DIH .04\n#define TWIST 0.\n#define SPREAD 0.\n#define STEER 0.\n';

const V_BIRD = RIG + /*glsl*/`out vec3 P,N,M;out vec4 q;out vec3 R;flat out vec3 B;
void main(){vec3 p=position,n=normal;q=part;M=p;R=vec3(rt.w,normal.y,abs(rt.x));rig(p,n,iC,iD);P=toWorld(p);N=qrot(iB,n);B=qrot(iB,vec3(0,0,-1));gl_Position=proj(P);}`;
// overlapping feathers: u.x across, u.y towards the tail. Gives place along the feather (0 root .. 1 tip), across (-1..1), a random number
const F_PLUME = /*glsl*/`in vec3 P,N,M,R;in vec4 q;flat in vec3 B;
vec3 plume(vec2 u){
  float r=floor(u.y),y=u.y-r,x=fract(u.x+.5*mod(r+1.,2.))-.5;
  if(y<.62*(1.-4.*x*x)){r-=1.;y+=1.;}else x=fract(u.x+.5*mod(r,2.))-.5;
  return vec3(y/(1.+.62*(1.-4.*x*x)),x*2.,h11(floor(u.x+.5*mod(r,2.))*7.13+r*157.7+300.));
}
// every small feather is a little roof: raised at its tip, sloping to both sides. B = the way to the tail in the world
vec3 roof(vec3 n,vec3 f,float k){vec3 t=nrm(B-n*dot(B,n));return nrm(n+k*(t*(smoothstep(.75,1.,f.x)*.9-.22)+cross(n,t)*f.y*.45));}
`;
const F_VULT = F_PLUME + /*glsl*/`
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),gl=.3,tl=0.;gWrap=.12;
  bool thin=id==5||id==6||id==7||id==9;float side=thin?dot(n,V):R.y;bool under=side<0.;
  if(id==5||id==6||id==7){
    // flight feathers: slate above with a silvery bloom, browner and paler below, a pale shaft
    float t=q.x,x=q.y,w=id==6?.038:.034,sh=max(.045,.6*px/w),ed=smoothstep(.55,1.,abs(x));
    vec4 z=noid(vec3(t*2.+q.w*7.,x*.35,q.w*3.),1.6,D);
    c=under?mix(vec3(.105,.096,.090),vec3(.050,.045,.043),smoothstep(.35,1.,t)):mix(vec3(.060,.062,.072),vec3(.030,.030,.034),max(ed*.8,smoothstep(.5,1.,t)));
    c*=.75+.5*z.r;c*=1.-(under?.25:.45)*smoothstep(.1,1.,under?x:-x);
    float bar=sin((t*190.+abs(x)*9.)*3.);n=nrm(n+.05*bar*(1.-smoothstep(.0004,.0018,px))*V.yzx);
    c=mix(c,vec3(.50,.44,.35),smoothstep(sh*1.6,sh*.6,abs(x))*min(1.,.05/sh)*(under?.9:.75)*(1.-.6*t));
    tl=.55;gl=under?.2:.35;gAO=under?.9:1.;
  }else if(id==4||id==9){
    // coverts: blackish, every feather with a pale streak along its shaft
    vec3 f=id==9?vec3(q.x,q.y,h11(R.z*911.)):plume(vec2(M.x*24.+3.,pow(q.y,.85)*5.6));if(id==9)under=q.w<.5;
    float k=1.-smoothstep(.004,.022,px),st=max(.11,px*30.);
    c=mix(vec3(.036,.035,.038),vec3(.060,.060,.068),smoothstep(.1,.6,f.x)*(under?.3:1.))*(.7+.6*f.z);c*=1.-.6*smoothstep(.72,1.,f.x)*k;
    float line=smoothstep(st*1.5,st*.5,abs(f.y))*smoothstep(.15,.45,f.x)*smoothstep(1.02,.86,f.x)*min(1.,.11/st);
    c=mix(c,under?vec3(.40,.31,.21):vec3(.46,.40,.32),line*(.55+.35*k));
    c=mix(c,vec3(.24,.13,.060),smoothstep(.16,.0,q.y)*(id==4?.55:0.)); // rusty leading edge
    if(id==4)n=roof(n,f,k*.8);else tl=.3;gl=.2;gRim=.5;
  }else if(id==3){float t=smoothstep(.44,.51,M.z);c=mix(vec3(.21,.22,.25),vec3(.060,.058,.066),t);c*=1.-.6*smoothstep(.0025,.0005,abs(M.y-.010-.1*(M.z-.44)));gl=.62;}
  else if(id==10){c=vec3(.012,.011,.012);gl=.35;}
  else if(id==8){c=vec3(.17,.17,.20);gl=.3;}
  else if(id==2){float r=length(M.zy-vec2(.396,.042))/.0112;c=mix(vec3(.004),vec3(.82,.58,.16),smoothstep(.34,.42,r));c=mix(c,vec3(.72,.030,.012),smoothstep(.62,.70,r));gl=.95;gWrap=0.;}
  else{
    // body: dark back, breast and neck coloured by iron-rich mud, cream head, black mask from the eye to the bristles
    float a=atan(M.y+.02,abs(M.x)),z=M.z;vec4 w=noid(vec3(a*.55,M.x*2.,z*.8),1.7,D),v=noid(vec3(a*2.6,M.x*3.,z*2.2),2.,D);
    float neck=smoothstep(.16,.33,z);vec3 f=plume(vec2(a*mix(5.5,4.5,neck)+9.,(.5-z)*mix(21.,30.,neck))+(w.gb-.5)*vec2(1.1,1.3));float k=1.-smoothstep(.003,.018,px);
    vec3 rust=mix(vec3(.46,.165,.040),vec3(.62,.31,.11),w.r),cream=mix(vec3(.72,.49,.26),vec3(.78,.64,.45),smoothstep(.29,.40,z+.04*(w.b-.5)));
    c=mix(rust,cream,smoothstep(.19,.37,z+.10*(w.r-.5)));c=mix(c,vec3(.66,.42,.21),smoothstep(-.12,-.30,z)*.5);
    float back=smoothstep(-.012,.030,M.y-.10*smoothstep(.17,.27,z)-.10*smoothstep(-.18,-.34,z)*0.+(v.r-.5)*.03);
    vec3 dk=mix(vec3(.032,.031,.034),vec3(.052,.052,.060),f.z);dk=mix(dk,vec3(.42,.36,.28),smoothstep(.24,.08,abs(f.y))*smoothstep(.2,.5,f.x)*.6*k);
    c=mix(c,dk,back);float barb=sin((f.y*(1.4-f.x)+f.x*.3)*42.+f.z*6.);c*=1.-k*.30*smoothstep(.66,1.,f.x);c*=(.80+.4*v.r)*(.86+.28*f.z)*(1.+.13*barb*(1.-smoothstep(.0008,.003,px)));
    vec2 e=vec2(z-.396,M.y-.042);float m=length(e*vec2(1.,1.35)+vec2(-.012,.004))-.026;m=min(m,max(abs(e.y+.006-.12*e.x)-.012,-e.x));m=min(m,max(abs(M.y-.056-.10*(z-.36))-.0045,abs(z-.35)-.050));
    c=mix(c,vec3(.014,.013,.014),smoothstep(.0045,-.0015,m+(v.b-.5)*.006)*smoothstep(.27,.31,z));
    n=roof(n,f,k*.6);gWrap=.3;gl=.16;
  }
  n=facing(n,V);if(thin){n=nrm(n+V*.25);gRim=.5;}
  o=vec4(shade(c,P,n,V,gl,tl,vec3(0)),1);
}`;
const F_CHOUGH = F_PLUME + /*glsl*/`
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),gl=.5,tl=0.,ir=1.;
  if(id==3){c=vec3(.86,.56,.035);gl=.55;gWrap=.2;ir=0.;}
  else if(id==8){c=M.y>-.04?vec3(.02):vec3(.62,.085,.020);gl=.45;ir=0.;}
  else if(id==2){c=vec3(.012,.008,.006);gl=1.;ir=0.;}
  else{
    float x=q.y;c=vec3(.021,.020,.022);
    if(id==5||id==6||id==7){float under=step(dot(n,V),0.);c=mix(c,vec3(.040,.037,.037),under);c*=1.-.5*smoothstep(.1,1.,under>.5?x:-x);tl=.35;ir=.7*(1.-under);gl=.02;}
    else{vec2 u=id==4?vec2(M.x*70.,q.y*5.):vec2(atan(M.y,abs(M.x))*5.,(.2-M.z)*62.);vec3 f=plume(u+9.);float k=1.-smoothstep(.0012,.006,px);c*=1.-k*.5*smoothstep(.7,1.,f.x);n=roof(n,f,k*.36);gRim=.25;gl=.05;}
  }
  n=facing(n,V);if(id>4&&id<8){n=nrm(n+V*.35);gRim=.3;} // edge-on feathers do not mirror the sky
  // thin films in the barbules: a soft green to violet sheen that changes with the angle
  vec3 H=nrm(L_SUN+V);float h=max(dot(n,H),0.),e=max(dot(n,V),0.);vec3 T=mix(vec3(.55),.5+.5*cos(6.2832*(vec3(.02,.36,.62)+.75*e+.25*h)),.45);
  vec3 em=ir*T*(sunAt(P)*pow(h,14.)*step(0.,dot(n,L_SUN))*.014+ambient(n)*.008);
  o=vec4(shade(c,P,n,V,gl,tl,em),1);
}`;
// geese: two or three pixels wide, so they are lit per vertex, never thinner than a pixel, and paler instead
const V_GOOSE = RIG + /*glsl*/`out vec4 c;
void main(){
  vec3 p=position,n=normal;int id=partId(part);float s=part.x;rig(p,n,iC,iD);
  vec3 P=toWorld(p),V=nrm(eyeP()-P);float D=distance(P,uC.xyz),px=pix(D);n=facing(nrm(qrot(iB,n)),V);
  vec3 a=id==4?mix(vec3(.66,.65,.64),vec3(.030,.028,.028),max(smoothstep(.55,.95,s),part.y*.85)):s<.13?vec3(.75):s<.38?vec3(.12,.11,.10):mix(vec3(.62,.61,.59),vec3(.80),step(position.y,-.02));
  gWrap=.4;c=vec4(shade(a,P,n,V,0.,id==4?.6:0.,vec3(0)),1.);
  // widen: wings fore and aft, the body all round
  float w=id==4?.15:.05,g=max(w,px*.5)/w;vec3 q=id==4?qrot(iB,vec3(0,0,(part.y<.5?1.:-1.)*w*(g-1.))):qrot(iB,vec3(normal.x,normal.y,0))*w*(g-1.);
  c*=pow(1./g,.45)*iD.w;gl_Position=proj(P+q);
}`;

// ---- flight paths of the vultures
// pts = closed B-spline of the track over the ground [x, y, z]; v0 = airspeed at the mean height. Returns samples at a fixed rate: position, air direction, roll, load
const HZ = 10, COL = 8;
export function track(pts, v0, wx, wz, floor) {
  const blow = (p) => floor ? 1.15 + .72 * Math.exp(-((p[0] - 2) ** 2 + (p[2] - 6) ** 2) / 190) : 1; // the wind runs faster over the edge: up to 1.8 times is usual over a crest (estimate)
  const N = pts.length, P = [0, 0, 0], S = (u, o) => { u = ((u % N) + N) % N; const i = u | 0, t = u - i, a = pts[i], b = pts[(i + 1) % N], c = pts[(i + 2) % N], d = pts[(i + 3) % N], q = 1 - t, w0 = q * q * q / 6, w1 = (3 * t * t * t - 6 * t * t + 4) / 6, w2 = (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, w3 = t * t * t / 6; for (let k = 0; k < 3; k++) o[k] = w0 * a[k] + w1 * b[k] + w2 * c[k] + w3 * d[k]; return o; };
  const A = [0, 0, 0], us = [], dt = 1 / 20; let u = 0, y0 = 0; for (const p of pts) y0 += p[1] / N;
  while (u < N && us.length < 60000) { us.push(u); S(u, P); S(u + .01, A); const dx = (A[0] - P[0]) * 100, dy = (A[1] - P[1]) * 100, dz = (A[2] - P[2]) * 100, l = Math.hypot(dx, dy, dz) || 1, b = blow(P), tw = (dx * wx + dz * wz) / l * b, va = Math.sqrt(Math.max(81, v0 * v0 - 2 * G * (P[1] - y0) * .6)); u += dt * (tw + Math.sqrt(Math.max(0, va * va - (wx * wx + wz * wz) * b * b + tw * tw))) / l; }
  const T = Math.round(us.length / 20 * HZ), k = us.length / T, X = new Float32Array(T * COL), X0 = [], at = (i) => X0[((i % T) + T) % T];
  for (let i = 0; i < T; i++) { const f = i * k, j = f | 0, a = us[j], b = j + 1 < us.length ? us[j + 1] : N, o = S(a + (b - a) * (f - j), []); if (floor) o[1] = Math.max(o[1], floor(o[0], o[2]) + 1.7); X0.push(o); }
  for (let pass = 0; pass < 2; pass++) { const Y = X0.map((_, i) => (at(i - 2)[1] + 2 * at(i - 1)[1] + 3 * at(i)[1] + 2 * at(i + 1)[1] + at(i + 2)[1]) / 9); for (let i = 0; i < T; i++) X0[i][1] = Y[i]; }
  for (let i = 0; i < T; i++) {
    const p = at(i), a = at(i - 1), b = at(i + 1), a2 = at(i - 3), b2 = at(i + 3), h = HZ / 2, g = blow(p); let vx = (b[0] - a[0]) * h - wx * g, vy = (b[1] - a[1]) * h, vz = (b[2] - a[2]) * h - wz * g; const v = Math.hypot(vx, vy, vz); vx /= v; vy /= v; vz /= v;
    const e = HZ * HZ / 9; let fx = (b2[0] + a2[0] - 2 * p[0]) * e, fy = (b2[1] + a2[1] - 2 * p[1]) * e + G, fz = (b2[2] + a2[2] - 2 * p[2]) * e; const al = fx * vx + fy * vy + fz * vz; fx -= vx * al; fy -= vy * al; fz -= vz * al;
    const c = Math.hypot(vx, vz), rx = vz / c, rz = -vx / c, side = fx * rx + fz * rz, upw = (fy * c - (fx * vx + fz * vz) / c * vy); // right of the bird, level; and the up axis across the path
    X.set([p[0], p[1], p[2], vx, vy, vz, Math.atan2(side, upw), Math.hypot(side, upw) / G], i * COL);
  }
  return { X, T, dur: T / HZ };
}
function sample(tr, t, o) { // smooth in between
  const X = tr.X, T = tr.T; let f = t * HZ % T; if (f < 0) f += T; if (!(f < T)) f = 0; const i = f | 0, x = f - i, a = (i ? i - 1 : T - 1) * COL, b = i * COL, c = (i + 1) % T * COL, d = (i + 2) % T * COL, x2 = x * x, x3 = x2 * x, w0 = -.5 * x3 + x2 - .5 * x, w1 = 1.5 * x3 - 2.5 * x2 + 1, w2 = -1.5 * x3 + 2 * x2 + .5 * x, w3 = .5 * x3 - .5 * x2;
  for (let k = 0; k < COL; k++) o[k] = X[a + k] * w0 + X[b + k] * w1 + X[c + k] * w2 + X[d + k] * w3;
}
// quaternion of a bird that looks along f with its back along u, nose raised by a
const U = new Float64Array(7); // nose, back, pitch: handed over in a typed register, for a call that is not inlined boxes its doubles
function pose(Q, k) {
  const fx = U[0], fy = U[1], fz = U[2], ux = U[3], uy = U[4], uz = U[5], c = Math.cos(U[6]), s = Math.sin(U[6]), zx = fx * c + ux * s, zy = fy * c + uy * s, zz = fz * c + uz * s, yx = ux * c - fx * s, yy = uy * c - fy * s, yz = uz * c - fz * s, xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx, t = xx + yy + zz;
  let x, y, z, w; if (t > 0) { const q = Math.sqrt(t + 1) * 2; w = q / 4; x = (yz - zy) / q; y = (zx - xz) / q; z = (xy - yx) / q; } else if (xx > yy && xx > zz) { const q = Math.sqrt(1 + xx - yy - zz) * 2; w = (yz - zy) / q; x = q / 4; y = (yx + xy) / q; z = (zx + xz) / q; } else if (yy > zz) { const q = Math.sqrt(1 + yy - xx - zz) * 2; w = (zx - xz) / q; x = (yx + xy) / q; y = q / 4; z = (zy + yz) / q; } else { const q = Math.sqrt(1 + zz - xx - yy) * 2; w = (xy - yx) / q; x = (zx + xz) / q; y = (zy + yz) / q; z = q / 4; }
  Q[k] = x; Q[k + 1] = y; Q[k + 2] = z; Q[k + 3] = w;
}
// the pair: long passes to and fro along the lip, one low over the viewer's camp; and wide circles far out over the abyss
export const TRACK = [[-6, 1.3, 25], [.5, -.3, 15.4], [11, -.6, 13.2], [28, .8, 14.6], [53, 2.4, 13.6], [92, 3.5, 24.6], [85.6, 4, 63], [52, 4, 82], [18, 3.4, 73], [10.4, 3.4, 45], [-17, 5, 35], [-44.5, 6.5, 46], [-59, 6, 69.5], [-51, 6, 92], [-16.5, 5.5, 78], [-5, 4.5, 60], [-3.6, 3, 43], [-3.4, 1.8, 29], [-2.6, .6, 16], [-1.6, .05, 9.4], [1.2, -.25, 5.4], [5.4, -.25, 3.2], [9.8, .2, 1.9], [16, 1, 1.6], [26, 2, 4], [48.4, 3, 9.5], [92, 3.5, 19], [88.4, 4, 56], [58.4, 3.6, 77.6], [24, 3, 73], [8.7, 4, 45.6], [-23, 5.5, 42], [-47.4, 6, 59], [-53, 6, 83.5], [-40, 5, 97], [-12, 4, 79], [-7, 3, 58], [-7, 2, 40]];
// from the second round on he stands at the edge himself: the same course, but the pass over the camp becomes one along the lip
export const LATER = TRACK.map((p, i) => ({ 18: [1.5, .7, 18.5], 19: [6, .2, 16], 20: [11, .1, 14], 21: [15.5, .3, 11.5], 22: [20, .8, 9], 23: [26, 1.4, 7.5] }[i] || p));
export const FAR = [[-86, 26, 110], [-45, 28, 89], [-2, 30, 100], [11, 32, 140], [-18, 34, 172], [-61, 34, 164], [-78, 32, 126], [-32, 30, 97], [22, 27, 110], [63, 24, 143], [49, 24, 189], [9, 25, 199], [-45, 26, 178], [-105, 26, 148]];
export const PASS = 41.4, SWAP = 103; // seconds after arrival when the vulture is nearest


const N = 40, NEAR7 = 7, FLY = 0, LAND = 1, SIT = 2, UP = 3;
export function create(ctx) {
  const W = ctx.water, floor = (x, z) => (ctx.ground || siteGround)(x, z), rnd = ctx.rnd, range = ctx.range, wd = W.windDir, WIND = 5.5, objects = [], jobs = [], focus = new Float32Array(3);
  // ---- vultures
  const mv = (cast) => ctx.mat({ vs: V_BIRD, fs: F_VULT, swarm: true, side: 'both', defs: D_V, cast }), vul = ctx.swarm({ n: 2, radius: 1.5, dist: [38], mat: [mv(true), mv()] }), gv = [], tr = [null, null, null], off = [0, 0, 0], S = new Float32Array(COL), head = new Float32Array(6), last = new Float32Array(2);
  let P; const calm = () => { for (const p of P) normals(p); }; jobs.push(() => { P = vulture(1); }, calm, () => { wing(V.wing, 1, P); }, calm, () => { gv.push(finish(P)); }, () => { P = vulture(.34); wing(V.wing, .34, P); gv.push(finish(P)); vul.setGeo(gv); P = null; }, () => { tr[0] = track(TRACK, 12.4, wd[0] * WIND, wd[1] * WIND, siteGround); let b = 1e9, k = 0; for (let i = 0; i < tr[0].T; i++) { const X = tr[0].X, j = i * COL, d = hyp3(X[j], X[j + 1], X[j + 2]); if (d < b) { b = d; k = i; } } off[0] = k / HZ - PASS; }, () => { tr[2] = track(LATER, 12.4, wd[0] * WIND, wd[1] * WIND, siteGround); sample(tr[0], SWAP + off[0], S); let b = 1e9, k = 0; for (let i = 0; i < tr[2].T; i++) { const X = tr[2].X, j = i * COL, d = Math.hypot(X[j] - S[0], X[j + 1] - S[1], X[j + 2] - S[2]); if (d < b) { b = d; k = i; } } const X = tr[2].X, j = k * COL, n = (k + 1) % tr[2].T * COL, dx = X[n] - X[j], dz = X[n + 2] - X[j + 2]; off[2] = (k + ((S[0] - X[j]) * dx + (S[2] - X[j + 2]) * dz) / (dx * dx + dz * dz)) / HZ - SWAP; }, () => { tr[1] = track(FAR, 14.5, wd[0] * WIND, wd[1] * WIND, null); });
  objects.push(...vul.objects);
  function soar(i, t, dt, cam) {
    const c0 = i == 0 && t > SWAP ? 2 : i; sample(tr[c0], t + off[c0], S); const A = vul.A, C = vul.C, D = vul.D, k = i * 4; let fx = S[3], fy = S[4], fz = S[5]; const l = 1 / hyp3(fx, fy, fz); fx *= l; fy *= l; fz *= l;
    // tiny corrections: gusts tip the bird, the tail answers a little later
    const w = t + i * 31, gust = .035 * Math.sin(w * 1.93) + .025 * Math.sin(w * 3.31 + 1) + .012 * Math.sin(w * 6.1), roll = S[6] + gust, rate = cl((roll - last[i]) / Math.max(dt, .001), -1.5, 1.5); last[i] = roll;
    const c = hyp2(fx, fz), rx = fz / c, rz = -fx / c, ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx, cr = Math.cos(roll), sr = Math.sin(roll), yx = ux * cr + rx * sr, yy = uy * cr, yz = uz * cr + rz * sr, xx = rx * cr - ux * sr, xy = -uy * sr, xz = rz * cr - uz * sr;
    A[k] = S[0]; A[k + 1] = S[1] + .05 * Math.sin(w * 1.4); A[k + 2] = S[2]; A[k + 3] = 1; U[0] = fx; U[1] = fy; U[2] = fz; U[3] = yx; U[4] = yy; U[5] = yz; U[6] = .05 + .06 * (S[7] - 1); pose(vul.Q, k);
    // now and then two slow deep strokes
    const e = w % 23 - 6, b = e > 0 && e < 1.5 ? Math.sin(e / 1.5 * Math.PI) : 0; C[k] = e * 1.333 * TAU + 1.6; C[k + 1] = .85 * Math.sqrt(b); C[k + 2] = .13 + .08 * Math.sin(w * .37) + .05 * Math.sin(w * .91); C[k + 3] = S[7] + .16 * Math.sin(w * 2.3) + .1 * Math.sin(w * 3.7);
    // the head keeps level and watches the viewer, or else the slope below
    const vx = cam[0] - A[k], vy = cam[1] - A[k + 1], vz = cam[2] - A[k + 2], lx = vx * xx + vy * xy + vz * xz, ly = vx * yx + vy * yy + vz * yz, lz = vx * fx + vy * fy + vz * fz, d = hyp3(vx, vy, vz), yaw = Math.atan2(lx, lz), see = i == 0 && d < 34 && Math.abs(yaw) < 2.2, j = i * 3, q = 1 - Math.exp(-dt * 4.5);
    const step = Math.sin(Math.floor(w / 1.7) * 12.9) * .6, ty = see ? cl(yaw, -1.35, 1.35) : step, tp = see ? cl(Math.atan2(ly, hyp2(lx, lz)), -.8, .6) : -.28;
    head[j] += (ty - head[j]) * q; head[j + 1] += (tp - head[j + 1]) * q; head[j + 2] += (cl(-roll * .75, -.8, .8) * Math.cos(head[j]) - head[j + 2]) * q;
    D[k] = head[j]; D[k + 1] = head[j + 1]; D[k + 2] = head[j + 2]; D[k + 3] += (cl(rate * .5 + gust * 3, -.6, .6) - D[k + 3]) * q;
  }

  // ---- choughs
  const mc = (cast) => ctx.mat({ vs: V_BIRD, fs: F_CHOUGH, swarm: true, side: 'both', defs: D_C, cast }), far = mc(), fl = ctx.swarm({ n: N, radius: .45, dist: [8, 21], cap: [4, 9], mat: [mc(true), far, far] }), gc = [];
  for (const k of [1, .5, .2]) jobs.push(() => { gc.push(chough(k)); if (gc.length == 3) fl.setGeo(gc); }); objects.push(...fl.objects);
  const A = fl.A, Q = fl.Q, C = fl.C, D = fl.D, v = new Float32Array(N * 3), up = new Float32Array(N * 3), near = new Int16Array(N * NEAR7), nd = new Float32Array(NEAR7), st = new Uint8Array(N), tm = new Float32Array(N), sd = new Float32Array(N), mood = new Uint8Array(N), mt = new Float32Array(N), pl = new Float32Array(3 * 18), tl = new Float32Array(3), tt = new Float32Array(3), slot = new Int8Array(N).fill(-1), hd = new Float32Array(3), goal = new Float32Array(6), hop = new Float32Array(3);
  const snow = ctx.snow || floor;
  const SPOT = [2.3, 5.9, 2.4, 1.1, 2.6, 7.4], LEGH = .098, top = floor(CHORTEN[0], CHORTEN[1]) + 3.2; // where they come down, and how high they stand
  const wires = new Float32Array([[CHORTEN, POST], [POST, POLE], [CHORTEN, POLE2], [EDGE, POLE], [CHORTEN], [POST], [POLE], [POLE2]].flatMap(([a, b]) => [a[0], b ? 2 : -1.6, a[1], ...(b ? [b[0], 1.8, b[1]] : [a[0], a == CHORTEN ? top : 2.1, a[1]])])); // strings of flags and their posts: two ends each
  for (let i = 0; i < N; i++) {
    const k = i * 4, j = i * 3, a = i * 2.4; A[k] = 5 + Math.cos(a) * range(2, 9); A[k + 1] = range(1, 7); A[k + 2] = 22 + Math.sin(a) * range(2, 9); A[k + 3] = range(.93, 1.07); v[j] = Math.sin(a) * 10; v[j + 2] = -Math.cos(a) * 10; up[j + 1] = 1; sd[i] = range(0, 100); mt[i] = range(1, 9); C[k] = range(0, 6); C[k + 1] = 0; C[k + 3] = 1; D[k + 3] = 0; D[k] = D[k + 1] = D[k + 2] = 0; tm[i] = 3;
  }
  for (let s = 0; s < 3; s++) { slot[s] = s; if (s < 2) { const k = s * 4, a = 2 + s * 2; st[s] = SIT; tm[s] = s ? 58 : 27; A[k] = SPOT[s * 2]; A[k + 2] = SPOT[s * 2 + 1]; C[k + 2] = 1; C[k + 3] = 0; D[k + 3] = 1; v[s * 3] = Math.sin(a); v[s * 3 + 2] = Math.cos(a); goal[s * 2] = A[k]; goal[s * 2 + 1] = A[k + 2]; } }
  const lift = (x, y, z) => { const d = z - 12 - Math.max(0, -x - 5) * 1.35; return 2.7 * Math.exp(-d * d / 260) * Math.max(0, 1 - Math.max(0, y) / 26); }; // updraft over the edge, m/s (estimate)
  // the same three for the flock, free of garbage: the plan of the ground on a grid of 1 m, the wind of each bird looked up now and then
  const E = new Float64Array(3), GR = new Float32Array(96 * 96), wnd = new Float32Array(N).fill(WIND); for (let r = 0; r < 96; r += 24) jobs.push(() => { for (let j = r; j < r + 24; j++) for (let i = 0; i < 96; i++) GR[j * 96 + i] = floor(i - 48, j - 24); });
  const under = () => { const x = cl(E[0] + 48, 0, 94.99), z = cl(E[2] + 24, 0, 94.99), i = x | 0, j = z | 0, a = x - i, b = z - j, k = j * 96 + i; E[1] = (GR[k] * (1 - a) + GR[k + 1] * a) * (1 - b) + (GR[k + 96] * (1 - a) + GR[k + 97] * a) * b; };
  let caps = 4, mid = 9;
  function sorted(i) { // the seven nearest, however far they are
    const k = i * 4, x = A[k], y = A[k + 1], z = A[k + 2], b = i * NEAR7; let c = 0;
    for (let o = 0; o < N; o++) { if (o == i || st[o] == SIT) continue; const p = o * 4, dx = A[p] - x, dy = A[p + 1] - y, dz = A[p + 2] - z, d = dx * dx + dy * dy + dz * dz; let e = c < NEAR7 ? c++ : d < nd[NEAR7 - 1] ? NEAR7 - 1 : -1; if (e < 0) continue; while (e > 0 && nd[e - 1] > d) { nd[e] = nd[e - 1]; near[b + e] = near[b + e - 1]; e--; } nd[e] = d; near[b + e] = o; }
  }
  const VC = 9.6, STALL = 5.6; // speed of best glide and of the stall at n = 1, m/s (from the wing loading, estimates)
  let turnNo = 0;
  function fly(i, t, dt, cam) {
    const k = i * 4, j = i * 3, x = A[k], y = A[k + 1], z = A[k + 2]; let vx = v[j], vy = v[j + 1], vz = v[j + 2]; const s = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1, wv = wnd[i], wx = wd[0] * wv, wz = wd[1] * wv, wl = z - 12 - Math.max(0, -x - 5) * 1.35, wy = 2.7 * Math.exp(-wl * wl / 260) * Math.max(0, 1 - Math.max(0, y) / 26), hx = vx / s, hy = vy / s, hz = vz / s;
    // the flock's place wanders in and out over the edge
    const down = st[i] == FLY && slot[i] >= 0 && tm[i] <= 0, cx = down ? SPOT[slot[i] * 2] : 3 + 9 * Math.sin(t * .11), cy = down ? 1.5 : 5 + 2.4 * Math.sin(t * .17 + 1), cz = down ? SPOT[slot[i] * 2 + 1] + 4 : 16 + 5 * Math.sin(t * .083 + 2); let dx = cx - x, dy = cy - y, dz = cz - z, d = Math.sqrt(dx * dx + dz * dz) + .1, turn = (i & 1 ? 1 : -1) * (i % 5 ? 1 : -1), c0 = Math.sqrt(hx * hx + hz * hz) + .01, lat = (dx * hz - dz * hx) / (d * c0), ahead = dx * hx + dz * hz > 0;
    // home is behind: turn hard to the nearer side; ahead: aim a little past it, so that all circle round it
    const pull = Math.min(12, Math.max(0, d - 2) * .85) * (ahead ? cl(lat * 1.4, -1, 1) : Math.abs(lat) < .25 ? turn : Math.sign(lat)) + 2.2 * turn; let ax = hz / c0 * pull, az = -hx / c0 * pull, ay = cl(dy * 1.3 - (vy + wy) * 1.5, -6, 13), n = 0, mx = 0, my = 0, mz = 0, px = 0, py = 0, pz = 0;
    if ((i + turnNo) % 4 == 0) { sorted(i); wnd[i] += (W.wind(x, z, t) - wnd[i]) * .3; } E[0] = x; E[2] = z; under(); const g0y = E[1];
    for (let e = i * NEAR7, q = e + NEAR7; e < q; e++) { const o = near[e]; if (o == i || st[o] == SIT) continue; const p = o * 4, u = o * 3, ex = A[p] - x + (v[u] - vx) * .25, ey = A[p + 1] - y + (v[u + 1] - vy) * .25, ez = A[p + 2] - z + (v[u + 2] - vz) * .25, r = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-3; n++; mx += v[u]; my += v[u + 1]; mz += v[u + 2]; px += ex; py += ey; pz += ez; if (r < 1.5) { const g = 16 * (1 - r / 1.5) / r; ax -= ex * g; ay -= ey * g; az -= ez * g; } }
    if (n) { ax += (mx / n - vx) * .55 + cl(px / n * .5, -3, 3); ay += (my / n - vy) * .4 + cl(py / n * .5, -2, 2); az += (mz / n - vz) * .55 + cl(pz / n * .5, -3, 3); }
    const sw = t * .9 + sd[i]; ax += 2 * Math.sin(sw) * hz; az -= 2 * Math.sin(sw) * hx; ay += 1.2 * Math.sin(sw * 1.3 + 2);
    // play: a dive on half closed wings, a hard pull out of it, sometimes a roll. It spreads through the flock in waves
    const h = y - g0y, wave = Math.sin(t * .37 + x * .05); mt[i] -= dt; let L = 1, fold = cl((s - 9.5) / 11, 0, .42);
    if (mt[i] <= 0) { if (mood[i] == 0) { const r = rnd(); if (h > 5 && vy > -4 && dy < 4 && d < 26 && wave > -.2 && !down) { mood[i] = r < .72 ? 1 : 3; mt[i] = r < .72 ? .7 + rnd() * .8 : .75; } else mt[i] = 1; } else if (mood[i] == 1) { mood[i] = 2; mt[i] = .55; } else { mood[i] = 0; mt[i] = 1.5 + rnd() * 8; } }
    if (mood[i] == 1) { if (h + (vy + wy) * .9 < 3) mt[i] = 0; L = .18; fold = .74; ay -= 5; } else if (mood[i] == 2) { ay += 13; fold = .12; }
    // keep clear of the ground, the viewer, the flags and the vulture
    const gx = x + (vx + wx) * 1.1, gz = z + (vz + wz) * 1.1, g1 = (E[0] = gx, E[2] = gz, under(), E[1]), h2 = Math.min(h, y + (vy + wy) * .8 - g1); if (h2 < 2.6 && st[i] == FLY) { const f = Math.min(4, 2.6 - h2) * 5; ay += Math.min(16, f * 1.6); E[0] = gx + 1; under(); ax -= cl((E[1] - g1) * f, -14, 14); E[0] = gx; E[2] = gz + 1; under(); az -= cl((E[1] - g1) * f, -14, 14); if (mood[i] == 1) mt[i] = 0; L = 1; }
    for (let q = -1; q < 8; q++) {
      const fx = x + (vx + wx) * .45, fy = y + (vy + wy) * .45, fz = z + (vz + wz) * .45, r0 = q < 0 ? 6.5 : 2.3; let ex = fx - cam[0], ey = fy - cam[1], ez = fz - cam[2];
      if (q >= 0) { const o = q * 6, sx = wires[o + 3] - wires[o], sy = wires[o + 4] - wires[o + 1], sz = wires[o + 5] - wires[o + 2], f = cl(((fx - wires[o]) * sx + (fy - wires[o + 1]) * sy + (fz - wires[o + 2]) * sz) / (sx * sx + sy * sy + sz * sz), 0, 1); ex = fx - wires[o] - sx * f; ey = fy - wires[o + 1] - sy * f; ez = fz - wires[o + 2] - sz * f; }
      const r = Math.sqrt(ex * ex + ey * ey + ez * ez) + .01; if (r < r0) { const g = (q < 0 ? 62 : 34) * (1 - r / r0) / r; ax += ex * g; ay += ey * g + 3 * (1 - r / r0); az += ez * g; }
    }
    { const B = vul.A, ex = x - B[0] + vx * .3, ey = y - B[1], ez = z - B[2] + vz * .3, r = Math.sqrt(ex * ex + ey * ey + ez * ez) + .01; if (r < 4) { const g = 26 * (1 - r / 4) / r; ax += ex * g; ay += ey * g; az += ez * g; } }
    if (st[i] == UP) { ay += 7; fold *= Math.max(0, 1 - tm[i]); }
    F[0] = ax; F[1] = ay; F[2] = az; F[3] = L; F[4] = fold; F[5] = wx; F[6] = wy; F[7] = wz; F[8] = g0y; F[9] = dt; F[10] = t; F[11] = cam[0]; F[12] = cam[1]; F[13] = cam[2]; air(i);
  }
  const F = new Float64Array(14);
  function air(i) {
    const k = i * 4, j = i * 3, x = A[k], y = A[k + 1], z = A[k + 2], L = F[3], wx = F[5], wy = F[6], wz = F[7], g0y = F[8], dt = F[9], t = F[10]; let ax = F[0], ay = F[1], az = F[2], fold = F[4], vx = v[j], vy = v[j + 1], vz = v[j + 2]; const s = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1, hx = vx / s, hy = vy / s, hz = vz / s;
    // what the air can give: lift across the path (stall and strength set the limit), thrust from the wings along it
    ay = cl(ay, -8, 20); const q = Math.min(1, 17 / (Math.sqrt(ax * ax + az * az) + .01)); ax *= q; ay += G; az *= q; const al = ax * hx + ay * hy + az * hz; let ux = ax - hx * al, uy = ay - hy * al, uz = az - hz * al, um = Math.sqrt(ux * ux + uy * uy + uz * uz) + 1e-4; ux /= um; uy /= um; uz /= um;
    let ox = up[j], oy = up[j + 1], oz = up[j + 2], rx = oy * hz - oz * hy, ry = oz * hx - ox * hz, rz = ox * hy - oy * hx; // right = back x nose
    let an = mood[i] == 3 ? (i & 1 ? 8.4 : -8.4) * dt : Math.atan2(ux * rx + uy * ry + uz * rz, ux * ox + uy * oy + uz * oz) * (1 - Math.exp(-dt * 6)); an = cl(an, -8.4 * dt, 8.4 * dt); const ca = Math.cos(an), sa = Math.sin(an); ox = ox * ca + rx * sa; oy = oy * ca + ry * sa; oz = oz * ca + rz * sa;
    const lf = Math.min(cl((ux * ox + uy * oy + uz * oz) * um, 0, 34) * L * (mood[i] == 3 ? .4 : 1), G * (s / STALL) * (s / STALL) * (1 - .6 * fold)), nl = lf / G, drag = G / 15 * ((s / VC) * (s / VC) * (1 - .45 * fold) + nl * nl * (VC / s) * (VC / s)), want = (st[i] == UP ? 9 : 10 + Math.sin(sd[i] * 7) * .8), T = cl((want - s) * 1.6 + drag + G * hy * .8 + (al - G * hy) * .12, 0, 5.2) * (mood[i] == 1 || mood[i] == 3 ? 0 : 1);
    let amp = C[k + 1]; const goalA = T > 1.1 ? .45 + .55 * T / 5.2 : 0; amp += (goalA - amp) * (1 - Math.exp(-dt * (goalA > amp ? 9 : 5))); const th = T * Math.min(1, amp * 1.4);
    vx += (ox * lf + hx * (th - drag)) * dt; vy += (oy * lf + hy * (th - drag) - G) * dt; vz += (oz * lf + hz * (th - drag)) * dt;
    { const f = Math.sqrt(vx * vx + vy * vy + vz * vz); if (f > 20) { const g = 1 - Math.min(.5, (f - 20) * .25 * dt); vx *= g; vy *= g; vz *= g; } } // legs and tail out as air brakes: no dive runs away
    v[j] = vx; v[j + 1] = vy; v[j + 2] = vz; const dw = ox * vx + oy * vy + oz * vz, s2 = vx * vx + vy * vy + vz * vz + 1e-6; ox -= vx * dw / s2; oy -= vy * dw / s2; oz -= vz * dw / s2; const ol = 1 / Math.sqrt(ox * ox + oy * oy + oz * oz); up[j] = ox *= ol; up[j + 1] = oy *= ol; up[j + 2] = oz *= ol;
    A[k] = x + (vx + wx) * dt; A[k + 1] = Math.max(y + (vy + wy) * dt, g0y + .3); A[k + 2] = z + (vz + wz) * dt; { const ex = A[k] - F[11], ey = A[k + 1] - F[12], ez = A[k + 2] - F[13], r = Math.sqrt(ex * ex + ey * ey + ez * ez) + .01; if (r < 2.2) { const g = (2.2 - r) / r * Math.min(1, dt * 26); A[k] += ex * g; A[k + 1] += ey * g * .6; A[k + 2] += ez * g; } } // it slips round the viewer's head
    const s1 = Math.sqrt(s2), e = 1 - Math.exp(-dt * 7);
    U[0] = vx / s1; U[1] = vy / s1; U[2] = vz / s1; U[3] = ox; U[4] = oy; U[5] = oz; U[6] = cl(.05 + .11 * nl * (VC / s1) * (VC / s1), .02, .5) - .03 - (st[i] == UP ? .55 * ss(.7, 1, tm[i]) : 0); pose(Q, k); // the body comes up only as it leaves the ground
    C[k] = (C[k] + TAU * 6.3 * (.72 + .28 * amp) * dt) % TAU; C[k + 1] = amp; C[k + 2] += (fold - C[k + 2]) * e; C[k + 3] += (nl - C[k + 3]) * e;
    const bank = Math.atan2(-ry * ca, Math.max(oy, .15)); D[k] += (.35 * Math.sin(Math.floor(t * .8 + sd[i]) * 7.7) - D[k]) * e; D[k + 1] += (-.12 - D[k + 1]) * e; D[k + 2] += (cl(-bank * .6, -.8, .8) - D[k + 2]) * e; D[k + 3] += (0 - D[k + 3]) * e * .5;
    if (st[i] == UP && (tm[i] -= dt) <= 0) { st[i] = FLY; tm[i] = 6 + rnd() * 22; }
    else if (st[i] == FLY && slot[i] >= 0 && (tm[i] -= dt) <= 0) aim(i);
  }
  // a landing: one smooth curve from here to the spot, tried out first; the bird sets its wings, brakes with a high nose and quick beats, and sits
  const quint = (a, v0, a0, b, v1, T, s, o, q) => { const T2 = T * T, d = b - a, c3 = 10 * d - 6 * v0 * T - 4 * v1 * T - 1.5 * a0 * T2, c4 = -15 * d + 8 * v0 * T + 7 * v1 * T + 1.5 * a0 * T2, c5 = 6 * d - 3 * v0 * T - 3 * v1 * T - .5 * a0 * T2, s2 = s * s; o[q] = a + v0 * T * s + .5 * a0 * T2 * s2 + s2 * s * (c3 + s * (c4 + s * c5)); o[q + 3] = v0 + (a0 * T2 * s + s2 * (3 * c3 + s * (4 * c4 + s * 5 * c5))) / T; o[q + 6] = a0 + (6 * c3 * s + s2 * (12 * c4 + s * 20 * c5)) / T2; };
  const tmp = new Float32Array(9);
  const path = (i, s) => { const b = slot[i] * 18; for (let q = 0; q < 3; q++) quint(pl[b + q], pl[b + 3 + q], 0, pl[b + 6 + q], pl[b + 9 + q], pl[b + 12], s, tmp, q); };
  function aim(i) {
    const k = i * 4, j = i * 3, s = slot[i], b = s * 18, x = SPOT[s * 2] + .5 * Math.sin(tl[s] * 9), z = SPOT[s * 2 + 1] + .4 * Math.cos(tl[s] * 7), y = snow(x, z) + LEGH * A[k + 3], dx = x - A[k], dy = y - A[k + 1], dz = z - A[k + 2], d = hyp3(dx, dy, dz), w = W.wind(A[k], A[k + 2], W.age), vx = v[j] + wd[0] * w, vy = v[j + 1] + lift(A[k], A[k + 1], A[k + 2]), vz = v[j + 2] + wd[1] * w, s0 = hyp3(vx, vy, vz);
    if (d < 7 || d > 24 || dy > -.4 || (vx * dx + vy * dy + vz * dz) < d * s0 * .45 || mood[i]) return;
    const T = 1.75 * d / s0, l = hyp2(dx, dz); pl[b] = A[k]; pl[b + 1] = A[k + 1]; pl[b + 2] = A[k + 2]; pl[b + 3] = vx; pl[b + 4] = vy; pl[b + 5] = vz; pl[b + 6] = x; pl[b + 7] = y; pl[b + 8] = z; pl[b + 9] = dx / l * .5; pl[b + 10] = -.25; pl[b + 11] = dz / l * .5; pl[b + 12] = T;
    for (let q = 1; q < 12; q++) { path(i, q / 12); if (tmp[1] < floor(tmp[0], tmp[2]) + .09 + .8 * (1 - q / 12) || (tmp[0] - F[11]) ** 2 + (tmp[1] - F[12]) ** 2 + (tmp[2] - F[13]) ** 2 < 4.4) return; for (let o = 0; o < 48; o += 6) { const sx = wires[o + 3] - wires[o], sy = wires[o + 4] - wires[o + 1], sz = wires[o + 5] - wires[o + 2], f = cl(((tmp[0] - wires[o]) * sx + (tmp[1] - wires[o + 1]) * sy + (tmp[2] - wires[o + 2]) * sz) / (sx * sx + sy * sy + sz * sz), 0, 1); if (hyp3(tmp[0] - wires[o] - sx * f, tmp[1] - wires[o + 1] - sy * f, tmp[2] - wires[o + 2] - sz * f) < .9) return; } }
    st[i] = LAND; tl[s] = 0; tt[s] = T;
  }
  function land(i, t, dt) {
    const k = i * 4, j = i * 3, s = slot[i]; tl[s] += dt; const u = Math.min(1, tl[s] / tt[s]); path(i, u); A[k] = tmp[0]; A[k + 1] = tmp[1]; A[k + 2] = tmp[2]; const w = W.wind(A[k], A[k + 2], t) * (1 - u * .8);
    let vx = tmp[3] - wd[0] * w, vy = tmp[4], vz = tmp[5] - wd[1] * w; const sp = hyp3(vx, vy, vz) + .01, m = ss(.75, 1, u); // the path through the air, and at the end simply forward
    let fx = mix(vx / sp, pl[s * 18 + 9] * 2, m), fy = mix(vy / sp, 0, ss(.5, .95, u)), fz = mix(vz / sp, pl[s * 18 + 11] * 2, m), l = 1 / hyp3(fx, fy, fz); fx *= l; fy *= l; fz *= l;
    let ux = tmp[6] * (1 - m), uy = Math.max(3, tmp[7] + G), uz = tmp[8] * (1 - m); const al = ux * fx + uy * fy + uz * fz, e = 1 - Math.exp(-dt * 7), e2 = 1 - Math.exp(-dt * 11); ux -= fx * al; uy -= fy * al; uz -= fz * al; l = 1 / hyp3(ux, uy, uz); ux *= l; uy *= l; uz *= l;
    up[j] += (ux - up[j]) * e2; up[j + 1] += (uy - up[j + 1]) * e2; up[j + 2] += (uz - up[j + 2]) * e2; const q = up[j] * fx + up[j + 1] * fy + up[j + 2] * fz; ux = up[j] - fx * q; uy = up[j + 1] - fy * q; uz = up[j + 2] - fz * q; l = 1 / hyp3(ux, uy, uz);
    U[0] = fx; U[1] = fy; U[2] = fz; U[3] = ux * l; U[4] = uy * l; U[5] = uz * l; U[6] = .1 + .75 * ss(.45, .85, u) * (1 - ss(.92, 1, u) * .75); pose(Q, k); v[j] = vx; v[j + 1] = vy; v[j + 2] = vz;
    C[k] = (C[k] + TAU * 6.6 * dt) % TAU; C[k + 1] += ((u > .55 ? .8 : 0) - C[k + 1]) * e; C[k + 2] += ((u > .55 ? 0 : .3) - C[k + 2]) * e; C[k + 3] += (1.3 - C[k + 3]) * e; D[k + 3] += (ss(.55, .8, u) - D[k + 3]) * e2; D[k] *= 1 - e; D[k + 1] += (-.5 * ss(.5, .8, u) - D[k + 1]) * e; D[k + 2] *= 1 - e;
    if (u >= 1) { st[i] = SIT; tm[i] = 14 + rnd() * 26; v[j] = fx; v[j + 1] = 0; v[j + 2] = fz; goal[s * 2] = A[k]; goal[s * 2 + 1] = A[k + 2]; tl[s] = 1; hop[s] = 0; }
  }
  // on the ground: a few steps, a hop, a peck, a look round; the head follows the vulture when it comes by
  function sit(i, t, dt, cam) {
    const k = i * 4, j = i * 3, s = slot[i], e = 1 - Math.exp(-dt * 9), e2 = 1 - Math.exp(-dt * 5); tm[i] -= dt; tl[s] -= dt; let dx = goal[s * 2] - A[k], dz = goal[s * 2 + 1] - A[k + 2]; const d = hyp2(dx, dz);
    if (tl[s] <= 0 && d < .05) { tl[s] = 1.2 + rnd() * 3; if (rnd() < .7) { const a = rnd() * TAU, r = .15 + rnd() * .45; goal[s * 2] = SPOT[s * 2] + Math.cos(a) * r; goal[s * 2 + 1] = SPOT[s * 2 + 1] + Math.sin(a) * r; hd[s] = rnd(); } }
    const go = d > .04 ? 1 : 0; let yaw = Math.atan2(v[j], v[j + 2]), to = go ? Math.atan2(dx, dz) - yaw : 0; to -= Math.round(to / TAU) * TAU; yaw += cl(to, -4 * dt, 4 * dt); v[j] = Math.sin(yaw); v[j + 2] = Math.cos(yaw);
    let y = 0, sp = 0; if (go && Math.abs(to) < .5) sp = Math.min(hd[s] > .45 ? 1.1 : .34, d * 6);
    if (hd[s] > .45 && (sp > 0 || hop[s] > 0)) { hop[s] += dt / .27; const p = hop[s]; if (p >= 1.25) hop[s] = 0; if (p < 1) y = .30 * p * (1 - p); else sp = 0; } else hop[s] = 0; // hops of about a quarter of a second
    A[k] += v[j] * sp * dt; A[k + 2] += v[j + 2] * sp * dt; A[k + 1] = snow(A[k], A[k + 2]) + LEGH * A[k + 3] + y;
    const walk = sp > 0 && y == 0 && hd[s] <= .45 ? 1 : 0; C[k] = (C[k] + dt * 17) % TAU; C[k + 1] += (walk - C[k + 1]) * e; C[k + 2] += ((y > .01 ? .93 : 1) - C[k + 2]) * e2; C[k + 3] += (0 - C[k + 3]) * e;
    const w = t * .9 + i * 3.3, peck = !go && w % 5 > 3.4 ? Math.max(0, Math.sin(w * 9)) : 0, lx = vul.A[0] - A[k], ly = vul.A[1] - A[k + 1], lz = vul.A[2] - A[k + 2], see = hyp3(lx, ly, lz) < 17; let ty = Math.sin(Math.floor(w * 1.4) * 5.1) * 1.1, tp = .12 * Math.sin(Math.floor(w * 1.4) * 3.7); if (see) { ty = Math.atan2(lx, lz) - yaw; ty = cl(ty - Math.round(ty / TAU) * TAU, -1.5, 1.5); tp = cl(Math.atan2(ly, hyp2(lx, lz)), -.2, 1); } else if (go) ty = tp = 0; else if (peck > 0) { ty = .2; tp = -1.15 * peck; }
    const pit = .15 - .30 * peck; tp -= .10; D[k] += (ty - D[k]) * e * 1.3; D[k + 1] += (tp - D[k + 1]) * e; D[k + 2] *= 1 - e; D[k + 3] += (1 - D[k + 3]) * e;
    up[j] = 0; up[j + 1] = 1; up[j + 2] = 0; hp[s] += (pit - hp[s]) * e; U[0] = v[j]; U[1] = 0; U[2] = v[j + 2]; U[3] = 0; U[4] = 1; U[5] = 0; U[6] = hp[s]; pose(Q, k);
    const near = hyp3(lx, ly, lz), him = hyp2(cam[0] - A[k], cam[2] - A[k + 2]); if (near < 7.5 || him < 1.45) tm[i] = 0; // up and away when the great bird comes close, or the viewer
    if (tm[i] <= 0 && (!see || near < 7.5 || him < 1.45)) { st[i] = UP; tm[i] = 1; v[j] = v[j] * 4.5 - wd[0] * 1; v[j + 1] = 3.4; v[j + 2] = v[j + 2] * 4.5 - wd[1] * 1; C[k + 1] = 1; C[k] = 5.5; C[k + 2] = .5; mood[i] = 0; mt[i] = 3; }
  }
  const hp = new Float32Array(3).fill(.3);

  // ---- geese
  const GN = 24, gs = ctx.swarm({ n: GN, radius: 1.2, order: ORD.MIX, mat: ctx.mat({ vs: V_GOOSE, fs: 'in vec4 c;void main(){o=c;}', swarm: true, side: 'both', blend: 'mix', defs: D_G }) }), skein = new Float32Array(4), g0 = new Float64Array(4), g1 = new Float64Array(4); jobs.push(() => gs.setGeo([goose()])); objects.push(...gs.objects);
  const GA = 72 * Math.PI / 180, gx = Math.sin(GA), gz = Math.cos(GA), GV = 18.5, gwx = gx * GV, gwz = gz * GV, AT = 14, GD = 78, GP = 176, HZG = 4.5; // way over the ground, airspeed, the moment and distance in front of the peak, seconds until the next skein
  const lead = (o) => { const t = o[3], g = (GV + wd[0] * WIND * gx + wd[1] * WIND * gz) * t, w = 5 * Math.sin(t * .21) + 1.6 * Math.sin(t * .53 + 1); o[0] = -.191 * GD + gx * g + gz * w; o[1] = 25 + 2.4 * Math.sin(t * .17) + .9 * Math.sin(t * .47) + t * .10; o[2] = .982 * GD + gz * g - gx * w; };
  function geese(age, cam) {
    const t = age < GP - 20 ? age - AT : (age - AT) % GP, on = t > -27 && t < 52; skein[3] = on ? 1 : 0; for (let i = 0; i < GN; i++) gs.A[i * 4 + 3] = on ? 1.1 : 0; if (!on) return;
    const B = gs.A, Cg = gs.C, Dg = gs.D; skein[0] = skein[1] = skein[2] = 0;
    for (let i = 0; i < GN; i++) {
      const k = i * 4, arm = i && i % 5 != 4 && i & 1 ? 1 : i ? -1 : 0, r = rank[i], back = r * 2.0 + .35 * Math.sin(age * .23 + i * 2.1), side = arm * (r * 1.52 + .22 * Math.sin(age * .31 + i * 1.7)), d = back / 13; g0[3] = t - d; g1[3] = t - d + .25; lead(g0); lead(g1);
      let vx = (g1[0] - g0[0]) * 4 - wd[0] * WIND, vy = (g1[1] - g0[1]) * 4, vz = (g1[2] - g0[2]) * 4 - wd[1] * WIND; const l = 1 / hyp3(vx, vy, vz); vx *= l; vy *= l; vz *= l; const c = hyp2(vx, vz);
      B[k] = g0[0] + side * vz / c; B[k + 1] = g0[1] + .25 * Math.sin(age * .4 + i * 2.7) + .05 * r; B[k + 2] = g0[2] - side * vx / c; const b = .05 * Math.sin(age * .5 + i);
      U[0] = vx; U[1] = vy; U[2] = vz; U[3] = vz / c * Math.sin(b) - vx * vy * Math.cos(b); U[4] = c * Math.cos(b); U[5] = -vx / c * Math.sin(b) - vz * vy * Math.cos(b); U[6] = .03; pose(gs.Q, k);
      // each wing tip follows the wave in the air left by the bird ahead: wavelength = airspeed / beats per second
      Cg[k] = (age * HZG - back / (GV / HZG) + 40) * TAU % TAU; Cg[k + 1] = .8 + .15 * Math.sin(age * .7 + i * 1.3); Cg[k + 2] = .04; Cg[k + 3] = 1; Dg[k] = Dg[k + 1] = Dg[k + 2] = 0; Dg[k + 3] = ss(-27, -20, t) * ss(52, 42, t);
      skein[0] += B[k] / GN; skein[1] += B[k + 1] / GN; skein[2] += B[k + 2] / GN;
    }
  }
  const rank = new Uint8Array(GN); { let a = 0, b = 0; for (let i = 1; i < GN; i++) rank[i] = i % 5 != 4 && i & 1 ? ++a : ++b; }

  let was = 0;
  return { objects, jobs, dive: 4, focus, vulture: focus, mate: vul.A.subarray(4, 7), choughs: A, geese: skein, vul, flock: fl, skein: gs, state: st,
    setQuality(q) { caps = q > .7 ? 4 : q > .4 ? 2 : 1; mid = q > .7 ? 9 : q > .4 ? 6 : 4; vul.dist[0] = q > .4 ? 1444 : 400; },
    update(dt, time, cam) {
      if (!vul.ready || !tr[1] || !tr[2] || !fl.ready) return; const t = W.age; dt = Math.min(dt, .05); if (t < was) last[0] = last[1] = 0; was = t; turnNo++;
      soar(0, t, dt, cam); soar(1, t, dt, cam); focus[0] = vul.A[0]; focus[1] = vul.A[1]; focus[2] = vul.A[2]; vul.commit(cam); fl.cap[0] = vul.cnt[0] ? caps >> 1 : caps; fl.cap[1] = vul.cnt[0] ? mid >> 1 : mid; // the triangles go where they are seen
      if (turnNo < 5) for (let i = 0; i < N; i++) sorted(i);
      if (dt > 0) for (let i = 0; i < N; i++) { const s = st[i]; if (s == SIT) sit(i, t, dt, cam); else if (s == LAND) land(i, t, dt); else fly(i, t, dt, cam); } fl.commit(cam);
      geese(t, cam); gs.commit(cam);
    } };
}
