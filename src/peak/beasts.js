// Land animals of the mountain dive: a snow leopard on the crest to the left and a small herd of blue sheep (bharal) at the rim to the right.
//
// BODIES. Flesh is a smooth union of tapered capsules hung on the bones (a distance field, built once in JS). Lofts run along trunk, head,
//   tail and legs and send rays out to that common surface, so limbs grow out of the body without a seam; normals come from the field.
//   Every vertex follows up to four bones. The coat is painted in JS into one 512 x 512 atlas: rosettes are seeded over the skin itself.
// MOVING. All bones rest unrotated in the modelling pose, so a bone is one quaternion and one offset: p' = s * rot(q, p) + t, two texels of a
//   small float texture, one row per animal. The chest is steered, the pelvis trails behind it, feet are planted in the world and only moved in
//   their swing phase; two-bone inverse kinematics hangs the legs between body and feet, so nothing can slide.
//
// Sources. Lateral-sequence walk with the forefoot following the hind foot of its side by about a quarter of a stride and feet on the ground for
//   somewhat over 60 % of it: Hildebrand 1976 (Analysis of tetrapod gaits) and 1989 (The quadrupedal gaits of vertebrates). Panthera uncia:
//   head and body .9 to 1.25 m, shoulder about .6 m, tail .8 to 1 m (Hemmer 1972, Mammalian Species 20). Pseudois nayaur: 1.2 to 1.65 m,
//   shoulder .75 to .91 m (Wang and Hoffmann 1987, Mammalian Species 278). Bone lengths inside those outlines, speeds, breathing and timing of
//   behaviour are estimates.
import { BufferGeometry, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, DynamicDrawUsage, DataTexture, RGBAFormat, FloatType, UnsignedByteType, NearestFilter, LinearFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping } from 'three';
import { ORD, inView, rng } from '../ocean/core.js';
import { ball, tube, normals, merge } from '../ocean/mesh.js';
import { ground as SITE } from './site.js';

const PI = Math.PI, cl = (x, a, b) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const wrap = (a) => a - Math.round(a / (2 * PI)) * 2 * PI;

// ---- skeleton: the same bones for both. Right side is +x; a left bone comes first, its right twin follows after the whole left leg
const PEL = 0, LOIN = 1, CH = 2, NK1 = 3, NK2 = 4, HEAD = 5, JAW = 6, EARL = 7, EARR = 8, FL = 9, HL = 19, TAIL = 27, NB = 35, TW = 80, ROWS = 8; // front leg: shoulder blade, upper arm, forearm, hand, toes; hind leg: thigh, shank, foot, toes

// flesh: [group (0 trunk, 1 foreleg, 2 hind leg), bone in the leg, a xyz, radius, b xyz, radius, squash in x, blend]; legs are given for the right side
const LEO = {
  L: .55, rows: 1, A: [0, .50, .22], B: [0, .50, -.33], // A chest and B pelvis: the points the body is carried by
  ax: { joints: [[0, .49, -.41], [0, .53, -.16], [0, .53, .02], [0, .50, .27], [0, .525, .375], [0, .562, .468]], hw: [.03, .09, .09, .055, .045, .03], lean: .15, y0: .5 },
  tail: { z: -.41, y: .487, d: .117 }, jaw: [0, .538, .555], ear: [.069, .640, .497],
  front: [[.052, .572, .165], [.088, .405, .275], [.096, .287, .168], [.086, .108, .205], [.086, .042, .226], [.086, 0, .255]],
  hind: [[.076, .455, -.335], [.104, .283, -.232], [.088, .140, -.405], [.088, .040, -.372], [.088, 0, -.340]],
  gauge: .60, stride: [.40, .42], duty: .65, lag: .23, fmin: .75, lift: .055, scap: .40, scapUp: .020, pole: .18,
  flesh: [
    [0, 0, 0, .455, .235, .128, 0, .440, .02, .134, .84, .05], [0, 0, 0, .440, .02, .132, 0, .452, -.22, .112, .88, .05], [0, 0, 0, .475, -.24, .100, 0, .470, -.375, .082, .95, .05],
    [0, 0, 0, .535, .16, .045, 0, .545, -.28, .042, 1, .05], [0, 0, 0, .468, .25, .108, 0, .535, .43, .086, .94, .05], [0, 0, 0, .400, .315, .062, 0, .460, .42, .066, 1.15, .05], // back line, neck, ruff
    // head: skull, forehead, cheeks, muzzle, whisker pads, bridge of the nose, brows, chin
    [0, 0, 0, .575, .492, .080, 0, .583, .545, .069, 1.12, .04], [0, 0, 0, .606, .540, .047, 0, .600, .582, .034, 1.25, .03], [0, 0, .052, .540, .520, .057, .040, .536, .572, .043, 1, .03], [0, 0, 0, .552, .598, .048, 0, .546, .637, .036, 1.18, .03],
    [0, 0, .0235, .540, .632, .0295, .0205, .540, .647, .0250, 1, .010], [0, 0, 0, .593, .600, .026, 0, .566, .652, .0190, 1.25, .020], [0, 0, .030, .611, .576, .021, .048, .603, .562, .018, 1, .016], [0, 0, 0, .519, .608, .028, 0, .514, .636, .0190, 1.3, .012],
    // tail
    [0, 0, 0, .487, -.36, .052, 0, .487, -.55, .042, 1, .05], [0, 0, 0, .487, -.55, .042, 0, .487, -1.00, .052, 1, .03], [0, 0, 0, .487, -1.00, .052, 0, .487, -1.29, .045, 1, .03],
    // foreleg
    [1, 0, .056, .565, .165, .044, .088, .425, .262, .064, .8, .05], [1, 1, .090, .410, .268, .067, .095, .300, .180, .052, .85, .045], [1, 2, .096, .292, .175, .051, .087, .115, .204, .0375, .95, .03], [1, 3, .086, .108, .205, .0375, .086, .050, .226, .0370, 1.1, .02],
    [1, 4, .086, .039, .230, .039, .086, .034, .264, .034, 1.42, .02], [1, 4, .070, .022, .280, .0200, .069, .020, .294, .0180, 1, .008], [1, 4, .102, .022, .280, .0200, .103, .020, .294, .0180, 1, .008], [1, 4, .049, .021, .262, .0180, .046, .020, .275, .0165, 1, .008], [1, 4, .124, .021, .262, .0180, .127, .020, .275, .0165, 1, .008],
    // hind leg: thigh in front and behind, shank, foot
    [2, 0, .068, .430, -.300, .080, .096, .300, -.240, .050, .8, .05], [2, 0, .066, .425, -.375, .070, .090, .260, -.345, .038, .8, .05], [2, 1, .101, .285, -.240, .053, .089, .165, -.385, .032, .85, .035], [2, 2, .088, .143, -.398, .0290, .088, .050, -.374, .0315, 1, .025],
    [2, 3, .088, .036, -.372, .033, .088, .033, -.333, .031, 1.36, .02], [2, 3, .073, .020, -.317, .0175, .072, .019, -.304, .016, 1, .008], [2, 3, .103, .020, -.317, .0175, .104, .019, -.304, .016, 1, .008], [2, 3, .055, .019, -.334, .016, .052, .019, -.322, .0145, 1, .008], [2, 3, .121, .019, -.334, .016, .124, .019, -.322, .0145, 1, .008]],
  // lofts: group, side, centre line, rows, columns, rounded rows at start and end, atlas rectangle
  lofts: [
    { g: 0, pts: [[0, .47, -.40], [0, .465, -.28], [0, .447, -.10], [0, .447, .08], [0, .458, .22], [0, .485, .32], [0, .520, .40], [0, .555, .52]], seg: [25, 20], cap: [3, 0], r: [0, 0, 400, 176], max: .165 },
    { g: 0, pts: [[0, .550, .43], [0, .570, .50], [0, .570, .56], [0, .556, .603], [0, .548, .634]], seg: [14, 20], cap: [3, 4], max: .093, r: [0, 176, 190, 144], head: 1 },
    { g: 0, pts: [[0, .487, -.40], [0, .487, -.80], [0, .487, -1.29]], seg: [17, 9], cap: [0, 3], r: [400, 0, 112, 176], tail: 1 },
    { g: 1, side: -1, pts: 'front', seg: [16, 11], cap: [0, 3], r: [190, 176, 80, 144] }, { g: 1, side: 1, pts: 'front', seg: [16, 11], cap: [0, 3], r: [270, 176, 80, 144] },
    { g: 2, side: -1, pts: 'hind', seg: [16, 11], cap: [0, 3], r: [350, 176, 80, 144] }, { g: 2, side: 1, pts: 'hind', seg: [16, 11], cap: [0, 3], r: [430, 176, 80, 144] }],
  front2: [[.070, .50, .215], [.090, .405, .262], [.095, .29, .178], [.086, .112, .204], [.086, .05, .222], [.086, .028, .262]],
  hind2: [[.070, .44, -.34], [.088, .36, -.30], [.098, .285, -.255], [.089, .150, -.390], [.088, .055, -.374], [.088, .027, -.330]]
};

const SHEEP = {
  L: .70, rows: 7, A: [0, .70, .24], B: [0, .70, -.38], tau: .018,
  ax: { joints: [[0, .74, -.53], [0, .74, -.18], [0, .74, .02], [0, .74, .30], [0, .86, .41], [0, .985, .51]], hw: [.04, .10, .10, .07, .06, .04], lean: .8, y0: .72 },
  tail: { z: -.53, y: .735, d: .02 }, jaw: [0, .94, .60], ear: [.060, 1.028, .505],
  front: [[.055, .80, .17], [.100, .585, .30], [.105, .47, .175], [.095, .265, .205], [.095, .085, .200], [.095, 0, .240]],
  hind: [[.085, .70, -.38], [.125, .505, -.27], [.095, .335, -.475], [.095, .095, -.435], [.095, 0, -.395]],
  gauge: .85, stride: [.40, .62], duty: .66, lag: .24, fmin: .8, lift: .075, scap: .30, scapUp: .008, pole: .12,
  flesh: [
    [0, 0, 0, .655, .235, .165, 0, .650, 0, .188, .80, .07], [0, 0, 0, .650, 0, .186, 0, .665, -.26, .168, .88, .07], [0, 0, 0, .690, -.30, .148, 0, .695, -.435, .108, .95, .07], [0, 0, 0, .822, .15, .048, 0, .785, -.03, .046, 1, .08], [0, 0, 0, .785, -.03, .046, 0, .797, -.36, .050, 1, .07],
    [0, 0, 0, .700, .27, .140, 0, .945, .465, .090, .80, .07], [0, 0, 0, .600, .33, .090, 0, .830, .440, .074, .80, .07],
    [0, 0, 0, 1.000, .525, .064, 0, .988, .600, .057, .98, .04], [0, 0, 0, .970, .610, .050, 0, .918, .752, .033, .86, .04], [0, 0, 0, .940, .570, .046, 0, .898, .725, .026, .85, .03], [0, 0, .040, 1.004, .590, .020, .036, .985, .630, .016, 1, .02], [0, 0, .026, 1.040, .545, .032, .020, 1.045, .530, .030, 1, .03],
    [0, 0, 0, .735, -.50, .036, 0, .700, -.645, .020, 1, .04],
    [1, 0, .070, .760, .195, .050, .098, .600, .290, .078, .72, .07], [1, 1, .098, .600, .285, .076, .105, .480, .185, .054, .8, .05], [1, 2, .105, .470, .180, .052, .096, .275, .205, .0315, .9, .03], [1, 3, .095, .265, .206, .0315, .095, .100, .201, .0235, .95, .02], [1, 4, .095, .083, .203, .0275, .095, .048, .228, .0255, 1, .015], [1, 4, .095, .030, .235, .028, .095, .022, .260, .0225, 1.12, .010],
    [2, 0, .076, .665, -.335, .118, .118, .520, -.280, .066, .72, .07], [2, 0, .076, .660, -.435, .092, .104, .450, -.415, .040, .72, .07], [2, 1, .120, .505, -.280, .060, .098, .360, -.455, .0325, .85, .04], [2, 2, .095, .338, -.472, .0325, .095, .110, -.437, .0245, .95, .02], [2, 3, .095, .093, -.433, .0285, .095, .052, -.408, .0265, 1, .015], [2, 3, .095, .030, -.400, .0285, .095, .022, -.374, .0230, 1.12, .010]],
  lofts: [
    { g: 0, pts: [[0, .70, -.45], [0, .685, -.28], [0, .655, 0], [0, .660, .17], [0, .690, .27], [0, .780, .355], [0, .890, .435], [0, 1.000, .515]], seg: [19, 14], cap: [3, 0], r: [0, 320, 200, 192], max: .22 },
    { g: 0, pts: [[0, .995, .500], [0, .975, .600], [0, .935, .690], [0, .914, .748]], seg: [6, 10], cap: [3, 2], r: [200, 320, 110, 110], head: 1 },
    { g: 0, pts: [[0, .735, -.50], [0, .700, -.64]], seg: [2, 5], cap: [0, 2], r: [200, 430, 110, 82], tail: 1 },
    { g: 1, side: -1, pts: 'front', seg: [11, 8], cap: [0, 2], r: [310, 320, 50, 192] }, { g: 1, side: 1, pts: 'front', seg: [11, 8], cap: [0, 2], r: [360, 320, 50, 192] },
    { g: 2, side: -1, pts: 'hind', seg: [11, 8], cap: [0, 2], r: [410, 320, 50, 192] }, { g: 2, side: 1, pts: 'hind', seg: [11, 8], cap: [0, 2], r: [460, 320, 50, 192] }],
  front2: [[.080, .68, .245], [.100, .585, .285], [.104, .47, .186], [.095, .27, .205], [.095, .09, .202], [.095, .032, .236]],
  hind2: [[.080, .68, -.375], [.100, .58, -.340], [.114, .50, -.300], [.096, .345, -.462], [.095, .10, -.436], [.095, .032, -.400]]
};

// ---- distance field
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function prim(f, x, y, z) {
  const sx = 1 / f[10], ax = f[2] * sx, ay = f[3], az = f[4], bx = f[6] * sx - ax, by = f[7] - ay, bz = f[8] - az, px = x * sx - ax, py = y - ay, pz = z - az, t = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9), 0, 1), dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  return (Math.sqrt(dx * dx + dy * dy + dz * dz) - mix(f[5], f[9], t)) * Math.min(1, f[10]);
}
// the point of the elbow, the knob of the wrist, the tendon to the heel and the heel: r = radius of the shin (as in ski/life-body.js)
const joints = ([, , e, k], [, n, h], r) => [[1, 2, e[0], e[1] + r * .9, e[2] - r * 1.5, r * .8, e[0], e[1] - r * 1.6, e[2] - r * .1, r, .8, r], [1, 3, k[0], k[1] + r * .5, k[2] + r * .14, r * 1.16, k[0], k[1] - r * .9, k[2] + r * .06, r * 1.05, .95, r * .5],
  [2, 1, mix(n[0], h[0], .5), mix(n[1], h[1], .42), mix(n[2], h[2], .66), r * .95, h[0], h[1] + r * 1.1, h[2] - r * 1.05, r * .48, .75, r * .8], [2, 2, h[0], h[1] + r * 1.1, h[2] - r * 1.0, r * .55, h[0], h[1] - r * 1.1, h[2] - r * .25, r * .85, .8, r * .5]];
LEO.flesh.push(...joints(LEO.front, LEO.hind, .025)); SHEEP.flesh.push(...joints(SHEEP.front, SHEEP.hind, .029));
function field(F, x, y, z, g) { x = Math.abs(x); let d = 9; for (let i = 0; i < F.length; i++) { const f = F[i]; if (g != null && f[0] != g) continue; const e = prim(f, x, y, z); if (e < d + .06) d = smin(d, e, f[11]); } return d; }
function march(F, o, d, g) { let t = 0; for (let i = 0; i < 26; i++) { const e = field(F, o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t, g); t -= e * .9; if (Math.abs(e) < 2e-4 || t < 0) break; } return Math.max(t, 0); }

// ---- one loft: rays from a centre line to the skin. Fills pos, nor, uv, bones; keeps the grid for the coat painter
function loftOf(S, l) {
  const F = S.flesh, src = typeof l.pts == 'string' ? S[l.pts + '2'].map((p) => [p[0] * l.side, p[1], p[2]]) : l.pts, N = src.length - 1, len = [0]; for (let i = 0; i < N; i++) len.push(len[i] + Math.hypot(src[i + 1][0] - src[i][0], src[i + 1][1] - src[i][1], src[i + 1][2] - src[i][2]));
  const at = (t) => { t = cl(t, 0, 1) * len[N]; let i = 0; while (i < N - 1 && t > len[i + 1]) i++; const x = (t - len[i]) / (len[i + 1] - len[i]), a = src[i], b = src[i + 1], p = src[Math.max(0, i - 1)], q = src[Math.min(N, i + 2)], x2 = x * x, x3 = x2 * x; return a.map((_, c) => (2 * x3 - 3 * x2 + 1) * a[c] + (x3 - 2 * x2 + x) * (b[c] - p[c]) * .5 + (3 * x2 - 2 * x3) * b[c] + (x3 - x2) * (q[c] - a[c]) * .5); };
  const [nr, nc] = l.seg, [c0, c1] = l.cap, R = []; for (let i = 0; i < c0; i++) R.push([0, -(1 - i / c0) * .5 * PI]); for (let i = 0; i <= nr; i++) R.push([i / nr, 0]); for (let i = 1; i <= c1; i++) R.push([1, i / c1 * .5 * PI]);
  const G = { l, nr: R.length, nc: nc + 1, p: [], n: [], out: [], f: [], ao: [] };
  return { G, rows: R.length, row(i) {
    const [t, tilt] = R[i], o = at(t), a = at(t - .03), b = at(t + .03); let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], k = 1 / Math.hypot(tx, ty, tz); tx *= k; ty *= k; tz *= k;
    let ux = 1 - tx * tx, uy = -tx * ty, uz = -tx * tz; k = 1 / Math.hypot(ux, uy, uz); ux *= k; uy *= k; uz *= k; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, ct = Math.cos(tilt), st = Math.sin(tilt), d = [0, 0, 0];
    for (let j = 0; j <= nc; j++) {
      const an = (j % nc / nc - .25) * 2 * PI, c = Math.cos(an) * ct, s = Math.sin(an) * ct; d[0] = ux * c + vx * s + tx * st; d[1] = uy * c + vy * s + ty * st; d[2] = uz * c + vz * s + tz * st;
      const own = march(F, o, d, l.g), all = own > 0 ? march(F, o, d) : 0, r = Math.min(all, own + .035, tilt ? l.max || 1 : .34), x = o[0] + d[0] * r, y = o[1] + d[1] * r, z = o[2] + d[2] * r, e = .003;
      let nx = field(F, x + e, y, z) - field(F, x - e, y, z), ny = field(F, x, y + e, z) - field(F, x, y - e, z), nz = field(F, x, y, z + e) - field(F, x, y, z - e); const q = 1 / (Math.hypot(nx, ny, nz) || 1);
      G.p.push(x, y, z); G.n.push(nx * q, ny * q, nz * q); G.out.push(r < all - .002 ? 0 : 1); G.f.push(field(F, x, y, z)); G.ao.push(cl(field(F, x + nx * q * .07, y + ny * q * .07, z + nz * q * .07) / .07, 0, 1));
    }
  } };
}
// which bones move a point of the skin: trunk bones share by place along the back, leg bones by nearness
const W0 = new Float32Array(NB);
function weigh(S, x, y, z, g, I, W) {
  W0.fill(0); const F = S.flesh, ax = Math.abs(x), side = x < 0 ? 0 : 1, tau = S.tau || .014; let dA = 9;
  for (const f of F) if (f[0] == 0) dA = Math.min(dA, prim(f, ax, y, z));
  const T = S.ax, c = z + T.lean * (y - T.y0) * sm(.08, .3, z), wa = Math.exp(-Math.max(dA, 0) / tau), ps = sm(-.045, .045, c - T.joints[0][2]);
  if (ps < 1) { const q = cl((S.tail.z - z) / S.tail.d - .5, 0, 7), i = Math.floor(q), e = sm(.1, .9, q - i); W0[TAIL + i] += wa * (1 - e) * (1 - ps); W0[TAIL + Math.min(7, i + 1)] += wa * e * (1 - ps); }
  let left = ps; for (let i = 5; i >= 0; i--) { const j = T.joints[i], h = T.hw[i], zc = j[2] + T.lean * (j[1] - T.y0) * sm(.08, .3, j[2]), e = i ? sm(zc - h, zc + h, c) : 1; W0[i] += wa * left * e; left *= 1 - e; }
  for (const f of F) if (f[0]) { const b = f[0] == 1 ? FL + side * 5 + f[1] : HL + side * 4 + f[1]; W0[b] = Math.max(W0[b], Math.exp(-Math.max(prim(f, ax, y, z), 0) / tau) * 1.0); }
  if (g == 0 && z > S.jaw[2] + .02 && y < S.jaw[1] - .012) { const e = sm(S.jaw[1] - .012, S.jaw[1] - .018, y) * sm(S.jaw[2] + .02, S.jaw[2] + .05, z); W0[JAW] = W0[HEAD] * e; W0[HEAD] *= 1 - e; }
  let s = 0; for (let k = 0; k < 4; k++) { let b = 0; for (let i = 1; i < NB; i++) if (W0[i] > W0[b]) b = i; I.push(b); W.push(W0[b]); s += W0[b]; W0[b] = -1; }
  for (let k = W.length - 4; k < W.length; k++) W[k] = Math.max(W[k], 0) / s;
}


// ---- coats: painted once in JS, colours stored as square roots. a = black markings, stronger in rams
const AT = 512, hsh = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 - 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function vn(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); c *= c * (3 - 2 * c);
  return mix(mix(mix(hsh(i, j, k), hsh(i + 1, j, k), a), mix(hsh(i, j + 1, k), hsh(i + 1, j + 1, k), a), b), mix(mix(hsh(i, j, k + 1), hsh(i + 1, j, k + 1), a), mix(hsh(i, j + 1, k + 1), hsh(i + 1, j + 1, k + 1), a), b), c); }
function gridAt(G, u, v, o) { // point and normal on a loft, u along, v round
  const a = cl(u, 0, 1) * (G.nr - 1), b = cl(v, 0, 1) * (G.nc - 1), i = Math.min(G.nr - 2, a | 0), j = Math.min(G.nc - 2, b | 0), f = a - i, g = b - j, A = (i * G.nc + j) * 3, B = A + G.nc * 3;
  for (let c = 0; c < 3; c++) { o[c] = (G.p[A + c] * (1 - g) + G.p[A + 3 + c] * g) * (1 - f) + (G.p[B + c] * (1 - g) + G.p[B + 3 + c] * g) * f; o[c + 3] = (G.n[A + c] * (1 - g) + G.n[A + 3 + c] * g) * (1 - f) + (G.n[B + c] * (1 - g) + G.n[B + 3 + c] * g) * f; }
  o[6] = G.out[A / 3] && G.out[A / 3 + 1] && G.out[B / 3] && G.out[B / 3 + 1];
}
const CELL = .06, cellOf = (x, y, z) => (Math.floor(x / CELL) + 64) * 65536 + (Math.floor(y / CELL) + 64) * 256 + Math.floor(z / CELL) + 64;
// spacing of the spots over the leopard's body, metres
function spacing(o, l) { const [x, y, z, nx, ny] = o; if (l.head) return z > .625 ? 0 : mix(.032, .019, sm(.48, .56, z)); if (l.tail) return z < -.80 ? 0 : .066; if (l.g) { const t = sm(.06, .40, y); return mix(.024, .080, t * t * .6 + t * .4); }
  if (ny < -.62) return 0; return z > .26 ? mix(.074, .036, sm(.26, .47, z)) : ny > .86 ? .060 : .086; }
function seedSpots(Gs, rnd) {
  const { S, at } = seedSpots.o || (seedSpots.o = { S: [], at: new Array(7) }), map = new Map();
  for (let k = 0; k < 2200; k++) {
    const G = Gs[Math.min(6, [0, 0, 0, 0, 1, 1, 2, 3, 4, 5, 6][Math.floor(rnd() * 11)])]; gridAt(G, rnd(), rnd(), at); if (!at[6]) continue; const s = spacing(at, G.l); if (!s) continue; let ok = 1;
    for (const q of S) { const r = (s + q.s) * .5, e = (at[0] - q.x) ** 2 + (at[1] - q.y) ** 2 + (at[2] - q.z) ** 2; if (e < r * r * .82) { ok = 0; break; } } if (!ok) continue;
    const N = [at[3], at[4], at[5]], h = G.l.g ? [0, -1, -.2] : [0, 0, 1], d = N[0] * h[0] + N[1] * h[1] + N[2] * h[2], T = h.map((v, c) => v - N[c] * d), l = 1 / (Math.hypot(...T) || 1); for (let c = 0; c < 3; c++) T[c] *= l;
    S.push({ x: at[0], y: at[1], z: at[2], s, N, T, B: [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]], ros: s > .052 ? sm(.050, .062, s) : 0, f: rnd() * 6.283, g: rnd() * 6.283, m: 3 + Math.floor(rnd() * 3), e: 1 + rnd() * .30, w: .86 + rnd() * .3 });
  }
  for (const q of S) { const c = cellOf(q.x, q.y, q.z); (map.get(c) || map.set(c, []).get(c)).push(q); } return map;
}
const col = [0, 0, 0, 0], set = (r, g, b) => { col[0] = r; col[1] = g; col[2] = b; }, to = (r, g, b, t) => { col[0] += (r - col[0]) * t; col[1] += (g - col[1]) * t; col[2] += (b - col[2]) * t; };
function coatLeo(S, spots, o, l) {
  let [x, y, z, nx, ny, nz] = o; const zz = z; if (l.head && z > .60) z = .60 + (z - .60) / .79; const ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 260, y * 45, z * 260) : vn(x * 260, y * 260, z * 45), big = vn(x * 9 + 5, y * 9, z * 9), inn = leg ? sm(.15, .75, -nx * Math.sign(x)) * .6 : 0;
  // smoky grey back, cream flanks, white belly, chest and inner legs
  set(.245, .243, .238); to(.335, .328, .312, sm(.55, -.25, ny)); to(.185, .182, .178, sm(.6, 1, ny) * .5); if (l.tail) to(.315, .298, .27, .5);
  const white = Math.max(leg ? 0 : sm(-.25, -.75, ny + (big - .5) * .3), inn * .85, leg ? sm(.09, .03, y) * .35 : 0); to(.55, .54, .51, white); for (let c = 0; c < 3; c++) col[c] *= .86 + .22 * st + .12 * (big - .5);
  const E = S.eye, u = ax - E[0], v = y - E[1] - .22 * u;
  if (l.head) to(.52, .505, .475, Math.max(sm(.570, .545, y) * sm(.57, .61, z) * .9, sm(.024, .012, Math.hypot(u * .8, y - E[1] - .025)) * .6, sm(.030, .018, Math.hypot(u * .7, y - E[1] + .026)) * .5)); // white muzzle, chin, and above and below the eye
  // spots and rosettes
  const j = (st - .5) * .010; let dark = 0, ins = 0; const jx = x + (vn(x * 60, y * 60, z * 60) - .5) * .014, jy = y + (vn(x * 60 + 9, y * 60, z * 60) - .5) * .014 + (leg ? j : 0), jz = zz + (leg ? 0 : j), cx = Math.floor(x / CELL) + 64, cy = Math.floor(y / CELL) + 64, cz = Math.floor(z / CELL) + 64;
  if (white < .9) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const L = spots.get((cx + a) * 65536 + (cy + b) * 256 + cz + c); if (L) for (const q of L) {
    const dx = jx - q.x, dy = jy - q.y, dz = jz - q.z, R = q.s * (q.ros ? .445 : l.head ? .32 : .31) * q.w; if (dx * dx + dy * dy + dz * dz > R * R * 2.6 || nx * q.N[0] + ny * q.N[1] + nz * q.N[2] < -.1) continue;
    const u = (dx * q.T[0] + dy * q.T[1] + dz * q.T[2]) / q.e, v = dx * q.B[0] + dy * q.B[1] + dz * q.B[2], w = Math.atan2(v, u), h = (dx * q.N[0] + dy * q.N[1] + dz * q.N[2]) * .5, r = Math.sqrt(u * u + v * v + h * h) / R * (1 + .13 * Math.sin(2 * w + q.f) + .09 * Math.sin(3 * w + q.g));
    const ring = sm(.44, .70, r) * sm(1.12, .88, r), gap = sm(-.95, -.35, Math.cos(q.m * w + q.g) + .35 * Math.sin(w + q.f)); dark = Math.max(dark, mix(sm(1.10, .66, r), ring * (.18 + .78 * gap), q.ros)); ins = Math.max(ins, q.ros * sm(.72, .5, r)); } }
  if (l.tail) { const a = z * 1 + .02 * (vn(x * 30, y * 30, z * 30) - .5), k = sm(.05, .5, Math.sin(a * 62) + .25 * (big - .5)) * sm(-.78, -.86, z) * sm(-.75, -.35, ny + (big - .5) * .5); dark = Math.max(dark, k, sm(-1.24, -1.30, z)); }
  if (!l.head && !leg && !l.tail && z < .32) dark = Math.max(dark, .75 * sm(.016, .009, ax + (vn(z * 40, 3, 1) - .5) * .012) * sm(.93, .97, ny)); // the dark line along the spine
  to(.21, .19, .165, ins * .42 * (1 - white)); to(.020, .018, .017, dark * (1 - white * .8) * .95);
  if (leg && y < .012) to(.10, .08, .07, .8); // pads
  if (l.head) {
    const d = Math.hypot(u * .82, v * (v > 0 ? 1.15 : 1), (zz - E[2]) * .8), nose = .564;
    to(.17, .16, .145, sm(.013, .006, ax) * sm(.60, .66, z) * sm(.560, .580, y) * .6); // darker bridge of the nose
    to(.014, .012, .011, Math.max(sm(.0212, .0182, d), sm(.0050, .0020, Math.abs(u + (E[1] - y) * .55)) * sm(E[1] - .034, E[1] - .022, y) * sm(E[1] - .004, E[1] - .012, y) * .75, sm(.0045, .002, Math.abs(y - E[1] + .10 * u + .004)) * sm(.010, .016, u) * sm(.034, .022, u) * .8)); // rim, tear line, outer corner
    to(.060, .044, .042, sm(.0185, .0155, ax + Math.max(0, nose - y) * .8) * sm(nose - .017, nose - .013, y) * sm(nose + .0105, nose + .007, y) * sm(.668, .674, z)); to(.02, .015, .014, sm(.0035, .0015, Math.abs(ax - .0085)) * sm(.003, .0015, Math.abs(y - nose + .008)) * sm(.672, .678, z));
    const mouth = .5245 - .006 * sm(.002, .026, ax); // upper lip parted in the middle, corners low
    to(.03, .022, .02, Math.max(sm(.0032, .0012, Math.abs(y - mouth)) * sm(.605, .625, z) * sm(.040, .026, ax), sm(.0026, .0010, ax) * sm(nose - .015, nose - .019, y) * sm(.520, .524, y) * sm(.65, .66, z)) * .75);
    const wh = Math.abs(((y - .530) * 150 + .5) % 1 - .5) * 2; if (z > .632 && z < .676 && ax > .017 && y > .530 && y < .558) to(.10, .09, .08, sm(.5, .2, wh) * .5); // rows of whisker spots
  }
}
function coatSheep(S, spots, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), leg = l.g > 0, st = leg || (z > .3 && !l.head) ? vn(x * 200, y * 40, z * 160) : vn(x * 200, y * 200, z * 40), big = vn(x * 7 + 2, y * 7, z * 7), w = (big - .5); let black = 0;
  set(.185, .170, .155); to(.215, .190, .162, sm(.3, 1, ny) * .6); to(.155, .150, .146, sm(.62, .54, y) * .6); // slate grey-brown
  const inn = sm(.0, .6, -nx * Math.sign(x)); let white = 0;
  if (leg) { const front = nz * .9 + nx * Math.sign(x) * .35; white = Math.max(inn * sm(.75, .55, y), sm(.42, .30, y) * sm(.45, .05, front), 0); black = sm(.62, .50, y) * sm(.30, .62, front + w * .25); if (l.g == 2) black *= sm(.60, .45, y); const knee = sm(.035, .02, Math.abs(y - (l.g == 1 ? .235 : .30))) ; black *= 1 - knee * .75; white = Math.max(white, knee * .5); if (y < .042) { white = 0; black = 1; } }
  else if (l.head) { white = sm(.945, .905, y - (z - .6) * -.32) * sm(.57, .62, z) * .8 + sm(.725, .76, z) * .5; to(.13, .12, .11, sm(.62, .70, z) * sm(.3, .8, ny) * .8); black = sm(.755, .775, z) * .7; const d = Math.hypot(ax - S.eye[0], y - S.eye[1], z - S.eye[2]); to(.52, .49, .45, sm(.034, .022, d) * .55); white *= 1 - sm(.02, .015, d); black = Math.max(black, sm(.0165, .0135, d)); }
  else if (l.tail) { black = 1; white = 0; }
  else { // belly white, a black stripe along the flank between elbow and knee, dark chest, white rump
    const f = .530 + .05 * w + .035 * sm(.0, -.3, z), a = sm(.24, .16, z) * sm(-.36, -.28, z); white = sm(f, f - .025, y) * sm(.32, .22, z); black = sm(.026, .012, Math.abs(y - f - .016)) * a; white = Math.max(white, sm(-.485, -.515, z + .25 * (.74 - y) * 0) * .95);
    black = Math.max(black, sm(.25, .33, z) * sm(.55, .9, nz * .8 - ny * .6 + w * .3) * sm(.93, .80, y) * .85);
  }
  to(.74, .72, .68, cl(white, 0, 1) * (1 - black * .6)); for (let c = 0; c < 3; c++) col[c] *= .80 + .32 * st + .3 * w; col[3] = cl(black, 0, 1);
}

// ---- putting the parts together. part = atlas u, v (or place on an eye, ear, horn), id, length of the fur; bI, bW = bones and weights; color.r = openness
const ID = { FUR: 0, EAR: 1, EYE: 2, HORN: 3, LEG: 5 }, FUR = .034;
const parts = () => ({ J: [], P: [], N: [], Q: [], O: [], BI: [], BW: [], I: [] });
function addLoft(S, { J, P, N, Q, O, BI, BW, I }, G) {
  {
    const l = G.l, [rx, ry, rw, rh] = l.r, tall = rh > rw * 1.05, v0 = P.length / 3, W = G.nc;
    for (let i = 0; i < G.nr; i++) for (let j = 0; j < W; j++) {
      const k = i * W + j, x = G.p[k * 3], y = G.p[k * 3 + 1], z = G.p[k * 3 + 2], ny = G.n[k * 3 + 1], a = i / (G.nr - 1), b = j / (W - 1), u = tall ? b : a, v = tall ? a : b; P.push(x, y, z); N.push(G.n[k * 3], ny, G.n[k * 3 + 2], 0); O.push(G.ao[k], 0, 0, 0);
      const fur = l.g ? mix(.16, .62, sm(.12, S.L * .75, y)) : l.head ? mix(.50, .10, sm(.52, .62, z)) * mix(.12, 1, sm(S.eye[3] * 1.2, S.eye[3] * 3.6, Math.hypot(Math.abs(x) - S.eye[0], y - S.eye[1], z - S.eye[2]))) : l.tail ? .85 : mix(.55 + .45 * sm(.1, -.6, ny) + .25 * sm(.2, .4, z), .50, sm(.50, .95, a));
      Q.push((rx + 1.5 + u * (rw - 3)) / AT, (ry + 1.5 + v * (rh - 3)) / AT, l.g ? ID.LEG : ID.FUR, Math.min(fur, 1)); weigh(S, x, y, z, l.g, BI, BW);
    }
    const tri = (a, b, c) => { if (G.f[a] < -.03 && G.f[b] < -.03 && G.f[c] < -.03) return; const p = G.p, e = [0, 1, 2].map((q) => p[b * 3 + q] - p[a * 3 + q]), f = [0, 1, 2].map((q) => p[c * 3 + q] - p[a * 3 + q]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (Math.hypot(...n) < 1e-9) return;
      const A = a + v0, B = b + v0, C = c + v0; if (flip) I.push(A, C, B); else I.push(A, B, C); if (Q[A * 4 + 3] + Q[B * 4 + 3] + Q[C * 4 + 3] > .72) { if (flip) J.push(A, C, B); else J.push(A, B, C); } }; let flip = 0, vote = 0;
    for (let i = 0; i + 1 < G.nr; i++) for (let j = 0; j + 1 < W; j++) { const a = (i * W + j) * 3, b = a + 3, c = a + W * 3, p = G.p, e = [0, 1, 2].map((q) => p[b + q] - p[a + q]), f = [0, 1, 2].map((q) => p[c + q] - p[a + q]); vote += (e[1] * f[2] - e[2] * f[1]) * G.n[a] + (e[2] * f[0] - e[0] * f[2]) * G.n[a + 1] + (e[0] * f[1] - e[1] * f[0]) * G.n[a + 2]; } flip = vote < 0;
    for (let i = 0; i + 1 < G.nr; i++) for (let j = 0; j + 1 < W; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; if ((i + j) & 1) { tri(a, b, c); tri(b, d, c); } else { tri(a, b, d); tri(a, d, c); } }
  }
}
function pack({ J, P, N, Q, O, BI, BW, I }, extra) {
  for (const e of extra) { const v0 = P.length / 3, n = normals(e); for (let v = 0; v < e.p.length / 3; v++) { P.push(e.p[v * 3], e.p[v * 3 + 1], e.p[v * 3 + 2]); N.push(n[v * 3], n[v * 3 + 1], n[v * 3 + 2], 0); O.push(1, 0, 0, 0); Q.push(e.q[v * 4], e.q[v * 4 + 1], e.id, 0); BI.push(e.bone, 0, 0, 0); BW.push(1, 0, 0, 0); } for (const i of e.i) I.push(i + v0); }
  const put = (A, a, k) => { for (let i = 0; i < A.length; i++) a[i] = Math.round(A[i] * k(i)); return a; }, g = {};
  g.index = new BufferAttribute(new Uint16Array(I), 1); g.long = new BufferAttribute(new Uint16Array(J), 1); g.position = new BufferAttribute(new Float32Array(P), 3); g.normal = new BufferAttribute(put(N, new Int8Array(N.length), () => 127), 4, true);
  g.part = new BufferAttribute(put(Q, new Int16Array(Q.length), (i) => (i % 4 == 2 ? 1 : 32767)), 4, true); g.color = new BufferAttribute(put(O, new Uint8Array(O.length), () => 255), 4, true); g.bI = new BufferAttribute(new Uint8Array(BI), 4); g.bW = new BufferAttribute(put(BW, new Uint8Array(BW.length), () => 255), 4, true); return g;
}
function finish(A, count, long) { const g = count ? new InstancedBufferGeometry() : new BufferGeometry(); g.setIndex(long ? A.long : A.index); for (const k of ['position', 'normal', 'part', 'color', 'bI', 'bW']) g.setAttribute(k, A[k]); if (count) g.instanceCount = count; return g; }
// an ear: a thin bowl open towards f, long axis up. q = place across and along; the sign of q.x tells the hollow side
function ear(S, side, w, h, up, f, cup, tip, bone, sub = 1) {
  const e = ball({ sub }), [cx, cy, cz] = S.ear, rx = up[1] * f[2] - up[2] * f[1], ry = up[2] * f[0] - up[0] * f[2], rz = up[0] * f[1] - up[1] * f[0]; for (let v = 0, k = 0; v < e.p.length; v += 3, k += 4) {
    const a = e.p[v], b = e.p[v + 1], c = e.p[v + 2], t = b * .5 + .5, s = a * w * (1 - tip * t * t), u = b * h, d = c * .004 - cup * (1 - Math.min(1, a * a + b * b)); e.q[k] = c > 0 ? 1 : 0; e.q[k + 1] = Math.sqrt(a * a + b * b);
    e.p[v] = side * (cx + rx * s + up[0] * u + f[0] * d); e.p[v + 1] = cy + ry * s + up[1] * u + f[1] * d; e.p[v + 2] = cz + rz * s + up[2] * u + f[2] * d; }
  let V = 0; const P = e.p, I = e.i; for (let k = 0; k < I.length; k += 3) { const [a, b, c] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3], o = [side * cx, cy, cz], A = [0, 1, 2].map((q) => P[a + q] - o[q]), B = [0, 1, 2].map((q) => P[b + q] - o[q]), C = [0, 1, 2].map((q) => P[c + q] - o[q]); V += A[0] * (B[1] * C[2] - B[2] * C[1]) + A[1] * (B[2] * C[0] - B[0] * C[2]) + A[2] * (B[0] * C[1] - B[1] * C[0]); }
  if (V < 0) for (let k = 0; k < I.length; k += 3) { const t = I[k]; I[k] = I[k + 1]; I[k + 1] = t; } e.n = null; e.id = ID.EAR; e.bone = bone; return e;
}
const unit = (v) => { const l = 1 / Math.hypot(...v); return v.map((x) => x * l); };
function eyeball(S, side) { const [x, y, z, r] = S.eye, f = unit([side * .42, .17, .88]), e = ball({ r, sub: 1, at: [side * x, y, z] }), R = unit([f[2], 0, -f[0]]); for (let v = 0, k = 0; v < e.p.length; v += 3, k += 4) { const a = (e.p[v] - side * x) / r, b = (e.p[v + 1] - y) / r, c = (e.p[v + 2] - z) / r; e.q[k] = a * R[0] + c * R[2]; e.q[k + 1] = b; if (a * f[0] + b * f[1] + c * f[2] < 0) e.q[k] = e.q[k + 1] = 1; } e.id = ID.EYE; e.bone = HEAD; return e; }

// ---- small vector algebra. Numbers go in and out through typed registers: a call that is not inlined would box every double it is handed, and a plain
// `let` at the top would do so at every write. O: point in and out, R: yaw, pitch, roll, Q: corners of a leg, T: quaternions
const O = new Float64Array(3), R = new Float64Array(3), Q = new Float64Array(12), T = new Float32Array(16), TM = new Float64Array(2);
function rot(q, k) { const x = O[0], y = O[1], z = O[2], a = q[k], b = q[k + 1], c = q[k + 2], w = q[k + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); O[0] = x + w * tx + b * tz - c * ty; O[1] = y + w * ty + c * tx - a * tz; O[2] = z + w * tz + a * ty - b * tx; }
function qyp(o, k) { const y = R[0] * .5, p = -R[1] * .5, a = -R[2] * .5, cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), ca = Math.cos(a), sa = Math.sin(a), x0 = cy * sp, y0 = sy * cp, z0 = -sy * sp, w0 = cy * cp; o[k] = x0 * ca + y0 * sa; o[k + 1] = y0 * ca - x0 * sa; o[k + 2] = z0 * ca + w0 * sa; o[k + 3] = w0 * ca - z0 * sa; }
function mul(o, k, p, i, q, j) { const a = p[i], b = p[i + 1], c = p[i + 2], d = p[i + 3], e = q[j], f = q[j + 1], g = q[j + 2], h = q[j + 3]; o[k] = d * e + a * h + b * g - c * f; o[k + 1] = d * f - a * g + b * h + c * e; o[k + 2] = d * g + a * f - b * e + c * h; o[k + 3] = d * h - a * e - b * f - c * g; }
function half(o, k, i, j) { const s = o[i] * o[j] + o[i + 1] * o[j + 1] + o[i + 2] * o[j + 2] + o[i + 3] * o[j + 3] < 0 ? -1 : 1, a = o[i] + o[j] * s, b = o[i + 1] + o[j + 1] * s, c = o[i + 2] + o[j + 2] * s, d = o[i + 3] + o[j + 3] * s, l = 1 / Math.sqrt(a * a + b * b + c * c + d * d); o[k] = a * l; o[k + 1] = b * l; o[k + 2] = c * l; o[k + 3] = d * l; }
// ---- one four-legged animal. Steer it with x, z (chest), yaw, vg (wanted speed), goX, goZ; pose it with sit, lie, neck, look...
const LF = 0, RF = 1, LH = 2, RH = 3;
class Quad {
  constructor(S, H, scale = 1) {
    this.S = S; this.H = H; this.s = scale; this.D = null; for (const k of ['fx', 'fy', 'fz', 'lx', 'ly', 'lz', 'wx', 'wy', 'wz', 'u', 'du', 'lift', 'base']) this[k] = new Float32Array(4); // feet: standing at f, lifted at l, now at w; u = swing phase, -1 while the foot stands
    this.off = new Float32Array([S.lag, .5 + S.lag, 0, .5]); this.ty = new Float32Array(8); this.tp = new Float32Array(8); this.nose = new Float32Array(3); this.head = new Float32Array(3); this.LB = (S.A[2] - S.B[2]) * scale + 1e-9;
    // every number starts as a fraction, so that all animals keep one hidden class for good
    for (const k of ['x', 'z', 'yaw', 'v', 'vg', 'px', 'pz', 'acc', 'ph', 'goX', 'goZ', 'far', 'gA', 'gB', 'sit', 'lie', 'sitG', 'lieG', 'low', 'lowG', 'neck', 'neckG', 'hy', 'hp', 'hvy', 'hvp', 'hyG', 'hpG', 'roll', 'jaw', 'earY', 'earP', 'quick', 'curl', 'curlG', 'swish', 'swishG', 'lay', 'hop', 'hopT', 'hopD', 'hopH', 'yA', 'yB', 'ovA', 'ovB', 'dA', 'dB', 'yp', 'el', 'kick', 'wk', 'lieA', 'lowB', 'air', 'f', 'tm', 'next', 'lookX', 'lookY', 'lookZ', 'sd', 'hopRest']) this[k] = .1 + 1e-9;
    this.go = false; this.stopAt = true; this.walking = false; this.kind = this.home = null; this.mode = this.seen = this.jump = this.row = 0; this.sit = this.lie = this.sitG = this.lieG = this.low = this.lowG = this.neck = this.neckG = this.roll = this.jaw = this.lay = this.hopRest = 0; this.ovA = this.ovB = this.dA = this.dB = 0; this.quick = 5; this.ph = .5; this.curl = this.curlG = .3;
  }
  place(x, z, yaw) { this.x = x; this.z = z; this.yaw = this.hy = this.hyG = this.yp = yaw; this.v = this.vg = 0; this.px = x - Math.sin(yaw) * this.LB; this.pz = z - Math.cos(yaw) * this.LB; this.hop = -1; this.hvy = this.hvp = 0; for (let i = 0; i < 4; i++) { O[0] = 0; this.neutral(i); this.fx[i] = this.wx[i] = O[0]; this.fz[i] = this.wz[i] = O[2]; this.H(); this.fy[i] = this.wy[i] = this.base[i] = O[1]; this.u[i] = -1; } this.gA = (this.fy[0] + this.fy[1]) / 2; this.gB = (this.fy[2] + this.fy[3]) / 2; this.ty.fill(yaw); }
  // where a foot wants to stand, O[0] metres further on
  neutral(i) {
    const S = this.S, s = this.s, fr = i < 2, ahead = O[0], c = fr ? S.front[5] : S.hind[4], g = fr ? S.A : S.B, yaw = fr ? this.yaw : this.yp, sy = Math.sin(yaw), cy = Math.cos(yaw), low = Math.max(this.sit, this.lie), side = (i & 1 ? 1 : -1) * c[0] * (fr ? mix(S.gauge, .95, this.lie) : mix(S.gauge, 1.45, low)) * s, f = (c[2] - g[2] + (fr ? .155 * this.lie + .02 * this.sit : .13 * low - S.tuck * this.lie)) * s;
    O[0] = (fr ? this.x : this.px) + cy * side + sy * f + Math.sin(this.yaw) * ahead; O[2] = (fr ? this.z : this.pz) - sy * side + cy * f + Math.cos(this.yaw) * ahead;
  }
  still() { return this.v < .02 && this.u[0] < 0 && this.u[1] < 0 && this.u[2] < 0 && this.u[3] < 0; }
  step(i) { this.u[i] = 0; this.lx[i] = this.fx[i]; this.ly[i] = this.fy[i]; this.lz[i] = this.fz[i]; }
  leap(d, h, time) { this.hop = 0; for (let i = 0; i < 4; i++) if (this.u[i] >= 0) { this.u[i] = -1; this.fx[i] = this.wx[i]; this.fy[i] = this.wy[i]; this.fz[i] = this.wz[i]; } this.hopT = time; this.hopD = d; this.hopH = h; }
  update(dt, t) { TM[0] = dt > 0 ? dt : 1e-4; TM[1] = t; this.way(); this.body(); this.feet(); this.trunk(); this.headed(); if (this.S === LEO) this.tail(); else this.scut(); for (let i = 0; i < 4; i++) this.leg(i); }
  way() { // steering and speed
    const dt = TM[0]; let want = this.go ? this.vg : 0; const flat = 1 - Math.max(this.sit, this.lie); if (this.hop < 0) {
      if (this.go) { const dx = this.goX - this.x, dz = this.goZ - this.z, d = Math.sqrt(dx * dx + dz * dz), e = wrap(Math.atan2(dx, dz) - this.yaw); this.far = d; if (this.stopAt) want = Math.min(want, Math.sqrt(2 * this.acc * .8 * Math.max(d - .03, 0))); want *= Math.max(.3, Math.cos(cl(e, -1.4, 1.4)));
        if (d > .12) { const lim = .25 + 1.0 * this.v, r = cl(e * 2.2, -lim, lim) * Math.min(1, this.v * 5); this.yaw += r * dt; } if (d < .06 && this.stopAt) this.go = false; }
      if (flat < .9) want = 0; this.v += cl(want - this.v, -this.acc * 1.6 * dt, this.acc * dt);
    } else { this.hop += dt / this.hopT; this.v = this.hopD / this.hopT; if (this.hop >= 1) { this.hop = -1; this.v = Math.min(this.v * .35, .6); } }
    this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt;
    this.sit += cl(this.sitG - this.sit, -dt / 1.3, dt / 1.5); this.lie += cl(this.lieG - this.lie, -dt / 1.2, dt / 1.7); this.low += (this.lowG - this.low) * (1 - Math.exp(-dt * 2.5));
    this.lieA = sm(0, 1, this.lie); this.lowB = sm(0, 1, Math.max(this.sit, this.lie));
  }
  body() { // height over the feet; the pelvis is towed by the chest
    const S = this.S, s = this.s, dt = TM[0], v = this.v, hop = this.hop, lieA = this.lieA, lowB = this.lowB, a = hop >= 0 ? sm(0, 1, hop) : 0, air = this.air = this.hopH * 4 * a * (1 - a), ph = this.ph * 2 * PI, wk = this.wk = hop < 0 ? Math.min(1, v / s / .6) : 0, k = 1 - Math.exp(-dt * (4 + 5 * v)); this.gA += ((this.base[0] + this.base[1]) * .5 - this.gA) * k; this.gB += ((this.base[2] + this.base[3]) * .5 - this.gB) * k;
    this.dA = Math.min(this.dA + (this.ovA > 0 ? this.ovA * 14 : -this.dA * 1.2) * dt, .3 * s); this.dB = Math.min(this.dB + (this.ovB > 0 ? this.ovB * 14 : -this.dB * 1.2) * dt, .3 * s); this.ovA = this.ovB = 0; const breath = Math.sin(TM[1] * (s < .8 ? 2.9 : 1.9)) * .003;
    const yA = this.yA = this.gA + s * (mix(S.A[1] - .014 * wk - this.low, S.restA, lieA) + breath + .008 * wk * Math.cos(ph * 2 - S.lag * 4 * PI)) + air - this.dA, yB = this.yB = this.gB + s * (mix(S.B[1] - .012 * wk, mix(S.sitB, S.restB, lieA), lowB) + .009 * wk * Math.cos(ph * 2)) + air - this.dB - (hop < 0 ? cl((this.gB - this.gA - .05) * .55, 0, .15) * s : 0); // it crouches behind when it steps down
    const dy = yA - yB, L = Math.sqrt(Math.max(this.LB * this.LB - dy * dy, this.LB * this.LB * .3)); let dx = this.px - this.x, dz = this.pz - this.z; const l = L / Math.max(Math.sqrt(dx * dx + dz * dz), 1e-6); dx *= l; dz *= l; this.px = this.x + dx; this.pz = this.z + dz; this.yp = Math.atan2(-dx, -dz); this.el = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)); this.kick = hop >= 0 ? .30 * Math.cos(PI * hop) : 0;
  }
  feet() { // who lifts, who stands
    const S = this.S, s = this.s, dt = TM[0], v = this.v, hop = this.hop, stride = S.stride[0] * s + S.stride[1] * v, f = this.f = Math.max(v / stride, S.fmin * .8 / Math.sqrt(s)), old = this.ph, walking = this.walking = hop < 0 && (v > .10 || (this.go && v > .02)); if (walking) this.ph += f * dt; if (this.ph > 1) this.ph -= 1;
    if (!walking && hop < 0 && v < .02) this.ph = S.duty - .03; // the left hind foot will go first
    for (let i = 0; i < 4; i++) {
      if (this.u[i] < 0) {
        if (hop >= 0) { const a = i < 2 ? .02 : .20, b = i < 2 ? .84 - .05 * (i & 1) : .97 - .04 * (i & 1); if (hop > a && hop < b) { this.step(i); this.du[i] = 1 / ((b - hop) * this.hopT); this.lift[i] = .05; } } // a bound: forefeet leave first and land first
        else if (walking) { let a = old - this.off[i], b = this.ph - this.off[i]; a -= Math.floor(a); b -= Math.floor(b); if (a < S.duty && b >= S.duty) { this.step(i); this.du[i] = f / (1 - S.duty); this.lift[i] = S.lift; } }
        else if (this.u[i ^ 1] < 0 && this.u[i < 2 ? i + 2 : i - 2] < 0) { O[0] = 0; this.neutral(i); const dx = O[0] - this.fx[i], dz = O[2] - this.fz[i], lim = (.05 + .02 * (i & 1)) * (1 - .6 * this.lie) * s; if (dx * dx + dz * dz > lim * lim) { this.step(i); this.du[i] = 1 / (.42 * Math.sqrt(s)); this.lift[i] = S.lift * .6; } } // square up
      }
      if (this.u[i] >= 0) this.swing(i);
    }
  }
  swing(i) { // a foot on its way
    const S = this.S, s = this.s, v = this.v, hop = this.hop, air = this.air; this.u[i] += this.du[i] * TM[0]; const u = Math.min(this.u[i], 1), left = (1 - u) / this.du[i]; O[0] = hop >= 0 ? (1 - hop) * this.hopD : this.walking ? v * (left + .5 * S.duty / this.f) : v * left; this.neutral(i); this.H();
    const ex = O[0], gy = O[1], ez = O[2], e = u * u * u * (u * (u * 6 - 15) + 10), h = this.lift[i] * s * (hop >= 0 ? 1 : 1 + Math.abs(gy - this.ly[i])) * Math.pow(Math.sin(PI * Math.pow(u, .85)), 1.2); let x = mix(this.lx[i], ex, e), z = mix(this.lz[i], ez, e); this.base[i] = mix(this.ly[i], gy, e); let y = this.base[i] + h + (i < 2 ? air * sm(1, .8, u) : air);
    if (hop >= 0) { const a = sm(0, .35, u), b = sm(.4, 1, u); O[0] = 0; this.neutral(i); x = mix(mix(this.lx[i], O[0], a), ex, b); z = mix(mix(this.lz[i], O[2], a), ez, b); } else { O[0] = x; O[2] = z; this.H(); y = Math.max(y, O[1] + h * .5); }
    if (this.u[i] >= 1) { this.u[i] = -1; this.fx[i] = x = ex; this.fz[i] = z = ez; this.fy[i] = this.base[i] = y = gy; } this.wx[i] = x; this.wy[i] = y; this.wz[i] = z;
  }
  trunk() {
    const S = this.S, D = this.D, s = this.s, ph = this.ph * 2 * PI, wk = this.wk, el = this.el, kick = this.kick, lieA = this.lieA, lowB = this.lowB, yp = this.yp, pA = ph - S.lag * 2 * PI, latA = .010 * s * Math.sin(pA) * wk, latB = .012 * s * Math.sin(ph) * wk;
    R[0] = this.yaw + .035 * Math.sin(ph + .6) * wk; R[1] = el * (1 - .35 * lowB * (1 - lieA)) + kick - this.low * .9; R[2] = .045 * Math.sin(pA) * wk; qyp(D, CH * 8); O[0] = this.x + Math.cos(this.yaw) * latA; O[1] = this.yA; O[2] = this.z - Math.sin(this.yaw) * latA; this.pin(CH, S.A, 1);
    R[0] = yp - .05 * Math.sin(ph) * wk; R[1] = el * (1 + .30 * lowB * (1 - lieA)) + kick; R[2] = .055 * Math.sin(ph) * wk + this.lay * .30 * lieA; qyp(D, PEL * 8); O[0] = this.px + Math.cos(yp) * latB; O[1] = this.yB; O[2] = this.pz - Math.sin(yp) * latB; this.pin(PEL, S.B, 1);
    half(D, LOIN * 8, PEL * 8, CH * 8); this.at(PEL, S.ax.joints[1], 1); const x = O[0], y = O[1], z = O[2]; this.at(CH, S.ax.joints[2], 1); O[0] = (O[0] + x) * .5; O[1] = (O[1] + y) * .5 + .02 * lowB * (1 - lieA) * s; O[2] = (O[2] + z) * .5; this.pin(LOIN, S.loin, 1);
  }
  headed() { // the head is held in the world, the neck shares the way there
    const S = this.S, D = this.D, J = S.ax.joints, dt = TM[0]; this.neck += (this.neckG - this.neck) * (1 - Math.exp(-dt * 3.6)); const w = this.quick, yl = cl(wrap(this.hyG - this.yaw), -1.75, 1.75), yn = wrap(this.hy - this.yaw); this.hvy += (w * w * (yl - yn) - 2 * w * this.hvy) * dt; this.hvp += (w * w * (this.hpG - this.hp) - 2 * w * this.hvp) * dt; const ry = cl(yn + this.hvy * dt, -1.8, 1.8); this.hy = this.yaw + ry; this.hp += this.hvp * dt; const nod = .02 * this.wk * Math.cos(this.ph * 4 * PI + 1), np = this.neck + nod;
    R[0] = this.yaw + ry * .28; R[1] = this.el * .5 + np * (np < 0 && S === SHEEP ? .75 : .62) + this.kick * .5; R[2] = 0; qyp(D, NK1 * 8); this.at(CH, J[3], 1); this.pin(NK1, J[3], 1); R[0] = this.yaw + ry * .62; R[1] = np + this.kick * .2; qyp(D, NK2 * 8); this.at(NK1, J[4], 1); this.pin(NK2, J[4], 1);
    R[0] = this.hy; R[1] = this.hp - nod * .5; R[2] = this.roll; qyp(D, HEAD * 8); this.at(NK2, J[5], 1); this.pin(HEAD, J[5], 1);
    R[0] = R[2] = 0; R[1] = -this.jaw; qyp(T, 0); mul(D, JAW * 8, D, HEAD * 8, T, 0); this.at(HEAD, S.jaw, 1); this.pin(JAW, S.jaw, 1);
    for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1, b = EARL + i; R[0] = sd * this.earY * (i ? 1 : .8); R[1] = this.earP; qyp(T, 0); mul(D, b * 8, D, HEAD * 8, T, 0); this.at(HEAD, S.earJ, sd); this.pin(b, S.earJ, sd); }
    this.at(HEAD, S.muz, 1); this.nose[0] = O[0]; this.nose[1] = O[1]; this.nose[2] = O[2]; this.at(HEAD, J[5], 1); this.head[0] = O[0]; this.head[1] = O[1]; this.head[2] = O[2];
  }
  tail() { // every joint follows the one before with a delay, and rests on the ground where it reaches it
    const S = this.S, D = this.D, s = this.s, dt = TM[0], t = TM[1], ph = this.ph * 2 * PI, wk = this.wk, down = this.lowB, W = this.swish, len = S.tail.d * s, k0 = 1 - Math.exp(-dt * 10); this.curl += (this.curlG - this.curl) * (1 - Math.exp(-dt * 1.2)); this.swish += (this.swishG - W) * (1 - Math.exp(-dt * 1.5)); this.at(PEL, S.tj[0], 1); let up = this.yp; R[2] = 0;
    for (let i = 0; i < 8; i++) {
      const bend = i ? W * (.10 + .055 * i) * Math.sin(t * 1.55 - i * .62) + .066 * Math.sin(ph - i * .55) * wk + this.lay * down * .36 : .10 * Math.sin(ph) * wk; this.ty[i] += wrap(up + bend - this.ty[i]) * (1 - Math.exp(-dt * (9 - i * .55))); up = this.ty[i];
      let pit = TP[i] + this.curl * TC[i] + W * .165 * Math.max(0, i - 4) * Math.sin(t * 2.3 - i * .5) + .10 * Math.cos(ph * 2 - i * .5) * wk; const x = O[0], y = O[1], z = O[2]; O[0] = x - Math.sin(up) * len; O[2] = z - Math.cos(up) * len; this.H(); const sn = cl((O[1] + .043 * s - y) / len, -.98, .9); if (Math.sin(pit) < sn) pit = Math.asin(sn); this.tp[i] += (pit - this.tp[i]) * k0;
      R[0] = up; R[1] = -this.tp[i]; qyp(D, (TAIL + i) * 8); O[0] = x; O[1] = y; O[2] = z; this.pin(TAIL + i, S.tj[i], 1); this.at(TAIL + i, S.tj[i + 1], 1); }
  }
  scut() { // the sheep's: one short flap
    const S = this.S, D = this.D, dt = TM[0]; this.curl += (this.curlG - this.curl) * (1 - Math.exp(-dt * 1.2)); this.swish += (this.swishG - this.swish) * (1 - Math.exp(-dt * 1.5)); this.at(PEL, S.tj[0], 1); R[0] = this.yp; R[1] = .9 - this.curl * 1.3 - .25 * this.swish * Math.sin(TM[1] * 17); R[2] = 0; for (let i = 0; i < 8; i++) { qyp(D, (TAIL + i) * 8); this.pin(TAIL + i, S.tj[i], 1); this.at(TAIL + i, S.tj[i + 1], 1); } }
  // lay bone b so that its joint p comes to lie at O; and where a point p of bone b is now. sd mirrors to the left
  pin(b, p, sd) { const D = this.D, k = b * 8, s = this.s, x = p[0] * sd, y = p[1], z = p[2], a = D[k], e = D[k + 1], c = D[k + 2], w = D[k + 3], tx = 2 * (e * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - e * x); D[k + 4] = O[0] - (x + w * tx + e * tz - c * ty) * s; D[k + 5] = O[1] - (y + w * ty + c * tx - a * tz) * s; D[k + 6] = O[2] - (z + w * tz + a * ty - e * tx) * s; D[k + 7] = s; }
  at(b, p, sd) { const D = this.D, k = b * 8, s = this.s, x = p[0] * sd, y = p[1], z = p[2], a = D[k], e = D[k + 1], c = D[k + 2], w = D[k + 3], tx = 2 * (e * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - e * x); O[0] = (x + w * tx + e * tz - c * ty) * s + D[k + 4]; O[1] = (y + w * ty + c * tx - a * tz) * s + D[k + 5]; O[2] = (z + w * tz + a * ty - e * tx) * s + D[k + 6]; }
  // two bones between shoulder (hip) and wrist (hock); the last two follow the foot, which stands where it stands
  leg(i) {
    const S = this.S, D = this.D, s = this.s, fr = i < 2, sd = i & 1 ? 1 : -1, c = fr ? S.front : S.hind, b0 = fr ? FL + (i & 1) * 5 : HL + (i & 1) * 4, yaw = fr ? this.yaw : this.yp, low = fr ? this.lieA : this.lowB, hx = Math.sin(yaw), hz = Math.cos(yaw), u = this.u[i], par = fr ? CH : PEL, root = fr ? c[1] : c[0]; this.at(par, root, sd);
    const Fx = this.wx[i], Fy = this.wy[i], Fz = this.wz[i], fwd = (Fx - O[0]) * hx + (Fz - O[2]) * hz, th = cl(Math.atan2(-fwd, Math.max(O[1] - Fy, .05 * s)), -.95, .95) * (1 - low), e1 = u >= 0 ? Math.sin(PI * Math.pow(u, .62)) : 0, e2 = u >= 0 ? Math.sin(PI * Math.min(1, u * 1.25)) : 0; let o = 0; R[2] = 0;
    if (fr) { // shoulder blade: swings with the leg and rides up under load
      const j0 = c[0]; R[0] = 0; R[1] = -S.scap * th - .30 * low; qyp(T, 0); mul(D, b0 * 8, D, par * 8, T, 0); this.at(par, j0, sd); O[1] += (S.scapUp * (u < 0 ? Math.cos(th * 1.6) : .2 * (1 - e1)) + (S === LEO ? .030 * low : 0)) * s; this.pin(b0, j0, sd); this.at(b0, root, sd); o = 1; }
    const rx = O[0], ry = O[1], rz = O[2], j3 = c[o + 2], j4 = c[o + 3], j5 = c[o + 4], bA = b0 + o, slope = this.el * .8 * (u < 0 ? 1 : .4); Q[0] = rx; Q[1] = ry; Q[2] = rz;
    let al = mix(th * (fr ? .62 : .70) + (fr ? 1.25 * e1 : .55 * e1), fr ? -1.25 : -1.12, low);
    R[0] = yaw; R[1] = slope - (fr ? 1.0 : .8) * e2 * (1 - low); qyp(D, (bA + 3) * 8); O[0] = (j4[0] - j5[0]) * sd; O[1] = j4[1] - j5[1]; O[2] = j4[2] - j5[2]; rot(D, (bA + 3) * 8); const mx = Q[9] = Fx + O[0] * s, my = Q[10] = Fy + O[1] * s, mz = Q[11] = Fz + O[2] * s;
    const la = (fr ? S.lf0 : S.lh0) * s, lb = (fr ? S.lf1 : S.lh1) * s, dm = (la + lb) * .992, d0 = Math.abs(la - lb) * 1.02 + .02 * s; let dx = 0, dy = 0, dz = 0, d = 0;
    for (let n = 0; n < 2; n++) { // a leg that cannot reach lifts its heel first
      R[1] = slope * .5 - al; qyp(D, (bA + 2) * 8); O[0] = (j3[0] - j4[0]) * sd; O[1] = j3[1] - j4[1]; O[2] = j3[2] - j4[2]; rot(D, (bA + 2) * 8); dx = mx + O[0] * s - rx; dy = my + O[1] * s - ry; dz = mz + O[2] * s - rz; d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d <= dm || low > .5) break; if (!n) al += cl((d - dm) / (.075 * s), 0, .7) * (fwd < 0 ? 1 : -.6); }
    let nd = d; if (d > dm) { if (u < 0) { if (fr) this.ovA = Math.max(this.ovA, d - dm); else this.ovB = Math.max(this.ovB, d - dm); } nd = dm; } else if (d < d0) nd = d0; dx /= d; dy /= d; dz /= d; d = nd; Q[6] = rx + dx * d; Q[7] = ry + dy * d; Q[8] = rz + dz * d;
    // the knee points forward, the elbow back, both a little outwards
    const q = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(la * la - q * q, 0)), out = (S.pole + (fr ? .25 * low : .55 * low + .1 * low * this.lie)) * sd, pf = fr ? -1 : 1; let ex = hx * pf + hz * out, ey = fr ? 0 : .15 - .25 * low * this.lie, ez = hz * pf - hx * out; const g = ex * dx + ey * dy + ez * dz; ex -= dx * g; ey -= dy * g; ez -= dz * g; const n = h / Math.sqrt(ex * ex + ey * ey + ez * ez + 1e-9); Q[3] = rx + dx * q + ex * n; Q[4] = ry + dy * q + ey * n; Q[5] = rz + dz * q + ez * n;
    this.aim(bA, par, c[o], c[o + 1], sd, 0); this.aim(bA + 1, par, c[o + 1], j3, sd, 3); this.aim(bA + 2, bA + 2, j3, j4, sd, 6); O[0] = Fx; O[1] = Fy; O[2] = Fz; this.pin(bA + 3, j5, sd);
  }
  // bone b hangs like bone ref and then takes the shortest turn that brings its far end from p, q to the corners i and i + 3 of Q
  aim(b, ref, p, q, sd, i) { const D = this.D; for (let k = 0; k < 4; k++) T[4 + k] = D[ref * 8 + k]; O[0] = (q[0] - p[0]) * sd; O[1] = q[1] - p[1]; O[2] = q[2] - p[2]; rot(T, 4);
    const ax = O[0], ay = O[1], az = O[2], bx = Q[i + 3] - Q[i], by = Q[i + 4] - Q[i + 1], bz = Q[i + 5] - Q[i + 2], l = Math.sqrt((ax * ax + ay * ay + az * az) * (bx * bx + by * by + bz * bz)), x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = l + ax * bx + ay * by + az * bz, n = 1 / Math.sqrt(x * x + y * y + z * z + w * w + 1e-12);
    T[0] = x * n; T[1] = y * n; T[2] = z * n; T[3] = w * n; mul(D, b * 8, T, 0, T, 4); O[0] = Q[i]; O[1] = Q[i + 1]; O[2] = Q[i + 2]; this.pin(b, p, sd); }
  lookAt(x, y, z, bob = 0) { const dx = x - this.head[0], dz = z - this.head[2]; this.hyG = Math.atan2(dx, dz); this.hpG = Math.atan2(y - this.head[1], Math.sqrt(dx * dx + dz * dz)) + this.S.headTilt + bob; }
}
const TP = [-.95, -.98, -.80, -.52, -.24, .04, .30, .50], TC = [.10, .06, .02, .05, .15, .35, .65, .90]; // how the tail hangs, and where it curls
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); for (const S of [LEO, SHEEP]) { S.lf0 = gap(S.front[1], S.front[2]); S.lf1 = gap(S.front[2], S.front[3]); S.lh0 = gap(S.hind[0], S.hind[1]); S.lh1 = gap(S.hind[1], S.hind[2]); }
Object.assign(LEO, { tuck: .075, restA: .182, restB: .172, sitB: .165, muz: [0, .556, .690], earH: .018, headTilt: .05 }); Object.assign(SHEEP, { tuck: 0, restA: .26, restB: .25, sitB: .25, muz: [0, .905, .785], earH: 0, headTilt: .30 });
for (const S of [LEO, SHEEP]) { const [, a, b] = S.ax.joints; S.loin = [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; S.earJ = [S.ear[0], S.ear[1] - S.earH, S.ear[2]]; S.tj = Array.from({ length: 9 }, (_, i) => [0, S.tail.y, S.tail.z - S.tail.d * i]); }

// ---- shaders. WHO: 0 leopard, 1 its fur shells, 2 sheep
const V_SKIN = /*glsl*/`uniform highp sampler2D tB;uniform vec4 K;in vec4 bI,bW;
out vec3 P,N,M,G;out vec4 q;out float e,h;flat out vec4 k,ks;
vec3 pp,nn,gg;
void bone(float b,int r,float w){if(w<=0.)return;int c=int(b)*2;vec4 a=texelFetch(tB,ivec2(c,r),0),t=texelFetch(tB,ivec2(c+1,r),0);pp+=w*(qrot(a,M)*t.w+t.xyz);nn+=w*qrot(a,N);gg+=w*qrot(a,G);}
void main(){
  int id=partId(part),r=0;M=position;N=normal;q=part;h=0.;
  // hair lies towards the tail, on the legs towards the feet
  G=id==5?vec3(0.,-1.,-.12):vec3(0.,-.18,-1.);G=nrm(G-N*dot(G,N));
#if WHO==2
  r=1+gl_InstanceID;
#endif
  k=texelFetch(tB,ivec2(70,r),0);ks=texelFetch(tB,ivec2(71,r),0);
#if WHO==2
  if(id==3){vec3 b=vec3(position.x<0.?-.026:.026,1.05,.538);M=b+(M-b)*k.x;}
#elif WHO==1
  h=(float(gl_InstanceID)+1.)/K.x;float l=id==6?0.:part.w*.034*h;M+=N*l+G*l*h*.7;if(id==1||id==2)M=vec3(0);
#endif
  vec4 w=bW/dot(bW,vec4(1));pp=nn=gg=vec3(0);bone(bI.x,r,w.x);bone(bI.y,r,w.y);bone(bI.z,r,w.z);bone(bI.w,r,w.w);
  P=pp;N=nn;G=gg;e=color.r;
#if WHO==1
  if(id==6){float w=.0007*(1.-.75*abs(part.y)),x=max(w,pix(distance(P,uC.xyz))*.55);e=gl_InstanceID>0?0.:min(w/x,1.)*.62;vec3 V=eyeP()-P;P+=nrm(cross(nn,V))*part.x*x;N=nrm(V);} // a whisker: never thinner than a pixel, but fainter
#endif
  gl_Position=proj(P);
}`;
const F_SKIN = /*glsl*/`uniform sampler2D tC;
in vec3 P,N,M,G;in vec4 q;in float e,h;flat in vec4 k,ks;
void main(){
  vec3 V=normalize(eyeP()-P),n=nrm(N),g=nrm(G);float D=distance(P,uC.xyz);int id=partId(q);
  // single hairs, as long as a pixel is small enough to show them; they fray the edges of the painted spots
  vec3 hp=id==5?M*vec3(1.,.16,1.):M*vec3(1.,1.,.16);vec4 z=noid(hp,14.,D),y=noid(hp,3.3,D);
#if WHO==2
  vec4 t=texture(tC,q.xy);
#else
  vec4 t=texture(tC,q.xy+(id==0||id==5?(z.rg-.5)*.011+(y.rg-.5)*.006:vec2(0)));
#endif
  vec3 a=t.rgb*t.rgb;float gl=0.,fur=1.;gAO=.22+.78*e;gWrap=.36;
#if WHO==2
  a=mix(a,vec3(.030,.027,.026),t.a*k.y)*ks.rgb;
#endif
#if WHO==0
  if(k.w>.02&&id==0&&M.z>.6)a=mix(a,mix(vec3(.10,.022,.020),vec3(.008,.003,.003),smoothstep(.5205,.5225,M.y)),sat(k.w*4.)*smoothstep(.5180,.5195,M.y)*smoothstep(.5275,.5262,M.y)*smoothstep(.612,.630,M.z)); // the open mouth
#endif
#if WHO!=2
  a*=vec3(.88,.885,.90);
#endif
#if WHO==1
  if(id==6){o=vec4(shade(vec3(.85),P,N,V,0.,.8,vec3(0))*e,e);return;}
#endif
  if(id==1){float r=q.y; // ear: pale hollow, dark rim; the leopard's back of the ear is black with a grey patch
#if WHO==2
    a=q.x>.5?mix(vec3(.55,.50,.45),vec3(.16,.14,.12),smoothstep(.55,.95,r)):vec3(.20,.175,.15);
#else
    a=q.x>.5?mix(vec3(.10,.085,.075),vec3(.36,.335,.30),smoothstep(.25,.8,r)):mix(vec3(.42,.40,.36),vec3(.035,.03,.03),smoothstep(.30,.62,r));
#endif
  }else if(id==2){ // eye: round pupil, pale green-grey iris, dark rim, lids that close
    float r=length(q.xy),b=smoothstep(-.04,.04,q.y-1.+k.z*2.);a=mix(mix(vec3(.004),mix(vec3(.31,.36,.29),vec3(.17,.215,.185),smoothstep(.35,.8,r)),smoothstep(.42,.48,r)),vec3(.01),smoothstep(.80,.92,r));
    a=mix(a,vec3(.030,.026,.024),b);gl=1.-b;fur=0.;gAO=.8;}
  else if(id==3){a=mix(vec3(.16,.135,.105),vec3(.075,.065,.055),q.x)*(.8+.4*z.r);a*=1.-.22*smoothstep(.55,.95,sin(q.x*70.))*(1.-q.x);gl=.35;fur=0.;gWrap=.1;gAO=.9;}
#if WHO==0
  if(fur>0.&&D<9.){float x=noid(hp+.4,37.,D).r-.5;a*=1.+x*.9*smoothstep(9.,6.,D);z.g+=x*.5;}
#endif
  if(fur>0.){a*=1.+(z.r-.5)*.8+(y.b-.5)*.45;n=nrm(n+((z.rgb-.5)*.55+(y.rgb-.5)*(WHO==2?.25:.45)));}
  n=nrm(n+V*max(0.,.12-dot(n,V)));
  // the sheen of combed hair (after Kajiya and Kay 1989), and light caught in the outermost hairs when the sun stands behind
  float s=shadow(P+N*.04),nl=dot(n,L_SUN);gShadow=0.;gSun=s;vec3 H=nrm(L_SUN+V);float d=dot(g,H),sh=pow(max(1.-d*d,0.),14.),nv=max(dot(n,V),0.);
  vec3 em=sunAt(P)*fur*(s*(a*.20+.004)*sh*sat(nl+.25)*.7+(a*.35+.030)*pow(1.-nv,3.)*pow(sat(.5-.5*dot(V,L_SUN)),4.)*(.35+.65*s));
  vec3 c=shade(a,P,n,V,gl,0.,em);
#if WHO==1
  float w=smoothstep(h*.75-.1,h*.75+.25,z.g+.25),f=smoothstep(.004,.010,pix(D));w=mix(w,1.-.72*h,f)*(1.-.35*h);o=vec4(c*w,w);
#else
  o=vec4(c,1);
#endif
}`;
// breath in the cold: soft puffs that face the viewer, bright against the sun
const V_PUFF = /*glsl*/`in vec4 iP,iS;out vec3 P;out vec2 u;out vec4 s;void main(){vec2 c=position.xy;u=c;s=iS;vec3 v=toView(iP.xyz);v.xy+=c*iP.w;P=iP.xyz;gl_Position=projV(v);}`;
const F_PUFF = /*glsl*/`in vec3 P;in vec2 u;in vec4 s;void main(){float r=dot(u,u);if(r>1.){o=vec4(0);return;}vec4 z=noi(vec3(u*.22+s.yz,s.w),1.);float a=s.x*(1.-r)*(1.-r)*sat(z.r*2.2-.45);
  vec3 V=normalize(eyeP()-P);float m=dot(-V,L_SUN),f=.55+1.9*pow(sat(m*.5+.5),6.);vec3 c=(sunAt(P)*f+ambient(vec3(0,1,0))*1.1)*.3183*.9;o=vec4(haze(c,P)*a,a);}`;
// the dark under a body: takes away the light of the sky, not that of the sun
const V_BLOB = /*glsl*/`out vec3 P;out vec4 q;void main(){P=position;q=part;vec3 v=toView(P);v*=1.-.012/max(length(v)*.08,.4);gl_Position=projV(v);}`;
const F_BLOB = /*glsl*/`in vec3 P;in vec4 q;void main(){float r=dot(q.xy,q.xy),a=q.w*exp(-r*3.2)*sat((1.-r)*3.);o=vec4(haze(vec3(0),P)*a,a);}`;
// the leopard's ledge: layered grey-brown rock, warm lichen, snow left on top
const V_ROCK = /*glsl*/`out vec3 P,N;out vec2 e;void main(){P=position;N=normal;e=color.rg;gl_Position=proj(P);}`;
const F_ROCK = /*glsl*/`in vec3 P,N;in vec2 e;void main(){float D=distance(P,uC.xyz);vec3 V=normalize(eyeP()-P),n=nrm(N);vec4 a=noid(P,.55,D),b=noid(P+.3,2.1,D),c=noid(P,8.,D);
  float l=P.y*7.+(a.r-.5)*3.+P.x*.5+(b.r-.5)*.8,f=fract(l),st=smoothstep(.0,.35,f)*smoothstep(1.,.8,f);vec3 k=mix(vec3(.19,.165,.14),vec3(.105,.10,.10),smoothstep(.35,.65,h11(floor(l))+.5*(a.b-.5)))*(.6+.4*st)*(.65+.7*b.r);
  k=mix(k,vec3(.22,.15,.07),smoothstep(.62,.76,b.g*.6+a.b*.5)*.4);n=nrm(n+(b.rgb-.5)*.75+(c.rgb-.5)*.5);
  float s=smoothstep(.62,.80,N.y+(b.r-.5)*.5+(a.g-.5)*.4)*e.x;s=max(s,smoothstep(.30,.10,e.y+(b.r-.5)*.10+(a.r-.5)*.30));gAO=.55+.45*sat(e.y*2.+s);gWrap=.22*s;k=mix(k,vec3(.86,.88,.92),s);n=nrm(mix(n,N,s*.6));o=vec4(shade(k,P,n,V,.12+.15*s,0.,vec3(0)),1);}`;

// ---- the leopard's morning: [what, ...]. go x z speed (stop here?), look at something for some seconds, sit, lie, wait. The first part is timed to the
// viewer's way (ocean/path.js): along the skyline as the sun reaches it, down the slope, behind the chorten, a rest on the rock at the edge while he stands
// six metres off, then past him and up again. After 'again' it comes back every few minutes and keeps its distance, for he now stands at the edge himself.
const LEDGE = { x: -2.62, z: 9.32, ax: -.88, az: -.47, s: .80 }; // the rock at the edge: centre, long axis, size
const lx = (a, c) => LEDGE.x + LEDGE.ax * a - LEDGE.az * c, lz = (a, c) => LEDGE.z + LEDGE.az * a + LEDGE.ax * c; // a along, c towards the viewer
const DAY = [
  ['place', -21.9, 13.2, 2.2], ['wait', 15.2], ['show'], ['go', -19.9, 11.0, 1.1], ['go', -18.9, 8.4, 1.0], ['go', -16.4, 7.0, 1.2], ['go', -12.6, 5.6, 1.2], ['go', -8.9, 4.7, 1.15, 1], ['tail', .55, .8], ['look', 'eye', 3.8, -.42, .05], ['tail', .3, .25],
  ['go', -8.0, 7.4, 1.05], ['go', -6.6, 9.5, 1.05], ['go', lx(1.75, -.72), lz(1.75, -.72), .95], ['go', lx(1.0, -.12), lz(1.0, -.12), .85], ['go', lx(-.22, .02), lz(-.22, .02), .75, 1], ['look', 'sun', .8, .1, 0], ['sit', 1], ['tail', .5, .9], ['look', 'sun', 1.6, .2, 0], ['look', 'eye', 7, .15, 0], ['yawn'], ['look', 'sun', 2.6, .22, 0], ['look', 'eye', 1.6, .1, 0],
  ['sit', 0], ['tail', .35, .3], ['go', -1.75, 8.75, .55], ['go', -2.35, 7.35, .8], ['go', -2.95, 5.7, .95], ['go', -4.2, 4.3, .95], ['go', -7.0, 3.9, 1.05], ['go', -9.6, 5.4, 1.05], ['go', -12.0, 8.9, 1, 1], ['look', 'eye', 7, -.3, .04], ['go', -15.4, 9.0, 1], ['go', -19.0, 8.0, .95, 1], ['look', 'far', 4, .1, 0], ['look', 'eye', 5, -.2, .03], ['go', -20.6, 10.0, .95], ['go', -22.6, 12.6, 1, 1], ['hide'], ['wait', 34], ['again'],
  ['place', -21.4, 2.2, 1.6], ['show'], ['go', -19, 3.2, 1], ['go', -15.4, 3.4, 1.1], ['go', -12.2, 3.0, 1], ['go', -10.2, 3.1, .85, 1], ['look', 'herd', 2, .1, 0], ['sit', 1], ['tail', .5, .9], ['look', 'eye', 6, .15, 0], ['look', 'sun', 3, .2, 0], ['lie', 1], ['look', 'eye', 9, .2, 0], ['yawn'], ['look', 'far', 6, .22, 0], ['look', 'herd', 9, .22, 0], ['look', 'eye', 10, .1, 0], ['look', 'sun', 11, .25, 0], ['doze', 12], ['look', 'eye', 8, .2, 0], ['look', 'herd', 12, .2, 0], ['yawn'], ['look', 'far', 9, .2, 0], ['look', 'eye', 7, .15, 0],
  ['lie', 0], ['look', 'far', 3, .1, 0], ['sit', 0], ['tail', .35, .3], ['go', -11.4, .4, .9], ['go', -15.5, -1.4, .95], ['go', -18.9, -1.3, .9, 1], ['look', 'eye', 6, -.3, .04], ['go', -21.4, -1.5, .95], ['go', -25, -2.4, 1, 1], ['hide'], ['wait', 34]];
const AGAIN = DAY.findIndex((s) => s[0] == 'again') + 1;

export function create(ctx) {
  const objects = [], jobs = [], air = ctx.water, rnd = rng(ctx.seed * 31 + 5), range = (a, b) => a + (b - a) * rnd(), base = (x, z) => (ctx.snow || ctx.ground || SITE)(x, z), NS = 6, Lg = LEDGE;
  // ground with the ledge on it: level where the leopard lies, flush with the slope behind it
  let top = -1.45; const cut = [[-6, 1.40], [31, 1.20], [62, .98], [92, .88], [124, 1.02], [152, 1.24], [184, 1.34], [217, 1.12], [268, .86], [318, 1.12]].map(([a, d]) => [Math.cos(a * PI / 180) / d / LEDGE.s, Math.sin(a * PI / 180) / d / LEDGE.s]); // broken along straight joints
  const cu = new Float32Array(cut.flat()), edge = (x, z) => { const dx = x - Lg.x, dz = z - Lg.z, a = dx * Lg.ax + dz * Lg.az, c = dx * -Lg.az + dz * Lg.ax; let e = 0; for (let i = 0; i < 10; i++) { const q = cut[i][0] * a + cut[i][1] * c; if (q > e) e = q; } return e; };
  const slabY = (x, z) => top + .018 * Math.sin(x * 5.1 + z * 2) * Math.sin(z * 4.3 - 1);
  // the snow under feet and tails, read off once on a grid of .125 m: O[0], O[2] in, O[1] out
  const GX = -26, GZ = -6, GW = 337, GD = 185, gr = new Float32Array(GW * GD), grid = () => { const x = cl((O[0] - GX) * 8, 0, GW - 1.01), z = cl((O[2] - GZ) * 8, 0, GD - 1.01), i = x | 0, j = z | 0, a = x - i, b = z - j, k = j * GW + i; O[1] = (gr[k] * (1 - a) + gr[k + 1] * a) * (1 - b) + (gr[k + GW] * (1 - a) + gr[k + GW + 1] * a) * b; };
  const slab = () => { grid(); const x = O[0], z = O[2], dx = x - Lg.x, dz = z - Lg.z; if (dx * dx + dz * dz > 5) return; const a = dx * Lg.ax + dz * Lg.az, c = dx * -Lg.az + dz * Lg.ax; let e = 0; for (let i = 0; i < 10; i++) { const q = cu[i * 2] * a + cu[i * 2 + 1] * c; if (q > e) e = q; } if (e < 1.14) { const g = O[1], y = top + .018 * Math.sin(x * 5.1 + z * 2) * Math.sin(z * 4.3 - 1); O[1] = Math.max(g, mix(y, g, sm(.94, 1.14, e))); } };
  // bones of all animals in one small texture
  const D = new Float32Array(TW * ROWS * 4), tB = new DataTexture(D, TW, ROWS, RGBAFormat, FloatType); tB.minFilter = tB.magFilter = NearestFilter; tB.generateMipmaps = false; tB.needsUpdate = true;
  const px = new Uint8Array(AT * AT * 4), tC = new DataTexture(px, AT, AT, RGBAFormat, UnsignedByteType); tC.minFilter = LinearMipmapLinearFilter; tC.magFilter = LinearFilter; tC.wrapS = tC.wrapT = ClampToEdgeWrapping; tC.generateMipmaps = true; tC.anisotropy = 2; tC.needsUpdate = true;
  const K = new Float32Array([(ctx.quality ?? 1) > .7 ? 3 : 2, 0, 0, 0]), uniforms = { tB: { value: tB }, tC: { value: tC }, K: { value: K } }, skin = (who, blend, cast) => ctx.mat({ vs: V_SKIN, fs: F_SKIN, blend, uniforms, cast, defs: '#define WHO ' + who });
  const cat = ctx.mesh(ctx.empty(), skin(0, 'solid', true), ORD.SOLID), hair = ctx.mesh(ctx.empty(), skin(1, 'mix'), ORD.MIX + 2), flock = ctx.mesh(ctx.empty(), skin(2, 'solid', true), ORD.SOLID);
  const ledge = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_ROCK, fs: F_ROCK, cast: true }), ORD.SOLID + 1); objects.push(cat, flock, ledge, hair);

  // ---- geometry and coats
  const GL = [], GS = []; let spots = null, gCat = null, gHair = null;
  for (const [S, L] of [[LEO, GL], [SHEEP, GS]]) for (const l of S.lofts) { const b = loftOf(S, l); L.push(b.G); for (let i = 0; i < b.rows; i += 4) jobs.push(() => { for (let q = i; q < Math.min(b.rows, i + 4); q++) b.row(q); }); }
  jobs.push(() => {
    const e = (S, o, d, r, sink) => { const u = unit(d), t = march(S.flesh, o, u); S.eye = [o[0] + u[0] * (t - sink), o[1] + u[1] * (t - sink), o[2] + u[2] * (t - sink), r]; }; e(LEO, [0, .574, .560], [.46, .30, .85], .0145, .0095); e(SHEEP, [0, .985, .600], [1, .10, .12], .015, 0);
  });
  for (let k = 0; k < 4; k++) jobs.push(() => { spots = seedSpots(GL, rnd); if (k == 3) seedSpots.o = null; });
  const pL = parts(), pS = parts(); for (const G of GL) jobs.push(() => addLoft(LEO, pL, G)); for (const G of GS) jobs.push(() => addLoft(SHEEP, pS, G));
  jobs.push(() => { const A = pack(pL, [-1, 1].flatMap((m) => [ear(LEO, m, .027, .025, unit([.42, .90, -.10]), unit([.42, -.08, .90]), .013, .10, m < 0 ? EARL : EARR), eyeball(LEO, m)])); cat.geometry = finish(A); gCat = A; });
  jobs.unshift(() => { // whiskers: ribbons that only the blended pass draws; the normal is their direction
    for (const m of [-1, 1]) for (let i = 0; i < 9; i++) { const br = i > 6, r = br ? [.034, .612, .592 - .01 * (i - 7)] : [.034 - .004 * (i % 3), .548 - .0055 * (i >> 1), .649 - .008 * (i % 3)], d = unit(br ? [.45, .9, .25] : [1, .22 - .11 * (i >> 1), -.42 + .14 * (i % 2)]), len = br ? .05 : .085 + .014 * (i * 7 % 3), v0 = pL.P.length / 3;
      for (let k = 0; k < 5; k++) { const u = k / 4, y = -.35 * len * u * u; for (const s of [-1, 1]) { pL.P.push(m * (r[0] + d[0] * len * u), r[1] + d[1] * len * u + y, r[2] + d[2] * len * u - .25 * len * u * u); pL.N.push(m * d[0], d[1] - .7 * u, d[2] - .5 * u, 0); pL.Q.push(s, u, 6, 0); pL.O.push(1, 0, 0, 0); pL.BI.push(HEAD, 0, 0, 0); pL.BW.push(1, 0, 0, 0); } if (k < 4) { const a = v0 + k * 2; pL.J.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } } });
  jobs.push(() => { hair.geometry = finish(gCat, K[0], 1); gHair = hair.geometry; });
  jobs.push(() => {
    const horn = (m) => { const h = tube({ pts: [[.024, 1.03, .540, .033], [.040, 1.085, .540, .035], [.095, 1.150, .525, .033], [.180, 1.165, .480, .029], [.255, 1.125, .410, .023], [.300, 1.075, .330, .016], [.318, 1.060, .250, .009], [.318, 1.075, .195, .004]].map((p) => [p[0] * m, p[1], p[2], p[3]]), seg: [14, 7] }); h.id = ID.HORN; h.bone = HEAD; return h; };
    const A = pack(pS, [-1, 1].flatMap((m) => [ear(SHEEP, m, .026, .058, unit([.90, .22, -.36]), unit([.35, .10, .92]), .010, .75, m < 0 ? EARL : EARR, 0), horn(m)])); flock.geometry = finish(A, NS);
  });
  const paint = (S, G, coat) => { const [rx, ry, rw, rh] = G.l.r, tall = rh > rw * 1.05, o = new Array(7), step = Math.max(3, Math.round(1100 / rw)); for (let r = 0; r < rh; r += step) jobs.push(() => { for (let j = r; j < Math.min(rh, r + step); j++) for (let i = 0; i < rw; i++) { const u = (i + .5 - 1.5) / (rw - 3), v = (j + .5 - 1.5) / (rh - 3); gridAt(G, tall ? v : u, tall ? u : v, o); col[3] = 0; coat(S, spots, o, G.l); const q = ((ry + j) * AT + rx + i) * 4; for (let c = 0; c < 3; c++) px[q + c] = Math.sqrt(cl(col[c], 0, 1)) * 255; px[q + 3] = col[3] * 255; } }); };
  for (const G of GL) paint(LEO, G, coatLeo); for (const G of GS) paint(SHEEP, G, coatSheep); jobs.push(() => { tC.needsUpdate = true; });
  jobs.push(() => { // the ledge, once the ground is known: a top with a worn edge and a broken front that goes down into the snow
    top = Math.max(base(lx(.2, .5), lz(.2, .5)), base(lx(-.4, .3), lz(-.4, .3))) + .19; const na = 42, prof = [[.0, 0], [.35, 0], [.65, 0], [.87, -.004], [.955, -.024], [.985, -.075], [.99, -.16], [1.04, -.20], [1.055, -.32], [1.05, -.42], [1.13, -.50], [1.24, -1.0]], pt = [], q = [], I = [], c = [];
    for (let r = 0; r < prof.length; r++) for (let a = 0; a <= na; a++) { const w = a % na / na * 2 * PI, ca = Math.cos(w), sa = Math.sin(w), R = 1 / edge(lx(ca, sa), lz(ca, sa)), ro = 1 + (r > 3 ? .030 * Math.sin(w * 5 + r * 1.7) + .025 * Math.sin(w * 11 + r * 2.9) + .02 * Math.sin(w * 17 + r) : 0), k = prof[r][0] * R * ro, x = lx(ca * k, sa * k), z = lz(ca * k, sa * k), y = slabY(x, z) + prof[r][1] * (1 + .22 * Math.sin(w * 3 + 2)); pt.push(x, y, z); q.push(0, 0, 0, 0); c.push(sm(.25, .8, prof[r][0]), cl((y - base(x, z)) / .5, 0, 1), 1, 1); }
    for (let r = 0; r + 1 < prof.length; r++) for (let a = 0; a < na; a++) { const i = r * (na + 1) + a, j = i + na + 1; I.push(i, j, i + 1, i + 1, j, j + 1); }
    const n = normals({ p: pt, i: I }); if (n[1] < 0) { for (let k = 0; k < I.length; k += 3) { const t = I[k]; I[k] = I[k + 1]; I[k + 1] = t; } }
    ledge.geometry = merge([{ p: pt, q, i: I, c }]);
  });

  // ---- animals
  const leo = new Quad(LEO, slab, 1.08), herd = [], A = new Float32Array(NS * 4), focus = new Float32Array(3), cam = new Float32Array(6), row = (r) => D.subarray(r * TW * 4, (r + 1) * TW * 4); leo.D = row(0); leo.acc = .55;
  // size, horns, blackness, tint; the lamb comes last and belongs to the ewe before it
  const KIND = [[1.05, 1, 1, 1.0], [.96, .62, .75, 1.06], [.88, .30, .30, 1.12], [.86, .26, .22, 1.05], [.90, .30, .28, 1.0], [.52, .04, .12, 1.2]];
  // places on the rim: as far out as the viewer can still see their feet
  const rim = new Float32Array(33), rimAt = (z) => { const k = cl((z + 5) * 2, 0, 31.99), i = k | 0; return mix(rim[i], rim[i + 1], k - i); };
  const HOME = [[.3, .9], [2.0, 2.0], [3.7, .7], [5.3, 2.1], [7.1, 1.1], [7.6, 2.0]];
  for (let r = 0; r < GD; r += 5) jobs.push(() => { for (let j = r; j < r + 5; j++) for (let i = 0; i < GW; i++) gr[j * GW + i] = base(GX + i / 8, GZ + j / 8); });
  for (let r = 0; r < 33; r += 11) jobs.push(() => { for (let i = r; i < r + 11; i++) { const z = i / 2 - 5; let x = 6; for (; x < 24; x += .1) { const y = base(x, z) + .06; let seen = Math.abs(base(x + .2, z) - base(x - .2, z)) < .24; for (let k = 5; k < 20 && seen; k++) { const f = k / 20; if (base(x * f, z * f) > y * f || base(x * f, 4 + (z - 4) * f) > .1 + (y - .1) * f) seen = false; } if (!seen) break; } rim[i] = Math.min(x, 13); } if (r > 21) reset(); });
  for (let i = 0; i < NS; i++) { const q = new Quad(SHEEP, grid, KIND[i][0]), d = q.D = row(i + 1); q.kind = KIND[i]; q.mode = 0; q.tm = 0; q.next = 0; q.lookX = q.lookY = q.lookZ = 0; q.seen = 0; q.quick = 9; q.acc = .7; q.row = i + 1; q.sd = rnd() * 100; q.home = HOME[i]; q.jump = 0; q.hopRest = 0; d.set([KIND[i][1], KIND[i][2], 0, rnd(), KIND[i][3], KIND[i][3] * .99, KIND[i][3] * .97, 1], 70 * 4); herd.push(q); }
  leo.D.set([0, 0, 0, 0, 1, 1, 1, 1], 70 * 4);
  let idx = 0, tm = 0, last = -1, shown = false, since = 1e9, tgt = 0, gn = 0, tilt = 0, yawn = -1, doze = 0, flick = 3, blinkT = 2, ready = false, clock = 0;
  const TG = { eye: 0, herd: 1, sun: 2, far: 3, way: 4 };
  function reset() {
    idx = 0; tm = 0; shown = false; since = 1e9; tgt = 4; yawn = -1; doze = 0; leo.sit = leo.lie = leo.sitG = leo.lieG = 0; leo.go = false; leo.place(DAY[0][1], DAY[0][2], DAY[0][3]); leo.neckG = -.12;
    for (let i = 0; i < NS; i++) { const q = herd[i], z = q.home[0], x = rimAt(z) - q.home[1]; q.place(x, z, range(-PI, PI)); q.mode = i % 3 == 1 ? 1 : 0; q.tm = range(2, 9); q.next = range(1, 4); q.jump = 0; q.neck = q.neckG = q.mode ? .4 : -1.6; q.hp = q.hpG = q.mode ? .2 : -.9; q.lookX = -20; q.lookY = 0; q.lookZ = range(-8, 14); }
    ready = true;
  }
  // ---- the leopard: reads the list above
  function brain(dt, t) {
    const s = DAY[idx], w = s[0]; tm += dt; let done = false; if (shown) since += dt;
    if (w == 'place') { if (idx || leo.x != s[1]) leo.place(s[1], s[2], s[3]); done = true; } else if (w == 'again') done = true; else if (w == 'wait') done = tm > s[1]; else if (w == 'show') { shown = true; since = 0; done = true; } else if (w == 'hide') { shown = false; done = true; }
    else if (w == 'go') { if (tm <= dt) { leo.go = true; leo.goX = s[1]; leo.goZ = s[2]; leo.vg = s[3]; leo.stopAt = !!s[4]; leo.far = 1e9; tgt = 4; gn = -.14; tilt = 0; leo.curlG = .35; leo.swishG = .18; } else done = s[4] ? !leo.go && leo.still() : leo.far < .55 + leo.v * .35; if (s[4] && leo.far < 1.6) gn = -.05; }
    else if (w == 'look') { tgt = TG[s[1]]; gn = s[3]; tilt = s[4]; done = tm > s[2]; } else if (w == 'tail') { leo.curlG = s[1]; leo.swishG = s[2]; done = true; }
    else if (w == 'sit') { leo.sitG = s[1]; done = Math.abs(leo.sit - s[1]) < .01; } else if (w == 'lie') { leo.lieG = s[1]; if (s[1]) { leo.curlG = .15; leo.swishG = .35; } done = Math.abs(leo.lie - s[1]) < .01; }
    else if (w == 'yawn') { if (tm <= dt) yawn = 0; done = tm > 2.6; } else if (w == 'doze') { doze = sm(0, 2, tm) * sm(s[1], s[1] - .8, tm); gn = mix(.2, -.25, doze); done = tm > s[1]; if (done) doze = 0; }
    if (done) { if (++idx == DAY.length) idx = AGAIN; tm = 0; }
    leo.lowG = tilt; leo.neckG = gn; let x, y, z;
    if (tgt == 0) { x = cam[0]; y = cam[1]; z = cam[2]; } else if (tgt == 1) { x = A[8]; y = A[9] + .5; z = A[10]; } else if (tgt == 2) { x = leo.x + air.sun[0] * 50; y = leo.yA + air.sun[1] * 50; z = leo.z + air.sun[2] * 50; } else if (tgt == 3) { x = 30 * Math.sin(t * .11); y = -4; z = 60; }
    if (tgt == 4) { const a = leo.go ? leo.yaw + cl(wrap(Math.atan2(leo.goX - leo.x, leo.goZ - leo.z) - leo.yaw), -.6, .6) * .8 : leo.yaw; leo.hyG = a + .20 * Math.sin(t * .9) * Math.sin(t * .37); leo.hpG = -.12 + .06 * Math.sin(t * .6) + LEO.headTilt; } else leo.lookAt(x, y, z, .02 * Math.sin(t * .8) - doze * .35);
    // small signs of life: ears, lids, a yawn
    if (t > flick) flick = t + 1.5 + 4 * rnd(); const fl = flick - t < .25 ? Math.sin((flick - t) * 25) : 0; leo.earY = .10 + .30 * fl + (tgt == 1 ? -.12 : 0); leo.earP = .05 * Math.sin(t * .5) - (yawn >= 0 ? .5 * Math.sin(PI * Math.min(1, yawn / 2.4)) : 0);
    if (t > blinkT + .16) blinkT = t + 1.5 + 5 * rnd(); let bl = t > blinkT ? Math.sin(PI * (t - blinkT) / .16) : 0; if (yawn >= 0) { yawn += dt; const y1 = sm(0, 1, yawn) * sm(2.5, 1.6, yawn); leo.jaw = y1 * .85; bl = Math.max(bl, y1); leo.hpG += y1 * .30; if (yawn > 2.5) yawn = -1; } else leo.jaw = 0; leo.D[70 * 4 + 2] = Math.max(bl, .20, doze * .95); leo.D[70 * 4 + 3] = leo.jaw;
  }
  // ---- a sheep: 0 grazes, 1 looks up, 2 stares at the leopard, 3 bounds away
  function mind(q, i, dt, t) {
    const lamb = i == NS - 1, calm = !shown || since > 30, up = !q.go && q.hop < 0; q.tm -= dt; q.next -= dt;
    if (shown && since > 1.6 + (i * 1.7) % 1.3 && q.seen < 1) { q.seen = 1; q.mode = 2; q.go = false; q.tm = 14 + i * 2.3 + 4 * rnd(); q.jump = i == 1 || i == 3 ? 1 : 0; } if (!shown) q.seen = 0; if (shown && q.seen == 1 && since > 33 + i) { q.seen = 2; if (i == 0 || i == 3) { q.mode = 2; q.go = false; q.tm = 9 + 4 * rnd(); q.jump = 1; } } // and once more when it settles near by
    if (q.mode == 2 && q.jump == 1 && since > 5.2 + i * .35 && up && q.still()) { // two or three make for the edge in one or two bounds
      let a = 0, free = false; for (let w = 0; w < 2 && !free; w++) { q.goZ = q.z + (q.z > 3 != w > 0 ? -2.2 : 2.2); q.goX = rimAt(q.goZ) - .5; a = Math.atan2(q.goX - q.x, q.goZ - q.z); free = q.goZ > -3 && q.goZ < 8.5; for (let j = 0; j < NS; j++) if (j != i) { const o = herd[j], ox = (o.x + o.px) * .5 - q.x, oz = (o.z + o.pz) * .5 - q.z, al = cl(ox * Math.sin(a) + oz * Math.cos(a), 0, 2.1), ex = ox - al * Math.sin(a), ez = oz - al * Math.cos(a); if (ex * ex + ez * ez < .42) free = false; } }
      const e = wrap(a - q.yaw); if (!free) q.jump = 5; else if (Math.abs(e) < .5) { q.leap(1.7 * q.s, .30 * q.s, .50 * Math.sqrt(q.s)); q.jump = 2; } else { q.go = true; q.vg = .5; q.stopAt = false; q.jump = 3; } }
    if (q.jump == 3) { const a = wrap(Math.atan2(q.goX - q.x, q.goZ - q.z) - q.yaw); if (Math.abs(a) < .4) { q.go = false; q.jump = 4; } else if (q.far < .5) { q.go = false; q.jump = 5; } } if (q.jump == 4) { q.leap(1.6 * q.s, .28 * q.s, .50 * Math.sqrt(q.s)); q.jump = 2; } if (q.jump == 2 && q.hop < 0) { q.jump = 5; }
    if (q.tm <= 0 && q.hop < 0) { if (q.mode == 0) { q.mode = 1; q.tm = 2.5 + 4 * rnd(); const r = rnd(); if (r < .35) { q.lookX = 0; q.lookY = 0; q.lookZ = 0; } else { q.lookX = 40 * (rnd() - .6); q.lookY = -3; q.lookZ = 40 * (rnd() - .3); } if (shown && r > .55) { q.mode = 2; } } else { q.mode = 0; q.tm = 6 + 10 * rnd(); q.next = 1 + 2 * rnd(); } }
    // a step now and then while grazing; the lamb keeps to its mother
    const m = herd[NS - 2]; let near = 9; if (lamb) { // how close it stands to her side
      const ax = Math.sin(m.yp), az = Math.cos(m.yp); for (let e = 0; e < 3; e++) { const x = mix(q.x, q.px, e * .5) - m.px, z = mix(q.z, q.pz, e * .5) - m.pz, a = cl(x * ax + z * az, -.15, m.LB + .35); near = Math.min(near, Math.sqrt((x - ax * a) ** 2 + (z - az * a) ** 2)); } if (near < .40 && q.mode == 2) { q.mode = 1; q.tm = 3; } }
    if (q.go && !lamb && q.jump != 3) { const hx = Math.sin(q.yaw), hz = Math.cos(q.yaw); for (let j = 0; j < NS; j++) if (j != i) { const o = herd[j], x = (o.x + o.px) * .5 - q.x - hx * .45, z = (o.z + o.pz) * .5 - q.z - hz * .45; if (x * x + z * z < .42) { q.go = false; q.next = 2; } } }
    if (lamb && q.mode != 2 && q.hop < 0) { const ax = Math.sin(m.yaw), az = Math.cos(m.yaw), side = (q.x - m.px) * az - (q.z - m.pz) * ax < 0 ? -.78 : .78, gx = m.px + az * side + ax * .15, gz = m.pz - ax * side + az * .15, d = Math.sqrt((gx - q.x) ** 2 + (gz - q.z) ** 2); if (near < .40) { const e = side < 0 ? -1 : 1; q.go = true; q.stopAt = false; q.goX = q.x + az * e + ax * .8; q.goZ = q.z - ax * e + az * .8; q.vg = .45; } else if (d > (q.go ? .12 : .40)) { q.go = true; q.stopAt = true; q.goX = gx; q.goZ = gz; q.vg = d > 1.5 ? .8 : .42; } else if (d < .12) q.go = false; if (q.go && d > .9 && Math.abs(wrap(Math.atan2(gx - q.x, gz - q.z) - q.yaw)) < .25 && q.hopRest < t) { q.leap(.62, .16, .36); q.hopRest = t + .8 + 2 * rnd(); } }
    else if (q.mode == 0 && q.next <= 0 && !q.go && q.hop < 0) { q.next = 3 + 5 * rnd(); let a = q.yaw + (rnd() - .5) * 1.5, d = .35 + .5 * rnd(), z0 = q.home[0], x0 = rimAt(z0) - q.home[1]; if ((q.x - x0) ** 2 + (q.z - z0) ** 2 > 1) { a = q.yaw + cl(wrap(Math.atan2(x0 - q.x, z0 - q.z) - q.yaw), -1.4, 1.4); d = .8; } const gx = q.x + Math.sin(a) * d, gz = q.z + Math.cos(a) * d; let ok = gx < rimAt(gz) - .3; for (let j = 0; j < NS; j++) if (j != i) { const o = herd[j]; if (((o.x + o.px) * .5 - gx) ** 2 + ((o.z + o.pz) * .5 - gz) ** 2 < 1.1) ok = false; } if (ok) { q.go = true; q.stopAt = true; q.goX = gx; q.goZ = gz; q.vg = .34; } }
    if (q.go && q.mode == 2 && q.jump != 3) q.go = false;
    if (q.mode == 0) { // the mouth is led down until it reaches the grass
      O[0] = q.nose[0]; O[2] = q.nose[2]; grid(); const gap = (q.nose[1] - O[1]) / q.s - .035 - (q.go ? .05 : 0); q.neckG = cl(q.neckG - cl(gap, -.2, .2) * (gap < 0 ? 10 : 4) * dt, -2.35, -1.2); q.lowG = cl(q.lowG + (q.neckG < -2.3 ? gap * .5 : -.05) * dt, .03, .11); q.hyG = q.yaw + .25 * Math.sin(t * .5 + q.sd); q.hpG = -1.02 + .05 * Math.sin(t * 7.5 + q.sd) * sm(-.2, .4, Math.sin(t * .9 + q.sd)); q.quick = 6; }
    else { if (q.mode == 2) { q.lookX = leo.head[0]; q.lookY = leo.head[1]; q.lookZ = leo.head[2]; q.neckG = .58; } else q.neckG = .42; q.lookAt(q.lookX, q.lookY, q.lookZ); q.lowG = 0; q.quick = q.mode == 2 ? 11 : 8; }
    q.earY = q.mode == 2 ? -.35 : .25 * Math.sin(t * 1.1 + q.sd) * sm(.6, .9, Math.sin(t * .7 + q.sd * 2)); q.swishG = Math.sin(t * .6 + q.sd * 3) > .8 ? 1 : 0; q.curlG = q.hop >= 0 ? 1 : .1;
  }

  // ---- breath and the shade under the bodies
  const NP = 22, PV = 6, pf = new Float32Array(NP * 4), ps = new Float32Array(NP * 4), pv = new Float32Array(NP * PV), aP = new InstancedBufferAttribute(pf, 4), aS = new InstancedBufferAttribute(ps, 4); aP.setUsage(DynamicDrawUsage); aS.setUsage(DynamicDrawUsage); let pn = 0, pt0 = 0; for (let i = 0; i < NP; i++) { pv[i * PV + 3] = 9; pv[i * PV + 4] = 1; ps[i * 4 + 1] = rnd() * 9; ps[i * 4 + 2] = rnd() * 9; }
  const qg = new InstancedBufferGeometry(); qg.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); qg.setIndex(new BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1)); qg.setAttribute('iP', aP); qg.setAttribute('iS', aS); qg.instanceCount = NP;
  const puffs = ctx.mesh(qg, ctx.mat({ vs: V_PUFF, fs: F_PUFF, blend: 'mix', side: 'both' }), ORD.MIX + 6);
  function puff(q, size, power) { const i = pn = (pn + 1) % NP, k = i * PV; pf[i * 4] = q.nose[0]; pf[i * 4 + 1] = q.nose[1]; pf[i * 4 + 2] = q.nose[2]; const cy = Math.cos(q.hp), v = .55 * power; pv[k] = Math.sin(q.hy) * v * cy + (rnd() - .5) * .1; pv[k + 1] = Math.sin(q.hp - .75) * v; pv[k + 2] = Math.cos(q.hy) * v * cy + (rnd() - .5) * .1; pv[k + 3] = 0; pv[k + 4] = size; const dx = cam[0] - q.nose[0], dz = cam[2] - q.nose[2]; pv[k + 5] = .50 - .32 * sm(.6, .95, (Math.sin(q.hy) * dx + Math.cos(q.hy) * dz) / (Math.sqrt(dx * dx + dz * dz) + .01)); } // thinner when it breathes at the viewer
  // per animal: a sheet under the trunk that follows the ground, and a spot under each foot, drawn out away from the sun
  const NG = 4, bt = (NG + 1) * (NG + 1), bn = bt + 16, bp = new Float32Array((NS + 1) * bn * 3), bq = new Int16Array((NS + 1) * bn * 4), bi = [], bg = new BufferGeometry(), aB = new BufferAttribute(bp, 3), bl = new Float32Array((NS + 1) * 3).fill(1e9); aB.setUsage(DynamicDrawUsage);
  for (let r = 0; r <= NS; r++) { for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) { const v = r * bn + j * (NG + 1) + i; bq[v * 4] = (i / NG * 2 - 1) * 32767; bq[v * 4 + 1] = (j / NG * 2 - 1) * 32767; bq[v * 4 + 3] = .45 * 32767; if (i < NG && j < NG) bi.push(v, v + 1, v + NG + 1, v + NG + 1, v + 1, v + NG + 2); }
    for (let f = 0; f < 4; f++) for (let c = 0; c < 4; c++) { const v = r * bn + bt + f * 4 + c; bq[v * 4] = c & 1 ? 32767 : -32767; bq[v * 4 + 1] = c & 2 ? 32767 : -32767; bq[v * 4 + 3] = .8 * 32767; if (!c) bi.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } }
  bg.setAttribute('position', aB); bg.setAttribute('part', new BufferAttribute(bq, 4, true)); bg.setIndex(new BufferAttribute(new Uint16Array(bi), 1)); const blobs = ctx.mesh(bg, ctx.mat({ vs: V_BLOB, fs: F_BLOB, blend: 'mix', side: 'both' }), ORD.MIX - 2); objects.push(puffs, blobs);
  function blob(r, q) {
    const cx = (q.x + q.px) * .5, cz = (q.z + q.pz) * .5, k = r * 3, y = q.yp, s = Math.sin(y), c = Math.cos(y), el = (q.gA - q.gB) / q.LB, w = q.S === LEO ? .085 : .060 * q.s, sx = -air.sun[0], sz = -air.sun[2];
    for (let i = 0, v = (r * bn + bt) * 3; i < 4; i++) { const g = Math.max(0, 1 - (q.wy[i] - q.base[i]) * 14), a = w * g, b = w * 2.1 * g, x0 = q.wx[i] + sx * w * .9, z0 = q.wz[i] + sz * w * .9; for (let n = 0; n < 4; n++, v += 3) { const e = n & 1 ? a : -a, f = n & 2 ? b : -b, x = sz * e + sx * f, z = -sx * e + sz * f; bp[v] = x0 + x; bp[v + 1] = q.base[i] + .012 + el * ((x0 + x - q.wx[i]) * s + (z0 + z - q.wz[i]) * c); bp[v + 2] = z0 + z; } }
    if (Math.abs(bl[k] - cx) + Math.abs(bl[k + 1] - cz) + Math.abs(bl[k + 2] - q.yaw) < .012) return; bl[k] = cx; bl[k + 1] = cz; bl[k + 2] = q.yaw; const L = q.LB * 1.15 + .12, W = q.LB * .62;
    for (let j = 0, v = r * bn * 3; j <= NG; j++) for (let i = 0; i <= NG; i++, v += 3) { const a = (i / NG * 2 - 1) * W, b = (j / NG * 2 - 1) * L, x = cx + c * a + s * b, z = cz - s * a + c * b; O[0] = bp[v] = x; O[2] = bp[v + 2] = z; q.H(); bp[v + 1] = O[1] + .015; } }

  let q1 = ctx.quality ?? 1, hold = 0, dts = 0, beat = false; const out = { objects, jobs, dive: 4, focus, herd: A, leo, sheep: herd, ledge: Lg,
    setQuality(q) { q1 = q; K[0] = q > .7 ? 3 : 2; if (gHair) gHair.instanceCount = K[0]; },
    update(dt, time, c) {
      if (!ready) return; for (let i = 0; i < 6; i++) cam[i] = c[i]; const age = air.age != null ? air.age : time; if (age < last - .5) { reset(); clock = 0; } last = age; dt = Math.min(dt, .05); clock += dt; brain(dt, clock); if (shown || tm < .2) leo.update(dt, clock); focus[0] = (leo.x + leo.px) * .5; focus[1] = (leo.yA + leo.yB) * .5; focus[2] = (leo.z + leo.pz) * .5; blob(0, leo);
      let any = false; hold += dt; const skip = !flock.visible && (beat = !beat); if (!skip) { dts = hold; hold = 0; } for (let i = 0; i < NS; i++) { const q = herd[i]; if (!skip) { mind(q, i, dts, clock); q.update(dts, clock); } A[i * 4] = (q.x + q.px) * .5; A[i * 4 + 1] = (q.yA + q.yB) * .5; A[i * 4 + 2] = (q.z + q.pz) * .5; A[i * 4 + 3] = q.s; blob(i + 1, q); if (inView(c, A[i * 4], A[i * 4 + 1], A[i * 4 + 2], .9)) any = true; }
      flock.visible = any; cat.visible = shown && inView(c, focus[0], focus[1], focus[2], 1.1); hair.visible = cat.visible && q1 > .3; tB.needsUpdate = aB.needsUpdate = true;
      // breath: out of the nose for a second, about twenty times a minute
      pt0 -= dt; if (pt0 <= 0) { pt0 = .17; const f = (clock * .36) % 1; if (shown && f < .36) puff(leo, .30, 1); const j = (clock * 6 | 0) % NS, q = herd[j]; if (q.mode && ((clock * .4 + j * .37) % 1) < .4) puff(q, .20 * q.s, .7); }
      const wx = air.windDir ? air.windDir[0] : 0, wz = air.windDir ? air.windDir[1] : 0; let on = false; for (let i = 0; i < NP; i++) { const k = i * PV, j = i * 4, a = pv[k + 3] += dt; if (a > 1.6) { ps[j] = 0; pf[j + 3] = 0; continue; } on = true; const e = Math.exp(-dt * 3), g = (1 - Math.exp(-a * 2.5)) * 1.6; pv[k] = wx * g + (pv[k] - wx * g) * e; pv[k + 1] = .16 + (pv[k + 1] - .16) * e; pv[k + 2] = wz * g + (pv[k + 2] - wz * g) * e; pf[j] += pv[k] * dt; pf[j + 1] += pv[k + 1] * dt; pf[j + 2] += pv[k + 2] * dt; pf[j + 3] = pv[k + 4] * (.10 + a * .85); ps[j] = pv[k + 5] * sm(.05, .35, a) * (1 - a / 1.6) * (1 - a / 1.6); ps[j + 3] = i * .13 + a * .12; }
      puffs.visible = on; aP.needsUpdate = aS.needsUpdate = true;
    } }; return out;
}
