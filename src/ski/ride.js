// The Descent: the run and the skier's way down it. One unit = one metre, +z = down the valley, +x = right, y up; the start is the lip where
// "Roof of the World" ends. Everything is placed along the run: s = metres along z from the start (0 .. END), off = metres to the right of its middle.
//   ground(x, z)      height of the snow             mid(z)            x of the middle of the run
//   at(s, off, h)     world point [x, y, z], h metres over the snow
//   ride(t, V)        place of the skier's EYES t seconds after the start, into V[0..2]; dist(t) = s at time t; when(s) = the time he passes s; speed(t) in m/s
//   AIR = [s0, s1, h] the big jump: from s0 to s1, h metres high; CAVE = [s0, s1] the ice tunnel; LAKE = [s0, y] the frozen lake he stops on
// The heading of the picture never turns (yaw 0, no roll): he carves by moving sideways, which is what keeps this comfortable in a headset.
export const END = 1760, LEN = 156, EYE = 1.6;
export const ACTS = { dropIn: [0, 12], powder: [12, 38], seracs: [38, 54], cave: [54, 68], jump: [68, 75], forest: [75, 112], avalanche: [112, 132], lake: [132, 156] }; // seconds
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// monotone cubic through [x, y] keys
export const curve = (K) => { const n = K.length, m = K.map((_, i) => { const d = (j) => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); if (!i) return d(0); if (i == n - 1) return d(n - 2); const a = d(i - 1), b = d(i); return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  return (x) => { if (x <= K[0][0]) return K[0][1] + (x - K[0][0]) * m[0]; if (x >= K[n - 1][0]) return K[n - 1][1] + (x - K[n - 1][0]) * m[n - 1]; let i = 0; while (x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (x - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return K[i][1] * (2 * u3 - 3 * u2 + 1) + K[i + 1][1] * (3 * u2 - 2 * u3) + h * (m[i] * (u3 - 2 * u2 + u) + m[i + 1] * (u3 - u2)); }; };
// seconds -> metres along the run: slow start, about 14 m/s in the open, slow motion in the jump, gliding out on the lake
export const dist = curve([[0, 0], [5, 6], [9, 28], [14, 85], [24, 215], [38, 400], [54, 590], [68, 735], [75, 822], [84, 930], [100, 1120], [112, 1262], [124, 1425], [134, 1555], [144, 1645], [152, 1690], [156, 1697]]);
export const speed = (t) => (dist(t + .05) - dist(t - .05)) * 10;
export const when = (s) => { let a = 0, b = LEN; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (dist(m) < s) a = m; else b = m; } return a; };
// metres along the run -> height of its middle
const fall = curve([[-60, 8], [-10, .4], [4, 0], [16, -5], [60, -32], [215, -98], [400, -172], [590, -240], [735, -286], [752, -289], [765, -300], [830, -334], [930, -368], [1120, -424], [1262, -468], [1425, -522], [1540, -548], [1600, -552], [1900, -552.5]]);
export const mid = (z) => 26 * Math.sin(z * .0105) + 12 * Math.sin(z * .0231 + 1.1) - 12 * Math.sin(1.1);
export const CAVE = [598, 728], AIR = [750, 806, 7], LAKE = [1590, -552];
export function ground(x, z) {
  const o = x - mid(z), a = Math.abs(o), lake = ease(1520, 1610, z), wide = 16 + 50 * lake + 10 * Math.sin(z * .017 + (o > 0 ? 2 : 0));
  const w = Math.max(0, a - wide), wall = (w < 30 ? .012 * w * w : .72 * w - 10.8) * (1 - .6 * lake); // the sides of the valley climb
  const bumps = (.35 * Math.sin(x * .19 + z * .07) * Math.sin(z * .11 - x * .05) + .12 * Math.sin(x * .53 - z * .31)) * (1 - lake);
  return fall(z) + wall + bumps * ease(2, 14, a + 3);
}
export const at = (s, off = 0, h = 0) => { const x = mid(s) + off; return [x, ground(x, s) + h, s]; };
// carving: metres to the side of the middle; the wavelength follows the speed, straight in the cave and in the air
const swing = (t) => { const z = dist(t), k = ease(14, 20, t) * (1 - ease(50, 55, t)) + ease(77, 82, t) * (1 - ease(136, 148, t)); return k * 5.2 * Math.sin(z * .058); };
export function ride(t, V) {
  t = Math.max(0, Math.min(LEN, t)); const z = dist(t), x = mid(z) + swing(t);
  // his knees even out what the snow does under him
  let y = 0; for (let i = -2; i < 3; i++) y += ground(x, z + i * 1.6) * .2;
  const u = (z - AIR[0]) / (AIR[1] - AIR[0]); if (u > 0 && u < 1) { const a = ground(mid(AIR[0]), AIR[0]), b = ground(mid(AIR[1]), AIR[1]); y = Math.max(y, a + (b - a) * u + AIR[2] * 4 * u * (1 - u)); }
  V[0] = x; V[1] = y + EYE; V[2] = z;
}
