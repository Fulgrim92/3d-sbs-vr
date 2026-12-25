// The Wave: what happens when, and the surfer's way. One unit = one metre, y up, mean sea level y = 0. +z = along the wave, the way he rides; the wave
// itself travels towards +x (the shore), and this frame travels with it once he rides: so the crest stays near x = 0 while land and sea floor slide past.
//   ride(t, V)   place of the surfer's EYES t seconds after arrival, into V[0..2]. The heading of the picture never turns (yaw 0 = along the wave, no roll)
//   shore(t)     metres the frame has travelled towards +x so far: subtract it from the x of everything that stands still in the world (island, sea floor, birds)
//   surface(x, z, t)  height of the water (the upper sheet where the lip hangs over): owned by wave.js, exported here for everyone
export const LEN = 104, EYE = 1.55;
export const ACTS = { waiting: [0, 13], takeOff: [13, 22], face: [22, 58], barrel: [58, 88], plunge: [88, 104] }; // seconds
export const shore = (t) => (t < 13 ? 0 : t < 22 ? 9 * (t - 13) * (t - 13) / 18 : 40.5 + 9 * (Math.min(t, 90) - 22));
export function surface(x, z, t) { return .4 * Math.sin(x * .12 + t * .8); }
export function ride(t, V) { V[0] = 0; V[1] = surface(0, 0, t) + EYE - Math.max(0, t - 88) * .6; V[2] = Math.max(0, Math.min(t, 90) - 16) * 8; }
