// The Salmon Run: where the single big things stand, for those who build them (place-*.js) and for the animals. Everything here is exported from ride.js as well.
//   STONES  boulders in and beside the river, flat on top: [x, y of the top, z, radius]        HAUL  low rocks in the inlet for seals, the same way
//   TREES   the big trees along the way: { x, y, z, kind: 0 red cedar, 1 Sitka spruce, 2 hemlock, 3 red alder, 4 vine maple, 5 dead snag, h height, r radius of the trunk at 1.5 m, yaw, seed }
//   PERCH   bare ends of branches where an eagle can sit: [x, y, z, yaw he faces (0 = +z, towards +x)];  LIMBS the same branches as { tree, x, y, z } for the builder
import { ground, water, mid, wide } from './shape.js';
let a = 77123; const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const at = (o, z, up, r) => { const x = mid(z) + o; return [x, water(x, z) + up, z, r]; };
export const STONES = [at(-9.6, 156, .75, 1.0), at(8.2, 163, .6, .85), at(5.0, 171.5, .42, .7), at(-6.1, 178, .5, .8), at(9.6, 180, .8, 1.1), at(-4.6, 191, .4, .65), at(-8.6, 196, .7, 1.05), at(5.2, 199, .45, .75), at(-5.4, 206.5, .55, .9), at(9.4, 214, .85, 1.15), at(-9.0, 214.5, .8, 1.1), at(-6.3, 220.5, .55, .8), at(6.4, 221.5, .6, .85), at(10.6, 224.5, .9, 1.0), at(6.9, 240.5, .4, .8), at(8.6, 248, .55, .95), at(-6.6, 252, .4, .7), at(5.1, 257, .35, .6)];
export const HAUL = [[-13, .55, 96, 2.4], [-17.5, .4, 100.5, 2.0], [15.5, .5, 116, 2.5], [19, .35, 111, 1.7], [-16, .5, 131, 2.2], [-31, .7, 84, 3.2], [36, .6, 92, 3.0]];

const near = (L, x, z, d) => { for (const t of L) if ((t.x - x) ** 2 + (t.z - z) ** 2 < d * d) return true; return false; };
export const TREES = [];
const plant = (x, z, kind, h, r) => { const t = { x, y: ground(x, z) - .1, z, kind, h, r, yaw: rnd() * 6.283, seed: rnd() }; TREES.push(t); return t; };
// the giants on the banks, set by hand: [metres from the water's edge, z, side, kind, height, radius]
for (const [s, z, side, kind, h, r] of [[4.5, 166, 1, 0, 47, 1.35], [5.5, 178, -1, 1, 52, 1.05], [4.2, 191, -1, 0, 50, 1.6], [7, 199.5, 1, 1, 55, 1.15], [5, 208, -1, 1, 48, .95], [4.6, 219.5, 1, 0, 52, 1.7], [6.2, 222, -1, 0, 46, 1.4], [5.6, 236, 1, 1, 50, 1.1], [4.4, 241, -1, 0, 54, 1.9], [5.4, 252, 1, 0, 51, 1.6], [6.5, 262, -1, 1, 49, 1.05], [5.2, 270, 1, 2, 40, .7], [9, 228, -1, 5, 24, .6], [8, 157, 1, 5, 21, .5], [6, 204, 1, 5, 17, .42], [10, 246, -1, 2, 38, .65]]) { const x = mid(z) + side * (wide(z, side) + s); plant(x, z, kind, h, r); }
// maples and alders lean out where there is light
for (let i = 0, n = 0; i < 900 && n < 46; i++) { const z = 146 + 170 * rnd(), side = rnd() < .5 ? -1 : 1, s = 1.6 + 7 * rnd(), x = mid(z) + side * (wide(z, side) + s), maple = rnd() < .55; if (z > 224 && z < 232 || near(TREES, x, z, maple ? 3.2 : 4)) continue; plant(x, z, maple ? 4 : 3, maple ? 4.5 + 3.5 * rnd() : 11 + 8 * rnd(), maple ? .09 : .17 + .08 * rnd()); n++; }
// the forest behind, thinner with distance from the way
for (let i = 0; i < 9000; i++) {
  const z = 88 + 330 * rnd() ** .9, side = rnd() < .5 ? -1 : 1, s = 3 + 78 * rnd() ** 1.15, x = mid(z) + side * (wide(z, side) + s), k = rnd(), old = rnd(); if (z < 142 && s > 42) continue;
  if (near(TREES, x, z, s < 14 ? 4.6 : 5.4 + 1.6 * old)) continue; const kind = k < .34 ? 0 : k < .62 ? 1 : k < .96 ? 2 : 5, big = .55 + .45 * old; plant(x, z, kind, (kind == 5 ? 20 : kind == 2 ? 36 : 48) * big, (kind == 0 ? 1.15 : kind == 1 ? .8 : kind == 2 ? .48 : .4) * big * (.7 + .5 * rnd()));
}
// the first rows on the shores of the inlet
for (let i = 0; i < 2600; i++) { const z = -60 + 160 * rnd(), side = rnd() < .5 ? -1 : 1, s = 4 + 40 * rnd(), x = mid(z) + side * (wide(z, side) + s), k = rnd(), big = .6 + .4 * rnd(); if (near(TREES, x, z, 6.5)) continue; const kind = k < .3 ? 0 : k < .7 ? 1 : k < .95 ? 2 : 5; plant(x, z, kind, (kind == 5 ? 18 : kind == 2 ? 32 : 42) * big, (kind == 0 ? .9 : kind == 1 ? .7 : .42) * big); }

export const LIMBS = [], PERCH = [];
const perch = (t, y, len, turn) => { const to = Math.atan2(mid(t.z) - t.x, 0) + turn, x = t.x + Math.sin(to) * (len + t.r), z = t.z + Math.cos(to) * (len + t.r); LIMBS.push({ tree: t, x, y: t.y + y, z }); PERCH.push([x, t.y + y, z, to]); };
for (let i = 0; i < 16; i++) { const t = TREES[i]; perch(t, t.kind == 5 ? t.h * .82 : 7 + 6 * rnd(), t.kind == 5 ? 1.2 : 2.6 + 1.6 * rnd(), (rnd() - .5) * .9); if (i % 3 == 0 || t.kind == 5) perch(t, t.kind == 5 ? t.h * .62 : 13 + 6 * rnd(), t.kind == 5 ? 1.5 : 2.4 + 1.4 * rnd(), (rnd() - .5) * 1.4); }
{ const c = TREES.filter((t) => t.kind != 3 && t.kind != 4 && Math.abs(t.x - mid(t.z)) - wide(t.z, t.x < mid(t.z) ? -1 : 1) < 9 && t.z > 90 && t.z < 300 && TREES.indexOf(t) > 15); for (let i = 0; i < c.length && PERCH.length < 38; i += Math.max(1, Math.floor(c.length / 16))) perch(c[i], c[i].h * (.45 + .25 * rnd()), 2 + 1.2 * rnd(), (rnd() - .5) * .8); }
