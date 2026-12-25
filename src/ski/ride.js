// The Descent: the run and the skier's way down it. One unit = one metre, +z = down the valley, +x = right, y up; the start is the lip where
// "Roof of the World" ends. Everything is placed along the run: s = metres along z from the start (0 .. END), off = metres to the right of its middle.
//   ground(x, z)      height of the snow             mid(z)            x of the middle of the run
//   at(s, off, h)     world point [x, y, z], h metres over the snow
//   ride(t, V)        place of the skier's EYES t seconds after the start, into V[0..2]; dist(t) = s at time t; when(s) = the time he passes s; speed(t) in m/s
//   pathX(z)          x of his track at z; he keeps within 5 m of the middle, so everything beyond 7 m to the side is free for things that stand
//   AIR = [s0, s1, h] the big jump: from s0 to s1, h metres over the straight line between; CAVE = [s0, s1] the ice tunnel; LAKE = [s0, y] the frozen lake
//   SHORE = [x, z, rx, rz] the lake is this ellipse, perfectly flat at y = LAKE[1] (also everywhere within 120 m of the middle for s > 1610)
//   sun(t, o)         o = [degrees round from +z towards +x, degrees high] of the sun t seconds after the start; air.js uses it, and the baked shadows
// THE LAND. A broad open flank. To the LEFT it climbs in spines and little couloirs to a crest 25 to 60 m above the run, 90 to 150 m out, and falls away
//   behind it. Beside s 1240 to 1560 that side is one long smooth slope of 35 degrees, 260 m high at 400 m out: the avalanche. To the RIGHT, 30 to 70 m away,
//   runs a low rim of wind-built cornices (1 to 12 m high, higher and lower in turn, so the view opens and closes); behind it the land falls away to the
//   clouds. The wind blows from right to left, over the cornices towards him, and the sun stands ahead to the right: all it carries is lit from behind.
//   0-90 summit ridge and lip, 15-400 open powder with wind lips and sastrugi, 400-590 ice fall, 585-745 a gentle groove for the ice tunnel, 752 lip,
//   755-792 a chasm some 38 m deep across the whole run, 800 steep landing, 830-1500 forest with pillows and a broad shoulder, 1590 lake.
// The heading of the picture never turns (yaw 0, no roll): he carves by moving sideways, which is what keeps this comfortable in a headset.
export const END = 1760, LEN = 156, EYE = 1.6;
export const ACTS = { dropIn: [0, 12], powder: [12, 38], seracs: [38, 54], cave: [54, 68], jump: [68, 75], forest: [75, 112], avalanche: [112, 132], lake: [132, 156] }; // seconds
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
// monotone cubic through [x, y] keys
export const curve = (K) => { const n = K.length, m = K.map((_, i) => { const d = (j) => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); if (!i) return d(0); if (i == n - 1) return d(n - 2); const a = d(i - 1), b = d(i); return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  return (x) => { if (x <= K[0][0]) return K[0][1] + (x - K[0][0]) * m[0]; if (x >= K[n - 1][0]) return K[n - 1][1] + (x - K[n - 1][0]) * m[n - 1]; let i = 0; while (x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (x - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return K[i][1] * (2 * u3 - 3 * u2 + 1) + K[i + 1][1] * (3 * u2 - 2 * u3) + h * (m[i] * (u3 - 2 * u2 + u) + m[i + 1] * (u3 - u2)); }; };
// a table of evenly spaced values, read smoothly (Catmull-Rom)
const table = (a, x0, step) => (x) => { const n = a.length - 1, q = Math.min(n - 1e-6, Math.max(0, (x - x0) / step)), i = q | 0, u = q - i, p1 = a[i], p2 = a[i + 1], p0 = i ? a[i - 1] : 2 * p1 - p2, p3 = i < n - 1 ? a[i + 2] : 2 * p2 - p1;
  return p1 + .5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); };

// ---- smooth noise 0..1, the same everywhere and for ever
const h2 = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }

// ---- the long profile, from its slope (rise per metre along the run)
export const CAVE = [598, 728], AIR = [752, 800, 6];
const steep = curve([[-900, .9], [-300, .75], [-130, .5], [-88, 0], [-60, -.28], [-16, -.1], [2, -.05], [16, -.6], [34, -.76], [80, -.66], [130, -.54], [200, -.64], [262, -.48], [330, -.6], [400, -.42], [470, -.5], [540, -.38], [590, -.35], [660, -.37], [715, -.42], [735, -.36], [752, -.28],
  [762, -.75], [775, -.92], [792, -.98], [806, -.95], [842, -.5], [930, -.42], [1000, -.5], [1120, -.4], [1262, -.45], [1400, -.5], [1480, -.42], [1545, -.2], [1592, -.02], [1600, 0], [2080, 0], [2300, .3], [2600, .34], [3200, .1]]);
const FA = [], F0 = -1200, FS = .5; { let y = 0; for (let z = F0; z <= 3200; z += FS) { FA.push(y); y += steep(z + FS / 2) * FS; } const o = FA[-F0 / FS]; for (let i = 0; i < FA.length; i++) FA[i] -= o; }
export const fall = table(FA, F0, FS); // height of the middle of the run
export const mid = (z) => 26 * Math.sin(z * .0105) + 12 * Math.sin(z * .0231 + 1.1) - 12 * Math.sin(1.1);
export const LAKE = [1590, fall(1600)], SHORE = [mid(1590) + 30, 1846, 215, 257];

const WX = Math.sin(-1.15), WZ = Math.cos(-1.15); // the wind of air.js
const T1 = (f) => { const a = []; for (let z = -1200; z <= 3200; z += 4) a.push(f(z)); return table(a, -1200, 4); }, bump = (a, b, c, d, z) => ease(a, b, z) * (1 - ease(c, d, z));
const cave = T1((z) => bump(570, 600, 728, 748, z)), wood = T1((z) => bump(815, 880, 1500, 1580, z)), high = T1((z) => bump(-60, 20, 420, 560, z)), slab = T1((z) => bump(1170, 1270, 1530, 1680, z));
const roll = T1((z) => .8 * bump(20, 70, 380, 430, z) + .35 * bump(400, 440, 560, 590, z) + .6 * bump(850, 910, 1440, 1540, z)); // rolls he feels in his knees
const wl = T1((z) => mix(16 + 14 * noise(z / 62, 3.3), 12, slab(z)) + 90 * bump(1560, 1660, 2100, 2300, z)), wr = T1((z) => 16 + 22 * noise(z / 71, 8.1) + 26 * wood(z) + 125 * bump(1540, 1660, 2100, 2300, z));
const crest = T1((z) => mix(mix(16, 24 + 26 * noise(z / 170, 1.7) + 13 * noise(z / 57, 5.2), ease(-140, 60, z)), 275, slab(z))); // height of the flank on the left
const rim = T1((z) => (1.2 + 12 * ease(.38, .68, noise(z / 58, 21.4)) * ease(10, 90, z)) * (1 - .8 * wood(z)) * (1 - .75 * bump(735, 752, 820, 860, z)) * (1 - .6 * ease(1500, 1620, z)));

export function ground(x, z) {
  const m = mid(z), o = x - m, a = Math.abs(o), cv = cave(z), wd = wood(z), hi = high(z), sl = slab(z);
  let y = fall(z) + roll(z) * Math.sin(z * .128 + .016 * o + 1.1 * Math.sin(z * .019));
  // left: the flank, with spines that run down it and couloirs between them
  let d = -o - wl(z);
  if (d > 0) {
    const H = crest(z), r = d * d / (d + mix(75, 32, sl)) * .72, k = ease(3, 30, r), w = 5 * noise(x / 46, z / 46) + 1.6 * noise(x / 17, z / 17), q = z * .075 + w * .32, s = Math.sin(q), s2 = Math.sin(q * 2.63 + 1.9 + w * .5);
    const sp = ((1 - Math.sqrt(s * s + .012)) * (7 + 6 * noise(z / 90, 4.4)) + (1 - Math.sqrt(s2 * s2 + .02)) * 3.2) * mix(1, .3, sl), top = H + sp * .9 - 4;
    let e = r + sp * k * 1.2 - 2.5 * k; const hg = ease(120, 260, e); if (hg > 0) e += hg * (46 * noise(z / 64, x / 90) + 20 * noise(z / 23 + 5, x / 31) - 33); // the great slope ends in a broken crest
    y += top - Math.sqrt((e - top) * (e - top) + 9) + 9 / (2 * top + 6) - .45 * Math.max(0, e - top - 6);
  }
  // right: the rim with its cornice, steep on this side (lee), gentle on the other, and the long way down to the clouds
  d = o - wr(z);
  if (d > 0) {
    const H = rim(z) * (.75 + .5 * noise(z / 13, 2.2)), D = 17 + 1.1 * H + 26 * wd, u = d / D;
    if (u < 1) y += H * Math.pow(u, 2.4);
    else { const e = d - D, g = e * e / (e + 85) * (.92 - .3 * wd), rb = Math.sin(z * .047 + 3 * noise(x / 60, z / 60)); y += H - .16 * e * (1 - ease(0, 120, e) * .8) - g + ease(30, 200, e) * 14 * (1 - Math.sqrt(rb * rb + .02)); }
  }
  if (cv > 0) y += cv * 1.5 * ease(4, 9, a) * (1 - ease(14, 26, a)); // the groove for the tunnel
  // everything smaller, but his own way stays smooth
  const far = 1 - ease(90, 260, a), k = ease(6.5, 14, a) * (1 - cv);
  if (k > 0) {
    y += k * (2.4 * noise(x / 37, z / 37) - 1.2 + .7 * noise(x / 11, z / 11) - .35);
    if (far > 0) {
      const w = x * WX + z * WZ, c = x * WZ - z * WX, W = hi * far + .3 * (1 - hi) * far * (1 - wd);
      if (W > 0) { // wind lips: long and gentle on the windward side, a steep little face in the lee
        const p = noise(c / 24, w / 48), f = w / 15 + 2.6 * p, s = f - Math.floor(f), A = ease(.35, .75, noise(x / 31 + 9, z / 31)); y += W * k * 1.15 * A * (s < .84 ? Math.pow(s / .84, 1.7) : .5 + .5 * Math.cos((s - .84) / .16 * Math.PI));
      }
      if (wd > 0) { // pillows: snow on buried boulders and stumps
        const X = x / 4.6, Z = z / 4.6, I = Math.floor(X), J = Math.floor(Z); let b = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const r = h2(I + i, J + j), e = X - I - i - .2 - .6 * h2(I + i + 77, J + j), g = Z - J - j - .2 - .6 * h2(I + i, J + j + 77), q = 1 - (e * e + g * g) * (1.5 + 1.6 * r); if (r > .42 && q > 0) { const t = Math.sqrt(q) * q * (.35 + r); b = Math.max(b, t); } }
        y += wd * far * k * b;
      }
    }
  }
  const sm = ease(4.6, 8, a) * hi * far; // sastrugi, sharp little ridges along the wind
  if (sm > 0) { const w = x * WX + z * WZ, c = x * WZ - z * WX, p = noise(c / 1.05 + .5 * noise(c / 3, w / 7), w / 4.4), q = noise(c / 2.3 + 7, w / 8); y += sm * ease(.4, .7, noise(x / 23, z / 23 + 40)) * (.24 * (1 - Math.abs(p * 2 - 1)) * ease(.2, .8, q)); }
  // the chasm he flies over: his side breaks off just behind the lip, the far wall ends where he lands
  if (z > 753 && z < 795) { const n = 3 * noise(x / 9, 5.5) + 1.2 * noise(x / 2.6, 9.5), e0 = 754.2 + n * .6, e1 = 792.6 - n * .9, c = ease(e0, e0 + 5, z) * (1 - ease(e1 - 6, e1, z)); y -= 38 * c * (1 - .25 * noise(x / 21, z / 21)) * (1 - ease(70, 130, a) * .7); }
  // the lake lies in a shallow bowl
  if (z > 1480) { const u = (x - SHORE[0]) / SHORE[2], v = (z - SHORE[1]) / SHORE[3], q = Math.min((Math.sqrt(u * u + v * v) - 1) * 225, Math.max(a - 124, 1602 - z, z - 2080)); if (q < 70) y = q <= 0 ? LAKE[1] : mix(LAKE[1] + .03 * q, Math.max(y, LAKE[1] + .03 * q), ease(0, 70, q)); }
  return y;
}
export const at = (s, off = 0, h = 0) => { const x = mid(s) + off; return [x, ground(x, s) + h, s]; };

// ---- his way down. Speed first (m/s at second t), then the metres from it; the jump runs in slow motion
const pace = curve([[0, .8], [3, .9], [5, 1.6], [7, 4.2], [10, 9.6], [14, 13.2], [20, 13.8], [28, 14.6], [38, 13.2], [46, 11.8], [54, 10.6], [62, 10.2], [66.5, 12], [68.4, 14.4], [70, 13], [71.5, 12.2], [73, 12.8], [74.6, 16], [78, 14.6], [90, 11.8], [104, 12.2], [112, 13], [122, 15.2], [131, 14.6], [137, 10.8], [143, 6.6], [149, 3], [154, .7], [156, .3]]);
const HZ = 60, N = LEN * HZ, S = new Float64Array(N + 1); for (let i = 0; i < N; i++) S[i + 1] = S[i] + pace((i + .5) / HZ) / HZ;
{ const k = [[0, 0], [54, 590], [69.3, AIR[0]], [73.2, AIR[1]], [112, 1262], [132, 1536], [156, 1697]], a = [...S], r = curve(k.map(([t, s]) => [a[t * HZ | 0], s])); for (let i = 0; i <= N; i++) S[i] = r(a[i]); } // so that he is where the acts say
const smoothen = (a, w) => { const n = a.length, b = new Float64Array(n); for (let p = 0; p < 3; p++) { let s = 0; const at = (i) => (i < 0 ? 2 * a[0] - a[-i] : i >= n ? 2 * a[n - 1] - a[2 * n - 2 - i] : a[i]); for (let i = -w; i <= w; i++) s += at(i); for (let i = 0; i < n; i++) { b[i] = s / (2 * w + 1); s += at(i + w + 1) - at(i - w); } for (let i = 0; i < n; i++) a[i] = b[i]; } return a; };
{ const d = S.map((s, i) => s - S[N] * i / N); smoothen(d, 24); for (let i = 0; i <= N; i++) S[i] = d[i] + S[N] * i / N - d[0] * (1 - i / N); }
export const dist = table(S, 0, 1 / HZ);
export const speed = (t) => (dist(Math.min(LEN, t + .05)) - dist(Math.max(0, t - .05))) * 10;
export const when = (s) => { let a = 0, b = LEN; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (dist(m) < s) a = m; else b = m; } return a; };
// carving: metres to the side of the middle. Short rounded turns in the powder, longer ones further down, straight in the cave and in the air
const beat = curve([[-100, .05], [30, .072], [120, .08], [400, .072], [590, .06], [860, .058], [1000, .07], [1262, .062], [1540, .05], [1800, .04]]), PH = []; { let p = 0; for (let z = -100; z <= 2000; z++) { PH.push(p); p += beat(z); } } const phase = table(PH, -100, 1);
export const rhythm = phase; // the turns: he starts one to the right each time this passes an odd multiple of pi, one to the left at an even one
export const sway = (z) => 3.1 * bump(22, 70, 380, 430, z) + 3.9 * bump(385, 440, 545, 600, z) + 4.2 * bump(822, 875, 1230, 1300, z) + 4.6 * bump(1240, 1310, 1500, 1600, z);
export const swing = (z) => sway(z) * Math.sin(phase(z));
const PX = []; for (let z = -100; z <= 2000; z++) PX.push(mid(z) + swing(z)); export const pathX = table(PX, -100, 1);
const Y = new Float64Array(N + 1), FEET = new Float64Array(N + 1);
{ const a = ground(pathX(AIR[0]), AIR[0]), b = ground(pathX(AIR[1]), AIR[1]);
  for (let i = 0; i <= N; i++) { const z = S[i], x = pathX(z), u = (z - AIR[0]) / (AIR[1] - AIR[0]); FEET[i] = Y[i] = u > 0 && u < 1 ? Math.max(ground(x, z), a + (b - a) * u + AIR[2] * 4 * u * (1 - u)) : ground(x, z); }
  smoothen(Y, 9); // his knees even out what the snow does under him
  const land = when(AIR[1]) * HZ; for (let i = 0; i <= N; i++) { const t = (i - land) / HZ; if (t > -.15 && t < 2) Y[i] -= .42 * ease(-.15, .3, t) * (1 - ease(.3, 1.9, t)); const c = when(AIR[0]) * HZ, q = (i - c) / HZ; if (q > -1.6 && q < .5) Y[i] -= .22 * ease(-1.6, -.5, q) * (1 - ease(-.4, .4, q)); }
  smoothen(Y, 9); }
const eyeY = table(Y, 0, 1 / HZ); export const feet = table(FEET, 0, 1 / HZ); // feet(t) = height of the soles of his skis
export function ride(t, V) { t = Math.max(0, Math.min(LEN, t)); const z = dist(t); V[0] = pathX(z); V[1] = eyeY(t) + EYE; V[2] = z; }

// ---- the sun: it goes on where the sunrise of the mountain ended, low to the right, and comes round to the front, so that the jump goes into the light
const SAZ = curve([[0, 72], [14, 70], [36, 64], [54, 50], [58, 48], [66, 15], [76, 14], [92, 48], [112, 56], [132, 46], [156, 24]]), SEL = curve([[0, 5.4], [14, 7.6], [38, 9.6], [56, 10.5], [72, 10.5], [90, 11.5], [112, 10.5], [134, 7], [156, 4.8]]);
const AZ = [], EL = []; for (let i = 0; i <= LEN + 8; i++) { AZ.push(SAZ(Math.min(i, LEN))); EL.push(SEL(Math.min(i, LEN))); } smoothen(AZ, 2); smoothen(EL, 2); const az = table(AZ, 0, 1), el = table(EL, 0, 1);
export const sun = (t, o) => { o[0] = az(t); o[1] = el(t); return o; };
