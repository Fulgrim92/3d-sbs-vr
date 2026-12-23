// The place: a snowy shoulder at 5200 m where the viewer stands, and where everything goes. One unit = one metre, +y up, +z ahead,
// +x right. The viewer's eye is at (0,0,0) and drifts by less than half a metre, so the ground under the feet is at y = -1.65.
//
// Round the viewer: a gently rolling field of old snow with rock showing through. Ahead it ends about ten metres off in a lip above the
// abyss. On the left it climbs to a rocky crest that runs away forward-left (the snow leopard's path). On the right it breaks off, with a
// lower bench where the blue sheep stand. Behind the viewer it rises a little. The sun comes up on the right (68 degrees round from +z),
// so nothing high may stand between about 45 and 95 degrees round. The great peak stands slightly left of straight ahead.
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const drop = (d, k) => (d <= 0 ? 0 : d < 4 ? k * d * d / 8 : k * (d - 2)); // eases into a slope of k
export function ground(x, z) {
  let y = -1.65 + .10 * Math.sin(x * .52 + 1.3) * Math.sin(z * .41) + .05 * Math.sin(x * 1.13 - z * .87) + .02 * Math.sin(x * 2.9 + z * 2.3);
  const r = Math.hypot(x, z); y = -1.65 + (y + 1.65) * sm(.4, 3, r); // level under the feet
  const lx = -x - 6.5; if (lx > 0) y += (lx < 5 ? .055 * lx * lx : .55 * lx - 1.375) * sm(-14, 6, z) - drop(lx - 13, 2.1); // the climb to the crest, steep behind it
  if (z < -5) y += .16 * (-z - 5) - drop(-z - 24, .8);
  const lip = 10.2 + 1.5 * Math.sin(x * .27 + 1) + .7 * Math.sin(x * .71) + Math.max(0, -x - 5) * 1.35; y -= drop(z - lip, 1.7);
  const rx = x - 10.5 - 1.3 * Math.sin(z * .31) - .5 * Math.sin(z * .83); if (rx > 0) y -= drop(rx, 1.5) - 1.5 * (drop(rx - 5, 1) - drop(rx - 11, 1)) * .92; // the bench: almost level between 5 and 11 m beyond the edge
  return y;
}
// a small rise on the near left carries the chorten; two strings of prayer flags run from its top over the viewer's head
export const CHORTEN = [-4.6, 7.4], POLE = [5.6, 5.2], POLE2 = [-7.2, -3.4]; // x, z
export const CREST = (t) => { const x = -17.5 - 2.5 * Math.sin(t * 6), z = 4 + 24 * t; return [x, ground(x, z), z]; }; // the leopard's path, t = 0 near .. 1 far
export const BENCH = { x: [17, 21], z: [-4, 14] }; // where the blue sheep graze, some 6 m below the viewer
export const PEAK = { az: -11, dist: 7200, top: 3050 }; // the great peak: degrees round from +z, metres away, metres above the eye
