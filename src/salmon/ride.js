// The Salmon Run, British Columbia: the way of the viewer, who travels with the salmon from the sea up to the place where they were born.
// One unit = one metre, y up, sea level y = 0, +z = up the inlet and up the river, +x = right. Yaw never turns.
//   ride(t, V)     place of the EYES t seconds after arrival        ACTS = what happens when, seconds
//   ground(x, z)   sea floor, river bed and land                    water(x, z)  height of the calm water surface (steps up at the falls)
//   mid(z)         x of the middle of the inlet and river           dist(t), when(z), speed(t)  z at time t, time at z, m/s
// Placeholder, to be shaped by its owner.
import { curve } from '../ski/ride.js';
export const LEN = 140, ACTS = { kelp: [0, 24], hunt: [24, 40], inlet: [40, 66], river: [66, 88], falls: [88, 116], home: [116, 140] };
export const dist = curve([[0, 0], [24, 30], [40, 60], [66, 130], [88, 190], [116, 222], [140, 252]]);
export const speed = (t) => (dist(t + .05) - dist(t - .05)) * 10, mid = (z) => 0;
export const when = (z) => { let a = 0, b = LEN; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (dist(m) < z) a = m; else b = m; } return a; };
export const water = (x, z) => 0, ground = (x, z) => -12;
export function ride(t, V) { V[2] = dist(t); V[0] = mid(V[2]); V[1] = t < 32 ? -5 : 1.5; }
