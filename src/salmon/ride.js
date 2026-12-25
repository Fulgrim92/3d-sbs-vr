// The Salmon Run, British Columbia, early autumn: the way of the viewer, who travels with the salmon from the sea up to the place where they were born, and all the numbers of the
// place. One unit = one metre, y up, sea level y = 0, +z = up the inlet and up the river, +x = right. Yaw never turns.
//   ride(t, V)     place of the EYES t seconds after arrival, into V[0..2]      ACTS = what happens when, seconds
//   dist(t), when(z), speed(t)  z at time t, time at z, m/s                      mid(z)  x of the middle of the inlet and river
//   ground(x, z)   sea floor, river bed and land (without boulders and logs)     water(x, z)  height of the calm water; it slopes up the river and steps up at the falls
//   surface(x, z, t)  the same with the small waves that are drawn (centimetres)
//   wide(z, side)  metres from mid(z) to the water's edge, side = -1 left, 1 right
//   lip(x)         z of the edge the river falls over        flow(x)  how much water comes over it at x: 0 bare wet rock .. 1 a full tongue
//   UP = [t0, t1]  he breaks through the surface; SPLIT = from this second to the end he lies half in the water of the pool: the lower half of the picture is under water,
//                  the upper half in the air (both at once, as in a split-level photograph). So animals above and below the surface show together there.
// Spots: FALLS = { z, x0, x1, top, foot }   LIP = footholds for bears on the edge [x, y, z, r]   STONES, HAUL = boulders [x, y of the top, z, r]   PERCH = [x, y, z, yaw]
//   BAR = { x, z, rx, rz } the bar of gravel beside the way, BARS = all of them [z0, z1, side, inner, outer edge (metres from mid), height over water]   POOL = { x, z, y, depth }
import { curve, ease, mid, LOW, HIGH } from './shape.js';
export { curve, ease, mid, water, surface, ground, wide, lip, flow, LIP, BARS } from './shape.js';
export { STONES, HAUL, TREES, PERCH } from './plan.js';
export const LEN = 140, ACTS = { kelp: [0, 24], hunt: [24, 40], inlet: [40, 66], river: [66, 88], falls: [88, 116], home: [116, 140] };
export const UP = [35.4, 37.4], SPLIT = 129;
export const FALLS = { z: 230, x0: -13, x1: 13.5, top: HIGH, foot: LOW }, BAR = { x: -7, z: 173, rx: 3.2, rz: 11 }, POOL = { x: 1.5, z: 247, y: HIGH + .05, depth: 1.12 };
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
export const dist = curve([[0, 0], [12, 13], [24, 30], [34, 48], [40, 62], [53, 104], [66, 146], [77, 178], [88, 207.5], [94, 217], [100, 220.6], [107, 222.6], [112, 226], [118, 232.6], [124, 238.6], [131, 242.6], [140, 245]]);
export const speed = (t) => (dist(t + .05) - dist(t - .05)) * 10;
export const when = (z) => { let a = 0, b = LEN; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (dist(m) < z) a = m; else b = m; } return a; };
// height of the eyes over the sea by time: down in the kelp, up through the surface, low over the water, over the fall, and into the pool until the water stands at eye level
const EYE = curve([[0, -5.1], [14, -4.9], [24, -4.3], [30, -2.5], [34, -.52], [35.4, -.11], [36.4, .02], [37.4, .16], [40, .95], [44, 1.55], [58, 1.5], [66, 1.44], [72, 1.5], [80, 1.93], [88, 2.36], [96, 2.52], [103, 2.7], [107, 3.1], [112, 4.6], [116, 5.5], [118.5, 5.62], [121, 5.5], [125, 4.8], [128, 4.24], [130, 4.07], [132, 4.052], [140, 4.05]]);
export function ride(t, V) { t = cl(t, 0, LEN); const z = dist(t); V[2] = z; V[0] = mid(z) + .22 * Math.sin(t * .31) * ease(0, 10, t) * ease(36, 28, t); V[1] = EYE(t); }
export const SUN = { azim: 20, elev: 17 }; // the low morning sun: degrees round from +z towards +x (ahead, a little to the right, up the valley), and above the horizon
