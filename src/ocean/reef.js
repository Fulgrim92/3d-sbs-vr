// Coral Garden (dive 0): the living reef along the viewer's way (path.js). A sand channel runs between two spurs and through a rock arch, a short
// tunnel overgrown with soft corals, to the edge of the drop-off, where a wall falls away on the right and two stacks stand in the blue.
//
// Low growth fills the rock between the big colonies: creeping heads laid over the rock's own triangles, carpets of button polyps, and drifts of
// small colonies of one colour on both banks. Every growth form is a guess at a typical shape, not a measured specimen.
//
// How it is made. field(x, y, z) is one signed distance for all the rock (sand floor, spurs, wall, bommies, ledge, arch). A surface-net mesher
// turns it into triangles on a grid of confocal ellipses that is fine all along the way and coarse far from it. Each growth form is a small set of
// prototypes at three levels of detail; colonies are stamped onto the rock in world space, by hand (put, set), in drifts, or along rays shot from a
// point on the way (shoot), and never closer to it than half a metre. Sunlight and sky light are then baked per vertex by marching through a voxel
// copy of the reef, so tables, ledges and the arch throw real soft shadows. Everything ends up in three materials (rock, hard, soft).
// The reef is cut into stretches (XB, ZB). Each shows the level its distance from the viewer asks for; when some change, old and new are drawn
// together for a second and share the pixels. A level that nobody on the way can ever see is not stored. setQuality shortens the distances.
// The two shafts under the arch run from real holes in its roof (HOLES) along the sun's rays.
//
// EXPORTS for the other modules of this dive
//   ground(x, z)     height of the sea bed with everything that grows on it, smoothed (what a swimmer must stay above). = ctx.ground
//   seabed(x, z)     height of sand and rock without the ledge, the arch or the colonies
//   anemones         Float32Array, x y z radius per host anemone (y = middle of the tentacle crown), nAnemones of them
//   cleaning         Float32Array x y z of the big Porites head by the channel, a natural cleaning station
//   edge(x, z)       metres past the lip of the drop-off (+ = over blue water)
//   surge(t, x, y, z, out)   velocity of the water from the swell, m/s, the same wave the soft corals follow
//   SWELL            the swell itself
import { WebGLArrayRenderTarget, RawShaderMaterial, GLSL3, NoBlending, Mesh, Camera, BufferGeometry, BufferAttribute, InstancedBufferGeometry, RGBAFormat, UnsignedByteType, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three';
import { ORD, inView, rng, fix } from './core.js';
import { ball, smooth } from './mesh.js';
import { along, PATHS } from './path.js';

// the viewer's way through this dive, a point every 25 cm or so; near(x, y, z) = metres from it (without y: seen from above)
const WAY = []; { const V = [0, 0, 0], p = PATHS[0], end = p[p.length - 1][0]; let q = null; for (let t = 0; t <= end; t += .5) { along(0, t, V); if (!q || t == end || Math.hypot(V[0] - q[0], V[1] - q[1], V[2] - q[2]) > .25) WAY.push(q = V.slice()); } }
const near = (x, y, z) => { let m = 1e9; for (const p of WAY) { const a = p[0] - x, b = y == null ? 0 : p[1] - y, c = p[2] - z, d = a * a + b * b + c * c; if (d < m) m = d; } return Math.sqrt(m); };

const TAU = Math.PI * 2, cl = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;

// ---- numbers from biology and physics, metres unless noted
export const FORMS = {
  staghorn: { branch: .016 },            // Acropora branches a finger thick (estimate). Arborescent Acropora are the fastest growing corals
  table: { width: 2.2, twig: .025 },     // Acropora hyacinthus: tables several metres across (SeaLifeBase), branchlets under 25 mm long, 2.5 to 4.9 mm thick (Plazi treatment of Dana 1846)
  brain: { pitch: .021 },                // Platygyra calices 4 to 15 mm wide, relief 3 to 6 mm (Plazi treatment); valley plus wall here 21 mm, the wide end, so it reads in a headset
  porites: { head: 1.3 },                // massive heads of metres (estimate)
  fan: { h: 1.1 },                       // sea fans: up to 1.8 m tall and 1.5 m wide, broad side to the waves (Animal Diversity Web, Gorgonia ventalina); Annella about 2 m
  anemone: { disc: .5, tentacle: .078 }, // Heteractis magnifica: disc 300 to 500 mm, tentacles about 75 mm with blunt, slightly swollen tips (Australian Faunal Directory, after Dunn 1981)
  clam: { gigas: .95, maxima: .28 },     // Tridacna gigas reaches 1.37 m and has 4 to 5 folds (Rosewater 1965 as quoted by a 1985 study; Animal Diversity Web); maxima under a third of that
  barrel: { h: .95, d: .8 },             // Xestospongia: largest in the Key Largo plots 1.23 x .98 m (PMC3771914)
  feather: { arm: .2, arms: 34 }         // Anneissia bennetti: 31 to 120 arms, up to 26 cm, held up into the current (Wikipedia, reefguide.org)
};
// Colours follow coral pigments (Alieva et al. 2008, PMC2481297): cyan proteins glow at 485 to 495 nm, green above 500 (ancestral 505), chromo-red
// at 609, the purple-blue chromoproteins only absorb (580 to 592 nm). Over the golden brown of the symbiotic algae these give the palettes below.

// The swell. Trade-wind waves have periods of 8 to 12 s (Storlazzi et al., USGS, WAVES 2001). Height and direction are an estimate for a calm day.
// Linear wave theory gives the wavelength and how the to-and-fro of the water fades with depth.
export const SWELL = { T: [9.2, 7.6], H: [.42, .26], dir: [.882, -.471], depth: 10, k: [0, 0], w: [0, 0], ub: [0, 0] };
for (let i = 0; i < 2; i++) {
  const w = TAU / SWELL.T[i], h = SWELL.depth; let k = w * w / 9.81; for (let j = 0; j < 40; j++) k = .5 * k + .5 * w * w / (9.81 * Math.tanh(k * h));
  SWELL.k[i] = k; SWELL.w[i] = w; SWELL.ub[i] = Math.PI * SWELL.H[i] / SWELL.T[i] / Math.sinh(k * h); // speed at the bed
}
export function surge(t, x, y, z, out) {
  let u = 0, v = 0; const s = x * SWELL.dir[0] + z * SWELL.dir[1], h = Math.max(0, y + 2);
  for (let i = 0; i < 2; i++) { const a = SWELL.k[i] * s - SWELL.w[i] * t + i * 1.3; u += SWELL.ub[i] * Math.cosh(SWELL.k[i] * h) * Math.sin(a); v -= SWELL.ub[i] * Math.sinh(SWELL.k[i] * h) * Math.cos(a); }
  out[0] = u * SWELL.dir[0]; out[1] = v; out[2] = u * SWELL.dir[1]; return out;
}
// Swaying things lean with the drag and spring back. Coral tentacles were filmed moving 57 degrees (+-19) ahead of the water (tip speed against water
// speed, Malul, Holzman and Shavit 2020, PMC7329047), so the lean itself trails the water speed by 33 degrees.
const LAG = 33 * Math.PI / 180;

// ---- noise on the CPU, value noise with smooth interpolation, -1..1
const PM = new Uint8Array(512), GV = new Float32Array(256); { const r = rng(4242); for (let i = 0; i < 256; i++) { PM[i] = i; GV[i] = r() * 2 - 1; } for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = PM[i]; PM[i] = PM[j]; PM[j] = t; } PM.copyWithin(256, 0, 256); }
function n3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z);
  const a = X & 255, b = Y & 255, c = Z & 255, A = PM[a] + b, B = PM[a + 1] + b, a0 = PM[A & 255] + c, a1 = PM[(A + 1) & 255] + c, b0 = PM[B & 255] + c, b1 = PM[(B + 1) & 255] + c;
  const p = GV[PM[a0]], q = GV[PM[b0]], r = GV[PM[a1]], s = GV[PM[b1]], t = GV[PM[a0 + 1]], u = GV[PM[b0 + 1]], v = GV[PM[a1 + 1]], w = GV[PM[b1 + 1]];
  const e = p + (q - p) * x, f = r + (s - r) * x, g = t + (u - t) * x, h = v + (w - v) * x, i = e + (f - e) * y, j = g + (h - g) * y; return i + (j - i) * z;
}
const n2 = (x, z) => n3(x, 7.3, z);

// ---- the lie of the land
// two lips: the old one to the left, and one right behind the arch that swings round and runs away ahead on the right, so that the wall is seen from its side
export const edge = (x, z) => { const a = -.88 * x + .47 * z - 6.6, b = (z - 12.35 - 2.1 * Math.max(0, x - 2.1)) * mix(.8, .46, smooth(1.4, 2.8, x)), h = Math.max(1.4 - Math.abs(a - b), 0) / 1.4; return Math.max(a, b) + h * h * .35 + (1.1 * n2(x * .22 + 5, z * .22) + .35 * n2(x * .8, z * .8)) * (b > a ? .7 : 1); };
const lane = (z) => .25 + .85 * Math.sin(z * .27 + .2) - .85 * Math.sin(.2);
// metres from the sand to the side, negative on the sand
function bank(x, z) {
  const w = 1.0 + .35 * n2(3.1, z * .4) + .28 * n2(x * .9, z * .9 + 9), a = z > -2.5 ? Math.abs(x - lane(z)) - w : 9, b = Math.hypot(x + .3, (z + 1.6) * 1.1) - 2.0 - .5 * n2(x * .5 + 3, z * .5);
  const c = Math.hypot((x - 4.6) * .8, z + 7.8) - 1.5 - .5 * n2(x * .6, z * .6); // a second patch of sand, behind to the right
  return Math.min(a, b, c);
}
// height of the floor and spurs; also leaves how much of it is rock in M[0], and in M[2] the cosine of the wall's slope
const M = [0, 0, 1];
export function seabed(x, z) {
  const s = bank(x, z), e = edge(x, z), r = Math.hypot(x, z), rock = smooth(-.12, .3, s), right = x * .9 - z * .15 > 0 ? 1 : 0;
  let y = -1.95 + .05 * n2(x * .5, z * .5 + 4);
  if (rock > 0) {
    const q = smooth(.4, 7.5, s) * (right ? 1.9 : 1.05) + smooth(6, 20, s) * (right ? 1.6 : 1.0);
    const l1 = 1 - Math.abs(n2(x * .52 + 11, z * .52)) * 2, l2 = 1 - Math.abs(n2(x * 1.25, z * 1.25 + 31)) * 2;
    y += rock * (.22 + .34 * smooth(0, .9, s) + q + (.34 * l1 + .16 * l2) * smooth(0, 1.4, s) * (1 - .5 * smooth(20, 40, r)) + .10 * n2(x * 2.6, z * 2.6));
  }
  M[0] = rock; M[1] = s; M[2] = 1;
  if (e > -1.6) { y += .35 * smooth(-1.6, -.4, e) * (1 - smooth(-.3, .6, e)) * rock; if (e > -.4) { const d = e + .4, w = smooth(.2, 1.1, d); y -= Math.min(36, 1.3 * d + 2.6 * d * w) + .9 * Math.abs(n2(x * .7, z * .7)) * smooth(0, 2, d); M[0] = Math.max(rock, smooth(.2, .9, e)); M[2] = 1 / (1 + 2.2 * w); } }
  return y;
}
// overhangs, bommies and the arch: [x, y, z, rx, ry, rz, blend]
const LUMPS = [
  [-3.3, -1.00, -2.9, 1.15, .95, 1.05, .5], [-3.0, -.35, -3.0, .95, .55, .9, .3],        // big head, back left
  [3.9, -.72, 2.5, 1.55, .36, 1.5, .28], [5.0, -.5, 3.1, 1.7, .75, 1.9, .5],              // ledge, right front
  [-3.6, -1.15, 5.2, .75, 1.1, .8, .5], [-3.9, -.10, 5.3, .95, .75, .85, .35], [-3.75, .75, 5.35, .55, .65, .55, .3], // pinnacle on the lip, front left
  [2.7, -1.0, -5.2, 1.0, 1.0, .9, .45], [3.0, -.2, -5.4, 1.15, .6, 1.0, .35],              // stacked head, back right
  [-6.2, -1.1, -1.2, 1.1, 1.0, 1.2, .5], [-9.0, -1.0, -10.5, 2.4, 2.0, 2.2, .8], [8.5, .8, 11, 2.2, 1.9, 2.4, .9], [11, 1.2, -6, 2.6, 1.8, 2.4, .9], [2, -.4, -14, 2.8, 1.8, 2.0, .9], [15, 2, 3, 2.6, 2.2, 3.2, 1.0],
  // at the way out: a head on the left lip, a shelf and a buttress on the wall to the right, and two stacks that stand in the blue
  [-1.7, -1.75, 12.0, .85, .75, .75, .5], [3.7, -1.3, 15.0, 1.1, .5, 1.5, .5], [5.2, -3.6, 18.6, 1.5, 2.2, 1.7, .8], [4.0, -4.2, 14.6, 1.2, .6, 1.6, .5], [-5.6, -16, 20.5, 3.9, 12.5, 3.4, 1.8], [-6.0, -4.2, 20.4, 1.9, 3.0, 1.8, 1.4], [2.2, -21, 31, 5.6, 14, 4.8, 2], [1.0, -8.2, 30.6, 2.4, 3.4, 2.2, 1.6],
  // all round the garden, 7 to 16 m off: tall heads, overhangs and ridges one behind the other, so that no look ends on a plain
  [-7.8, .2, -6.6, 1.7, 2.3, 1.6, .7], [-7.4, 1.7, -6.8, 2.1, .8, 1.9, .5], [-10.4, .4, 1.8, 2.2, 2.5, 2.0, .9], [-10.8, 2.2, 1.6, 2.4, .9, 2.3, .5], [-3.6, .1, -11.4, 1.5, 2.4, 1.5, .7], [-3.4, 1.8, -11.5, 1.9, .7, 1.8, .4], [6.6, .5, -10.6, 1.9, 2.3, 1.8, .8], [6.4, 2.1, -10.9, 2.3, .8, 2.0, .5],
  [9.0, 1.0, -1.2, 1.5, 2.0, 1.7, .7], [8.8, 2.5, -1.0, 2.0, .7, 2.1, .4], [8.8, 1.0, 5.4, 1.6, 2.1, 1.5, .8], [-14.5, 1.5, -6.5, 3.2, 3.2, 3.0, 1.2], [.6, .8, -17.5, 3.6, 3.0, 2.4, 1.2], [13.5, 2.6, -13.5, 3.8, 3.4, 3.4, 1.2], [-11.5, 1.2, -16.5, 3.4, 3.6, 3.0, 1.2], [15.5, 3.2, 10.5, 3.4, 3.0, 3.6, 1.2],
  [-10.5, -9.0, 26, 3.4, 9.0, 3.0, 1.8], [-10.2, -.6, 26, 2.3, 2.0, 2.0, 1.0], [9.5, -8.0, 27.5, 3.0, 8.6, 3.2, 1.8], [9.2, .2, 27.4, 2.2, 1.9, 2.4, 1.0]
];
// the arch spans the channel 8 to 11 m out, deep enough to be a short tunnel: points x, y, z, radius. Holes in its roof lie along the sun's rays: x, y, z, radius
const ARCH = [[-2.75, -2.0, 9.3, 1.05], [-2.45, -.5, 9.4, .86], [-1.6, .75, 9.6, .72], [-.25, 1.4, 9.7, .62], [1.4, 1.3, 9.7, .68], [2.65, .45, 9.7, .92], [3.2, -.9, 9.8, 1.25], [3.5, -2.0, 9.9, 1.4]], DEEP = .56;
const RAY = [.2277, .9177, .3252], HOLES = [[.95, 1.3, 9.75, .36], [-.42, 1.35, 10.1, .24]];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function solids3(x, y, z, d, arch) {
  for (const L of LUMPS) {
    const ax = x - L[0], ay = y - L[1], az = z - L[2]; if (ax * ax + az * az > (L[3] + 1.2) ** 2 + 1) continue;
    const a = ax / L[3], b = ay / L[4], c = az / L[5], k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.sqrt((a / L[3]) ** 2 + (b / L[4]) ** 2 + (c / L[5]) ** 2) + 1e-6; d = smin(d, k0 * (k0 - 1) / k1, L[6]);
  }
  if (arch && Math.abs(z - 9.6) < 4 && Math.abs(x - .4) < 6 && y < 4) { let q = 9; for (let i = 0; i < ARCH.length - 1; i++) {
    const A = ARCH[i], B = ARCH[i + 1], bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], h = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
    q = Math.min(q, Math.hypot(px - bx * h, py - by * h, (pz - bz * h) * DEEP) - mix(A[3], B[3], h));
  }
    for (const o of HOLES) { const a = x - o[0], b = y - o[1], c = z - o[2], t = a * RAY[0] + b * RAY[1] + c * RAY[2]; if (b < -1.2) continue; const w = o[3] * (1 + .25 * Math.sin(Math.atan2(c, a) * 3 + o[0] * 9)) - Math.hypot(a - RAY[0] * t, b - RAY[1] * t, c - RAY[2] * t), h = Math.max(.25 - Math.abs(q - w), 0) / .25; q = Math.max(q, w) + h * h * .06; }
    d = smin(d, q, .35);
  }
  return d;
}
// rough skin of old reef rock: knobs and hollows
const skin = (x, y, z) => .15 * (Math.abs(n3(x * 1.15, y * 1.4 + 3, z * 1.15)) * 2 - .55) + .075 * (Math.abs(n3(x * 2.9, y * 3.1, z * 2.9 + 8)) * 2 - .5);
export function field(x, y, z, arch = true) {
  const h = seabed(x, z), m = M[0]; let d = (y - h) * .75 * M[2]; d = solids3(x, y, z, d, arch);
  if (Math.abs(d) < .6) d += skin(x, y, z) * Math.max(m, smooth(-1.7, -1.2, y));
  return d;
}
// drop a point onto the rock from height y0, and the outward direction there
function drop(x, z, y0 = 3, arch = true) { let y = y0; for (let i = 0; i < 200; i++) { const d = field(x, y, z, arch); if (d < .004) break; y -= Math.max(.01, d * .7); } return y; }

// ---- where swimmers may go: a height map of rock and growth, 50 cm smooth cones round everything, filled in by the jobs
const CN = 176, CS = .25, CO = -CN * CS / 2, CAN = new Float32Array(CN * CN); let canReady = false;
export function ground(x, z) {
  if (!canReady) return seabed(x, z);
  const u = (x - CO) / CS, v = (z - CO) / CS; if (u < 0 || v < 0 || u >= CN - 1.01 || v >= CN - 1.01) return seabed(x, z) + .3;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * CN + i; return (CAN[k] * (1 - a) + CAN[k + 1] * a) * (1 - b) + (CAN[k + CN] * (1 - a) + CAN[k + CN + 1] * a) * b;
}

// hosts for the clownfish, known as soon as the file is loaded: x, y of the crown, z, radius
export const CLEAR = []; // [x, z, radius]: places other modules want left bare
const HOST = [[1.72, 2.55, .27], [-2.75, -2.6, .25], [2.55, -.35, .24], [-2.3, 3.0, .22]];
export const nAnemones = HOST.length, anemones = new Float32Array(nAnemones * 4), cleaning = new Float32Array(3);
for (let i = 0; i < nAnemones; i++) { // on the flattest bit of rock within half a metre
  const h = HOST[i]; let best = 9, X = h[0], Z = h[1], Y = 0; for (let j = 0; j < 14; j++) { const a = j * 2.4, r = .14 * Math.sqrt(j), x = h[0] + Math.cos(a) * r, z = h[1] + Math.sin(a) * r, y = drop(x, z, 1.6), e = .22, c = Math.max(Math.abs(drop(x + e, z, y + .6) - y), Math.abs(drop(x - e, z, y + .6) - y), Math.abs(drop(x, z + e, y + .6) - y), Math.abs(drop(x, z - e, y + .6) - y)) + r * .15 + (bank(x, z) < .3 ? 1 : 0); if (c < best) { best = c; X = x; Z = z; Y = y; } }
  anemones[i * 4] = X; anemones[i * 4 + 1] = Y + .09; anemones[i * 4 + 2] = Z; anemones[i * 4 + 3] = h[2];
}
const HEAD = [-2.75, 1.05]; cleaning[0] = HEAD[0]; cleaning[1] = drop(HEAD[0], HEAD[1]) + .8; cleaning[2] = HEAD[1];

// ---- prototypes: growth forms in their own frame, up = +y, foot at the origin
// per vertex: position, normal, texture place, t (0 foot colour .. 1 tip colour, 2 = third colour), ao, b (metres it can lean), l (pattern layer)
class Soup {
  constructor() { this.p = []; this.n = []; this.u = []; this.t = []; this.a = []; this.b = []; this.l = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, u, w, t, a, b, l) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, w); this.t.push(t); this.a.push(a); this.b.push(b); this.l.push(l); return this.p.length / 3 - 1; }
  // rows x columns; f(u, v, o) fills o = [x, y, z, texu, texv, t, ao, bend]. Wound so that the outside of (d/du x d/dv) * way faces out
  sheet(nu, nv, l, way, f, closed = false) {
    const s = this.count, w = nv + 1, o = [0, 0, 0, 0, 0, 0, 1, 0], P = this.p, N = this.n;
    for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) { o[7] = 0; f(a / nu, b / nv, o); this.v(o[0], o[1], o[2], 0, 0, 0, o[3], o[4], o[5], o[6], o[7], l); }
    const T = (a, b, c) => {
      if (way < 0) { const t = b; b = c; c = t; } a += s; b += s; c += s; const A = a * 3, B = b * 3, C = c * 3, x = P[B] - P[A], y = P[B + 1] - P[A + 1], z = P[B + 2] - P[A + 2], q = P[C] - P[A], r = P[C + 1] - P[A + 1], t = P[C + 2] - P[A + 2], nx = y * t - z * r, ny = z * q - x * t, nz = x * r - y * q;
      if (nx * nx + ny * ny + nz * nz < 1e-18) return; this.i.push(a, b, c); N[A] += nx; N[A + 1] += ny; N[A + 2] += nz; N[B] += nx; N[B + 1] += ny; N[B + 2] += nz; N[C] += nx; N[C + 1] += ny; N[C + 2] += nz;
    };
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const k = a * w + b, m = k + w; if ((a + b) & 1) { T(k, m, k + 1); T(k + 1, m, m + 1); } else { T(k, m, m + 1); T(k, m + 1, k + 1); } }
    const add = (a, b) => { a = (a + s) * 3; b = (b + s) * 3; for (let j = 0; j < 3; j++) N[a + j] = N[b + j] = N[a + j] + N[b + j]; };
    if (closed) for (let a = 0; a <= nu; a++) add(a * w, a * w + nv);
    if (closed) for (const a of [0, nu]) { const k = s + a * w; if (Math.hypot(P[k * 3] - P[k * 3 + 6], P[k * 3 + 1] - P[k * 3 + 7], P[k * 3 + 2] - P[k * 3 + 8]) < 1e-5) { let x = 0, y = 0, z = 0; for (let b = 0; b <= nv; b++) { x += N[(k + b) * 3]; y += N[(k + b) * 3 + 1]; z += N[(k + b) * 3 + 2]; } for (let b = 0; b <= nv; b++) { N[(k + b) * 3] = x; N[(k + b) * 3 + 1] = y; N[(k + b) * 3 + 2] = z; } } }
    for (let k = s * 3; k < N.length; k += 3) { const q = 1 / (Math.hypot(N[k], N[k + 1], N[k + 2]) || 1); N[k] *= q; N[k + 1] *= q; N[k + 2] *= q; }
    return s;
  }
  // tube through pts [x, y, z, r]; at(s 0..1) -> t, ao, bend through the callback q(s, o3)
  tube(pts, sides, l, q, tip = true, uk = 1, flat = 1) { // flat > 1 widens it one way
    const N = pts.length, o = [0, 1, 0], s0 = this.count, w = sides + 1; let ux = 0, uy = 0, uz = 0, len = 0, tot = 0;
    for (let i = 1; i < N; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    for (let i = 0; i < N; i++) {
      const A = pts[Math.max(0, i - 1)], B = pts[Math.min(N - 1, i + 1)], c = pts[i]; let tx = B[0] - A[0], ty = B[1] - A[1], tz = B[2] - A[2], k = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= k; ty *= k; tz *= k;
      if (!i) { if (Math.abs(ty) < .8) uy = 1; else ux = 1; } else len += Math.hypot(c[0] - A[0], c[1] - A[1], c[2] - A[2]);
      const d = ux * tx + uy * ty + uz * tz; ux -= tx * d; uy -= ty * d; uz -= tz * d; k = 1 / (Math.hypot(ux, uy, uz) || 1); ux *= k; uy *= k; uz *= k;
      const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, slope = i ? (A[3] - B[3]) / Math.max(1e-4, Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2])) : 0; q(len / tot, o);
      for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, C = Math.cos(a), G = Math.sin(a), S = G * flat, g = G / flat, nx = ux * C + vx * g + tx * slope, ny = uy * C + vy * g + ty * slope, nz = uz * C + vz * g + tz * slope, m = 1 / Math.hypot(nx, ny, nz); this.v(c[0] + (ux * C + vx * S) * c[3], c[1] + (uy * C + vy * S) * c[3], c[2] + (uz * C + vz * S) * c[3], nx * m, ny * m, nz * m, j / sides * c[3] * 6 * uk, len * uk, o[0], o[1], o[2], l); }
      if (i) for (let j = 0; j < sides; j++) { const a = s0 + (i - 1) * w + j, b = a + w; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
      if (tip && i == N - 1) { q(1, o); const e = this.v(c[0] + tx * c[3] * .7, c[1] + ty * c[3] * .7, c[2] + tz * c[3] * .7, tx, ty, tz, 0, (len + c[3]) * uk, o[0], o[1], o[2], l), a = s0 + i * w; for (let j = 0; j < sides; j++) this.i.push(a + j, a + j + 1, e); }
    }
  }
  // a lumpy ball out of the mesh kit
  blob(sub, at, r, l, f, uk = 1) {
    const B = ball({ sub, disp: f && f.d }), P = B.p, s = this.count, N = new Float32Array(P.length);
    for (let k = 0; k < B.i.length; k += 3) { const a = B.i[k] * 3, b = B.i[k + 1] * 3, c = B.i[k + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], q = P[c] - P[a], e = P[c + 1] - P[a + 1], t = P[c + 2] - P[a + 2], nx = y * t - z * e, ny = z * q - x * t, nz = x * e - y * q; for (const m of [a, b, c]) { N[m] += nx; N[m + 1] += ny; N[m + 2] += nz; } this.i.push(B.i[k] + s, B.i[k + 1] + s, B.i[k + 2] + s); }
    const R = typeof r == 'number' ? [r, r, r] : r;
    for (let k = 0; k < P.length; k += 3) { let nx = N[k] / R[0], ny = N[k + 1] / R[1], nz = N[k + 2] / R[2]; const m = 1 / (Math.hypot(nx, ny, nz) || 1), y = P[k + 1], e = f && f.q ? f.q(P[k], y, P[k + 2]) : [cl(y * .5 + .5, 0, 1), .55 + .45 * smooth(-.6, .5, y), 0];
      const g = uk / Math.sqrt(1 + Math.max(-.6, y / Math.hypot(P[k], y, P[k + 2]))) * 1.41; this.v(at[0] + P[k] * R[0], at[1] + y * R[1], at[2] + P[k + 2] * R[2], nx * m, ny * m, nz * m, P[k] * R[0] * g, P[k + 2] * R[2] * g, e[0], e[1], e[2], l); }
  }
  // the cheapest round thing: eight triangles, shaded as a ball
  bud(_, at, r, l, f, uk = 1) { const s = this.count; for (const [x, y, z] of [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) { const e = f.q(x, y, z); this.v(at[0] + x * r, at[1] + y * r, at[2] + z * r, x, y, z, x * r * uk + y * r, z * r * uk + y * r, e[0], e[1], e[2], l); } for (let j = 0; j < 4; j++) { const a = s + j, b = s + (j + 1) % 4; this.i.push(s + 4, b, a, s + 5, a, b); } }
  // a bunch of polyps: m flat pictures that cross each other, shaded as one ball. d = way it faces
  puff(c, d, r, m, bend, t, ph) {
    const a = Math.abs(d[1]) < .8 ? nr(-d[2], 0, d[0]) : nr(1, -d[0] / d[1], 0), b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
    for (let i = 0; i < m; i++) { // the first faces outwards, the others stand on it
      const h = ph + i * 1.57, C = Math.cos(h), S = Math.sin(h), e = [0, 1, 2].map((j) => a[j] * C + b[j] * S), f = [0, 1, 2].map((j) => i ? d[j] : b[j] * C - a[j] * S), up = i ? .25 : .45, v0 = this.count;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 1, 2].map((j) => (e[j] * x + f[j] * y) * r + d[j] * r * up), n = nr(p[0] * .7 + d[0] * r, p[1] * .7 + d[1] * r, p[2] * .7 + d[2] * r); this.v(c[0] + p[0], c[1] + p[1], c[2] + p[2], n[0], n[1], n[2], x * .5 + .5, y * .5 + .5, t, i && y < 0 ? .55 : 1, bend, L.polyp); }
      this.i.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    }
  }
  // a cup of tentacles, every other one shorter, round a mouth
  crown(c, d, r, m, ph, bend, lift) {
    const a = Math.abs(d[1]) < .8 ? nr(-d[2], 0, d[0]) : nr(1, -d[0] / d[1], 0), b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], v0 = this.v(...c, ...d, 0, 0, .35, .6, bend * .5, L.skin);
    for (let j = 0; j < m; j++) { const h = ph + j / m * TAU, C = Math.cos(h), S = Math.sin(h), o = m > 5 && j & 1, q = r * (o ? .42 : 1), g = o ? 0 : lift, e = [0, 1, 2].map((i) => a[i] * C + b[i] * S); this.v(c[0] + e[0] * q + d[0] * g, c[1] + e[1] * q + d[1] * g, c[2] + e[2] * q + d[2] * g, ...nr(d[0] + e[0] * .3, d[1] + e[1] * .3, d[2] + e[2] * .3), C, S, 1, o ? .7 : 1, bend, L.skin); this.i.push(v0, v0 + 1 + (j + 1) % m, v0 + 1 + j); }
  }
  done() { return { n: this.count, p: new Float32Array(this.p), nn: new Float32Array(this.n), u: new Float32Array(this.u), t: new Float32Array(this.t), a: new Float32Array(this.a), b: new Float32Array(this.b), l: new Uint8Array(this.l), i: new Uint32Array(this.i) }; }
}
const L = { rock: 8, brain: 0, cells: 1, pores: 2, fan: 3, feather: 4, mantle: 5, sponge: 6, skin: 7, polyp: 9 }; // layers of the pattern texture
const nr = (a, b, c) => { const l = 1 / (Math.hypot(a, b, c) || 1); return [a * l, b * l, c * l]; };

const P = {
  // Acropora thicket: every branch forks at 40 to 60 degrees and turns up towards the light; growing tips are pale because they hold few algae yet
  staghorn(R, k) {
    const s = new Soup(), top = .42, sides = [4, 3, 3][k], stems = [10, 9, 8][k], lv = [3, 3, 2][k], fat = [1.2, 1.5, 2.3][k];
    const grow = (x, y, z, dx, dy, dz, len, r, lvl) => {
      const e = R() < .5 ? 1 : -1, bx = -dz * e * .18 * len, bz = dx * e * .18 * len, ex = x + dx * len, ey = y + dy * len, ez = z + dz * len, last = lvl + 1 >= lv, r1 = r * (last ? .55 : .86);
      const f = (y) => .28 + .72 * smooth(-.02, top * .72, y) , pts = last && !k ? [[x, y, z, r], [x + dx * len * .55 + bx, y + dy * len * .55, z + dz * len * .55 + bz, r * .9], [x + dx * len * .92 + bx * .4, y + dy * len * .92, z + dz * len * .92 + bz * .4, r * .7]] : [[x, y, z, r], [ex, ey, ez, r1]];
      s.tube(pts, sides, L.pores, (q, o) => { o[0] = last ? .25 + .75 * smooth(.35, 1, q) : .25 * lvl / lv; o[1] = f(y + dy * len * q); o[2] = 0; }, last);
      if (last) return; const c = 2 + (R() < (k < 1 ? .75 : .2) ? 1 : 0), ph = R() * TAU;
      for (let i = 0; i < c; i++) { const a = ph + i / c * TAU + (R() - .5) * .9, t = .55 + .35 * R(); let vx = dx * .9 + Math.cos(a) * t, vy = Math.max(dy, .1) * .75 + .42, vz = dz * .9 + Math.sin(a) * t; const n = nr(vx, vy, vz), q = i ? .5 + .5 * R() : 1; grow(x + dx * len * q, y + dy * len * q, z + dz * len * q, n[0], n[1], n[2], len * (.72 + .4 * R()), r1, lvl + 1); }
    };
    for (let i = 0; i < stems; i++) { const a = i / stems * TAU + R() * .6, q = i ? .3 + .35 * R() : 0, n = nr(Math.cos(a) * (.2 + q * 1.7), 1, Math.sin(a) * (.2 + q * 1.7)); grow(Math.cos(a) * q * .3, -.05, Math.sin(a) * q * .3, n[0], n[1], n[2], (.15 + .06 * R()) * (lv < 3 ? 1.5 : 1.12), .0135 * fat, 0); }
    return s.done();
  },
  // Acropora hyacinthus: a thin table on a short stalk, its top one lawn of upright twigs. Radius 1
  table(R, k) {
    const s = new Soup(), ph = R() * 9, na = [40, 28, 20][k], out = (a) => 1 + .10 * Math.sin(a * 3 + ph) + .06 * Math.sin(a * 5 + ph * 2) + .05 * Math.sin(a * 8 + ph * 3), tilt = .06, up = (x, z, r) => .42 + .085 * r * r + .02 * Math.sin(x * 5 + ph) * Math.cos(z * 4) + tilt * x;
    s.sheet([4, 3, 2][k], na, L.pores, -1, (u, v, o) => { const a = v * TAU, r = Math.pow(u, .8) * out(a), x = Math.cos(a) * r, z = Math.sin(a) * r; o[0] = x; o[1] = up(x, z, r); o[2] = z; o[3] = x; o[4] = z; o[5] = .22 + .18 * n3(x * 4 + ph, 2, z * 4) + .75 * smooth(.80, 1.02, u); o[6] = k < 2 ? .58 + .34 * u : .85; }, true);
    s.sheet([4, 3, 2][k], na, L.skin, 1, (u, v, o) => { const a = v * TAU, w = Math.sin(a * na / 4), r = mix(.10, 1, Math.pow(u, 1.25)) * mix(1, out(a), u), x = Math.cos(a) * r, z = Math.sin(a) * r, h = mix(-.12, up(x, z, r) - .035 * (1 - u * .8), Math.pow(cl(u * 3, 0, 1), .7)); o[0] = x; o[1] = h - .03 * w * Math.sin(u * 3); o[2] = z; o[3] = x * 2; o[4] = z * 2; o[5] = .35 + .2 * w + .45 * smooth(.55, 1, u); o[6] = .62 + .16 * w + .2 * u; }, true);
    // twigs in a sunflower pattern, the outermost ones lean out
    const n = [420, 130, 0][k], h = [.036, .046, 0][k];
    for (let i = 0; i < n; i++) {
      const q = Math.sqrt((i + .5) / n), a = i * 2.39996 + (R() - .5) * .2, rr = q * out(a) * .995, x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = up(x, z, rr) - .006, l = smooth(.72, 1, q) * 1.5, hh = h * (.7 + .6 * R()), w = [.017, .026][k], d = nr(Math.cos(a) * l + (R() - .5) * .5, 1, Math.sin(a) * l + (R() - .5) * .5), t = .3 + .5 * smooth(.6, 1, q), s0 = s.count;
      for (let j = 0; j < 3; j++) { const b = a + j / 3 * TAU, cx = Math.cos(b), cz = Math.sin(b), m = nr(cx + d[0] * .6, .55, cz + d[2] * .6); s.v(x + cx * w, y, z + cz * w, m[0], m[1], m[2], x + cx * .012, z + cz * .012, t * .6, .62, 0, L.pores); }
      s.v(x + d[0] * hh, y + d[1] * hh, z + d[2] * hh, d[0], d[1], d[2], x + .02, z, .85, 1, 0, L.pores); for (let j = 0; j < 3; j++) s.i.push(s0 + (j + 1) % 3, s0 + j, s0 + 3);
    }
    return s.done();
  },
  // heads: brain corals and honeycomb corals, radius about 1
  dome(R, k, layer = L.brain, lump = .13, tall = .66) {
    const s = new Soup(), a = R() * 40, na = [26, 16, 10][k], nu = [10, 6, 4][k];
    s.sheet(nu, na, layer, -1, (u, v, o) => { const q = v * TAU, e = u * 1.95, sn = Math.sin(e), cs = Math.cos(e), x = Math.cos(q) * sn, z = Math.sin(q) * sn, f = 1 + lump * (1.3 * n3(x * 1.5 + a, cs * 1.5, z * 1.5) + .7 * n3(x * 3.1 + a, cs * 3.1, z * 3.1)); o[0] = x * f; o[1] = cs * f * tall + .12; o[2] = z * f; const g = Math.sin(e * .5) * 1.42; o[3] = Math.cos(q) * g; o[4] = Math.sin(q) * g; o[5] = .5 + .5 * cs; o[6] = mix(1, .4, smooth(.55, 1, u)); }, true);
    return s.done();
  },
  // massive Porites: many swellings grown into one head like a heap of cushions, a dark crease between them, its foot running straight down into the rock. Radius 1
  porites(R, k, hero = false) {
    const s = new Soup(), a = R() * 50, c = [], m = hero ? 34 : 20, base = (e, q) => { const t = Math.max(0, e - 1.45), h = Math.min(e, 1.45), n = Math.sin(h) * (1 + .30 * t); return [Math.cos(q) * n, Math.cos(h) * .84 - t * .95, Math.sin(q) * n]; };
    for (let i = 0; i < m; i++) { const f = (i + .5) / m, e = f < .62 ? Math.acos(1 - f / .62 * .9) : 1.45 + (f - .62) / .38 * .8; c.push([...base(e, i * 2.4 + a + (R() - .5) * .8), (hero ? .8 : 1) * (.8 + .45 * R())]); }
    s.sheet(hero ? [26, 13][k] : [11, 7, 4][k], hero ? [54, 26][k] : [22, 13, 8][k], L.pores, -1, (u, v, o) => {
      const e = u * 2.35, [x, y, z] = base(e, v * TAU); let d = 9, d2 = 9; for (const b of c) { const h = Math.hypot(x - b[0], y - b[1], z - b[2]) / b[3]; if (h < d) { d2 = d; d = h; } else if (h < d2) d2 = h; }
      const g = 1 - Math.exp(-4.5 * (d2 - d)), n = n3(x * 1.5 + a, y * 1.5, z * 1.5), f = .92 + .10 * g * Math.sqrt(Math.max(0, 1 - .5 * d * d)) + .12 * n, fy = y > 0 ? f : 1; o[0] = x * f; o[1] = y * fy + .02; o[2] = z * f; o[3] = x; o[4] = z;
      o[5] = cl(.10 + .5 * g + .34 * smooth(-.4, .9, y) + .3 * n3(x * 2.6 + a, y * 2.6 + 9, z * 2.6), 0, 1); o[6] = mix(.45, 1, smooth(0, .75, g)) * (.6 + .4 * smooth(-.8, .1, y)); }, true);
    return s.done();
  },
  // leafy plates in whorls (Turbinaria, Montipora): each leaf opens outwards and up, pale at its growing rim. Radius about .5
  plates(R, k) {
    const s = new Soup(), n = [8, 6, 4][k], nu = [3, 2, 2][k], nv = [15, 9, 5][k];
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), a0 = i * 2.4 + R() * .5, span = 2.5 - .5 * f, r1 = mix(.56, .26, f) * (.9 + .25 * R()), lift = mix(.16, .34, f), h0 = mix(-.02, .10, f), ph = R() * 9;
      const g = (u, v, o, y) => { const w = (v - .5) * 2, a = a0 + w * span * .5, r = mix(.03, r1 * (1 - .42 * w * w * w * w + .04 * Math.sin(w * 8 + ph)), u), rim = u * u * (.030 * Math.sin(w * 5 + ph) + .012 * Math.sin(w * 9 + ph)); o[0] = Math.cos(a) * r; o[2] = Math.sin(a) * r; o[1] = h0 + lift * Math.pow(u, 1.25) + rim + y; o[3] = o[0]; o[4] = o[2]; o[5] = smooth(.72, 1, u); };
      s.sheet(nu, nv, L.pores, -1, (u, v, o) => { g(u, v, o, .009 * (1 - u)); o[6] = mix(.35, 1, u); });
      s.sheet(nu, nv, L.skin, 1, (u, v, o) => { g(u, v, o, -.014 * (1 - u * .9)); o[5] = .15 + .75 * smooth(.6, 1, u); o[6] = mix(.4, .85, u); });
    }
    return s.done();
  },
  // cauliflower coral (Pocillopora): many short flattened branches with warts, packed into a dome. Radius about .2
  bush(R, k) {
    const s = new Soup(), n = [38, 15, 8][k];
    for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * .94, r = Math.sqrt(1 - y * y), a = i * 2.4 + (R() - .5) * .7, d = nr(Math.cos(a) * r + (R() - .5) * .16, y + .10, Math.sin(a) * r + (R() - .5) * .16), l = .155 + .055 * R(), w = [.0185, .027, .046][k] * (.8 + .45 * R()), e = (R() - .5) * .03;
      s.tube(k < 1 ? [[d[0] * .05, -.01, d[2] * .05, .009], [d[0] * l * .68 + e, d[1] * l * .68, d[2] * l * .68 - e, w * .95], [d[0] * l * .95, d[1] * l * .95, d[2] * l * .95, w * 1.08]] : k < 2 ? [[0, 0, 0, .012], [d[0] * l * .62 + e, d[1] * l * .62, d[2] * l * .62 - e, w * .9], [d[0] * l * .90, d[1] * l * .90, d[2] * l * .90, w]] : [[0, 0, 0, .012], [d[0] * l * .82, d[1] * l * .82, d[2] * l * .82, w]], [5, 4, 3][k], L.pores, (q, o) => { o[0] = smooth(.45, 1, q); o[1] = .26 + .74 * smooth(.35, .95, q); o[2] = 0; }, true, 1, 1.45); }
    return s.done();
  },
  // digitate Acropora (humilis and millepora groups): upright tapered fingers, pale or neon at the growing tips, rising close together out of one low
  // crust with a pale growing rim. Radius about .24
  finger(R, k) {
    const s = new Soup(), n = [46, 22, 12][k], ph = R() * 9, wide = (a) => 1 + .14 * Math.sin(a * 3 + ph), top = (x, z, q) => .042 * (1 - q * q) - .012 + .016 * n3(x * 13 + ph, 4, z * 13), rg = [[0, .36, .68, .92, 1.10, 1.13], [0, .62, 1.08, 1.13], [0, 1.0, 1.13]][k];
    s.sheet(rg.length - 1, [14, 9, 6][k], L.pores, -1, (u, v, o) => { const m = Math.round(u * (rg.length - 1)), q = rg[m], a = v * TAU, rr = q * .2 * wide(a), x = Math.cos(a) * rr, z = Math.sin(a) * rr; o[0] = x; o[1] = m == rg.length - 1 ? -.12 : top(x, z, Math.min(q, 1)) - .010 * smooth(.95, 1.1, q); o[2] = z; o[3] = x; o[4] = z; const foot = m == rg.length - 1; o[5] = foot ? .02 : .06 + .40 * smooth(.85, 1.1, q); o[6] = foot ? .3 : .42 + .45 * smooth(.6, 1.1, q); }, true);
    for (let i = 0; i < n; i++) { const q = Math.sqrt((i + .4) / n) * 1.07, low = smooth(.94, 1.07, q), a = i * 2.39996 + (R() - .5) * .35, rr = q * .2 * wide(a), x = Math.cos(a) * rr, z = Math.sin(a) * rr, d = nr(Math.cos(a) * q * .95 + (R() - .5) * .3, 1 - .35 * q * q - .25 * low, Math.sin(a) * q * .95 + (R() - .5) * .3), l = .030 + (.108 - .035 * q) * (.75 + .5 * R()), w = [.0178, .024, .035][k] * (.85 + .3 * R()), y = top(x, z, Math.min(q, 1)) - .014 - .034 * low;
      s.tube(k ? [[x, y, z, w * 1.55], [x + d[0] * l * .86, y + d[1] * l * .86, z + d[2] * l * .86, w * .74]] : [[x, y, z, w * 1.65], [x + d[0] * l * .42, y + d[1] * l * .42, z + d[2] * l * .42, w * 1.06], [x + d[0] * l * .9, y + d[1] * l * .9, z + d[2] * l * .9, w * .68]], [4, 3, 3][k], L.pores, (t, o) => { o[0] = .10 + .9 * smooth(.35, 1, t); o[1] = .36 + .64 * smooth(0, .7, t); o[2] = 0; }, true); }
    return s.done();
  },
  // barrel sponge: a fluted vase with a dark cavity. Height 1, radius .42
  barrel(R, k) {
    const s = new Soup(), na = [44, 28, 14][k], ph = R() * 9, rad = (h) => .27 + .17 * Math.sin(Math.min(1, h * 1.12) * 2.25), rib = (a, h) => 1 + (.10 * (1 - 1.7 * Math.abs(Math.sin(a * 5.5 + Math.sin(h * 4 + ph) * .3))) + .04 * Math.sin(a * 3 + ph + h * 3)) * smooth(0, .3, h);
    s.sheet([7, 5, 3][k], na, L.skin, 1, (u, v, o) => { const a = v * TAU, h = u, r = rad(h) * rib(a, h) * (1 - .06 * smooth(.93, 1, u)); o[0] = Math.cos(a) * r; o[1] = h - .06 + .03 * Math.sin(a * 2 + ph) * u; o[2] = Math.sin(a) * r; o[3] = v * 2; o[4] = h; o[5] = cl(.45 + (rib(a, h) - 1) * 5, 0, 1) * .8 + .2 * u; o[6] = mix(.6, 1, smooth(0, .4, u)) * cl(.85 + (rib(a, h) - 1) * 2.5, .5, 1); }, true);
    s.sheet([5, 4, 2][k], na, L.sponge, 1, (u, v, o) => { const a = v * TAU, q = 1 - u, r = mix(rad(1) * rib(a, 1) * .94, .1, Math.pow(u, 1.4)); o[0] = Math.cos(a) * r; o[1] = .94 - u * .62 + .03 * Math.sin(a * 2 + ph) * q; o[2] = Math.sin(a) * r; o[3] = v * 2; o[4] = u * .6; o[5] = .5 * q; o[6] = mix(.75, .06, smooth(0, .7, u)); }, true);
    return s.done();
  },
  // tube sponges: a cluster of open pipes. Height about .5
  tubes(R, k) {
    const s = new Soup(), n = [6, 5, 4][k], na = [9, 6, 4][k];
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R(), q = i ? .06 + .05 * R() : 0, h = (.5 - .28 * i / n) * (.85 + .3 * R()), lx = Math.cos(a) * (.05 + .22 * R()), lz = Math.sin(a) * (.05 + .22 * R()), r = .030 + .012 * R(), w = R() * 9, ax = (t) => Math.cos(a) * q + lx * t * t, az = (t) => Math.sin(a) * q + lz * t * t;
      s.sheet([7, 4, 2][k], na, L.sponge, 1, (u, v, o) => { const e = v * TAU, m = r * (.8 + .35 * u + .10 * Math.sin(u * 11 + w) + (k ? 0 : .16 * n3(Math.cos(e) * 1.4 + w, u * 7, Math.sin(e) * 1.4))) * (1 - .22 * smooth(.9, 1, u)); o[0] = ax(u) + Math.cos(e) * m; o[1] = h * u - .03; o[2] = az(u) + Math.sin(e) * m; o[3] = v * .5; o[4] = u * h * 2; o[5] = smooth(.55, 1, u); o[6] = mix(.4, 1, smooth(0, .5, u)); }, true);
      if (k < 2) s.sheet(3, na, L.sponge, 1, (u, v, o) => { const e = v * TAU, m = r * (1.15 + .10 * Math.sin(11 + w)) * mix(.80, .5, smooth(0, .5, u)); const t = 1 - u * .5; o[0] = ax(t) + Math.cos(e) * m; o[1] = h * t - .03; o[2] = az(t) + Math.sin(e) * m; o[3] = v * .5; o[4] = u * .3; o[5] = .55 * (1 - u) * (1 - u); o[6] = mix(.6, .03, smooth(0, .5, u)); }, true);
    }
    return s.done();
  },
  // giant clam: two fluted valves, hinge down, their scalloped lips interlocking; between them one mantle, waved, with a dark slot to breathe in
  // by and a raised pipe to breathe out by. Length 1 along x, opens along +y
  clam(R, k) {
    const s = new Soup(), nf = 5, nx = [36, 20, 12][k], ny = [9, 3, 2][k], gape = .18, A = [0, 0, 0], B = [0, 0, 0];
    // valve m (1 or -1) at x = -.5 .. .5 along and t = 0 hinge .. 1 lip: the folds grow towards the lip, a rib of one valve meets a groove of the other
    const at = (x, t, m, o, inn, step = 0) => { const w = Math.sqrt(Math.max(0, 1 - (2 * x) ** 2 * .98)), fold = Math.cos(x * TAU * nf * .5), f = fold * m, H = .50 * Math.pow(w, .55), b = Math.sin(t * Math.PI * .5), y = H * (1 - Math.cos(t * Math.PI * .56)) / 1.2 * (1 + .13 * f * t), out = .26 * w * Math.sin(Math.min(1, t * 1.06) * 2.0); o[0] = x * (.55 + .45 * b); o[1] = y - .05; o[2] = m * (gape * .5 * t * w + out * (1 + .12 * f * t) + step * w * (.6 + .4 * f) - inn * w) + .058 * fold * t * w; return w; };
    for (const m of [1, -1]) {
      // growth steps stand off the ribs like roof tiles
      s.sheet(ny, nx, L.skin, -m, (u, v, o) => { const x = (v - .5) * .998, i = Math.round(u * ny), f = Math.cos(x * TAU * nf * .5) * m; at(x, k ? u : i & 1 ? u + .035 : u - (u && u < 1 ? .035 : 0), m, o, 0, !k && i & 1 && i < ny ? .040 : 0); o[3] = v * 2.2; o[4] = u * .9; o[5] = .40 + .30 * f * u + .5 * smooth(.85, 1, u); o[6] = mix(.45, 1, u) * (.76 + .24 * f) * (k || i & 1 || i == ny ? 1 : .55); });
      s.sheet(2, nx, L.skin, -m, (u, v, o) => { const x = (v - .5) * .998; at(x, 1 - u * .4, m, o, .020 * (u > 0 ? 1 : .6)); o[3] = v * 2; o[4] = 1 - u; o[5] = 1.0; o[6] = mix(1, .35, u); });
    }
    // the mantle: slung from lip to lip a little below them, thick cushions along both sides, a furrow in the middle
    const nu = [12, 6, 4][k], hull = (x, u, o) => {
      const w = at(x, 1, 1, A, .035); at(x, 1, -1, B, .035); const q = 2 * u - 1, p = Math.abs(q), m = q < 0 ? -1 : 1, g = (p - .58) / .30;
      o[0] = x; o[2] = mix(B[2], A[2], u); o[1] = mix(B[1], A[1], u) - .085 * w + w * (.062 * Math.exp(-g * g) - .040 * Math.exp(-q * q * 26) + .020 * Math.sin(x * TAU * 7 + m * 1.4) * p * p * p + .012 * Math.sin(x * TAU * 4.3 + q * 5)); return p; };
    s.sheet(nu, nx, L.mantle, 1, (u, v, o) => { const p = hull((v - .5) * .94, u, o); o[3] = v * 3; o[4] = u; o[5] = 2; o[6] = mix(.22, 1, smooth(.02, .5, p)) * mix(1, .55, smooth(.8, 1, p)); });
    if (k < 2) for (const [x0, rx, rz, h, hole] of [[.10, .165, .060, .052, .74], [-.22, .060, .056, .120, .64]]) { // the slot, the pipe: a lip, then darkness
      const o0 = [0, 0, 0], na = k ? 8 : 14; hull(x0, .5, o0); for (let part = 0; part < 2; part++) s.sheet(2, na, part ? L.skin : L.mantle, -1, (u, v, o) => { const a = v * TAU, i = Math.round(u * 2), r = part ? [hole, hole * .7, 0][i] : [1.5, 1.1, hole][i], y = part ? [h + .004, h - .03, h - .035][i] : [-.02, h * .8, h + .006][i], x = x0 + Math.cos(a) * rx * r; hull(x, .5, o); o[1] = mix(o[1], o0[1], .5) + y; o[0] = x; o[2] += Math.sin(a) * rz * r; o[3] = v; o[4] = r * .3; o[5] = part ? -.7 : 2; o[6] = part ? .1 : [.4, .9, 1][i]; }, true); }
    return s.done();
  },
  // magnificent anemone: column, disc and a crowd of blunt tentacles that hang in the water. Disc radius 1 (scaled to the real size)
  anemone(R, k) {
    const s = new Soup(), r0 = .25, te = FORMS.anemone.tentacle * 1.2, n = [140, 74, 34][k], na = [16, 10, 8][k];
    s.sheet(2, na, L.skin, 1, (u, v, o) => { const a = v * TAU, r = r0 * (.62 + .38 * smooth(.2, 1, u) + .03 * Math.sin(a * 5) * u); o[0] = Math.cos(a) * r; o[1] = -.14 + .24 * u; o[2] = Math.sin(a) * r; o[3] = v * 2; o[4] = u * .3; o[5] = 0; o[6] = mix(.35, .9, u); o[7] = 0; }, true);
    s.sheet(3, na, L.skin, -1, (u, v, o) => { const a = v * TAU, r = r0 * u * (1 + .03 * Math.sin(a * 5) * u); o[0] = Math.cos(a) * r; o[1] = .10 + .025 * Math.sin(u * 3) - .02 * (1 - u); o[2] = Math.sin(a) * r; o[3] = o[0]; o[4] = o[2]; o[5] = .2; o[6] = .45; }, true);
    for (let i = 0; i < n; i++) { // every tentacle bends its own way under its weight and ends in a rounded, slightly swollen tip
      const q = Math.sqrt((i + 1.5) / (n + 1)), a = i * 2.39996 + (R() - .5) * .3, x = Math.cos(a) * q * r0, z = Math.sin(a) * q * r0, out = q * q * 1.15, d = nr(Math.cos(a) * out + (R() - .5) * .7, 1.05 - .75 * q * q * q, Math.sin(a) * out + (R() - .5) * .7), l = te * (.95 + .55 * R()) * (1 + .30 * q), w = [.0068, .0092, .014][k], y = .10 + .02 * Math.sin(q * 3), b = R() * TAU, c = Math.cos(b) * .022, e = Math.sin(b) * .022;
      const pt = (t, r) => [x + d[0] * l * t + c * t * t, y + d[1] * l * t - .035 * (.3 + q) * t * t, z + d[2] * l * t + e * t * t, r];
      s.tube(k > 1 ? [pt(0, w), pt(.93, w * 1.25)] : k ? [pt(0, w), pt(.55, w), pt(.93, w * 1.25)] : [pt(0, w * 1.1), pt(.42, w * .95), pt(.80, w * 1.15), pt(.95, w * 1.05)], [5, 4, 3][k], L.skin, (t, o) => { o[0] = .12 + .45 * smooth(.1, .8, t) + .43 * smooth(.80, .92, t); o[1] = .38 + .62 * smooth(0, .75, t); o[2] = l * t; });
    }
    return s.done();
  },
  // toadstool leather coral (Sarcophyton): a bare wrinkled stalk, a cap folded like a cloth over the hand, and all over its top long-stemmed polyps. Cap radius about .25
  leather(R, k) {
    const s = new Soup(), na = [44, 24, 12][k], ph = R() * 9, fr = (a) => Math.sin(a * 3 + ph) * .55 + Math.sin(a * 5 + ph * 2) * .45 + .25 * Math.sin(a * 9 + ph * 3), rim = (a, u) => 1 + u * u * (.10 * Math.sin(a * 3 + ph * 2 + 1.2) + .07 * Math.sin(a * 5 + ph));
    const top = (a, u) => { const r = .27 * Math.sin(Math.min(1, u * 1.02) * 1.57) * rim(a, u); return [Math.cos(a) * r, .17 + .02 * (1 - u * u) + .105 * u * u * u * fr(a) - .035 * smooth(.8, 1, u), Math.sin(a) * r]; };
    s.sheet([5, 3, 2][k], na, L.skin, 1, (u, v, o) => { const a = v * TAU, r = (mix(.105, .075, Math.sin(u * 2.4)) + .05 * Math.pow(u, 5)) * (1 + .07 * Math.sin(a * 7 + ph) * (1 - u)); o[0] = Math.cos(a) * r; o[1] = -.06 + u * .2; o[2] = Math.sin(a) * r; o[3] = v; o[4] = u * .3; o[5] = .1 + .2 * u; o[6] = mix(.8, .5, u); o[7] = .03 * u; }, true);
    s.sheet([4, 3, 2][k], na, L.skin, 1, (u, v, o) => { const a = v * TAU, p = top(a, 1), f = Math.pow(u, .8), r0 = .11; o[0] = mix(Math.cos(a) * r0, p[0], f); o[1] = mix(.13, p[1], u * u * .6 + .4 * u) - .018 * Math.sin(u * 3.14); o[2] = mix(Math.sin(a) * r0, p[2], f); o[3] = v * 2; o[4] = u * .4; o[5] = .15 + .3 * u; o[6] = .55 + .3 * u; o[7] = .03 + .05 * u; }, true);
    s.sheet([8, 5, 3][k], na, L.pores, -1, (u, v, o) => { const a = v * TAU, p = top(a, u); o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; o[3] = o[0]; o[4] = o[2]; o[5] = .25 + .25 * u + .3 * smooth(.9, 1, u); o[6] = .72 + .28 * cl(fr(a) * u + .4, 0, 1); o[7] = .03 + .05 * u; }, true);
    const n = [180, 80, 0][k], w = [.0052, .0084, 0][k]; // the polyps: thin stems, a pale head
    for (let i = 0; i < n; i++) { const u = Math.sqrt((i + .5) / n) * .97, a = i * 2.39996 + (R() - .5) * .2, p = top(a, u), h = .017 + .017 * R(), d = nr(Math.cos(a) * u * .7 + (R() - .5) * .8, 1, Math.sin(a) * u * .7 + (R() - .5) * .8), s0 = s.count, b = .03 + .05 * u, f = 2.2;
      for (let j = 0; j < 3; j++) { const e = a + j / 3 * TAU, cx = Math.cos(e), cz = Math.sin(e); s.v(p[0] + d[0] * h + cx * w * f, p[1] + d[1] * h, p[2] + d[2] * h + cz * w * f, cx * .5 + d[0], .8, cz * .5 + d[2], i * .37, j * .3, 1.0, 1, b + .02, L.skin); }
      s.v(p[0], p[1] - .004, p[2], d[0], d[1], d[2], i * .37, 0, .35, .6, b, L.skin); s.i.push(s0, s0 + 1, s0 + 2, s0, s0 + 1, s0 + 3, s0 + 1, s0 + 2, s0 + 3, s0 + 2, s0, s0 + 3); }
    return s.done();
  },
  // tree soft coral (Dendronephthya): swollen glassy trunk with the white needles of its skeleton showing, and bunches of coloured polyps like small clouds. Height about .4
  tree(R, k) {
    const s = new Soup(), n = [13, 9, 5][k], balls = [3, 2, 1][k];
    s.tube([[0, -.03, 0, .036], [.008, .06, .004, .034], [-.006, .15, .003, .028], [.004, .25, 0, .021], [.006, .34, .004, .010]], [9, 6, 4][k], L.skin, (q, o) => { o[0] = .1; o[1] = mix(.6, 1, q); o[2] = .33 * q; });
    for (let i = 0; i < n; i++) {
      const f = (i + .5) / n, a = i * 2.4 + R() * .5, y = .06 + .28 * f, l = (.165 - .10 * f) * (.75 + .45 * R()), ex = Math.cos(a) * l, ez = Math.sin(a) * l, ey = y + .04 + .04 * R();
      if (k < 2) s.tube([[0, y, 0, .015], [ex * .6, y + .015, ez * .6, .011], [ex, ey, ez, .005]], k ? 3 : 5, L.skin, (q, o) => { o[0] = .12 + .3 * q; o[1] = .72; o[2] = y + l * q * .6; }, false);
      for (let j = 0; j < balls; j++) {
        const b = R() * TAU, q = j ? .034 + .012 * R() : 0, w = (j || k ? 1 : .6) * (.45 + .62 * R()), r = [.047, .058, .085][k] * (.8 + .45 * R()), cx = ex * w + Math.cos(b) * q, cy = mix(y, ey, w) + (R() - .35) * .035, cz = ez * w + Math.sin(b) * q;
        s.puff([cx, cy, cz], nr(cx + (R() - .5) * .06, (cy - .17) * .9 + .02, cz + (R() - .5) * .06), r, k ? k > 1 ? 1 : 2 : 3, y + l * .6, .62 + .38 * R(), R() * TAU);
      }
    }
    return s.done();
  },
  // sun corals (Tubastraea): cups the size of a thumb, crowded together where no sunlight reaches, each with a crown of golden tentacles. Cluster radius about .1
  sun(R, k) {
    const s = new Soup(), n = [15, 10, 5][k], m = [7, 5, 4][k];
    for (let i = 0; i < n; i++) { const q = Math.sqrt((i + .2) / n), a = i * 2.39996 + (R() - .5) * .5, x = Math.cos(a) * q * .085, z = Math.sin(a) * q * .085, d = nr(Math.cos(a) * q * .8, 1, Math.sin(a) * q * .8), h = (.045 + .035 * R()) * (1.15 - .35 * q), r = [.0125, .015, .024][k] * (.85 + .3 * R());
      s.tube([[x, -.02, z, r * .8], [x + d[0] * h, d[1] * h, z + d[2] * h, r]], m, L.sponge, (t, o) => { o[0] = .55 * t; o[1] = .35 + .65 * t; o[2] = 0; }, false);
      if (k < 2) s.crown([x + d[0] * h, d[1] * h, z + d[2] * h], d, r * 2.0, k ? 8 : 16, R() * 6, .02, r * .45); else s.crown([x + d[0] * h, d[1] * h, z + d[2] * h], d, r * 1.7, 4, 0, .02, .01);
    }
    return s.done();
  },
  // sea fan: one curved blade, its net comes from the pattern texture. Height 1, blade across the swell
  fan(R, k) {
    const s = new Soup(), n = [7, 5, 3][k], c = (R() - .5) * .3;
    s.sheet(n, n, L.fan, 1, (u, v, o) => { const x = (v - .5) * 1.15; o[0] = x; o[1] = u * 1.02 - .03; o[2] = c * x * x + .05 * Math.sin(u * 3 + c * 9) + .04 * Math.sin(x * 4 + u * 2); o[3] = .01 + .98 * v; o[4] = .02 + .96 * u; o[5] = .15 + .75 * u; o[6] = .8 + .2 * u; o[7] = .33 * u; });
    if (k < 2) s.tube([[0, -.06, 0, .022], [.004, .05, .01, .016], [0, .16, .02, .010]], 5, L.skin, (q, o) => { o[0] = 0; o[1] = .8; o[2] = .05 * q; });
    return s.done();
  },
  // whip corals: a loose stand of long unbranched stems. Height up to 1.6
  whip(R, k) {
    const s = new Soup(), n = [7, 6, 4][k], m = [9, 6, 3][k];
    for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), q = .05 + .14 * R(), h = .7 + .9 * R(), lx = (R() - .5) * .5, lz = (R() - .5) * .5, w = R() * 9, pts = []; for (let j = 0; j <= m; j++) { const t = j / m; pts.push([Math.cos(a) * q + lx * t * t + .03 * Math.sin(t * 5 + w), h * t - .03, Math.sin(a) * q + lz * t * t + .03 * Math.cos(t * 4 + w), [.0065, .009, .014][k] * (1 - .45 * t)]); } s.tube(pts, [4, 3, 3][k], L.cells, (t, o) => { o[0] = t; o[1] = .7 + .3 * t; o[2] = h * t * t * .55; }, true, 1); }
    return s.done();
  },
  // feather star: arms arching up and out from a small body, each a feather of side branches. Arm length 1
  feather(R, k) {
    const s = new Soup(), n = [FORMS.feather.arms, 22, 13][k], m = [6, 4, 3][k];
    s.blob(0, [0, .08, 0], [.14, .10, .14], L.skin);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + (R() - .5) * .3, f = (i % 5) / 4, out = .45 + .95 * f, l = .8 + .3 * R(), cx = Math.cos(a), cz = Math.sin(a), curl = .25 + .5 * R(), wd = [.075, .10, .15][k];
      const mid = (t) => { const r = .1 + l * (out * .75 * Math.sin(Math.min(t, 1) * 1.5)); return [r - .12 * curl * smooth(.75, 1, t), .1 + l * (.95 - .55 * f) * Math.sin(t * 1.65)]; };
      // two blades in a shallow V, so a feather is never seen edge-on
      for (const g of [1, -1]) s.sheet(m, 1, L.feather, g, (u, v, o) => { const c = mid(u), d = mid(Math.min(1, u + .02)), tx = d[0] - c[0], ty = d[1] - c[1], tl = Math.hypot(tx, ty) || 1, w = wd * v * (1 - .55 * u * u) * smooth(-.15, .12, u), sx = -cz * g * .82, sz = cx * g * .82, nx = -ty / tl, ny = tx / tl; o[0] = cx * c[0] + (sx + cx * nx * .5) * w; o[2] = cz * c[0] + (sz + cz * nx * .5) * w; o[1] = c[1] + ny * .5 * w; o[3] = v * .98 + .01; o[4] = u * l * 2.2; o[5] = u; o[6] = .45 + .55 * u; o[7] = u * u * l * .5; });
    }
    return s.done();
  },
  // blue sea star (Linckia): five round arms. Radius 1
  star(R, k) {
    const s = new Soup(), a0 = R() * 6; for (let i = 0; i < 5; i++) { const a = a0 + i / 5 * TAU + (R() - .5) * .25, b = (R() - .5) * .5, p = (t) => [Math.cos(a + b * t) * t, .02 + .12 * (1 - t), Math.sin(a + b * t) * t, mix(.17, .10, t)]; s.tube([p(0), p(.35), p(.7), p(.96)], k ? 5 : 8, L.pores, (q, o) => { o[0] = q; o[1] = 1; o[2] = 0; }, true, .4); } return s.done();
  },
  // Christmas tree worms (Spirobranchus): pairs of spiral crowns that sit in living Porites. Crowns 3 to 4 cm tall (estimate)
  worm(R, k) {
    const s = new Soup(); for (const m of [1, -1]) s.sheet(k ? 9 : 18, 1, L.skin, 1, (u, v, o) => { const a = u * TAU * 2.6 * m, r = mix(.62, .06, u) * v; o[0] = m * .55 + Math.cos(a) * r; o[2] = Math.sin(a) * r; o[1] = .15 + u * 1.25 + .16 * v; o[3] = v; o[4] = u * 5; o[5] = .35 + .65 * v; o[6] = .55 + .45 * v; o[7] = .02 * u; }); return s.done();
  }
};
P.comb = (R, k) => P.dome(R, k, L.cells, .15, .56);

// ---- species table for the scatter. pal = [foot, tip, third or pattern colour] as sRGB hex; r = usual size range (scale of the prototype);
// w = room it needs (radius at scale 1); up = grows up (1) or straight out of the rock (0); slope = range of the rock normal's y; tile = pattern repeats per metre;
// wp = the pattern is laid on in world space from the steepest side: no seams, no poles, no stretching
const hx = (h) => { const f = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return [f(h >> 16 & 255), f(h >> 8 & 255), f(h & 255)]; };
const rich = (h) => { const c = hx(h), l = c[0] * .3 + c[1] * .55 + c[2] * .15; return c.map((x) => cl(l + (x - l) * 1.16, 0, 1) * 1.08); }; // a touch more colour than the table says: the water takes some away
const K = {
  staghorn: { soft: 0, wp: 1, vars: 3, r: [.8, 1.35], w: .42, up: .8, slope: [.55, 1], tile: 4.2, pal: [[0x7a5228, 0xf0d8a4, 0xf6e7c4], [0x4a4a86, 0xa9b0dc, 0xd6ddf6], [0x6a6428, 0xd2c888, 0xeee6b8], [0x8a4a5c, 0xe8b4c2, 0xf8dce2], [0x5c4a30, 0x9fb6c8, 0xd2e0ea]] },
  table: { soft: 0, wp: 1, vars: 2, r: [.38, 1.0], w: .8, up: .9, slope: [.6, 1], tile: 4, pal: [[0x7a5c26, 0xd2b06a, 0xf2dda4], [0x7c4658, 0xd094a6, 0xf0c8d2], [0x4c6248, 0x9db890, 0xd4e4c4], [0x5c4c7e, 0xa898cc, 0xd8cdf0], [0x864a2a, 0xd69a68, 0xf6d2ac]] },
  brain: { soft: 0, sink: .28, vars: 2, r: [.24, .6], w: 1, up: .5, slope: [.35, 1], tile: 1 / (24 * FORMS.brain.pitch), form: 'dome', pal: [[0x5c3f22, 0x9c7644, 0x7fa06a], [0x6a5c28, 0xb49a50, 0x9cc49a], [0x74342a, 0xb86648, 0xd8b890], [0x4a5636, 0x86965c, 0xcfd6a0], [0x66304c, 0xa8607c, 0xe6bfa0]] },
  comb: { soft: 0, sink: .24, vars: 2, r: [.16, .42], w: 1, up: .4, slope: [.3, 1], tile: 3.8, pal: [[0x84501f, 0xcf9648, 0xe6cf96], [0x3f6048, 0x82a880, 0xd8dca4], [0x643658, 0xb07a9c, 0xecccd8], [0x8a5836, 0xd6a474, 0xbcd8b4], [0x7c2f30, 0xc06a58, 0xeabf9c]] },
  porites: { soft: 0, wp: 1, sink: .2, vars: 2, r: [.35, .95], w: 1, up: .8, slope: [.5, 1], tile: 5, pal: [[0x6e5230, 0xc8a878, 0xeedfc0], [0x584a72, 0xa294c4, 0xdcd4ee], [0x5a5434, 0xa09468, 0xdcd4b0], [0x745038, 0xc89a70, 0xf0dabc]] },
  plates: { soft: 0, wp: 1, vars: 3, r: [.55, 1.15], w: .5, up: .55, slope: [.1, .95], tile: 4.2, pal: [[0x84602a, 0xdcb468, 0xf6e0b0], [0x84402e, 0xdc9478, 0xf6c8b0], [0x54407e, 0xa894d0, 0xd8ccf0], [0x2e5238, 0x64925e, 0xb4cf92]] },
  bush: { soft: 0, wp: 1, vars: 3, r: [.7, 1.5], w: .2, up: .5, slope: [.2, 1], tile: 6.5, pal: [[0x86365a, 0xe092ae, 0xf8d0dc], [0x765426, 0xdcbc80, 0xf6e6c0], [0x5c6430, 0xb4b878, 0xe2e4b4], [0x5a3c82, 0xb490d8, 0xe4d0f4]] },
  finger: { soft: 0, wp: 1, vars: 3, r: [.7, 1.5], w: .24, up: .12, sink: .01, slope: [.35, 1], tile: 5.5, pal: [[0x3c5e44, 0x98bc94, 0xd6e8c8], [0x44467e, 0x98a4d6, 0xd0d8f2], [0x84522a, 0xe6bc88, 0xf8e6c8], [0x8c3c50, 0xe4a0a8, 0xf8d6d6], [0x625a2a, 0xd4cc84, 0xf2eec4], [0x5e3a7c, 0xc09cd6, 0xe8d4f2]] },
  barrel: { soft: 0, wp: 1, sink: .22, vars: 2, r: [.45, 1.05], w: .45, up: .9, slope: [.5, 1], tile: 6, pal: [[0x84404e, 0xd08c98, 0xf0c4c0], [0x865440, 0xd4a280, 0xf0d4b8]] },
  tubes: { soft: 0, vars: 2, r: [.7, 1.4], w: .2, up: .6, slope: [-.2, 1], tile: 3, pal: [[0xa87420, 0xeec458, 0xfae6a8], [0x5a3a88, 0xa888d4, 0xd8c8f0], [0x98401c, 0xe88848, 0xf8bc90]] },
  clam: { soft: 0, vars: 1, r: [.2, .3], w: .55, up: .6, slope: [.6, 1], tile: 2.4, pal: [[0x8a8270, 0xe6dfcc, 0x1c5cd0], [0x7c7460, 0xe0d8c4, 0x148a7a], [0x8a8270, 0xe6dfcc, 0x5a3cc8]] },
  star: { soft: 0, wp: 1, vars: 2, r: [.10, .14], w: 1, up: 0, slope: [.5, 1], tile: 14, pal: [[0x2a4eb0, 0x4a7cd8, 0x9cbcf0], [0x9c2a18, 0xdc5c38, 0xf8b088]] },
  // sheets that creep over the rock: vars[] = pattern layer of each colour set
  crust: { soft: 0, wp: 1, vars: 0, w: .8, up: 0, tile: 5.5, lay: [1, 1, 1, 1, 0, 0, 0, 1, 6, 6, 6, 6], pal: [[0x684222, 0xb08854, 0x9cbc84], [0x3c5234, 0x86a068, 0xdcd890], [0x5a3450, 0xa87498, 0xe8c4d4], [0x744228, 0xcc9068, 0xcfd0a0], [0x563226, 0xa46c50, 0xa6b884], [0x44502c, 0x98995c, 0xd6dca0], [0x483464, 0x8c78b8, 0xd8ccf0], [0x5a2620, 0xa85444, 0xe8c08c],
    [0xa83c10, 0xf0843c, 0xffb870], [0x8c1c30, 0xe04c58, 0xff9a90], [0xb07818, 0xf4c850, 0xffe89c], [0x5a3080, 0xa878d0, 0xd8b8f0]] }, // the last four are sponges, for the shade
  // button polyps in carpets: [ring of tentacles, mouth disc]
  mat: { soft: 1, vars: 0, w: .6, up: 0, tile: 0, tl: .5, pal: [[0x7cc890, 0xc46c34, 0], [0xe8c864, 0x4c8c68, 0], [0xe89058, 0x7c54a8, 0], [0xd8ecd8, 0x5490c0, 0], [0xe87888, 0x98d8b0, 0], [0xa4bc5c, 0xe8e0a4, 0]] },
  anemone: { soft: 1, vars: 2, r: [.8, 1.1], w: .3, up: .85, slope: [.6, 1], tile: 2, gloss: .5, tl: .75, pal: [[0x74408e, 0xf0dcaa, 0xffffff], [0xa83c44, 0xd2dca6, 0xffffff], [0x5e4e9e, 0xf2d0de, 0xffffff]] },
  leather: { soft: 1, vars: 3, r: [.7, 1.5], w: .27, up: .8, slope: [.45, 1], tile: 9, tl: .4, pal: [[0x6e4a1c, 0xf6dc9c, 0xf6f0c4], [0x3c5c2c, 0xccf4a4, 0xe8ffc8], [0x7c3a48, 0xe8b4a0, 0xffe0d4]] },
  tree: { soft: 1, vars: 3, r: [.6, 1.25], w: .18, up: .25, slope: [-1, .5], tile: 9, tl: .75, pal: [[0xf6d4d6, 0xd83c64, 0xf8a0b4], [0xf8dcc4, 0xe86c34, 0xf8b080], [0xe8d2f4, 0x9c4cc0, 0xd89ce4], [0xf8ecd0, 0xe8a838, 0xf8e09c]] },
  sun: { soft: 1, vars: 2, r: [.8, 1.6], w: .11, up: 0, slope: [-1, .3], tile: 9, tl: .4, pal: [[0xb8480c, 0xffc21c, 0xffe89a], [0x9c2c10, 0xff9a1c, 0xffd88a], [0x5c2016, 0xf6d848, 0xfff2b0]] },
  fan: { soft: 1, vars: 3, r: [.6, 1.35], w: .5, up: .75, slope: [-.3, .9], tile: 0, tl: .55, pal: [[0x5c3074, 0xa860c4, 0xd4a4e4], [0x84301e, 0xe46c44, 0xf8a888], [0x84601e, 0xe4b04c, 0xf4d894], [0x78203a, 0xd84c6c, 0xf4a4b8]] },
  whip: { soft: 1, vars: 2, r: [.7, 1.3], w: .2, up: .8, slope: [-.1, 1], tile: 12, tl: .3, pal: [[0xb83c14, 0xff8a4c, 0xffd0b0], [0x9c8a5c, 0xf0e2b8, 0xffffff], [0x9c1c30, 0xf84a5c, 0xffb0b8]] },
  feather: { soft: 1, free: 1, vars: 2, r: [.16, .24], w: .8, up: .8, slope: [.1, 1], tile: 1, tl: .6, pal: [[0x8a5a04, 0xffd828, 0xfff0a0], [0x16402c, 0x58d880, 0xe8ffd0], [0x601018, 0xf83c30, 0xfff0e0], [0x201838, 0x7a5cc0, 0xf0f0ff]] },
  worm: { soft: 1, free: 1, vars: 1, r: [.018, .024], w: 1, up: 0, slope: [-1, 1], tile: 1, tl: .5, pal: [[0xf0e6c0, 0x2c5cff, 0xffffff], [0xffe8a0, 0xf0641c, 0xffffff], [0xffffff, 0xe03060, 0xffffff], [0xf6f0b0, 0xf2d020, 0xffffff], [0xe0d0ff, 0x8a3ce8, 0xffffff]] }
};
const KIND = Object.keys(K).filter((k) => K[k].vars), LEVELS = 3;

// ---- shaders
// patterns, painted once by the GPU: r = height, gb = its slope, a = accent colour mask (or the outline for the fan and the feathers)
const TEX = 512;
const F_PAT = /*glsl*/`precision highp float;in vec2 n;out vec4 o;uniform int K;
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// distance to the nearest and second nearest point of a jittered grid that repeats every G cells
vec4 cells(vec2 u,vec2 G,float j){vec2 g=u*G,c=floor(g),f=g-c;vec3 m=vec3(9.,9.,0.);float id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 e=vec2(x,y),h=h2(mod(c+e,G)+7.);vec2 d=e+.5+(h-.5)*j-f;float r=dot(d,d);if(r<m.x){m.y=m.x;m.x=r;m.z=atan(d.y,d.x);id=h.x;}else m.y=min(m.y,r);}return vec4(sqrt(m.x),sqrt(m.y),m.z,id);}
float vn(vec2 p,vec2 G){vec2 c=floor(p),f=p-c;f=f*f*(3.-2.*f);float a=h2(mod(c,G)).x,b=h2(mod(c+vec2(1,0),G)).x,d=h2(mod(c+vec2(0,1),G)).x,e=h2(mod(c+1.,G)).x;return mix(mix(a,b,f.x),mix(d,e,f.x),f.y);}
// winding valleys of even width: many small wave packets in random directions, only their common phase is kept (phasor noise)
float maze(vec2 u){const float G=10.;vec2 g=u*G,c=floor(g),s=vec2(0);for(int y=-2;y<3;y++)for(int x=-2;x<3;x++)for(int k=0;k<2;k++){vec2 q=mod(c+vec2(x,y),G)+float(k)*31.;vec2 h=h2(q);vec2 d=g-c-vec2(x,y)-h;float w=exp(-dot(d,d)*1.15),a=h2(q+91.).x*6.2832;float p=15.1*dot(d,vec2(cos(a),sin(a)));s+=w*vec2(cos(p),sin(p));}return atan(s.y,s.x);}
vec2 pat(vec2 u){
  if(K==0){float p=maze(u),r=.5+.5*cos(p);return vec2(smoothstep(.02,.62,r)*(.94+.06*cos(p*9.)),smoothstep(.30,.02,r));}
  if(K==1){vec4 c=cells(u,vec2(14),.62);float e=c.y-c.x,w=smoothstep(.02,.30,e),r=c.x;float sep=.5+.5*cos(c.z*16.),g=smoothstep(.02,.09,e);return vec2((1.-.62*smoothstep(.10,.42,e))*(.80+.20*g)+.13*sep*w*smoothstep(.46,.2,r)+.10*smoothstep(.10,.03,r),smoothstep(.36,.14,r));}
  if(K==2){vec4 c=cells(u,vec2(26),.75);float r=c.x;return vec2(smoothstep(.62,.22,r)*(1.-.75*smoothstep(.20,.08,r))+.12*vn(u*64.,vec2(64)),smoothstep(.34,.20,r)*(.5+.5*c.w));}
  if(K==3){ // the fan: ribs that fork outwards, held together by a fine net; a is what is there at all
    vec2 q=vec2(u.x-.5,u.y+.03);float r=length(q*vec2(1.05,1.)),a=atan(q.x,q.y);a+=.10*(vn(vec2(a*3.+9.,r*5.),vec2(99))-.5)*r*2.;
    float edge=.93*(1.-.30*a*a)+.22*(vn(vec2(a*4.+20.,1.),vec2(99))-.6)+.08*(vn(vec2(a*15.+40.,3.),vec2(99))-.5);
    float rib=0.;for(int i=0;i<4;i++){float f=5.*exp2(float(i)),s=a*f/1.3+1.7*(vn(vec2(r*4.+float(i)*13.,a*2.+30.),vec2(99))-.5),d=abs(fract(s)-.5)*r*1.3/f*2.,w=.0105*exp2(-float(i)*.52)*(1.25-r);rib=max(rib,smoothstep(w,w*.3,d)*smoothstep(.10*float(i)-.02,.10*float(i)+.09,r));}
    vec2 g=vec2(a*46.,r*40.)+vec2(500);vec4 c=cells(g/1000.,vec2(1000),.9);float net=smoothstep(.24,.08,c.y-c.x)*.8;
    float hole=smoothstep(.66,.76,vn(vec2(a*7.+50.,r*5.),vec2(99)))*smoothstep(.35,.6,r)*smoothstep(.85,.7,r);
    float h=max(rib,net*(1.-hole));return vec2(h,h*smoothstep(edge+.004,edge-.012,r)*smoothstep(0.,.015,u.y)*smoothstep(.985,.96,u.y));}
  if(K==4){ // one side of a feather: shaft at u.x = 0, side branches slanting to the tip
    float s=fract((u.y-u.x*.07)*16.),d=abs(s-.5)*2.,b=smoothstep(.62,.30,d+.25*u.x),e=smoothstep(1.,.86,u.x+.10*h2(vec2(floor((u.y-u.x*.07)*16.),3.)).x);float h=max(b*e,smoothstep(.10,.04,u.x));return vec2(h,h);}
  if(K==5){float w=vn(u*7.,vec2(7))-.5,v=vn(u*16.+3.,vec2(16))-.5;vec4 c=cells(u+.02*vec2(w,v),vec2(18,24),.8);float ln=.5+.5*cos((u.y*8.+w*1.6+v*.5)*6.2832);return vec2(.5+.35*w+.3*(1.-c.x),smoothstep(.36,.20,c.x)*.8+.45*smoothstep(.75,.97,ln));}
  if(K==6){vec4 c=cells(u,vec2(16,16),.9),d=cells(u,vec2(48),.9);float k=smoothstep(0.,.5,c.y-c.x);vec4 v=cells(u,vec2(5),.9);float w=smoothstep(.10,.16,v.x);return vec2((.25+.5*k*(1.-.45*smoothstep(.22,.08,c.x))+.25*d.x)*(.12+.88*w)+.25*smoothstep(.26,.17,v.x)*w,k*.7*w);}
  if(K==8){ // old reef rock: short turf, bored holes, plates of crust with scalloped edges; a = how readily a place is overgrown by crust
    float w=vn(u*8.,vec2(8))-.5,v=vn(u*8.+vec2(0,4.),vec2(8))-.5;vec2 q=u+.05*vec2(w,v)+.012*vec2(vn(u*34.,vec2(34))-.5,vn(u*34.+9.,vec2(34))-.5);vec4 c=cells(q,vec2(7),.95),d=cells(q,vec2(31),.95);
    float e=smoothstep(0.,.30,c.y-c.x),a=.08+.66*c.w+.26*e,f=vn(u*vec2(96,64),vec2(96,64)),g=vn(u*19.+2.,vec2(19)),r=1.-a;
    float h=.16+.34*g+.36*a*(.6+.4*e)+(.34*f+.14*d.x)*r-.5*smoothstep(.34,.16,d.x)*step(.80,d.w);return vec2(clamp(h,0.,1.),clamp(a,0.,1.));}
  if(K==9){ // a bunch of polyps, each a small flower of eight arms, over the dark of the bunch; a = outline
    vec2 q=u-.5;float R=length(q)*2.;vec4 c=cells(u,vec2(11),.80);float m=.52*(.66+.34*cos(c.z*8.+c.w*40.)),fl=smoothstep(.06,-.04,c.x-m)*step(R+.22*c.w,.96),in1=smoothstep(.70,.58,R);
    return vec2(max(fl*(.45+.55*smoothstep(.02,.36,c.x))*(1.-.6*smoothstep(.13,.04,c.x))*(.62+.38*fract(c.w*17.)),.05*in1),max(fl,in1*.7));}
  if(K==10){ // sand: grains, and now and then a chip of shell or coral (a)
    vec4 c=cells(u,vec2(23),.9),d=cells(u,vec2(9),.9);float b=step(.80,c.w)*smoothstep(.27,.20,c.x*(.8+.35*cos(c.z*3.+c.w*50.))),e=step(.86,d.w)*smoothstep(.17,.13,d.x*(.8+.3*cos(d.z*2.+d.w*90.)));
    return vec2(.30+.28*vn(u*150.,vec2(150))+.16*vn(u*44.,vec2(44))+.34*max(b,e),max(b*fract(c.w*37.),e));}
  float a=vn(u*6.,vec2(6)),b=vn(u*13.+5.,vec2(13)),c=vn(u*31.+9.,vec2(31)),d=vn(u*70.,vec2(70));return vec2(a*.42+b*.28+c*.2+d*.1,smoothstep(.55,.75,b*.6+c*.4));
}
void main(){const float e=1./${TEX}.;vec2 a=pat(n),x=pat(n+vec2(e,0))-pat(n-vec2(e,0)),y=pat(n+vec2(0,e))-pat(n-vec2(0,e));o=vec4(a.x,.5+vec2(x.x,y.x)*1.2,a.y);}`;

// light on the reef: the same sums as shade() in water.js, with baked sky light (ao) and sun shadow (sh) and without the mirror terms matt things do not need
const LIT = /*glsl*/`
uniform vec4 uL; // x = detail: 1 full, .6 middle, 0 the light tier with fewer texture reads, y = size of the ripple net against the water's own, z = its strength on sand, w = on rock and coral
// the ripple net on the reef: finer than on the open water, and on rock and coral only a soft play of light that never hides their colour
float net(vec3 P,float D,float calm){
  float dp=max(wSurf-P.y,0.),b=.003*dp+mix(.003,.020,calm),l=log2(max(b*1.2,pix(D))*256.*uL.y/wTile+1e-6);
  float k=(textureLod(tC,cuv(P)*uL.y+.37,max(l,0.)).r-1.)*mix(uL.z,uL.w,calm)*W[1].w*smoothstep(0.,2.5,dp)*(.45+.55*exp(-D*.09));
  return max(1.+(k>0.?k/(1.+mix(.22,.55,calm)*k):k*.85),0.);
}
vec3 lit(vec3 alb,vec3 P,vec3 N,vec3 V,float gloss,float tl,vec3 em,float ao,float sh,float D,float calm){
  float nv=max(dot(N,V),0.),f=1.-nv,fr=f*f*f*f,up=N.y*.5+.5,nl=dot(N,wL);
  vec3 dk=exp(wK*clamp(P.y,-30.,wSurf)*.8),amb=mix(wDown,wUp,up*up*(3.-2.*up))*dk;
  // (on a wall that the sun only grazes the net would be drawn out into long threads)
  vec3 S0=sunAt(P),S=vec3(0),col=alb*amb*(ao*(.16+.60*ao));
  if(sh>.004)S=S0*(mix(1.,net(P,D,calm),smoothstep(.12,.55,abs(nl)))*sh*mix(1.45,2.55,calm));
  // sunlight thrown back by sand and rock reaches the undersides, tinted by what it touched
  col+=alb*S0*vec3(.125,.100,.074)*((1.-up)*(1.-up)*.8+.2)*(.10+.9*ao*ao);
  col+=S*alb*(max(nl*.9+.1,0.)*(1.-.5*tl)+tl*mix(vec3(1),sqrt(alb+.02),.6)*(.22+.55*max(-nl,0.)+.6*pow(max(-dot(V,wL),0.),4.)))*.55*(.4+.6*ao);
  col+=S*(pow(max(dot(N,nrm(wL+V)),0.),exp2(3.+6.5*gloss))*gloss*(.08+.3*gloss)*step(0.,nl));
  col+=(waterLight(-V)*mix(.35,.17,calm)+S*.03)*fr*wRim*(.25+.6*up)*ao*(.6+.4*gloss);
  return haze(col+em,P);
}`;
const VIN = /*glsl*/`in vec4 nor,col,acc,ext;`;
const PAT = /*glsl*/`uniform highp sampler2DArray tK;
// the same pattern laid on in world space from the steepest side: no seams or poles; hands back the bent normal
vec4 wpat(inout vec3 n,vec3 P,float rep,float L,float D,float amt){
  vec3 g=abs(n);bool fl=g.y>max(g.x,g.z),sx=g.x>g.z;vec4 t=textureLod(tK,vec3((fl?P.xz:sx?P.zy:P.xy)*rep,L),max(log2(pix(D)*rep*${TEX}.+1e-6),0.));
  vec2 s=(t.gb*2.-1.)*amt;n=nrm(n-(fl?vec3(s.x,0,s.y):sx?vec3(0,s.y,s.x):vec3(s,0.)));return t;}
// turn the normal by the slope s of a pattern laid over the surface with coordinates w (t repeats per unit); works in the mirrored view
vec3 bump(vec3 N,vec3 P,vec2 w,vec2 s){
  vec3 a=dFdx(P),b=dFdy(P);vec2 c=dFdx(w),d=dFdy(w);vec3 e=cross(b,N),f=cross(N,a);vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y;
  float m=max(dot(T,T),dot(B,B)),g=dot(cross(a,b),N)<0.?-1.:1.;return nrm(N-g*(T*s.x+B*s.y)/sqrt(m+1e-20));}`;

// while a stretch of reef changes to a finer or simpler model both are drawn, each on its own share of the pixels, dealt out anew every frame so that the eye sees a soft blend: x = how far, y = 1 the old one, -1 the new one
const FADE = /*glsl*/`
#ifdef FADE
uniform vec2 uX;
#define FADED if((ign(gl_FragCoord.xy+floor(mod(uTime*60.,64.))*5.588)-uX.x)*uX.y<0.)discard;
#else
#define FADED
#endif
`;
const V_HARD = VIN + /*glsl*/`out vec3 P,N;out vec4 c,k;out vec3 w;flat out float ly;
void main(){P=position;N=nor.xyz;c=col;k=acc;w=vec3(ext.xy*.001,nor.w);ly=ext.z;gl_Position=proj(P);}`;
const F_HARD = LIT + PAT + FADE + /*glsl*/`in vec3 P,N;in vec4 c,k;in vec3 w;flat in float ly;
void main(){
  FADED
  float D=distance(P,uC.xyz);vec3 V=nrm(eyeP()-P),n=nrm(N);vec4 t;float man=ly>4.5&&ly<5.5?1.:0.,L=ly,gl=.16;
  if(ly>15.5){L=ly-16.;t=wpat(n,P,w.x,L,D,1.7);
    // close by the single polyps show as well: the same pattern 3.7 times finer, gone before it reaches the size of a pixel
    if(D<3.4){float f=smoothstep(3.4,1.8,D);vec4 y=wpat(n,P,w.x*3.7,L,D,.9*f);t.r=mix(t.r,t.r*.62+y.r*.42,f);}}
  else{t=texture(tK,vec3(w.xy,ly));n=bump(n,P,w.xy,(t.gb*2.-1.)*(1.9-man*1.5));}
  vec3 a=c.rgb*c.rgb*mix(.34,1.24,t.r),q=k.rgb*k.rgb,em;
  a=mix(a,q*(L<1.5?.85:.75),t.a*k.a);
  // fluorescent pigments give back part of the blue light as green, cyan or red
  em=q*t.a*k.a*wUp*c.a*(L<1.5?.10:.04)+a*a*wUp*(.05*c.a);
  if(man>.5){ // clam mantle: stacked plates in its cells reflect one colour, which slides towards violet at a slant
    float x=dot(n,V),h=x*1.4+t.r*2.2+k.a*5.;vec3 ir=.5+.5*cos(6.2832*(vec3(.02,.33,.60)+h*.5));gl=.7;
    a=mix(q*.35,mix(q,ir,.35),t.a)*mix(.45,1.05,t.r);em=mix(q,ir*ir,.4)*wUp*c.a*(.04+.20*t.a);}
  o=vec4(lit(a,P,n,V,gl,man*.3+(L>1.5&&L<2.5?k.a*.45:0.),em,c.a*mix(.45,1.,t.r),w.z,D,1.),1);
}`;

const f1 = (x) => { const s = x.toFixed(5); return s; };
const SWAY = /*glsl*/`
#define SD vec3(${f1(SWELL.dir[0])},0.,${f1(SWELL.dir[1])})
// speed of the water at P from the swell, in units of .3 m/s, lag = how much later (radians of the longer wave)
float swell(vec3 P,float lag){
  float s=P.x*SD.x+P.z*SD.z,h=max(P.y+2.,0.);
  return (${f1(SWELL.ub[0])}*(1.+${f1(SWELL.k[0] ** 2 / 2)}*h*h)*sin(${f1(SWELL.k[0])}*s-${f1(SWELL.w[0])}*uTime-lag)+${f1(SWELL.ub[1])}*(1.+${f1(SWELL.k[1] ** 2 / 2)}*h*h)*sin(${f1(SWELL.k[1])}*s-${f1(SWELL.w[1])}*uTime-lag+1.3))/.3;}
// lean of a flexible thing that can swing b metres; e = its own number 0..1
void sway(inout vec3 P,inout vec3 N,float b,float e){
  float lag=-${f1(LAG)}-b*.9,u=swell(P,lag),a=1.15*u/(1.+.55*abs(u));
  // small eddies make it tremble, faster when the water runs
  float f=(.05+.10*abs(u))*sin(uTime*(4.1+2.3*e)+e*40.+b*9.),g=(.05+.06*abs(u))*sin(uTime*(3.1+1.9*e)+e*70.);
  a+=.12+f;vec3 d=SD,q=vec3(-SD.z,0.,SD.x);float sa=sin(a),ca=cos(a);
  P+=b*(d*sa-vec3(0.,1.-ca,0.)*.9+q*g);float r=min(b*4.,1.);vec3 M=N+r*sa*(d*N.y-vec3(0.,dot(N,d),0.));N=nrm(M);
}`;
const V_SOFT = VIN + SWAY + /*glsl*/`out vec3 P,N;out vec4 c,k;out vec3 w;flat out float ly;
void main(){P=position;N=nor.xyz;sway(P,N,ext.w*.001,acc.a);c=col;k=acc;w=vec3(ext.xy*.001,nor.w);ly=ext.z;gl_Position=proj(P);}`;
const F_SOFT = LIT + PAT + FADE + /*glsl*/`in vec3 P,N;in vec4 c,k;in vec3 w;flat in float ly;
void main(){
  FADED
  float L=mod(ly,16.),tl=floor(ly/16.)/8.,puff=step(8.5,L);vec4 t=texture(tK,vec3(w.xy,L));
  float lace=L>2.5&&L<4.5||puff>.5?1.:0.,al=1.;
  if(lace>.5){al=sat((t.a-.34)*2.4+.5);}
  if(al<.12)discard;
  vec3 V=nrm(eyeP()-P),n=nrm(N);if(puff<.5)n=facing(n,V);n=bump(n,P,w.xy,(t.gb*2.-1.)*(lace>.5?.8:1.1));
  // thin flesh lets the light through: where it is seen edge on it is paler and glows
  float th=1.-abs(dot(n,V));th*=th*(1.-.7*puff);
  vec3 a=c.rgb*c.rgb*mix(.42,1.18,t.r);if(L<2.5)a=mix(a,k.rgb*k.rgb,t.a*.7);a=mix(a,sqrt(a),.22*th);
  o=vec4(lit(a,P,n,V,.26,min(tl+.3*th,.9),a*wUp*(.10+.16*th)*c.a,c.a,w.z,distance(P,uC.xyz),1.),al);
}`;

const V_ROCK = VIN + /*glsl*/`out vec3 P,N;out vec4 c,k;out vec2 w;void main(){P=position;N=nor.xyz;c=col;k=acc;w=vec2(acc.a,nor.w);gl_Position=proj(P);}`;
const F_ROCK = LIT + PAT + /*glsl*/`in vec3 P,N;in vec4 c,k;in vec2 w;
void main(){
  float D=distance(P,uC.xyz),px=pix(D);vec3 V=nrm(eyeP()-P),n=nrm(N),rn=n;vec4 z=noid(P,.45,D),y=uL.x>.5?noid(P+.37,3.1,D):vec4(.5,.5,z.a,z.g);
  float bk=(w.x*255.-127.)*.01+(z.b-.5)*.5+(y.b-.5)*.22,aa=.02+px*1.5,sand=1.-smoothstep(-aa,aa,bk);
  vec4 t=vec4(.5,.5,.5,.4);if(D<mix(6.,20.,uL.x))t=wpat(rn,P,1.7,sand>.5?10.:8.,D,sand>.5?.8:1.5+.8*smoothstep(5.,1.5,D));
  // ripples left by the swell: crests across its path, some 18 cm apart (estimate), with forks; steep on one side, chips and grit in the troughs
  vec3 dir=vec3(${f1(SWELL.dir[0])},0,${f1(SWELL.dir[1])});float q=(dot(P,dir)+(z.r-.5)*.62)*35.,f=1.-smoothstep(.012,.05,px),q1=q+.45*sin(q),r=sin(q1)*.5+.5;
  vec3 sa=mix(vec3(.40,.262,.158),vec3(.57,.405,.275),y.r)*(.62+.38*r*f)*(.86+.28*z.g)*(.80+.34*smoothstep(-.02,-.6,bk))*(.72+.56*t.r);
  sa=mix(sa,mix(vec3(.62,.50,.42),vec3(.30,.17,.15),step(.5,t.a)),smoothstep(.1,.4,t.a)*.6*(1.-.6*r)*sand);
  vec3 sn=nrm(mix(n,rn,.7)-dir*cos(q1)*(1.+.45*cos(q))*.40*f+(y.brb-.5)*.16);
  // old reef rock: short brown turf with dust in its hollows, plates of pink and mauve crust with pale growing edges, and patches of whatever lives here (k)
  float e=z.r*.8+z.g*.35+(y.b-.5)*.35,cv=t.a+(e-.60)*1.5,pk=smoothstep(.50,.55,cv),lv=.8*smoothstep(.66,.71,(1.-t.a)*.55+y.g*.45+(z.a-.5)*1.1);
  vec3 b=c.rgb*c.rgb,ro=b*(.30+1.15*t.r)*(.72+.56*y.r);
  ro=mix(ro,vec3(.30,.235,.150)*(.5+.6*y.r),.36*smoothstep(.35,.9,n.y)*smoothstep(.55,.25,t.r));
  ro=mix(ro,mix(vec3(.270,.078,.090),vec3(.150,.072,.150),smoothstep(.40,.60,z.b))*(.50+.85*t.r)*(1.+1.1*smoothstep(.60,.52,cv)),pk*.88);
  ro=mix(ro,k.rgb*k.rgb*(.45+.95*t.r),lv*(1.-pk*.8));
  // the eye mixes the small patches of a far slope into one quiet olive brown
  ro=mix(ro,mix(vec3(dot(ro,vec3(.33,.5,.17)))*vec3(1.12,1.,.78),b*.7,.35),.30+.45*smoothstep(2.,11.,D));
  rn=nrm(rn+(y.brb-.5)*.5);
  vec3 a=mix(ro,sa,sand);n=nrm(mix(rn,sn,sand));
  o=vec4(lit(a,P,n,V,mix(.10,.10,sand),0.,vec3(0),c.a*mix(.40+.85*t.r,1.,sand),w.y,D,1.-sand),1);
}`;

// ---- one growing buffer per material: 32 bytes a vertex
class Bag {
  constructor(n, ni) { this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.C = new Uint8Array(n * 4); this.A = new Uint8Array(n * 4); this.E = new Int16Array(n * 4); this.I = new Uint32Array(ni); this.n = 0; this.ni = 0; this.max = n; this.maxI = ni; this.units = []; } // units: [stretch, first index and count for each of the three levels]
  attrs() { const v = this.n, a = (A, s, m) => new BufferAttribute(A.slice(0, v * s), s, m); return { position: a(this.P, 3, false), nor: a(this.N, 4, true), col: a(this.C, 4, true), acc: a(this.A, 4, true), ext: a(this.E, 4, false) }; }
}
// The reef is cut into stretches: strips along the way (XB), each cut across (ZB). Every stretch shows one of three levels of detail, chosen by its distance from the viewer
const XB = [-62, -9, -5, -2.3, .4, 3.1, 5.8, 10, 62], ZB = [-62, -12, -6, -3.6, -2.2, -.8, .6, 2, 3.4, 4.8, 6.2, 7.6, 9, 10.4, 11.8, 13.2, 15, 18, 24, 62], NZ = ZB.length - 1, NS = (XB.length - 1) * NZ;
const find = (B, x) => { let i = 0; while (i < B.length - 2 && x > B[i + 1]) i++; return i; }, stretch = (x, z) => find(XB, x) * NZ + find(ZB, z);
const REACH = [2.6, 6.0]; // metres up to which the fine and the middle models are drawn
const LOW = new Uint8Array(NS); // the finest level a stretch ever needs, seen from anywhere on the way
for (let c = 0; c < NS; c++) { let m = 1e9; const i = Math.floor(c / NZ), j = c % NZ; for (const p of WAY) m = Math.min(m, Math.hypot(Math.max(XB[i] - p[0], 0, p[0] - XB[i + 1]), Math.max(ZB[j] - p[2], 0, p[2] - ZB[j + 1]))); LOW[c] = m < REACH[0] ? 0 : m < REACH[1] ? 1 : 2; }

// ---- voxels for the light bake
const VX = .14, VW = 184, VH = 80, VO = .4 - VW * VX / 2, VZ = 5 - VW * VX / 2, VY = -5.6;

// light that falls through the holes in the arch, as a flat picture turned about its axis towards the viewer
const V_BEAM = /*glsl*/`uniform vec4 B[${HOLES.length}];out vec3 q;out vec3 c;
void main(){vec4 b=B[gl_InstanceID];float x=float(gl_VertexID&1)*2.-1.,y=float(gl_VertexID>>1)/8.;
  vec3 m=b.xyz+wL*mix(-3.7,.9,y),e=eyeP(),s=nrm(cross(wL,m-e));vec3 P=m+s*x*b.w*(1.5-.25*y);vec3 v=P-e;float D=length(v);
  q=vec3(x,y,0.);q.z=dot(P.xz-wL.xz/wL.y*P.y,vec2(.8,.6))*.55+uTime*.006;
  c=sunAt(P)*phase(dot(v/max(D,1e-3),wL))*exp(-wC*D)*(.135*smoothstep(.6,2.4,length(cross(wL,m-e))));gl_Position=proj(P);}`;
const F_BEAM = /*glsl*/`in vec3 q;in vec3 c;
void main(){float x=1.-q.x*q.x,k=textureLod(tL,vec2(q.z,uTime*.004),1.5).r;o=vec4(c*(x*x*x*smoothstep(0.,.55,q.y)*smoothstep(.84,.46,q.y)*clamp(k*2.2-1.,.10,2.4)),0);}`;

export function create(ctx) {
  const R = rng(ctx.seed * 6151 + 11), objects = [], jobs = [], focus = new Float32Array([anemones[0], anemones[1], anemones[2]]), rr = ctx.rr; ctx.ground = ground; canReady = false;
  const rock = new Bag(90000, 540000), hard = new Bag(900000, 4600000), soft = new Bag(560000, 2300000), bags = [hard, soft, rock];
  for (const b of LUMPS.slice(0, 9)) ctx.addSolid(b[0], b[1], b[2], Math.max(b[3], b[5]) * .92);
  for (let i = 1; i < ARCH.length - 1; i++) ctx.addSolid(ARCH[i][0], ARCH[i][1], ARCH[i][2], ARCH[i][3] + .2);
  ctx.addSolid(HEAD[0], drop(HEAD[0], HEAD[1]) + .3, HEAD[1], 1.0);

  // ---- pattern textures
  const NT = 11, tex = new WebGLArrayRenderTarget(TEX, TEX, NT, { format: RGBAFormat, type: UnsignedByteType, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 2 });
  tex.texture.mipmapsAutoUpdate = false; const kU = { value: 0 }, tri = new BufferGeometry(); tri.setDrawRange(0, 3);
  const pq = fix(new Mesh(tri, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: 'precision highp float;out vec2 n;void main(){n=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(n*2.-1.,0,1);}', fragmentShader: F_PAT, uniforms: { K: kU }, depthTest: false, depthWrite: false, blending: NoBlending })), 0), pc = new Camera(); pc.matrixAutoUpdate = pc.matrixWorldAutoUpdate = false;
  for (let k = 0; k < NT; k++) jobs.push(() => { kU.value = k; rr.setRenderTarget(tex, k); rr.render(pq, pc); rr.setRenderTarget(null); if (k == NT - 1) { pq.geometry.dispose(); pq.material.dispose(); } });
  { const f = () => { const gl = rr.getContext(), T = gl.TEXTURE_2D_ARRAY; rr.state.bindTexture(T, rr.properties.get(tex.texture).__webglTexture); gl.generateMipmap(T); rr.state.unbindTexture(); }; f.gpu = 1; jobs.push(f); } // the smaller copies of all of them in a step of their own, after which the film rests a little

  // ---- what is drawn: per material a few meshes that share one set of buffers and each show one run of the index list; hard and soft growth has a second
  // set for the stretches that are just changing their level of detail
  const uL = new Float32Array([1, 2.3, 1.15, .74]), uniforms = { tK: { value: tex.texture }, uL: { value: uL } }, X0 = new Float32Array([0, 1]), X1 = new Float32Array([0, -1]);
  const make = (j, x) => { const u = x ? { ...uniforms, uX: { value: x } } : uniforms, defs = x ? '#define FADE' : ''; return ctx.mat(j == 0 ? { vs: V_HARD, fs: F_HARD, uniforms: u, defs } : j == 1 ? { vs: V_SOFT, fs: F_SOFT, uniforms: u, defs, blend: 'cut' } : { vs: V_ROCK, fs: F_ROCK, uniforms: u }); };
  const parts = bags.map((bag, j) => { const pool = (n, x) => { const m = make(j, x), L = []; for (let i = 0; i < n; i++) { const o = ctx.mesh(ctx.empty(), m, [ORD.SOLID, ORD.CUT, ORD.CUT + 1][j]); o.visible = false; objects.push(o); L.push(o); } return L; };
    return { bag, at: [0, 1, 2].map(() => new Uint32Array(NS + 1)), main: pool([72, 72, 24][j]), old: j < 2 ? pool(24, X0) : null, fresh: j < 2 ? pool(24, X1) : null, ready: false }; });
  { const g = new InstancedBufferGeometry(), I = []; for (let i = 0; i < 8; i++) { const v = i * 2; I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); g.instanceCount = HOLES.length; objects.push(ctx.mesh(g, ctx.mat({ vs: V_BEAM, fs: F_BEAM, blend: 'add', uniforms: { B: { value: new Float32Array(HOLES.flat()) } } }), ORD.SHAFT + 1)); }

  // ---- rock: surface nets over a grid of confocal ellipses round the way (its ends are the focal points): cells are small and square all along it and grow with the
  // distance from it. Column a runs round, row i outwards; row 0 is the way itself, where columns a and NA - a are the same points
  const NA = 200, FH = 7.6, FX = .4, FZ = 4.9, nu = new Float64Array(NA + 1), mu = [0], YY = [];
  { let s = 0; const w = (a) => 1 / Math.max(.42, Math.abs(Math.sin((a + .5) / NA * TAU))), W = []; for (let a = 0; a < 4096; a++) { s += Math.max(.42, Math.abs(Math.sin((a + .5) / 4096 * TAU))); W.push(s); } let j = 0; for (let a = 1; a < NA; a++) { while (W[j] < s * a / NA) j++; nu[a] = (j + (s * a / NA - (W[j - 1] || 0)) / (W[j] - (W[j - 1] || 0))) / 4096 * TAU; } nu[NA] = TAU; nu[NA / 2] = Math.PI; for (let a = 1; a < NA / 2; a++) nu[NA - a] = TAU - nu[a]; }
  { let m = 0, d = .0215; while (m < 2.85) { m += d; mu.push(m); if (m > .32) d *= 1.11; } }
  { let y = -32; while (y < 5.2) { YY.push(y); y += y < -5.2 ? Math.max(.17, (-4.6 - y) * .27) : y < 1.4 ? .17 : .17 + (y - 1.4) * .25; } }
  const gx = (n, m) => FX + FH * Math.sinh(m) * Math.sin(n), gz = (n, m) => FZ + FH * Math.cosh(m) * Math.cos(n);
  const NR = mu.length, NY = YY.length, F = new Float32Array(NA * NR * NY), ix = (a, i, k) => (a * NR + i) * NY + k;
  const SL = 30; for (let q = 0; q < SL; q++) jobs.push(() => {
    for (let a = Math.floor(q * NA / SL); a < Math.floor((q + 1) * NA / SL); a++) for (let i = 0; i < NR; i++) {
      const x = gx(nu[a], mu[i]), z = gz(nu[a], mu[i]), h = seabed(x, z), m = M[0], w = M[2], c = a * NR + i; let by = Math.abs(z - 9.6) < 4 && Math.abs(x - .4) < 6; for (const l of LUMPS) if (Math.hypot(x - l[0], z - l[2]) < Math.max(l[3], l[5]) + 1) by = true;
      for (let k = 0; k < NY; k++) { const y = YY[k]; let d = (y - h) * .75 * w; if (by) d = solids3(x, y, z, d, true); if (d < .5 && d > -.5) d += skin(x, y, z) * Math.max(m, smooth(-1.7, -1.2, y)); F[c * NY + k] = d; }
    }
  });
  const cellV = new Int32Array(NA * NR * NY).fill(-1);
  for (let q = 0; q < 8; q++) jobs.push(() => { // one vertex in every cell the surface passes through
    for (let a = q * NA / 8; a < (q + 1) * NA / 8; a++) for (let i = 0; i < NR - 1; i++) {
      const b = (a + 1) % NA, c0 = ix(a, i, 0), c1 = ix(b, i, 0), c2 = ix(a, i + 1, 0), c3 = ix(b, i + 1, 0);
      for (let k = 0; k < NY - 1; k++) {
        const f0 = F[c0 + k], f1 = F[c1 + k], f2 = F[c2 + k], f3 = F[c3 + k], g0 = F[c0 + k + 1], g1 = F[c1 + k + 1], g2 = F[c2 + k + 1], g3 = F[c3 + k + 1], s = f0 < 0;
        if ((f1 < 0) == s && (f2 < 0) == s && (f3 < 0) == s && (g0 < 0) == s && (g1 < 0) == s && (g2 < 0) == s && (g3 < 0) == s) continue;
        let n = 0, A = 0, I = 0, Y = 0; const e = (p, q, a0, i0, y0, a1, i1, y1) => { if ((p < 0) != (q < 0)) { const t = p / (p - q); A += a0 + (a1 - a0) * t; I += i0 + (i1 - i0) * t; Y += y0 + (y1 - y0) * t; n++; } };
        e(f0, f1, 0, 0, 0, 1, 0, 0); e(f2, f3, 0, 1, 0, 1, 1, 0); e(g0, g1, 0, 0, 1, 1, 0, 1); e(g2, g3, 0, 1, 1, 1, 1, 1); e(f0, f2, 0, 0, 0, 0, 1, 0); e(f1, f3, 1, 0, 0, 1, 1, 0); e(g0, g2, 0, 0, 1, 0, 1, 1); e(g1, g3, 1, 0, 1, 1, 1, 1); e(f0, g0, 0, 0, 0, 0, 0, 1); e(f1, g1, 1, 0, 0, 1, 0, 1); e(f2, g2, 0, 1, 0, 0, 1, 1); e(f3, g3, 1, 1, 0, 1, 1, 1);
        const g = mix(nu[a], nu[a + 1], A / n), r = mix(mu[i], mu[i + 1], I / n), v = rock.n++; if (v >= rock.max) throw Error('reef: rock buffer full'); cellV[c0 + k] = v; rock.P[v * 3] = gx(g, r); rock.P[v * 3 + 1] = mix(YY[k], YY[k + 1], Y / n); rock.P[v * 3 + 2] = gz(g, r);
      }
    }
  });
  const rockN = new Float32Array(rock.max * 3);
  for (let q = 0; q < 5; q++) jobs.push(() => {
    const P = rock.P, I = rock.I, quad = (a, b, c, d, dx, dy, dz) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return; let ax = P[c * 3] - P[a * 3], ay = P[c * 3 + 1] - P[a * 3 + 1], az = P[c * 3 + 2] - P[a * 3 + 2], bx = P[d * 3] - P[b * 3], by = P[d * 3 + 1] - P[b * 3 + 1], bz = P[d * 3 + 2] - P[b * 3 + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      if (nx * dx + ny * dy + nz * dz < 0) { const t = b; b = d; d = t; nx = -nx; ny = -ny; nz = -nz; } for (const q of [a, b, c, d]) { rockN[q * 3] += nx; rockN[q * 3 + 1] += ny; rockN[q * 3 + 2] += nz; }
      const e = rock.ni; if (ax * ax + ay * ay + az * az < bx * bx + by * by + bz * bz) { I[e] = a; I[e + 1] = b; I[e + 2] = c; I[e + 3] = a; I[e + 4] = c; I[e + 5] = d; } else { I[e] = b; I[e + 1] = c; I[e + 2] = d; I[e + 3] = b; I[e + 4] = d; I[e + 5] = a; } rock.ni += 6; };
    for (let a = q * NA / 5; a < (q + 1) * NA / 5; a++) {
      const p = (a + NA - 1) % NA, half = a < NA / 2; // on row 0 the cells across the way are the mirrored ones, and one half does the work
      for (let i = 0; i < NR - 1; i++) { if (!i && !half) { /* only the outward faces below */ } const sn = Math.sin(nu[a]), cs = Math.cos(nu[a]), S = Math.sinh(mu[i]), C = Math.cosh(mu[i]), ox = C * sn, oz = S * cs, tx = S * cs, tz = -C * sn, i1 = i ? i - 1 : 0, pp = i ? p : NA - a, aa = i ? a : NA - 1 - a;
        for (let k = 0; k < NY - 1; k++) {
          const c = ix(a, i, k), s = F[c] < 0, sg = s ? 1 : -1;
          if ((i || half && a) && (F[c + 1] < 0) != s) quad(cellV[ix(pp, i1, k)], cellV[ix(aa, i1, k)], cellV[c], cellV[ix(p, i, k)], 0, sg, 0);
          if (k && (F[ix(a, i + 1, k)] < 0) != s) quad(cellV[ix(p, i, k - 1)], cellV[c - 1], cellV[c], cellV[ix(p, i, k)], ox * sg, 0, oz * sg);
          if ((i || half) && k && (F[ix((a + 1) % NA, i, k)] < 0) != s) quad(cellV[ix(aa, i1, k - 1)], cellV[c - 1], cellV[c], cellV[ix(aa, i1, k)], tx * sg, 0, tz * sg);
        } }
    }
    if (q == 4) for (let v = 0; v < rock.n; v++) { const k = 1 / (Math.hypot(rockN[v * 3], rockN[v * 3 + 1], rockN[v * 3 + 2]) || 1); rockN[v * 3] *= k; rockN[v * 3 + 1] *= k; rockN[v * 3 + 2] *= k; for (let j = 0; j < 3; j++) rock.N[v * 4 + j] = Math.round(rockN[v * 3 + j] * 127); rock.N[v * 4 + 3] = 127; }
  });
  for (let q = 0; q < 4; q++) jobs.push(() => { // rock colours: turf over limestone; what creeps over it: corals in the light, sponges in vivid colours where no light reaches; far away the mottled tints of growth too small to model
    const turf = [0x6e5836, 0x5a5228, 0x745c3a, 0x4c5430].map(hx), crust = [0x8a6a34, 0x6a7440, 0x946478, 0xa06c48, 0x5c7880, 0x74783e].map(hx), shade = [0xc4501c, 0x9c2436, 0xd89a2c, 0x6c3a86, 0xd0683c, 0xb03458].map(hx), live = [0x7a6430, 0x4c5a80, 0x5c7a44, 0x94607a, 0x8a6a3c].map(hx);
    const blend = (T, f, j) => { f = cl(f * T.length - .5, 0, T.length - 1.001); const i = Math.floor(f); return mix(T[i][j], T[i + 1][j], smooth(.3, .7, f - i)); };
    for (let v = Math.floor(rock.n * q / 4); v < Math.floor(rock.n * (q + 1) / 4); v++) {
      const x = rock.P[v * 3], y = rock.P[v * 3 + 1], z = rock.P[v * 3 + 2], w = near(x, null, z), ny = rockN[v * 3 + 1], sb = seabed(x, z), a = n3(x * .5, y * .5 + 20, z * .5) * .5 + .5, b = n3(x * .42 + 70, y * .42, z * .42) * .5 + .5, far = smooth(5, 12, w) * .7, g = .85 + .4 * n3(x * 1.3, y * 1.3 + 4, z * 1.3), dim = smooth(.15, -.35, ny);
      for (let j = 0; j < 3; j++) { rock.C[v * 4 + j] = Math.round(255 * Math.sqrt(cl(mix(blend(turf, a, j), blend(live, b, j) * 1.1, far) * g, 0, 1))); rock.A[v * 4 + j] = Math.round(255 * Math.sqrt(mix(blend(crust, b, j), blend(shade, a, j), dim))); }
      rock.C[v * 4 + 3] = 255; const sand = mix(1.28, cl(M[1], -1.27, 1.28), smooth(.3, .6, ny) * smooth(.45, .15, y - sb) * smooth(1.5, .6, edge(x, z))); rock.A[v * 4 + 3] = Math.round(127 + 100 * sand);
    }
  });

  // ---- prototypes
  const proto = {}; for (const k of KIND) { const d = K[k]; proto[k] = []; for (let l = 0; l < LEVELS; l++) { proto[k].push([]); for (let v = 0; v < d.vars; v++) { const seed = (v + 1) * 977 + k.length * 31 + k.charCodeAt(1); jobs.push(() => { proto[k][l][v] = (P[d.form || k])(rng(seed), l); }); } } }

  // ---- stamping: one colony in world space
  const placed = [];
  const U = [0, 0, 0], X = [0, 0, 0], Z = [0, 0, 0];
  let cap = 1, last = 0; const spent = [0, 0, 0, 0, 0, 0, 0, 0], LIMIT = [420000, 330000, 190000, 130000, 110000, 60000, 60000, 12000]; // triangles of the finest models: hard near the way, far, soft near, far, then the same for crusts and carpets
  // the frame of a colony: U out of the rock (g = how far it is drawn upright), X and Z across
  const frame = (n, g, yaw) => {
    let ux = n[0] * (1 - g), uy = n[1] * (1 - g) + g, uz = n[2] * (1 - g), k = 1 / (Math.hypot(ux, uy, uz) || 1); U[0] = ux * k; U[1] = uy * k; U[2] = uz * k;
    let cx = Math.cos(yaw), cz = Math.sin(yaw); k = cx * U[0] + cz * U[2]; X[0] = cx - U[0] * k; X[1] = -U[1] * k; X[2] = cz - U[2] * k; k = 1 / (Math.hypot(X[0], X[1], X[2]) || 1); X[0] *= k; X[1] *= k; X[2] *= k; Z[0] = X[1] * U[2] - X[2] * U[1]; Z[1] = X[2] * U[0] - X[0] * U[2]; Z[2] = X[0] * U[1] - X[1] * U[0];
  };
  const bb = new Float32Array(6);
  // copy prototype q into bag b, in the frame, with these colours
  function lay(b, d, q, x, y, z, scale, sq, c, tint, ph, uo, uw) {
    const v0 = b.n, at = b.ni, T = b.I, uk = d.tile ? (d.free ? 0 : d.tile * scale) : 0, tl = d.soft ? Math.round((d.tl || .3) * 8) * 16 : 0;
    for (let v = 0; v < q.n; v++) {
      const px = q.p[v * 3] * scale, py = q.p[v * 3 + 1] * scale * sq, pz = q.p[v * 3 + 2] * scale, nx = q.nn[v * 3], ny = q.nn[v * 3 + 1], nz = q.nn[v * 3 + 2], o = v0 + v, wx = x + X[0] * px + U[0] * py + Z[0] * pz, wy = y + X[1] * px + U[1] * py + Z[1] * pz, wz = z + X[2] * px + U[2] * py + Z[2] * pz;
      b.P[o * 3] = wx; b.P[o * 3 + 1] = wy; b.P[o * 3 + 2] = wz; for (let j = 0; j < 3; j++) b.N[o * 4 + j] = Math.round((X[j] * nx + U[j] * ny + Z[j] * nz) * 127); b.N[o * 4 + 3] = 127;
      if (wx < bb[0]) bb[0] = wx; if (wx > bb[3]) bb[3] = wx; if (wy < bb[1]) bb[1] = wy; if (wy > bb[4]) bb[4] = wy; if (wz < bb[2]) bb[2] = wz; if (wz > bb[5]) bb[5] = wz;
      const t = q.t[v], lay = q.l[v], foot = d.soft ? 1 : smooth(-.02, .05 + .09 * d.w * scale, py), mot = d.soft ? 1 : (1 + .26 * n3(wx * 5.1, wy * 5.1, wz * 5.1) + .16 * n3(wx * 14, wy * 14 + 7, wz * 14)) * mix(.70, 1, foot), pic = lay == L.fan || lay == L.feather || lay == L.polyp, wp = d.wp && (lay == L.pores || lay == L.skin || lay == L.sponge || d.lay);
      for (let j = 0; j < 3; j++) { b.C[o * 4 + j] = Math.round(255 * Math.sqrt(cl((t > 1.5 ? c[2][j] : mix(c[0][j], c[1][j], t)) * tint[j] * mot, 0, 1))); b.A[o * 4 + j] = Math.round(255 * Math.sqrt(cl(c[2][j], 0, 1))); }
      b.C[o * 4 + 3] = Math.round(255 * cl(q.a[v] * mix(.48, 1, foot), 0, 1)); b.A[o * 4 + 3] = d.soft ? ph : lay == L.mantle ? ph : lay == L.skin ? 50 : lay == L.pores ? 40 + 130 * smooth(.45, 1, Math.min(t, 1)) : lay == L.sponge ? 110 : 215;
      b.E[o * 4] = wp ? d.tile * 1000 : Math.round(cl(pic ? q.u[v * 2] : q.u[v * 2] * (uk || 4) + uo, -32, 32) * 1000); b.E[o * 4 + 1] = Math.round(cl(pic ? q.u[v * 2 + 1] : q.u[v * 2 + 1] * (uk || 4) + uw, -32, 32) * 1000);
      b.E[o * 4 + 2] = lay + (wp ? 16 : tl); b.E[o * 4 + 3] = Math.round(cl(q.b[v] * scale, 0, 5) * 1000);
    }
    for (let j = 0; j < q.i.length; j++) T[at + j] = q.i[j] + v0;
    b.n += q.n; b.ni += q.i.length;
  }
  // free = metres of open water this one leaves round the way
  function stamp(kind, x, y, z, n, scale, { yaw = R() * TAU, pal, sink = 0, up, sq = 1, own, free = .55 } = {}) {
    const d = K[kind], w = near(x, y, z) - d.w * scale, best = own || w < REACH[0] + .6 ? 0 : w < REACH[1] + .5 ? 1 : 2, v = own ? 0 : Math.floor(R() * proto[kind][0].length), q = own || proto[kind].map((l) => l[v]), b = d.soft ? soft : hard;
    const bk = (own && kind != 'porites' ? 4 : 0) + (d.soft ? 2 : 0) + (w < 3.4 ? 0 : 1), cost = q[best].i.length / 3; let nv = 0, ni = 0; for (let l = best; l < 3; l++) if (q[l]) { nv += q[l].n; ni += q[l].i.length; }
    if (b.n + nv > b.max || b.ni + ni > b.maxI || kind != 'worm' && spent[bk] + cost > LIMIT[bk] * cap) return false;
    const c = d.pal[pal ?? Math.floor(R() * d.pal.length)].map(rich); frame(n, up ?? d.up, yaw);
    if (kind == 'finger' && w < 9) sink -= seat(x, y, z, scale);
    const hue = .86 + .24 * R(), warm = .94 + .12 * R(), T = [hue * warm, hue, hue / warm], ph = Math.round(R() * 255), uo = R() * 3, uw = R() * 3, u = [0], v0 = b.n, i0 = b.ni;
    bb[0] = bb[1] = bb[2] = 1e9; bb[3] = bb[4] = bb[5] = -1e9; x -= U[0] * sink; y -= U[1] * sink; z -= U[2] * sink;
    for (let l = best; l < 3; l++) {
      const a = b.ni; if (q[l]) lay(b, d, q[l], x, y, z, scale, sq, c, T, ph, uo, uw); if (l == best) { for (let j = 0; j < l; j++) u.push(a, b.ni - a);
        // nothing within arm's reach of the way
        for (const p of WAY) { const e = Math.max(bb[0] - p[0], 0, p[0] - bb[3]), f = Math.max(bb[1] - p[1], 0, p[1] - bb[4]), g = Math.max(bb[2] - p[2], 0, p[2] - bb[5]); if (e * e + f * f + g * g < free * free) { b.n = v0; b.ni = i0; return false; } } }
      u.push(a, b.ni - a);
    }
    spent[bk] += cost; last = v0; const mx = (bb[0] + bb[3]) / 2, mz = (bb[2] + bb[5]) / 2; u[0] = stretch(mx, mz); b.units.push(u);
    placed.push([mx, mz, d.w * scale * (kind == 'crust' ? .45 : kind == 'mat' ? .35 : 1), bb[4], kind, kind == 'anemone' || kind == 'worm' || kind == 'star' ? 0 : 1, y, z]); return true;
  }
  // ---- growth that follows the rock. probe: height of the rock's own triangles over the tangent plane at px, pz in the frame, seen from h0
  const TG = 72, TC = .4, TX = .4 - TG * TC / 2, TZ = 5 - TG * TC / 2, tg = { at: new Int32Array(TG * TG + 1), list: null }, tx = (v) => Math.floor((v - TX) / TC), tz = (v) => Math.floor((v - TZ) / TC);
  jobs.push(() => { // a grid of the rock triangles within 14 m
    const P = rock.P, I = rock.I; for (let pass = 0; pass < 2; pass++) {
      for (let t = 0; t < rock.ni; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, d = I[t + 2] * 3, x0 = tx(Math.min(P[a], P[b], P[d])), x1 = tx(Math.max(P[a], P[b], P[d])), z0 = tz(Math.min(P[a + 2], P[b + 2], P[d + 2])), z1 = tz(Math.max(P[a + 2], P[b + 2], P[d + 2])); if (x0 < 0 || z0 < 0 || x1 >= TG || z1 >= TG) continue;
        for (let k = z0; k <= z1; k++) for (let i = x0; i <= x1; i++) { const q = k * TG + i; if (pass) tg.list[--tg.at[q]] = t; else tg.at[q]++; } }
      if (!pass) { let n = 0; for (let q = 0; q <= TG * TG; q++) { n += tg.at[q]; tg.at[q] = n; } tg.list = new Int32Array(n); } }
  });
  const probe = (x, y, z, px, pz, h0) => {
    const ox = x + X[0] * px + Z[0] * pz + U[0] * h0, oy = y + X[1] * px + Z[1] * pz + U[1] * h0, oz = z + X[2] * px + Z[2] * pz + U[2] * h0, dx = -U[0], dy = -U[1], dz = -U[2], far = h0 * 2.2, P = rock.P, I = rock.I; let best = far;
    const x0 = tx(Math.min(ox, ox + dx * far)), x1 = tx(Math.max(ox, ox + dx * far)), z0 = tz(Math.min(oz, oz + dz * far)), z1 = tz(Math.max(oz, oz + dz * far));
    for (let k = Math.max(0, z0); k <= Math.min(TG - 1, z1); k++) for (let i = Math.max(0, x0); i <= Math.min(TG - 1, x1); i++) for (let m = tg.at[k * TG + i], e = tg.at[k * TG + i + 1]; m < e; m++) { // ray against triangle
      const t = tg.list[m], a = I[t] * 3, b = I[t + 1] * 3, d = I[t + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[d] - ax, vy = P[d + 1] - ay, vz = P[d + 2] - az, hx = dy * vz - dz * vy, hy = dz * vx - dx * vz, hz = dx * vy - dy * vx, det = ux * hx + uy * hy + uz * hz; if (Math.abs(det) < 1e-9) continue;
      const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * hx + sy * hy + sz * hz) / det; if (u < -1e-4 || u > 1.0001) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) / det; if (v < -1e-4 || u + v > 1.0001) continue; const w = (vx * qx + vy * qy + vz * qz) / det; if (w > 0 && w < best) best = w; }
    return h0 - best; };
  // how far a finger coral has to be lifted so that no bump of the rock comes up through its foot
  const seat = (x, y, z, s) => { let a = 0, m = 0; for (let i = 0; i < 9; i++) { const q = i * 2.39996, e = .19 * s * Math.sqrt((i + .5) / 9), h = Math.max(-.05, probe(x, y, z, Math.cos(q) * e, Math.sin(q) * e, .3)); a += h / 9; if (h > m) m = h; } return cl(.7 * m + .3 * a, 0, .08 * s); };
  // a living crust: a lobed sheet with knobs and hollows of its own, dark between them, thinning out at a pale rim that is still growing
  function crust(x, y, z, n, size, pal) {
    const d = K.crust, yaw = R() * TAU; pal ??= Math.floor(R() * 8); frame(n, 0, yaw); const head = d.lay[pal] < 2, nv = size > .26 ? 28 : 20, E = 5, rg = [0, .30, .58, .80, .93, 1.0], H = [], ph = R() * 9, w3 = .05 + .08 * R(), a0 = R() * 40, amp = head ? .026 : pal > 7 ? .022 : .055, fq = head ? 5 : 10 + 4 * R(), hi = head ? size * .17 : .02;
    const out = (a) => size * (1 + w3 * Math.sin(a * 2 + ph * 3) + .07 * Math.sin(a * 3 + ph) + .04 * Math.sin(a * 5 + ph * 2.3) + .16 * n3(Math.cos(a) * 2.2 + a0, Math.sin(a) * 2.2, ph) + .08 * n3(Math.cos(a) * 5 + a0, Math.sin(a) * 5, ph));
    for (let i = 0; i <= E; i++) { H.push([]); for (let j = 0; j < nv; j++) { const a = j / nv * TAU, r = rg[i] * out(a); H[i].push(!i && j ? H[0][0] : probe(x, y, z, Math.cos(a) * r, Math.sin(a) * r, Math.min(.35, size * .8))); } }
    // where the rock falls away the sheet hangs over a little and no more
    for (let j = 0; j < nv; j++) for (let i = 1; i <= E; i++) H[i][j] = Math.max(H[i][j], H[i - 1][j] - size * (rg[i] - rg[i - 1]) * 1.3 - .02);
    const make = (rows, st) => { const s = new Soup(), m = nv / st; s.sheet(rows.length - 1, m, d.lay[pal], -1, (u, v, o) => {
      const i = rows[Math.round(u * (rows.length - 1))], q = rg[i], j = (Math.round(v * m) * st) % nv, a = j / nv * TAU, r = q * out(a), X1 = Math.cos(a) * r, Z1 = Math.sin(a) * r, e = 1 - q ** 5, b = 1 - 1.7 * Math.abs(n3(X1 * fq + a0, H[i][j] * fq, Z1 * fq)), k = n3(X1 * 5 + a0, 3, Z1 * 5);
      o[0] = X1; o[2] = Z1; o[1] = H[i][j] + (i == E ? -.03 : .010 + (hi * Math.sqrt(Math.max(0, 1 - q ** 3)) + amp * Math.max(0, b) + .010) * e); o[3] = X1; o[4] = Z1; o[5] = i == E ? .8 : cl(.12 + .55 * Math.max(0, b) + .22 * k + (i == E - 1 ? .22 : 0), 0, 1); o[6] = i == E ? .55 : .50 + .5 * cl(b + .25, 0, 1); }, true); return s.done(); };
    return stamp('crust', x, y, z, n, 1, { yaw, pal, own: [make([0, 1, 2, 3, 4, 5], 1), make([0, 2, 4, 5], 2), size > .24 ? make([0, 3, 5], 4) : null] });
  }
  // a carpet of button polyps: each a shallow cup of tentacles round a coloured mouth disc, some 4 cm across (estimate, the large end)
  function mat(x, y, z, n, count, pal, big = 1) {
    const yaw = R() * TAU; frame(n, 0, yaw); const pts = [], pitch = .040 * big, a0 = R() * 9; for (let i = 0; i < count; i++) { const r = Math.sqrt(i + .3) * pitch * .56 * (1 + .18 * Math.sin(i * 2.39996 * 2 + a0)), a = i * 2.39996 + (R() - .5) * .35, px = Math.cos(a) * r, pz = Math.sin(a) * r, h = probe(x, y, z, px, pz, .25); if (h > -.2) pts.push([px, h, pz, big * (.0165 + .008 * R()), R() * 6, (R() - .5) * .7, (R() - .5) * .7]); }
    const make = (m, st, g) => { const s = new Soup(); for (let i = 0; i < pts.length; i += st) { const p = pts[i], v0 = s.count, r = p[3] * g, h = .016 + .4 * r, d = nr(p[5], 1, p[6]); s.v(p[0], p[1] + h * .62, p[2], d[0], d[1], d[2], p[0] * 60, p[2] * 60, 1, .85, .012, L.skin);
      for (let j = 0; j < m; j++) { const a = p[4] + j / m * TAU, c = Math.cos(a), e = Math.sin(a), q = r * (j & 1 && m > 6 ? .72 : 1); s.v(p[0] + c * q, p[1] + h - (c * d[0] + e * d[2]) * r, p[2] + e * q, d[0] - c * .45, d[1], d[2] - e * .45, p[0] * 60 + c, p[2] * 60 + e, 0, j & 1 && m > 6 ? .6 : 1, .018, L.skin); s.i.push(v0, v0 + 1 + (j + 1) % m, v0 + 1 + j); } } return s.done(); };
    return stamp('mat', x, y, z, n, 1, { yaw, pal, own: [make(10, 1, 1.05), make(6, 2, 1.4), null] });
  }
  const norm = (x, y, z) => { const e = .06; return nr(field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)); };
  // hang: a colony under whatever lies above height y0; set (below): on top of whatever lies below it
  const hang = (kind, x, z, y0, scale, o = {}) => { let y = y0; for (let i = 0; i < 90; i++) { const d = field(x, y, z); if (d < .005) break; y += Math.max(.01, d * .7); } if (y > y0 + 4) return; stamp(kind, x, y, z, norm(x, y, z), scale, { sink: .03 * scale, up: 0, ...o }); };
  // finger corals need rock under them: from the sand they are moved up the bank until they stand on it
  const ROCK = .34, ashore = (p) => { for (let i = 0; i < 16; i++) { const b = bank(p[0], p[1]); if (b >= ROCK) return; const e = .08, u = bank(p[0] + e, p[1]) - bank(p[0] - e, p[1]), v = bank(p[0], p[1] + e) - bank(p[0], p[1] - e), k = Math.min(.12, ROCK + .02 - b) / (Math.hypot(u, v) || 1); p[0] += u * k; p[1] += v * k; } };
  const later = [], put = (...a) => later.push(a), set = (kind, x, z, scale, o = {}) => { if (kind == 'finger') { const p = [x, z]; ashore(p); x = p[0]; z = p[1]; } const y = drop(x, z, o.y0 ?? 2.6, o.arch !== false); stamp(kind, x, y, z, o.n || norm(x, y, z), scale, { sink: (K[kind].sink || .03) * scale, ...o }); };
  // shoot: a colony on the first rock a look from e in direction [x, y, z] meets; aim: that direction from compass degrees (from +z towards +x) and degrees up;
  // wall: the same, level, from the middle of the garden at height y
  const aim = (yaw, pitch) => { const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };
  const shoot = (kind, e, [dx, dy, dz], scale, o = {}, far = 14) => { let t = o.t0 || 0; for (let i = 0; i < 240 && t < far; i++) { const d = field(e[0] + dx * t, e[1] + dy * t, e[2] + dz * t); if (d < .006) break; t += Math.max(.012, d * .6); }
    if (t >= far) return; const x = e[0] + dx * t, y = e[1] + dy * t, z = e[2] + dz * t, n = norm(x, y, z); if (typeof kind == 'function') { kind = kind(x, y, z, n); if (!kind) return; if (Array.isArray(kind)) { o = { ...o, ...kind[2] }; scale = kind[1]; kind = kind[0]; } }
    return kind == 'mat' ? mat(x, y, z, n, scale, o.pal) : kind == 'crust' ? crust(x, y, z, n, scale, o.pal) : stamp(kind, x, y, z, n, scale, { sink: .03 * scale, ...o }); };
  const wall = (kind, deg, y, scale, o = {}) => shoot(kind, [0, y, 0], aim(deg, 0), scale, { t0: 1.5, ...o });
  const fanYaw = Math.atan2(-SWELL.dir[0], SWELL.dir[1]) ; // blade broadside to the swell

  const free = (x, y, z, w, f = .68) => { for (const p of placed) { const dx = p[0] - x, dz = p[1] - z, m = (p[2] + w) * f; if (dx * dx + dz * dz < m * m && Math.abs(p[6] - y) < p[2] + w) return false; } return true; };
  let hero = null, heroAt = 0;
  jobs.push(() => { // the composed views, by hand
    for (let i = 0; i < nAnemones; i++) stamp('anemone', anemones[i * 4], anemones[i * 4 + 1] - .13, anemones[i * 4 + 2], [0, 1, 0], anemones[i * 4 + 3] / .25, { pal: i % 3, lod: i < 3 ? 0 : 1 });
    stamp('porites', HEAD[0], drop(HEAD[0], HEAD[1]) - .1, HEAD[1], [0, 1, 0], .78, { pal: 0, yaw: 0, own: hero = [P.porites(rng(5), 0, true), P.porites(rng(5), 1, true), P.porites(rng(5), 1)], free: .4 }); heroAt = last;
    // front: tables at two heights on the left, a thicket on the right of the channel
    put('table', -1.95, 4.5, .95, { pal: 0 }); put('table', -1.35, 6.3, .62, { pal: 1 }); put('table', 2.65, 5.3, .8, { pal: 3 });
    put('staghorn', 2.6, 1.6, 1.15, { pal: 1 }); put('staghorn', 2.7, .85, 1.0, { pal: 1 }); put('staghorn', 2.6, 3.75, 1.1, { pal: 0 }); put('staghorn', -2.2, -.35, 1.1, { pal: 4 }); put('staghorn', -2.8, -.9, 1.1, { pal: 4 });
    put('brain', -1.55, 2.35, .36, { pal: 2 }); put('comb', 1.5, 3.65, .26, { pal: 3 }); put('brain', 3.2, -1.9, .46, { pal: 2 });
    put('clam', 1.50, 1.38, .42, { pal: 0, yaw: 2.05, up: 0, sink: -.03, n: [-.27, .93, -.25] }); put('clam', -1.2, -3.5, FORMS.clam.gigas * .8, { pal: 1, yaw: 2.4 }); put('clam', -1.62, 1.5, .24, { pal: 2, yaw: 1.2 });
    put('plates', 1.55, 4.7, 1.3, { pal: 0 }); put('plates', -2.35, 3.75, 1.2, { pal: 2 }); put('barrel', -3.0, 7.0, .95, { pal: 0, y0: .6 }); put('barrel', 4.3, -.9, .9, { pal: 0 });
    put('leather', 1.95, -1.35, 1.05, { pal: 0 }); put('leather', 2.35, -1.75, .8, { pal: 1 }); put('leather', -2.6, -1.85, 1.0, { pal: 2 });
    // right: a fire-coloured fan beside the barrel, a pink and gold bed below it
    put('fan', 4.75, -.15, 1.25, { pal: 1, yaw: fanYaw + 1.3 }); put('finger', 2.3, -.1 - .9, 1.25, { pal: 3 }); put('finger', 2.75, -1.35, 1.1, { pal: 4 }); put('bush', 3.3, -.35, 1.3, { pal: 0 }); put('finger', 3.45, .35, 1.4, { pal: 2 });
    // behind: gold scrolls and a magenta bed to the right, neon cushions round the clam, a violet fan on the skyline
    put('plates', 2.05, -3.0, 1.45, { pal: 0 }); put('bush', 1.55, -3.35, 1.35, { pal: 0 }); put('bush', 1.95, -3.65, 1.2, { pal: 0 }); put('finger', 2.55, -2.45, 1.4, { pal: 1 }); put('comb', 2.75, -3.2, .36, { pal: 0 });
    put('finger', -.35, -3.85, 1.3, { pal: 0 }); put('finger', .05, -4.0, 1.2, { pal: 3 }); put('finger', -1.95, -3.75, 1.35, { pal: 5 }); put('comb', -2.15, -3.2, .3, { pal: 4 }); put('fan', .65, -5.6, 1.45, { pal: 0, yaw: Math.atan2(-5.6, .65) + 1.4 }); put('table', -1.0, -4.8, .8, { pal: 4 });
    // left
    put('finger', -1.75, -.55, 1.2, { pal: 2 }); put('finger', -2.05, .15, 1.15, { pal: 0 }); put('fan', -3.9, .35, 1.05, { pal: 3, yaw: fanYaw + .3 }); put('tubes', -2.5, -.2, 1.25, { pal: 2 });
    // fans and whips on the pinnacle and along the lip, against the blue
    for (const [x, z, s, p] of [[-3.55, 4.75, 1.0, 0], [-4.35, 5.0, 1.25, 1], [-5.6, 2.6, 1.2, 3], [-6.1, 1.2, .95, 2], ]) put('fan', x, z, s, { pal: p, yaw: fanYaw + (R() - .5) * .3 });
    for (const [x, z, s, p] of [[-4.6, 3.4, 1.1, 0], [-5.9, .1, 1.2, 2], [-2.6, 7.4, 1.0, 1], [5.4, 5.4, 1.1, 0]]) put('whip', x, z, s, { pal: p });
    for (const [x, z, s, p] of [[-3.75, 5.35, 1.2, 0], [3.1, 2.0, 1.1, 2], [-3.0, -3.0, 1.1, 0], [3.0, -5.3, 1.2, 1], [1.75, 6.2, 1.0, 0], [-.3, 9.5, 1.3, 2]]) put('feather', x, z, s * .2, { pal: p, y0: 3.5 });
    // on top of the arch: a golden table in the sun, fans and whips against the light; at its feet a barrel and cushions
    put('table', 1.7, 9.35, .8, { pal: 0, y0: 3.5 }); put('table', -1.75, 9.5, .62, { pal: 4, y0: 3.5 }); put('staghorn', -.75, 9.1, .9, { pal: 1, y0: 3.5 }); put('staghorn', 2.6, 9.6, 1.0, { pal: 3, y0: 3.5 }); put('bush', .3, 8.95, 1.3, { pal: 0, y0: 3.5 }); put('bush', 1.0, 8.8, 1.2, { pal: 3, y0: 3.5 });
    for (const [x, z, s, p] of [[-2.35, 9.0, 1.15, 1], [-.2, 9.75, .85, 3], [2.55, 8.9, 1.05, 0], [3.3, 9.9, 1.2, 2]]) put('fan', x, z, s, { pal: p, y0: 3.5, yaw: fanYaw + (R() - .5) * .5 }); put('whip', .55, 9.9, .8, { pal: 0, y0: 3.5 }); put('whip', -1.25, 10.0, .8, { pal: 2, y0: 3.5 });
    put('barrel', 2.35, 7.2, .8, { pal: 1 }); put('finger', 1.75, 7.2, 1.3, { pal: 5 }); put('bush', -1.15, 7.3, 1.4, { pal: 0 }); put('comb', -1.3, 7.9, .3, { pal: 3 }); put('finger', 2.0, 6.5, 1.3, { pal: 1 }); put('leather', -1.3, 6.65, 1.1, { pal: 1 }); put('plates', 2.35, 6.2, 1.1, { pal: 1 });
    // the way out: heads and cushions on both lips
    put('table', -1.75, 12.1, .75, { pal: 3 }); put('finger', -1.1, 11.6, 1.3, { pal: 2 }); put('bush', -1.25, 12.35, 1.3, { pal: 2 }); put('plates', 2.5, 11.7, 1.2, { pal: 0 }); put('finger', 2.05, 12.2, 1.3, { pal: 3 }); put('staghorn', 3.1, 12.4, 1.2, { pal: 1 }); put('bush', 2.6, 12.75, 1.4, { pal: 1 });
    put('staghorn', -.35, -4.35, 1.25, { pal: 0 }); put('staghorn', .35, -4.7, 1.2, { pal: 0 }); put('staghorn', -.1, -5.1, 1.2, { pal: 0 }); put('table', 1.1, -4.0, .85, { pal: 1 }); put('fan', -1.7, -5.2, 1.2, { pal: 1, yaw: Math.atan2(-5.2, -1.7) + 1.8 });
    // the slope right below on the left, seen from closest
    put('bush', -1.3, 1.5, 1.0, { pal: 0 }); put('comb', -.98, 2.2, .2, { pal: 0 }); put('comb', -1.22, 2.0, .15, { pal: 0 }); put('finger', -.9, 1.72, .8, { pal: 1 }); put('staghorn', -1.7, .75, .8, { pal: 3 }); put('leather', -1.75, 1.95, .8, { pal: 0 }); put('finger', -1.5, 1.1, 1.0, { pal: 2 }); put('finger', -1.05, 3.0, .95, { pal: 0 }); put('finger', 1.65, 1.85, 1.0, { pal: 4 }); put('bush', 2.0, 3.3, 1.15, { pal: 3 }); put('finger', 1.75, 4.05, 1.1, { pal: 3 }); put('plates', -1.35, 2.75, .7, { pal: 1 }); put('tree', -1.55, .35, .8, { pal: 1, up: .8 });
    for (const [x, z, s] of [[.55, 1.9, .13], [-.75, 3.7, .12], [-.9, -1.9, .14]]) put('star', x, z, s, { sink: 0, pal: 0 });
    put('tubes', -1.75, 3.2, 1.2, { pal: 0 }); put('tubes', 2.95, -.75, 1.2, { pal: 1 });
  });
  jobs.push(() => { // soft corals and carpets on the faces turned towards the viewer: [kind, compass degrees, height, size, colours]
    for (const [k, a, y, s, p] of [['tree', 226, -.95, 1.35, 1], ['tree', 231, -.62, 1.2, 0], ['tree', 221, -.55, 1.0, 3], ['tree', 236, -1.05, 1.3, 0], ['tree', 217, -1.0, 1.1, 2], ['tree', 241, -.7, 1.0, 1], ['mat', 228, -1.32, 46, 0], ['mat', 234, -.3, 40, 2],
      ['tree', 152, -.75, 1.3, 2], ['tree', 156, -.45, 1.1, 0], ['tree', 148, -.95, 1.2, 1], ['tree', 159, -.9, 1.2, 0], ['tree', 327, -.35, 1.4, 0], ['tree', 322, .1, 1.3, 1], ['tree', 329, .3, 1.1, 2], ['tree', 319, -.45, 1.3, 3], ['tree', 63, -1.15, .9, 1], ['tree', 55, -1.2, .8, 0],
      ['tree', 346, -.6, 1.6, 0], ['tree', 344, .1, 1.5, 1], ['tree', 17, -.5, 1.7, 1], ['tree', 20, .2, 1.5, 2]]) wall(k, a, y, s, k == 'mat' ? { pal: p } : { pal: p, up: .2 }); });
  for (let q = 0; q < 9; q++) jobs.push(() => { for (let i = Math.floor(later.length * q / 9); i < Math.floor(later.length * (q + 1) / 9); i++) set(...later[i]);
    if (q == 8) for (const [k, x, z, y, s, p] of [['tree', 3.0, 1.5, -1.35, .8, 0], ['tree', 3.3, 1.8, -1.35, 1.0, 1], ['tree', 3.1, 2.4, -1.3, .8, 2], ['tubes', 3.5, 2.6, -1.35, .7, 0], ['sun', 3.2, 2.9, -1.3, 1.4, 0]]) hang(k, x, z, y, s, { pal: p }); });
  // the arch, overgrown: under its roof and on its flanks soft corals and sun corals hang in clusters of one colour, with sponges and carpets between them
  const under = (x, y, z, n) => { const c = n3(x * .9 + 3, y * .9, z * .9) * .5 + .5, q = R(), p = Math.floor(c * 11.9) % 4;
    if (n[1] > .5) return ['finger', 'bush', 'mat', 'comb'][Math.floor(q * 4)] == 'mat' ? ['mat', 34, {}] : [q < .5 ? 'finger' : 'bush', .8 + .5 * R(), { pal: p }];
    return q < .46 ? ['tree', (n[1] < -.4 ? .95 : 1.15) + .75 * R(), { pal: p, up: n[1] < -.4 ? 0 : .2 }] : q < .62 ? ['sun', 1 + R(), { pal: p % 3 }] : q < .70 ? ['tubes', .55 + .4 * R(), { pal: p % 3, up: .1 }] : q < .86 ? ['crust', .16 + .2 * R(), { pal: 8 + Math.floor(R() * 4) }] : ['mat', 26, { pal: p }]; };
  const roomy = (x, y, z, n) => { const k = under(x, y, z, n), w = k && k[0] != 'crust' && k[0] != 'mat' ? K[k[0]].w * k[1] : .1; return z < 7.4 || z > 11.9 || bank(x, z) < .25 && y < -.9 || !free(x, y, z, w, .62) ? null : k; };
  for (let q = 0; q < 6; q++) jobs.push(() => { for (let zz = 8.2 + q * .13; zz < 11.4; zz += .78) for (let a = -112 + q * 5; a < 118; a += 21) { const b = a * Math.PI / 180, t = (R() - .5) * .5, l = 1 / Math.hypot(1, t); shoot(roomy, [.62, -.45, zz], [Math.sin(b) * l, Math.cos(b) * l, t * l], 1, {}, 3.4); } });
  for (let q = 0; q < 8; q++) jobs.push(() => { for (let x = -3.6 + q * .06; x < 4.6; x += .52) shoot(roomy, [x, -1.45 + q * .46 + (R() - .5) * .2, 6.4], nr((R() - .5) * .5, .1 * R(), 1), 1, {}, 5); });
  // fans along both rims of the opening, their blades across it, lit from behind
  jobs.push(() => { for (const [a, z, s, p] of [[-62, 8.75, .62, 1], [-88, 8.6, .8, 3], [48, 8.7, .6, 3], [74, 8.55, .85, 1], [96, 8.7, .75, 0], [-104, 10.9, .9, 0], [82, 11.0, .9, 2], [-50, 10.9, .7, 1]]) shoot('fan', [.62, -.45, z], [Math.sin(a * .01745), Math.cos(a * .01745), 0], s, { pal: p, yaw: 0, up: 0 }, 3.4); });
  // the wall, seen from the end of the way: a hanging garden of fans, whips, sponges and soft corals that goes down into the blue
  const face = (x, y, z, n) => { const c = n3(x * .5 + 3, y * .5, z * .5) * .5 + .5, q = R(), p = Math.floor(c * 11.9) % 4, g = 1 + .4 * smooth(3, 9, near(x, y, z)), k = bank(x, z) < .3 && edge(x, z) < .5 ? null : n[1] > .6 ? (q < .35 ? ['plates', 1.1 * g, { pal: p }] : q < .6 ? ['finger', 1.2, { pal: p }] : q < .85 ? ['bush', 1.3, { pal: p }] : ['barrel', .75 * g, { pal: p & 1 }]) : q < .34 ? ['fan', (.8 + .7 * R()) * g, { pal: p, yaw: Math.atan2(n[2], n[0]) + (R() - .5) * .8, up: .55 }] : q < .60 ? ['tree', (1.2 + .8 * R()) * g, { pal: p, up: .25 }] : q < .70 ? ['whip', .9 * g, { pal: p % 3, up: .5 }] : q < .80 ? ['tubes', 1.3, { pal: p % 3 }] : q < .88 ? ['plates', 1.1 * g, { pal: p, up: .3 }] : ['crust', .2 + .2 * R(), { pal: 8 + Math.floor(R() * 4) }]; return k && free(x, y, z, k[0] == 'crust' ? .1 : K[k[0]].w * k[1], .6) ? k : null; };
  jobs.push(() => { for (const [a, b, l, p, k] of [[34, -14, 1.45, 1, 'fan'], [27, -34, 1.5, 0, 'fan'], [22, -15, 1.7, 3, 'fan'], [47, -30, 1.2, 2, 'fan'], [40, 0, 1.3, 1, 'whip'], [30, -24, 1.9, 1, 'tree'], [41, -22, 1.8, 0, 'tree'], [52, -12, 1.6, 2, 'tree']]) shoot((x, y, z, n) => [k, l, { pal: p, yaw: Math.atan2(n[2], n[0]) + .35, up: .5 }], [1, -.1, 12.9], aim(a, b), 1, {}, 15); });
  for (let q = 0; q < 8; q++) jobs.push(() => { for (let a = 14 + q * 1.1; a < 122; a += 8.5) shoot(face, [1, -.1, 12.9], aim(a, 4 - q * 8.5 + (R() - .5) * 5), 1, {}, 15); for (let a = -178 + q * 2; a < -60; a += 14) shoot(face, [1, -.1, 12.9], aim(a, -6 - q * 7 + (R() - .5) * 5), 1, {}, 8); });
  jobs.push(() => { // worms on the Porites head next to the viewer
    const q = hero[0], P0 = hard.P; for (let t = 0, c = 0; t < 400 && c < 34; t++) { const v = heroAt + Math.floor(R() * q.n), x = P0[v * 3], y = P0[v * 3 + 1], z = P0[v * 3 + 2]; if (hard.N[v * 4 + 1] < 10) continue; stamp('worm', x, y, z, [hard.N[v * 4] / 127, hard.N[v * 4 + 1] / 127, hard.N[v * 4 + 2] / 127], .027 + .010 * R(), { sink: .003 }); c++; }
  });
  // the garden: rock vertices are already spread evenly over the view, so darts thrown at them fill it evenly
  const order = [];
  jobs.push(() => { for (let v = 0; v < rock.n; v++) if (rock.A[v * 4 + 3] > 138 && rock.P[v * 3 + 1] > -11) order.push(v); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; } });
  // the clownfish need open water round their hosts
  const host = (x, z, w) => { for (const c of CLEAR) if (Math.hypot(x - c[0], z - c[1]) < c[2] + w) return true; for (let i = 0; i < nAnemones; i++) if (Math.hypot(x - anemones[i * 4], z - anemones[i * 4 + 2]) < anemones[i * 4 + 3] + .1 + w) return true; return false; };
  // the slopes closest to the viewer, where the eye rests: small colonies side by side, in drifts of one kind and colour
  const SETS = [['finger', 3, 'bush', 0, 'mat', 1, 'tree', 1], ['bush', 1, 'finger', 5, 'mat', 3, 'comb', 0], ['tree', 0, 'finger', 2, 'mat', 4, 'bush', 3], ['finger', 1, 'mat', 2, 'bush', 0, 'finger', 4], ['comb', 3, 'tree', 2, 'finger', 0, 'mat', 5]];
  for (let q = 0; q < 8; q++) jobs.push(() => { for (let zz = -3.6 + q * .11; zz < 12.2; zz += .44) for (const side of [-1, 1]) {
    const y = -1.78 + 1.0 * R() * R() + .09 * q, x0 = lane(Math.max(zz, -2.4)); let t = .5; for (let i = 0; i < 90 && t < 4; i++) { const f = field(x0 + side * t, y, zz); if (f < .006) break; t += Math.max(.012, f * .6); }
    const x = x0 + side * t, z = zz, set = SETS[(Math.floor(zz / 1.9 + 9) * 2 + side + 1) % 5], j = Math.floor((n3(x * 1.1 + 5, y, z * 1.1) * .5 + .5) * 3.99) * 2, kind = set[j], s = { finger: .75, bush: .75, mat: .6, tree: .7, comb: .2 }[kind] * (.8 + .6 * R()); if (t > 3.9 || bank(x, z) < (kind == 'finger' ? ROCK - .07 : .22) || host(x, z, .16) || !free(x, y, z, .15)) continue;
    const n = norm(x, y, z); if (kind == 'mat') mat(x, y, z, n, 24 + Math.floor(20 * R()), set[j + 1]); else stamp(kind, x, y, z, n, s, { sink: .015 * s, pal: set[j + 1] });
  } });
  let dart = 0; const WAVES = 44;
  // who grows where: patches of the same kind, tables and thickets in the light, plates on slopes, soft corals, fans and sponges on walls and under ledges
  const pick = (x, y, z, n, w, big) => {
    const a = n3(x * .55 + 40, y * .4, z * .55) * .5 + .5, c = n3(x * .5, y * .4 + 60, z * .5 + 20) * .5 + .5, e = edge(x, z), q = R();
    if (n[1] < .05) return q < .5 ? 'tree' : q < .66 ? 'sun' : q < .82 ? 'tubes' : 'fan';
    if (n[1] < .45) return e > -2 && q < .4 ? 'fan' : q < .5 ? 'plates' : q < .72 ? 'tree' : q < .84 ? 'tubes' : 'comb';
    if (big) { if (e > -1.2 && q < .5) return q < .28 ? 'fan' : 'whip'; return a < .36 ? 'staghorn' : a < .54 ? (q < .85 ? 'table' : 'porites') : a < .60 ? (q < .4 ? 'porites' : 'plates') : a < .7 ? (q < .6 ? 'plates' : 'table') : q < .5 ? 'staghorn' : 'table'; }
    if (e > -.8 && q < .3) return q < .15 ? 'fan' : 'whip';
    return c < .3 ? (q < .4 ? 'bush' : q < .8 ? 'finger' : 'comb') : c < .42 ? (q < .35 ? 'brain' : 'finger') : c < .56 ? (q < .4 ? 'leather' : q < .8 ? 'finger' : 'bush') : c < .7 ? (q < .35 ? 'comb' : q < .6 ? 'bush' : q < .88 ? 'finger' : 'feather') : q < .4 ? 'finger' : q < .62 ? 'plates' : q < .74 ? 'leather' : q < .8 ? 'barrel' : q < .9 ? 'bush' : 'brain';
  };
  const tone = (kind, x, z) => { const m = K[kind].pal.length; return R() < .2 ? Math.floor(R() * m) : Math.floor((n3(x * .42 + kind.length * 7.7, kind.charCodeAt(0), z * .42) * .5 + .5) * m * 2.999) % m; }; // neighbours of a kind mostly share a colour
  // (large growth keeps out of the channel: the turtle and the manta come in along it)
  const next = () => order[(dart++) % order.length], CR = [], BIG = Math.round(WAVES * .4), CUT = 5, THIN = 20 * CUT; // the thin growth goes in small steps, its tests are the longest
  for (let w = 0; w < WAVES + THIN; w++) jobs.push(() => {
    if (w >= BIG && w < BIG + THIN) { // thin growth over the bare rock before the small colonies: crusts, then carpets of polyps
      const q = Math.floor((w - BIG) / CUT); cap = 1; for (let i = 0; i < 260 / CUT; i++) {
        const v = next(), x = rock.P[v * 3], y = rock.P[v * 3 + 1], z = rock.P[v * 3 + 2], r = near(x, null, z), ny = rockN[v * 3 + 1]; if (r > 9 || y < -6 || bank(x, z) < .3 && edge(x, z) < .4 || host(x, z, .02)) continue; const close = r < 3.6;
        const m = q >= 15; if (m && (r > 4 || R() < .4)) continue; const size = m ? .22 : (.17 + .36 * R() * R()) * (close ? .85 : 1.1); let ok = true;
        for (let j = 0; j < CR.length; j++) { const p = CR[j], a = p[0] - x, b = p[2] - z, c = p[1] - y, e = (p[3] + size) * .86, h = a * a + b * b; if (h < e * e && h + c * c < e * e) { ok = false; break; } } if (!ok) continue;
        // small colonies are spared close to the viewer only
        for (let j = 0; j < placed.length; j++) { const p = placed[j]; if (p[2] <= .3 && !close || !p[5]) continue; const a = p[0] - x, b = p[1] - z, e = p[2] <= .3 ? p[2] * .6 + size * .75 : p[2] * .85 + (p[4] == 'porites' || p[4] == 'clam' ? size : 0); if (a * a + b * b < e * e && p[4] != 'crust' && Math.abs(p[6] - y) < p[2]) { ok = false; break; } } if (!ok) continue;
        const n = [rockN[v * 3], ny, rockN[v * 3 + 2]], pal = ny < .1 ? 8 + Math.floor(R() * 4) : Math.floor((n3(x * .5 + 9, y * .5, z * .5) * .5 + .5) * 12 + R() * 2) % 8;
        if (m ? mat(x, y, z, n, 26 + Math.floor(26 * R()), undefined) : crust(x, y, z, n, size, pal)) CR.push([x, y, z, size]); }
      return;
    }
    const big = w < BIG, m = big ? 210 : 620; cap = big ? mix(.45, .60, w / BIG) : 1;
    for (let i = 0; i < m && dart < 1e6; i++) {
      const v = next(), x = rock.P[v * 3], y = rock.P[v * 3 + 1], z = rock.P[v * 3 + 2], r = near(x, null, z), bk = r < 3.4 ? 0 : 1; if (spent[bk] > LIMIT[bk] * cap * .995 && spent[bk + 2] > LIMIT[bk + 2] * cap * .995 || r > 34) continue;
      const n = [rockN[v * 3], rockN[v * 3 + 1], rockN[v * 3 + 2]], kind = pick(x, y, z, n, r, big), d = K[kind]; if (n[1] < d.slope[0] || n[1] > d.slope[1] || kind == 'finger' && bank(x, z) < ROCK) continue;
      const grow = 1 + smooth(4, 24, r) * 1.1; let s = mix(d.r[0], d.r[1], big ? .35 + .65 * R() : R() * R()) * grow; const wd = d.w * s;
      const head = r < 3 && (kind == 'comb' || kind == 'brain' || kind == 'porites'); // close to the viewer no massive head swallows its neighbours
      if (host(x, z, wd) || !free(x, y, z, wd, head ? .95 : .68) || z > 2 && z < 12 && y < .4 && wd > .25 && Math.abs(x - lane(z)) < wd + .8) continue;
      if (kind == 'staghorn' || kind == 'bush' || kind == 'finger' || kind == 'comb' && !big) { // thickets: several colonies of one clone side by side
        const c = kind == 'staghorn' ? 3 : 2 + Math.floor(R() * 3), a = R() * 6, pal = tone(kind, x, z); for (let q = 0; q < c; q++) { const e = q ? wd * (kind == 'staghorn' ? .8 : 1.5) : 0, X = x + Math.cos(a + q * 2.2) * e, Z = z + Math.sin(a + q * 2.2) * e; if (q && (bank(X, Z) < (kind == 'finger' ? ROCK : .15) || host(X, Z, wd))) continue; const Y = q ? drop(X, Z, y + .7) : y; if (Math.abs(Y - y) > .8 || q && head && !free(X, Y, Z, wd, .72)) continue; stamp(kind, X, Y, Z, q ? norm(X, Y, Z) : n, s * (.75 + .4 * R()), { sink: (d.sink || .04) * s, pal }); } continue;
      }
      stamp(kind, x, y, z, n, s, { sink: (d.sink || .04) * s, pal: tone(kind, x, z), yaw: kind == 'fan' ? fanYaw + (R() - .5) * .5 : R() * TAU });
    }
  });
  // contact shade: the rock is darker right round the foot of every colony, where little light gets in
  for (let q = 0; q < 8; q++) jobs.push(() => { for (let v = Math.floor(rock.n * q / 8), e = Math.floor(rock.n * (q + 1) / 8); v < e; v++) {
    const x = rock.P[v * 3], y = rock.P[v * 3 + 1], z = rock.P[v * 3 + 2]; if (near(x, null, z) > 6) continue; let k = 1;
    for (let j = 0; j < placed.length; j++) { const p = placed[j]; if (!p[5]) continue; const a = p[0] - x, b = p[1] - z, w = p[2] * .8 + .13, h = a * a + b * b; if (h > w * w) continue; const c = p[6] - y; if (c > w + .2 || c < -w - .2) continue; k = Math.min(k, mix(.38, 1, smooth(w * .45, w, Math.sqrt(h + c * c * .5)))); }
    if (k < 1) rock.C[v * 4 + 3] = Math.round(255 * k); } });
  //DBG
  jobs.push(() => { if (typeof window != 'undefined' && window.run) console.log('REEF spent ' + spent.map(Math.round) + ' verts ' + [hard.n, soft.n, rock.n] + ' idx ' + [hard.ni, soft.ni, rock.ni] + ' placed ' + placed.length + ' ' + JSON.stringify(placed.reduce((o, p) => { o[p[4]] = (o[p[4]] || 0) + 1; return o; }, {}))); });
  //DBG
  for (let q = 0; q < 4; q++) jobs.push(() => { for (let j = q * CN / 4; j < (q + 1) * CN / 4; j++) for (let i = 0; i < CN; i++) CAN[j * CN + i] = seabed(CO + i * CS, CO + j * CS); });
  jobs.push(() => { // height map for swimmers; the arch is left out, they may go through it
    const gate = (x, z, r) => Math.abs(z - 9.6) < r && x > -3.3 && x < 4;
    for (let v = 0; v < rock.n; v++) { const x = rock.P[v * 3], y = rock.P[v * 3 + 1], z = rock.P[v * 3 + 2]; if (Math.abs(x) > 21 || Math.abs(z) > 21 || gate(x, z, 2.3) && y > seabed(x, z) + .5) continue; const i = Math.round((x - CO) / CS), j = Math.round((z - CO) / CS); if (i >= 0 && j >= 0 && i < CN && j < CN) { const k = j * CN + i; if (y > CAN[k]) CAN[k] = y; } }
    for (const p of placed) if (p[5]) { const r = p[2] * (p[4] == 'whip' || p[4] == 'fan' ? .5 : .95), i0 = Math.max(0, Math.floor((p[0] - r - CO) / CS)), i1 = Math.min(CN - 1, Math.ceil((p[0] + r - CO) / CS)), j0 = Math.max(0, Math.floor((p[1] - r - CO) / CS)), j1 = Math.min(CN - 1, Math.ceil((p[1] + r - CO) / CS)); if (gate(p[0], p[1], 2.3)) continue; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(CO + i * CS - p[0], CO + j * CS - p[1]) < r + CS * .5) CAN[j * CN + i] = Math.max(CAN[j * CN + i], p[3]); }
    // no step steeper than 1.6 : 1, so a gently climbing fish always clears it
    const s = CS * 1.6; for (let t = 0; t < 2; t++) { for (let j = 0; j < CN; j++) for (let i = 1; i < CN; i++) CAN[j * CN + i] = Math.max(CAN[j * CN + i], CAN[j * CN + i - 1] - s); for (let j = 0; j < CN; j++) for (let i = CN - 2; i >= 0; i--) CAN[j * CN + i] = Math.max(CAN[j * CN + i], CAN[j * CN + i + 1] - s); for (let j = 1; j < CN; j++) for (let i = 0; i < CN; i++) CAN[j * CN + i] = Math.max(CAN[j * CN + i], CAN[(j - 1) * CN + i] - s); for (let j = CN - 2; j >= 0; j--) for (let i = 0; i < CN; i++) CAN[j * CN + i] = Math.max(CAN[j * CN + i], CAN[(j + 1) * CN + i] - s); }
    canReady = true;
  });

  // ---- light: voxels of how much stuff is where, then a walk towards the sun and a few towards the open water from every vertex
  let vox = new Float32Array(VW * VW * VH);
  const splat = (b, gain, u0, u1) => { const P = b.P, I = b.I; for (const u of b == rock ? [[0, u0, u1 - u0]] : b.units.slice(u0, u1)) for (let t = u[1], e = t + u[2]; t < e; t += 3) { // each colony once, in its finest model
    const a = I[t] * 3, d = I[t + 1] * 3, c = I[t + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2]; if (Math.abs(ax - VO - VW * VX / 2) > 13 || Math.abs(az - VZ - VW * VX / 2) > 13 || ay < VY - 1) continue; const ux = P[d] - ax, uy = P[d + 1] - ay, uz = P[d + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az, cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, area = Math.sqrt(cx * cx + cy * cy + cz * cz) * .5, m = Math.max(1, Math.ceil(Math.sqrt(area) / VX * 1.8)), w = area / (m * m) * gain / (VX * VX);
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { let p = (i + .33) / m, q = (j + .33) / m; if (p + q > 1) { p = 1 - p; q = 1 - q; } const X = Math.floor((ax + ux * p + vx * q - VO) / VX), Y = Math.floor((ay + uy * p + vy * q - VY) / VX), Z = Math.floor((az + uz * p + vz * q - VZ) / VX); if (X >= 0 && Y >= 0 && Z >= 0 && X < VW && Y < VH && Z < VW) vox[(Y * VW + Z) * VW + X] += w; }
  } };
  for (let q = 0; q < 10; q++) jobs.push(() => { const c = (n, i, k = 1) => Math.floor(n / k * i / 10) * k; splat(rock, 1.6, c(rock.ni, q, 3), c(rock.ni, q + 1, 3)); splat(hard, .55, c(hard.units.length, q), c(hard.units.length, q + 1)); splat(soft, .16, c(soft.units.length, q), c(soft.units.length, q + 1)); if (q == 9) for (let i = 0; i < vox.length; i++) if (vox[i] > 0) vox[i] = Math.min(vox[i], 2.2); });
  const march = (x, y, z, dx, dy, dz, t0, step, n, grow) => { let s = 0, t = t0; for (let i = 0; i < n; i++) { const X = ((x + dx * t - VO) / VX) | 0, Y = ((y + dy * t - VY) / VX) | 0, Z = ((z + dz * t - VZ) / VX) | 0; if (Y >= VH || X < 0 || Z < 0 || X >= VW || Z >= VW) break; if (Y >= 0) s += vox[(Y * VW + Z) * VW + X] * step / VX; if (s > 5) return 0; t += step; step *= grow; } return Math.exp(-s); };
  const DIRS = [[0, 1, 0], [.8, .5, .3], [-.5, .5, .75], [-.62, .5, -.62], [.45, .5, -.8]].map((d) => nr(...d));
  const bake = (b, v0, v1, own) => { const W = ctx.water.W, lx = W[12], ly = W[13], lz = W[14]; for (let v = v0; v < v1; v++) {
    const x = b.P[v * 3], y = b.P[v * 3 + 1], z = b.P[v * 3 + 2]; if (Math.abs(x - VO - VW * VX / 2) > 12.6 || Math.abs(z - VZ - VW * VX / 2) > 12.6 || y < VY) continue; const nx = b.N[v * 4] / 127, ny = b.N[v * 4 + 1] / 127, nz = b.N[v * 4 + 2] / 127, nl = nx * lx + ny * ly + nz * lz, o = own;
    b.N[v * 4 + 3] = Math.round(127 * march(x + nx * o, y + ny * o, z + nz * o, lx, ly, lz, nl > .1 || !b.thin ? o * .9 : o * 1.3, VX * .8, 44, 1.035));
    let a = 0, w = 0; for (const d of DIRS) { let ex = d[0] + nx * .8, ey = d[1] + ny * .8, ez = d[2] + nz * .8; const l = 1 / (Math.hypot(ex, ey, ez) || 1); ex *= l; ey *= l; ez *= l; const g = Math.max(0, ex * nx + ey * ny + ez * nz) + .12; a += g * march(x + nx * o, y + ny * o, z + nz * o, ex, ey, ez, o * .8, VX, 7, 1.3); w += g; }
    b.C[v * 4 + 3] = Math.round(b.C[v * 4 + 3] * mix(.40, 1, a / w));
  } };
  soft.thin = true;
  for (const [b, m, own] of [[rock, 8, .2], [hard, 44, .19], [soft, 20, .17]]) for (let q = 0; q < m; q++) jobs.push(() => bake(b, Math.floor(b.n * q / m), Math.floor(b.n * (q + 1) / m), own));

  // ---- index lists: one for each level of detail, in the order of the stretches, so that neighbours along the way are one run
  const box = new Float32Array(NS * 6), ball4 = new Float32Array(NS * 4).fill(-1); for (let i = 0; i < NS * 6; i++) box[i] = i % 6 < 3 ? 1e9 : -1e9;
  for (const pt of parts) { const b = pt.bag; let I, n = 0, by, k = 0;
    jobs.push(() => {
      if (b == rock) { const cnt = new Uint32Array(NS + 1), P = b.P, S = b.I, of = (t) => stretch(P[S[t] * 3], P[S[t] * 3 + 2]); for (let t = 0; t < b.ni; t += 6) cnt[of(t) + 1] += 6; for (let c = 0; c < NS; c++) cnt[c + 1] += cnt[c]; const w = cnt.slice(), J = new Uint32Array(b.ni); for (let t = 0; t < b.ni; t += 6) { const c = of(t); for (let j = 0; j < 6; j++) J[w[c]++] = S[t + j]; } b.I = J; b.units = []; for (let c = 0; c < NS; c++) if (cnt[c + 1] > cnt[c]) b.units.push([c, cnt[c], cnt[c + 1] - cnt[c]]); }
      by = b.units.sort((p, q) => p[0] - q[0]); const top = b == rock ? 1 : 3;
      for (let l = 0; l < 3; l++) { const at = pt.at[l]; let j = 0; for (let c = 0; c < NS; c++) { at[c] = n; while (j < by.length && by[j][0] == c) { if (l < top && l >= (top > 1 ? LOW[c] : 0)) n += by[j][2 + l * 2]; j++; } } at[NS] = n; }
      I = new Uint32Array(n); n = 0;
    });
    for (let l = 0; l < (b == rock ? 1 : 3); l++) for (let q = 0; q < 4; q++) jobs.push(() => { const P = b.P;
      for (let e = Math.floor(by.length * (q + 1) / 4), j = Math.floor(by.length * q / 4); j < e; j++) { const u = by[j], c = u[0]; if (b != rock && l < LOW[c]) continue; const a = u[1 + l * 2], m = u[2 + l * 2]; I.set(b.I.subarray(a, a + m), n); n += m;
        if (l == (b == rock ? 0 : LOW[c])) for (let i = a; i < a + m; i++) { const v = b.I[i] * 3; for (let j = 0; j < 3; j++) { const q = P[v + j]; if (q < box[c * 6 + j]) box[c * 6 + j] = q; if (q > box[c * 6 + 3 + j]) box[c * 6 + 3 + j] = q; } } } });
    jobs.push(() => {
      const at = b.attrs(), ix = new BufferAttribute(I, 1); for (const o of [...pt.main, ...(pt.old || []), ...(pt.fresh || [])]) { const g = new BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(ix); g.boundingSphere = o.geometry.boundingSphere; g.setDrawRange(0, 3); o.geometry = g; }
      pt.ready = n > 0; I = by = null; b.P = b.N = b.C = b.A = b.E = b.I = b.units = null;
    });
  }
  jobs.push(() => { vox = tg.list = null; for (let c = 0; c < NS; c++) { const o = c * 6; if (box[o] > box[o + 3]) continue; let r = 0; for (let j = 0; j < 3; j++) { ball4[c * 4 + j] = (box[o + j] + box[o + 3 + j]) / 2; r += (box[o + 3 + j] - box[o + j]) ** 2; } ball4[c * 4 + 3] = Math.sqrt(r) / 2 + .1; } });

  // ---- every frame: which stretches are in view, at which level, and the runs of the index lists that show them
  const lev = new Uint8Array(NS), to = new Uint8Array(NS), vis = new Uint8Array(NS), runs = new Int32Array(900), runAt = new Float32Array(450), eye = new Float32Array(3); let quality = ctx.quality, snap = true, turn = 1;
  // stretches with vis = want, at the level in A, go to the meshes of a pool; gap = how many indices of hidden stretches may be drawn along to save a draw
  function show(pool, at, A, want, gap) {
    let n = 0; for (let l = 0; l < 3; l++) { const T = at[l]; let s = -1, e = 0, m = 1e9; for (let c = 0; c < NS; c++) { const a = T[c], b = T[c + 1]; if (a == b) continue; const v = vis[c];
      if (v && (!want || v == want) && A[c] == l) { if (s >= 0 && a - e > gap) { runAt[n >> 1] = m; runs[n++] = s; runs[n++] = e; s = -1; } if (s < 0) { s = a; m = 1e9; } e = b; const k = c * 4; m = Math.min(m, Math.hypot(ball4[k] - eye[0], ball4[k + 1] - eye[1], ball4[k + 2] - eye[2]) - ball4[k + 3] * .5); } else if (v && s >= 0) { runAt[n >> 1] = m; runs[n++] = s; runs[n++] = e; s = -1; } }
      if (s >= 0) { runAt[n >> 1] = m; runs[n++] = s; runs[n++] = e; } }
    if (n > pool.length * 2 && gap < 1e8) return show(pool, at, A, want, gap * 3 + 900);
    for (let i = 0; i < pool.length; i++) { const o = pool[i], on = i * 2 < n; o.visible = on; if (on) { o.renderOrder = (o.userData.base ??= o.renderOrder) + cl(runAt[i] / 40, 0, .9); const r = o.geometry.drawRange, last = i == pool.length - 1; r.start = runs[i * 2]; r.count = runs[last && n > pool.length * 2 ? n - 1 : i * 2 + 1] - r.start; } }
  }
  const ZERO = new Uint8Array(NS);
  function update(dt, time, cam) {
    if (!parts[2].ready) return; eye[0] = cam[0]; eye[1] = cam[1]; eye[2] = cam[2]; const d0 = REACH[0] * (quality < .5 ? .3 : quality < .8 ? .65 : 1), d1 = REACH[1] * (quality < .5 ? .45 : quality < .8 ? .75 : 1), idle = turn >= 1 || snap; let any = 0;
    if (!idle) { turn += dt / 1.1; if (turn >= 1) for (let c = 0; c < NS; c++) lev[c] = to[c]; }
    for (let c = 0; c < NS; c++) {
      const k = c * 4, r = ball4[k + 3]; if (r < 0) { vis[c] = 0; continue; } const v = inView(cam, ball4[k], ball4[k + 1], ball4[k + 2], r) ? 1 : 0;
      if (idle) { const o = c * 6, x = Math.max(box[o] - cam[0], 0, cam[0] - box[o + 3]), y = Math.max(box[o + 1] - cam[1], 0, cam[1] - box[o + 4]), z = Math.max(box[o + 2] - cam[2], 0, cam[2] - box[o + 5]), d = Math.sqrt(x * x + y * y + z * z), was = lev[c]; let l = d < d0 * (was < 1 ? 1.12 : 1) ? 0 : d < d1 * (was < 2 ? 1.06 : 1) ? 1 : 2; if (l < LOW[c]) l = LOW[c];
        to[c] = l; if (l != was) { if (snap || !v) lev[c] = l; else any = 1; } }
      vis[c] = v ? lev[c] != to[c] && turn < 1 ? 2 : 1 : 0;
    }
    if (idle && any) { turn = 0; for (let c = 0; c < NS; c++) if (vis[c] && lev[c] != to[c]) vis[c] = 2; } if (idle) snap = false;
    X0[0] = X1[0] = turn;
    for (let i = 0; i < 3; i++) { const p = parts[i]; if (i == 2) { show(p.main, p.at, ZERO, 0, 3000); continue; } show(p.main, p.at, lev, 1, 3000); show(p.old, p.at, lev, 2, 0); show(p.fresh, p.at, to, 2, 0); }
  }
  const setQuality = (q) => { quality = q; uL[0] = q < .5 ? 0 : q < .8 ? .6 : 1; }; setQuality(quality); // under .8 simpler models for what is further off, under .5 for nearly everything and fewer texture reads
  return { objects, jobs, dive: 0, focus, setQuality, start() { snap = true; }, update };
}
