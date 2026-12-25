// The Salmon Run: the shape of the land and of the water. One unit = one metre, y up, sea level y = 0, +z = up the inlet and up the river, +x = right.
// See ride.js for what the names mean; everything here is exported from there as well.
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
export const ease = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// monotone cubic through [x, y] keys, straight on beyond the ends
export const curve = (K) => { const n = K.length, X = Float64Array.from(K, (k) => k[0]), Y = Float64Array.from(K, (k) => k[1]), m = Float64Array.from(K, (_, i) => { const d = (j) => (Y[j + 1] - Y[j]) / (X[j + 1] - X[j]); if (!i) return d(0); if (i == n - 1) return d(n - 2); const a = d(i - 1), b = d(i); return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  return (x) => { if (x <= X[0]) return Y[0] + (x - X[0]) * m[0]; if (x >= X[n - 1]) return Y[n - 1] + (x - X[n - 1]) * m[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return Y[i] * (2 * u3 - 3 * u2 + 1) + Y[i + 1] * (3 * u2 - 2 * u3) + h * (m[i] * (u3 - 2 * u2 + u) + m[i + 1] * (u3 - u2)); }; };
// ---- smooth value noise, -1..1
const T = new Float32Array(512), P = new Uint8Array(1024); { let a = 90210; const R = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; const p = []; for (let i = 0; i < 256; i++) p.push(i); for (let i = 255; i > 0; i--) { const j = R() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 1024; i++) P[i] = p[i & 255]; for (let i = 0; i < 512; i++) T[i] = R() * 2 - 1; }
export function vn2(x, z) { const i = Math.floor(x), k = Math.floor(z); x -= i; z -= k; const u = x * x * (3 - 2 * x), w = z * z * (3 - 2 * z), a = P[i & 255], b = P[i + 1 & 255], K = k & 255; const p = T[P[a + K]], q = T[P[b + K]], r = T[P[a + K + 1]], s = T[P[b + K + 1]]; return (p + (q - p) * u) * (1 - w) + (r + (s - r) * u) * w; }
export const fb = (x, z, n) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * vn2(x, z); const t = x * 1.62 + z * 1.18 + 7.3; z = z * 1.62 - x * 1.18 + 3.1; x = t; a *= .5; } return s; };
const ridge = (x, z, n) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { const v = 1 - Math.abs(vn2(x, z)); s += a * v * v; const t = x * 1.6 + z * 1.2 + 5.2; z = z * 1.6 - x * 1.2 + 1.7; x = t; a *= .5; } return s; };

export const mid = curve([[-6000, -2600], [-2600, -420], [-1500, -40], [-400, 0], [60, 0], [118, -3], [165, 3.5], [196, -4], [221, 0], [244, 1.5], [264, 3], [300, 14], [400, 48], [6000, 2090]]);
// ---- the water
export const LOW = 1.1, HIGH = 4;
export const lip = (x) => 230 + .8 * Math.sin(x * .42 + .6) + .4 * Math.sin(x * 1.13 + 2) - 1.4 * ease(6, 13, x) + 1.1 * ease(-5, -12, x);
// flat footholds on the edge of the fall, for bears: x, y (rock under a hand's breadth of water), z, radius
export const LIP = [-9.2, -5.3, 5.2, 9.1].map((x) => [x, HIGH - .16, lip(x) + .75, 1.05]);
export const flow = (x) => { let f = .62 + .30 * Math.sin(x * .74 + 1.9) + .22 * Math.sin(x * 1.71 + .4); for (const l of LIP) f *= 1 - .8 * ease(1.5, .5, Math.abs(x - l[0])); return cl(f, .04, 1) * ease(-13.6, -11.8, x) * ease(14, 12.2, x); };
const lowAt = (z) => LOW * ease(148, 224, z), highAt = (z) => HIGH + .05 * ease(230, 238, z) + 1.1 * ease(264, 330, z) + Math.max(0, z - 330) * .012;
export const water = (x, z) => (z < lip(x) ? lowAt(z) : highAt(z));
// how high small waves go there, and the height with them: a sea breathing in its sleep, a river that ripples. light.js has the same in GLSL (waves())
export const swell = (z) => .045 * ease(150, 125, z) + .010 * ease(140, 160, z);
export function surface(x, z, t) { const a = swell(z); return water(x, z) + a * (.5 * Math.sin(z * .21 + x * .07 - t * .9) + .32 * Math.sin(x * .33 - z * .17 + t * 1.13 + 1) + .18 * Math.sin(x * .55 + z * .62 - t * 1.7 + 2.3)); }
const WL = curve([[-6000, 520], [-1500, 330], [-300, 230], [40, 178], [92, 150], [118, 86], [140, 34], [156, 15.5], [172, 13.4], [206, 11.2], [222, 13.5], [236, 13], [250, 12], [268, 9.5], [330, 8], [6000, 8]]), WR = curve([[-6000, 420], [-1500, 300], [-300, 190], [40, 140], [92, 128], [120, 70], [141, 30], [157, 14.5], [172, 11.4], [206, 13.4], [222, 13.8], [236, 13], [250, 12.4], [268, 9], [330, 8], [6000, 8]]);
export const wide = (z, side) => (side < 0 ? WL : WR)(z) + (z < 140 ? (9 * vn2(z * .03, side * 7) + 3 * vn2(z * .11, side * 3)) * ease(140, 100, z) : 0);
export const BARS = [[142, 160, -1, 11, 27, .5], [140, 157, 1, 12, 24, .45], [160, 186, -1, 6.8, 14, .4], [186, 210, 1, 6.4, 14.5, .42], [238, 256, -1, 7.6, 13, .35]];

// ---- the land
const DEEP = curve([[-6000, 60], [-140, 42], [-70, 12.5], [-20, 10.4], [16, 10.2], [34, 15], [52, 24], [70, 32], [92, 32], [114, 22], [127, 12.5], [138, 4], [150, 1.1], [166, .72], [184, .82], [200, .66], [213, .9], [224, 1.9], [229.9, 1.7]]), POOL = curve([[230, .24], [233, .42], [238, .9], [246, 1.12], [254, .95], [266, .6], [330, .45]]);
const FLOOR = curve([[-6000, 30], [100, 18], [140, 30], [170, 62], [230, 74], [330, 90], [600, 130], [6000, 420]]); // the flat land beside the water, metres
const TOPL = curve([[-6000, 760], [-3000, 980], [-1500, 1220], [-600, 930], [0, 1180], [500, 1010], [1100, 1290], [2200, 1010], [4200, 1120], [6000, 900]]), TOPR = curve([[-6000, 700], [-3600, 1060], [-1900, 900], [-900, 1240], [-200, 960], [300, 1130], [900, 840], [1500, 700], [2600, 900], [4000, 760], [6000, 1000]]);
export function ground(x, z) {
  const m = mid(z), o = x - m, side = o < 0 ? -1 : 1, a = Math.abs(o), w = wide(z, side), top = water(x, z), river = ease(120, 165, z);
  if (a < w) { // the bed
    const u = a / w, L = lip(x), above = z > L; const d = above ? POOL(z) : DEEP(Math.min(z, 229.9)), p = z < 120 ? 2 + 4 * ease(80, 60, z) * ease(-90, -40, z) : 2.6 + ease(212, 224, z);
    let h = top - d * (1 - Math.pow(u, p)) + .02;
    if (z < 135) { const sea = ease(135, 112, z), reef = ease(-110, -50, z) * ease(44, 22, z) * ease(100, 60, a); h += sea * ((1.5 * fb(x * .11, z * .11, 4) + 2.4 * Math.max(0, vn2(x * .045 + 3, z * .05 + 8)) + 1.2 * Math.max(0, vn2(x * .16, z * .13 + 20))) * reef * ease(0, 5, a) + (1 - reef) * 2 * fb(x * .05, z * .05, 3) * ease(1, .8, u)); if (reef > 0) h = Math.min(h, top - 7.2 * reef - 13 * (1 - reef)); }
    else h += (.13 * fb(x * .35, z * .35, 3) + .05 * vn2(x * 1.3, z * 1.1)) * Math.min(1, 3 * (1 - u)) * (above ? .6 : 1);
    if (z > 125) for (const b of BARS) { if (b[2] != side || z < b[0] - 9 || z > b[1] + 9) continue; const e = ease(b[0] - 9, b[0] + 3, z) * ease(b[1] + 9, b[1] - 3, z), k = ease(b[3] - 2.4, b[3] + 2, a) * e; h += (top + b[5] * (.65 + .35 * ease(b[3], b[4], a)) + .06 * vn2(x * .5, z * .4) - h) * k; }
    if (z > 200 && z < 236) {
      if (!above && z > L - 1.1) { const f = ease(L - 1.1, L - .1, z); h += (HIGH - .24 - h) * f * f; } // the edge of the fall: the bed drops within a metre
      for (const l of LIP) { const k = ease(l[3] * 1.5, l[3] * .9, Math.hypot(x - l[0], z - l[2])); h += (l[1] - h) * k; } }
    return h;
  }
  // dry land: a bank, the flat forest floor, then the walls of the fjord
  const s = a - w, F = Math.max(8, FLOOR(z) - (z > 120 ? w * .6 : 0)), bank = z > 135 ? .95 * ease(0, 2.6, s) + .5 * ease(2, 12, s) : 0;
  let up = top; if (z > 205 && z < 262) { if (z < lip(x)) up += (HIGH + .1 - top) * ease(-1, 9, s) * ease(212 - s * .25, 226 - s * .1, z); } // the rock step runs on into the forest
  let h = up + bank + s * .035 * river + .02 + (.45 * fb(x * .16, z * .16, 3) + 1.6 * river * fb(x * .035, z * .035, 2)) * ease(0, 6, s) + (z < 135 ? s * .30 * (1 - river) * ease(0, 14, s) + .8 * fb(x * .3, z * .3, 3) * ease(0, 3, s) * (1 - river) : 0);
  const q = s - F; if (q > -30) {
    const r = Math.max(0, q), H = (side < 0 ? TOPL : TOPR)(z) * (1 + .22 * vn2(z * .0016, side * 5.5) + .10 * vn2(z * .0061, side * 9.1));
    // spurs and ravines run down the walls; cliffs stand between shelves
    const g = ridge(z * .0042 + side * 3.3, r * .0011 + 2.2 * side, 5), g2 = fb(x * .013, z * .013, 5), n = fb(x * .05 + 9, z * .05, 3); let v = r * 1.12 + 16 * (Math.sqrt(1 + (q / 30 + 1) ** 2) - 1) * ease(-30, 40, q); v += (g - .62) * Math.min(1.1 * r, 420) + g2 * Math.min(r * .5, 95) + n * Math.min(r * .22, 16);
    v = Math.max(v, r * .32); const over = v / H; v = H * (over < .55 ? over : .55 + .62 * (1 - Math.exp(-(over - .55) / .62))); // the crests round off
    v += Math.max(0, over - .55) * 260 * (ridge(x * .0031, z * .0031, 5) - .55);
    h += Math.max(0, v); }
  return h;
}
