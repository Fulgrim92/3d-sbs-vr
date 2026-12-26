// The shape of the big wave: one cross-section of the water for every place along the crest, as a line of NC points that starts on the flat sea in front of
// the wave, dips into the trough, climbs the hollow face, runs along the inside of the falling lip to its tip, comes back over the top and goes down the back.
//   sect(z, S, O)    fills O with NC pairs (ξ, y); ξ = metres from the crest line, + towards the shore. S = moment from ride.js shape()
//   rest(x, z, S)    height of all the other water there: long low swell and the other waves of the set (x in the frame)
// What decides the shape is s = S.bz - z, how far the breaking point has already run past this place. s < 0: green shoulder, getting steeper and hollow.
// 0 .. open: the lip shoots forward and falls. Then a closed tube, which narrows and collapses into a rolling bore of whitewater.
// The hollow of plunging breakers is close to an ellipse with axes about 1 : 1.4 to 1 : 1.7 that leans forward (Longuet-Higgins 1982, New 1983, read as summaries);
// the lip is thrown at about the speed of the wave and falls freely. At 9 m/s along the crest and 5 m of fall it lands some 9 m behind the breaking point.
export const CORE = [30, -46], NF = 34, NW = 124, NT = 6, NO = 46, NB = 50, NC = NF + NW + NT + NO + NB, TROUGH = NF, WALL = NF + NW - 1, OUTER = NF + NW + NT, BACK = OUTER + NO;
// the other waves of the set: metres from the big one, height of the crest, how far their breaking point runs ahead (+) of the big one's
export const TRAIN = [[285, .8, 60], [190, 1.0, 45], [96, 1.5, -46], [-108, 3.6, -70], [-214, 3.1, 120], [-318, 3.9, -40], [-430, 3.0, 30], [-560, 2.6, -90]];
const A = 3.0, B = 2.25, PH = 38 * Math.PI / 180, c1 = Math.cos(PH), s1 = Math.sin(PH), R = Math.PI / 180, AB = Math.atan2(B * c1, A * s1), HB = Math.hypot(A * s1, B * c1);
export const TUBE = [A, B, PH, 200, 172]; // for the shaders: axes, lean, where the lip starts and how far round it goes (degrees)
export const ease = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const sech2 = (x) => { const c = Math.exp(x), q = 2 / (c + 1 / c); return q * q; };
const T = new Float32Array(1024); { let a = 7; for (let i = 0; i < 1024; i++) { a = Math.imul(a, 1103515245) + 12345 | 0; T[i] = ((a >>> 8) & 65535) / 32768 - 1; } }
export const n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = T[i & 1023]; return a + (T[(i + 1) & 1023] - a) * u; };
// how far round the lip has come (degrees), s metres behind the breaking point
export const tipAt = (s, open) => { const u = s / open; return u < 0 ? 200 + 26 * Math.max(-1, s / 14) : 200 + 172 * (u > .9 ? 1 - .1 * Math.exp((.9 - u) / .1) : u); };
// While the lip rises over his head and before the tube closes its edge stands against the sky, straight ahead and up: there it is torn into fingers with notches between them,
// each a little different, and white. 0 .. 1 by the clock; exactly 0 before 48 s and after 64 s
export const torn = (t) => ease(48, 51.2, t) * (1 - ease(60, 64, t));
export const finger = (z) => { const a = n1(z * .52 + 71), b = n1(z * 1.31 + 23), c = n1(z * 2.9 + 5); return 7 * a + 6 * b + 3 * c - 13 * Math.max(0, Math.abs(n1(z * .83 + 311)) - .45); }; // degrees round the tube, 1 = some 5 cm
export const G = { cx: 0, cy: 0, k: 1, tip: 200, broken: 0, steep: 0, s2: 0 }; // what the last cross-section was made of
export function sect(z, S, O) {
  const s = S.bz - z, open = S.open, s2 = s < open ? s : open + (s - open) / S.long, t = S.t;
  const m = ease(open + 7, open + 25, s2), st = ease(-50, -2, s), k = Math.pow(st, 1.5);
  // size of the tube: breathes, narrows far behind, closes at the end
  const kap = (1 + .035 * Math.sin(z * .12 + t * .2) + .025 * Math.sin(z * .27 - t * .3)) * (1 - .55 * ease(open + 3, open + 20, s2)) * (1 - .56 * S.shut);
  const cx = .1 + (1 - kap) * 1.5, cy = -.95 + HB * kap + (1 - kap) * .3, over = ease(-2, 5, s);
  const tip = tipAt(s, open) + over * (4.5 * n1(z * .55 + 9) + (S.fine || 1) * (3 * n1(z * 1.7) + 1.6 * n1(z * 4.3 + 40))) * (1 - .6 * ease(.7, 1, s / open)) + (S.torn || 0) * (S.fine || 1) * ease(-14, -1, s) * finger(z), ta = tip * R, a0 = AB;
  G.cx = cx; G.cy = cy; G.k = kap; G.tip = tip; G.broken = m; G.steep = k; G.s2 = s2;
  const Ac = 3.75 + .25 * n1(z / 47 + 3), hb = .5 + 2.5 * Math.exp(-Math.max(0, s2 - 24) / 60), bz = Math.sin(z * .6 + 2 * n1(z * .3)) * .4; // height of the swell, and of the bore
  let p = 0; const px = (al) => cx + kap * (A * Math.cos(al) * c1 - B * Math.sin(al) * s1 + .95 * ease(285 * R, 372 * R, al)), py = (al) => cy - kap * (A * Math.cos(al) * s1 + B * Math.sin(al) * c1);
  // the wall, from the trough to the tip
  const o = NF * 2;
  for (let i = 0; i < NW; i++) {
    const q = i / (NW - 1), al = a0 + (ta - a0) * q; let x = px(al), y = py(al);
    if (k < 1) { const X = 9 - 12.4 * Math.pow(q, .92), Y = Ac * sech2((X + 3.4) / 7.5) - .85 * Math.exp(-((X - 9) ** 2) / 70); x = X + (x - X) * k; y = Y + (y - Y) * k; }
    if (m > 0) { const X = 4.8 + bz - 5.6 * q * q, Y = -.45 + (hb + .45) * Math.pow(Math.sin(q * 1.5708), .8); x += (X - x) * m; y += (Y - y) * m; }
    O[o + i * 2] = x; O[o + i * 2 + 1] = y;
  }
  // the sea in front, down to the trough
  const xt = O[o], yt = O[o + 1];
  for (let i = 0; i < NF; i++) { const q = 1 - i / NF, x = xt + (CORE[0] - xt) * Math.pow(q, 1.5), u = (x - xt) / 9; O[p++] = x; O[p++] = yt * sech2(u) * (1 - q * q * q * q); }
  // round the tip, and back over the top of the lip; it is thin where it was thrown first
  const e = O.length > 0 ? (NF + NW) * 2 : 0, top = 224 * R, ac = Math.min(ta, top), T0 = .10 * kap, tk = (al) => T0 + .55 * kap * Math.pow(Math.max(0, (ta - al) / (170 * R)), 1.25), one = 1 - m;
  const nx = (al) => { const h = .01, a = px(al + h) - px(al - h), b = py(al + h) - py(al - h), l = 1 / Math.hypot(a, b); NX = -b * l; NY = a * l; };
  const ix = O[o + NW * 2 - 2], iy = O[o + NW * 2 - 1]; nx(ta); const d0 = tk(ta) * k * one, tx = NY, ty = -NX; // tangent at the tip points on along the lip
  for (let i = 0; i < NT; i++) { const w = (i + 1) / (NT + 1) * Math.PI, a = (1 - Math.cos(w)) * .5 * d0, b = Math.sin(w) * .5 * d0; O[e + i * 2] = ix + NX * a + tx * b; O[e + i * 2 + 1] = iy + NY * a + ty * b; }
  const g = e + NT * 2, h = k * one; let hx = 0, hy = 0;
  for (let i = 0; i < NO; i++) { const al = ta + (ac - ta) * i / (NO - 1); nx(al); const d = tk(al) * (1 - .0 * m), x = px(al) + NX * d, y = py(al) + NY * d; hx = O[g + i * 2] = ix + (x - ix) * h; hy = O[g + i * 2 + 1] = iy + (y - iy) * h; }
  // down the back
  const f = g + NO * 2, w = 12 + 5 * m - 1.5 * k;
  for (let i = 0; i < NB; i++) { const q = (i + 1) / NB, x = hx + (CORE[1] - hx) * Math.pow(q, 1.55), u = (hx - x) / w; O[f + i * 2] = x; O[f + i * 2 + 1] = (hy * sech2(u) - .28 * u * u * Math.exp(-u * u * .7)) * (1 - q ** 8); }
  return O;
}
let NX = 0, NY = 1;
// one of the other waves: height at u metres from its crest; s as above. W = [height, how broken 0..1] of the last call
export const W1 = [0, 0];
export function other(j, z, S) { const w = TRAIN[j], s = S.bz + w[2] - z + 14 * n1(z / 60 + j * 31), b = ease(-4, 30, s), a = w[1] * (1 + .20 * n1(z / 88 + j * 17.3) + .10 * n1(z / 31 + j * 5.1)) * (1 + .12 * ease(-50, 0, s)); W1[0] = a * (1 - (.45 + .25 * ease(40, 260, s)) * b); W1[1] = b; return s; }
export function rest(x, z, S) {
  const X = x + S.world, t = S.t, far = 1 / (1 + (x * x + (z - S.bz) ** 2) / 90000), beach = 1 - ease(880, 1010, X); let y = 0;
  for (let j = 0; j < TRAIN.length; j++) { const u = x - S.cx - TRAIN[j][0]; if (u > 34 || u < -46) continue; const s = other(j, z, S), b = W1[1], st = ease(-60, 0, s), w = u > 0 ? 7.5 - 2.6 * st - 2.2 * b : 11; y += W1[0] * (sech2(u / w) - (u > 0 ? .16 * Math.exp(-((u - 13) ** 2) / 60) : .1 * Math.exp(-((u + 24) ** 2) / 120))) * (1 - ease(30, 34, u)) * (1 - ease(-42, -46, u)); }
  // low cross swell: 46, 31 and 21 m long, each at its own speed
  y += far * (.07 * Math.sin(X * .098 + z * .096 - 1.16 * t) + .05 * Math.sin(X * .187 - z * .083 - 1.42 * t + 2) + .035 * Math.sin(X * .21 + z * .213 - 1.71 * t + 4));
  return y * beach;
}
