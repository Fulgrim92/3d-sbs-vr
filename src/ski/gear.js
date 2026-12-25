// The skier as he sees himself: skis, boots, legs, the front of his jacket, sleeves, gloves and poles. Nothing of it comes nearer than .6 m to his eyes;
// chest, shoulders and head are there only for the sun: they throw his shadow on the snow. Life size (estimates after ordinary gear: ski 1.82 m long,
// 104 mm under the foot, pole 1.18 m, shin 44 cm, thigh 46 cm).
// Every rigid part is modelled in its own frame (limbs run along +z) and set each frame by a little skeleton: the skis follow his way and the slope and
// tilt on their edges in the turns, knees and elbows bend so that they reach (two bone inverse kinematics), the hip gives way in the hollows.
import { sheet, loft, tube, ball, revolve, place, paint, merge, mirror, smooth } from '../ocean/mesh.js';
import { ORD } from '../ocean/core.js';
import { ground, ride, dist, feet, rhythm, sway, when, AIR, CAVE, LAKE, LEN } from './ride.js';

const SKI = [0, 1], BOOT = [2, 3], SHIN = [4, 5], THIGH = [6, 7], HIP = 8, FORE = [9, 10], HAND = [11, 12], POLE = [13, 14], ARM = [15, 16], CHEST = 17, NB = 18;
const ORANGE = [.72, .15, .025], NAVY = [.022, .035, .075], CREAM = [.74, .68, .55], MUSTARD = [.62, .30, .030], DARK = [.030, .033, .040], TAN = [.36, .19, .085], PANTS = [.045, .085, .105], STEEL = [.42, .43, .45];

const V = /*glsl*/`uniform vec4 B[54];out vec3 P,N,c,q;out float g;
void main(){int k=partId(part)*3;vec4 p=vec4(position,1);P=vec3(dot(B[k],p),dot(B[k+1],p),dot(B[k+2],p));N=vec3(dot(B[k].xyz,normal),dot(B[k+1].xyz,normal),dot(B[k+2].xyz,normal));
  c=color.rgb;g=color.a;q=position+float(k)*.37;gl_Position=proj(P);}`;
const F = /*glsl*/`in vec3 P,N,c,q;in float g;
void main(){vec3 V=normalize(eyeP()-P),n=normalize(N);float cloth=step(g,.3),D=length(eyeP()-P);
  vec3 w=noid(q,1.3,D).rgb-.5,f=noid(q,9.,D).rgb-.5;n=normalize(n+((w+(noid(q*vec3(1.,1.,2.6),3.4,D).rgb-.5)*.8)*.85+f*.30)*cloth+f*.05);
  // powder that settled on it
  float s=smoothstep(.60,.72,noid(q,3.1,D).r*.70+noid(q,13.,D).g*.42+.22*n.y-.20-.03*cloth)*.8;
  gWrap=.12*cloth+.2*s;gAO=.55+.45*sat(n.y+.6);gRim=.5;
  o=vec4(shade(mix(c*(1.+w.x*.5*cloth),vec3(.80,.83,.87),s),P,n,V,mix(g>.3?g:g*.6,.1,s),0.,vec3(0)),1);}`;

const col = (p, c, g = .12) => paint(p, typeof c == 'function' ? c : () => [...c, g]);
// closed limb along +z from 0 to len: keys [z in metres, half width, half depth], disp(z, a) metres
function sleeve(id, keys, seg, c, g, fold = 0, cap = [.02, .02]) {
  const len = keys[keys.length - 1][0], f = (z) => { let i = 0; while (i < keys.length - 2 && z > keys[i + 1][0]) i++; const u = smooth(keys[i][0], keys[i + 1][0], z); return [keys[i][1] + (keys[i + 1][1] - keys[i][1]) * u, keys[i][2] + (keys[i + 1][2] - keys[i][2]) * u]; };
  return col(sheet(seg, 26, true, (u, v) => { const z = u * len, a = v * Math.PI * 2, r = f(z), e = Math.min(1, z / cap[0]), h = Math.min(1, (len - z) / cap[1]), k = Math.sqrt(1 - (1 - e) ** 2) * Math.sqrt(1 - (1 - h) ** 2);
    const w = 1 + fold * (Math.sin(z * 62 + 2.2 * Math.sin(a + z * 9)) * .55 + Math.sin(z * 118 - 1.7 * Math.cos(a * 2 + 1)) * .3) * (.6 + .4 * Math.cos(a)); return [Math.cos(a) * r[0] * k * w, Math.sin(a) * r[1] * k * w, z, u, Math.sin(a), 0]; }, id), c, g);
}
const box = (id, x, y, z, w, h, d, c, g, sq = 5) => { const p = loft({ len: d, keys: [[0, w * .92, h, -h, sq], [.1, w, h, -h, sq], [.9, w, h, -h, sq], [1, w * .92, h, -h, sq]], seg: [6, 16], nose: .06, tail: .06, id }); return col(place(p, { move: [x, y, z] }), c, g); };

function skiPart(id, s) {
  const Z0 = -.87, Z1 = .95, half = (z) => { const w = .052 + .0145 * smooth(0, .70, z) + .009 * smooth(0, -.78, z), t = (z - .72) / (Z1 - .72), b = (-.76 - z) / (-.76 - Z0); return w * Math.sqrt(Math.max(0, 1 - Math.max(0, t) ** 2.4)) * Math.sqrt(Math.max(0, 1 - Math.max(0, b) ** 3)); };
  const p = sheet(84, 14, true, (u, v) => {
    const z = Z0 + (Z1 - Z0) * u, t = Math.max(0, (z - .46) / .49), b = Math.max(0, (-.6 - z) / .27), y = .19 * t * t + .035 * b * b + .004 * (1 - (z / .6) ** 2) * (Math.abs(z) < .6 ? 1 : 0), w = Math.max(half(z), .0006), h = .004 + .011 * smooth(-.85, -.2, z) * (1 - smooth(.3, .85, z)) + .002;
    const X = [-1, -1, -.93, -.72, -.3, 0, .3, .72, .93, 1, 1, .6, 0, -.6], Y = [0, .45, .8, 1, 1.04, 1.05, 1.04, 1, .8, .45, 0, 0, 0, 0], i = Math.round(v * 14) % 14; return [X[i] * w, y + Y[i] * h, z, u, Y[i], 0]; }, id);
  return paint(p, (x, y, z, u, v) => { if (v < .5) return v < .1 ? [...DARK, .5] : [...STEEL, .7]; const k = x * s / .06, e = z + k * .06;
    let c = NAVY; if (e > .60) c = ORANGE; else if (e > .575) c = CREAM; else if (e > .53) c = ORANGE; if (e < -.42) c = ORANGE; if (e < -.40 && e > -.425) c = CREAM; if (Math.abs(k + .45) < .10 && e > -.40 && e < .53) c = CREAM; if (Math.abs(k + .62) < .05 && e > -.4 && e < .53) c = ORANGE; return [...c, .62]; });
}
function handParts(id, s) {
  const P = [], C = TAN, tb = (pts, seg = [8, 9]) => P.push(col(tube({ pts, seg, id, flex: 0 }), C, .16));
  P.push(sleeve(id, [[0, .041, .041], [.05, .041, .041], [.075, .037, .036], [.10, .041, .044]], 14, DARK, .12, .03)); // gauntlet
  P.push(col(place(loft({ len: .115, keys: [[0, .021, .040, -.043, 3], [.3, .025, .045, -.046, 3], [.75, .024, .041, -.042, 2.6], [1, .021, .033, -.034, 2.2]], seg: [12, 18], nose: .2, tail: .1, id }), { move: [.022, 0, .125] }), (x, y, z) => [...(x > .040 ? DARK : TAN), .16])); // back of the hand
  for (let i = 0; i < 4; i++) { const y = .034 - i * .0225, r = .0128 - (i == 3 ? .0016 : 0), f = i == 1 ? .004 : i == 3 ? -.008 : 0; tb([[.034, y, .160, r], [.030, y - .001, .190 + f, r * 1.04], [.004, y - .003, .206 + f, r], [-.022, y - .004, .194 + f, r * .98], [-.030, y - .004, .170, r * .9]]); }
  tb([[.004, .030, .105, .016], [-.018, .040, .135, .0155], [-.020, .046, .165, .0145], [-.006, .048, .190, .012]]);
  P.push(box(id, .046, .004, .135, .0025, .020, .040, CREAM, .3)); // badge on the back
  if (s < 0) return P.map((p) => { const m = mirror(p); m.c = p.c; return m; }); return P;
}
function polePart(id) { // z = 0 at the top of the grip, tip at 1.18
  return [sleeve(id, [[0, .014, .014], [.012, .0165, .0165], [.04, .0145, .016], [.14, .0135, .015], [.155, .010, .010]], 14, DARK, .35),
    place(sleeve(id, [[0, .0082, .0082], [.6, .0078, .0078], [1.02, .0052, .0052]], 60, (x, y, z) => [...(z > .10 && z < .17 || z > .72 && z < .76 ? ORANGE : z > .19 && z < .205 ? CREAM : DARK), .65]), { move: [0, 0, .13] }),
    col(place(revolve({ prof: [[.006, -.012], [.050, .004], [.052, .007], [.012, .010], [.007, .020]], seg: [10, 24], id }), { rot: [Math.PI / 2, 0, 0], move: [0, 0, 1.10] }), ORANGE, .4),
    place(sleeve(id, [[0, .005, .005], [.05, .0015, .0015]], 4, STEEL, .8), { move: [0, 0, 1.13] })];
}
function build() {
  const P = [], S = [];
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    P.push(skiPart(SKI[i], s), box(SKI[i], 0, .030, .185, .036, .017, .085, DARK, .45), box(SKI[i], 0, .040, .200, .020, .012, .045, ORANGE, .5), box(SKI[i], 0, .032, -.185, .034, .019, .10, DARK, .45), box(SKI[i], 0, .058, -.215, .020, .016, .045, ORANGE, .5));
    // boot: shell, buckles
    P.push(paint(place(loft({ len: .335, keys: [[0, .034, .052, 0, 3], [.12, .049, .078, 0, 3], [.35, .053, .098, 0, 2.8], [.6, .050, .155, 0, 2.4], [.85, .046, .165, 0, 2.4], [1, .036, .13, 0, 2.6]], seg: [26, 24], nose: .05, tail: .06, id: BOOT[i] }), { move: [0, .035, .01] }), (x, y, z) => [...(y < .052 ? NAVY : z > .10 ? ORANGE : DARK), .5]));
    for (const [y, z] of [[.128, .085], [.158, .042]]) P.push(box(BOOT[i], s * .046, y, z, .010, .007, .030, STEEL, .7), box(BOOT[i], 0, y + .012, z, .046, .005, .018, DARK, .5));
    // shin with its gaiter, knee, thigh
    P.push(sleeve(SHIN[i], [[-.09, .070, .085], [-.02, .083, .095], [.03, .078, .086], [.22, .073, .080], [.38, .077, .086], [.50, .070, .074]].map((k) => [k[0] + .09, k[1], k[2]]), 44, (x, y, z) => [...(z < .018 ? DARK : PANTS), .12], .12, .035, [.012, .09]));
    P.push(sleeve(THIGH[i], [[0, .074, .078], [.10, .086, .090], [.30, .100, .104], [.52, .115, .120]], 44, PANTS, .12, .030, [.08, .10]));
    P.push(sleeve(FORE[i], [[0, .048, .052], [.07, .056, .060], [.18, .052, .055], [.245, .050, .051], [.275, .049, .050]], 52, (x, y, z) => [...(z > .25 || y < -.022 + .1 * (z - .12) ? NAVY : Math.abs(y + .019 - .1 * (z - .12)) < .003 ? CREAM : MUSTARD), .12], .12, .055, [.05, .02]));
    P.push(...handParts(HAND[i], s), ...polePart(POLE[i]));
    P.push(sleeve(ARM[i], [[-.04, .054, .056], [.06, .060, .064], [.20, .056, .060], [.34, .057, .058]].map((k) => [k[0] + .04, k[1], k[2]]), 40, (x, y, z) => [...(Math.abs(z - .115) < .0035 ? DARK : MUSTARD), .12], .12, .05, [.06, .05]));
  }
  // the front of the jacket: hem, belly, up to where his own chin would hide it
  P.push(sleeve(HIP, [[-.17, .186, .142], [-.13, .198, .152], [.02, .190, .150], [.16, .184, .148], [.30, .172, .135]].map((k) => [k[0] + .17, k[1], k[2]]), 40, (x, y, z) => { const zip = Math.abs(x) < .006 && y > 0, hem = z < .018, pocket = y > 0 && Math.abs(Math.abs(x) - .105 + (z - .2) * .25) < .004 && z > .10 && z < .25; return [...(zip ? CREAM : hem || pocket ? DARK : MUSTARD), zip ? .45 : .12]; }, .12, .022, [.03, .15]));
  // chest and shoulders end well below his chin
  P.push(sleeve(CHEST, [[-.30, .170, .130], [-.12, .188, .140], [.0, .196, .128], [.07, .170, .105], [.10, .130, .085]].map((k) => [k[0] + .30, k[1], k[2]]), 44, (x, y, z) => [...(Math.abs(x) < .006 && y > 0 ? CREAM : MUSTARD), .12], .12, .014, [.1, .10]));
  S.push(sleeve(CHEST, [[.25, .08, .08], [.42, .08, .09]].map((k) => [k[0] - .25, k[1], k[2]]), 6, DARK, .1), place(ball({ r: .135, sub: 3, id: CHEST, squash: [.95, 1.1, 1.12] }), { move: [0, .06, .30] }));
  return [merge(P), merge(S.map((p) => (p.c ? p : col(p, DARK, .1))))];
}

export function createGear(ctx, land) {
  const B = new Float32Array(NB * 12), un = { B: { value: B } }, mat = ctx.mat({ vs: V, fs: F, uniforms: un, side: 'both', cast: true }), mesh = ctx.mesh(ctx.empty(), mat, ORD.SOLID), ghost = { geometry: ctx.empty(), visible: true, material: mat };
  ctx.water.caster(ghost);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), un1 = (a) => { const l = 1 / (len(a) || 1); return [a[0] * l, a[1] * l, a[2] * l]; }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const set = (id, O, Z, up) => { Z = un1(Z); const X = un1(cr(up, Z)), Y = cr(Z, X), k = id * 12; for (let i = 0; i < 3; i++) { B[k + i * 4] = X[i]; B[k + i * 4 + 1] = Y[i]; B[k + i * 4 + 2] = Z[i]; B[k + i * 4 + 3] = O[i]; } };
  // the joint between a and c, with bones l1 and l2, bent towards h
  const joint = (a, c, l1, l2, h) => { const d = sub(c, a), D = Math.min(len(d), (l1 + l2) * .999), e = un1(d), x = (D * D + l1 * l1 - l2 * l2) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = un1(add(h, e, -dot(h, e))); return add(add(a, e, x), n, y); };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x)), E = [0, 0, 0], out = { x: 0, y: 0, z: 0, turn: 0, tipL: [0, 0, 0], tipR: [0, 0, 0], dir: [0, 0, 1] }, t0 = when(AIR[0]), t1 = when(AIR[1]);
  const foot = (t) => { const z = dist(t); return [land.skiX(z), feet(t), z]; };
  function update(t) {
    ride(t, E); const z = dist(t), T = land.turn(z), f = foot(t), d = .07, a = foot(Math.max(0, t - d)), b = foot(Math.min(LEN, t + d)); let F0 = sub(b, a); if (len(F0) < .02) F0 = [0, .0, 1]; F0 = un1(F0);
    const fly = smooth(t0 - .05, t0 + .5, t) * (1 - smooth(t1 - .5, t1 + .05, t)), cave = smooth(590, 602, z) * (1 - smooth(724, 734, z)), ice = smooth(1588, 1604, z), powder = (1 - fly) * (1 - ice) * (1 - .9 * cave);
    if (fly > 0) F0 = un1([F0[0], F0[1] * (1 - .45 * fly), F0[2]]); // in the air he keeps the tips up
    const H = un1([F0[0], 0, F0[2]]), R = [H[2], 0, -H[0]], U0 = un1(cr(F0, R)), roll = T * .62 * (1 - .8 * ice), U = add(add([0, 0, 0], U0, Math.cos(roll)), R, Math.sin(roll)), RS = cr(U, F0);
    out.x = f[0]; out.y = f[1]; out.z = f[2]; out.turn = T; out.dir = F0;
    const base = [f[0], f[1] - .11 * powder + .03 * ice, f[2]], breathe = Math.sin(t * 1.9) * .006, hop = Math.sin(t * 7.3) * .5 + Math.sin(t * 11.9 + 1) * .3; // small jolts of the snow under him
    const pelvis = add(add(add(E, H, -.27), R, -.10 * T), [0, 1, 0], -.80 + breathe), ank = [];
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, lead = .07 * T * s, wide = .165 + .05 * fly, o = add(add(add(base, R, s * wide), F0, lead + .02 * fly * s), [0, 1, 0], .006 * hop * s * powder), toe = un1(add(F0, R, s * .015 + .05 * fly * s)), u = add(U, R, s * -.03);
      set(SKI[i], o, toe, u); set(BOOT[i], add(o, U, .012), toe, u); const an = ank[i] = add(add(o, U, .15), F0, -.045);
      const tip = add(add(o, toe, .93), U, .17); (i ? out.tipR : out.tipL).splice(0, 3, ...tip);
      const hip = add(add(pelvis, R, s * .09), [0, 1, 0], .02), knee = joint(an, hip, .44, .47, un1(add(add(H, R, s * .18 + T * .25), [0, .15, 0])));
      set(SHIN[i], an, sub(knee, an), H); set(THIGH[i], knee, sub(hip, knee), add(H, [0, 1, 0]));
    }
    const chest = add(add(add(E, H, -.045), [0, 1, 0], -.57), R, -.03 * T); set(HIP, add(pelvis, [0, 1, 0], .02), sub(chest, pelvis), H); set(CHEST, add(chest, un1(sub(chest, pelvis)), -.22), sub(chest, pelvis), H);
    // hands, and the poles that swing forward and touch the snow where a new turn begins
    const ph = rhythm(z), amp = cl(sway(z) / 3, 0, 1);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, q = ((ph - (i ? Math.PI : 0) + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI, sw = amp * smooth(-1.25, -.12, q) * (1 - smooth(.10, .95, q)), touch = amp * smooth(-.5, -.05, q) * (1 - smooth(.05, .45, q)); // -pi..pi, 0 = plant
      let h = add(add(add(E, H, .56 + .10 * sw - .03 * fly), R, s * (.33 + .02 * sw + .11 * fly) - .05 * T), [0, 1, 0], -.50 + .07 * sw - .03 * touch + .06 * fly - .05 * T * s + breathe * 2 + .004 * hop * powder);
      const back = un1(add(add([0, -.50, 0], H, -.80), R, s * (.16 + .1 * fly))), ahead = un1(add(add([0, -.93, 0], H, .42), R, s * .10)); let dir = un1(add(back, sub(ahead, back), sw * .9));
      for (let n = 0; n < 2; n++) { const tip = add(h, dir, 1.04), g = ground(tip[0], tip[2]) + .10 - .22 * touch; if (tip[1] < g && fly < .5) { tip[1] = g; dir = un1(sub(tip, h)); } }
      const sh = add(add(add(E, R, s * .20 - .03 * T), [0, 1, 0], -.43), H, -.10), wr = add(add(h, H, -.13), [0, 1, 0], .005), el = joint(sh, wr, .30, .27, un1(add(add([0, -1, 0], R, s * .75), H, -.35)));
      const zf = un1(sub(h, el)), yh = [-dir[0], -dir[1], -dir[2]], fw = un1(add(zf, yh, -dot(zf, yh) * .85)); set(HAND[i], add(h, fw, -.175), fw, yh); const cuff = add(h, fw, -.135), fz = un1(sub(cuff, el)); set(FORE[i], add(cuff, fz, -.275), fz, [0, 1, 0]); set(ARM[i], sh, sub(el, sh), H);
      const X = B, k = HAND[i] * 12, gp = [X[k] * -.002 * s + X[k + 2] * .172 + X[k + 3], X[k + 4] * -.002 * s + X[k + 6] * .172 + X[k + 7], X[k + 8] * -.002 * s + X[k + 10] * .172 + X[k + 11]]; set(POLE[i], add(gp, dir, -.075), dir, H);
    }
    return out;
  }
  return { objects: [mesh], jobs: [() => { const [a, b] = build(); mesh.geometry = a; ghost.geometry = b; }], update, state: out };
}
