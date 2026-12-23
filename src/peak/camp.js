// Camp: the things close to the viewer on the snowy shoulder. A stone chorten with mani stones and a butter lamp, strings of prayer flags
// (lung ta) that run from it over the viewer's head, half buried boulders, cushion plants, an ice axe with a rope, footprints to the lip.
//
// Exports in the object create() returns: focus (the lamp), places { chorten, lamp, flags, axe, mani, cushion, wool } as [x, y, z] arrays.
//
// FLAGS. Every string is a pendulum hung between two posts: it sags, the wind blows the sag plane sideways (damped swing) and shakes a second
// mode. Every flag is a sheet that cannot stretch: the shader adds up its slope from the sewn top edge to the free bottom, so waves travel down
// (and along the string, with the wind) and grow on the way. Sources and estimates:
//   flapping frequency f L / U = .23 for a flag waving with one neck, .4 to .6 with two necks (values collected in Raynaud and Mulleners, arXiv
//     2602.06237, after Virot et al. 2013, Eloy et al. 2008, Chun-Yu et al. 2010); it grows in proportion to the wind (Taneda 1968, same place).
//     A .34 m flag in 5.5 m/s beats 3.7 times a second. The second mode joins in while a gust builds up: that is the snap (estimate).
//   lean of a hanging flag: wind pressure .5 * .74 kg/m3 (air at 5200 m) * U2 against cotton of about 110 g/m2, softened to tan = .019 U2 because the line gives way (estimate).
// PLANTS. Arenaria bryophylla, a cushion plant found up to 6180 m, small white flowers; Saussurea gossypiphora, the woolly snow lotus, 10 to 20 cm.
// STONES. Built stone by stone; faces that can be seen neither from the viewer's way (path.js) nor from the sun are left out. All textures are worked out here, in small jobs.
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, DataTexture, RGBAFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping, DynamicDrawUsage, Sphere } from 'three';
import { ORD, inView, rng } from '../ocean/core.js';
import { ball, sheet, tube, revolve, merge, normals, join, place, smooth, copy } from '../ocean/mesh.js';
import { SUN_AZ } from './air.js';
import { ground as SITE, CHORTEN, POLE } from './site.js';
import { WAY } from '../ocean/path.js';

const TAU = Math.PI * 2, cl = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ROCK = 0, WASH = 1, OCHRE = 2, SNOW = 3, MANI = 4 /* 4 row of six syllables, 5 OM, 6 wheel */, WOOD = 10, STEEL = 11, ROPE = 12, BRASS = 13, ICE = 14, CUSH = 15, WOOL = 16, LEAF = 17, PETAL = 18;

// ---- noise for the workshop
const hs = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const md = (a, m) => ((a % m) + m) % m, fd = (x) => x * x * x * (x * (x * 6 - 15) + 10);
function vn(x, y, m, k) { const i = Math.floor(x), j = Math.floor(y), u = fd(x - i), v = fd(y - j), a = md(i, m), b = md(i + 1, m), c = md(j, m), d = md(j + 1, m); return mix(mix(hs(a, c, k), hs(b, c, k), u), mix(hs(a, d, k), hs(b, d, k), u), v); }
function fb2(x, y, m, k, o = 4) { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x * m, y * m, m, k + i); n += a; a *= .5; m *= 2; } return s / n; }
function v3(x, y, z, k) { const i = Math.floor(z), w = fd(z - i); return mix(vn(x, y, 1024, k + i * 7), vn(x, y, 1024, k + i * 7 + 7), w) * 2 - 1; }
const fb3 = (x, y, z, k) => v3(x, y, z, k) * .55 + v3(x * 2.1, y * 2.1, z * 2.1, k + 91) * .3 + v3(x * 4.3, y * 4.3, z * 4.3, k + 173) * .15;

// ---- textures: 256 x 256, RGBA. Stone: slope xy, height, lichen. Carving: slope xy, height of the relief, and the print of the flags in alpha
const T = 256;
function stoneTexel(u, v) {
  u += .02 * fb2(u, v, 5, 60, 2); v += .02 * fb2(u, v, 5, 70, 2);
  let h = fb2(u, v, 4, 1, 5) * .55;
  for (let q = 0; q < 2; q++) { // broken faces: every cell is a small plane with its own tilt; the seams between some of them are cracks
    const m = q ? 19 : 6, x = u * m, y = v * m * (q ? 1.0 : 1), ix = Math.floor(x), iy = Math.floor(y); let d1 = 9, d2 = 9, bi = 0, bj = 0, bx = 0, by = 0;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const ci = md(ix + a, m), cj = md(iy + b, m), px = ix + a + .15 + .7 * hs(ci, cj, 11 + q) - x, py = iy + b + .15 + .7 * hs(ci, cj, 21 + q) - y, d = px * px * .55 + py * py * 1.5; if (d < d1) { d2 = d1; d1 = d; bi = ci; bj = cj; bx = px; by = py; } else if (d < d2) d2 = d; }
    const w = q ? .10 : .26, edge = Math.sqrt(d2) - Math.sqrt(d1); h += w * (hs(bi, bj, 31 + q) * .7 + (hs(bi, bj, 41 + q) - .5) * bx * 1.3 + (hs(bi, bj, 51 + q) - .5) * by * 1.3);
    if (!q && hs(bi, bj, 61) > .45) h -= .20 * (1 - smooth(.0, .07, edge));
  }
  h += .10 * Math.pow(1 - Math.abs(vn(u * 3, v * 22, 3 * 22, 81) * 2 - 1), 3) * vn(u * 4, v * 4, 4, 82); // the grain of a layered rock
  h -= .07 * smooth(.66, .9, vn(u * 64, v * 64, 64, 83)) * smooth(.4, .7, vn(u * 7, v * 7, 7, 84)); // pits, here and there
  h += .045 * (vn(u * 90, v * 90, 90, 85) - .5); // grain
  return h;
}
// lichen grows as round crusts with lobed rims: 0 bare, .5 at the rim, up to 1 in the old middle
function lichen(u, v, n) {
  let b = 0; for (const [m, s, p] of [[4, 190, .75], [9, 230, .6], [19, 270, .5]]) { const x = u * m, y = v * m, X = Math.floor(x), Y = Math.floor(y); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const i = md(X + a, m), j = md(Y + c, m); if (hs(i, j, s) > p) continue; const dx = X + a + .2 + .6 * hs(i, j, s + 1) - x, dy = Y + c + .2 + .6 * hs(i, j, s + 2) - y, w = Math.atan2(dy, dx), r = (.18 + .30 * hs(i, j, s + 3)) * (1 + .10 * Math.sin(w * 7 + i * 3) + .07 * Math.sin(w * 13 + j) + .9 * (n - .5)), d = Math.hypot(dx, dy) / r; if (d < 1) b = Math.max(b, 1 - .5 * d); } }
  return b * (.88 + .24 * vn(u * 70, v * 70, 70, 97)) + .3 * (n - .5);
}
function toGrad(H, out, amp, ch, tile) { // slopes into channels 0 and 1, heights into 2. amp = height in texels
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const w = tile ? (x) => x & T - 1 : (x) => cl(x, 0, T - 1), k = (j * T + i) * 4, gx = (H[j * T + w(i + 1)] - H[j * T + w(i - 1)]) * .5 * amp, gy = (H[w(j + 1) * T + i] - H[w(j - 1) * T + i]) * .5 * amp; out[k] = cl(gx / 4 + .5, 0, 1) * 255; out[k + 1] = cl(gy / 4 + .5, 0, 1) * 255; out[k + 2] = cl(H[j * T + i] * ch, 0, 1) * 255; }
}
// Tibetan letters as strokes, x 0..1, y 0 at the head line and down. [half width, x, y, x, y ...]
const AL = {
  a: [[.09, 0, .0, 0, .85, .12, 1.0, .45, .98, .55, .8, .42, .55, .62, .3], [.09, .25, 0, .72, 0], [.07, .3, 0, .32, .28, .62, .3], [.06, .5, .6, 1, .85], [.09, 1, 0, 1, 1.35]],
  ma: [[.09, 0, 0, .7, 0], [.07, .6, 0, .6, .36, .15, .4, 0, .62, .16, .9, .4, .86, .46, .62, .42, .42], [.06, .45, .62, 1, .82], [.09, .86, 0, 1, 0, 1, 1.35]],
  na: [[.09, 0, 0, 1, 0], [.07, .62, 0, .5, .34, .2, .42, .1, .7, .08, 1.4], [.07, .5, .34, .86, .45, .94, .72, .68, .95, .44, .8, .3, .5]],
  pa: [[.09, .16, 0, .42, 0], [.07, .18, 0, .16, .25, 0, .45, 0, .8], [.08, 0, .66, 1, .66], [.09, .8, 0, 1, 0, 1, 1.35]],
  da: [[.09, .34, 0, 1, 0], [.07, .36, 0, .04, .42, .02, .66, .12, .72], [.08, .04, .46, .66, .46, .96, .74, 1, 1.05]],
  ha: [[.09, .3, 0, 1, 0], [.07, .32, 0, 0, .34, .26, .5, .3, .78], [.08, .02, .36, .84, .36, 1, .55, 1, 1.05]],
  o: [[.08, 0, 0, .24, .02, .5, .3, .7, .02, 1, 0]], i: [[.08, .0, .4, .02, .08, .34, 0, .8, .45]], e: [[.09, 0, 0, .35, .05, .85, .42]],
  ring: [[.07, .5, 0, .68, .1, .68, .28, .5, .38, .32, .28, .32, .1, .5, 0]], sun: [[.07, 0, .3, .2, .5, .8, .5, 1, .3], [.07, .5, 0, .66, .12, .5, .28, .34, .12, .5, 0]],
  achung: [[.07, 0, .32, .2, .02, .5, .0, .5, .3, .85, .62]], u: [[.08, 0, 0, .32, .36, .8, .36, .86, .06]]
};
// a syllable = letters with place and size: [letter, x, y, width, height]
const SYL = [[['a', 0, 0, 1, 1], ['o', .05, -.42, .9, .7], ['ring', .8, -.78, .5, .8]], [['ma', 0, 0, 1, 1]], [['na', 0, 0, 1, 1], ['i', .12, -.46, .9, .85]], [['pa', 0, 0, 1, 1]], [['da', 0, 0, .95, .72], ['ma', .05, .82, .9, .62], ['e', 0, -.42, .9, .7]], [['ha', 0, 0, 1, .8], ['achung', .15, .92, .7, .6], ['u', .1, 1.36, .85, .7], ['sun', .15, -.62, .75, .8]]];
function stroke(H, w, x0, y0, x1, y1, soft = 1.2, max = 1) { // one round line into a height field, in texels
  for (let j = Math.max(0, Math.floor(Math.min(y0, y1) - w - 2)); j < Math.min(T, Math.max(y0, y1) + w + 3); j++) for (let i = Math.max(0, Math.floor(Math.min(x0, x1) - w - 2)); i < Math.min(T, Math.max(x0, x1) + w + 3); i++) {
    const dx = x1 - x0, dy = y1 - y0, t = cl(((i - x0) * dx + (j - y0) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1), d = Math.hypot(i - x0 - dx * t, j - y0 - dy * t), h = max * smooth(w + soft * .5, w - soft * .5, d) ; if (h > H[j * T + i]) H[j * T + i] = h; }
}
function letter(H, k, x, y, w, h, bold, soft) { for (const s of AL[k]) for (let p = 1; p + 3 < s.length; p += 2) stroke(H, s[0] * bold, x + s[p] * w, y + s[p + 1] * h, x + s[p + 2] * w, y + s[p + 3] * h, soft); }
const syllable = (H, n, x, y, w, h, bold, soft) => { for (const l of SYL[n]) letter(H, l[0], x + l[1] * w, y + l[2] * h, l[3] * w, l[4] * h, bold * Math.min(1, .35 + .65 * l[4]), soft); };
function carve(H) { // the relief: v runs downwards here
  for (let k = 0; k < 6; k++) syllable(H, k, 27 + k * 35.5, 45, 24, 27, 30, 2);
  for (const y of [8, 118]) stroke(H, 2.2, 8, y, 247, y, 2.5);
  // OM within a ring of petals
  syllable(H, 0, 46, 186, 36, 32, 42, 2.5); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, b = a + .2, c = a - .2, X = (r, q) => 64 + r * Math.cos(q), Y = (r, q) => 192 + r * Math.sin(q); stroke(H, 1.5, X(47, b), Y(47, b), X(59, a), Y(59, a), 2); stroke(H, 1.5, X(47, c), Y(47, c), X(59, a), Y(59, a), 2); stroke(H, 1.4, X(46, a), Y(46, a), X(46, a + TAU / 16), Y(46, a + TAU / 16), 2); }
  // the wheel of eight spokes
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .2; stroke(H, 3, 192 + 12 * Math.cos(a), 192 + 12 * Math.sin(a), 192 + 42 * Math.cos(a), 192 + 42 * Math.sin(a), 2.5); stroke(H, 4.5, 192 + 56 * Math.cos(a), 192 + 56 * Math.sin(a), 192 + 58 * Math.cos(a), 192 + 58 * Math.sin(a), 2.5); }
  for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, b = a + TAU / 40; for (const [r, w] of [[46, 4], [11, 3.2]]) stroke(H, w, 192 + r * Math.cos(a), 192 + r * Math.sin(a), 192 + r * Math.cos(b), 192 + r * Math.sin(b), 2.5); }
}
function print(H) { // the block print: a frame, lines of the mantra, the wind horse with the jewel on its back
  for (const [m, w] of [[9, 1.6], [15, .8]]) { stroke(H, w, m, m, T - m, m); stroke(H, w, T - m, m, T - m, T - m); stroke(H, w, T - m, T - m, m, T - m); stroke(H, w, m, T - m, m, m); }
  for (let r = 0; r < 11; r++) { const y = 26 + r * 20.5, mid = r > 2 && r < 8; for (let c = 0; c < 15; c++) { const x = 22 + c * 14.4; if (mid && x > 62 && x < 184) continue; syllable(H, (c + r * 4) % 6, x, y, 9, 7.5, 11, 1.4); } }
  const L = (w, ...p) => { for (let k = 0; k + 3 < p.length; k += 2) stroke(H, w, p[k], p[k + 1], p[k + 2], p[k + 3], 1.6); };
  L(11, 112, 134, 146, 132); L(8, 108, 130, 96, 112); L(5, 94, 111, 82, 119); L(4, 106, 140, 92, 152, 96, 166); L(4, 112, 142, 110, 158, 101, 170); L(4.4, 150, 138, 160, 153, 154, 170); L(4, 146, 142, 143, 158, 134, 168);
  L(3.6, 156, 129, 170, 122, 177, 134, 173, 148); L(2.4, 100, 108, 110, 114, 116, 124); L(1.8, 97, 104, 100, 98); L(6, 128, 110, 129, 111); L(2, 120, 116, 118, 104, 122, 98); L(2, 137, 116, 140, 104, 135, 97); L(2, 128, 101, 129, 90);
}

// ---- stones
const V0 = (p) => p.p.length / 3;
function fill(p, id, rgb, a = 1) { p.c = []; for (let v = 0; v < V0(p); v++) { p.q[v * 4 + 2] = id; p.c.push(rgb[0], rgb[1], rgb[2], typeof a == 'function' ? a(v) : a); } return p; }
// a stone from an outline in x, y (n points round), thick along z: rings = [z, inset, shade], closed at both ends when lid = 1
function slab(R, w, h, d, { n = 12, chip = .10, square = 5, bev = .16, layers = 1, id = ROCK, rgb = [1, 1, 1], flat = .012, uv = 0, back = true, dark = .55 } = {}) {
  const o = []; let ch = 0; for (let k = 0; k < n; k++) { const a = (k + .5 + (R() - .5) * .5) / n * TAU, c = Math.cos(a), s = Math.sin(a), r = Math.pow(Math.pow(Math.abs(c), square) + Math.pow(Math.abs(s), square), -1 / square); ch = R() < .25 ? R() * chip * 2 : R() * chip * .7; o.push([c * r * (1 - ch) * w / 2, s * r * (1 - ch) * h / 2]); }
  const b = Math.min(w, h, d * 2) * bev, S = Math.min(w, h), rings = back ? [[-d / 2, b * 1.2, dark * .8], [-d / 2 + b * .8, b * .15, dark]] : [[-d / 2, 0, dark * .5]]; for (let l = 1; l < layers; l++) rings.push([-d / 2 + d * l / layers, b * (R() * .8 - .1), .85]); rings.push([d / 2 - b * .8, b * R() * .3, back ? .95 : dark * 1.25], [d / 2, b * 1.25, 1]);
  const p = [], q = [], i = [], c = [], tx = (R() - .5) * flat * 2, ty = (R() - .5) * flat * 2, J = rings.map(() => 0), add = (x, y, z, a) => { p.push(x, y, z); q.push(uv ? .5 - x / w : 0, uv ? -y / h * 2 : 0, id, 0); c.push(rgb[0], rgb[1], rgb[2], a); };
  for (let r = 0; r < rings.length; r++) for (let k = 0; k < n; k++) { const [z, e, a] = rings[r], x = o[k][0], y = o[k][1], l = Math.hypot(x, y), top = r == rings.length - 1, g = 1 - Math.min(.45, e / l * (.7 + .6 * R())) + J[r]; add(x * g, y * g, z + (top || r == rings.length - 2 ? x * tx / S + y * ty / S : 0) + (R() - .5) * b * .35, a); }
  const F = (rings.length - 1) * n, m = p.length / 3; // front: one inner ring and a middle, slightly uneven
  if (n > 9) { for (let k = 0; k < n; k++) { const v = F + k; add(p[v * 3] * .5, p[v * 3 + 1] * .5, d / 2 + (R() - .5) * flat * .8, 1); } add(0, 0, d / 2 + (R() - .5) * flat, 1); } else add(0, 0, d / 2 + R() * flat, 1);
  for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < n; k++) { const a = r * n + k, e = r * n + (k + 1) % n; i.push(a, e, a + n, e, e + n, a + n); }
  for (let k = 0; k < n; k++) { const e = (k + 1) % n; if (n > 9) i.push(F + k, F + e, m + k, F + e, m + e, m + k, m + k, m + e, m + n); else i.push(F + k, F + e, m); }
  if (back) { const z = p.length / 3; add(0, 0, -d / 2, dark * .8); for (let k = 0; k < n; k++) i.push((k + 1) % n, k, z); }
  return { p, q, i, c };
}
// flat on the ground: thickness along y
const lay = (p, x, y, z, yaw, tilt = 0, roll = 0) => { place(p, { rot: [-Math.PI / 2, 0, 0] }); place(p, { rot: [tilt, 0, roll] }); return place(p, { rot: [0, yaw, 0], move: [x, y, z] }); };
const up = (p, x, y, z, yaw, lean = 0) => { place(p, { rot: [lean, 0, 0] }); return place(p, { rot: [0, yaw, 0], move: [x, y, z] }); }; // face along +z before the turn

// a boulder: a ball cut by planes the way frost splits rock, with a little noise. Returns a part; size in metres
function boulder(R, sub, size, { cuts = 13, rough = .05, rgb = [1, 1, 1], layer = 0, ball: rnd = .06 } = {}) {
  const pl = []; for (let k = 0; k < cuts; k++) { const y = k < 2 ? .82 + .1 * R() : R() * 1.5 - .75, a = k * 2.4 + R() * 1.2, h = Math.sqrt(1 - y * y); pl.push([h * Math.cos(a), y, h * Math.sin(a), .62 + .34 * R()]); }
  const s = Math.floor(R() * 900);
  const p = ball({ sub, disp: (x, y, z) => { let r = 1.12; for (const c of pl) { const d = c[0] * x + c[1] * y + c[2] * z; if (d > .05) { const q = c[3] / d, h = cl(.5 + .5 * (r - q) / rnd, 0, 1); r = mix(r, q, h) - rnd * .5 * h * (1 - h); } } r += rough * fb3(x * 2.3 + 40, y * 2.3 + 40, z * 2.3 + 9, s); if (layer) { const t = (y * r * 5.5 + .35 * v3(x * 2 + 9, z * 2 + 9, 1.5, s)) , f = t - Math.floor(t); r += layer * (smooth(0, .25, f) - f); } return r; } });
  place(p, { scale: [size[0] / 2, size[1] / 2, size[2] / 2] }); return fill(p, ROCK, rgb);
}
// keep only what the viewer (or the sun, for the shadows) can see: faces turned away and faces under the snow go
function trim(p, low) {
  const P = p.p, I = []; for (let k = 0; k < p.i.length; k += 3) {
    const a = p.i[k] * 3, b = p.i[k + 1] * 3, c = p.i[k + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2], nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u, l = Math.hypot(nx, ny, nz) || 1;
    if (low && P[a + 1] < low(P[a], P[a + 2]) && P[b + 1] < low(P[b], P[b + 2]) && P[c + 1] < low(P[c], P[c + 2])) continue;
    let see = (nx * .92 + ny * .1 + nz * .37) / l > .25; for (let q = 0; q < HEADS.length && !see; q++) { const E = HEADS[q]; see = nx * (E[0] - P[a]) + ny * (E[1] - P[a + 1]) + nz * (E[2] - P[a + 2]) > -.12 * l; }
    if (see) I.push(p.i[k], p.i[k + 1], p.i[k + 2]);
  }
  return pick(p, I);
}
function pick(p, I) { // the part with only these triangles, and the normals it had as a whole
  const P = p.p; normals(p); const map = new Int32Array(V0(p)).fill(-1), o = { p: [], q: [], i: [], c: p.c ? [] : undefined, n: [] };
  for (const v of I) { if (map[v] < 0) { map[v] = o.p.length / 3; for (let j = 0; j < 3; j++) { o.p.push(P[v * 3 + j]); o.n.push(p.n[v * 3 + j]); } for (let j = 0; j < 4; j++) { o.q.push(p.q[v * 4 + j]); if (p.c) o.c.push(p.c[v * 4 + j]); } } o.i.push(map[v]); }
  return o;
}
// what is hidden behind other stones goes too: draw the parts from places all along the viewer's way and from the sun, and keep what shows up and what touches it.
// Returns a list of jobs that shrink the parts in place. c, rad = ball round them
const HEADS = [0, 1, 2, 4, 9, 10, 11, 13, 19, 20, 21, 24].map((k, i) => { const p = WAY[4][k]; return [p[0] + (i % 3 - 1) * .25, p[1] + (i & 1 ? .2 : -.1), p[2]]; }), ZB = new Float32Array(560 * 560), IB = new Int32Array(560 * 560);
function seen(parts, c, rad, sun, NZ = 560) {
  let keep = null; const views = [...HEADS, ...[.03, .13].map((e) => [c[0] + sun[0] * 400, c[1] + e * 400, c[2] + sun[1] * 400])], jobs = views.map((E) => () => {
    let K = 0; for (const p of parts) K += p.i.length / 3; if (!keep) keep = new Uint8Array(K); ZB.fill(1e9, 0, NZ * NZ); IB.fill(-1, 0, NZ * NZ);
    let fx = c[0] - E[0], fy = c[1] - E[1], fz = c[2] - E[2]; const D = Math.hypot(fx, fy, fz); fx /= D; fy /= D; fz /= D; const l = Math.hypot(fx, fz), rx = fz / l, rz = -fx / l, ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx, s = NZ / 2 * D / rad * Math.sqrt(1 - Math.min(.6, rad * rad / D / D)); let base = 0;
    for (const p of parts) { const P = p.p, n = P.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
      for (let v = 0; v < n; v++) { const x = P[v * 3] - E[0], y = P[v * 3 + 1] - E[1], z = P[v * 3 + 2] - E[2], d = Math.max(x * fx + y * fy + z * fz, .05); X[v] = NZ / 2 + s * (x * rx + z * rz) / d; Y[v] = NZ / 2 + s * (x * ux + y * uy + z * uz) / d; Z[v] = d; }
      for (let k = 0; k < p.i.length; k += 3) { const a = p.i[k], b = p.i[k + 1], e = p.i[k + 2], x0 = X[a], y0 = Y[a], x1 = X[b], y1 = Y[b], x2 = X[e], y2 = Y[e], A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0), id = base + k / 3; let hit = false;
        if (Math.abs(A) > 1e-6) for (let j = Math.max(0, Math.ceil(Math.min(y0, y1, y2))); j <= Math.min(NZ - 1, Math.max(y0, y1, y2)); j++) for (let i = Math.max(0, Math.ceil(Math.min(x0, x1, x2))); i <= Math.min(NZ - 1, Math.max(x0, x1, x2)); i++) { const u = ((x2 - x1) * (j - y1) - (y2 - y1) * (i - x1)) / A, w = ((x0 - x2) * (j - y2) - (y0 - y2) * (i - x2)) / A, t = 1 - u - w; if (u < 0 || w < 0 || t < 0) continue; hit = true; const z = u * Z[a] + w * Z[b] + t * Z[e], o = j * NZ + i; if (z < ZB[o]) { ZB[o] = z; IB[o] = id; } }
        if (!hit) { const i = Math.round((x0 + x1 + x2) / 3), j = Math.round((y0 + y1 + y2) / 3), z = (Z[a] + Z[b] + Z[e]) / 3, o = j * NZ + i; if (i >= 0 && j >= 0 && i < NZ && j < NZ && z < ZB[o]) { ZB[o] = z; IB[o] = id; } } }
      base += p.i.length / 3; }
    for (let o = 0; o < NZ * NZ; o++) if (IB[o] >= 0) keep[IB[o]] = 1;
  });
  jobs.push(() => { let b = 0; for (let j = 0; j < parts.length; j++) { const p = parts[j], near = new Uint8Array(V0(p)); p.i.forEach((v, k) => { if (keep[b + (k / 3 | 0)]) near[v] = 1; }); const I = p.i.filter((_, k) => { const a = k - k % 3; return keep[b + a / 3] || near[p.i[a]] + near[p.i[a + 1]] + near[p.i[a + 2]] > 1; }); b += p.i.length / 3; parts[j] = pick(p, I); } }); return jobs;
}
// snow lying on a boulder: its upper side once more, evened out as settled snow is, and lifted by a thickness that runs out to nothing at the rim
function cap(p, thick, s, from = .42, even = 7) {
  normals(p); const n = V0(p), o = copy(p), P = o.p, sum = new Float32Array(n * 3), cnt = new Float32Array(n), under = new Float32Array(n);
  for (let e = 0; e < even; e++) { sum.fill(0); cnt.fill(0); for (let k = 0; k < o.i.length; k += 3) for (let a = 0; a < 3; a++) { const v = o.i[k + a], w = o.i[k + (a + 1) % 3]; cnt[v]++; for (let j = 0; j < 3; j++) sum[v * 3 + j] += P[w * 3 + j]; } for (let v = 0; v < n * 3; v++) P[v] += (sum[v] / cnt[v / 3 | 0] - P[v]) * .8; }
  o.n = null; const N = normals(o); for (let v = 0; v < n; v++) { const k = v * 3, w = .5 + .5 * v3(p.p[k] * 3 + 50, p.p[k + 2] * 3 + 50, .5, s), t = smooth(from - .16 + .26 * w, from + .24 + .26 * w, N[k + 1]), h = thick * (.6 + .8 * w); under[v] = t; for (let j = 0; j < 3; j++) P[k + j] = mix(p.p[k + j], P[k + j], t * .85) + N[k + j] * (t * h * .35 - .008); P[k + 1] = mix(P[k + 1], Math.max(P[k + 1], p.p[k + 1]), t) + t * h; o.q[v * 4 + 3] = t; const M = p.n; let e = smooth(.10, .4, t) * .034 - .008; for (let j = 0; j < 3; j++) e -= (P[k + j] - p.p[k + j]) * M[k + j]; if (e > 0) for (let j = 0; j < 3; j++) P[k + j] += M[k + j] * e; }
  o.n = null; fill(o, SNOW, [1, 1, 1], (v) => .7 + .3 * under[v]); o.i = o.i.filter((_, k) => { const a = k - k % 3; return under[o.i[a]] + under[o.i[a + 1]] + under[o.i[a + 2]] > .03; }); return o;
}
// the snow round a stone: a hollow scooped by the wind right at the rock, a rim, and a drift tail behind it (wind blows along wd)
function scoop(G, x, z, rx, rz, yaw, wd, s, tail = 1, seg = 40, out = .75) {
  const c = Math.cos(yaw), n = Math.sin(yaw); return fill(sheet(6, seg, true, (t, v, i) => {
    const a = -v * TAU, ex = Math.cos(a), ez = Math.sin(a), lx = ex * rx, lz = ez * rz, X0 = lx * c + lz * n, Z0 = -lx * n + lz * c, l = Math.hypot(X0, Z0), ux = X0 / l, uz = Z0 / l, lee = ux * wd[0] + uz * wd[1], w = .5 + .5 * v3(ux * 1.7 + 20, uz * 1.7 + 20, .5, s);
    const reach = out * (.5 + .25 * w + tail * .9 * Math.pow(Math.max(lee, 0), 3)), d = [-.12, .02, .10, .24, .46, .72, 1][i] * reach, X = x + X0 + ux * d, Z = z + Z0 + uz * d, k = d / reach;
    const moat = [.0, .005, .02, .072, .062, .026, -.02][i] * (1 + .5 * w), drift = Math.pow(Math.max(lee, 0), 2) * [.17, .16, .15, .115, .07, .025, -.02][i] * tail; return [X, G(X, Z) + (lee > 0 ? mix(moat, drift, Math.min(1, lee * 1.6)) : moat) * Math.min(1.4, l / .4) - (i == 6 ? .012 : 0), Z, k, 0, 0];
  }, SNOW), SNOW, [1, 1, 1], (v) => [.42, .5, .68, .92, 1, 1, 1][Math.floor(v / seg)]);
}
const box = (w, h, d, id, rgb, a, inside) => { const p = [], q = [], i = []; for (const [n, u, v] of [[0, 1, 2], [0, 2, 1], [1, 2, 0], [1, 0, 2], [2, 0, 1], [2, 1, 0]]) { const k = p.length / 3, s = (u + 1) % 3 == v ? 1 : -1, D = [w / 2, h / 2, d / 2]; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0]; c[n] = s * D[n]; c[u] = x * D[u]; c[v] = y * D[v]; p.push(...c); q.push(0, 0, id, 0); } if (inside) i.push(k, k + 2, k + 1, k, k + 3, k + 2); else i.push(k, k + 1, k + 2, k, k + 2, k + 3); } return fill({ p, q, i }, id, rgb, a); };
const upward = (p) => { p.n = null; const N = normals(p); let s = 0; for (let k = 1; k < N.length; k += 3) s += N[k]; if (s < 0) { for (let k = 0; k < p.i.length; k += 3) { const a = p.i[k + 1]; p.i[k + 1] = p.i[k + 2]; p.i[k + 2] = a; } p.n = null; } return p; };

// how much sky each point sees past the big shapes near it: a few rays against boxes [x, y, z, half sizes] and balls [x, y, z, radii, 1]
const RAYS = Array.from({ length: 18 }, (_, k) => { const y = 1 - (k + .5) / 9, r = Math.sqrt(1 - y * y), a = k * 2.39996; return [r * Math.cos(a), y, r * Math.sin(a)]; });
function sky(p, prims, far = .75) {
  const N = normals(p); for (let v = 0; v < V0(p); v++) {
    const k = v * 3, nx = N[k], ny = N[k + 1], nz = N[k + 2], ox = p.p[k] + nx * .025, oy = p.p[k + 1] + ny * .025, oz = p.p[k + 2] + nz * .025; let o = 0, w = 0;
    for (const r of RAYS) { let c = r[0] * nx + r[1] * ny + r[2] * nz; const s = c < 0 ? -1 : 1, dx = r[0] * s, dy = r[1] * s, dz = r[2] * s; c *= s; w += c; let t = far;
      for (const b of prims) { const X = ox - b[0], Y = oy - b[1], Z = oz - b[2]; if (b[6]) { const a = dx / b[3], e = dy / b[4], f = dz / b[5], A = X / b[3], B = Y / b[4], C = Z / b[5], q = a * a + e * e + f * f, h = a * A + e * B + f * C, m = h * h - q * (A * A + B * B + C * C - 1); if (m > 0) { const x = (-h - Math.sqrt(m)) / q; if (x > 0 && x < t) t = x; } }
        else { const a = 1 / (dx || 1e-9), e = 1 / (dy || 1e-9), f = 1 / (dz || 1e-9), x0 = -X * a - Math.abs(b[3] * a), x1 = -X * a + Math.abs(b[3] * a), y0 = -Y * e - Math.abs(b[4] * e), y1 = -Y * e + Math.abs(b[4] * e), z0 = -Z * f - Math.abs(b[5] * f), z1 = -Z * f + Math.abs(b[5] * f), n = Math.max(x0, y0, z0), m = Math.min(x1, y1, z1); if (n < m && n > 0 && n < t) t = n; } }
      o += c * (1 - t / far); }
    p.c[v * 4 + 3] *= 1 - .95 * o / w; }
  return p;
}

// ---- the chorten, in its own frame: front +z, foot at y = 0. Four stepped tiers, a whitewashed bowl with a niche for the lamp, a box, thirteen rings (here eight stones) and a mast
const CH = { t: [[.80, .0, .37, 3], [.62, .43, .24, 2], [.47, .72, .12, 1]], dome: .885, rad: [.405, .445, .47, .455, .39], hc: .105, yaw: 130 * Math.PI / 180, lamp: [0, 1.105, .37], mast: 2.86 };
const GREY = (R) => { const k = .75 + .5 * R(), w = R() * .16; return [cl(k * (.5 + w * .5), 0, 1), cl(k * .5, 0, 1), cl(k * (.5 - w * .45), 0, 1)]; }; // tint of a stone, .5 = plain
function chorten(R, put) {
  const prims = [...CH.t.map(([h, y, H]) => [0, y + H / 2, 0, h - .02, H / 2 + .03, h - .02]), [0, CH.dome + .26, 0, .37, .27, .37, 1], [0, 1.53, 0, .15, .09, .15], [0, 1.85, 0, .11, .25, .11, 1]], done = (P) => { wait = P; }; let wait = [];
  const side = (p, s) => place(p, { rot: [0, s * Math.PI / 2, 0] });
  const J = []; CH.t.forEach(([half, y0, H, n], t) => J.push(...[0, 1, 2, 3].map((s) => () => { // walls of split stone
    const P = [], hc = H / n; for (let c = 0; c < n; c++) { let x = -half; while (x < half - .02) { let w = .15 + .2 * R(); if (half - x - w < .12) w = half - x; const p = slab(R, w - .010, hc - .008, .17, { n: 9, back: false, rgb: GREY(R), flat: .03, chip: .11, bev: .2, id: t == 2 && R() < .8 || (t < 2 && c == n - 1 && R() < .3) ? OCHRE : ROCK }); up(p, x + w / 2, y0 + hc * (c + .5), half - .085 + (R() - .5) * .035, 0, (R() - .5) * .06); P.push(side(p, s)); x += w; } }
    if (!s) { const b = box(half * 2 - .16, H, half * 2 - .16, ROCK, [.2, .2, .2], .1); place(b, { move: [0, y0 + H / 2, 0] }); P.push(b); } done(P);
  }), () => { // flat slabs that cover the tier and stick out a little
    const P = [], out = half + .065, inn = t < 2 ? CH.t[t + 1][0] : .36, y = y0 + H + .028; for (let s = 0; s < 4; s++) { const L = s & 1 ? inn + .10 : out, D = out - inn + .10; let x = -L; while (x < L - .02) { let w = .34 + .34 * R(); if (L - x - w < .22) w = L - x; const p = slab(R, w - .006, D * (.94 + .1 * R()), .05 + .012 * R(), { n: 12, rgb: GREY(R), chip: .08, bev: .25, layers: 2, flat: .014 }); lay(p, x + w / 2, y + (s & 1) * .006 + (R() - .5) * .006, out - D / 2 + (R() - .5) * .05, (R() - .5) * .07, (R() - .5) * .03, (R() - .5) * .03); P.push(side(p, s)); x += w; } }
    done(P);
  }));
  J.push(() => { // the bowl
    const P = []; for (let c = 0; c < 5; c++) { const r = CH.rad[c], n = 11, a0 = c & 1 ? 0 : .5; for (let k = 0; k < n; k++) { let a = (k + a0 + (R() - .5) * .16) / n * TAU; if (a > Math.PI) a -= TAU; if (c > 0 && c < 4 && Math.abs(a) < .44) continue; const p = slab(R, TAU * r / n * 1.02, CH.hc - .004, .15, { n: 9, back: false, rgb: GREY(R), flat: .03, chip: .1, bev: .24, id: R() < .92 ? WASH : ROCK, dark: .7 }); place(p, { rot: [[.16, .05, 0, -.12, -.42][c], 0, 0], move: [0, CH.dome + CH.hc * (c + .5), r - .075 + (R() - .5) * .02] }); P.push(place(p, { rot: [0, a, 0] })); } }
    P.push(place(ball({ sub: 1, r: .40, squash: [1, .8, 1] }), { move: [0, CH.dome + .27, 0] })); fill(P[P.length - 1], ROCK, [.25, .25, .25], .15);
    // niche: two uprights, a lintel, a sill
    const y = CH.dome + .105; for (const m of [-1, 1]) P.push(up(slab(R, .105, .27, .2, { n: 10, rgb: GREY(R), id: OCHRE, bev: .16 }), m * .163, y + .135, .40, m * .12)); P.push(up(slab(R, .46, .085, .22, { n: 12, rgb: GREY(R), id: OCHRE }), 0, y + .30, .405, 0, .05), lay(slab(R, .50, .24, .05, { n: 12, rgb: GREY(R) }), 0, y - .004, .43, 0));
    const deep = box(.24, .27, .22, ROCK, [.5, .44, .36], .28, true); const I = deep.i; deep.i = I.slice(0, 24).concat(I.slice(30)); place(deep, { move: [0, y + .135, .385] }); put([deep]);
    done(P);
  }, () => { // shoulder slab, box, rings, top stone
    const P = [lay(slab(R, .82, .80, .055, { n: 14, square: 2.2, rgb: GREY(R), layers: 2 }), 0, CH.dome + .545, 0, .3)], y = CH.dome + .57;
    for (let s = 0; s < 4; s++) P.push(side(up(slab(R, .30, .165, .16, { n: 10, back: false, rgb: GREY(R), id: WASH, bev: .14, dark: .8 }), 0, y + .083, .08, 0), s)); P.push(lay(slab(R, .43, .43, .045, { n: 12, square: 7, rgb: GREY(R), layers: 2 }), 0, y + .19, 0, .05));
    let h = y + .213; for (let k = 0; k < 8; k++) { const r = .165 - k * .0145, d = .062 - k * .003; P.push(lay(slab(R, r * 2, r * 2, d, { n: 10, square: 2.1, rgb: GREY(R), id: k & 1 ? ROCK : OCHRE, bev: .22 }), (R() - .5) * .014, h + d / 2, (R() - .5) * .014, R() * 6)); h += d - .001; }
    const top = boulder(R, 1, [.13, .17, .12], { rgb: GREY(R) }); P.push(place(top, { move: [0, h + .05, 0] })); CH.top = h; done(P);
  }, () => { // snow on the ledges, thick in the lee, blown thin on the windward side
    const P = [], wx = -.91, wz = .41, c = Math.cos(-CH.yaw), n = Math.sin(-CH.yaw), lx = wx * c + wz * n, lz = wz * c - wx * n; // the wind in the chorten's frame
    for (let t = 0; t < 3; t++) { const [half, y0, H] = CH.t[t], a0 = t < 2 ? CH.t[t + 1][0] - .03 : .33, a1 = half + .062, y = y0 + H + .052, N = t < 2 ? 56 : 44;
      P.push(upward(fill(sheet(5, N, true, (_, v, i) => { const a = v * TAU, m = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), r = t == 2 && i == 0 ? .36 : mix(a0, a1, [0, .3, .62, .86, .985, 1.02][i]) * m, x = Math.cos(a) * r, z = Math.sin(a) * r, lee = .5 + .5 * (Math.cos(a) * lx + Math.sin(a) * lz), w = .5 + .5 * fb3(x * 3.4 + 30, z * 3.4 + 30, t * 3 + .5, 5), th = .085 * smooth(.22, .7, w * .65 + lee * .42) * (.55 + .6 * lee); return [x, y - .012 + th * [1.5, 1.05, 1, .9, .55, -.1][i], z, 0, 0, 0]; }, SNOW), SNOW, [1, 1, 1], 1))); }
    const pad = (r, y, th, s, X = 0) => upward(fill(sheet(4, 18, true, (_, v, i) => { const a = v * TAU, q = [0, .45, .8, .96, 1][i] * r * (.9 + .16 * vn(v * 9, s, 9, s)); return [X + q * Math.cos(a), y - .008 + th * [1.1, 1, .8, .45, -.1][i] * (.6 + .6 * vn(v * 9, 3, 9, s + 5)), q * Math.sin(a), 0, 0, 0]; }, SNOW), SNOW, [1, 1, 1], 1));
    P.push(upward(fill(sheet(4, 26, true, (_, v, i) => { const a = v * TAU, r = [.16, .24, .32, .38, .40][i], w = vn(v * 9, 1, 9, 77), lee = .5 + .5 * (Math.cos(a) * lx + Math.sin(a) * lz); return [r * Math.cos(a), CH.dome + .566 + .06 * smooth(.2, .8, w * .6 + lee * .5) * [1.5, 1.1, .9, .5, -.2][i], r * Math.sin(a), 0, 0, 0]; }, SNOW), SNOW, [1, 1, 1], 1)), pad(.19, CH.dome + .57 + .213, .035, 3), pad(.045, CH.top + .125, .02, 7)); done(P);
  });
  const part = (a, b) => () => { put(wait.slice(Math.floor(wait.length * a), Math.floor(wait.length * b)).map((p) => sky(p, prims))); }; return J.flatMap((f) => [f, part(0, .34), part(.34, .67), part(.67, 1)]);
}

// ---- small things
const WHITE = [1, 1, 1];
function axe() { // about 65 cm, stuck in by its spike; frame: head up, pick towards +z
  const P = [fill(tube({ pts: [[0, -.10, .006, .0125], [0, .1, .004, .0135], [0, .35, 0, .0135], [0, .47, -.002, .0125]], seg: [8, 8] }), STEEL, [.62, .16, .05])];
  P.push(fill(tube({ pts: [[0, .02, .004, .0145], [0, .13, .003, .0145]], seg: [2, 8] }), LEAF, [.03, .03, .035]));
  const blade = (y0, z0, y1, z1, w0, w1, bow, th) => fill(sheet(8, 6, true, (t, v) => { const a = v * TAU, w = mix(w0, w1, t), y = mix(y0, y1, t) + bow * 4 * t * (1 - t), z = mix(z0, z1, t); return [Math.sin(a) * th * (1 - .6 * t), y + Math.cos(a) * w, z, t, 0, 0]; }), STEEL, [.55, .57, .60]);
  P.push(blade(.475, -.012, .432, .150, .017, .005, .014, .007), blade(.475, .012, .47, -.085, .017, .014, .006, .008)); const ad = fill(sheet(3, 6, true, (t, v) => { const a = v * TAU; return [Math.cos(a) * mix(.012, .034, t), .468 - t * t * .012 + Math.sin(a) * .004, -.075 - t * .045, t, 0, 0]; }), STEEL, [.55, .57, .60]); P.push(ad);
  for (const p of P) closed(p); return P;
}
function closed(p) { const P = p.p, I = p.i; let V = 0, x = 0, y = 0, z = 0; const m = V0(p); for (let v = 0; v < P.length; v += 3) { x += P[v] / m; y += P[v + 1] / m; z += P[v + 2] / m; } for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ax = P[a] - x, ay = P[a + 1] - y, az = P[a + 2] - z, bx = P[b] - x, by = P[b + 1] - y, bz = P[b + 2] - z, dx = P[c] - x, dy = P[c + 1] - y, dz = P[c + 2] - z; V += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx); } if (V < 0) for (let k = 0; k < I.length; k += 3) { const s = I[k]; I[k] = I[k + 1]; I[k + 1] = s; } p.n = null; return p; }
function coil(R) { // a mountaineer's coil: a bundle of loops, bound at one side, and two loose turns
  const P = [], ring = (r, rx, d, w, ph, seg, k) => { const pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU + ph; pts.push([Math.cos(a) * rx, d + .012 * Math.sin(a * 2 + ph), Math.sin(a) * w, r]); } return fill(tube({ pts, seg, end: 'open', ridge: k }), ROPE, [.85, .20, .04]); };
  P.push(ring(.030, .17, .034, .13, 0, [24, 10], (t, a) => 1 + .13 * Math.cos(a * 7 + t * 5))); P.push(ring(.0056, .20, .045, .125, .5, [24, 4]), ring(.0056, .155, .07, .15, 2.1, [24, 4]));
  const b = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU * 5; b.push([.17 + .037 * Math.cos(a), .034 + .037 * Math.sin(a), -.032 + i / 26 * .064, .0056]); } P.push(fill(tube({ pts: b, seg: [34, 4] }), ROPE, [.85, .20, .04]));
  b.length = 0; b.push([.2, .05, .02, .0056], [.27, .02, .07, .0056], [.33, .008, .02, .0056], [.42, .008, .10, .0056], [.5, .006, .06, .0056]); P.push(fill(tube({ pts: b, seg: [14, 4] }), ROPE, [.85, .20, .04])); return P.map(closed);
}
function cushion(R, r, sub) { // Arenaria bryophylla: a hard green dome of tiny leaves with stars of flowers on it
  const s = Math.floor(R() * 99), f = (x, y, z) => 1 + .20 * v3(x * 2.4 + 9, z * 2.4 + 9, y * 2 + 3, s) + .07 * v3(x * 6 + 9, z * 6 + 9, y * 5 + 3, s + 5), P = [fill(ball({ r, sub, squash: [1, .48, .9], disp: f }), CUSH, WHITE)], N = normals(P[0]); P[0].i = P[0].i.filter((_, k) => { const a = k - k % 3; return Math.max(P[0].p[P[0].i[a] * 3 + 1], P[0].p[P[0].i[a + 1] * 3 + 1], P[0].p[P[0].i[a + 2] * 3 + 1]) > -.01 * r; });
  P[0].c = P[0].c.map((c, k) => { const v = k >> 2, y = P[0].p[v * 3 + 1] / r; return k % 4 == 3 ? .45 + .55 * smooth(-.05, .3, y) : k % 4 == 0 ? .5 + .5 * R() : k % 4 == 1 ? smooth(.03, .20, y) : c; });
  const p = [], q = [], i = [], c = []; for (let k = 0; k < Math.round(r * 160); k++) { const y = .35 + .6 * R(), a = R() * TAU, h = Math.sqrt(1 - y * y), d = [h * Math.cos(a), y, h * Math.sin(a)], F = f(...d) * r + .003, X = d[0] * F, Y = d[1] * F * .48, Z = d[2] * F * .9; const t = [-d[2], 0, d[0]], l = Math.hypot(t[0], t[2]) || 1; t[0] /= l; t[2] /= l; const b = [d[1] * t[2], d[2] * t[0] - d[0] * t[2], -d[1] * t[0]], o = p.length / 3, e = .0062 + .002 * R(), g = R(); p.push(X, Y, Z); q.push(0, 0, PETAL, 0); c.push(.75, .72, .30, 1); for (let j = 0; j < 10; j++) { const w = j / 10 * TAU + g, m = j & 1 ? e * .85 : e * 1.35; p.push(X + (t[0] * Math.cos(w) + b[0] * Math.sin(w)) * m + d[0] * .002, Y + (t[1] * Math.cos(w) + b[1] * Math.sin(w)) * m + d[1] * .003, Z + (t[2] * Math.cos(w) + b[2] * Math.sin(w)) * m + d[2] * .002); q.push(1, 0, PETAL, 0); c.push(.86, .86, .84, 1); i.push(o, o + 1 + j, o + 1 + (j + 1) % 10); } }
  P.push(upward({ p, q, i, c })); return P;
}
function lotus(R, h) { // Saussurea gossypiphora: a club of white wool, dark flower heads looking out at the top, narrow toothed leaves
  const s = Math.floor(R() * 99), P = [fill(ball({ sub: 2, squash: [h * .30, h * .5, h * .30], at: [0, h * .46, 0], disp: (x, y, z) => (1 + .24 * v3(x * 3 + 9, z * 3 + 9, y * 3 + 5, s)) * (.92 + .16 * y) * (y > .8 ? 1 - (y - .8) * .7 : 1) }), WOOL, WHITE, (v) => 1)];
  const p = [], q = [], i = [], c = [], blade = (a, y0, l, w, el, id, rgb, bow) => { const k = p.length / 3, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(el), se = Math.sin(el), r0 = h * .24; for (let j = 0; j < 3; j++) { const t = j / 2, r = r0 + l * t * ce, y = y0 + l * t * se - bow * t * t * l, ww = w * (1 - t * .92); for (const m of [-1, 1]) { p.push(ca * r - sa * m * ww, y, sa * r + ca * m * ww); q.push(t, 0, id, 0); c.push(...rgb, .5 + .5 * t); } } i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4); };
  for (let k = 0; k < 13; k++) blade(k * 2.4, h * (.08 + .035 * k), h * (.34 + .12 * R()), h * .075, 1.0 + .25 * R(), LEAF, k & 1 ? [.50, .52, .42] : [.40, .43, .32], -.12);
  P.push({ p, q, i, c }); for (let k = 0; k < 7; k++) { const a = k * 1.05, q = k < 6 ? h * .075 : 0; P.push(fill(ball({ sub: 0, r: h * .036, at: [Math.cos(a) * q, h * (k < 6 ? .885 : .90), Math.sin(a) * q] }), PETAL, [.20, .05, .16])); } return P;
}
function lampPart() { return [closed(fill(revolve({ prof: [[0, 0], [.030, .001], [.032, .006], [.012, .018], [.008, .032], [.014, .044], [.034, .056], [.040, .074], [.043, .078], [.036, .072], [0, .070]], seg: [10, 9] }), BRASS, [.80, .52, .17]))]; }

// ---- shaders
const V_ROCK = /*glsl*/`out vec3 P,N;out vec4 q,C;void main(){P=position;N=normal;q=part;C=color;gl_Position=proj(P);}`;
// the butter lamp shines on what stands near it: LP = place and strength, LF = the way out of its niche
const G_LAMP = /*glsl*/`uniform vec4 LP;uniform vec3 LF;
vec3 lamp(vec3 P,vec3 n){vec3 l=LP.xyz-P;float d=dot(l,l);if(d>9.)return vec3(0);l*=inversesqrt(d);float a=d<.05?1.:smoothstep(-.1,.45,dot(-l,LF));
  return vec3(1.,.46,.13)*(LP.w*a*(.12+.88*max(dot(n,l),0.))/(d+.006)*smoothstep(9.,1.,d));}
`;
const F_ROCK = G_LAMP + /*glsl*/`in vec3 P,N;in vec4 q,C;uniform sampler2D tK,tA;
void main(){
  vec3 v=eyeP()-P,V=normalize(v),n=normalize(N),c;float D=length(v);int id=partId(q);gAO=C.a;float gl=.25;
  if(id==3){ // snow: wind crust with fine grain, and now and then a crystal that catches the sun
    vec4 a=noid(P,1.3,D),b=noid(P+.37,9.,D);n=nrm(n+(a.rbr-.5)*.42+(b.rbr-.5)*.30);gWrap=.22;
    c=vec3(.86,.88,.92)*(.94+.12*a.b);gSun=shadow(P+n*.04);gShadow=0.;vec3 e=h31(dot(floor(P*190.),vec3(1.,57.,113.)));float g=step(.93,e.x)*pow(max(dot(normalize(e.yzx-.5),normalize(V+L_SUN)),0.),24.)*(1.-smoothstep(.002,.006,pix(D)));
    o=vec4(shade(c,P,n,V,.3,.12,c*lamp(P,n)*.318+sunAt(P)*g*.5*gSun),1);return;}
  // stone: the tile laid on from above or from the side, whichever faces us
  vec3 g=vec3(0);float h=0.,li=0.,an=log2(pix(D)*(.7+.35/max(dot(n,V),.2))*366.);vec4 big=noid(P+C.r*3.,.55,D);
  float t=smoothstep(.62,.78,abs(n.y)+(big.r-.5)*.3);vec2 of=C.rg*vec2(7.,5.);
  if(id<4||id>6){
    if(t>0.){vec4 k=textureLod(tK,P.xz*1.43+of,an);vec2 s=(k.rg-.5)*4.;g+=vec3(s.x,0,s.y)*t;h+=k.b*t;li+=k.a*t;}
    if(t<1.){bool X=abs(n.x)+(big.b-.5)*.25>abs(n.z);vec4 k=textureLod(tK,(X?P.zy:P.xy)*1.43+of,an);vec2 s=(k.rg-.5)*4.;g+=(X?vec3(0,s.y,s.x):vec3(s.x,s.y,0))*(1.-t);h+=k.b*(1.-t);li+=k.a*(1.-t);}
    if(D<5.){bool F=abs(n.y)>.6;vec4 k=textureLod(tK,(F?P.xz:P.xy+P.zz)*5.3+of,an+1.9);float w=smoothstep(5.,2.8,D);h+=(k.b-.5)*.34*w;vec2 s=(k.rg-.5)*2.2*w;g+=F?vec3(s.x,0,s.y):vec3(s.x*.7,s.y,s.x*.7);} // finer grain close by
  }
  float lay=noi(vec3(P.xz*.35,P.y*3.1+C.g*5.),max(an-2.,0.)).b;
  c=mix(vec3(.125,.118,.115),vec3(.36,.32,.275),sat(h*1.1-.12+(lay-.5)*.9))*(C.rgb*1.5+.25);
  c=mix(c,vec3(.32,.17,.075),smoothstep(.55,.75,big.b+(h-.5)*.4)*.6); // rust
  float side=1.-t;
  if(id==1){float w=smoothstep(.36,.52,big.r*.55+h*.35+big.b*.25-.06*side+.10);c=mix(c,vec3(.78,.745,.68)*(.66+.36*lay+.22*h),w*.92);g*=1.-.30*w;} // whitewash, washed off the edges and hollows
  else if(id==2){float w=smoothstep(.36,.55,big.r*.5+h*.4+big.a*.1);c=mix(c,vec3(.50,.20,.055)*(.7+.6*lay),w*.8);g*=1.-.4*w;}
  else if(id>3&&id<7){ // carved prayer stones: raised letters on a ground chiselled away, traces of white in the letters
    vec2 u=vec2(q.x,.5+q.y*.5);u=id==4?vec2(u.x,u.y*.5):id==5?vec2(u.x*.5,.5+u.y*.5):vec2(.5+u.x*.5,.5+u.y*.5);
    vec4 k=textureLod(tA,u,max(log2(pix(D)*(id==4?420.:340.)*(.7+.3/max(dot(n,V),.25))),0.));vec3 T=normalize(vec3(-n.z,0.,n.x)),B=cross(n,T);if(B.y>0.)B=-B;vec2 s=(k.rg-.5)*4.;
    g=(T*s.x+B*s.y)*.8;vec4 b=noid(P,3.1,D);h=b.r;float f=smoothstep(.30,.72,abs(q.x-.5)*2.*.6+abs(q.y)*.45);c=mix(vec3(.13,.128,.135),vec3(.25,.235,.225),b.r)*(.8+.4*b.b);c=mix(c,vec3(.74,.71,.66)*(.55+.7*b.b),k.b*(.55+.6*smoothstep(.35,.6,b.b+(big.r-.5)*.5)));gAO*=.55+.45*k.b+.2*f;}
  else{ // lichen: rings of orange and grey green where the stone gets sun
    float s=smoothstep(.46,.53,li+(big.r-.5)*.5-.02),e=smoothstep(.50,.80,li);vec3 k=C.g+(big.a-.5)*.5>.5?mix(vec3(.58,.24,.03),vec3(.34,.17,.06),e):mix(vec3(.42,.45,.30),vec3(.17,.18,.14),e);c=mix(c,k*(.7+.6*h),s*.82);}
  n=nrm(n-(g-n*dot(g,n))*.34);gAO*=.55+.55*sat(h*1.4);
  float m0=n.y,fr=smoothstep(.30,.75,dot(N,vec3(-W[10].x*.55,.70,-W[10].y*.55))+(h-.45)*.8+(big.b-.5)*.5)*(1.-.85*N_DAY)*C.a*step(float(id),2.5);
  c=mix(c,vec3(.56,.61,.68),fr*.55); // rime on the windward edges, until the sun has been on them for a while
  float sn=smoothstep(.60,.80,n.y+(big.r-.5)*.8+(h-.5)*-.5-.06)*C.a;if(id<3)c=mix(c,vec3(.82,.84,.88),sn*.92); // blown snow in the hollows
  o=vec4(shade(c,P,n,V,gl*(1.-sn),0.,c*lamp(P,n)*.318),1);
}`;
const F_PROP = G_LAMP + /*glsl*/`in vec3 P,N;in vec4 q,C;
void main(){
  vec3 v=eyeP()-P,V=normalize(v),n=facing(normalize(N),V),c=C.rgb,em=vec3(0);float D=length(v),gl=.2,tr=0.;int id=partId(q);gAO=C.a;vec4 a=noid(P,6.,D);
  if(id==10){float s=noid(vec3(q.y*.35,q.x*.8,C.r),2.,D).b;c*=.55+.9*s;n=nrm(n+(a.rbr-.5)*.3);}
  else if(id==11||id==13){float b=id==13?.9:.55;gl=.8;vec3 R=reflect(-V,nrm(n+(a.rbr-.5)*.18));em=c*(sky(vec3(R.x,abs(R.y)*.9+.02,R.z))*b+sunAt(P)*pow(max(dot(R,L_SUN),0.),30.)*3.*shadow(P+n*.03));c*=.35*(.7+.6*a.b);}
  else if(id==12){float k=.5+.5*sin(q.x*(C.g<.3?760.:300.)+q.y*3.),f=1.-smoothstep(.0015,.004,pix(D));c=mix(c*(.55+.8*k*f+.4*(1.-f)),vec3(.06,.10,.35),step(.86,fract(q.x*23.))*.8);gWrap=.2;}
  else if(id==14){gl=1.;tr=.9;n=nrm(n+(a.rbr-.5)*.35);em=sky(refract(-V,n,.76))*.30*vec3(.70,.88,1.);c=vec3(.16,.22,.26);}
  else if(id==15){vec4 b=noid(P+.2,22.,D);c=mix(vec3(.075,.11,.035),vec3(.30,.36,.13),b.g*.8+a.r*.4-.2);c=mix(c,vec3(.26,.20,.10),smoothstep(.55,.7,a.b)*.6*C.r);n=nrm(n+(b.rbr-.5)*1.1);gAO*=.5+.7*b.g;gWrap=.25;tr=.15;gl=.1;c=mix(vec3(.84,.86,.90),c,smoothstep(.15,.5,C.g+(b.r-.5)*1.2));}
  else if(id==16){vec4 b=noid(P*vec3(1,.45,1)+.4,16.,D);c=vec3(.66,.63,.56)*(.50+.8*b.b);n=nrm(n+(b.rbr-.5)*.9);gWrap=.5;tr=.5;gl=0.;gRim=2.5;}
  else if(id==17||id==18){tr=.5;c*=.75+.5*a.b;}
  o=vec4(shade(c,P,n,V,gl,tr,em+c*lamp(P,n)*.318),1);
}`;
// the line itself: end points and sag of every string in SA, SB, second mode and side direction in SC
const V_LINE = /*glsl*/`uniform vec4 SA[5],SB[5],SC[5];out vec3 P,N;out float t;flat out float w;
void main(){int k=int(position.y+.5);vec4 A=SA[k],B=SB[k],M=SC[k];float s=position.x,c=cos(B.w),e=sin(B.w),b=4.*s*(1.-s),d=4.-8.*s,y=sin(6.28319*s),z=6.28319*cos(6.28319*s);vec3 S=vec3(M.z,0.,M.w),L=vec3(0.,-c,0.)+S*e;
  P=mix(A.xyz,B.xyz,s)+L*(A.w*b)+(S*M.x+vec3(0,M.y,0))*y;vec3 T=normalize(B.xyz-A.xyz+L*(A.w*d)+(S*M.x+vec3(0,M.y,0))*z),X=normalize(cross(T,vec3(0,1,0))),Y=cross(X,T);
  float D=distance(P,uC.xyz),r=.0042,m=.62*pix(D);w=min(1.,r/m);r=max(r,m);N=X*cos(position.z)+Y*sin(position.z);P+=N*r;t=s*length(B.xyz-A.xyz);gl_Position=proj(P);}`;
const F_LINE = /*glsl*/`in vec3 P,N;in float t;flat in float w;void main(){vec3 v=eyeP()-P,V=normalize(v),n=normalize(N);float k=.5+.5*sin(t*420.+atan(n.y,n.x)*2.),f=1.-smoothstep(.0012,.004,pix(length(v)));
  gRim=.4;o=vec4(shade(mix(vec3(.40),vec3(.52,.50,.46)*(.45+.75*k),f*.9),P,n,V,.1,.2,vec3(0)),1);}`;
// flags. iA = middle of the top edge, size; iB = direction of the line, snap 0..1; iC = beat, swing in radians, lean of the cloth, drag along the line; iD = colour, seed
const V_FLAG = /*glsl*/`out vec3 P,N;out vec2 u;flat out vec4 t;
vec3 T,S;float al;
vec3 cloth(vec2 a){ // walks down the cloth from the line and adds up its slope
  vec3 p=vec3(0);float d=a.y*.2,s=iD.w*40.,tw=a.x*(.5+.6*sin(s));
  for(int i=0;i<5;i++){float y=(float(i)+.5)*d,e=min(y*2.6,1.)*(.35+.75*y),f=iC.x+s-(y*4.6+a.x*(1.2+3.4*al)),g=2.05*f+a.x*2.+s;
    float r=iC.z*(.62+.38*smoothstep(0.,.3,y))+e*iC.y*(sin(f)+tw*cos(f*.5+s)*.7+(.16+.65*iB.w)*sin(g))+.10*e*sin(a.x*9.+s+f*.4);r=clamp(r,-.75,2.2);
    p+=normalize(S*sin(r)-vec3(0,cos(r),0)+T*(iC.w*e*1.4+.12*e*sin(f*.5+a.x*3.)))*d;}
  return p*.355+T*a.x*.30*(1.-.05*a.y*iC.y);
}
void main(){
  T=iB.xyz;S=normalize(vec3(T.z,0.,-T.x));al=dot(T.xz,W[10].xy);if(dot(S.xz,W[10].xy)<0.)S=-S;
  vec2 a=position.xy;float e=.05;vec3 p=cloth(a),x=cloth(a+vec2(e,0))-p,y=cloth(a+vec2(0,e))-p;N=normalize(cross(x,y));u=vec2(a.x+.5,a.y);t=iD;
  P=iA.xyz+(p-vec3(0,.006,0))*iA.w;gl_Position=proj(P);
}`;
const F_FLAG = /*glsl*/`in vec3 P,N;in vec2 u;flat in vec4 t;uniform sampler2D tA;
void main(){
  vec3 v=eyeP()-P,V=normalize(v);float D=length(v),px=pix(D)*3.1;vec3 n=facing(normalize(N),V);
  // threads hang from the cut edges, more on some flags than on others
  vec4 f=noi(vec3(u.x*5.,u.y*.35,t.w*7.),max(log2(px*320.),0.)),g=noi(vec3(u.x*.5,u.y*3.,t.w*5.),max(log2(px*190.),0.));
  float wear=.25+t.w,b=1.-u.y-(.015+.10*wear*smoothstep(.42,.75,f.b)+.10*wear*smoothstep(.6,.8,f.r)*step(.5,t.w)),s=min(u.x,1.-u.x)-.022*wear*smoothstep(.35,.7,g.b)*u.y,a=sat(min(b,s)/px+.5);if(a<.5)discard;
  float k=textureLod(tA,u,max(log2(px*256.)-.4,0.)).a;vec4 w=noid(vec3(u*.35,t.w*9.),2.,D*3.);k*=.55+.7*w.r;
  vec3 c=t.rgb*(.80+.4*w.b);c=mix(c,vec3(dot(c,vec3(.35)))+.10,.16*u.y*wear); // the sun has bleached the free end more
  c=mix(c,c*vec3(.20,.17,.19)+.004,sat(k)*.78);
  float hem=smoothstep(.045,.035,u.y);c=mix(c,vec3(.55,.52,.47),hem*.8);
  // creases that run down from the stitches
  float cr=cos(u.x*44.+sin(u.x*9.+t.w*20.)*2.)*exp(-u.y*5.)+.5*sin((u.x*.8+u.y)*31.+t.w*30.)*(w.r-.2);n=nrm(n+cross(n,vec3(0,1,0))*cr*.16*(1.-smoothstep(.01,.05,px)));
  gShadow=0.;gSun=shadow(P+L_SUN*.16);gRim=.25;gAO=.9;
  // the weave: threads over and under, light pricks through between them
  float wv=smoothstep(.0035,.0012,px),q=(sin(u.x*880.)*sin(u.y*880.))*wv*.5+(f.r-.5)*.35*sat(1.-px*40.);c*=1.+.35*q;
  // cotton scatters forward: with the sun behind it a flag glows like a lamp shade, deeper in colour than by reflected light; double cloth and slanting cloth let less through
  float th=max(-dot(n,L_SUN),0.)*(.34+1.9*pow(max(dot(-V,L_SUN),0.),3.))*gSun*(1.-.62*sat(k))*(1.-.6*hem)*(1.-.45*max(smoothstep(.022,.014,min(u.x,1.-u.x)),smoothstep(.70,.0,abs(dot(n,V)))))*(1.+.9*q);
  o=vec4(shade(c,P,n,V,0.,.42,c*mix(sqrt(c),c*1.7,.6)*sunAt(P)*th*.33),a);
}`;
const V_FLAME = /*glsl*/`uniform vec4 LP;out vec2 u;out vec3 Q;void main(){vec3 e=LP.xyz-uC.xyz;float d=length(e);u=position.xy;Q=uC.xyz+e*(1.-.36/d)+(uR.xyz*u.x+vec3(0,1,0)*u.y)*.34;gl_Position=proj(Q);}`;
const F_FLAME = /*glsl*/`uniform vec4 LP;in vec2 u;in vec3 Q;void main(){vec2 p=u*.34;float r=length(p)*3.,h=p.y+.014,w=.0085*sqrt(max(1.-h/.045,0.))*smoothstep(-.004,.012,h)+.0012,f=smoothstep(w*1.5+.003,w*.3,abs(p.x+.003*sin(uTime*9.+h*90.)))*smoothstep(-.006,.003,h)*smoothstep(.05,.032,h);
  vec3 c=vec3(5.,2.5,.75)*f+vec3(1.,.42,.10)*(.10*exp(-r*7.)+.028*exp(-r*2.6))*smoothstep(1.,.6,length(u))*LP.w*5.5;o=vec4(glow(c,Q),0.);}`;
// a boot print: the shape of the sole pressed 6 cm into the snow. The deep parts see less sky and no low sun
const V_FOOT = /*glsl*/`out vec3 P,N;out vec4 q;void main(){P=position;N=normal;q=vec4(part.xy,color.xy);gl_Position=proj(P);}`;
const F_FOOT = /*glsl*/`in vec3 P,N;in vec4 q;
float sole(vec2 p){float a=(length((p-vec2(0,.056))/vec2(.053,.088))-1.)*.053,b=(length((p+vec2(0,.090))/vec2(.039,.050))-1.)*.039,c=max(abs(p.x)-.031,abs(p.y+.03)-.06),h=max(.03-abs(a-c),0.)/.03;c=min(a,c)-h*h*.0075;h=max(.03-abs(b-c),0.)/.03;return min(b,c)-h*h*.0075;}
float pit(vec2 p){float d=sole(p);return -.055*smoothstep(.010,-.014,d)+.006*smoothstep(-.010,-.018,d)*smoothstep(.2,.8,.5+.5*sin(p.y*230.+abs(p.x)*70.))+.006*exp(-sq((d-.026)/.016));}
void main(){
  vec3 v=eyeP()-P,V=normalize(v),n=normalize(N);float D=length(v);vec2 r=vec2(q.z,q.w)*2.-1.,p=(vec2(q.x,q.y)-vec2(.5,0.))*vec2(.36,.27);
  // look along the slanting view ray into the pit
  vec2 dir=vec2(dot(V.xz,vec2(r.y,-r.x)),dot(V.xz,r));dir/=max(V.y,.22);p+=dir*pit(p+dir*pit(p)*.5)*.75;
  vec4 b=noid(P,5.,D);p+=(b.rb-.5)*.018;const float e=.006;float h=pit(p),hx=pit(p+vec2(e,0))-h,hy=pit(p+vec2(0,e))-h,d=sole(p),in1=smoothstep(.012,-.010,d);
  vec2 g=vec2(hx,hy)/e;g=clamp(g,-1.6,1.6);n=nrm(n-(vec3(r.y,0,-r.x)*g.x+vec3(r.x,0,r.y)*g.y)*.8+(b.rbr-.5)*.25);
  vec2 L=normalize(L_SUN.xz),l=vec2(dot(L,vec2(r.y,-r.x)),dot(L,r));float s=smoothstep(.004,-.018,sole(p+l*min(.055*length(L_SUN.xz)/max(L_SUN.y,.01),.4)));
  gSun=mix(1.,s,in1);gAO=1.-.45*in1;gWrap=.2;float a=smoothstep(.050,.012,d);
  o=vec4(shade(vec3(.86,.88,.92),P,n,V,.2,0.,vec3(0)),1)*a;
}`;

// the drifts round the stones melt into the snow field at their rim, whatever that looks like
const F_DRIFT = /*glsl*/`in vec3 P,N;in vec4 q,C;
void main(){vec3 v=eyeP()-P,V=normalize(v),n=normalize(N);float D=length(v),f=smoothstep(.96,.30,q.x);vec4 a=noid(P,1.3,D),b=noid(P+.37,9.,D);n=nrm(n+((a.rbr-.5)*.30+(b.rbr-.5)*.25)*f);gWrap=.22;gAO=C.a;
  o=vec4(shade(vec3(.86,.88,.92)*(.96+.08*a.b),P,n,V,.3,.1,vec3(0)),1)*f;}`;

export function create(ctx) {
  const G = (x, z) => (ctx.snow || ctx.ground || SITE)(x, z), R = rng(20230), objects = [], jobs = [], wd = ctx.water.windDir, air = ctx.water;
  const texture = (wrap) => { const t = new DataTexture(new Uint8Array(T * T * 4), T, T, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = wrap; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; return t; }, tK = texture(RepeatWrapping), tA = texture(ClampToEdgeWrapping);
  const HK = new Float32Array(T * T), HA = new Float32Array(T * T), HP = new Float32Array(T * T);
  for (let s = 0; s < 64; s++) jobs.push(() => { for (let j = s * T / 64; j < (s + 1) * T / 64; j++) for (let i = 0; i < T; i++) HK[j * T + i] = stoneTexel(i / T, j / T); });
  jobs.push(() => { toGrad(HK, tK.image.data, 26, .85, true); }, () => { for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const n = fb2(i / T, j / T, 5, 90, 3); tK.image.data[(j * T + i) * 4 + 3] = cl(lichen(i / T, j / T, n), 0, 1) * 255; } tK.needsUpdate = true; },
    () => carve(HA), () => print(HP), () => { for (let k = 0; k < T * T; k++) HA[k] *= .8 + .2 * vn((k & 255) / 9, (k >> 8) / 9, 999, 3); toGrad(HA, tA.image.data, 2.2, 1, false); for (let k = 0; k < T * T; k++) tA.image.data[k * 4 + 3] = HP[k] * 255; tA.needsUpdate = true; });

  const LP = new Float32Array(4), LF = new Float32Array(3), uL = { LP: { value: LP }, LF: { value: LF } }, uR = { ...uL, tK: { value: tK }, tA: { value: tA } };
  const cy = Math.cos(CH.yaw), sy = Math.sin(CH.yaw), out = (x, y, z) => [CHORTEN[0] + x * cy + z * sy, y, CHORTEN[1] + z * cy - x * sy]; LF[0] = sy; LF[2] = cy;
  const rock = ctx.mat({ vs: V_ROCK, fs: F_ROCK, uniforms: uR, cast: true }), prop = ctx.mat({ vs: V_ROCK, fs: F_PROP, uniforms: uL, side: 'both', cast: true });
  // drawn only while in view, but the shadows must stay: the sun gets its own list
  const group = (mat, order) => { const c = mat.userData.cast; mat.userData.cast = null; const o = ctx.mesh(ctx.empty(), mat, order); mat.userData.cast = c; objects.push(o); const parts = []; if (c && air.caster) air.caster({ get geometry() { return o.geometry; }, material: mat, visible: true }); return { o, put: (P) => { for (const p of P) parts.push(p); }, done: () => { o.geometry = merge(parts); parts.length = 0; } }; };
  const temple = group(rock, ORD.SOLID + 1), ahead = group(rock, ORD.SOLID + 1), behind = group(rock, ORD.SOLID + 1), props = group(prop, ORD.SOLID + 1), drift = group(ctx.mat({ vs: V_ROCK, fs: F_DRIFT, blend: 'mix' }), ORD.WATER + 1); drift.o.material.polygonOffset = true; drift.o.material.polygonOffsetFactor = -1; drift.o.material.polygonOffsetUnits = -2;
  // [x, z, width, height, depth, turn, detail, how deep in the snow 0..1, layers]
  const ST = [[-2.35, 2.75, 1.05, .78, .74, .5, 4, .30, .05], [2.55, 2.75, 1.15, .62, .85, -.4, 3, .32, .06], [3.75, 4.5, 1.5, 1.0, 1.1, .3, 3, .34, .06], [-1.55, 5.7, .55, .34, .42, 1, 2, .34, 0], [1.15, 6.7, .72, .40, .5, .2, 2, .36, .05], [3.3, 9.3, .66, .42, .6, 2, 2, .3, 0], [1.9, 8.6, .9, .55, .7, .4, 2, .3, .05], [-6.3, 2.2, 1.0, .62, .8, .7, 2, .3, .05],
    [-4.1, .9, .85, .55, .7, .2, 3, .32, .05], [-2.0, -2.5, 1.0, .62, .8, 1.2, 3, .32, .05], [1.5, -4.4, 1.3, .9, 1, .4, 2, .32, .05], [4.5, -.9, .8, .42, .7, .9, 2, .36, .05], [-5.2, -1.4, .7, .45, .6, .4, 2, .3, 0]], shapes = [];
  const low = (x, z) => G(x, z) - .05, dirt = (p, b) => { for (let v = 0; v < V0(p); v++) { const h = p.p[v * 3 + 1] - G(p.p[v * 3], p.p[v * 3 + 2]); p.c[v * 4 + 3] *= .45 + .55 * smooth(-.02, b, h); } return p; };
  const stone = (g, k) => { const [x, z, w, h, d, a, sub, sink, layer] = ST[k], P = []; const make = (n) => { const r = rng(900 + k * 13), p = boulder(r, n, [w, h, d], { rgb: GREY(r), layer, cuts: 12, rough: .075 }); return place(p, { rot: [(r() - .5) * .25, a, (r() - .5) * .3], move: [x, G(x, z) + h * (.5 - sink), z] }); };
    jobs.push(() => { shapes[k] = make(sub); }, () => { normals(shapes[k]); }, () => { P.push(trim(dirt(shapes[k], .22), low)); }, () => { P.push(trim(cap(make(Math.max(2, sub - 1)), .05 + .05 * Math.min(w, 1), k * 7 + 3, .42, sub > 2 ? 5 : 3), low)); }, () => { drift.put([upward(scoop(G, x, z, w * .40, d * .40, a, wd, k * 5 + 1, 1, sub > 2 ? 18 : 10, .35 + .45 * Math.min(1, w)))]); }, ...seen(P, [x, G(x, z) + h * .3, z], Math.max(w, d) * .75, SUN, sub > 3 ? 400 : 260), () => g.put(P)); };
  for (let k = 0; k < ST.length; k++) stone(k < 9 ? ahead : behind, k);
  jobs.push(() => { // rubble, and stones wedged round the feet of the poles
    const few = (g, x, z, s, y = 0) => { const p = boulder(R, 1, [s * (1 + .5 * R()), s * (.6 + .3 * R()), s], { rgb: GREY(R), cuts: 9 }); place(p, { rot: [R(), R() * 6, R() * .5], move: [x, G(x, z) + s * .10 + y, z] }); g.put([trim(dirt(p, s * .5), low)]); };
    for (const [x, z] of [[-1.55, 2.5], [-1.75, 3.35], [1.3, 3.7], [2.0, 2.15], [2.9, 3.8], [-1.3, 4.9], [.95, 6.2], [-1.5, 7.6], [1.2, 8.2], [-2.2, 4.2], [-7.4, 6.0], [-3.4, 6.7], [3.1, 6.1]]) few(ahead, x, z, .10 + .14 * R()); for (const [x, z] of [[-3.4, 1.4], [-1.2, -2.2], [2.1, -4], [3.9, -.4], [-4.6, -1]]) few(behind, x, z, .12 + .12 * R());
    for (const [x, z] of [POLE, POLE2, POST]) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + R() * .4, r = .17 + .06 * R(); few(z > 0 ? ahead : behind, x + r * Math.cos(a), z + r * Math.sin(a), .2 + .13 * R()); }
    for (let k = 0; k < 9; k++) { const a = R() * TAU, r = R() * .35, s = .25 + .2 * R(); few(HOUSE, ANCHOR[0] + r * Math.cos(a), ANCHOR[1] + r * Math.sin(a), s); }
    let y = G(...EDGE) - .05; for (const s of [.80, .66, .58, .47, .42, .32, .24]) { const d = .07 + .05 * R(), p = lay(slab(R, s, s * (.75 + .2 * R()), d, { n: 10, square: 2.6, rgb: GREY(R), layers: 2, chip: .14 }), EDGE[0] + (R() - .5) * .07, y + d / 2, EDGE[1] + (R() - .5) * .07, R() * 6, (R() - .5) * .08, (R() - .5) * .08); y += d - .004; ahead.put([trim(dirt(p, .15), low)]); if (s == .24) ahead.put([trim(cap(boulder(R, 2, [.22, .12, .20], { rgb: GREY(R) }), .03, 5), () => -9)].map((q) => place(q, { move: [EDGE[0] + .03, y - .02, EDGE[1]] }))); } // a cairn at the edge
    for (let k = 0; k < 5; k++) few(ahead, EDGE[0] + .45 * Math.cos(k * 1.3), EDGE[1] + .4 * Math.sin(k * 1.3), .14 + .1 * R());
  }, () => behind.done());

  // the chorten: everything is built in its own frame, then turned and set down
  const house = [], base = () => G(CHORTEN[0], CHORTEN[1]) + .05, sit = (p) => place(p, { rot: [0, CH.yaw, 0], move: [CHORTEN[0], base(), CHORTEN[1]] });
  jobs.push(...chorten(R, (P) => house.push(...P.map((p) => trim(sit(p), low)))));
  const HOUSE = { put: (P) => house.push(...P) }; const mani = (w, h, d, id, x, z, yaw, lean, y, g, tint = [.5, .5, .5]) => { const p = slab(R, w, h, d, { n: 14, uv: 1, id, square: id == MANI ? 3.4 : 2.4, chip: .07, bev: .2, rgb: tint, flat: .004 }); up(p, x, y, z, yaw, -lean); g.put([trim(dirt(p, .06), low)]); };
  jobs.push(() => { // carved stones lean on the foot of the chorten
    const at = (lx, lz) => out(lx, 0, lz), y = base(); for (const [lx, lz, w, h, id, turn] of [[-.42, .93, .56, .36, MANI, -.05], [.12, .95, .36, .40, MANI + 1, .06], [.52, .92, .34, .34, MANI + 2, -.1], [-.10, 1.10, .40, .22, MANI, .12]]) { const [X, , Z] = at(lx, lz); mani(w, h, .055, id, X, Z, CH.yaw + turn, .24, y + h * .40, HOUSE, [.45 + .1 * R(), .5, .5]); }
    for (const [lx, lz, w, h, id] of [[.95, .35, .46, .32, MANI], [.94, -.25, .36, .38, MANI + 1]]) { const [X, , Z] = at(lx, lz); mani(w, h, .05, id, X, Z, CH.yaw + Math.PI / 2, .22, y + h * .4, HOUSE); }
  }, ...[0, 3, 6].map((k0) => () => { const P = []; for (let k = k0; k < k0 + 3; k++) { const a = k / 9 * TAU + .3, r = 1.02 + .14 * R(), [x, , z] = out(r * Math.cos(a), 0, r * Math.sin(a)), s = .3 + .3 * R(); if (z > CHORTEN[1] + .8) continue; const p = place(boulder(R, k % 3 ? 1 : 2, [s * 1.5, s * .6, s], { rgb: GREY(R) }), { rot: [0, R() * 6, 0], move: [x, G(x, z) + .02, z] }); dirt(p, .1); P.push(trim(p, low), trim(cap(p, .06, k + 40), low)); }
    house.push(...P); }), () => drift.put([upward(scoop(G, CHORTEN[0], CHORTEN[1], .92, .92, 0, wd, 9, 1.6, 24, 1.1))]), ...seen(house, [CHORTEN[0], G(...CHORTEN) + 1.15, CHORTEN[1]], 1.75, SUN), () => { temple.put(house); temple.done(); });
  jobs.push(() => { // the one next to the viewer, readable: om ma ni pad me hum
    const [x, z] = [-1.98, 2.18]; mani(.60, .36, .06, MANI, x, z, Math.atan2(-x, -z) - .10, .34, G(x, z) + .15, ahead, [.5, .5, .5]); drift.put([upward(scoop(G, x, z, .26, .05, Math.atan2(-x, -z) - .1, wd, 77, .5, 14, .3))]);
    const [a, b] = [2.12, 2.42]; mani(.36, .38, .05, MANI + 1, a, b, Math.atan2(-a, -b) + .25, .38, G(a, b) + .14, ahead, [.45, .5, .55]);
  }, () => ahead.done());

  // strings: from the mast of the chorten over the viewer's way to a pole behind him, on to POLE under which the sun comes up, to POLE2, and to a cairn below the crest; one more from the cairn at the edge back to POLE, so that the sun stands behind it at the end
  const NS = 5, SA = new Float32Array(20), SB = new Float32Array(20), SC = new Float32Array(20), sag = [.5, .42, .36, .34, .3], ph = new Float64Array(NS * 6), kU = { SA: { value: SA }, SB: { value: SB }, SC: { value: SC } };
  const line = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_LINE, fs: F_LINE, uniforms: kU, side: 'both' }), ORD.SOLID + 2); objects.push(line);
  const NF = 144, S = new Float32Array(NF * 4), W = new Float32Array(NF * 6); let count = 0; // S: string, place on it, size, seed. W: wind now, wind a moment ago, lean, drag, swing, snap
  const swarm = ctx.swarm({ n: NF, radius: .42, order: ORD.CUT, dist: [3, 6.2], mat: ctx.mat({ vs: V_FLAG, fs: F_FLAG, blend: 'cut', swarm: true, uniforms: { tA: { value: tA } } }) }); objects.push(...swarm.objects); swarm.A.fill(0);
  const cloth = (a, b) => { const p = sheet(b, a, false, (y, x) => [x - .5, y, 0, x, y, 0]); return merge([p]); };
  // their shadows, all of them, with a coarser cloth
  const SB2 = new InstancedInterleavedBuffer(new Float32Array(NF * 16), 16); SB2.setUsage(DynamicDrawUsage); const casting = { geometry: ctx.empty(), visible: true, material: ctx.mat({ vs: V_FLAG, fs: F_FLAG, blend: 'cut', swarm: true, cast: true, uniforms: { tA: { value: tA } } }) };
  if (air.caster) air.caster(casting);
  jobs.push(() => { swarm.setGeo([cloth(9, 10), cloth(6, 7), cloth(4, 6)]); const g = new InstancedBufferGeometry(), s = cloth(4, 5); g.setIndex(s.index); g.setAttribute('position', s.attributes.position); ['iA', 'iB', 'iC', 'iD'].forEach((k, j) => g.setAttribute(k, new InterleavedBufferAttribute(SB2, 4, j * 4))); g.boundingSphere = new Sphere(); g.instanceCount = 0; casting.geometry = g; },
    () => {
      const top = (p, h) => [p[0], G(p[0], p[1]) + h, p[1]], M = [CHORTEN[0], base() + CH.mast, CHORTEN[1]], a = top(POLE, 3.75), b = top(POST, 3.65), c = top(POLE2, 4.7), d = top(ANCHOR, .85), e = top(EDGE, 2.2);
      const ends = [[M, b], [b, a], [[M[0], M[1] - .03, M[2]], c], [[M[0], M[1] - .06, M[2]], d], [e, [a[0], a[1] - .12, a[2]]]], COL = [[.045, .15, .43], [.68, .65, .60], [.50, .035, .035], [.055, .26, .10], [.78, .49, .045]];
      ends.forEach(([p, q], k) => { SA.set([...p, sag[k]], k * 4); SB.set([...q, 0], k * 4); const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), dx = q[0] - p[0], dz = q[2] - p[2], h = Math.hypot(dx, dz); let sx = dz / h, sz = -dx / h; if (sx * wd[0] + sz * wd[1] < 0) { sx = -sx; sz = -sz; } SC[k * 4 + 2] = sx; SC[k * 4 + 3] = sz; ph[k * 6 + 4] = l; ph[k * 6 + 5] = sx * wd[0] + sz * wd[1];
        const s = k > 2 ? .85 : 1, step = .345 * s, n = Math.floor((l - .5) / step); for (let i = 0; i < n && count < NF; i++) { const f = count++, c = COL[i % 5], e = .04 + .22 * R() * R(), v = .85 + .3 * R(); S.set([k, (l / 2 + (i - (n - 1) / 2) * step) / l, s * (.96 + .07 * R()), R()], f * 4); for (let j = 0; j < 3; j++) swarm.D[f * 4 + j] = mix(c[j] * v, .40, e); swarm.D[f * 4 + 3] = S[f * 4 + 3]; swarm.C[f * 4] = R() * TAU; } });
      casting.geometry.instanceCount = count;
      const P = []; const N = 28, p = sheet(N, 3, true, (s, v) => [s, 0, v * TAU]); for (let k = 0; k < NS; k++) { const c = copy(p); for (let v = 1; v < c.p.length; v += 3) c.p[v] = k; c.n = new Float32Array(c.p.length); P.push(c); } line.geometry = merge(P);
      // poles
      const wood = [.24, .18, .125], pole = (x, z, h, r) => fill(tube({ pts: [[x, G(x, z) - .35, z, r], [x + .02, G(x, z) + h * .5, z - .015, r * .85], [x, G(x, z) + h + .06, z, r * .6]], seg: [5, 7] }), WOOD, wood); props.put([pole(...POLE, 3.75, .034), pole(...POST, 3.65, .032), pole(...POLE2, 4.7, .040), pole(...EDGE, 2.15, .024), fill(tube({ pts: [[M[0], base() + CH.top - .1, M[2], .017], [M[0] + .01, base() + CH.top + .3, M[2], .015], [M[0], M[1] + .05, M[2], .012]], seg: [6, 7] }), WOOD, wood), fill(tube({ pts: [[d[0], d[1] - 1, d[2], .02], [d[0], d[1] + .04, d[2], .016]], seg: [3, 6] }), WOOD, wood)]);
      EV.flags[0] = 0; EV.flags[1] = SA[1]; EV.flags[2] = 1.6; EV.chorten[0] = CHORTEN[0]; EV.chorten[1] = base() + 1.2; EV.chorten[2] = CHORTEN[1];
    }, () => { // axe, rope, lamp
      const [x, z] = AXE, y = G(x, z), set = (P, rot, move, s = 1) => { for (const p of P) { place(p, { scale: s, rot }); place(p, { move }); } props.put(P.map((p) => trim(p, low))); }; EV.axe.splice(0, 3, x, y + .4, z);
      set(axe(), [.10, -2.0, .16], [x, y + .02, z]); drift.put([upward(scoop(G, x, z, .022, .022, 0, wd, 5, .5, 9, .17))]); set(coil(R), [.05, .5, .04], [x + .10, G(x + .1, z + .22) - .008, z + .22]); const L = out(CH.lamp[0], 0, CH.lamp[2]); set(lampPart(), [0, 0, 0], [L[0], base() + CH.dome + .125, L[2]]); LP[0] = L[0]; LP[1] = base() + CH.dome + .125 + .098; LP[2] = L[2]; EV.lamp.splice(0, 3, LP[0], LP[1], LP[2]); focus.set([LP[0], LP[1], LP[2]]);
    });
  const plant = (P, x, z, y = 0, a = 0) => { const h = G(x, z) + y - .012; props.put(P.map((p) => { place(p, { rot: [0, a, 0], move: [x, h, z] }); const id = p.q[2]; return id == CUSH || id == WOOL ? trim(p, low) : p; })); };
  jobs.push(() => plant(cushion(R, .15, 3), -1.42, 2.62, .015), () => { plant(cushion(R, .09, 2), -1.30, 2.36, .012, 2); plant(cushion(R, .12, 2), 1.50, 2.86, .03, 1); plant(cushion(R, .11, 2), 1.02, -2.7, .015, 3); }, () => { plant(cushion(R, .13, 2), -1.02, 4.55, .015, 4); plant(cushion(R, .10, 2), -.98, 8.0, .012, 5); plant(lotus(R, .17), .92, -2.95, -.02, 4); plant(lotus(R, .18), -1.12, 4.8, -.02, 5); }, () => { plant(lotus(R, .20), 1.73, 2.60, -.02, 1); plant(lotus(R, .14), 1.59, 2.52, -.02, 3); plant(lotus(R, .16), -1.62, 3.0, -.03, 2);
      EV.cushion.splice(0, 3, -1.42, G(-1.42, 2.62) + .06, 2.62); EV.wool.splice(0, 3, 1.73, G(1.73, 2.60) + .1, 2.60); EV.mani.splice(0, 3, -1.98, G(-1.98, 2.18) + .15, 2.18);
    }, () => { // icicles under the overhangs of the right hand stones
      const P = []; for (const k of [1, 2]) { const p = shapes[k], N = normals(p), used = []; for (let v = 0; v < V0(p) && used.length < 9; v++) { const x = p.p[v * 3], y = p.p[v * 3 + 1], z = p.p[v * 3 + 2], ny = N[v * 3 + 1], f = N[v * 3] * -x + N[v * 3 + 2] * -z; if (ny > .02 || ny < -.55 || f < .2 || y - G(x, z) < .15 || used.some((u) => Math.hypot(u[0] - x, u[1] - z) < .045)) continue; used.push([x, z]); const l = Math.min(y - G(x, z) - .03, .05 + .17 * R() * R()), r = .005 + l * .042, bx = x - N[v * 3] * .012, bz = z - N[v * 3 + 2] * .012; P.push(closed(fill(tube({ pts: [[bx, y + .035, bz, r * 1.7], [bx, y - l * .25, bz, r], [bx + .002, y - l * .7, bz, r * .55], [bx, y - l, bz, .0012]], seg: [5, 5], ridge: (t) => 1 + .12 * Math.sin(t * 26) }), ICE, WHITE))); } } props.put(P);
    }, () => props.done(), () => drift.done());

  const flame = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_FLAME, fs: F_FLAME, blend: 'add', uniforms: uL }), ORD.ADD), feet = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_FOOT, fs: F_FOOT, blend: 'mix', side: 'both' }), ORD.WATER + 1); feet.material.polygonOffset = true; feet.material.polygonOffsetFactor = -3; feet.material.polygonOffsetUnits = -8; objects.push(flame, feet);
  jobs.push(() => { ctx.addSolid && ctx.addSolid(CHORTEN[0], -.6, CHORTEN[1], 1.3); flame.geometry = merge([sheet(1, 1, false, (a, b) => [b * 2 - 1, a * 2 - 1, 0])]);
    // someone went before: his steps lead along the way to the edge, where he stood still, feet side by side
    const P = [], print = (x0, z0, a) => { const ca = Math.cos(a), sa = Math.sin(a); if (Math.abs(G(x0 + ca * .12, z0 - sa * .12) - G(x0 - ca * .12, z0 + sa * .12)) + Math.abs(G(x0 + sa * .2, z0 + ca * .2) - G(x0 - sa * .2, z0 - ca * .2)) < .17) P.push(upward(fill(sheet(4, 3, false, (v, u) => { const px = (u - .5) * .36, py = (v * 2 - 1) * .27, x = x0 + px * ca + py * sa, z = z0 + py * ca - px * sa; return [x, G(x, z) + .006, z, u, v * 2 - 1, 0]; }), 0, [sa * .5 + .5, ca * .5 + .5, 0]))); };
    const W4 = WAY[4], end = W4[24], wayX = (z) => { let i = 0; while (i < 23 && W4[i + 1][2] <= z) i++; const p = W4[i], q = W4[i + 1], d = q[2] - p[2]; return d > 1e-3 ? mix(p[0], q[0], cl((z - p[2]) / d, 0, 1)) : p[0]; };
    for (let k = 0, z = W4[0][2] + .3; z < end[2] - .35; k++, z += .5 + .07 * R()) { const m = k & 1 ? 1 : -1, y = Math.atan2(wayX(z + .3) - wayX(z - .3), .6); print(wayX(z) + m * (.10 + .03 * R()), z, y + m * .13 + (R() - .5) * .12); }
    print(end[0] - .13, end[2] + .02, -.12); print(end[0] + .14, end[2] - .03, .16); feet.geometry = merge(P); });

  const EV = { chorten: [0, 0, 0], lamp: [0, 0, 0], flags: [0, 0, 0], axe: [0, 0, 0], mani: [0, 0, 0], cushion: [0, 0, 0], wool: [0, 0, 0] }, focus = new Float32Array(3), A = swarm.A, Q = swarm.Q, C = swarm.C, X = SB2.array;
  function update(dt, time, cam) {
    dt = Math.min(dt, .05); const day = air.day;
    LP[3] = .056 * (1 - .83 * day) * (.86 + .09 * Math.sin(time * 11.3) * Math.sin(time * 3.1) + .08 * Math.sin(time * 7.7 + 2 * Math.sin(time * 1.9))); // a flame in a draught
    for (let k = 0; k < NS; k++) { const a = k * 4, i = k * 6, l = ph[i + 4]; if (!l) continue; // swing of the line: a damped pendulum of the depth of its sag
      const u1 = air.wind(mix(SA[a], SB[a], .3), mix(SA[a + 2], SB[a + 2], .3), time), u2 = air.wind(mix(SA[a], SB[a], .7), mix(SA[a + 2], SB[a + 2], .7), time), n = (u1 + u2) * .5 * (.35 + .65 * ph[i + 5]), w2 = 9.8 / (.8 * sag[k]), w = Math.sqrt(w2);
      ph[i + 1] += (w2 * (Math.atan(.030 * n * n) - ph[i]) - .5 * w * ph[i + 1]) * dt; ph[i] += ph[i + 1] * dt; ph[i + 3] += (w2 * 4 * ((u1 - u2) * .035 - ph[i + 2]) - .5 * w * ph[i + 3]) * dt; ph[i + 2] += ph[i + 3] * dt;
      SB[a + 3] = ph[i]; SC[a] = ph[i + 2]; SC[a + 1] = -.4 * ph[i + 2] + .012 * Math.sin(time * 5.1 + k * 2); }
    for (let f = 0; f < count; f++) {
      const j = f * 4, w = f * 6, k = S[j], a = k * 4, t = S[j + 1], sd = S[j + 3], ax = SA[a], ay = SA[a + 1], az = SA[a + 2], dx = SB[a] - ax, dy = SB[a + 1] - ay, dz = SB[a + 2] - az, sx = SC[a + 2], sz = SC[a + 3], g = SA[a + 3], sn = Math.sin(SB[a + 3]) * g, cs = -Math.cos(SB[a + 3]) * g, b = 4 * t * (1 - t), d = 4 - 8 * t, m = Math.sin(TAU * t), e = TAU * Math.cos(TAU * t), mx = SC[a], my = SC[a + 1];
      A[j] = ax + dx * t + sx * (sn * b + mx * m); A[j + 1] = ay + dy * t + cs * b + my * m; A[j + 2] = az + dz * t + sz * (sn * b + mx * m); A[j + 3] = S[j + 2];
      const tx = dx + sx * (sn * d + mx * e), ty = dy + cs * d + my * e, tz = dz + sz * (sn * d + mx * e), l = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz); Q[j] = tx * l; Q[j + 1] = ty * l; Q[j + 2] = tz * l;
      // wind on this flag, its slow answer (lean) and its beat
      const u = air.wind(A[j], A[j + 2], time) * (1 + .16 * Math.sin(time * 2.3 + sd * 50) * Math.sin(time * 1.1 + sd * 90)), al = Q[j] * wd[0] + Q[j + 2] * wd[1], cr = ph[k * 6 + 5], un = u * cr, ut = u * al;
      W[w] = u; W[w + 1] += (u - W[w + 1]) * Math.min(1, dt * 3); const rise = Math.max(0, u - W[w + 1] - .35); W[w + 5] += (Math.min(1, rise * .9) - W[w + 5]) * Math.min(1, dt * (rise > 0 ? 9 : 2.2));
      W[w + 2] += (Math.atan(.019 * un * un + .005 * u * u) - W[w + 2]) * Math.min(1, dt * 5); W[w + 3] += (.011 * ut * Math.abs(ut) - W[w + 3]) * Math.min(1, dt * 4); W[w + 4] += (Math.min(.62, .13 + .055 * u + .30 * W[w + 5]) - W[w + 4]) * Math.min(1, dt * 4);
      C[j] += TAU * .23 * u / .34 * (.92 + .16 * sd) * dt; if (C[j] > 1256.637) C[j] -= 1256.637; C[j + 1] = W[w + 4]; C[j + 2] = W[w + 2]; C[j + 3] = W[w + 3]; Q[j + 3] = W[w + 5];
    }
    for (let j = 0, i = 0; j < count * 4; j += 4, i += 16) for (let c = 0; c < 4; c++) { X[i + c] = A[j + c]; X[i + 4 + c] = Q[j + c]; X[i + 8 + c] = C[j + c]; X[i + 12 + c] = swarm.D[j + c]; } SB2.needsUpdate = true;
    swarm.commit(cam); temple.o.visible = inView(cam, CHORTEN[0], -.6, CHORTEN[1], 1.9); let front = inView(cam, EDGE[0], -1.4, EDGE[1], .6), back = false; for (let k = 0; k < ST.length; k++) { const s = ST[k]; if (k < 9 ? !front : !back) { if (inView(cam, s[0], -1.4, s[1], k < 9 ? .9 : 1.1)) if (k < 9) front = true; else back = true; } } ahead.o.visible = front; behind.o.visible = back; flame.visible = inView(cam, LP[0], LP[1], LP[2], .3); feet.visible = low1 && cam[4] < .75;
  }
  let low1 = true;
  return { objects, jobs, update, dive: 4, focus, places: EV, setQuality(q) { low1 = q >= .4; drift.o.visible = q >= .3; swarm.dist[0] = q < .5 ? 3 : 9; swarm.dist[1] = q < .5 ? 20 : 38.5; } };
}
export const POST = [2.6, -2.4], POLE2 = [-5.4, -6.0], ANCHOR = [-10.6, 11.2], EDGE = [1.35, 11.9]; // the poles behind the viewer, the cairn below the crest, the cairn at the edge (x, z)
const SUN = [Math.sin(SUN_AZ * Math.PI / 180), Math.cos(SUN_AZ * Math.PI / 180)], AXE = [1.02, 2.35]; // the ice axe
