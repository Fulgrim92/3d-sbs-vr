// The abyss. Dive 3: a field of black smokers on pillow lava with giant tube worms, mussels, vent crabs, yeti crabs, shrimps and eelpouts.
// Dive 2: what drifts and flashes far off in the midnight zone.
//
// export ground(x, z)     height of the sea bed of dive 3 (also ctx.ground there)
// export create(ctx)      see core.js. Dive 3 uses the small lamps 0..3 of the water as vent glow; dive 2 uses none.
// The object also carries touch(x, y, z, reach): startles the worms there, the alarm runs outwards. probe = 0 fish, 1 crab, 2 yeti crab for focus.
// It warms the water table of dive 3 a little (ctx.water.p: c, power, sea, up; then set()); an integrator who sets c[0] <= .2 keeps his own.
// setQuality(q): 1 = all; .6 = one step less through the smoke, fewer fine worms; .4 = no smoke far off, less noise on the rock; .2 = no shimmer either.
// Scenery uses its own cheaper light (lite and lit below), worked out per vertex; the animals use shade() of water.js.
// Mats: orange threads over the hottest seep in the middle, white ones round it, the "fried egg" of Guaymas Basin (search summary only).
// White mats and rust on grey sulphide: Bastille chimneys, Endeavour (Lin et al. 2016, search summary only).
// Shelves (flanges) that hold a pool of hot water upside down under them, a wavering mirror: as on the edifices of Endeavour (from memory, not opened).
// Room for the camera: along the way in path.js everything stays .8 m clear. The ground net, SITES, THICKETS and big stones are laid out round that way.
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, BufferGeometry, Sphere, WebGLRenderTarget, RawShaderMaterial, GLSL3, NoBlending, Mesh, Camera, RGBAFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { ORD, Movers, inView, fix } from './core.js';
import { offWay } from './path.js';
import { loft, fin, ball, tube, sheet, curve, mirror, merge, join, normals, place, n as lod, smooth } from './mesh.js';

// ---- numbers. "estimate" = chosen by eye, no source
const PLUME = {
  alpha: .10,       // entrainment. .11 near the source at Dante, Endeavour (Lavelle et al. 2013); .11 +- .034 for steady plumes (review quoted by a JFM paper; search summaries)
  // orifices .02 to .1 m wide, exit speed about .5 to 2 m/s (Crone et al. 2008, search summary)
  g1: 3.4,          // buoyancy of 350 C fluid in 2 C sea water, m/s2 (estimate from densities of about .67 and 1.04)
  coef: 4.7,        // speed on the axis = 4.7 (buoyancy flux)^(1/3) height^(-1/3), textbook plume law (from memory, not opened)
  eddy: .55,        // big eddies travel at about half the speed on the axis (estimate)
  U: .055           // bottom current, m/s: 5.5 cm/s mean at the East Pacific Rise, 9 50 N (Adams et al. 2011, search summary)
};
const WORM = {
  // Riftia pachyptila: tube to 3 m, body 4 cm across (reference values); up to 2000 per m2 (Shank et al. 1998, quoted in a search summary)
  R: .019, plume: .225, // tube radius and gill plume length at scale 1 (plume: estimate)
  pull: .13,        // seconds to pull in (estimate: giant-axon escape of tube worms is a fraction of a second)
  hold: [3, 8], out: 7, // seconds hidden, seconds to come out again (estimate)
  wave: .75         // m/s at which alarm runs through a thicket (estimate)
};
const CRAB = {
  W: .05,           // shell width, m: Bythograea thermydron 21 to 28 mm in one study (search summary), adults larger (estimate)
  U: .055,          // walking speed, m/s; a rock crab under water was filmed at .09 (Martinez, Full and Koehl 1999)
  step: .050,       // travel per leg cycle, m (estimate), so 1.1 cycles a second
  duty: .54         // share of the cycle a foot stands: over .5 in air, under .46 in water for a shore crab (Hui 1992); slow walk in between
};
// Kiwa hirsuta, the yeti crab of Pacific vents. Its measures are not known to me: these are those of its relative Kiwa puravida (Thurber et al. 2011),
// shell length without beak 30 mm, claws 2.6 times that. The slow waving of the claws is seen in K. puravida too; rate = estimate
const YETI = { L: .034, wave: .22 };
const POUT = {
  L: .24,           // Thermarces cerberus, to 21.8 cm without the tail fin (FishBase)
  U: .13,           // .55 body lengths a second (estimate; eels were measured at .5 to 2, Tytell 2004)
  St: .36,          // American eel (Tytell and Lauder 2004, quoted in PMC2981590)
  sweep: .17, wave: .75, turn: 1.1, acc: .12, bank: .15, bankMax: .3, pitchMax: .5, ease: .35 // beat = St U / (sweep L) = 1.1 Hz
};

// ---- small tools
const TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t;
const hs = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function vn(x, y, z) { // smooth value noise, -1..1
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); x -= a; y -= b; z -= c; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z);
  return 2 * mix(mix(mix(hs(a, b, c), hs(a + 1, b, c), x), mix(hs(a, b + 1, c), hs(a + 1, b + 1, c), x), y), mix(mix(hs(a, b, c + 1), hs(a + 1, b, c + 1), x), mix(hs(a, b + 1, c + 1), hs(a + 1, b + 1, c + 1), x), y), z) - 1;
}
const fb = (x, y, z) => vn(x, y, z) * .55 + vn(x * 2.1 + 7, y * 2.1, z * 2.1) * .3 + vn(x * 4.3, y * 4.3 + 3, z * 4.3) * .15;
// quaternion with up = (ux,uy,uz) and forward as near as possible to (fx,fy,fz)
const QI = new Float64Array(6); // up, forward: handed over in an array, so nothing is left on the heap
function quatUp(Q, k, ux, uy, uz, fx, fy, fz) { QI[0] = ux; QI[1] = uy; QI[2] = uz; QI[3] = fx; QI[4] = fy; QI[5] = fz; quatIn(Q, k); }
function quatIn(Q, k) {
  const ux = QI[0], uy = QI[1], uz = QI[2]; let fx = QI[3], fy = QI[4], fz = QI[5];
  let d = fx * ux + fy * uy + fz * uz; fx -= ux * d; fy -= uy * d; fz -= uz * d; d = 1 / (Math.sqrt(fx * fx + fy * fy + fz * fz) || 1); fx *= d; fy *= d; fz *= d;
  const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx, t = rx + uy + fz; let x, y, z, w, s; // columns right, up, forward
  if (t > 0) { s = Math.sqrt(t + 1) * 2; w = .25 * s; x = (uz - fy) / s; y = (fx - rz) / s; z = (ry - ux) / s; }
  else if (rx > uy && rx > fz) { s = Math.sqrt(1 + rx - uy - fz) * 2; w = (uz - fy) / s; x = .25 * s; y = (ux + ry) / s; z = (fx + rz) / s; }
  else if (uy > fz) { s = Math.sqrt(1 + uy - rx - fz) * 2; w = (fx - rz) / s; x = (ux + ry) / s; y = .25 * s; z = (fy + uz) / s; }
  else { s = Math.sqrt(1 + fz - rx - uy) * 2; w = (ry - ux) / s; x = (fx + rz) / s; y = (fy + uz) / s; z = .25 * s; }
  Q[k] = x; Q[k + 1] = y; Q[k + 2] = z; Q[k + 3] = w;
}

// a swarm hands its finest models out by index; this moves the switching distances so the nearest animals always get them
function fit(s, far0, far1) { for (let l = 0; l < s.levels - 1; l++) { const far = l ? far1 : far0, over = s.cnt[l] >= s.cap[l]; s.dist[l] = over ? s.dist[l] * .965 : Math.min(far * far, s.dist[l] * 1.006 + .0005); } }

// ---- where things stand: x, z of the chimney groups and worm thickets
const SITES = [ // x, z, height of the mound under it, mound radius
  [2.3, 7.6, .75, 2.6], [-4.3, 5.6, .5, 2.0], [-1.55, 4.1, .22, 1.1], [1.6, 1.75, .12, .9], [-6.4, -4.4, .5, 2.2], [5.6, -5.6, .6, 2.2], [-.2, -9.6, .8, 2.6], [-2.75, -4.9, .2, 1.1], [-12, 8, .9, 3], [11.5, 4.5, .9, 3], [7.3, -.7, .5, 1.9], [-7.4, .3, .5, 1.9]];
const THICKETS = [[.80, 3.55, .72, 112], [-2.75, 1.7, .74, 104], [2.55, -2.8, .66, 86], [.0, 6.55, .70, 72], [3.3, 3.7, .46, 56], [-1.5, -4.35, .58, 72], // x, z, radius, worms. Crabs and fish live at the first six
  [.30, 2.25, .24, 13], [-1.95, -.1, .22, 12], [2.35, .1, .40, 36], [-4.55, -.25, .44, 40], [1.05, -4.75, .38, 32]];
// more of them all round, wherever there is room beside the way, the chimneys, the crack, the whale's bones (BONES) and the young lava (LAVA)
export const BONES = [-3.75, 3.0, -9.6, 3.5], LAVA = [9.5, 2.3, 2.7];
{ const f = (x) => -2.05 - .22 * x + .42 * Math.sin(x * .7 + .4) + .16 * Math.sin(x * 1.9 + 1); for (let i = 0; i < 4000 && THICKETS.length < 52; i++) { const h = (k) => { let v = Math.imul(i + 11, 374761393) ^ Math.imul(k, 668265263); v = Math.imul(v ^ v >>> 13, 1274126177); return ((v ^ v >>> 16) >>> 0) / 4294967296; }, a = h(1) * 6.2832, d = 1.2 + 9.5 * h(2) ** .8, x = Math.sin(a) * d, z = 1.8 + Math.cos(a) * d * 1.15, R = .30 + .55 * h(3) ** 1.5;
  if (offWay(3, x, z) < R + .85 || Math.abs(z - f(x)) < R + .45 || Math.hypot(x - LAVA[0], z - LAVA[1]) < LAVA[2] + .6 || x < BONES[0] + .7 && x > BONES[2] - .5 && Math.abs(z - 3.2) < R + 1.15 || SITES.some((s) => Math.hypot(x - s[0], z - s[1]) < s[3] * .55 + R * .7) || THICKETS.some((s) => Math.hypot(x - s[0], z - s[1]) < s[2] + R + .12)) continue; THICKETS.push([x, z, R, Math.round(R * R * 190)]); } }
// light of the vents: x, y, z, reach (m), strength. An estimate for the film: a real vent is lit by nothing but its faint heat glow
const GLOWS = [[-1.55, .3, 3.9, 2.6, 1.5], [1.7, 3.6, 6.4, 4.4, 2.2], [-4.0, 2.4, 5.0, 4.2, 2.3], [-2.6, .3, -4.6, 3.2, 1.7], [5.0, .1, -4.6, 3.6, 2.1], [-5.7, .4, -3.9, 3.6, 2.0], [6.3, .5, -.6, 3.4, 2.1], [-6.4, .5, .7, 3.4, 2.1], [.6, -2.75, -2.25, 1.9, 2.0], [-2.9, -2.7, -1.75, 1.9, 1.8], [1.6, -.5, 1.2, 1.6, .9], [.4, .9, -8.6, 4.2, 2.2], [1.95, .8, 6.35, 1.3, .8], [9.3, .9, 2.4, 7.5, 0]]; // the last one is the lava, 0 until it breaks out (ctx.lava, set by more-vents.js)
// other vent fields far out in the dark, seen only as light in the water behind the chimneys: degrees round from +z, height above the horizon, width, strength, warmth
const FAR = [[24, 5, 24, 1, .8], [-20, 3, 17, .7, .5], [68, 3, 15, .75, .9], [106, 6, 22, 1, .6], [151, 4, 17, .85, .9], [196, 7, 25, 1, .5], [241, 3, 16, .8, .9], [284, 6, 22, 1, .7]];

// ---- sea bed: heaped pillows, crossed by a fissure behind the viewer
const fissure = (x) => -2.05 - .22 * x + .42 * Math.sin(x * .7 + .4) + .16 * Math.sin(x * 1.9 + 1);
let crease = 0;
const REACH = 6.5; // the pillows repeat every 13 m, as the relief map does
function broad(x, z) { // the lie of the land without the pillows
  let y = -1.95 + .16 * Math.sin(x * .41 + 1.2) * Math.cos(z * .36) + .10 * Math.sin(x * .9 - z * .7 + 2);
  for (let i = 0; i < SITES.length; i++) { const s = SITES[i], a = x - s[0], b = z - s[1]; y += s[2] * Math.exp(-(a * a + b * b) / (s[3] * s[3])); }
  const r2 = x * x + z * z; y += .0024 * Math.max(0, r2 - 60); if (r2 > 90) y += smooth(90, 330, r2) * (1.5 * vn(x * .17 + 5, 3, z * .17) + .8 * vn(x * .43, 4, z * .43)); if (y > 6) y = 6;
  return y;
}
function raw(x, z) {
  let y = broad(x, z);
  // pillows: domes on a jittered grid, each a little stretched, the highest one wins (the same sum as in F_RELIEF)
  const c = REACH / 8, X = Math.floor(x / c), Z = Math.floor(z / c); let top = 0;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
    const a1 = X + i & 15, b1 = Z + j & 15, h = hs(a1, 5, b1), g = hs(a1, 9, b1), dx = x - (X + i + .5 + (h - .5) * .8) * c, dz = z - (Z + j + .5 + (g - .5) * .8) * c, a = h * 40 + g * 11, ca = Math.cos(a), sa = Math.sin(a);
    const u = (dx * ca + dz * sa) / (.52 + .30 * g), v = (dz * ca - dx * sa) / (.36 + .18 * h), q = 1 - u * u - v * v; if (q > 0) { const t = (1 - (1 - q) ** 1.7) * q ** .12 * (.14 + .17 * hs(a1, 3, b1)); if (t > top) top = t; }
  }
  y += top; crease = top;
  const f = Math.abs(z - fissure(x)) / 1.02, w = .30 + .13 * Math.sin(x * 1.3) + .08 * Math.sin(x * 3.1 + 2), e = smooth(w + .16, w - .10, f + top * .35) * smooth(9, 6, Math.abs(x)); // open crack
  y -= e * (1.25 + .3 * Math.sin(x * 2.1)); crease *= 1 - e;
  return y;
}
// the mesh and ground() share one table, so feet stand on what you see
// rings are ellipses round the viewer's way (foci at its two ends), so the net is fine all along it and coarse far off
const RINGS = 58, SPOKES = 108, R1 = 34, ZC = 2, FS = 3.7, DM = Math.asinh(R1 / FS) / (RINGS - 1);
const ex = (i, a) => FS * Math.sinh(i * DM) * Math.cos(a), ez = (i, a) => ZC + FS * Math.cosh(i * DM) * Math.sin(a);
let H = null, CR = null;
function table() {
  H = new Float32Array(RINGS * SPOKES); CR = new Float32Array(RINGS * SPOKES);
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SPOKES; j++) { const a = j / SPOKES * TAU; H[i * SPOKES + j] = raw(ex(i, a), ez(i, a)); CR[i * SPOKES + j] = crease; }
}
const GI = new Float64Array(3); // in and out through an array, so calling it every frame leaves nothing on the heap
function look() {
  const x = GI[0], z = GI[1] - ZC, d1 = Math.sqrt(x * x + (z + FS) * (z + FS)), d2 = Math.sqrt(x * x + (z - FS) * (z - FS)), c = Math.max(1, (d1 + d2) / (2 * FS)), f = Math.log(c + Math.sqrt(c * c - 1)) / DM, i = Math.min(RINGS - 2, Math.floor(f)), t = Math.min(1, f - i);
  let v = Math.asin(cl((d1 - d2) / (2 * FS), -1, 1)); if (x < 0) v = Math.PI - v; v *= SPOKES / TAU; if (v < 0) v += SPOKES; let j = Math.floor(v); v -= j; j %= SPOKES; const k = (j + 1) % SPOKES, a = i * SPOKES, b = a + SPOKES;
  GI[2] = (H[a + j] * (1 - v) + H[a + k] * v) * (1 - t) + (H[b + j] * (1 - v) + H[b + k] * v) * t;
}
export function ground(x, z) { if (!H) table(); GI[0] = x; GI[1] = z; look(); return GI[2]; }
// normals of the mesh leave the pillows out: those come from the relief map
function slab(x, z) { const f = Math.abs(z - fissure(x)) / 1.02, w = .30 + .13 * Math.sin(x * 1.3) + .08 * Math.sin(x * 3.1 + 2); return broad(x, z) - smooth(w + .16, w - .10, f) * smooth(9, 6, Math.abs(x)) * 1.25; }
function groundMesh() {
  if (!H) table();
  const p = [], q = [], c = [], N = [], I = [];
  const tint = (x, y, z, cr) => { // rust, white mats, sediment, light reaching the spot
    let near = 0; for (let i = 0; i < SITES.length; i++) { const s = SITES[i]; near = Math.max(near, Math.exp(-((x - s[0]) ** 2 + (z - s[1]) ** 2) / (s[3] * s[3] * .8))); }
    let worm = 0; for (const s of THICKETS) worm = Math.max(worm, Math.exp(-((x - s[0]) ** 2 + (z - s[1]) ** 2) / (s[2] * s[2] * 2.2)));
    const m = fb(x * 1.1, 2, z * 1.1), fi = Math.abs(z - fissure(x)); c.push(cl(near * .9 + m * .5 - .1, 0, 1), cl(Math.max(worm, near * .7, Math.exp(-fi * fi * 5) * .45) * (1 + 1.4 * vn(x * 2.3, 8, z * 2.3)) - .2, 0, 1), cl(.35 + .7 * fb(x * .5, 5, z * .5) - near, 0, 1), .22 + .78 * smooth(.0, .15, cr)); };
  return (i0, i1) => {
  for (let i = i0; i < i1; i++) for (let j = 0; j < SPOKES; j++) {
    const a = j / SPOKES * TAU, x = ex(i, a), z = ez(i, a), e = Math.max(.035, i * .0024), k = i * SPOKES + j; p.push(x, H[k], z); q.push(0, 0, 0, 0);
    const nx = (slab(x - e, z) - slab(x + e, z)) / (2 * e), nz = (slab(x, z - e) - slab(x, z + e)) / (2 * e), l = 1 / Math.hypot(nx, 1, nz); N.push(nx * l, l, nz * l); tint(x, H[k], z, CR[k]);
  }
  if (i1) return null;
  const at = (i, j) => i * SPOKES + j % SPOKES;
  for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SPOKES; j++) { const a = at(i, j), b = at(i, j + 1), d = at(i + 1, j), e = at(i + 1, j + 1); if ((i + j) & 1) I.push(a, b, d, b, e, d); else I.push(a, e, d, a, b, e); }
  return { p, q, i: I, c, n: Float32Array.from(N) };
  };
}

// ---- chimneys. part.w = heat (glowing inside, shimmering), part.x, part.y * 24 = place on the crust map, part.z = id (0 crust, 1 flange, 2 beehive)
// + 8 * how often the map goes round. The map keeps its proportions: it shrinks with the column, as the knobs do. color: r rust, g mats, a light that gets in
const lerp3 = (a, b, t) => { a[0] += (b[0] - a[0]) * t; a[1] += (b[1] - a[1]) * t; a[2] += (b[2] - a[2]) * t; };
const TILE = .55; // metres of rock per map
function crust(x, y, z, bump, k, seep) { // where rust and mats lie
  return [cl(.40 + .75 * fb(x * 1.1 + 9, y * .7 + k, z * 1.1), 0, 1), cl(.21 + .62 * fb(x * 1.25 + 2, y * .85 - k, z * 1.25) + bump * .10 + seep, 0, 1), 0]; }
const round = (r) => Math.max(2, Math.round(TAU * r / TILE));
const LAST = [0, 0, 0]; // where the last column ended
function column({ x, z, y = ground(x, z) - .35, h, r, lean = [0, 0], seg = [40, 24], k = 1, rough = 1, mouth = .035, open = true, seep = 0, id = 0, ribs = 0 }) {
  const R = curve(r), nk = Math.round(k * 10), nu = seg[0], nv = seg[1], ex = open ? 4 : 0, o = [], c = [], wrap = round(R(.45, o)[0]); let vv = rnd01(k) * 2, row = -1;
  const part = sheet(nu + ex, nv, false, (u, v, i, j) => {
    const t = Math.min(1, i / nu), a = j == nv ? 0 : v * TAU, ca = Math.cos(a), sa = Math.sin(a), yy = y + h * t; R(t, o); let rad = o[0]; if (i != row) { row = i; if (i) vv += (i <= nu ? h / nu : .03) / Math.max(rad, .03) * wrap / TAU; }
    const bend = t ** 1.6, wx = vn(yy * .9, k * 3.1, 1) * .16 * rad ** .5 * t, wz = vn(yy * .9, k * 5.3, 8) * .16 * rad ** .5 * t, cx = x + lean[0] * bend + wx, cz = z + lean[1] * bend + wz;
    let bump = 0, ny = yy, heat = 0, ao = 1; const m = smooth(1, .93, t) * rough;
    if (ribs) { const w = Math.sin(t * ribs * TAU * .5 + ca * .6); bump = .5 * w; rad *= 1 + (.030 + .022 * vn(ca * 3, yy * 6, sa * 3)) * w + .09 * vn(ca * 1.7, yy * 4, sa * 1.7 + k); ao = .62 + .38 * w; }
    else {
      const s = 1 / Math.max(rad, .12), big = vn(ca * 1.2 + k * 7, yy * 1.3 * Math.min(s, 2), sa * 1.2), led = 1 - Math.abs(vn(ca * .9 + 3, yy * 2.6 + k * 2, sa * .9)), knob = vn((cx + ca * rad) * 5, yy * 4, (cz + sa * rad) * 5) * .7 + vn((cx + ca * rad) * 11, yy * 8, (cz + sa * rad) * 11) * .3;
      // the column is a bundle of pipes grown into one another; each swells, wanders and ends at its own heights
      let pipe = 0; const np = 7; for (let e = 0; e < np; e++) { const w = .42 + .22 * hs(e, 1, nk), at = e / np * TAU + hs(e, 2, nk) * .7 + .35 * vn(yy * .8, e * 3.7, k), x = Math.abs(((a - at) / TAU + 100.5) % 1 - .5) * TAU / w; if (x < 1) pipe = Math.max(pipe, Math.sqrt(1 - x * x) * (.62 + .60 * smooth(-.9, .7, vn(yy * 1.15 * Math.min(s, 2.2) + e * 5, e, k)))); }
      const d = big * .16 + pipe * .36 - .24 + led ** 6 * .13 + knob * .13; bump = cl(d * 3, -1, 1); rad *= 1 + d * m; ny += knob * .08 * rad * m; ao = smooth(-.05, .75, pipe + knob * .3) * .8 + .2;
    }
    if (i == nu) { LAST[0] = cx; LAST[1] = yy; LAST[2] = cz; }
    if (i > nu - 1 && open) { const e = i - nu; rad = [o[0], mouth * 1.12, mouth, mouth * .85, mouth * .3][e]; ny = y + h + [0, .006, -.03, -.09, -.16][e]; heat = [.12, .45, .8, 1, 1][e]; ao = 1; }
    const near = open ? smooth(.45, 0, y + h - yy) : 0, col = crust(cx + ca * rad, yy, cz + sa * rad, bump, k, seep - near * .8 - .22 * smooth(2.5, 5, yy)); if (heat > .4) col[0] = col[1] = 0;
    c.push(col[0], col[1], 0, ao * (.35 + .65 * smooth(-.1, .5, yy - y - .3)));
    return [cx + ca * rad, ny, cz + sa * rad, v, vv / 24, Math.max(heat, near * .3)];
  }, id + 8 * wrap);
  part.c = c; return part;
}
const rnd01 = (k) => hs(Math.round(k * 100), 7, 3);
// a shelf that grows out of the wall and holds hot water, lighter than the sea, under it: a pool turned upside down, its surface a mirror seen from below.
// y = height of that surface, R = radius of the column there, w = how far the shelf reaches, a0 = the way it faces. id 1 rock (map unrolled from above), 3 mirror
const LIP = [[.80, .03], [.86, -.012], [.92, -.042], [.975, -.022], [1, .022], [.99, .07], [.945, .112], [.87, .128], [.74, .118], [.56, .112], [.34, .135], [.08, .215]];
function flange(x, z, y, R, w, a0, k, seg = 44) {
  const nr = LIP.length - 1, c = [], S = [], last = [];
  const reach = (a) => { const g = smooth(-.25, .75, Math.cos(a - a0)), ca = Math.cos(a), sa = Math.sin(a); return R * .72 + g * (R * .22 + w * (.86 + .30 * vn(ca * 1.6 + k * 3, k, sa * 1.6) + .13 * vn(ca * 4.6 + k, 2, sa * 4.6))); };
  const rock = sheet(nr, seg, false, (u, v, i, j) => { i = nr - i; // from the wall outwards and over the lip
    const a = j == seg ? 0 : v * TAU, ca = Math.cos(a), sa = Math.sin(a), rr = reach(a), low = i < 5, L = LIP[i], th = .85 + .5 * vn(ca * 2.4 + k, 5, sa * 2.4), out = smooth(.45, .9, L[0]);
    const rad = R * .5 + (rr - R * .5) * L[0] * (1 + (i > 2 && i < 7 ? .03 * vn(ca * 7 + k, i * .7, sa * 7) : 0)), drip = i > 0 && i < 4 ? (i == 2 ? 1 : .45) * (.02 + .16 * Math.max(0, vn(ca * 6.5 + k * 2, 9, sa * 6.5)) ** 1.6) * smooth(.1, .4, rr - R) : 0;
    const X = x + ca * rad, Z = z + sa * rad, Y = y + L[1] * th - drip + (low ? 0 : .045 * vn(X * 3.1, k, Z * 3.1) + .02 * vn(X * 9, k, Z * 9)) * (1.2 - out * .5);
    if (i == nr) S[j] = rad; else { const q = last[j]; S[j] += Math.hypot(X - q[0], Y - q[1], Z - q[2]) * (i == 0 ? .3 : 1); } last[j] = [X, Y, Z];
    const col = crust(X, Y * 2, Z, low ? -.4 : .1, k, low ? -.25 : .16 * smooth(.95, .7, L[0])); c.push(col[0], col[1], 0, i < 2 ? .35 : low ? .75 : .62 + .38 * smooth(.1, .6, L[0]));
    return [X, Y, Z, .5 + ca * S[j] / TILE / 16, (sa * S[j] / TILE + k % 3) / 24, 0]; }, 1);
  rock.c = c; rock.i = rock.i.map((_, m, I) => I[m % 3 == 1 ? m + 1 : m % 3 == 2 ? m - 1 : m]);
  const d = [], pool = sheet(2, seg, false, (u, v, i, j) => { const a = j == seg ? 0 : v * TAU, ca = Math.cos(a), sa = Math.sin(a), r1 = R * .5 + (reach(a) - R * .5) * .885 * u; d.push(ca * .5 + .5, sa * .5 + .5, 0, 1); return [x + ca * r1, y, z + sa * r1, cl((r1 - R * .85) / .95, 0, 1), 0, 0]; }, 3); pool.c = d;
  return join([rock, pool]);
}

// ---- relief map of the lava, drawn once: slope x, slope z, height above the hollows, variety
const RELIEF = 1024;
const F_RELIEF = /*glsl*/`precision highp float;precision highp int;in vec2 n;out vec4 o;
float hs(int x,int y,int z){uint h=(uint(x)*374761393u)^(uint(y)*668265263u)^(uint(z)*1440662683u);h=(h^(h>>13))*1274126177u;return float(h^(h>>16))/4294967296.;}
int wr(int a,int m){return m>0?((a%m)+m)%m:a;}
// m = lattice cells after which the noise repeats (0: never)
float vn(vec2 p,int k,int m){ivec2 i=ivec2(floor(p)),a=ivec2(wr(i.x,m),wr(i.y,m)),b=ivec2(wr(i.x+1,m),wr(i.y+1,m));vec2 f=fract(p);f=f*f*(3.-2.*f);return 2.*mix(mix(hs(a.x,k,a.y),hs(b.x,k,a.y),f.x),mix(hs(a.x,k,b.y),hs(b.x,k,b.y),f.x),f.y)-1.;}
float fb(vec2 p,int k,int m){return vn(p,k,m)*.5+vn(p*2.+3.1,k,m*2)*.27+vn(p*4.+7.7,k,m*4)*.15+vn(p*8.+1.7,k,m*8)*.08;}
float fb(vec2 p,int k){return fb(p,k,0);}
vec2 layer(vec2 p,int M,float S,int o,vec2 best){
  float c=2.*float(REACHM)/float(M);ivec2 C=ivec2(floor(p/c));float top=best.x,id=best.y;vec2 q=p+.035*vec2(fb(p*3.,21,39),fb(p*3.,22,39));
  for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){ivec2 e0=C+ivec2(i,j),e=ivec2(wr(e0.x,M),wr(e0.y,M));float h=hs(e.x,5+o,e.y),g=hs(e.x,9+o,e.y);
    vec2 d=q-(vec2(e0)+.5+(vec2(h,g)-.5)*.8)*c;float a=h*40.+g*11.,ca=cos(a),sa=sin(a),r1=(.52+.30*g)*S,r2=(.36+.18*h)*S,u=(d.x*ca+d.y*sa)/r1,v=(d.y*ca-d.x*sa)/r2,w=1.-u*u-v*v;
    if(w>0.){float H=(.14+.17*hs(e.x,3+o,e.y))*S,t=(1.-pow(1.-w,1.7))*pow(w,.12)*H;if(o>0)t+=.012;
      // skin of the pillow: ripples across the way it flowed, a split along its back, small buds
      float edge=smoothstep(0.,.25,w),rip=sin((u+.35*v*v)*(17.+9.*h)+fb(d*7.+h*9.,31)*2.5);
      t+=S*edge*(.0085*rip+.020*fb(d*6.+g*20.,32)+.006*fb(d*31.+g*9.,34)-.034*exp(-sq2(v+.18*fb(d*4.,33))*260.)*step(.45,g)*smoothstep(.75,.45,abs(u))
        -.012*smoothstep(.10,.0,abs(fract(u*2.3+.5*fb(d*3.+h*7.,35)+g)-.5))*step(.3,h)); // cooling cracks across
      if(t>top){top=t;id=h;}}}
  return vec2(top,id);
}
vec2 pillow(vec2 p){
  // smaller buds squeezed out between the big ones, then rubble and glass splinters at the bottom
  vec2 h=layer(p,16,1.,0,vec2(0));h=layer(p,42,.36,20,h);float lo=smoothstep(.09,.0,h.x);
  // rubble: angular chips heaped where the pillows meet
  if(lo>0.){vec2 r=p*13.;ivec2 c=ivec2(floor(r));float t=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){ivec2 e0=c+ivec2(i,j),e=ivec2(wr(e0.x,169),wr(e0.y,169));float a=hs(e.x,51,e.y),b=hs(e.x,52,e.y);
    vec2 d=r-vec2(e0)-.5-.7*(vec2(a,b)-.5);float g=a*30.;d=vec2(d.x*cos(g)+d.y*sin(g),d.y*cos(g)-d.x*sin(g));t=max(t,min((.34+.34*b-max(abs(d.x)*(1.+a),abs(d.y)))*3.,1.)*(.4+.6*a));}
    h.x+=lo*.028*max(t,0.);}
  return vec2(h.x+lo*(.016*fb(p*9.,41,117)+.010*fb(p*24.,42,312))+.0030*fb(p*26.,43,338),h.y);
}
void main(){vec2 p=n*float(REACHM);const float e=.018;vec2 h=pillow(p);float x=pillow(p+vec2(e,0)).x,z=pillow(p+vec2(0,e)).x;
  o=vec4(clamp(vec2(x-h.x,z-h.x)/e/5.+.5,0.,1.),clamp(h.x*3.2,0.,1.),h.y);}`.replace(/REACHM/g, REACH).replace('float hs(', 'float sq2(float x){return x*x;}\nfloat hs(');
// crust of a sulphide chimney, one tile that repeats: slope across, slope up, height of the knobs, fine threads for the mats
const F_CRUST = /*glsl*/`precision highp float;precision highp int;precision highp sampler3D;uniform sampler3D tN;in vec2 n;out vec4 o;
float hs(ivec2 c,int m,int k){c=((c%m)+m)%m;uint h=(uint(c.x)*374761393u)^(uint(k)*668265263u)^(uint(c.y)*1440662683u);h=(h^(h>>13))*1274126177u;return float(h^(h>>16))/4294967296.;}
float vn(vec2 p,float k){return textureLod(tN,vec3(p,k*.137),0.).r;} // the app's own noise volume repeats at every whole number, and so does the tile
// knobs: the highest of jittered domes, m to a tile
float knob(vec2 p,int m,int k,float r0){p*=float(m);ivec2 c=ivec2(floor(p));float t=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){ivec2 e=c+ivec2(i,j);
  vec2 d=p-vec2(e)-.5-.7*(vec2(hs(e,m,k),hs(e,m,k+1))-.5);float r=r0*(.55+.6*hs(e,m,k+2));t=max(t,sqrt(max(1.-dot(d,d)/(r*r),0.))*(.45+.55*hs(e,m,k+3)));}return t;}
float rg(float x){x=1.-abs(x*2.-1.);return x*x;}
float crust(vec2 p){
  vec2 w=p+.050*(vec2(vn(p*1.,1.),vn(p*1.,2.))-.5)+.016*(vec2(vn(p*4.,3.),vn(p*4.,4.))-.5);
  // clusters of knobs, only where mineral has grown freely; the rest is crumbly, porous and drawn out downwards
  float s0=vn(p*1.,50.)*.65+vn(p*2.,51.)*.35,grow=smoothstep(.40,.60,s0),b=knob(w,7,20,.80),c=knob(w+.02*b,17,30,.80),e=knob(w,41,40,.75);
  float run=rg(vn(vec2(w.x*3.,w.y*2.),40.))*.6+rg(vn(vec2(w.x*6.,w.y*3.),41.))*.4,crumb=vn(w*3.,42.)*.45+rg(vn(w*6.,43.))*.30+vn(w*13.,44.)*.25;
  float h=mix(run*.34+crumb*.42,b*.30+c*.24*(.4+.6*b)+.16,grow)+e*.085*(.4+.6*c)+.05*vn(w*24.,45.);
  // ledges where the crust has flaked off, vent holes
  float t=vn(p*2.,52.)*.6+vn(p*5.,53.)*.4;h+=smoothstep(.44,.47,t)*.10+smoothstep(.58,.61,t)*.09;
  return h-.26*smoothstep(.86,.97,knob(p+.5,5,60,.30))*(1.-grow);
}
void main(){vec2 p=n*.5+.5;const float e=.0016;float h=0.,x=0.,y=0.;
  for(int i=0;i<3;i++){float v=crust(p+vec2(i==1?e:0.,i==2?e:0.));if(i==0)h=v;else if(i==1)x=v;else y=v;} // one copy of crust() compiles faster than three
 
  vec2 r=p*1.+.05*(vec2(vn(p*2.,60.),vn(p*2.,61.))-.5);float t=vn(r*3.,62.)*.36+vn(r*6.,63.)*.30+(1.-abs(vn(r*10.,64.)*2.-1.))*.34;
  o=vec4(clamp(vec2(x-h,y-h)/e/26.+.5,0.,1.),clamp(h*1.12,0.,1.),smoothstep(.18,.82,t));}`;
function bake(ctx, size, fs, strips, put) { // a list of jobs: the map is drawn in strips so no single frame has to wait for it
  const rr = ctx.rr, wrap = RepeatWrapping, t = new WebGLRenderTarget(size, size, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: wrap, wrapT: wrap, generateMipmaps: true, anisotropy: 4, depthBuffer: false });
  const tri = new BufferGeometry(), cam = new Camera(), out = []; tri.setDrawRange(0, 3); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false; t.scissorTest = true; t.texture.mipmapsAutoUpdate = false;
  const m = fix(new Mesh(tri, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: 'precision highp float;out vec2 n;void main(){n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(n,0,1);}', fragmentShader: fs, uniforms: { tN: ctx.tN }, depthTest: false, depthWrite: false, blending: NoBlending })), 0);
  // the driver prepares the program in the background; the first strip waits for it
  let made = 0;
  for (let k = 0; k < strips; k++) out.push(() => {
    if (made < 2) { if (!made) { made = 1; rr.compileAsync(m, cam).then(() => { made = 2; }, () => { made = 2; }); } return false; }
    const y = Math.floor(size * k / strips); t.scissor.set(0, y, size, Math.floor(size * (k + 1) / strips) - y);
    rr.setRenderTarget(t); rr.render(m, cam); rr.setRenderTarget(null);
  });
  // the smaller copies in a step of their own, after which the film rests a little
  const mip = () => { const gl = rr.getContext(); rr.state.bindTexture(gl.TEXTURE_2D, rr.properties.get(t.texture).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D); rr.state.unbindTexture(); tri.dispose(); m.material.dispose(); put(t.texture); }; mip.gpu = 1; out.push(mip);
  return out;
}

// ---- cheaper light for the scenery. What changes slowly from place to place (water between the eye and the thing, lamp strength, glow of the
// vents, light behind an edge) is worked out per vertex; the pixels only turn it by the fine normal.
const NG = GLOWS.length, NH = FAR.length;
const GLSL_FAR = /*glsl*/`uniform vec4 HL[HL_N];
vec3 farGlow(vec3 d){vec3 c=vec3(0);for(int i=0;i<HL_N/2;i++){vec4 a=HL[i*2],b=HL[i*2+1];float x=(dot(d,a.xyz)-1.)*a.w;vec3 w=d-a.xyz;w.y*=2.2;
  c+=b.r*(vec3(.0030,.0180,.0255)*exp(x)+vec3(.040,.017,.007)*b.g*exp(-dot(w+vec3(0,.12,0),w+vec3(0,.12,0))*a.w*4.));}return c;}
`.replace(/HL_N/g, NH * 2);
// chimneys as upright cylinders that keep the lamp's light off what stands behind them: x, z, radius, top
const SHADE = [[2.3, 7.6, .95, 4.4], [1.45, 7.0, .3, 3.2], [-4.4, 5.7, .6, 3.6], [-3.75, 5.35, .4, 1.4], [-1.58, 4.1, .42, -.1], [-1.55, 4.1, .16, .7], [1.6, 1.75, .36, .5], [-6.4, -4.4, .75, 3.6], [5.6, -5.6, .8, 3], [7.4, -.7, .75, 2.6], [-7.5, .5, .9, 2.2], [-2.75, -4.9, .5, 0]];
const V_LITE = GLSL_FAR + /*glsl*/`uniform vec4 VL[VL_N];out vec4 vA;out vec3 vE,vG,vD,vB;
#ifdef SHADOW
uniform vec4 OC[OC_N];
// soft shadows of the chimneys, worked out at the corners of the mesh
float open(vec3 P){vec3 L=W[8].xyz-P;float l2=dot(L.xz,L.xz)+1e-4,s=1.;
  for(int i=0;i<OC_N;i++){vec4 c=OC[i];vec2 q=c.xy-P.xz;float qq=dot(q,q);if(qq<c.z*c.z*2.2)continue;
    float t=clamp(dot(q,L.xz)/l2,0.,1.),d=length(q-L.xz*t),w=.06+.16*t*sqrt(l2);s=min(s,max(smoothstep(c.z-w,c.z+w,d),smoothstep(c.w-.1,c.w+.5,P.y+L.y*t)));}
  return .06+.94*s;}
#endif
void lite(vec3 P){
  vec3 v=P-eyeP();float D=sqrt(dot(v,v)+1e-8);vec3 d=v/D,g=vec3(0),m=vec3(0,.001,0);
  vA=vec4(waterLight(d)*(1.-exp(-rate(d)*D))+lampBeam(d,D),D);vE=lampOn(P);
  #ifdef PLAIN
  const int i0=VL_N/2-1;g=vec3(.020,.0075,.002);
  #else
  const int i0=0;
  #endif
  for(int i=i0;i<VL_N/2;i++){vec4 a=VL[i*2];vec3 l=a.xyz-P;float r2=dot(l,l),r=sqrt(r2+1e-6),w=smoothstep(a.w*2.,a.w*.4,r)/(1.+r2*10./(a.w*a.w));
    if(w>0.){vec3 e=VL[i*2+1].rgb*exp(-wC*r)*w;g+=e;m+=l/r*e.r;}}
  vG=g;vD=m;
  #ifdef PLAIN
  vB=vec3(.0006,.0022,.0032);
  #else
  vB=farGlow(d);
  #endif
  #ifdef SHADOW
  vE*=open(P);
  #endif
}
`.replace(/VL_N/g, NG * 2).replace(/OC_N/g, SHADE.length);
const F_LITE = /*glsl*/`in vec4 vA;in vec3 vE,vG,vD,vB;uniform vec4 Y; // Y: current x, z (m/s), most plume steps, detail 0..1
// tl = light through thin things, ao = 1 open, 0 hidden, rim = light round the edges
vec3 lit(vec3 alb,vec3 P,vec3 n,vec3 V,float gl,float tl,float ao,float rim,vec3 em){
  vec3 ld=nrm(W[8].xyz-P);float nl=dot(n,ld),fr=sq(sq(1.-max(dot(n,V),0.))),up=n.y*.5+.5,sh=exp2(3.+6.*gl),q=dot(n,nrm(vD)),k=.3+.7*ao;
  float sp=pow(max(dot(n,nrm(ld+V)),1e-4),sh)*(.05+.6*fr)*(.12+sh*.016)*gl*step(0.,nl);
  vec3 c=alb*(mix(wDown,wUp,up*up)*ao+(vE*(max(nl,0.)*(1.-.5*tl)+tl*(.25+.6*max(-nl,0.)))+vG*(sat(q*.8+.2)*(1.-.5*tl)+tl*(.25+.6*max(-q,0.))))*k);
  c+=vE*sp+(vB*1.6+vG*.16+vE*.035)*fr*ao*rim;
  return (c+em)*exp(-wC*vA.w)+vA.rgb;
}
`;

// ---- shaders of the scenery
const V_STILL = V_LITE + /*glsl*/`out vec3 P,N;out vec4 c,q;void main(){P=position;N=normal;c=color;q=part;lite(P);gl_Position=proj(P);}`;
const F_GROUND = F_LITE + /*glsl*/`uniform sampler2D tG,tK;in vec3 P,N;in vec4 c,q;
void main(){
  vec3 V=nrm(eyeP()-P),m=nrm(N);float D=vA.w;
  vec4 g=texture(tG,P.xz/13.+.5),z=texture(tK,P.zx*1.7),b=vec4(z.a,g.w*.5+.25,z.b,.5);if(Y.w>.5)b=noid(P,.93,D);
  vec2 s=(g.xy-.5)*5.;float up=g.z;
  s+=(z.yx-.5)*mix(.8,2.0,smoothstep(.45,.1,up));vec3 n=nrm(vec3(m.x-s.x*m.y,m.y,m.z-s.y*m.y));
  // black glass on the backs, pale mud settled in the hollows, stains and mats near the vents
  float mud=smoothstep(.50,.14,up+(b.r-.5)*.6)*(.35+.65*smoothstep(.35,.75,c.b+b.g-.4))*smoothstep(.45,.85,n.y);
  float x=c.g+(b.r-.5)*1.1+(z.a-.5)*.62+(b.g-.5)*.4+(up-.5)*.25,mat=smoothstep(.62,1.12,x)*smoothstep(.5,.8,m.y),core=smoothstep(.98,1.22,x),rust=smoothstep(.40,.95,c.r+(b.b-.5)*1.1);
  vec3 k=mix(vec3(.026,.029,.037),vec3(.150,.140,.142),b.b*.55+g.w*.45);
  k=mix(k,vec3(.26,.215,.16)*(.75+.4*b.r),mud);
  k=mix(k,mix(vec3(.23,.075,.014),vec3(.38,.20,.05),b.r),rust*(.30+.55*(1.-up)));
  k*=.42+1.05*z.b;k=mix(k,mix(vec3(.40,.43,.41),vec3(.52,.21,.045),core)*(.18+1.0*z.a*z.a),mat*.8);
  // warm light deep down in the open crack
  float deep=smoothstep(-2.55,-3.25,P.y);vec3 em=vec3(.95,.27,.05)*deep*deep*(.30*smoothstep(.30,.75,b.g+.25*sin(uTime*.23+P.x*1.7))+1.9*smoothstep(.16,.02,abs(b.r-.5+.06*sin(uTime*.3+P.x*2.)))*smoothstep(.2,.7,g.w));
  o=vec4(lit(k,P,n,V,mix(.56,.10,max(max(mud,mat),rust*.7)),0.,c.a*mix(.28,1.,smoothstep(.0,.42,up)),.6,em),1);
}`;
// chimney rock: one read of the crust map wound round the column, one of soft noise for the broad patches
const F_STACK = () => F_LITE + 'uniform sampler2D tK;in vec3 P,N;in vec4 c,q;' + F_POOL + /*glsl*/`
void main(){
  int z=partId(q),id=z&7;float hot=q.w,D=vA.w;vec3 V=nrm(eyeP()-P),m=nrm(N),em=vec3(0);vec2 uv=id==1?vec2(q.x*16.-8.,q.y*24.):vec2(q.x*float(z>>3),q.y*24.);
  if(id==3){o=vec4(mirror(P,V,q.x,1.-c.rg*2.),1);return;}
  // hot water in front of the rock bends the picture of it
  if(hot>.03)uv+=(noi(P*1.9-vec3(0,uTime*.42,0),0.).rb-.5)*.09*smoothstep(.03,.30,hot);
  vec4 g=texture(tK,uv),a=vec4(.5);if(Y.w>.5)a=noid(P*vec3(1.,.6,1.),.55,D);
  vec3 T=nrm(vec3(-m.z,.0001,m.x)),B=cross(T,m);float h=g.b;if(id==1){T=vec3(1,0,0);B=vec3(0,0,1);}
  // black sulphide, rust where it has met the sea water for long, pale anhydrite round young mouths
  float iron=smoothstep(.42,.80,c.r+(a.r-.5)*.8+(h-.5)*.35),young=smoothstep(.04,.26,hot)*(1.-smoothstep(.3,.5,hot));
  vec3 k=mix(vec3(.016,.015,.017),vec3(.170,.150,.138),h*h);k=mix(k,mix(vec3(.050,.017,.008),mix(vec3(.26,.095,.030),vec3(.34,.19,.075),a.b),h),iron*.85);k=mix(k,vec3(.30,.285,.26)*(.25+1.0*h),young*.75);
  // mats of thread-like bacteria: a soft skin, orange in the middle where most sulphide seeps out, white at the edge
  float x=c.g+(a.g-.5)*.9+(g.a-.5)*.55+(h-.4)*.35+m.y*.18,mat=smoothstep(.58,.90,x),core=smoothstep(.92,1.20,x);
  k=mix(k,mix(vec3(.36,.37,.35),vec3(.36,.150,.035),core)*(.28+1.0*g.a),mat*.85);
  vec2 s=(g.xy-.5)*mix(id==1?2.:3.2,1.6,mat);vec3 e=T*s.x+B*s.y;if(id==1)e-=(m+vec3(0,1,0))*(dot(e,m)/(1.15+m.y));vec3 n=nrm(m-e); // over a lip the slopes turn with the surface
  float ao=c.a*mix(.16,1.12,smoothstep(.10,.70,h+mat*.2)),gl=mix(.46,.12,max(mat,iron*.6));
  // the throat glows: heat light, far too faint for a real eye, raised for the film
  float th=smoothstep(.42,1.,hot);em+=vec3(3.4,.85,.14)*th*th*(.6+.8*g.b);
  o=vec4(lit(k,P,n,V,gl,mat*.25,ao,1.+mat*.6,em),1);
}`;
// the underside of the hot water caught beneath a shelf: a wavering mirror of the lit ground, with the glow of the vent coming through near the wall
const F_POOL = /*glsl*/`
vec3 mirror(vec3 P,vec3 V,float u,vec2 in1){ // u = 0 at the wall .. 1 at the lip, in1 = the way to the wall
  vec4 a=noi(P*vec3(.9,.5,.9)+vec3(uTime*.021,uTime*.013,-uTime*.017),0.),b=noi(P.zyx*vec3(2.7,1.,2.7)+vec3(-uTime*.05,0,uTime*.043),0.);
  vec2 w=(vec2(a.r,a.b)-.5)*.42+(vec2(b.r,b.b)-.5)*.20;vec3 n=nrm(vec3(w.x,-1.,w.y)),R=reflect(-V,n);R.y=min(R.y,-.06);
  float t=min((P.y+1.45)/-R.y,9.),F=smoothstep(.75,.25,dot(n,V));vec3 Q=P+R*t;vec4 g=textureLod(tK,Q.zx*.6,3.);
  vec3 e=(vec3(.17,.16,.155)*(.1+1.6*g.b*g.b)*lampOn(Q)*.9+wUp*.3)*exp(-wC*t)+vec3(.0035,.0135,.019)*(1.+R.y);
  // the wall under the shelf stands upside down in it
  float s=dot(R.xz,in1),x=u*.95/max(s,.08);vec3 S=P+R*x;g=textureLod(tK,vec2(dot(S.xz,vec2(-in1.y,in1.x)),S.y)*1.8,2.);
  e=mix(e,mix(vec3(.012,.009,.008),vec3(.20,.13,.085),g.b*g.b)*(vE*.55+vG*.5+wUp),smoothstep(.02,.3,s)*smoothstep(2.6,1.2,x));
  // seen square on one looks up through it, to the ceiling
  vec3 c=mix(vE*vec3(.10,.065,.04)*(.4+a.g)+vec3(.02,.008,.003),e,.25+.75*F),d=nrm(vD);
  // bright lines where the ripples focus the light, as on the skin of a pool
  float l=1.-abs(a.r+.4*b.r-.70)*9.;c+=(vE*.032+vG*.04)*max(l,0.)*l*l+vG*.45*pow(max(dot(R,d),0.),14.)+vec3(1.2,.33,.055)*exp(-u*7.)*(.25+.5*b.g);
  return c*exp(-wC*vA.w)+vA.rgb;
}
`;
// stones, mussels: still, one instance each
const V_ROCK = V_LITE + /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;void main(){P=toWorld(position);N=qrot(iB,normal);M=position;q=part;t=iD;lite(P);gl_Position=proj(P);}`;
const F_ROCK = F_LITE + /*glsl*/`uniform sampler2D tK;in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 V=nrm(eyeP()-P);float D=vA.w;vec4 b=texture(tK,vec2(M.z,M.x+M.y*.6)*1.3+t.w).barg,a=noid(P,.6,D);
  vec3 m=nrm(N),T=nrm(vec3(-m.z,.001,m.x)),n=nrm(m-(T*(b.b-.5)+cross(T,m)*(b.a-.5))*1.6);float dust=smoothstep(.35,1.05,m.y*.85+(a.r-.5)*1.1+(b.g-.5)*.3),x=smoothstep(.55,.72,a.r+(b.g-.5)*.3);
  // rind split by cooling cracks across the lobe
  float cr=abs(fract(M.z*3.1+a.g*1.6+a.r*1.4+t.w*3.)-.5);cr=smoothstep(.0,.05,cr);
  vec3 k=mix(vec3(.020,.022,.027),vec3(.095,.088,.090),b.r*b.r)*t.rgb;k=mix(k,vec3(.15,.13,.10)*(.4+1.1*b.r),dust*.45);k=mix(k,vec3(.17,.075,.022),x*.45*smoothstep(1.3,.9,t.r*.8+m.y*.4+.2));
  o=vec4(lit(k,P,n,V,mix(.6,.15,dust),0.,mix(.35,1.1,b.r)*mix(.62,1.,cr)*smoothstep(-1.1,.1,m.y+.2),.7,vec3(0)),1);}`;
const F_SHELL = F_LITE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);float D=vA.w,s=q.x;vec4 b=noid(P,5.,D);
  // growth rings, worn beak, dark lip
  float g=length(vec2(s*1.1,q.y*.35)),r=sin(g*60.+b.r*3.);r*=1.-smoothstep(.1,.4,pix(D)*600.);
  vec3 k=mix(vec3(.17,.085,.026),vec3(.040,.022,.012),smoothstep(.1,.9,s+(b.g-.5)*.8));k=mix(k,vec3(.34,.29,.21),smoothstep(.24,.03,s+(b.r-.5)*.3));k*=t.rgb*(.8+.30*r)*(.6+.8*b.g);
  k=mix(k,vec3(.30,.27,.21),smoothstep(.50,.78,b.b)*.4);
  o=vec4(lit(k,P,nrm(n+vec3(0,0,.16)*r+(b.rbr-.5)*.5),V,.50,.05,smoothstep(-1.,.5,n.y)*.8+.2,1.,vec3(0)),1);}`;

// ---- giant tube worms: iC = own phase, how far the gills are out, lean (m at the top), tube length.
// The plume of Riftia is a stiff pale stalk, the obturaculum, with some 335 thin leaves on each side, each leaf a row of about 340 fused threads
// (PLOS ONE 2018, neuroanatomy of Riftia, read as a search summary only). Here seven overlapping leaves with frayed edges stand for them on each side.
const V_WORM = V_LITE + /*glsl*/`out vec3 P,N;out vec4 q;flat out vec4 t,u;
// centre line of the tube at height s, and its direction; every tube has its own bends
vec3 mid(float s,out vec3 T){float L=iC.w,x=s/L,d=iD.w,w=d*40.,sw=(.010*sin(uTime*.55+w)+.007*sin(uTime*.93+iA.x*2.+iA.z))*L,a=iC.z,am=.010+.050*d*d,bm=.012+.045*sq(fract(d*7.3)),fa=3.+4.*fract(d*3.7),fb=3.+4.*fract(d*5.9);
  vec3 c=vec3(a*x*x*(1.6-.6*x)+am*sin(x*fa+w)*x,s,bm*sin(x*fb+w*1.7)*x+sw*x*x);
  T=nrm(vec3((a*x*(3.2-1.8*x)+am*(fa*cos(x*fa+w)*x+sin(x*fa+w)))/L,1.,(bm*(fb*cos(x*fb+w*1.7)*x+sin(x*fb+w*1.7))+2.*sw*x)/L));return c;}
void main(){
  vec3 p=position,n=normal,T;q=part;t=iD;u=iC;int id=partId(part);float s,ex=iC.y,d=iD.w;vec2 r=p.xz;
  if(id==0){s=part.x*iC.w;s+=p.y;
    // wider towards the mouth, with collars left from pauses in growth
    r*=(.72+.26*part.x)*(.90+.24*fract(d*9.1))+.025*sin(s*31.+d*50.)*part.x+.16*pow(.5+.5*sin(s*mix(14.,24.,fract(d*4.3))+d*70.),14.);}
  else{float gs=mix(.78,1.22,fract(d*7.7)),gw=mix(.82,1.22,fract(d*13.1)),h=p.y*gs;
    s=iC.w-.012+h-(1.-ex)*(${(WORM.plume * 1.06).toFixed(3)}*gs+.02);r*=gw*mix(.15,1.,smoothstep(.0,.8,ex));if(s<iC.w)r*=mix(.35,1.,ex*ex);
    if(id==1)r+=vec2(-r.y,r.x)*.22*part.w*sin(uTime*1.3+d*40.+part.x*5.+atan(p.x,p.z)*2.);} // the leaves sway in the current
  vec3 c=mid(min(s,iC.w),T);if(s>iC.w)c+=T*(s-iC.w);
  if(id>0&&s>iC.w){float h=(s-iC.w);c.x+=h*h*(.9*sin(uTime*1.1+d*30.)+3.2*(fract(d*17.3)-.3));c.z+=h*h*(.9*cos(uTime*.8+d*20.)+3.*(fract(d*23.7)-.5));}
  // turn the ring from upright to the direction of the tube
  vec3 w=cross(vec3(0,1,0),T),v=vec3(r.x,0.,r.y);float k=1./(1.+T.y);v+=cross(w,v)+cross(w,cross(w,v))*k;n+=cross(w,n)+cross(w,cross(w,n))*k;
  P=toWorld(c+v);N=qrot(iB,n);lite(P);gl_Position=proj(P);
}`;
const F_WORM = F_LITE + /*glsl*/`in vec3 P,N;in vec4 q;flat in vec4 t,u;
// a glint smaller than a pixel would flash up for one picture and glow: from further off it is held down
vec3 calm(vec3 c){float m=max(max(c.r,c.g),c.b),h=mix(2.,.55,smoothstep(.8,3.5,vA.w));return c*min(1.,h/max(m,1e-4));}
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),k;int id=partId(q);float px=pix(vA.w),tl=.30,gl=.35,ao,rim=1.;vec3 e=vec3(0);
  if(id==0){ // chitin tube: white above, stained by rust and mats below, dark inside the mouth
    float s=q.x*u.w;vec4 a=noid(P*vec3(1.,.40,1.)+t.w,6.5,vA.w);float z=a.r,r=sin(s*230.+t.w*60.+z*7.),x=q.x+(a.b-.5)*1.3+(fract(t.w*31.)-.5)*.45;r*=1.-smoothstep(.12,.5,px*230.);
    k=mix(vec3(.46,.44,.38),vec3(.30,.215,.125),smoothstep(.85,.30,x));k=mix(k,vec3(.085,.045,.022),smoothstep(.45,.05,x)*.92);k=mix(k,vec3(.13,.075,.035),smoothstep(.56,.72,a.g)*.65); // flakes and stains
    n=nrm(n+(a.rbr-.5)*vec3(.7,.2,.7)*(1.-smoothstep(.002,.008,px)));k*=t.rgb*(.90+.12*r)*mix(.62,1.12,z);ao=smoothstep(-.05,.85,q.x)*.88+.12;if(q.w>.5){k*=.10;ao=.15;n=facing(n,V);}n=nrm(n+vec3(0,.12*r,0));
  }else if(id==1){ // gills: leaves of fused threads full of blood, dark between the leaves; the threads come free at the edge, each as long as it likes
    float w=q.y*.5+.5,y=q.x*46.-w*4.5+.5*sin(w*7.+t.w*20.),i=floor(y),f=abs(fract(y)-.5)*2.,far=smoothstep(.30,1.0,px*215.),h=fract(sin(i*12.9+floor(t.w*97.)*3.7+floor(q.w*40.)*7.)*4375.5);
    #ifdef FRINGE
    // from further off the threads merge into tufts
    float y2=y*.27,j=floor(y2),f2=abs(fract(y2)-.5)*2.,l=.52+.48*h,l2=.70+.30*fract(sin(j*7.3+floor(q.w*40.)*5.1)*917.3),a=1.-mix(smoothstep(l-.12,l,w)+smoothstep(.45,.95,f+sq(w)*.42)*smoothstep(.22,.5,w),smoothstep(l2-.12,l2+.1,w+f2*f2*.22*smoothstep(.0,.6,w)),far);if(a<.3)discard;
    #else
    float a=1.;
    #endif
    f=mix(f,.5,far);
    k=mix(vec3(.050,.0006,.003),vec3(.62,.012,.012),smoothstep(.0,.62,w));k=mix(k,vec3(.88,.10,.06),smoothstep(.55,1.05,w)*(.25+.5*h));
    k*=(1.25-.65*f*f)*mix(vec3(1),t.rgb,.8)*mix(vec3(.62,.50,.60),vec3(1.15),fract(t.w*11.7));
    ao=mix(.10,1.,w*w)*smoothstep(-.12,.30,q.x+w*.2)*(.45+.55*u.y);tl=.70;gl=.12;rim=1.1;e=vec3(.018,.0005,.0008)*w;
    o=vec4(calm(lit(k,P,n,V,gl,tl,ao,rim,e)),min(a*1.5,1.));return;
  }else{k=mix(vec3(.30,.03,.025),vec3(.60,.30,.25),smoothstep(.20,.95,q.x));tl=.5;gl=.55;ao=.35+.55*q.x;}
  o=vec4(calm(lit(k,P,n,V,gl,tl,ao,rim,e)),1);
}`;
function worm(k) { // k = detail
  const P = [], R = WORM.R, H = WORM.plume, hi = k > .8, mid = k > .4, rows = hi ? 12 : mid ? 6 : 2, na = hi ? 9 : mid ? 5 : 3;
  const inside = hi ? 2 : mid ? 1 : 0; // the wall turns over the lip and goes back down, so an empty tube is hollow
  P.push(sheet(rows + 1 + inside, na, true, (u, v, i) => { const b = v * TAU, x = Math.min(1, i / rows), e = i - rows, r = e <= 0 ? R : e == 1 ? R * .90 : R * .80; return [Math.cos(b) * r, e == 1 ? .003 : e > 1 ? -.035 * (e - 1) : 0, Math.sin(b) * r, x, 0, e > 0 ? 1 : 0]; }, 0));
  // leaves stand out from both sides of the stalk like the pages of an open book, sweep upwards and bow a little: together a soft, long brush
  const side = hi ? 8 : mid ? 4 : 3, nu = hi ? 7 : mid ? 5 : 3, nw = hi ? 2 : 1, wide = curve([[0, .30], [.10, .62], [.30, .96], [.52, 1], [.76, .78], [.92, .50], [1, .30]]), o = [];
  for (const s of [1, -1]) for (let i = 0; i < side; i++) {
    const a0 = .16 + (i + .5) / side * 2.78, grow = .84 + .30 * hs(i, s + 5, 9), up = [], tip = .92 + .14 * hs(i, s + 2, 4), bow = (hs(i, s + 7, 6) - .35) * .75, lean = .10 * (hs(i, s + 3, 2) - .5);
    const g = sheet(nu, nw, false, (u, v, a, b) => {
      const w = b / nw, an = a0 + bow * w * w + .20 * Math.sin(u * 5 + i * 2.4 + s) * w, r = .0060 + H * .335 * wide(u, o)[0] * grow * w;
      up.push(s * Math.sin(an), .35, Math.cos(an)); return [s * Math.sin(an) * r, H * (.02 + (.80 * u + w * .23 * (.35 + .65 * u)) * tip), Math.cos(an) * r * .80 + H * lean * u * w, u, w * 2 - 1, w * (i + 1) / (side + 1)]; }, 1);
    const N = normals(g).slice(); for (let v = 0; v < N.length; v += 3) { const f = Math.sign(N[v] * up[v] + N[v + 1] * up[v + 1] + N[v + 2] * up[v + 2]) || 1; let l = 0; for (let j = 0; j < 3; j++) { N[v + j] = N[v + j] * f * .40 + up[v + j] * .85; l += N[v + j] ** 2; } l = 1 / Math.sqrt(l); for (let j = 0; j < 3; j++) N[v + j] *= l; } g.n = N; P.push(g); } // rounded normals make the bundle read as one soft body
  if (k > .3) { const st = curve([[0, .0065, 0], [.35, .0075, .32], [.75, .0100, .74], [.92, .0092, .90], [1, .002, .94]]), sa = hi ? 9 : 4;
  P.push(sheet(hi ? 6 : mid ? 3 : 2, sa, true, (u, v) => { st(u, o); const a = -v * TAU, r = o[0] * (1 - .30 * Math.exp(-((Math.sin(a) - 1) ** 2) * 6)); return [Math.cos(a) * r * .95, o[1] * H, Math.sin(a) * r * .85 + .001, u, 0, 0]; }, 2)); } // two halves with a groove between them
  return merge(P);
}

// ---- crabs. Legs are solved in the vertex shader: hip, foot on the ground, knee between. iC = step phase, step size, claw clock, which way it walks (+1 to its right)
const V_CRAB = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){
  vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p;
  float bob=.0012*sin(uTime*1.3+iD.w*40.)+LEGS.y*.05*iC.y*sin(iC.x*12.566);
  if(id>=10&&id<26){
    int e=id-10,g=e>>1,k=g&3;float sd=g<4?1.:-1.,fk=float(k),an=FANS.x-FANS.y*fk;
    vec3 H=vec3(sd*HIP.x,HIP.y,HIP.z-HIP.w*fk),F=H+vec3(sd*cos(an),0.,sin(an))*LEGS.z*(1.-.10*abs(fk-1.2));H.y+=bob;F.y=-LEGS.w;
    // a foot stands while the body moves over it, then swings forward; neighbours take turns
    float ph=fract(iC.x*sign(iC.w)+.5*float((k+(g>>2))&1)+.06*fk),du=${CRAB.duty.toFixed(2)},tr,up=0.;
    if(ph<du)tr=.5-ph/du;else{float w=(ph-du)/(1.-du);tr=-.5+w*w*(3.-2.*w);up=sin(3.14159*w);}
    F+=WAY*sign(iC.w)*tr*STEP*du*iC.y;F.y+=up*LEGS.y*.62*iC.y;
    vec3 D=F-H;float a=LEGS.x,b=LEGS.y*1.9,d=clamp(length(D),abs(a-b)*1.05,(a+b)*.985);vec3 A=nrm(D),W=nrm(vec3(0,1,0)-A*A.y);
    float x0=(a*a-b*b+d*d)/(2.*d),h=sqrt(max(a*a-x0*x0,0.));vec3 K=H+A*x0+W*h,S=(e&1)==0?H:K,E=(e&1)==0?K:H+A*d;
    vec3 Z=nrm(E-S),X=nrm(cross(W,Z)),Y=cross(Z,X);float bow=(e&1)==1?.12*b*4.*p.z*(1.-p.z):0.;
    p=S+Z*p.z*length(E-S)+X*p.x+Y*(p.y+bow);n=nrm(X*n.x+Y*n.y+Z*n.z*.2);
  }else{
    float s=id==41||id==43||id==45?-1.:1.;
    if(id>=40){ // claws
      #ifdef YETI
      // slow rowing through the warm water, the two sides a little out of step
      float w=sin(iC.z+s*.9),w2=cos(iC.z+s*.9);
      if(id>=42)hinge(p,n,TIP*vec3(s,1,1),vec3(0,1,0),s*(.12+.10*sin(iC.z*2.1+s)));
      hinge(p,n,ELB*vec3(s,1,1),nrm(vec3(1,0,0)),-.38*w2);
      hinge(p,n,SHO*vec3(s,1,1),vec3(1,0,0),-.42-.40*w);hinge(p,n,SHO*vec3(s,1,1),vec3(0,1,0),s*(.24+.18*w2));
      #else
      // feeding: one claw after the other picks and goes to the mouth
      float w=sin(iC.z*1.7+s*1.57),w1=max(w,0.)*(1.-iC.y);
      if(id>=42)hinge(p,n,TIP*vec3(s,1,1),vec3(0,1,0),s*.30*max(sin(iC.z*5.+s),0.));
      hinge(p,n,ELB*vec3(s,1,1),vec3(0,1,0),-s*.45*w1);hinge(p,n,SHO*vec3(s,1,1),vec3(1,0,0),.35*w1-.12);
      #endif
    }
    p.y+=bob;
  }
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);
}`;
const F_CRAB = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);int id=partId(q);float D=distance(P,uC.xyz);vec4 b=noid(P-t.w,1.,D),a=noid(M*1.+t.w,22.,D);
  vec3 k=mix(vec3(.36,.325,.26),vec3(.44,.415,.37),a.r);float gl=.62,tl=.18;gAO=smoothstep(-.9,.5,n.y)*.7+.3;
  #ifdef YETI
  k=mix(k,vec3(.42,.33,.20),.35);if(id==5||id==30){k=vec3(.30,.235,.12)*(.8+.5*a.b);gl=.05;tl=.5;}
  #else
  k=mix(k,vec3(.40,.28,.15),smoothstep(.45,.8,a.g)*.45);
  #endif
  if(id==0){k*=.84+.3*a.b;gAO*=smoothstep(-.012,.004,M.y)*.5+.5;}
  if(id>=10&&id<26)k=mix(k,vec3(.55,.36,.20),smoothstep(.72,1.,q.x)*.8);
  if(id>=42)k=mix(k,vec3(.28,.14,.08),smoothstep(.35,.9,q.x)*.8);
  if(id==6){k=vec3(.5,.18,.06);gl=.9;}
  o=vec4(shade(k*t.rgb,P,nrm(n+(a.rgb-.5)*.22),V,gl,tl,vec3(0)),1);}`;
const V3 = (a) => 'vec3(' + a.map((x) => x.toFixed(5)).join(',') + ')';
// one leg piece as a unit stick along z; the shader stretches it between its joints
const stick = (id, r, seg) => { const f = curve(r), o = []; return sheet(seg[0], seg[1], true, (u, v) => { f(u, o); const a = -v * TAU; return [Math.cos(a) * o[0], Math.sin(a) * o[0] * 1.35, u, id & 1 ? .4 + .6 * u : .4 * u, 0, 0]; }, id); };
const CW = CRAB.W, YL = YETI.L;
const CRAB_DEF = `#define HIP vec4(${(CW * .36).toFixed(5)},${(-CW * .05).toFixed(5)},${(CW * .17).toFixed(5)},${(CW * .125).toFixed(5)})
#define LEGS vec4(${(CW * .50).toFixed(5)},${(CW * .33).toFixed(5)},${(CW * .74).toFixed(5)},${(CW * .27).toFixed(5)})
#define FANS vec2(.62,.42)
#define WAY vec3(1,0,0)
#define STEP ${CRAB.step.toFixed(4)}
#define SHO ${V3([CW * .25, -CW * .02, CW * .22])}
#define ELB ${V3([CW * .44, CW * .00, CW * .40])}
#define TIP ${V3([CW * .22, CW * .00, CW * .57])}`;
function crab(k) {
  const W = CW, P = [], hi = k > .6, sg = hi ? [4, 6] : [1, 4];
  P.push(ball({ r: 1, sub: hi ? 2 : 1, id: 0, squash: [.5 * W, .15 * W, .31 * W], disp: (x, y, z) => (1 - .10 * smooth(.55, 1, Math.abs(x)) * (z < 0 ? 1 : 0)) * (y < 0 ? .86 : 1) * (1 + .05 * Math.max(0, z) * (1 - x * x)) * (1 - .035 * Math.exp(-(((Math.abs(x) - .30 + z * .2) / .07) ** 2)) * (y > 0 ? 1 : 0)) }));
  if (hi) for (const s of [1, -1]) P.push(ball({ r: W * .022, sub: 1, id: 6, at: [s * W * .13, W * .035, W * .295] }));
  for (let g = 0; g < 8; g++) { const r = W * .048 * (g % 4 == 3 ? .8 : 1); P.push(stick(10 + g * 2, [[0, r * .7], [.3, r * 1.15], [.85, r], [1, r * .7]], sg), stick(11 + g * 2, [[0, r * .8], [.12, r * 1.0], [.45, r * .85], [.6, r * .55], [1, r * .08]], hi ? [6, 6] : [2, 4])); }
  const ta = hi ? 7 : 4, claw = join([tube({ pts: [[W * .25, -W * .02, W * .22, W * .05], [W * .38, 0, W * .30, W * .062], [W * .44, 0, W * .40, W * .06]], seg: [hi ? 4 : 1, ta], id: 40 }),
    tube({ pts: [[W * .45, 0, W * .38, W * .05], [W * .38, 0, W * .49, W * .098], [W * .24, 0, W * .57, W * .088], [W * .12, -W * .01, W * .60, W * .04], [W * .03, 0, W * .595, W * .010]], seg: [hi ? 9 : 3, ta], id: 40 })]);
  const thumb = tube({ pts: [[W * .24, W * .01, W * .605, W * .038], [W * .13, W * .01, W * .665, W * .034], [W * .025, 0, W * .625, W * .008]], seg: [hi ? 5 : 2, ta], id: 42 });
  P.push(claw, thumb, mirror(claw, 41), mirror(thumb, 43)); return merge(P);
}
const YETI_DEF = `#define YETI
#define HIP vec4(${(YL * .34).toFixed(5)},${(-YL * .10).toFixed(5)},${(YL * .16).toFixed(5)},${(YL * .24).toFixed(5)})
#define LEGS vec4(${(YL * .62).toFixed(5)},${(YL * .40).toFixed(5)},${(YL * .92).toFixed(5)},${(YL * .34).toFixed(5)})
#define FANS vec2(.75,.62)
#define WAY vec3(0,0,1)
#define STEP .03
#define SHO ${V3([YL * .24, -YL * .05, YL * .42])}
#define ELB ${V3([YL * .52, YL * .12, YL * 1.05])}
#define TIP ${V3([YL * .40, YL * .10, YL * 1.98])}`;
function yeti(k) {
  const L = YL, P = [], hi = k > .6, sg = hi ? [3, 6] : [1, 3], rnd = ((a) => () => (a = a * 48271 % 2147483647) / 2147483647)(77);
  P.push(loft({ len: L * 1.55, id: 0, seg: hi ? [20, 14] : [6, 6], nose: .04, tail: .12, keys: [[0, .02, .02, -.02], [.10, .06, .05, -.03], [.18, .22, .12, -.10], [.40, .34, .20, -.17], [.66, .36, .17, -.17], [.80, .33, .12, -.16], [1, .20, .02, -.13]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L]), disp: (s) => (s > .68 ? .018 * L * Math.sin(s * 95) : .012 * L * Math.sin(s * 30)) }));
  for (let g = 0; g < 8; g++) if (g % 4 < 3) { const r = L * .062; P.push(stick(10 + g * 2, [[0, r * .7], [.3, r * 1.1], [.85, r], [1, r * .7]], sg), stick(11 + g * 2, [[0, r * .85], [.4, r * .85], [.65, r * .55], [1, r * .08]], hi ? [4, 6] : [2, 3])); }
  const ta = hi ? 7 : 4, a = [[L * .24, -L * .05, L * .42], [L * .46, L * .06, L * .74], [L * .52, L * .12, L * 1.05], [L * .50, L * .12, L * 1.5], [L * .42, L * .10, L * 1.95], [L * .36, L * .08, L * 2.40]], r = [.07, .085, .09, .135, .11, .012], C = [];
  C.push(tube({ pts: a.map((p, i) => [...p, r[i] * L]), seg: [hi ? 14 : 5, ta], id: 40 }));
  if (hi || k > .3) { const m = hi ? 74 : 16; for (let i = 0; i < m; i++) { // bristles that carry its garden of bacteria
    const t = .12 + .80 * (i + rnd()) / m, j = Math.min(4, Math.floor(t * 5)), f = t * 5 - j, A = a[j], B = a[j + 1], cx = mix(A[0], B[0], f), cy = mix(A[1], B[1], f), cz = mix(A[2], B[2], f), R = mix(r[j], r[j + 1], f) * L * .8, an = rnd() * TAU, l = L * (hi ? .16 + .14 * rnd() : .3), w = L * (hi ? .012 : .04), ca = Math.cos(an), sa = Math.sin(an);
    C.push({ p: [cx + ca * R - sa * w, cy + sa * R + ca * w, cz, cx + ca * R + sa * w, cy + sa * R - ca * w, cz, cx + ca * R, cy + sa * R, cz - w * 2, cx + ca * (R + l), cy + sa * (R + l) - l * .15, cz + l * .55], q: [0, 0, 40, 0, 0, 0, 40, 0, 0, 0, 40, 0, 1, 0, 40, 0], i: [0, 1, 3, 1, 2, 3, 2, 0, 3], hair: 1 }); } }
  const claw = join(C.filter((c) => !c.hair)), hair = join(C.filter((c) => c.hair)), thumb = tube({ pts: [[L * .40, L * .12, L * 1.92, L * .055], [L * .31, L * .12, L * 2.18, L * .05], [L * .33, L * .09, L * 2.40, L * .012]], seg: [hi ? 4 : 2, ta], id: 42 });
  P.push(claw, thumb, hair, mirror(claw, 41), mirror(thumb, 43), mirror(hair, 41)); return merge(P);
}

// ---- vent shrimp (Alvinocaris lusca lives at these vents of the East Pacific): glassy white, tinged with red. Some 5 cm long, estimate
const SH = .052;
const V_SHRIMP = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p;float a=uTime+iD.w*60.,s=sign(p.x),x=part.x;
  // it clings and picks at the rock: front legs work in turn, feelers search the water, now and then the body rocks
  if(id==2)p+=vec3(s*sin(a*.9+s),sin(a*.7+s*2.+x*2.),0)*x*x*.010;
  if(id==3){float w=max(sin(a*5.+s*1.57),0.)*step(0.,sin(a*.31))*step(.008,p.z);p.y+=w*x*.0045;p.z+=w*x*.003;}
  if(id!=3)p.y+=.0011*sin(a*1.4)+.002*sin(a*.33)*smoothstep(.0,.03,p.z);
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const F_SHRIMP = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);int id=partId(q);vec4 a=noid(M+t.w,24.,distance(P,uC.xyz));gRim=1.7;gAO=smoothstep(-.9,.5,n.y)*.6+.4;
  vec3 k=mix(vec3(.50,.36,.30),vec3(.46,.090,.050),smoothstep(.25,.70,a.r*.6+t.w*.45));if(id==0)k=mix(k,vec3(.40,.035,.02),smoothstep(.006,.0,abs(M.z-.012))*.6*smoothstep(-.001,.003,M.y)); // blood and roe show through the shell
  if(id==1)k=vec3(.50,.36,.30);if(id==2)k=vec3(.50,.27,.20);o=vec4(shade(k,P,n,V,.65,.8,vec3(0)),1);}`;
function shrimp(k) {
  const L = SH, hi = k > .6, e = (p) => p.map((r) => r.map((v) => v * L)), T = (p, id, seg) => tube({ pts: e(p), seg, id }), P = [];
  const b = loft({ len: L, id: 0, seg: hi ? [28, 10] : [9, 6], nose: .05, tail: .05, keys: [[0, .014, .030, -.012], [.10, .050, .062, -.045], [.30, .070, .085, -.075], [.42, .060, .080, -.070], [.62, .050, .074, -.058], [.82, .034, .046, -.034], [1, .016, .012, -.012]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L]), disp: (s) => (s > .42 ? .006 * L * Math.sin(s * 62) : 0) });
  for (let i = 0; i < b.p.length; i += 3) { const s = Math.max(0, .02 - b.p[i + 2] / L); b.p[i + 1] -= L * .85 * s * s; } P.push(b, T([[0, .045, .40, .010], [0, .085, .62, .001]], 0, [1, 3]));
  const half = [ball({ r: .021 * L, sub: hi ? 1 : 0, id: 1, at: [.036 * L, .030 * L, .465 * L] }), T([[.02, .01, .46, .008], [.12, .07, .75, .005], [.32, .11, 1.15, .003], [.62, .02, 1.75, .0016]], 2, hi ? [10, 3] : [4, 2]), T([[.012, .03, .47, .008], [.05, .15, .70, .004], [.10, .29, 1.02, .0008]], 2, hi ? [6, 3] : [2, 2]), ball({ r: .085 * L, sub: hi ? 1 : 0, id: 0, at: [.045 * L, -.25 * L, -.56 * L], squash: [.55, .14, 1] })];
  for (let i = 0; i < (hi ? 5 : 3); i++) { const z = .27 - (hi ? .075 : .13) * i, o = .10 - .06 * i; half.push(T([[.040, -.05, z, .012], [.150, -.04 - .012 * i, z + o * .7, .010], [.205, -.205, z + o * 1.5, .003]], 3, hi ? [6, 3] : [2, 2])); }
  P.push(...half, ...half.map((p) => mirror(p))); return merge(P);
}

// ---- vent eelpout: a pale, soft, long-bodied fish with one fin running all round the tail
function pout(k) {
  const L = POUT.L, z = (s) => (.5 - s) * L, seg = [lod(26, k), 3];
  const body = loft({ len: L, id: 0, seg: [lod(40, k), lod(14, k, 6)], nose: .05, tail: .02, crowd: .2, keys: [[0, .018, .016, -.018], [.05, .040, .034, -.036], [.13, .056, .050, -.052], [.24, .050, .056, -.062], [.36, .040, .052, -.062], [.55, .028, .042, -.042], [.78, .014, .026, -.026], [1, .003, .006, -.006]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L]), disp: (s, a) => -.0012 * Math.exp(-(((s - .055) / .012) ** 2)) * Math.exp(-((a + .5) ** 2)) - .0010 * Math.exp(-(((s - .185) / .007) ** 2)) });
  const P = [body], run = (a, b, f) => { const o = []; for (let i = 0; i <= 8; i++) { const s = mix(a, b, i / 8); o.push([0, f(s), z(s)]); } return o; }, top = curve([[.2, .054], [.36, .052], [.55, .042], [.78, .026], [1.01, .003]]), t = [];
  for (const s of [1, -1]) { const a = s > 0 ? .22 : .42; P.push(ribbon(run(a, 1.0, (x) => s * (top(x, t)[0] - .008) * L), run(a, 1.012, (x) => s * (top(x, t)[0] + .034 * smooth(a, a + .12, x) * smooth(1.02, .80, x) + .003) * L), seg)); }
  const pec = fin({ id: 3, len: L, at: .2, thick: .0012, seg: [lod(6, k), lod(4, k, 2)], flex: 1, lead: [[.046 * L, -.006 * L, z(.195)], [.078 * L, -.008 * L, z(.24)], [.092 * L, -.020 * L, z(.30)]], trail: [[.046 * L, -.034 * L, z(.205)], [.066 * L, -.050 * L, z(.25)], [.084 * L, -.036 * L, z(.305)]] }); P.push(pec, mirror(pec));
  const eye = ball({ r: .011 * L, sub: k > .7 ? 2 : 1, id: 4, at: [.030 * L, .020 * L, z(.062)], squash: [.6, 1, 1], s: .062 }); P.push(eye, mirror(eye));
  return merge(P);
  function ribbon(a, b, sg) { const m = sg[0] * 2, o = []; for (const s of [1, -1]) o.push(sheet(m, 2, false, (u, v) => { const x = u * 8, i = Math.min(7, Math.floor(x)), f = x - i, A = a[i], B = a[i + 1], C = b[i], D = b[i + 1], w = s > 0 ? v : 1 - v; return [s * .0005 * (1 - w), mix(mix(A[1], B[1], f), mix(C[1], D[1], f), w), mix(mix(A[2], B[2], f), mix(C[2], D[2], f), w), .5 - mix(mix(A[2], B[2], f), mix(C[2], D[2], f), w) / L, u, w * .7]; }, 1)); return join(o); }
}
const V_POUT = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){vec3 p=position,n=normal;q=part;M=p;t=iD;int id=partId(part);
  if(id==3){float s=sign(p.x);hinge(p,n,vec3(s*.0108,-.004,.073),vec3(0,1,0),s*(-.25+.30*sin(uTime*4.2+iD.w*30.+s*.6)*(1.25-iC.y)));}
  if(id==1)p.x+=.0022*part.w*sin(part.y*34.-uTime*6.+iD.w*9.); // ripple along the fin
  swimSide(p,n,part,${POUT.L.toFixed(3)},iC,ANGUILLI,${POUT.wave.toFixed(3)},${POUT.sweep.toFixed(3)});P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const F_POUT = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);int id=partId(q);float D=distance(P,uC.xyz),gl=.62,tl=.45;vec4 z=noid(M+t.w,14.,D);
  float y=M.y/.24,s=q.x;vec3 k=mix(vec3(.36,.235,.215),vec3(.42,.35,.33),z.r);
  // muscle blocks show through the thin skin, the gut is a dark shadow, gill cover and mouth are drawn in blood red
  float ch=sin((s+abs(y+.004)*.55)*170.);ch*=(1.-smoothstep(.12,.6,pix(D)*110.))*smoothstep(.22,.34,s);k*=.92+.10*ch;
  k=mix(k,vec3(.13,.085,.11),smoothstep(.16,.24,s)*smoothstep(.46,.34,s)*smoothstep(-.005,-.035,y)*.75);
  k=mix(k,vec3(.42,.12,.10),smoothstep(.03,.0,abs(s-.155-.25*y*y*8.))*smoothstep(.03,-.03,y)*.6+smoothstep(.07,.0,s)*.35);
  k*=mix(1.12,.72,smoothstep(-.03,.045,y));k=mix(k,vec3(.10,.05,.05),smoothstep(.0045,.001,abs(y+.010+.12*s))*smoothstep(.055,.045,s));
  if(id==1){float r=sin(q.y*260.);r*=1.-smoothstep(.1,.5,pix(D)*700.);k=mix(k,vec3(.44,.31,.30),.6)*mix(1.,.6,q.w)*(.9+.12*r);tl=.85;gl=.3;n=facing(n,V);}
  if(id==3){tl=.85;k*=.95;}
  if(id==4){k=vec3(.012,.012,.02);gl=1.;tl=0.;}
  gRim=1.4;o=vec4(shade(k*t.rgb,P,nrm(n+(z.rgb-.5)*.12),V,gl,tl,vec3(0)),1);}`;

// ---- plumes. Each is a real volume: a cone of water marched through in the pixel shader, so both eyes see the same billows at the same place.
// Radius grows as 1.2 alpha height, speed falls as height^(-1/3), the axis leans over in the current. The eddies are as large as the
// plume is wide: two sizes of noise, each rising at the speed that belongs to its height, fade into one another on the way up.
// iE = mouth xyz, radius; iG = axis speed 1 m up, kind (0 black, 1 pale smoke, 2 clear hot water), height, seed; iK = tint, density
const SPREAD = 1.2 * PLUME.alpha;
const GLSL_PLUME = /*glsl*/`#define SPREAD ${SPREAD.toFixed(4)}
float wide(float y,float r){return r+SPREAD*y;}
vec2 lean(float y,float w,float sd){float t=y*pow(max(y,.02),.3333)*.75/(w*${(PLUME.eddy).toFixed(2)});
  return Y.xy*t+.05*y*vec2(sin(uTime*.33+sd*30.-t*.33),sin(uTime*.27+sd*50.-t*.27))*smoothstep(.2,2.5,y);}
vec2 slope(float y,float w,float sd){return (lean(y+.05,w,sd)-lean(max(y-.05,0.),w,sd))/(y>.05?.1:y+.05);}
`;
const V_PLUME = V_LITE + 'uniform vec4 Y;\n' + GLSL_PLUME + /*glsl*/`in vec4 iE,iG,iK;out vec3 P,A0;out vec2 A1;flat out vec4 E,G,K; // A0 = place across the plume, height; A1 = how the axis leans
void main(){E=iE;G=iG;K=iK;float y=position.y*position.y*iG.z,b=wide(y,iE.w)*(iG.y>1.5?1.2:1.42);vec2 c=lean(y,iG.x,iG.w);
  A0=vec3(position.x*b,position.z*b,y);A1=slope(y,iG.x,iG.w);P=iE.xyz+vec3(c.x+A0.x,y,c.y+A0.y);lite(P);gl_Position=proj(P);}`;
const F_PLUME = F_LITE + `
#define SPREAD ${SPREAD.toFixed(4)}
` + /*glsl*/`in vec3 P,A0;in vec2 A1;flat in vec4 E,G,K;
// speed of the eddies of size s (radius of the plume where they live)
float rise(float s){return G.x*${PLUME.eddy.toFixed(2)}*pow(max((s-E.w)/SPREAD,.06),-.3333);}
// (the clock wraps at 10: the water is also read at .3 and 2.3 times the height, and only 10 gives whole numbers for both)
// two sizes of eddies take turns on the way up; most of the time one of them is enough
float gF,gL;vec4 gA,gB;
vec4 eddy(vec2 q,float y,float st){vec2 h=q*.27;
  if(gF<=0.)return textureLod(tN,vec3(h.x+gA.z,(y*gA.x-gA.y)*st,h.y),gL);
  if(gF>=1.)return textureLod(tN,vec3(h.x+gB.z,(y*gB.x-gB.y)*st,h.y),gL);
  return mix(textureLod(tN,vec3(h.x+gA.z,(y*gA.x-gA.y)*st,h.y),gL),textureLod(tN,vec3(h.x+gB.z,(y*gB.x-gB.y)*st,h.y),gL),gF);}
// how deep inside the smoke a point lies: 0 on the skin of the billows
float skin(vec2 q,vec4 z){return 1.02-length(q)+(z.g*1.1+(z.b-.5)*.40-.60)*1.35;}
void main(){
  vec3 V=nrm(eyeP()-P),d=-V;float y=max(A0.z,0.),b0=E.w+SPREAD*y,clear=step(1.5,G.y),wd=clear>.5?1.2:1.42;
  // straight cone that fits here: q = place across the plume, b = its radius, both linear along the ray
  vec2 q0=A0.xy,qd=d.xz-A1*d.y;float bd=SPREAD*d.y;
  float A=dot(qd,qd)-sq(bd*wd),B=dot(q0,qd)-b0*bd*wd*wd,C=dot(q0,q0)-sq(b0*wd),h=B*B-A*C,T=abs(A)>1e-5?(-B+sqrt(max(h,0.)))/A:b0*2.;
  if(T<=0.||T>b0*7.)T=b0*7.;if(d.y<-.02)T=min(T,y/-d.y);if(T<1e-4)discard;
  float bm=max(b0+bd*T*.5,.004),l=log2(bm/.02),k=floor(l),s1=.02*exp2(k),s2=s1*2.,f1=.27/s1,f2=.27/s2;gF=smoothstep(.28,.72,l-k);
  gA=vec4(f1,mod(rise(s1*1.4)*f1*uTime,10.)+k*.37+G.w,k*.31+G.w*3.,0);gB=vec4(f2,mod(rise(s2*1.4)*f2*uTime,10.)+(k+1.)*.37+G.w,k*.31+.31+G.w*3.,0);
  float px=pix(vA.w);gL=max(log2(px*f1*64.+1e-5),0.);
  int M=clear>.5?3:int(mix(2.,Y.z,sat(bm/max(px,1e-5)*.034))+.5);float ds=T/float(M),a=0.,hit=-1.,s0=-.35,dil=K.w*mix(1.,.16,smoothstep(.6,6.,y))*smoothstep(0.,.05+E.w*.8,y);
  if(clear>.5){ // hot clear water: wisps that only bend and catch a little light
    for(int i=0;i<M;i++){float t=(float(i)+.5)*ds,b=max(b0+bd*t,.004);vec2 q=(q0+qd*t)/b;float R=length(q);if(R>1.15)continue;
      vec4 z=eddy(q,y+d.y*t,.3);float v=smoothstep(.35,.95,z.r+.3*(z.b-.5))*sq(smoothstep(1.15,.0,R))*1.25;a+=(1.-exp(-v*dil*ds/b*6.5))*(1.-a);}
    a*=.15*smoothstep(G.z,G.z*.55,y);if(a<.003)discard;
    vec3 e=K.rgb*(vE*.45+vG*1.1+wUp*.6)+vec3(1.9,.48,.08)*sq(exp(-y/(.16+E.w*3.5)))*.22;o=vec4((e*exp(-wC*vA.w)+vA.rgb)*a,a);return;}
  for(int i=0;i<M;i++){float t=(float(i)+.5)*ds,b=max(b0+bd*t,.004);vec2 q=(q0+qd*t)/b;
    float s=dot(q,q)>1.9?-.5:skin(q,eddy(q,y+d.y*t,1.));
    if(s>0.){if(hit<0.)hit=max(t-ds*s/max(s-s0,.02),0.);a+=(1.-exp(-smoothstep(0.,.30,s)*dil*ds/b*9.))*(1.-a);if(a>.97)break;}
    s0=s;}
  float top=smoothstep(G.z,G.z*.5,y);a*=top;
  // round black smoke hangs a thin mist of finer grains that catches the lamp, so the column stands dark against it
  float tm=clamp(-dot(q0,qd)/max(dot(qd,qd),1e-6),0.,T),bc=max(b0+bd*tm,.004),mist=G.y<.5?sq(smoothstep(1.40,.75,length(q0+qd*tm)/bc))*top*smoothstep(.1,1.2,y)*smoothstep(6.,1.5,y):0.;
  vec3 mc=vE*vec3(.016,.018,.019)*exp(-wC*vA.w)*mist*(1.-a);
  if(a<.004){if(mist<.02)discard;o=vec4(mc,0.);return;}
  // where the ray meets the skin, one more look a little way towards the lamp: open water there means the billow faces it
  float bh=max(b0+bd*hit,.004),yy=y+d.y*hit;vec2 q=(q0+qd*hit)/bh;vec3 Q=P+d*hit,L=nrm(W[8].xyz-Q);const float e=.24;vec2 q2=q+L.xz*e;
  vec4 z=eddy(q2,yy+L.y*e*bh,1.);float sh=skin(q2,z),lam=smoothstep(-.60,1.15,.16-sh*1.1)*mix(1.,.65,smoothstep(1.,5.,y))*(.55+.8*z.a),R=length(q),side=sat(dot(q/max(R,.2),L.xz)*.75+.40),edge=smoothstep(.50,1.25,R),hot=exp(-y/(.035+E.w*2.4));
  // soot is nearly black: only thin edges that pass the lamp's light on come out of the dark, and faintly the billows that face it. The lamp is
  // turned down for black smoke close by, which would look like steam. Pale smoke (kind 1) takes more light
  // a finer look at the skin where it was hit: curls on the billows
  vec4 z3=textureLod(tN,vec3(q.x*.71+gA.z,(yy*gA.x-gA.y)*2.3,q.y*.71),max(gL+1.2,.5));lam*=.45+1.1*z3.b;
  vec2 g=G.y<.5?vec2(.24,1.1*edge):vec2(.40,.55);vec3 e1=G.y<.5?vE*mix(.45,1.,smoothstep(1.5,7.,distance(E.xyz,uC.xyz))):vE;
  vec3 c=K.rgb*(e1*(.05+g.x*lam*lam*(.15+.85*side)+g.y*edge*edge*side*side*lam)+vG*vec3(.30,.36,.45)*(.25+.5*(1.-lam))+wUp*.9)+vB*edge*.30;
  // warm light out of the throat, caught on the underside of the folds
  c+=vec3(2.7,.78,.15)*hot*hot*(.25+.75*lam)+vec3(.46,.15,.035)*exp(-y/(.12+E.w*7.))*sq(sat(1.-lam))*.45;
  o=vec4((c*exp(-wC*(vA.w+hit))+vA.rgb)*a+mc,a);
}`;
// light of far vent fields hanging in the water: a band behind everything else
const V_BAND = GLSL_FAR + /*glsl*/`out vec3 c,D;void main(){vec3 d=position;D=d*4.;float y=d.y;c=farGlow(nrm(d))*smoothstep(.85,.45,y);gl_Position=proj(uC.xyz+d*30.);}`;
const F_BAND = /*glsl*/`in vec3 c,D;void main(){vec4 z=noi(D*.21+vec3(uTime*.0011,uTime*.0016,0),1.);o=vec4(c*(.45+1.1*z.r)*(1.+(ign(gl_FragCoord.xy)-.5)*.08),0);}`;
function bandMesh() { const p = [], I = [], a = 72, E = [-.10, 0, .06, .12, .19, .28, .40, .58, .85]; for (const e of E) for (let j = 0; j < a; j++) p.push(Math.sin(j / a * TAU), e, Math.cos(j / a * TAU));
  for (let i = 0; i < E.length - 1; i++) for (let j = 0; j < a; j++) { const k = i * a + j, m = i * a + (j + 1) % a; I.push(k, m, k + a, m, m + a, k + a); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); g.boundingSphere = new Sphere(); return g; }
function plumeMesh(list) { // unit cone, one per plume
  const g = new InstancedBufferGeometry(), a = 11, rows = 8, p = [], I = []; for (let i = 0; i <= rows; i++) for (let j = 0; j < a; j++) p.push(Math.cos(j / a * TAU) * 1.035, i / rows, Math.sin(j / a * TAU) * 1.035);
  for (let i = 0; i < rows; i++) for (let j = 0; j < a; j++) { const k = i * a + j, m = i * a + (j + 1) % a; I.push(k, k + a, m, m, k + a, m + a); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); g.boundingSphere = new Sphere(); g.instanceCount = list.length;
  for (const k of ['iE', 'iG', 'iK']) g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(list.length * 4), 4)); return g;
}
// flakes of metal sulphide carried up in the plumes and raining out beside them
const V_FLAKE = 'uniform vec4 Y;\n' + GLSL_PLUME + /*glsl*/`uniform vec4 V[12];flat out vec3 c;
void main(){float id=float(gl_VertexID);vec3 h=h31(id*1.37+5.),g=h31(id*2.11+91.);vec4 e=V[gl_VertexID%6],s=V[gl_VertexID%6+6];
  // time since it left the mouth; height from speed w y^(-1/3): y = (4/3 w t)^(3/4)
  float life=9.+5.*h.x,u=fract(uTime/life+h.y),t=u*life,y=pow(1.3333*s.x*.45*t,.75),b=wide(y,e.w),an=6.283*h.z+uTime*.5*(g.x-.5)+t*.25,r=b*(.35+1.0*g.y)*(1.+.5*u);
  y-=.022*t*g.z*smoothstep(.8,1.3,r/b);vec2 l=lean(max(y,0.),s.x,s.w);vec3 P=e.xyz+vec3(l.x+cos(an)*r,y,l.y+sin(an)*r),v=toView(P);float D=length(v);
  float sz=(.0012+.0030*g.z*g.z)*2./max(pix(D),1e-5),px=clamp(sz*1.4,2.2,9.),tw=.35+.65*pow(.5+.5*sin(uTime*(3.+5.*g.x)+h.x*60.),4.);
  vec3 E=lampOn(P)*2.1+vec3(2.2,.6,.12)*exp(-y/.5)*1.3;E/=1.+.35*max(E.r,E.b);
  c=glow(E*tw*vec3(1.,.90,.72),P)*min(sz*sz*2./(px*px),1.)*smoothstep(0.,.05,u)*smoothstep(1.,.75,u)*smoothstep(.5,1.2,D);
  gl_PointSize=px;gl_Position=max(c.r,c.b)>.001&&v.z>.05?projV(v):vec4(2,2,2,1);}`;
const F_FLAKE = /*glsl*/`flat in vec3 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);o=vec4(c*exp(-r*2.6)*max(1.-r,0.)*1.6,0);}`;

// ====================================================================================================================
function vents(ctx) {
  ctx.ground = ground;
  const objects = [], jobs = [], rnd = ctx.rnd, range = ctx.range, tG = { value: null }, tK = { value: null }, Y = new Float32Array([PLUME.U, .02, 5, 1]), VL = new Float32Array(NG * 8), HL = new Float32Array(NH * 8);
  const uY = { value: Y }, light = { Y: uY, VL: { value: VL }, HL: { value: HL } }, OC = { value: Float32Array.from(SHADE.flat()) }, defs = '#define SHADOW', still = ctx.mat({ vs: V_STILL, fs: F_GROUND, defs, uniforms: { ...light, tG, tK, OC } }), rock = ctx.mat({ vs: V_STILL, fs: F_STACK(), defs, uniforms: { ...light, tK, OC } });
  FAR.forEach((f, i) => { const a = f[0] / 57.3, e = f[1] / 57.3; HL.set([Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), 1 / (1 - Math.cos(f[2] / 57.3)), f[3], f[4], 0, 0], i * 8); });
  GLOWS.forEach((g, i) => { VL.set(g.slice(0, 4), i * 8); });
  const mouths = [], grip = [], perch = []; // plume sources; places on the rock where yeti crabs and shrimps hold on
  const smoke = (r, w, kind, high, tint, dens) => mouths.push([LAST[0], LAST[1], LAST[2], r, w, kind, high, tint, dens]);
  // speed on the axis 1 m above a mouth of radius r that lets water out at v m/s
  const axis = (r, v) => PLUME.coef * Math.cbrt(PLUME.g1 * Math.PI * r * r * v);
  const BLACK = [.064, .046, .040], GREY = [.150, .132, .125], CLEAR = [.75, .72, .66];
  const hold = (part, m0, y0, y1, spots = grip, top = .75, at) => { const m = Math.round(m0 * 2.6), N = normals(part), P = part.p; for (let t = 0, got = 0; t < m * 40 && got < m; t++) { const v = Math.floor(rnd() * P.length / 3) * 3, ny = N[v + 1]; if (P[v + 1] < y0 || P[v + 1] > y1 || ny < -.35 || ny > top || at && Math.hypot(P[v] - at[0], P[v + 2] - at[1]) > at[2] || part.q[v / 3 * 4 + 3] > .25) continue; let ok = true; for (const s of spots) if ((s[0] - P[v]) ** 2 + (s[1] - P[v + 1]) ** 2 + (s[2] - P[v + 2]) ** 2 < .0075) ok = false; if (!ok) continue; spots.push([P[v], P[v + 1], P[v + 2], N[v], ny, N[v + 2]]); got++; } };

  const bed = ctx.mesh(ctx.empty(), still, ORD.SOLID + 3); objects.push(bed); jobs.push(...bake(ctx, RELIEF, F_RELIEF, 24, (t) => { tG.value = t; }), ...bake(ctx, 1024, F_CRUST, 24, (t) => { tK.value = t; })); { const work = groundMesh(); for (let i = 0; i < RINGS; i += 6) jobs.push(() => work(i, Math.min(RINGS, i + 6))); jobs.push(() => { bed.geometry = merge([work(0, 0)]); }); }
  if (ctx.water.p.c[0] > .2) { ctx.water.p.c = [.140, .066, .054]; ctx.water.p.power = 74; ctx.water.p.from = [-2.5, 2.1, -.9]; ctx.water.p.back = .0012; ctx.water.p.cone = 60; ctx.water.p.soft = 40; ctx.water.p.lamp = [.88, .95, .98]; ctx.water.p.sea = [.0009, .0034, .0074]; ctx.water.p.up = [.022, .054, .080]; ctx.water.set(); } // a little red kept, as a film crew's filter would
  // chimney groups in three meshes, each skipped when out of view
  const groups = [[], [], [], [], [], [], []], stacks = groups.map(() => { const m = ctx.mesh(ctx.empty(), rock, ORD.SOLID + 2); objects.push(m); return m; });
  const G = (i, f) => jobs.push(() => { groups[i].push(f()); }), solid = ctx.addSolid;
  // 0: the great edifice ahead, 8 m of trunk with shelves and three smoking spires
  G(0, () => { const a = column({ x: 2.55, z: 7.5, y: 2.6, h: 4.3, r: [[0, .55], [.4, .36], [.75, .24], [1, .115]], lean: [.35, .1], seg: [30, 18], k: 2.1, mouth: .05 }); smoke(.05, axis(.05, 1.3), 0, 9, BLACK, 1); return a; });
  G(0, () => { const a = column({ x: 1.85, z: 7.3, y: -.6, h: 4.6, r: [[0, .55], [.35, .46], [.6, .34], [.85, .20], [1, .095]], lean: [-.6, -.4], seg: [38, 22], k: 3.7, mouth: .04 }); smoke(.04, axis(.04, 1.1), 0, 9, BLACK, 1); return a; });
  G(0, () => { const a = column({ x: 3.35, z: 7.2, y: -1.2, h: 3.5, r: [[0, .8], [.4, .40], [.8, .18], [1, .08]], lean: [.35, -.45], seg: [30, 20], k: 4.4, mouth: .032 }); smoke(.032, axis(.032, .9), 1, 8, GREY, .8); return a; });
  G(0, () => { const a = flange(2.36, 7.5, .06, 1.0, .62, -1.35, 1, 72); hold(a, 11, .06, .5, perch, 1, [1.6, 6.4, .52]); return join([flange(2.4, 7.55, 1.30, .98, .78, -2.1, 2, 84), a]); });
  G(0, () => join([flange(2.45, 7.5, 2.25, .85, .52, -2.7, 3), flange(2.5, 7.55, 3.15, .55, .45, -.9, 4), flange(2.3, 7.55, -.62, 1.15, .5, -2.65, 6)]));
  // 1: twin columns to the left, and the candelabra close by
  G(1, () => { const a = column({ x: -4.4, z: 5.7, h: 5.0, r: [[0, .95], [.2, .62], [.5, .50], [.75, .36], [1, .12]], lean: [-.25, .2], seg: [36, 22], k: 5.9, mouth: .05 }); smoke(.05, axis(.05, 1.5), 0, 9, BLACK, 1); return a; });
  G(1, () => { const a = column({ x: -3.75, z: 5.35, h: 3.2, r: [[0, .7], [.25, .42], [.6, .33], [.85, .22], [1, .09]], lean: [.35, -.25], seg: [28, 18], k: 6.6, mouth: .035 }); smoke(.035, axis(.035, 1), 0, 8, BLACK, .9); hold(a, 7, -1.1, .9); return join([a, flange(-4.38, 5.7, .75, .5, .55, -1.0, 8), flange(-4.4, 5.7, 1.75, .42, .4, -.3, 9, 32)]); });
  G(1, () => { const P = [column({ x: -1.55, z: 4.1, h: 1.15, r: [[0, .85], [.25, .60], [.6, .50], [.9, .36], [1, .04]], seg: [17, 24], k: 7.2, open: false, rough: 1.4 })]; hold(P[0], 10, -1.6, -.7); hold(P[0], 9, -1.45, -.5, perch, 1, [-1.05, 3.75, .55]);
    const c = [[-1.60, 4.16, 1.95, .02, .03, .024, 1.2, 0], [-1.36, 4.02, 1.30, .05, -.04, .019, 1, 0], [-1.84, 4.02, 1.18, -.03, -.05, .017, .8, 0], [-1.44, 4.34, 1.55, .02, .06, .02, 1, 0], [-2.0, 4.24, .74, -.05, .03, .014, .6, 2], [-1.22, 3.84, .60, .04, -.05, .013, .5, 2], [-1.62, 3.84, .84, 0, -.05, .015, .7, 2], [-1.14, 4.18, .92, .05, .02, .015, .7, 2]];
    for (const s of c) { const d = s[7] == 2 ? .36 : 0; P.push(column({ x: s[0], z: s[1], y: -1.12 - d, h: s[2] + d, r: [[0, .20], [.22, .125], [.55, .088], [.82, .060], [1, s[5] * 1.8]], lean: [s[3], s[4]], seg: [16, 11], k: s[0] * 9 + s[1], mouth: s[5], rough: 1.5, seep: .12 })); smoke(s[5], axis(s[5], s[6]), s[7], s[7] == 2 ? 1.1 : 6, s[7] == 2 ? CLEAR : s[7] ? GREY : BLACK, s[7] == 2 ? .5 : .85); } hold(P[1], 4, -1, .1); hold(P[4], 3, -1, 0); return join(P); });
  // the beehive: a column crowned by a ribbed bulb that leaks clear hot water
  G(0, () => { const a = column({ x: 1.6, z: 1.75, h: 1.75, r: [[0, .72], [.25, .42], [.6, .29], [.9, .23], [1, .2]], lean: [.12, .06], seg: [22, 16], k: 8.8, open: false }); hold(a, 8, -1.5, -.3); const X = LAST[0], Z = LAST[2], Y = LAST[1] - .06;
    const b = column({ x: X, z: Z, y: Y, h: .74, r: [[0, .16], [.12, .29], [.38, .35], [.66, .30], [.88, .17], [1, .05]], seg: [38, 20], k: 9.1, id: 2, ribs: 26, mouth: .02, seep: .10 }); smoke(.10, axis(.05, .5), 2, 2.2, CLEAR, 1);
    const c = column({ x: X - .24, z: Z - .17, y: Y - .35, h: .58, r: [[0, .08], [.2, .15], [.55, .165], [.85, .10], [1, .03]], lean: [-.05, -.04], seg: [22, 12], k: 9.9, id: 2, ribs: 18, mouth: .014, seep: .10 }); smoke(.05, axis(.025, .4), 2, 1.4, CLEAR, .8); return join([a, b, c]); });
  G(0, () => column({ x: 2.3, z: 7.6, h: 5.2, r: [[0, 1.55], [.15, 1.15], [.4, .92], [.62, .98], [.8, .66], [1, .34]], lean: [.35, -.15], seg: [56, 44], k: 1.3, open: false }));
  // young spires on the shelves and shoulders
  G(0, () => { const P = []; for (const e of [[1.62, 1.40, 6.55, .34], [1.95, 1.44, 6.35, .20], [1.30, 1.38, 6.9, .24], [2.35, .17, 6.2, .30], [2.75, .18, 6.25, .46], [3.05, .2, 6.5, .22], [1.35, -.55, 7.0, .3], [1.6, -.52, 6.6, .2], [2.0, 2.36, 6.75, .3], [1.75, 2.36, 7.0, .2]]) P.push(column({ x: e[0], z: e[2], y: e[1] - .05, h: e[3], r: [[0, .085], [.3, .05], [.7, .034], [1, .02]], lean: [.02, -.02], seg: [7, 8], k: e[0] * 5 + e[2], mouth: .010, rough: 1.2, open: e[3] > .25, seep: .05 })); return join(P); });
  // 2: behind the viewer and far off
  G(2, () => { const a = column({ x: -6.4, z: -4.4, h: 6.4, r: [[0, 1.2], [.2, .8], [.5, .58], [.8, .36], [1, .11]], lean: [.5, -.3], seg: [34, 20], k: 11, mouth: .05 }); smoke(.05, axis(.05, 1.4), 0, 9, BLACK, 1); return join([a, flange(-6.3, -4.45, .9, .75, .8, .9, 12, 30)]); });
  G(2, () => { const a = column({ x: 5.6, z: -5.6, h: 5.2, r: [[0, 1.3], [.25, .78], [.55, .62], [.8, .34], [1, .10]], lean: [-.4, .35], seg: [32, 20], k: 13, mouth: .045 }); smoke(.045, axis(.045, 1.2), 0, 9, BLACK, 1);
    const b = column({ x: 4.7, z: -5.0, h: 2.9, r: [[0, .6], [.3, .34], [.8, .19], [1, .075]], lean: [-.25, .15], seg: [22, 16], k: 14, mouth: .03 }); smoke(.03, axis(.03, .9), 1, 7, GREY, .8); return join([a, b, flange(5.5, -5.5, .4, .72, .75, 2.4, 15, 30)]); });
  G(2, () => { const a = column({ x: -.2, z: -9.6, h: 8.8, r: [[0, 1.7], [.2, 1.1], [.45, .85], [.7, .55], [.9, .28], [1, .12]], lean: [.6, .3], seg: [30, 20], k: 16, mouth: .055 }); smoke(.055, axis(.055, 1.5), 0, 9, BLACK, 1); return join([a, flange(-.1, -9.5, 1.4, .95, 1.0, 1.4, 17, 24), flange(0, -9.5, 3.2, .75, .75, 2.2, 18, 24)]); });
  G(2, () => { const P = [column({ x: -2.75, z: -4.9, h: 1.25, r: [[0, .85], [.25, .62], [.6, .50], [.9, .34], [1, .04]], seg: [14, 20], k: 31.2, open: false, rough: 1.4 })]; hold(P[0], 6, -1.6, -.7);
    for (const e of [[-2.8, -4.95, 1.85, .06, .02, .024, 1.2, 0], [-2.5, -4.8, 1.25, .08, .05, .019, 1, 0], [-3.05, -4.75, 1.0, -.05, .05, .016, .8, 1], [-2.72, -4.55, .62, .02, .06, .014, .6, 2]]) { P.push(column({ x: e[0], z: e[1], y: -1.05, h: e[2], r: [[0, .20], [.22, .125], [.55, .088], [.82, .060], [1, e[5] * 1.8]], lean: [e[3], e[4]], seg: [14, 10], k: e[0] * 9 - e[1], mouth: e[5], rough: 1.5, seep: .12 })); smoke(e[5], axis(e[5], e[6]), e[7], e[7] == 2 ? 1.1 : 6, e[7] == 2 ? CLEAR : e[7] ? GREY : BLACK, e[7] == 2 ? .5 : .85); } return join(P); });
  // 3: a leaning pair to the right. 4: a broad mound with three spires to the left
  G(3, () => { const a = column({ x: 7.4, z: -.7, h: 4.6, r: [[0, 1.25], [.2, .80], [.5, .52], [.78, .34], [1, .11]], lean: [-.5, .45], seg: [30, 18], k: 23, mouth: .045 }); smoke(.045, axis(.045, 1.2), 0, 9, BLACK, 1);
    const b = column({ x: 6.75, z: .15, h: 2.7, r: [[0, .75], [.3, .40], [.75, .24], [1, .085]], lean: [.15, .4], seg: [22, 16], k: 24.5, mouth: .034 }); smoke(.034, axis(.034, 1), 0, 7, BLACK, .9); hold(b, 3, -1.2, .3); return join([a, b, flange(7.3, -.65, .55, .62, .7, -2.6, 25, 30), flange(7.2, -.5, 1.75, .45, .5, 2.6, 26, 24)]); });
  G(4, () => { const a = column({ x: -7.6, z: .5, h: 3.9, r: [[0, 1.5], [.22, .95], [.5, .66], [.78, .34], [1, .10]], lean: [.35, -.5], seg: [28, 18], k: 27, mouth: .045 }); smoke(.045, axis(.045, 1.3), 0, 9, BLACK, 1);
    const b = column({ x: -6.75, z: -.35, h: 2.5, r: [[0, .8], [.3, .42], [.75, .22], [1, .08]], lean: [.12, -.25], seg: [22, 16], k: 28, mouth: .03 }); smoke(.03, axis(.03, .9), 1, 6, GREY, .8);
    const c = column({ x: -7.1, z: 1.55, h: 3.1, r: [[0, .8], [.3, .44], [.75, .25], [1, .085]], lean: [.2, .3], seg: [22, 16], k: 29, mouth: .036 }); smoke(.036, axis(.036, 1.1), 0, 8, BLACK, .9); return join([a, b, c, flange(-7.45, .45, .35, .8, .7, .3, 30, 36)]); });
  // the skyline: spires 9 to 21 m out, outlines against the light of the vents beyond
  for (const half of [0, 1]) G(5 + half, () => { const P = []; for (const e of [[-12, 8, 7.5, 1.7, .7, 0], [11.5, 4.5, 6.5, 1.6, -.6, .5], [9.3, 6.1, 3.8, 1, .2, .5], [7.4, 12.6, 6.5, 1.5, -.5, .2], [-7.5, 13.5, 8, 1.7, .6, 0], [-10.2, 10.6, 4, 1.1, -.2, .2], [13.8, -3.6, 6.8, 1.6, .3, .6], [12.3, -6.2, 4.2, 1.1, -.4, 0], [9.2, -11.5, 8, 1.8, -.5, .4], [-6.2, -13.2, 7.2, 1.6, .5, 0], [-8.6, -11.5, 4.3, 1.1, .2, .3], [-13.5, -4.8, 6.4, 1.5, .4, -.4], [-15.2, 1.6, 7.8, 1.7, -.3, .4], [-13.4, 3.4, 4.1, 1, .3, 0], [3.4, -8.2, 6.9, 1.2, .3, .2], [2.4, -7.6, 3.2, .8, -.2, .1], [-3.6, -8.4, 5.4, 1.1, -.4, .1], [-9.4, -6.6, 6.8, 1.2, .3, .3], [-10.4, -1.8, 5.2, 1.1, .2, -.3], [9.4, -3.9, 6.9, 1.2, -.3, .3], [6.4, 10.4, 5.0, 1.0, .2, -.2], [-1.6, 10.8, 7.0, 1.3, .3, .1], [-.7, 10.3, 3.4, .8, .1, -.2], [-5.2, 9.4, 5.2, 1.0, -.2, .2], [4.8, 12.2, 7.6, 1.4, .2, .1], [-12.6, 6.0, 4.6, 1, .1, .2], [-4.6, -12.2, 7, 1.5, .3, .1], [6.6, -9.4, 4.0, .9, -.2, .2]]) { if ((e[1] < 0 ? 1 : 0) != half) continue;
    const open = e[2] > 6.6; P.push(column({ x: e[0], z: e[1], h: e[2], r: [[0, e[3]], [.3, e[3] * .56], [.75, e[3] * .27], [1, .09]], lean: [e[4], e[5]], seg: Math.hypot(e[0], e[1]) < 11 ? [30, 18] : [15, 11], k: 40 + e[0], open, mouth: .05 })); if (open) smoke(.06, axis(.06, 1.4), 0, 9, BLACK, 1); } return join(P); });
  jobs.push(() => { stacks[0].geometry = merge(groups[0]); }, () => { stacks[1].geometry = merge(groups[1]); }, () => { stacks[2].geometry = merge(groups[2]); }, () => { stacks[3].geometry = merge(groups[3]); stacks[4].geometry = merge(groups[4]); }, () => { stacks[5].geometry = merge(groups[5]); stacks[6].geometry = merge(groups[6]); });
  ctx.stacks = stacks; const S = [[2.4, -.8, 7.5, 1.35], [2.5, 1.4, 7.5, 1.35], [2.7, 3.8, 7.5, .75], [2.8, 5.9, 7.6, .4], [1.4, 3, 7, .4], [-4.4, -.9, 5.7, .8], [-4.45, 1.4, 5.8, .6], [-3.7, -.6, 5.3, .6], [-1.55, -1.3, 4.1, .55], [-1.5, -.2, 4.1, .4], [1.7, -1.2, 1.75, .38], [1.72, -.1, 1.8, .36], [-6.4, -.7, -4.4, 1.0], [-6.2, 2, -4.5, .7], [5.6, -.8, -5.6, 1.1], [5.4, 1.4, -5.4, .7], [-.2, -.5, -9.6, 1.3], [0, 2.6, -9.5, 1], [-2.75, -1, -4.9, .6], [-2.75, .1, -4.85, .4], [7.4, -.7, -.7, .95], [7.2, 1.4, -.5, .6], [6.8, -.4, .2, .5], [-7.6, -.8, .5, 1.1], [-7.45, 1, .4, .7], [-6.75, -.5, -.35, .5], [-7.1, -.3, 1.6, .5]];
  for (const s of S) solid(s[0], s[1], s[2], s[3]); for (const s of THICKETS) solid(s[0], ground(s[0], s[1]) + .15, s[1], s[2] * .85);

  // ---- loose pillows and rubble
  const stones = ctx.swarm({ n: 96, mat: ctx.mat({ vs: V_ROCK, fs: F_ROCK, swarm: true, uniforms: { ...light, tK } }), radius: .75, dist: [4.5], cap: [10], order: ORD.SOLID + 2 }); objects.push(...stones.objects);
  jobs.push(() => {
    const lobe = (a, b) => merge([sheet(a, b, true, (u, v) => { const s = -1 + 2 * u, c = Math.pow(Math.max(0, 1 - Math.abs(s) ** 2.6), .5), an = v * TAU, x = Math.cos(an), y = Math.sin(an), d = 1 + .05 * Math.sin(s * 21 + x) + .13 * vn(x * 1.4 + 3, y * 1.4, s * 1.7) + .05 * vn(x * 4, y * 4, s * 5), f = y < 0 ? .7 : 1; return [x * .40 * c * d, y * .30 * c * d * f, -s * .62 + .08 * Math.sin(x * 2), u, y, 0]; })]);
    stones.setGeo([lobe(13, 13), lobe(6, 8)]);
    for (let i = 0; i < 96; i++) { let x, z, s, d; const small = i > 58; for (let t = 0; t < 30; t++) { if (small) { const c = SITES[Math.floor(rnd() * 8)], a = rnd() * TAU, r = c[3] * (.35 + .6 * rnd()); x = c[0] + Math.cos(a) * r; z = c[1] + Math.sin(a) * r; } else { const a = rnd() * TAU, r = 2.2 + 7 * rnd() ** 1.2; x = Math.cos(a) * r; z = Math.sin(a) * r; } d = 1; for (const w of THICKETS) d = Math.min(d, Math.hypot(x - w[0], z - w[1]) - w[2] - (small ? .2 : .5)); if (d > 0 && (small ? offWay(3, x, z) > .5 : offWay(3, x, z) > 1.25 && Math.hypot(x - 1.6, z - 1.75) > 1) && Math.abs(z - fissure(x)) > .5) break; }
      s = small ? .10 + .28 * rnd() ** 2 : .5 + .55 * rnd(); const e = .2, nx = ground(x - e, z) - ground(x + e, z), nz = ground(x, z - e) - ground(x, z + e), a = rnd() * TAU, l = 1 / Math.hypot(nx, 2 * e, nz), k = i * 4;
      stones.A[k] = x; stones.A[k + 1] = ground(x, z) + s * (small ? .12 : .06); stones.A[k + 2] = z; stones.A[k + 3] = s; quatUp(stones.Q, k, nx * l + (small ? rnd() - .5 : 0), 2 * e * l, nz * l + (small ? rnd() - .5 : 0), Math.cos(a), 0, Math.sin(a)); quatNorm(stones.Q, k); const t = small ? 1.6 : .8 + .4 * rnd(); stones.D[k] = t; stones.D[k + 1] = t * (small ? .8 : 1); stones.D[k + 2] = t * (small ? .55 : 1); }
  });

  // ---- mussels in the cracks round the worms
  const MU = 1300, mussels = ctx.swarm({ n: MU, mat: ctx.mat({ vs: V_ROCK, fs: F_SHELL, swarm: true, uniforms: light }), radius: .09, dist: [3.6], cap: [18], order: ORD.SOLID + 1 }); objects.push(...mussels.objects);
  jobs.push(() => {
    const one = (a, b) => { const q = loft({ len: .12, seg: [a, b], id: 0, nose: .10, tail: .12, keys: [[0, .006, .007, -.007, 1.7, .4], [.14, .013, .016, -.013, 1.5, .35], [.40, .018, .029, -.018, 1.4, .3], [.70, .016, .035, -.022, 1.4, .4], [.90, .010, .030, -.020, 1.4, .5], [1, .004, .018, -.012, 1.5, .5]], disp: (s, an) => -.0030 * Math.exp(-((Math.abs(an) - Math.PI / 2) ** 2) * 60) }); return merge([q]); };
    mussels.setGeo([one(9, 10), one(4, 5)]);
    for (let i = 0; i < MU; i++) { const w = THICKETS[i > 200 ? i % THICKETS.length : i % 7 < 3 ? 0 : i % 7 < 5 ? 1 : i % 7 < 6 ? 2 : 3], a = rnd() * TAU, r = w[2] * (.75 + .75 * Math.sqrt(rnd())), x = w[0] + Math.cos(a) * r, z = w[1] + Math.sin(a) * r, k = i * 4, s = .45 + .75 * rnd(), b = rnd() * TAU;
      mussels.A[k] = x; mussels.A[k + 1] = ground(x, z) + .022 * s; mussels.A[k + 2] = z; mussels.A[k + 3] = s; { const e = .9 * rnd() + .35, l = 1 / Math.hypot(Math.sin(b), .5, Math.cos(b)); quatUp(mussels.Q, k, -Math.sin(b) * l, .5 * l, Math.cos(b) * l, Math.cos(b) * .8, -e, Math.sin(b) * .8); } quatNorm(mussels.Q, k); const t = .75 + .5 * rnd(); mussels.D[k] = t; mussels.D[k + 1] = t * (.9 + .2 * rnd()); mussels.D[k + 2] = t; }
  });

  // ---- tube worms
  let NW = 0; for (const t of THICKETS) NW += t[3];
  const wm = ctx.mat({ vs: V_WORM, fs: F_WORM, swarm: true, side: 'both', defs: '#define PLAIN', uniforms: light }), wn = ctx.mat({ vs: V_WORM, fs: F_WORM, swarm: true, blend: 'cut', defs: '#define FRINGE', uniforms: light }), worms = ctx.swarm({ n: NW, mat: [wn, wn, wm], radius: .85, dist: [2.2, 4.2], cap: [12, 42], order: ORD.SOLID }); objects.push(...worms.objects);
  const ext = new Float32Array(NW).fill(1), hide = new Float32Array(NW), top = new Float32Array(NW * 3), kin = new Float32Array(NW), nerve = new Float32Array(NW);
  const wg = []; for (const k of [1, .5, .2]) jobs.push(() => { wg.push(worm(k)); if (wg.length == 3) worms.setGeo(wg); });
  { let i = 0; for (const [cx, cz, R, m] of THICKETS) { const put = [], heads = [], nh = m > 50 ? 5 : m > 30 ? 3 : 1;
    // a thicket is a few clumps of unlike age and height, grown into one another
    for (let j = 0; j < nh; j++) { const a = (j + .6 * rnd()) / nh * TAU, r = nh > 1 ? R * (.38 + .30 * rnd()) : 0; heads.push([Math.cos(a) * r, Math.sin(a) * r, [1.12, .80, .98, .62, .90][j], R * (nh > 1 ? .40 + .16 * rnd() : 1), a + rnd()]); }
    for (let j = 0; j < m; j++, i++) {
      let x = 0, z = 0, r = 0, h = heads[0]; for (let t = 0; t < 30; t++) { h = heads[Math.floor(rnd() ** 1.3 * nh)]; const a = rnd() * TAU; r = Math.sqrt(rnd()); x = h[0] + Math.cos(a) * r * h[3]; z = h[1] + Math.sin(a) * r * h[3]; let ok = true; for (const p of put) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < .0034) { ok = false; break; } if (ok) break; }
      put.push([x, z]); const X = cx + x, Z = cz + z, k = i * 4, young = rnd() < .22 ? .45 : 1, L = Math.max(.16, (.50 + .62 * rnd() ** 1.4) * h[2] * (1.12 - .38 * r) * young), s = (.74 + .50 * rnd()) * (young < 1 ? .72 : 1), le = (.04 + .22 * r * r + .26 * rnd() ** 2) * L, dx = x - h[0] * .4 + .10 * Math.cos(h[4]), dz = z - h[1] * .4 + .10 * Math.sin(h[4]), away = Math.atan2(-dz, dx) + (rnd() - .5) * (3.0 - 1.9 * r); // local x leans away from the middle
      worms.A[k] = X; worms.A[k + 1] = ground(X, Z) - .03; worms.A[k + 2] = Z; worms.A[k + 3] = s; worms.Q[k + 1] = Math.sin(away / 2); worms.Q[k + 3] = Math.cos(away / 2); worms.C[k] = rnd() * TAU; worms.C[k + 1] = 1; worms.C[k + 2] = le / s; worms.C[k + 3] = L / s;
      const old = rnd() < .05, v = (.80 + .28 * rnd()) * (old ? .42 : 1); worms.D[k] = v; worms.D[k + 1] = v * (.88 + .16 * rnd()); worms.D[k + 2] = v * (old ? .6 : .82 + .22 * rnd()); nerve[i] = .75 + .5 * rnd(); if (old) { hide[i] = 1e9; ext[i] = 0; } // an old tube, empty
      top[i * 3] = X + Math.cos(away) * le; top[i * 3 + 1] = worms.A[k + 1] + L + .08; top[i * 3 + 2] = Z - Math.sin(away) * le; } } }
  // alarms run outwards from a touch: x, y, z, radius now, radius at the end
  const AL = 6, alarm = new Float32Array(AL * 5).fill(-1); let nextA = 0;
  function touch(x, y, z, reach) { for (let a = 0; a < AL; a++) { const k = a * 5; if (alarm[k + 3] >= 0 && Math.abs(alarm[k] - x) + Math.abs(alarm[k + 2] - z) < .5) return; } const k = nextA * 5; nextA = (nextA + 1) % AL; alarm[k] = x; alarm[k + 1] = y; alarm[k + 2] = z; alarm[k + 3] = .02; alarm[k + 4] = reach; }

  // ---- animals
  // every visit plays the same scene: the vents have their own clock and dice, and start() puts back a copy taken when the animals had settled
  const dice = new Float64Array([ctx.seed * 8219 + 17]), luck = () => (dice[0] = dice[0] * 16807 % 2147483647) / 2147483647; let die = rnd, clock = -2, clock0 = 0, moved = false, copies = null, kept = null, nums = null;
  const NC = 40, crabs = ctx.swarm({ n: NC, mat: ctx.mat({ vs: V_CRAB, fs: F_CRAB, swarm: true, defs: CRAB_DEF }), radius: CW * 1.4, dist: [3.6], cap: [3], order: ORD.SOLID }); objects.push(...crabs.objects);
  const cg = [], yg = []; for (const k of [1, .3]) jobs.push(() => { cg.push(crab(k)); if (cg.length == 2) crabs.setGeo(cg); }, () => { yg.push(yeti(k)); if (yg.length == 2) yetis.setGeo(yg); });
  const cx = new Float32Array(NC), cz = new Float32Array(NC), way = new Float32Array(NC), cu = new Float32Array(NC), tx = new Float32Array(NC), tz = new Float32Array(NC), rest = new Float32Array(NC), up = new Float32Array(NC * 3), lay = new Float32Array(NC * 3); const at = new Float32Array(NC), sit = new Float32Array(NC); let tick = 0;
  const goal = (i) => { // somewhere at the edge of a thicket or of a chimney foot, near where it is now
    const w = THICKETS[i > 12 ? i * 7 % THICKETS.length : i % 6 == 3 ? 4 : i % 6], a = die() * TAU, r = w[2] + .12 + .55 * die(); tx[i] = w[0] + Math.cos(a) * r; tz[i] = w[1] + Math.sin(a) * r; if (Math.abs(tz[i] - fissure(tx[i])) < .55) { tx[i] = w[0]; tz[i] = w[1] + (w[1] > 0 ? -1 : -1) * (w[2] + .25); } };
  for (let i = 0; i < NC; i++) { goal(i); cx[i] = tx[i]; cz[i] = tz[i]; goal(i); way[i] = rnd() * TAU; rest[i] = rnd() * 6; crabs.A[i * 4 + 3] = .75 + .5 * rnd(); crabs.C[i * 4 + 3] = rnd() < .5 ? 1 : -1; up[i * 3 + 1] = 1; const v = .85 + .2 * rnd(); crabs.D[i * 4] = v; crabs.D[i * 4 + 1] = v * (.93 + .08 * rnd()); crabs.D[i * 4 + 2] = v * (.85 + .15 * rnd()); }
  const NY = 110, yetis = ctx.swarm({ n: NY, mat: ctx.mat({ vs: V_CRAB, fs: F_CRAB, swarm: true, defs: YETI_DEF }), radius: YL * 3, dist: [3.6], cap: [3], order: ORD.SOLID }); objects.push(...yetis.objects);
  jobs.push(() => { for (let i = 0; i < NY; i++) { const s = grip[i], k = i * 4; if (!s) { yetis.A[k + 3] = 0; continue; } const c = .8 + .5 * rnd(), a = rnd() * TAU, h = YL * .33 * c; yetis.A[k] = s[0] + s[3] * h; yetis.A[k + 1] = s[1] + s[4] * h; yetis.A[k + 2] = s[2] + s[5] * h; yetis.A[k + 3] = c; quatUp(yetis.Q, k, s[3], s[4], s[5], Math.cos(a) * .7, .8, Math.sin(a) * .7); yetis.C[k] = rnd(); yetis.C[k + 1] = 0; yetis.C[k + 2] = rnd() * TAU; yetis.C[k + 3] = 1; const v = .85 + .2 * rnd(); yetis.D[k] = v; yetis.D[k + 1] = v; yetis.D[k + 2] = v * .95; } });
  const NS = 20, shrimps = ctx.swarm({ n: NS, mat: ctx.mat({ vs: V_SHRIMP, fs: F_SHRIMP, swarm: true, side: 'both' }), radius: SH * 1.6, dist: [2.2], cap: [5], order: ORD.SOLID }); objects.push(...shrimps.objects);
  const sg = []; for (const k of [1, .3]) jobs.push(() => { sg.push(shrimp(k)); if (sg.length == 2) shrimps.setGeo(sg); });
  jobs.push(() => { for (let i = 0; i < NS; i++) { const s = perch[i], k = i * 4; if (!s) { shrimps.A[k + 3] = 0; continue; } const c = .75 + .5 * rnd(), a = rnd() * TAU, h = SH * .19 * c; for (let j = 0; j < 3; j++) shrimps.A[k + j] = s[j] + s[3 + j] * h; shrimps.A[k + 3] = c; quatUp(shrimps.Q, k, s[3], s[4], s[5], Math.cos(a), .3, Math.sin(a)); shrimps.D[k] = shrimps.D[k + 1] = shrimps.D[k + 2] = 1; } });
  const NF = 30, fish = ctx.swarm({ n: NF, mat: ctx.mat({ vs: V_POUT, fs: F_POUT, swarm: true }), radius: POUT.L * .62, dist: [2.6], order: ORD.SOLID }); objects.push(...fish.objects); 
  const fg = []; for (const k of [1, .45]) jobs.push(() => { fg.push(pout(k)); if (fg.length == 2) fish.setGeo(fg); });
  const fm = new Movers(ctx, NF, POUT, fish), home = new Int32Array(NF);
  for (let i = 0; i < NF; i++) { home[i] = i > 7 ? i * 5 % THICKETS.length : i % 4 == 3 ? 5 : i % 4; const w = THICKETS[home[i]], a = rnd() * TAU; fm.place(i, w[0] + Math.cos(a) * 1.0, ground(w[0], w[1]) + 1.15 + .3 * rnd(), w[1] + Math.sin(a) * 1.0, -Math.sin(a), 0, Math.cos(a), .72 + .42 * rnd()); const v = .85 + .2 * rnd(); fish.D[i * 4] = v; fish.D[i * 4 + 1] = v * (.9 + .12 * rnd()); fish.D[i * 4 + 2] = v * (.9 + .14 * rnd()); }

  // ---- plumes and flakes
  const VT = new Float32Array(48), band = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_BAND, fs: F_BAND, blend: 'add', uniforms: light }), ORD.WATER + 1); objects.push(band); jobs.push(() => { band.geometry = bandMesh(); });
  const plume = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_PLUME, fs: F_PLUME, blend: 'mix', uniforms: light }), ORD.MIX + 2), flakes = ctx.mesh(new BufferGeometry(), ctx.mat({ vs: V_FLAKE, fs: F_FLAKE, blend: 'add', uniforms: { Y: uY, V: { value: VT } } }), ORD.ADD, true); flakes.geometry.setDrawRange(0, 420); objects.push(plume, flakes);
  let few = 0, NP = 0, src = null, idx = null, key = null, aE, aG, aK;
  jobs.push(() => {
    // warm seepage under the shelves and out of the fissure
    for (const w of [[1.55, 1.34, 6.2, .15], [2.75, .1, 6.1, .14], [THICKETS[0][0], -1.5, THICKETS[0][1], .20], [THICKETS[1][0], -1.5, THICKETS[1][1], .20], [-1.2, -2.6, fissure(-1.2), .16], [1.5, -2.6, fissure(1.5), .16]]) { LAST[0] = w[0]; LAST[1] = w[1]; LAST[2] = w[2]; smoke(w[3], .34, 2, 2.4, CLEAR, .55); }
    NP = mouths.length; src = new Float32Array(NP * 12); idx = new Int32Array(NP); key = new Float32Array(NP);
    mouths.forEach((m, i) => { idx[i] = i; src.set([m[0], m[1] - .004, m[2], m[3], m[4], m[5], m[6], rnd(), m[7][0], m[7][1], m[7][2], m[8]], i * 12); });
    let v = 0; for (let i = 0; i < NP && v < 6; i++) if (src[i * 12 + 5] < 1.5 && src[i * 12 + 2] > 0) { for (let k = 0; k < 4; k++) { VT[v * 4 + k] = src[i * 12 + k]; VT[24 + v * 4 + k] = src[i * 12 + 4 + k]; } v++; }
    plume.geometry = plumeMesh(mouths); aE = plume.geometry.attributes.iE; aG = plume.geometry.attributes.iG; aK = plume.geometry.attributes.iK;
  });
  function sortPlumes(cam) { // far ones first; the order hardly ever changes
    let swap = !aE.userData; for (let i = 0; i < NP; i++) { const k = i * 12, a = src[k] - cam[0], c = src[k + 2] - cam[2]; key[i] = a * a + c * c; }
    for (let i = 1; i < NP; i++) for (let j = i; j > 0 && key[idx[j - 1]] < key[idx[j]] - .01; j--) { const t = idx[j]; idx[j] = idx[j - 1]; idx[j - 1] = t; swap = true; }
    if (!swap) return; aE.userData = true; let n = 0; for (let i = 0; i < NP; i++) { const k = idx[i] * 12, o = n * 4; if (few > 1 && src[k + 5] > 1.5 || few && src[k] * src[k] + src[k + 2] * src[k + 2] > 100) continue; // on slow phones without the smoke far off (few = 1), then without the shimmer (2)
      n++; for (let j = 0; j < 4; j++) { aE.array[o + j] = src[k + j]; aG.array[o + j] = src[k + 4 + j]; aK.array[o + j] = src[k + 8 + j]; } } plume.geometry.instanceCount = n; aE.needsUpdate = aG.needsUpdate = aK.needsUpdate = true;
  }

  die = luck; // from here on
  // ---- each frame
  const focus = new Float32Array(3), A = worms.A, WC = worms.C, CA = crabs.A, CC = crabs.C, YC = yetis.C; let turn = 0, calm = 9, ready = 0;
  function moveWorms(dt, cam) {
    // what is near the gills this frame: one fish or crab at a time, and the viewer
    turn = (turn + 1) % (NF + NC); let ax, ay, az, near; if (turn < NF) { const k = turn * 4; ax = fish.A[k] + fm.H[turn * 3] * .08; ay = fish.A[k + 1]; az = fish.A[k + 2] + fm.H[turn * 3 + 2] * .08; near = .085; } else { const k = (turn - NF) * 4; ax = CA[k]; ay = CA[k + 1] + .05; az = CA[k + 2]; near = .10; }
    if ((calm -= dt) < 0) { calm = 24 + 20 * luck(); const i = Math.floor(luck() * NW); touch(top[i * 3], top[i * 3 + 1], top[i * 3 + 2], .5 + .9 * luck()); }
    for (let a = 0; a < AL; a++) { const k = a * 5; if (alarm[k + 3] >= 0) { alarm[k + 3] += WORM.wave * dt; if (alarm[k + 3] > alarm[k + 4]) alarm[k + 3] = -1; } }
    const pull = 1 - Math.exp(-dt / (WORM.pull * .45)), vx = cam[0], vy = cam[1], vz = cam[2];
    for (let i = 0, j = 0, k = 0; i < NW; i++, j += 3, k += 4) {
      const x = top[j], y = top[j + 1], z = top[j + 2]; let hit = 0, d = (x - ax) * (x - ax) + (y - ay) * (y - ay) + (z - az) * (z - az);
      if (d < near * near) { hit = 1; if (hide[i] <= 0 && ext[i] > .9) touch(x, y, z, .22 + .25 * nerve[i]); }
      d = (x - vx) * (x - vx) + (y - vy) * (y - vy) + (z - vz) * (z - vz); if (d < .64 && ctx.shy) hit = 1;
      for (let a = 0; a < AL; a++) { const q = a * 5, r = alarm[q + 3]; if (r < 0) continue; const e = x - alarm[q], f = z - alarm[q + 2], g = Math.sqrt(e * e + f * f) * nerve[i]; if (g < r && g > r - .10) hit = 1; }
      if (hit && hide[i] < 1e6) hide[i] = WORM.hold[0] + (WORM.hold[1] - WORM.hold[0]) * nerve[(i * 7) % NW] - .2;
      if (hide[i] > 0) { hide[i] -= dt; ext[i] += (.0 - ext[i]) * pull; } else if (ext[i] < 1) ext[i] = Math.min(1, ext[i] + dt / WORM.out * (.35 + 1.3 * ext[i]));
      const e = ext[i]; WC[k + 1] = e * (1 - .03 * (1 + Math.sin(WC[k] + uT * .8)));
    }
  }
  let uT = 0; const sol = ctx.solids;
  function moveCrabs(dt, cam) {
    tick++;
    for (let i = 0; i < NC; i++) {
      const k = i * 4, j = i * 3, s = CA[k + 3]; let dx = tx[i] - cx[i], dz = tz[i] - cz[i], d = Math.sqrt(dx * dx + dz * dz) + 1e-6, want = 0, spin = 0;
      if (rest[i] > 0) { rest[i] -= dt; if (rest[i] <= 0) CC[k + 3] = luck() < .5 ? 1 : -1; } else if (d < .05) { goal(i); rest[i] = 2 + 9 * luck(); }
      else {
        dx /= d; dz /= d; // round the thickets, the viewer's feet and one another
        for (let t = 0; t < THICKETS.length; t++) { const w = THICKETS[t], a = cx[i] - w[0], b = cz[i] - w[1], l = Math.sqrt(a * a + b * b) + 1e-6, g = 1 - (l - w[2] * .95) / .3; if (g > 0) { const m = a / l * dz - b / l * dx > 0 ? 1 : -1; dx += a / l * g * 1.2 + m * b / l * -g * .9 * -1; dz += b / l * g * 1.2 - m * a / l * g * .9; } }
        for (let o = 0; o < NC; o++) if (o != i) { const a = cx[i] - cx[o], b = cz[i] - cz[o], l = a * a + b * b; if (l < .022) { const g = .9 * (1 - l / .022) / Math.sqrt(l + 1e-6); dx += a * g; dz += b * g; } }
        const f = Math.abs(cz[i] - fissure(cx[i])); if (f < .7) dz += (cz[i] > fissure(cx[i]) ? 1 : -1) * (1 - f / .7) * 2;
        // sideways gait: its right (or left) side leads
        let a = Math.atan2(dx, dz) - CC[k + 3] * Math.PI / 2 - way[i]; a -= Math.round(a / TAU) * TAU; spin = cl(a * 2.5, -.8, .8); way[i] += spin * dt; want = CRAB.U * s * (.75 + .5 * Math.sin(uT * .6 + i * 2)) * cl(1.3 - Math.abs(a), 0, 1); if (d < .12) want *= .6;
      }
      cu[i] += (want - cu[i]) * (1 - Math.exp(-dt * 6)); const v = cu[i], sn = Math.sin(way[i]), cs = Math.cos(way[i]), lead = CC[k + 3], mx = cs * lead, mz = -sn * lead; // its right-hand side in the world
      cx[i] += mx * v * dt; cz[i] += mz * v * dt; const go = v + Math.abs(spin) * CW * .7 * s, st = cl(go / (CRAB.U * .35), 0, 1); CC[k] = (CC[k] + lead * go * dt / (CRAB.step * s * Math.max(st, .2))) % 1; if (CC[k] < 0) CC[k] += 1; CC[k + 1] = st; CC[k + 2] = (CC[k + 2] + dt * (.8 + .4 * Math.sin(uT * .5 + i))) % (TAU * 10);
      // the lie of the ground under it: slope from four points round it, one crab in four each frame
      const e = CW * .8 * s, q = 1 - Math.exp(-dt * 7);
      if (v > 1e-4 || tick < 90) { GI[0] = cx[i]; GI[1] = cz[i]; look(); at[i] = GI[2]; }
      if ((i + tick & 3) == 0 && (v > 1e-4 || tick < 90)) { GI[0] = cx[i] + e; GI[1] = cz[i]; look(); const h1 = GI[2]; GI[0] = cx[i] - e; look(); const h2 = GI[2]; GI[0] = cx[i]; GI[1] = cz[i] + e; look(); const h3 = GI[2]; GI[1] = cz[i] - e; look(); const h4 = GI[2]; lay[j] = (h2 - h1) / (2 * e); lay[j + 1] = (h4 - h3) / (2 * e); lay[j + 2] = Math.max(h1 + h2, h3 + h4) * .5 - at[i]; }
            let nx = lay[j], nz = lay[j + 1]; const l = 1 / Math.sqrt(nx * nx + nz * nz + 1), rise = Math.max(0, lay[j + 2]);
      up[j] += (nx * l - up[j]) * q; up[j + 1] += (l - up[j + 1]) * q; up[j + 2] += (nz * l - up[j + 2]) * q; const w = 1 / Math.sqrt(up[j] * up[j] + up[j + 1] * up[j + 1] + up[j + 2] * up[j + 2]); nx = up[j] * w; const ny = up[j + 1] * w; nz = up[j + 2] * w;
      sit[i] += (at[i] + rise - sit[i]) * (tick < 4 ? 1 : 1 - Math.exp(-dt * 18));
      const ht = CW * .27 * s, hh = sit[i]; CA[k] = cx[i] + nx * ht; CA[k + 1] = hh + ny * ht; CA[k + 2] = cz[i] + nz * ht; QI[0] = nx; QI[1] = ny; QI[2] = nz; QI[3] = sn; QI[4] = 0; QI[5] = cs; quatIn(crabs.Q, k);
    }
  }
  function moveFish(dt, time, cam) {
    for (let i = 0; i < NF; i++) {
      const w = THICKETS[home[i]], k = i * 4, sd = fm.sd[i], a = sd + time * (.05 + .02 * Math.sin(sd)) * (i & 1 ? 1 : -1), r = w[2] * (.55 + .55 * Math.sin(time * .11 + sd * 1.7)) + .25;
      fm.clear(i); fm.wander(i, time, .045); fm.seek(i, w[0] + Math.cos(a) * r, ground(w[0], w[1]) + 1.12 + .22 * Math.sin(time * .19 + sd), w[1] + Math.sin(a) * r, .085, .5); if (ctx.shy) fm.avoid(i, cam[0], cam[1], cam[2], .8, 3, 1.5);
      const X = fish.A[k], Yy = fish.A[k + 1], Z = fish.A[k + 2]; for (let q = 0, e = ctx.nSolids * 4; q < e; q += 4) { const a = sol[q] - X, b = sol[q + 1] - Yy, c = sol[q + 2] - Z, l = sol[q + 3] + .75; if (a * a + b * b + c * c < l * l) fm.avoid(i, sol[q], sol[q + 1], sol[q + 2], sol[q + 3]); }
      GI[0] = X + fm.H[i * 3] * .25; GI[1] = Z + fm.H[i * 3 + 2] * .25; look(); const low = 1 - (Yy - GI[2] - .2) / .5; if (low > 0) fm.F[i * 3 + 1] += Math.min(low * low * 2, 3) * .12; // clear of the bottom
      for (let o = 0; o < NF; o++) if (o != i) { const x = fish.A[k] - fish.A[o * 4], y = fish.A[k + 1] - fish.A[o * 4 + 1], z = fish.A[k + 2] - fish.A[o * 4 + 2], d = x * x + y * y + z * z; if (d < .09) { const g = .5 * (1 - d / .09); fm.push(i, x * g, y * g, z * g); } }
      // it loafs: a few strokes, then a slow drift with the body almost still
      const lazy = smooth(-.25, .35, Math.sin(time * .37 + sd * 2.3) + .4 * Math.sin(time * .83 + sd)); fm.goal[i] = POUT.U * (.30 + .75 * lazy); fm.amp[i] += (.30 + .70 * lazy - fm.amp[i]) * (1 - Math.exp(-dt * 1.5)); fm.step(i, dt);
    }
  }
  const GL = [[-1.55, .3, 3.9, 2.8, 1.5], [1.7, 3.2, 6.2, 5.0, 2.4], [-4.0, 2.4, 5.0, 4.4, 2.5], [-2.6, .3, -4.6, 3.4, 1.8]];
  const GL2 = Float32Array.from(GLOWS, (g) => g[4]), BOX = new Float32Array([2.6, 2, 6.2, 5.8, -3.1, .8, 4.9, 4.5, -.6, 1, -6.6, 7.2, 7.2, .6, -.4, 3.9, -7.3, .5, .5, 3.9]); let blink = 0; // middle and reach of the first five groups
  return { objects, jobs, dive: 3, focus, crabs, fish, worms, yetis, shrimps, thickets: THICKETS, touch, probe: 0,
    setQuality(q) { const f = q < .3 ? 2 : q < .5 ? 1 : 0; if (f != few) { few = f; if (aE) aE.userData = null; } Y[2] = Math.round(2.5 + 2.5 * q); Y[3] = q; flakes.geometry.setDrawRange(0, Math.round(140 + 280 * q)); worms.cap[0] = Math.round(4 + 8 * q); worms.cap[1] = Math.round(18 + 24 * q); },
    start() {
      if (copies) { for (let i = 0; i < kept.length; i++) kept[i].set(copies[i]); clock = clock0; tick = nums[0]; turn = nums[1]; calm = nums[2]; nextA = nums[3]; }
      else if (moved) { kept = [dice, fm.A, fm.Q, fm.C, fm.H, fm.F, fm.W, fm.u, fm.goal, fm.amp, fm.roll, fm.hz, CA, crabs.Q, CC, YC, WC, cx, cz, way, cu, tx, tz, rest, up, lay, at, sit, ext, hide, alarm]; copies = kept.map((a) => a.slice()); clock0 = clock; nums = [tick, turn, calm, nextA]; }
    },
    update(dt, real, cam) {
      if (dt > .1) dt = .1; moved = true; const time = uT = clock += dt, c = time * .021; Y[0] = PLUME.U * Math.cos(.5 + .5 * Math.sin(c)); Y[1] = PLUME.U * Math.sin(.5 + .5 * Math.sin(c)); // the tide turns the current slowly
      moveFish(dt, time, cam); moveCrabs(dt, cam); moveWorms(dt, cam);
      for (let i = 0, k = 2; i < NY; i++, k += 4) YC[k] = (YC[k] + dt * TAU * YETI.wave * (.8 + .4 * worms.D[i * 4 + 3])) % (TAU * 10);
      for (let i = 0; i < 4; i++) { const g = GL[i], f = g[4] * (.86 + .09 * Math.sin(time * 2.3 + i * 2) + .05 * Math.sin(time * 5.1 + i)); ctx.water.light(i, g[0], g[1], g[2], g[3], f, f * .34, f * .09); }
      GL2[NG - 1] = 13 * (ctx.lava || 0); for (let i = 0; i < NG; i++) { const f = GL2[i] * (.86 + .09 * Math.sin(time * 2.3 + i * 2) + .05 * Math.sin(time * 5.1 + i)), k = i * 8 + 4; VL[k] = f; VL[k + 1] = f * .37; VL[k + 2] = f * .10; }
      if (++blink & 1) for (let i = 0; i < 5; i++) stacks[i].visible = inView(cam, BOX[i * 4], BOX[i * 4 + 1], BOX[i * 4 + 2], BOX[i * 4 + 3]); // chimney groups, looked at every other frame
      stacks[5].visible = cam[5] > -.75; stacks[6].visible = cam[5] < .75;
      stones.commit(cam); mussels.commit(cam); worms.commit(cam); crabs.commit(cam); yetis.commit(cam); shrimps.commit(cam); fish.commit(cam);
      fit(stones, 4.5, 0); fit(mussels, 3.6, 0); fit(worms, 2.9, 5); fit(crabs, 3.6, 0); fit(yetis, 3.4, 0); fit(shrimps, 2.2, 0); if (aE) sortPlumes(cam);
      const p = this.probe, s = p == 1 ? crabs.A : p == 2 ? yetis.A : fish.A; focus[0] = s[0]; focus[1] = s[1]; focus[2] = s[2];
    } };
}
function quatNorm(Q, k) { const l = 1 / (Math.hypot(Q[k], Q[k + 1], Q[k + 2], Q[k + 3]) || 1); for (let i = 0; i < 4; i++) Q[k + i] *= l; }

export { shrimp, SH, V_SHRIMP, F_SHRIMP, vn };
export function create(ctx) { return ctx.dive == 2 ? midnight(ctx) : vents(ctx); }

// ==================================================================================================================== dive 2
// The midnight zone has no scenery: what gives it depth are things adrift. Clumps of marine snow up close (real little solids, lit by the
// lamp), and out in the dark creatures that flash, from 9 to 70 m away.
// Aggregates are .5 mm to several cm across by definition; they sink 17 to 100 m a day near the surface (see water.js), about 1 mm a second.
// Flash shapes: a turning wheel of light (the alarm display of crown jellies), a ripple running down a chain (siphonophores), a puff of glowing
// specks (copepods and shrimps) and single blinks. Colours 440 to 500 nm. Rates and sizes are estimates.
const V_CLUMP = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){
  float id=float(gl_InstanceID);vec3 h=h31(id*1.7+3.),g=h31(id*2.9+41.);const float B=7.6;float s=mix(.55,2.9,g.x*g.x*g.x);
  vec3 dr=vec3(.019,-(.0004+.0011*g.y),.012)*uTime+.07*vec3(sin(uTime*.21+h.y*40.),.5*sin(uTime*.17+h.z*40.),cos(uTime*.19+h.x*40.));
  vec3 C=mod(h*B+dr-uC.xyz,B)-.5*B+uC.xyz;float D=distance(C,uC.xyz);
  // strings of slime with crumbs on them, each stretched and curled its own way, tumbling very slowly
  vec3 p=position*vec3(1.,mix(.7,1.7,g.z),1.),n=nrm(normal/vec3(1.,mix(.7,1.7,g.z),1.));M=position+h;float k=.004*sin(p.y*260.+h.x*30.);p.x+=k+sin(p.y*90.+h.y*20.)*.004;p.z+=sin(p.y*70.+h.z*20.)*.005;
  vec3 ax=nrm(g-.5+.01);float a=h.x*20.+uTime*(.05+.12*g.y);p=arot(p,ax,a);n=arot(n,ax,a);
  float near=smoothstep(.75,1.35,D)*smoothstep(B*.5,B*.38,D);P=C+p*s*near;N=n;q=part;t=vec4(h,g.x);gl_Position=near>.01?proj(P):vec4(2,2,2,1);
}`;
const F_CLUMP = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);float nv=abs(dot(n,V)),id=q.z*32767.;
  vec3 k=mix(vec3(.60,.60,.55),vec3(.62,.48,.34),t.x);float a=id<.5?.24+.46*pow(1.-nv,2.):.85;if(id>1.5)k=vec3(.22,.26,.16);
  
  vec4 z=noi(M*17.,max(log2(pix(distance(P,uC.xyz))*17.*64./1.5),0.));if(id<.5)a*=smoothstep(.30,.62,z.g*.7+z.b*.45);k*=.55+.9*z.g; // ragged, full of holes
  gRim=.5;o=vec4(shade(k,P,n,V,.2,.85,vec3(0))*a,a);}`;
const GROUPS = 84, EACH = 26, SHEET = 1100;
const V_FAR = /*glsl*/`flat out vec4 c;
void main(){
  int gi=gl_VertexID/${EACH},vi=gl_VertexID-gi*${EACH};float G=float(gi),v=float(vi),x=v/${EACH - 2}.;
  if(gi>=${GROUPS}){ // the deep scattering layer: thin sheets of small animals far above and below, which give the dark a floor and a ceiling
    float i=float(gl_VertexID-${GROUPS * EACH});vec3 a=h31(i*1.13+9.),b=h31(i*2.3+31.);const float R=64.;vec2 w=mod(a.xy*R+uTime*vec2(.03,.02)-uC.xz,R)-.5*R+uC.xz;
    float lo=step(.36,a.z),y=lo>.5?-8.5:10.5;y+=1.5*sin(w.x*.11+w.y*.07+uTime*.03)+.9*sin(w.y*.23-w.x*.05)+(b.x-.5)*(b.y<.85?.5:4.)+.12*sin(uTime*.4+b.z*30.);
    vec3 p=toView(vec3(w.x,y,w.y));float D=length(p),z=.030*2./max(pix(D),1e-5),q=clamp(z*1.6,2.2,7.),l=exp(-wC.b*D*.75)*smoothstep(R*.5,R*.36,D);
    c=vec4(mix(vec3(.030,.10,.34),vec3(.10,.09,.32),b.y)*(lo>.5?1.15:.8)*(.45+.55*sin(uTime*(.3+b.z)+b.x*40.))*l*3.2*min(z*z*3./(q*q),1.),0);
    gl_PointSize=q;gl_Position=c.b>.001&&p.z>.05?projV(p):vec4(2,2,2,1);return;}
  // each place lives for one show, then the next show happens somewhere else
  float every=mix(8.,19.,h11(G*3.1+2.)),tt=uTime/every+h11(G*7.7)*9.,show=floor(tt),u=(tt-show)*every;vec3 h=h31(show*13.7+G*31.1+5.),k=h31(show*5.3+G*17.9+77.);
  float kind=float(gi%4),far=7.+46.*pow(h.x,1.35),an=6.2832*h.y,el=(h.z-.42)*2.1,ce=cos(el);vec3 C=vec3(cos(an)*ce,sin(el),sin(an)*ce)*far;
  u-=k.x*every*.45;vec3 X=nrm(vec3(sin(an+k.y*6.),.8*(k.z-.5),cos(an+k.y*6.))),Y=nrm(cross(X,vec3(.13,.97,.2))),Z=cross(X,Y),p;float e=0.,sz;
  vec3 col=mix(vec3(.05,.30,1.),vec3(.06,.75,.85),k.z);
  if(kind<.5){ // wheel: light runs round the bell, twice a second, for a few seconds
    float a=x*6.2832*${EACH - 2}./${EACH - 1}.,r=.16+.16*k.y;p=(X*cos(a)+Z*sin(a))*r+Y*.03*sin(a*8.);float w=fract(a/6.2832-u*1.1);e=u>0.?exp(-w*5.)*smoothstep(0.,.3,u)*smoothstep(6.5,3.5,u):0.;sz=.022;}
  else if(kind<1.5){ // chain: a ripple down many small bells
    float l=1.5+4.*k.y;p=X*(x-.5)*l+Y*.18*l*sin(x*5.+k.x*9.+uTime*.1)+Z*.1*l*cos(x*4.+uTime*.08);float w=u-x*l*.55;e=u>0.?(w>0.?min(w*9.,1.)*exp(-w*1.5):0.)*.9:0.;sz=.026;}
  else if(kind<2.5){ // puff: glowing fluid thrown out, swelling and fading
    vec3 d=nrm(h31(v+show*3.+G)-.5);float r=(.10+.30*fract(v*.618))*(1.-exp(-max(u,0.)*1.4));p=d*r+vec3(0,-.03*u,0);e=u>0.?min(u*8.,1.)*exp(-u*.75)*(.5+.5*sin(v*9.+u*5.)):0.;sz=.018;}
  else{ // blinks: scattered small animals answering each other
    vec3 d=h31(v*1.9+show+G*2.)-.5;p=d*vec3(5.,2.5,5.)*(.5+k.y);float w=u-length(d)*4.-h11(v*3.3+G)*2.;e=w>0.?min(w*14.,1.)*exp(-w*4.5):0.;sz=.022;}
  // the last point of each group is the glow that the water itself takes on round the show
  bool halo=vi==${EACH - 1};if(halo){p=vec3(0);sz=kind<.5?.5:kind<1.5?1.1:kind<2.5?.45:1.2;e=u>0.?min(u*3.,1.)*exp(-max(u-(kind<.5?3.:kind<1.5?2.2:.6),0.)*1.3)*.035:0.;}
  vec3 P=C+p,w=toView(P);float D=length(w),px=sz*2./max(pix(D),1e-5),s=halo?clamp(px,4.,20.):clamp(px*2.6,2.8,20.);
  // real absorption would hide most of this beyond 40 m; the loss is eased with distance so that the dark has a far side
  c=vec4(col*e*(halo?1.:9.*min(px*px*5./(s*s),1.))*exp(-wC*D*.55),halo?1.:0.);gl_PointSize=s;gl_Position=max(c.g,c.b)>.0008&&w.z>.05?projV(w):vec4(2,2,2,1);
}`;
const F_FAR = /*glsl*/`flat in vec4 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);o=vec4(c.rgb*(c.w>.5?exp(-r*3.2)*max(1.-r,0.)*1.6:(exp(-r*7.)+.16*exp(-r*2.))*max(1.-r,0.)*1.7),0);}`;
function midnight(ctx) {
  const N = 64, clumps = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_CLUMP, fs: F_CLUMP, blend: 'mix', side: 'both' }), ORD.MIX - 2), far = ctx.mesh(new BufferGeometry(), ctx.mat({ vs: V_FAR, fs: F_FAR, blend: 'add' }), ORD.ADD - 2, true); far.geometry.setDrawRange(0, GROUPS * EACH + SHEET);
  return { objects: [clumps, far], dive: 2, update() {}, setQuality(q) { if (clumps.geometry.isInstancedBufferGeometry) clumps.geometry.instanceCount = Math.round(N * (.4 + .6 * q)); far.geometry.setDrawRange(0, GROUPS * EACH + Math.round(SHEET * q)); },
    jobs: [() => { // one clump: a thin veil, a few threads, crumbs caught in them. About 2.5 cm across at scale 1
      const P = [], r = ctx.rnd, R = (a) => (r() - .5) * a;
      P.push(ball({ r: .009, sub: 1, id: 0, squash: [1, .8, .7], disp: (x, y, z) => 1 + .8 * vn(x * 2.9 + 4, y * 2.9, z * 2.9) }));
      for (let i = 0; i < 3; i++) P.push(tube({ pts: [[R(.01), -.012 - r() * .014, R(.01), .0003], [R(.012), R(.01), R(.012), .0008], [R(.012), .010 + r() * .016, R(.012), .0002]], seg: [5, 3], id: 0 }));
      for (let i = 0; i < 4; i++) P.push(ball({ r: .0008 + .0016 * r() ** 2, sub: 0, id: 1 + (i & 1), at: [R(.016), R(.03), R(.014)] }));
      const g = merge(P), q = new InstancedBufferGeometry(); q.setIndex(g.index); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.instanceCount = N; q.boundingSphere = new Sphere(); clumps.geometry = q;
    }] };
}
