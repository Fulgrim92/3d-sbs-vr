// How the viewer moves through each dive and over the mountain, at a pace that fits the place: a swimmer who takes his time does .1 to .3 m/s,
// a walker at 5200 m about .4 m/s. Keys: [seconds since arrival, x, y, z]; two keys at one place = he stands still. A smooth curve runs
// through the keys, so speed never jumps. After the last key he stays where he is. On the mountain y is added to the height of his eyes over the snow.
import { ground as SITE } from '../peak/site.js';
import { ride as SURF } from '../surf/ride.js';
import { ride as SKI } from '../ski/ride.js';
import { ride as SALMON } from '../salmon/ride.js';
export const PATHS = [
  // Coral Garden: along the sand channel, a stop for turtle and manta, then on through the arch and out over the edge of the reef
  [[0, 0, .05, -2.3], [10, .05, 0, -1.2], [22, .1, 0, 0], [36, .3, .02, 1.4], [49, .45, .05, 2.8], [57, .55, -.10, 4.6], [64.5, .62, -.40, 6.9], [74, .66, -.45, 9.5], [82, .80, -.28, 11.6], [91, 1.0, -.05, 13.0], [101, .9, .25, 14.9], [110, .85, .45, 16.4]],
  // Giants of the Blue: a long slow glide through open water
  [[0, 0, 0, 0], [20, .5, .15, 3.6], [40, 1.0, 0, 7.6], [60, .4, .35, 11.2], [84, -1.0, .9, 15.8], [98, -1.2, .8, 18.2], [110, -1.0, .7, 19.8]],
  // The Midnight Zone: sinking forward through the living lights
  [[0, 0, .45, -3.2], [22, -.05, .22, -.75], [36, .03, .1, .95], [52, .1, 0, 2.7], [68, .22, .05, 3.85], [84, .3, .12, 4.45]],
  // Black Smokers: in between the chimneys, close past the tube worms
  [[0, -.95, .3, -2.2], [16, -.8, .0, .2], [30, -.62, .05, 2.2], [40, -.45, .25, 3.65], [52, .15, .5, 4.7], [74, 1.05, .8, 5.35], [89, .95, 1.75, 5.05]],
  // Roof of the World: up through the snow to the first light, a stop for the leopard, on past the chorten, and out to the edge above the clouds
  [[0, -.3, 0, -5.8], [15, -.05, 0, -.4], [19, 0, 0, 0], [36, 0, 0, .1], [48, .15, 0, 3.7], [52, .15, 0, 4.0], [67, .1, 0, 4.1], [85, -.1, 0, 9.6], [93, -.15, 0, 10.2]]
];
const K = PATHS.map((p) => { // position and speed at every key
  const n = p.length, a = new Float32Array(n * 7), gap = (i, j) => (p[j][0] - p[i][0]) || 1, d = (i, j, k) => (p[j][k] - p[i][k]) / gap(i, j);
  for (let i = 0; i < n; i++) { a[i * 7] = p[i][0]; for (let k = 1; k < 4; k++) { a[i * 7 + k] = p[i][k]; const l = i ? d(i - 1, i, k) : d(0, 1, k), r = i < n - 1 ? d(i, i + 1, k) : 0;
    a[i * 7 + 3 + k] = i == n - 1 ? 0 : l * r <= 0 ? 0 : 2 * l * r / (l + r); } } // harmonic mean: never overshoots, and stands still where it should
  return a;
});
const foot = (x, z) => (SITE(x, z) * 2 + SITE(x + .8, z) + SITE(x - .8, z) + SITE(x, z + .8) + SITE(x, z - .8)) / 6;
// place of the viewer in dive k, t seconds after arrival, into V[0..2]
export function along(k, t, V) {
  if (k > 4) { (k == 5 ? SURF : k == 7 ? SALMON : SKI)(t, V); return; } // The Wave and The Descent have ways of their own
  const a = K[k], n = a.length / 7; let i = 0; while (i < n - 2 && t > a[i * 7 + 7]) i++;
  const o = i * 7, q = o + 7, T = a[q] - a[o], u = Math.min(1, Math.max(0, (t - a[o]) / T)), u2 = u * u, u3 = u2 * u, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2;
  for (let c = 0; c < 3; c++) V[c] = a[o + 1 + c] * (1 - h2) + a[q + 1 + c] * h2 + (a[o + 4 + c] * h1 + a[q + 4 + c] * h3) * T;
  if (k == 4) V[1] += foot(V[0], V[2]) + 1.65;
}
// places along the way (for builders: what can be seen from somewhere on it, what must keep off it)
export const WAY = PATHS.map((_, k) => { const o = [], V = [0, 0, 0], end = K[k][K[k].length - 7]; for (let t = 0; t <= end; t += end / 24) { along(k, t, V); o.push([V[0], V[1], V[2]]); } return o; });
export const offWay = (k, x, z) => { let m = 1e9; for (const p of WAY[k]) m = Math.min(m, Math.hypot(p[0] - x, p[2] - z)); return m; }; // metres from the way, seen from above
