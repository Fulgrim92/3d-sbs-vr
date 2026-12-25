// Birds of The Descent: golden eagle, snowy owl, whooper swans, snow pigeons.
//
// The feather-by-feather wings, the table-driven builder and the rig (feather, wrist, elbow, shoulder; folding; bending under load) are those of peak/birds.js, which stays as it is.
// New: four other species, and flight as a function of time alone: a Bird is given its place P(t); heading comes from the path through the air (wind taken off),
// bank and load from its acceleration, tan(bank) = sideways / (g + upwards), so that it leans into every turn as much as it must.
//   iC = beat phase, beat strength, fold 0..1, load     iD = head yaw, pitch, roll, tail steering (owl, eagle) or legs out 0..1 (pigeon, swan)
//
// Sources. Golden eagle: span 1.8 to 2.3 m, length .7 to .95 m; snowy owl: span 1.3 to 1.6 m, length .55 to .65 m; whooper swan: span 2.1 to 2.4 m, length 1.45 m, about 3 to 4 beats a second;
// snow pigeon: length .35 m (all from the usual handbooks). Beats: Pennycuick 1996. Colours and everything else by eye: estimates.
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, DynamicDrawUsage } from 'three';
import { ORD } from '../ocean/core.js';
import { seen } from './life-pack.js';
import { loft, fin, ball, tube, merge, normals, n as num, smooth } from '../ocean/mesh.js';

const G = 9.81, TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), sat = (x) => cl(x, 0, 1), ss = smooth;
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

const K6 = (L, K) => K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], r[4] ?? 2, r[5] ?? .5]);
const talons = (P, L, x, y, z, s) => { for (const m of [1, -1]) for (let t = -1; t < 2; t++) P.push(tube({ id: LEG, seg: [3, 5], pts: [[m * x, y, z, .009 * s], [m * x + t * .012 * s, y, z - .045 * s, .008 * s], [m * x + t * .015 * s, y - .012 * s, z - .085 * s, .003 * s]] })); };
const E = { // golden eagle
  wing: { x: [.050, .50, .73], y: .042, thick: .044, nS: 16, nP: 10, nC: 16, covL: .110, covW: .024, secW: .034, priW: .039, le: (x) => .13 + .085 * ss(.07, .48, x) - .065 * ss(.50, .74, x), arm: (x) => .190 - .045 * ss(.1, .42, x) - .115 * ss(.42, .73, x),
    secL: (u) => .350 + .012 * Math.sin(u * 3.1) - .025 * ss(.3, 0, u), priA: (g) => .14 + 1.22 * Math.pow(g, .76), priL: (g) => .310 + .245 * Math.pow(Math.sin(Math.min(1, g / .80) * Math.PI / 2), 1.2) - .130 * ss(.78, 1, g) },
  tail: { r: .034, y: .010, z: -.225, w: .034, fan: .30, tip: .86, L: (m) => .325 - .035 * m * m } };
export function eagle(k) {
  const L = .92, P = [loft({ len: L, id: BODY, from: .5 - .372 / L, to: .5 + .30 / L, nose: .05, tail: .06, crowd: .2, seg: [num(44, k, 9), num(24, k, 6)], keys: K6(L, [[.372, .012, .040, .008], [.355, .026, .056, -.004], [.330, .036, .068, -.012], [.30, .040, .071, -.020], [.27, .042, .066, -.030], [.23, .054, .064, -.050], [.18, .078, .072, -.082], [.11, .096, .082, -.108], [.03, .100, .084, -.118], [-.06, .092, .076, -.108], [-.15, .070, .058, -.082], [-.23, .042, .036, -.048], [-.30, .020, .020, -.022]]) })];
  P.push(loft({ len: L, id: BILL, from: .5 - .428 / L, to: .5 - .352 / L, nose: .1, tail: .02, seg: [num(16, k, 4), num(12, k, 5)], keys: K6(L, [[.428, .0035, .004, -.022], [.420, .007, .018, -.024], [.405, .0110, .032, -.006], [.385, .0145, .040, .002], [.352, .0175, .046, .002]]) }));
  if (k > .5) { for (const s of [1, -1]) { P.push(ball({ r: .0125, sub: 2, id: EYE, at: [s * .0305, .040, .343], squash: [.55, 1, 1] })); P.push(tube({ id: BODY, seg: [6, 6], pts: [[s * .029, .057, .372, .004], [s * .037, .0555, .350, .0065], [s * .036, .052, .322, .004]] })); }
    for (const s of [1, -1]) { P.push(loft({ len: L, id: BODY, from: .5 + .05 / L, to: .5 + .27 / L, nose: .3, tail: .2, seg: [9, 9], keys: [[.05, .028, -.070, -.132], [.14, .032, -.064, -.126], [.22, .020, -.046, -.084], [.27, .012, -.040, -.062]].map((r) => [.5 + r[0] / L, r[1], r[2], r[3]]) })); const o = P[P.length - 1].p; for (let v = 0; v < o.length; v += 3) o[v] += s * .040; } talons(P, L, .040, -.052, -.255, 1); }
  tail(E.tail, k, P); wing(E.wing, k, P); return finish(P);
}
const O_ = { // snowy owl: broad round wings, short tail, a face like a dish
  wing: { x: [.052, .34, .50], y: .030, thick: .036, nS: 13, nP: 10, nC: 13, covL: .085, covW: .022, secW: .027, priW: .029, le: (x) => .085 + .055 * ss(.06, .32, x) - .050 * ss(.36, .51, x), arm: (x) => .140 - .03 * ss(.1, .3, x) - .085 * ss(.3, .50, x),
    secL: (u) => .245 - .018 * ss(.3, 0, u), priA: (g) => .12 + 1.20 * Math.pow(g, .80), priL: (g) => .215 + .150 * Math.pow(Math.sin(Math.min(1, g / .76) * Math.PI / 2), 1.2) - .085 * ss(.74, 1, g) },
  tail: { r: .030, y: .006, z: -.165, w: .026, fan: .26, tip: .80, L: (m) => .205 - .03 * m * m } };
export function owl(k) {
  const L = .60, P = [loft({ len: L, id: BODY, from: .5 - .232 / L, to: .5 + .22 / L, nose: .16, tail: .08, crowd: .1, seg: [num(44, k, 9), num(28, k, 6)], keys: K6(L, [[.232, .058, .076, -.030], [.222, .066, .084, -.040], [.200, .073, .090, -.046], [.165, .075, .090, -.048], [.130, .073, .080, -.056], [.09, .080, .068, -.076], [.03, .090, .066, -.092], [-.05, .084, .058, -.084], [-.13, .058, .040, -.054], [-.22, .022, .016, -.018]]) })];
  P.push(tube({ id: BILL, seg: [7, 7], pts: [[0, .024, .226, .011], [0, .014, .241, .0085], [0, .001, .243, .002]] }));
  if (k > .5) { for (const s of [1, -1]) P.push(ball({ r: .0155, sub: 2, id: EYE, at: [s * .031, .034, .2195], squash: [1, 1, .55] })); for (const s of [1, -1]) { P.push(loft({ len: L, id: BODY, from: .5 + .04 / L, to: .5 + .19 / L, nose: .3, tail: .3, seg: [8, 9], keys: [[.04, .020, -.060, -.100], [.12, .022, -.050, -.090], [.19, .016, -.038, -.066]].map((r) => [.5 + r[0] / L, r[1], r[2], r[3]]) })); const o = P[P.length - 1].p; for (let v = 0; v < o.length; v += 3) o[v] += s * .032; } }
  tail(O_.tail, k, P); wing(O_.wing, k, P); return finish(P);
}
const S_ = { // whooper swan
  wing: { x: [.085, .60, .90], y: .055, thick: .060, nS: 20, nP: 10, nC: 18, covL: .110, covW: .026, secW: .031, priW: .036, le: (x) => .165 + .075 * ss(.10, .58, x) - .105 * ss(.60, .92, x), arm: (x) => .205 - .055 * ss(.1, .5, x) - .125 * ss(.52, .90, x),
    secL: (u) => .335 - .02 * u, priA: (g) => .16 + 1.14 * Math.pow(g, .74), priL: (g) => .300 + .165 * Math.pow(Math.sin(Math.min(1, g / .84) * Math.PI / 2), 1.2) - .10 * ss(.82, 1, g) },
  tail: { n: 12, r: .040, y: .020, z: -.35, w: .026, fan: .24, tip: .70, L: (m) => .165 - .05 * m } };
export function swan(k) {
  const L = 1.56, P = [loft({ len: L, id: BODY, from: .5 - .845 / L, to: .5 + .44 / L, nose: .02, tail: .05, seg: [num(70, k, 14), num(22, k, 7)], keys: K6(L, [[.845, .018, .070, .032], [.825, .028, .082, .022], [.795, .034, .088, .016], [.760, .035, .085, .010], [.725, .031, .070, .004], [.68, .029, .056, -.004], [.55, .031, .044, -.018], [.42, .040, .040, -.036], [.32, .066, .050, -.070], [.22, .108, .074, -.112], [.08, .138, .092, -.142], [-.06, .138, .092, -.140], [-.20, .110, .076, -.110], [-.32, .070, .052, -.064], [-.44, .028, .026, -.012]]) })];
  P.push(loft({ len: L, id: BILL, from: .5 - .945 / L, to: .5 - .818 / L, nose: .12, tail: .02, seg: [num(16, k, 5), num(12, k, 6)], keys: K6(L, [[.945, .013, .030, .016], [.93, .0165, .036, .014], [.90, .0165, .044, .016], [.86, .0190, .064, .018], [.818, .0240, .080, .022]]) }));
  if (k > .5) for (const s of [1, -1]) P.push(ball({ r: .0072, sub: 2, id: EYE, at: [s * .0315, .058, .800], squash: [.6, 1, 1] }));
  for (const s of [1, -1]) P.push(tube({ id: LEG, seg: [3, 5], pts: [[s * .05, -.070, -.24, .013], [s * .05, -.060, -.34, .010], [s * .05, -.058, -.42, .010]] }), tube({ id: LEG, seg: [4, 5], pts: [[s * .05, -.058, -.42, .012], [s * .052, -.060, -.48, .026], [s * .052, -.060, -.55, .020], [s * .052, -.060, -.58, .006]] }));
  tail(S_.tail, k, P); wing(S_.wing, k, P); return finish(P);
}
const C = { // snow pigeon, on the frame of the chough of peak/birds.js: a plumper body and a shorter, broader tail
  wing: { res: .62, x: [.018, .150, .225], y: .014, thick: .016, nS: 9, nP: 10, nC: 0, covL: .04, covW: .012, secW: .0135, priW: .0125,
    le: (x) => .040 + .022 * ss(.03, .15, x) - .020 * ss(.155, .23, x), arm: (x) => .066 - .012 * ss(.06, .14, x) - .042 * ss(.13, .225, x), secL: (u) => .140 - .004 * u, priA: (g) => .16 + 1.20 * Math.pow(g, .9), priL: (g) => .110 + .095 * Math.pow(Math.sin(Math.min(1, g / .82) * Math.PI / 2), 1.2) - .035 * ss(.75, 1, g) },
  tail: { n: 8, r: .010, y: .004, z: -.075, w: .0145, fan: .20, tip: .84, L: (m) => .150 - .018 * m * m }
};
export function pigeon(k) {
  const L = .37, K = [[.130, .006, .024, .012], [.118, .0135, .031, .003], [.100, .0175, .034, -.003], [.080, .0185, .030, -.010], [.055, .026, .028, -.024], [.020, .034, .031, -.036], [-.020, .033, .028, -.037], [-.060, .023, .018, -.025], [-.095, .010, .008, -.008]], low = k < .3;
  const P = [loft({ len: L, id: BODY, from: .5 - .130 / L, to: .5 + .095 / L, nose: .05, tail: .08, crowd: .1, seg: [num(18, k, 6), num(10, k, low ? 4 : 5)], keys: K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) })];
  if (!low) P.push(loft({ len: L, id: BILL, from: .5 - .160 / L, to: .5 - .124 / L, nose: .2, tail: .02, seg: [num(5, k, 2), num(6, k, 3)], keys: [[.160, .001, .010, .006], [.150, .0035, .018, .009], [.137, .005, .0225, .0105], [.124, .0065, .025, .011]].map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) }));
  if (k > .6) for (const s of [1, -1]) P.push(ball({ r: .0040, sub: 1, id: EYE, at: [s * .0148, .0195, .112], squash: [.6, 1, 1] }));
  if (!low) for (const s of [1, -1]) { const x = s * .014, S = k > .6 ? 4 : 3; P.push(tube({ id: LEG, seg: [3, S], end: 'open', pts: [[x, -.022, -.018, .0075], [x, -.044, -.026, .0036], [x, -.056, -.018, .0026], [x, -.100, -.012, .0026]] }));
    if (k > .6) for (const [dx, dz] of [[-.009, .026], [0, .031], [.009, .026], [0, -.018]]) P.push(tube({ id: LEG, seg: [2, 3], pts: [[x, -.099, -.012, .0026], [x + dx * .5, -.0985, -.012 + dz * .5, .0024], [x + dx, -.101, -.012 + dz, .0010]] })); }
  tail(C.tail, k, P); wing(C.wing, k, P); return finish(P);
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
const mac = (o) => Object.entries(o).map(([k, v]) => '#define ' + k + ' ' + v).join('\n') + '\n';
const DEF = {
  eagle: mac({ SHX: '.068', SHY: '.042', WRX: '.50', WRZ: '.175', FEA: '.5', BEND: '.19', NECK: 'vec3(.0,.16,.31)', FLAP: '.56', HAND: '.36', DIH: '.075', TWIST: 'D.w*s*.13', SPREAD: '(.34*(load-1.)-.38*C.z)', STEER: 'D.w*.55', WHO: 0 }),
  owl: mac({ SHX: '.060', SHY: '.030', WRX: '.34', WRZ: '.115', FEA: '.33', BEND: '.13', NECK: 'vec3(.01,.085,.165)', FLAP: '.62', HAND: '.40', DIH: '.10', TWIST: 'D.w*s*.13', SPREAD: '(.4*(load-1.)-.35*C.z)', STEER: 'D.w*.5', WHO: 1 }),
  swan: mac({ SHX: '.10', SHY: '.055', WRX: '.60', WRZ: '.195', FEA: '.5', BEND: '.13', NECK: 'vec3(.0,.30,.74)', FLAP: '.60', HAND: '.42', DIH: '.05', TWIST: '0.', SPREAD: '(.3*(load-1.)-.2*C.z)', STEER: '0.', WHO: 2 }),
  pigeon: mac({ SHX: '.022', SHY: '.014', WRX: '.150', WRZ: '.052', FEA: '.2', BEND: '.18', NECK: 'vec3(.004,.05,.10)', FLAP: '.85', HAND: '.5', DIH: '.07', TWIST: '0.', SPREAD: '(.55*(load-.8)*(1.-C.z)-.6*C.z)', STEER: 'D.z*.25', LEGS: '0.', WHO: 3 }) };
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
const F_BIRD = F_PLUME + /*glsl*/`
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),gl=.25,tl=0.,W=0.;gWrap=.15;
  bool thin=id==5||id==6||id==7||id==9;float side=thin?dot(n,V):R.y;bool under=side<0.;float t=q.x,x=q.y;
  if(id==5||id==6||id==7){
    vec4 z=noid(vec3(t*2.+q.w*7.,x*.35,q.w*3.),1.6,D);float w=id==6?.036:.032,sh=max(.045,.6*px/w),shaft=smoothstep(sh*1.6,sh*.6,abs(x))*min(1.,.05/sh),row=abs(rt3(R.z)),bar;
#if WHO==0
    // golden eagle: dark brown, grey marbling towards the roots, a dark band at the end; below paler with fine bars
    bar=smoothstep(.45,.75,sin(t*(id==7?34.:44.)+z.r*3.+x*.8)*.5+.5);c=mix(vec3(.105,.082,.062),vec3(.050,.036,.026),bar*.75);
    c=mix(c,vec3(.034,.024,.018),smoothstep(id==6?.42:.62,id==6?.62:.78,t));c=mix(c,vec3(.20,.165,.13),(1.-bar)*smoothstep(.62,.15,t)*(under?.75:.35));if(under)c=mix(c*1.35,vec3(.12,.10,.082),.25*(1.-smoothstep(.5,.8,t)));
    c=mix(c,vec3(.30,.23,.15),shaft*.55);
#elif WHO==1
    bar=smoothstep(.72,.90,sin(t*30.+q.w*5.+x*x*.9)*.5+.5)*smoothstep(1.,.55,abs(x))*(under?.25:.8);c=mix(vec3(.84,.83,.81),vec3(.13,.115,.105),bar*.8);
#elif WHO==2
    c=mix(vec3(.86,.855,.84),vec3(.80,.79,.77),smoothstep(.6,1.,abs(x)));
#else
    c=id==7?mix(vec3(.035,.035,.040),vec3(.80,.79,.77),smoothstep(.26,.32,t)*smoothstep(.72,.66,t)):under?mix(vec3(.80,.79,.77),vec3(.36,.35,.35),smoothstep(.55,.95,t)):mix(vec3(.40,.375,.355),vec3(.15,.135,.13),smoothstep(.35,.9,t)*(id==6?1.:.7));
#endif
    c*=.80+.4*z.r;c*=1.-(under?.18:.34)*smoothstep(.1,1.,under?x:-x);float bb=sin((t*190.+abs(x)*9.)*3.);n=nrm(n+.05*bb*(1.-smoothstep(.0004,.0018,px))*V.yzx);tl=.6;gl=.2;W=1.;
  }else if(id==4||id==9){
    vec3 f=id==9?vec3(t,x,h11(R.z*911.)):plume(vec2(M.x*26.+3.,pow(q.y,.85)*6.2));if(id==9)under=q.w<.5;float k=1.-smoothstep(.004,.022,px);
#if WHO==0
    c=mix(vec3(.075,.052,.036),vec3(.16,.112,.070),smoothstep(.45,1.,f.x)*(.4+.6*f.z));if(!under)c=mix(c,vec3(.34,.25,.15),smoothstep(.35,.62,h11(f.z*77.))*smoothstep(.55,1.,f.x)*smoothstep(.0,.35,q.y)*(id==4?.6:.35));else c=mix(c,vec3(.13,.082,.05),.5);
#elif WHO==1
    c=mix(vec3(.85,.84,.82),vec3(.14,.12,.11),smoothstep(.62,.78,f.x)*smoothstep(.98,.86,f.x)*step(.62,f.z)*(under?.05:.6));
#elif WHO==2
    c=vec3(.87,.865,.85);
#else
    c=under?vec3(.80,.79,.78):mix(vec3(.42,.395,.375),vec3(.52,.50,.48),f.z);
#endif
    c*=1.-(WHO==2?.10:WHO==1?.12:.40)*smoothstep(.72,1.,f.x)*k;c*=.86+.28*f.z;if(id==4)n=roof(n,f,k*(WHO==2?.22:WHO==1?.5:.8));else tl=.35;gRim=.5;W=1.;
  }else if(id==3){
#if WHO==0
    c=mix(vec3(.62,.42,.055),vec3(.055,.055,.065),smoothstep(.372,.392,M.z));c=mix(c,vec3(.55,.36,.04),smoothstep(.004,.0,abs(M.y-.004-.12*(M.z-.36)))*step(M.z,.40));gl=.6;
#elif WHO==2
    c=mix(vec3(.80,.56,.035),vec3(.020,.019,.019),smoothstep(.895,.880,M.z+.55*(M.y-.03)*-1.)<.5?1.:0.);gl=.55;
#else
    c=vec3(.03);gl=.5;
#endif
  }else if(id==8){c=WHO==0?vec3(.62,.44,.07):WHO==2?vec3(.022):vec3(.45,.07,.04);gl=.3;}
  else if(id==2){
#if WHO==0
    float r=length(M.zy-vec2(.343,.040))/.0125;c=mix(vec3(.004),vec3(.72,.38,.07),smoothstep(.42,.50,r));c=mix(c,vec3(.02),smoothstep(.74,.84,r));
#elif WHO==1
    float r=length(vec2(abs(M.x)-.031,M.y-.034))/.0155;c=mix(vec3(.004),vec3(.90,.62,.03),smoothstep(.40,.47,r));c=mix(c,vec3(.01),smoothstep(.80,.90,r));
#else
    c=vec3(.010);
#endif
    gl=.95;gWrap=0.;}
  else{
    float z=M.z,L0=WHO==3?.18:.5;float a=atan(M.y+.02,abs(M.x));vec4 w=noid(vec3(a*.55,M.x*2.,z*.8),1.7,D);vec3 f=plume(vec2(a*(WHO==0?5.2:WHO==3?5.:6.)+9.,(L0-z)*(WHO==0?26.:WHO==1?30.:WHO==2?20.:62.))+(w.gb-.5));float k=1.-smoothstep(.003,.018,px);
#if WHO==0
    float nape=smoothstep(.20,.30,z)*smoothstep(-.035,.03,M.y+(w.r-.5)*.04);c=mix(vec3(.062,.042,.029),vec3(.115,.078,.050),f.z*.7+.3*smoothstep(.5,1.,f.x));c=mix(c,vec3(.52,.315,.115)*(.6+.5*smoothstep(.2,.9,f.x)),nape*.92);
    c=mix(c,vec3(.030,.022,.018),smoothstep(.034,.016,length(vec2(z-.362,(M.y-.036)*1.5)))*.7);c=mix(c,vec3(.24,.165,.095),smoothstep(-.09,-.13,M.y)*.4);
#elif WHO==1
    c=mix(vec3(.86,.85,.83),vec3(.15,.13,.12),smoothstep(.70,.80,f.x)*smoothstep(.99,.90,f.x)*smoothstep(.75,.25,abs(f.y))*step(.55,f.z)*smoothstep(-.03,.02,M.y)*smoothstep(.185,.13,z)*.6);
    vec2 e=vec2(abs(M.x)-.031,M.y-.034);float r=length(e);if(z>.17){c=mix(c,vec3(.80,.78,.75),.5);c*=1.-.35*smoothstep(.030,.018,r);c*=1.-.22*smoothstep(.008,.0,abs(length(e*vec2(1.,.85)-vec2(.008,-.004))-.050));}
#elif WHO==2
    c=vec3(.87,.865,.85);c=mix(c,vec3(.78,.62,.36),smoothstep(.62,.80,z)*.22);
#else
    c=z>.055+.012*sin(a*2.)?vec3(.045,.047,.055):M.y>-.004?vec3(.43,.40,.38):vec3(.82,.81,.80);if(M.y>0.&&z<-.045)c=vec3(.80,.79,.78);if(z>.03&&z<.055)c=vec3(.84,.83,.82);
#endif
    c*=1.-k*(WHO==2?.07:WHO==1?.10:.28)*smoothstep(.66,1.,f.x);c*=(.84+.32*w.r)*(.90+.2*f.z);n=roof(n,f,k*(WHO==2?.12:WHO==1?.2:.5));gWrap=.32;gl=.08;
  }
#if WHO==1
  if(id!=2&&id!=8&&id!=9)c*=vec3(1.30,1.33,1.40); // white in the shade of the wood: snow and sky light it from all sides
#endif
  n=facing(n,V);if(thin){n=nrm(n+V*.25);gRim=.5;}
#if WHO>0
  if(W>0.){gWrap=.3;}
#endif
  o=vec4(shade(c,P,n,V,gl,tl,vec3(0)),1);
}`.replace(',row=abs(rt3(R.z))', '');

// ---- flight. A Bird: { kind, scale, t0, t1, at(t, o3) place, hz beats a second, beat(t) 0..1, fold(t) 0..1, look(t, o4) -> x y z weight, seed, legs(t), wind 0..1 }
const U = new Float64Array(7); // nose, back, pitch: handed over in a typed register, for a call that is not inlined boxes its doubles
function pose(Q, k) {
  const fx = U[0], fy = U[1], fz = U[2], ux = U[3], uy = U[4], uz = U[5], c = Math.cos(U[6]), s = Math.sin(U[6]), zx = fx * c + ux * s, zy = fy * c + uy * s, zz = fz * c + uz * s, yx = ux * c - fx * s, yy = uy * c - fy * s, yz = uz * c - fz * s, xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx, t = xx + yy + zz;
  let x, y, z, w; if (t > 0) { const q = Math.sqrt(t + 1) * 2; w = q / 4; x = (yz - zy) / q; y = (zx - xz) / q; z = (xy - yx) / q; } else if (xx > yy && xx > zz) { const q = Math.sqrt(1 + xx - yy - zz) * 2; w = (yz - zy) / q; x = q / 4; y = (yx + xy) / q; z = (zx + xz) / q; } else if (yy > zz) { const q = Math.sqrt(1 + yy - xx - zz) * 2; w = (zx - xz) / q; x = (yx + xy) / q; y = q / 4; z = (zy + yz) / q; } else { const q = Math.sqrt(1 + zz - xx - yy) * 2; w = (xy - yx) / q; x = (zx + xz) / q; y = (zy + yz) / q; z = q / 4; }
  Q[k] = x; Q[k + 1] = y; Q[k + 2] = z; Q[k + 3] = w;
}
const P0 = [0, 0, 0], P1 = [0, 0, 0], P2 = [0, 0, 0], Q4 = [0, 0, 0, 0];
export class Birds { // all birds of one kind in one draw
  constructor(ctx, kind, list, jobs, k = 1) {
    this.ctx = ctx; this.list = list; this.buf = new InstancedInterleavedBuffer(new Float32Array(list.length * 16), 16); this.buf.setUsage(DynamicDrawUsage); this.objects = []; this.all = new Float32Array(list.length * 16); this.n = 0;
    const mesh = this.mesh = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_BIRD, fs: F_BIRD, swarm: true, side: 'both', defs: DEF[kind], cast: true }), ORD.SOLID); mesh.visible = false; this.objects.push(mesh);
    jobs.push(() => { const src = { eagle, owl, swan, pigeon }[kind](k), g = new InstancedBufferGeometry(); g.setIndex(src.index); for (const a in src.attributes) g.setAttribute(a, src.attributes[a]); ['iA', 'iB', 'iC', 'iD'].forEach((a, i) => g.setAttribute(a, new InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = 0; g.boundingSphere = src.boundingSphere; mesh.geometry = g; this.ready = true; });
  }
  update(t) {
    if (!this.ready) return; const B = this.buf.array, wd = this.ctx.water.windDir || [0, 0]; let n = 0;
    for (const b of this.list) {
      if (t < b.t0 || t > b.t1) continue; const h = b.h || .16, o = n * 16; b.at(t - h, P0); b.at(t, P1); b.at(t + h, P2); const w = (b.wind ?? 1) * 5;
      let vx = (P2[0] - P0[0]) / (2 * h) - wd[0] * w, vy = (P2[1] - P0[1]) / (2 * h), vz = (P2[2] - P0[2]) / (2 * h) - wd[1] * w; const v = hyp3(vx, vy, vz) + 1e-6; vx /= v; vy /= v; vz /= v;
      let fx = (P2[0] + P0[0] - 2 * P1[0]) / (h * h), fy = Math.max(1.5, (P2[1] + P0[1] - 2 * P1[1]) / (h * h) + G), fz = (P2[2] + P0[2] - 2 * P1[2]) / (h * h); const al = fx * vx + fy * vy + fz * vz; fx -= vx * al; fy -= vy * al; fz -= vz * al; let l = hyp3(fx, fy, fz) + 1e-6; const load = cl(l / G, .2, 2.4); fx /= l; fy /= l; fz /= l;
      const r = b.roll ? b.roll(t) : .03 * Math.sin(t * 1.9 + b.seed); if (r) { const rx = fy * vz - fz * vy, ry = fz * vx - fx * vz, rz = fx * vy - fy * vx, c = Math.cos(r), s = Math.sin(r); fx = fx * c + rx * s; fy = fy * c + ry * s; fz = fz * c + rz * s; }
      const am = b.beat ? cl(b.beat(t), 0, 1) : 0, ph = t * TAU * b.hz + b.seed * 7; B[o] = P1[0]; B[o + 1] = P1[1]; B[o + 2] = P1[2]; B[o + 3] = b.scale || 1; U[0] = vx; U[1] = vy; U[2] = vz; U[3] = fx; U[4] = fy; U[5] = fz; U[6] = (b.nose ? b.nose(t) : 0) + .04 + .05 * (load - 1); pose(B, o + 4);
      B[o + 8] = ph % TAU; B[o + 9] = am; B[o + 10] = b.fold ? cl(b.fold(t), 0, 1) : .08 + .05 * Math.sin(t * .7 + b.seed); B[o + 11] = load + .10 * Math.sin(t * 2.3 + b.seed);
      let yaw = 0, pit = 0; if (b.look) { b.look(t, Q4); const dx = Q4[0] - P1[0], dy = Q4[1] - P1[1], dz = Q4[2] - P1[2], xx = fy * vz - fz * vy, xy = fz * vx - fx * vz, xz = fx * vy - fy * vx, X = dx * xx + dy * xy + dz * xz, Y = dx * fx + dy * fy + dz * fz, Z = dx * vx + dy * vy + dz * vz; yaw = cl(Math.atan2(X, Z), -(b.turn || 1.3), b.turn || 1.3) * Q4[3]; pit = cl(Math.atan2(Y, hyp2(X, Z)), -.8, .6) * Q4[3]; }
      B[o + 12] = yaw; B[o + 13] = pit; B[o + 14] = b.level ? cl(-Math.atan2(fy * vz - fz * vy > 9 ? 0 : (fz * vx - fx * vz), Math.max(fy, .1)) * -.6, -.7, .7) * Math.cos(yaw) : 0; B[o + 15] = b.legs ? b.legs(t) : .25 * Math.sin(t * 1.3 + b.seed) * .3; n++;
    }
    this.n = n; this.all.set(B); this.face(null); globalThis.filmParts?.add(this);
  }
  face(c) { // those this picture shows
    if (!this.ready) return; const B = this.buf.array, A = this.all; let k = 0; for (let i = 0; i < this.n; i++) { const o = i * 16; if (c && !seen(c, A[o], A[o + 1], A[o + 2], 1.45 * A[o + 3])) continue; for (let e = 0; e < 16; e++) B[k * 16 + e] = A[o + e]; k++; }
    this.mesh.geometry.instanceCount = k; this.mesh.visible = k > 0; if (k) this.buf.needsUpdate = true;
  }
}
