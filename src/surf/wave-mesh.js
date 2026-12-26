// The whole surface of the sea as one skin: rows along z (fine near the surfer, wide far off), each row a cross-section from the horizon in front, up the face,
// round the lip, over the back and on to the horizon behind. Worked out afresh for every picture, in fill(t).
// Per corner: position, normal, and
//   d0 = (metres along the skin from the trough, up the face counts +;  metres behind the breaking point;  water in front of the eye if it looks straight in;  way of the sunlight through the water to here)
//   d1 = (foam 0..1;  metres from the surfer's wake, measured along the skin;  seconds since he passed;  1 on the face and the lip, 0 elsewhere)
//   d2 = (middle of the tube x, y;  its size;  how much the pattern of the face counts 0..1)
import { BufferGeometry, BufferAttribute, InterleavedBuffer, InterleavedBufferAttribute, DynamicDrawUsage, Sphere } from 'three';
import { sect, rest, other, W1, G, TRAIN, NC, NF, NW, NT, NO, NB, TROUGH, WALL, OUTER, BACK, CORE, ease, n1, torn } from './wave-shape.js';
import { shape, ride, board, at, arcs, speed, T_IN } from './ride.js';
import { SUN } from './sea.js';

const front = [], back = []; // places of the far columns, metres from the big wave: close together near every crest
{ const gap = (u, d) => { let g = 3.2 + d / 90; for (const w of TRAIN) { const q = u - w[0]; g = Math.min(g, .7 + d / 260 + Math.max(0, Math.abs(q - 1) - 6) * .16); } return g; };
  let x = CORE[0]; for (;;) { const g = gap(x, x); x += x > 330 ? g * 1 + (x - 330) * .2 : g; front.push(x); if (x > 9000) break; } front.reverse();
  x = CORE[1]; for (;;) { const g = gap(x, -x); x -= x < -600 ? g + (-600 - x) * .2 : g; back.push(x); if (x < -9000) break; } }
// more columns that go with him while the big wave is far away, so that the water just below him is fine as well
const NEAR = []; for (let i = -30; i <= 30; i++) NEAR.push(Math.sign(i) * (.14 * Math.abs(i) + .0075 * i * i));
const front0 = front.slice(), back0 = back.slice(); for (const o of NEAR) { front.push(CORE[0] + 12 - o); back.push(CORE[1] - 12 - o); }
const place = (cx, x) => { const c = Math.max(CORE[0] + 11.5, x - cx), d = Math.min(CORE[1] - 11.5, x - cx), n = front0.length, m = back0.length; NEAR.forEach((o, i) => { front[n + i] = c + o; back[m + i] = d + o; }); for (let i = 0; i < n; i++) front[i] = front0[i]; for (let i = 0; i < m; i++) back[i] = back0[i]; front.sort((a, b) => b - a); back.sort((a, b) => b - a); };
const FF = front.length, BF = back.length, M = FF + NC + BF, DZ = .15, zs = [];
{ let z = 0, g = DZ; const up = []; while (z < 9000) { if (z > 17) g *= 1.075; z += g; up.push(z); } z = 0; g = DZ; const dn = []; while (z > -9000) { if (z < -14) g *= 1.075; z -= g; dn.push(z); } zs.push(...dn.reverse(), 0, ...up); }
const R = zs.length, STR = 18, el = SUN.elev * Math.PI / 180, az = SUN.azim * Math.PI / 180, SX = Math.sin(az) * Math.cos(el), SY = Math.sin(el), SL = Math.hypot(SX, SY);
export const SIZE = [M, R];

// does a face of the film camera's cube show anything of this ball? (as in film/build.py)
export function inFace(c, x, y, z, r) { x -= c[0]; y -= c[1]; z -= c[2]; const f = 1.04 * (x * c[3] + y * c[4] + z * c[5]) + r * 1.45 + .2; return Math.abs(x * c[6] + y * c[7] + z * c[8]) < f && Math.abs(x * c[9] + y * c[10] + z * c[11]) < f; }
export function createSheet() {
  const V = new Float32Array(M * R * STR), Q = new Float64Array(NC * 2), S = {}, B = [0, 0, 0], E = [0, 0, 0], pos = new Float64Array(M * R * 3), prev = new Int32Array(M), next = new Int32Array(M), poly = new Float64Array(80), LL = new Float64Array(64), LS = new Float64Array(64);
  const ib = new InterleavedBuffer(V, STR); ib.setUsage(DynamicDrawUsage); const geo = [];
  // The net is cut into pieces of 16 rows by about 20 columns, so that the film camera can leave out those a face of its cube does not show (see film/FORMAT.md).
  // Order: the face first, then the outside of the lip, then the sea, each from near to far: what lies behind the first need hardly be painted
  const mid = zs.indexOf(0), parts = []; { const rows = []; for (let r = 0; r < R - 1; r += 16) rows.push([r, Math.min(R - 1, r + 16)]); const d = (q) => Math.max(q[0] - mid, mid - q[1], 0); rows.sort((p, q) => d(p) - d(q));
    for (const [a, b] of [[FF + TROUGH, FF + WALL], [FF + WALL, FF + BACK - 1], [0, FF + TROUGH], [FF + BACK - 1, M - 1]]) for (const [r0, r1] of rows) for (let i = a, n = Math.max(1, Math.round((b - a) / 20)), k = 0; k < n; k++) { const c0 = a + Math.round((b - a) * k / n), c1 = a + Math.round((b - a) * (k + 1) / n); parts.push([r0, r1, c0, c1]); } }
  let count = 0; const at0 = parts.map((p) => { const o = count; count += (p[1] - p[0]) * (p[3] - p[2]) * 6; return o; }), all = new Uint32Array(count), ball = new Float32Array(parts.length * 4);
  parts.forEach(([r0, r1, c0, c1], k) => { let o = at0[k]; for (let j = r0; j < r1; j++) { const r = r0 >= mid ? j : r1 - 1 - (j - r0); for (let i = c0; i < c1; i++) { const p = r * M + i; all[o++] = p; all[o++] = p + 1; all[o++] = p + M; all[o++] = p + M; all[o++] = p + 1; all[o++] = p + M + 1; } } });
  const g = new BufferGeometry(), index = new BufferAttribute(new Uint32Array(all), 1); index.setUsage(DynamicDrawUsage); [['position', 3, 0], ['normal', 3, 3], ['d0', 4, 6], ['d1', 4, 10], ['d2', 4, 14]].forEach(([n, k, o]) => g.setAttribute(n, new InterleavedBufferAttribute(ib, k, o))); g.setIndex(index); g.boundingSphere = new Sphere();
  let whole = true;
  function balls() { parts.forEach(([r0, r1, c0, c1], k) => { let a = 1e9, b = 1e9, c = 1e9, d = -1e9, e = -1e9, f = -1e9; for (let r = r0; r <= r1; r++) for (let i = c0; i <= c1; i++) { const u = (r * M + i) * STR, x = V[u], y = V[u + 1], z = V[u + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z; } k *= 4; ball[k] = (a + d) / 2; ball[k + 1] = (b + e) / 2; ball[k + 2] = (c + f) / 2; ball[k + 3] = Math.hypot(d - a, e - b, f - c) / 2; }); }
  // c = the camera of one face (place, forward, right, up), null = everything
  function face(c) {
    if (!c) { if (!whole) { index.array.set(all); index.clearUpdateRanges(); index.needsUpdate = whole = true; g.setDrawRange(0, count); } return; }
    let n = 0; for (let k = 0; k < parts.length; k++) if (inFace(c, ball[k * 4], ball[k * 4 + 1], ball[k * 4 + 2], ball[k * 4 + 3])) { const a = at0[k], b = k + 1 < parts.length ? at0[k + 1] : count; index.array.set(all.subarray(a, b), n); n += b - a; }
    whole = false; index.clearUpdateRanges(); index.addUpdateRange(0, Math.max(3, n)); index.needsUpdate = true; g.setDrawRange(0, n);
  }

  function fill(t) {
    shape(t, S); S.torn = torn(t); ride(t, E); board(t, B); const z0 = Math.round(E[2] / DZ) * DZ, cx = S.cx, foamT = ease(16, 26, t); let tp = t; place(cx, E[0]);
    for (let r = R - 1; r >= 0; r--) {
      const z = z0 + zs[r]; S.fine = Math.min(1, .5 / Math.max(.15, Math.abs(zs[r]) * .075)); sect(z, S, Q);
      const s = S.bz - z, o = r * M * STR, gx = G.cx + cx, gy = G.cy, gk = G.k, m = G.broken;
      // his track: when did he pass here, and where has the rising water carried it since
      let wa = 1e3, wt = 99; if (t > 19.5 && t < T_IN + 1) { if (z > B[2]) { wt = (B[2] - z) * .11; wa = at(arcs, t); } else { while (tp > 0 && zAt(tp) > z) tp -= .02; wt = t - tp; wa = at(arcs, tp) + Math.min(4 * wt, 2.2 * wt + .5) + 9 * (1 - ease(19.5, 21.5, tp)); } }
      // positions
      let k = o, p = r * M * 3; const put = (x, y) => { V[k] = pos[p] = x; V[k + 1] = pos[p + 1] = y; V[k + 2] = pos[p + 2] = z; k += STR; p += 3; };
      for (let i = 0; i < FF; i++) { const x = front[i] + cx; put(x, rest(x, z, S)); }
      for (let i = 0; i < NC; i++) { const x = Q[i * 2] + cx; put(x, Q[i * 2 + 1] + rest(x, z, S)); }
      for (let i = 0; i < BF; i++) { const x = back[i] + cx; put(x, rest(x, z, S)); }
      // length along the skin, 0 in the trough
      let a = 0; const c0 = FF + TROUGH; V[o + c0 * STR + 6] = 0;
      for (let i = c0 + 1; i < M; i++) { const u = o + i * STR, v = u - STR; a += Math.hypot(V[u] - V[v], V[u + 1] - V[v + 1]); V[u + 6] = a; }
      a = 0; for (let i = c0 - 1; i >= 0; i--) { const u = o + i * STR, v = u + STR; a -= Math.hypot(V[u] - V[v], V[u + 1] - V[v + 1]); V[u + 6] = a; }
      // thickness of the water, and how far the sunlight has come through it: rays from the face to the outside of the lip and the back
      const np = 34; for (let i = 0; i < np; i++) { const q = (OUTER + Math.round(i * (NO + NB - 1) / (np - 1))) * 2; poly[i * 2] = Q[q]; poly[i * 2 + 1] = Q[q + 1]; }
      const cut = (x, y, dx, dy, no) => { let b = no; for (let i = 0; i < np - 1; i++) { const ax = poly[i * 2] - x, ay = poly[i * 2 + 1] - y, ex = poly[i * 2 + 2] - poly[i * 2], ey = poly[i * 2 + 3] - poly[i * 2 + 1], D = dx * ey - dy * ex; if (Math.abs(D) < 1e-9) continue; const q = (ax * ey - ay * ex) / D, w = (ax * dy - ay * dx) / D; if (q > .02 && w >= 0 && w <= 1 && q < b) b = q; } return b; };
      const ST = 3, K = Math.floor((NW - 1) / ST) + 1;
      for (let i = 0; i < K; i++) {
        const j = TROUGH + i * ST, q = j * 2, h = Math.min(j + 1, WALL), g0 = Math.max(j - 1, TROUGH), dx = Q[h * 2] - Q[g0 * 2], dy = Q[h * 2 + 1] - Q[g0 * 2 + 1], l = Math.hypot(dx, dy) || 1;
        LL[i] = Math.min(16, cut(Q[q], Q[q + 1], -dy / l, dx / l, 16)); LS[i] = Math.min(45, cut(Q[q], Q[q + 1], SX / SL, SY / SL, 30) / SL);
      }
      // softened, because a ray that just misses the back would make a hard step
      for (let i = 0; i < NW; i++) { const x = Math.min(K - 1.001, i / ST); let p1 = 0, p2 = 0, w = 0; const f = x - (x | 0), rr = Math.min(3, x | 0, K - 2 - (x | 0)); for (let j = -rr; j <= rr + 1; j++) { const e = 1 - Math.abs(j - f) / (rr + 1.001); if (e <= 0) continue; p1 += LL[(x | 0) + j] * e; p2 += LS[(x | 0) + j] * e; w += e; } const u = o + (FF + TROUGH + i) * STR; V[u + 8] = p1 / w; V[u + 9] = p2 / w; }
      // foam and the rest
      const over = ease(-7, 1, s), hit = ease(S.open - 2.5, S.open + 1, s); lace = foamT * (.33 + .20 * n1(z / 23) + .10 * n1(z / 7)); const tipA = V[o + (FF + WALL) * STR + 6], trail = ease(3, S.open + 14, s) * Math.exp(-Math.max(0, s) / 95); land = Math.max(3, Q[WALL * 2] - Q[TROUGH * 2]); wide = Math.max(6, land + 2) + 5 * m + 9 * (1 - Math.exp(-Math.max(0, s - S.open) / 30));
      for (let i = 0; i < M; i++) {
        const u = o + i * STR, c = i - FF, X = V[u] - cx; V[u + 7] = s; let f = 0, part = 0, L = 16, Ls = 0;
        if (c >= TROUGH && c <= WALL) { part = 1; L = V[u + 8]; Ls = V[u + 9]; const e = tipA - V[u + 6]; f = lace + .75 * over * Math.exp(-e / .5) + .25 * over * Math.exp(-e / 2.2) + S.torn * ease(-15, -2, s) * (.45 * Math.exp(-e / (.45 + .35 * n1(z * 1.1 + 60))) + .30 * Math.exp(-e / 1.6)); f += (1 - f) * ease(.0, .7, m); }
        else if (c > WALL && c < BACK) { part = 2; const e = V[u + 6] - tipA; L = .12 + e * .11; f = .10 + .7 * over * Math.exp(-e / .7) + .5 * hit; f += (.96 - f) * ease(0, .6, m); }
        else if (c >= 0 && c < TROUGH) f = carpet(u, z, s, m);
        else if (c >= BACK && c < NC) { f = trail * .9; L = 3; }
        else { const j = near(X); if (j >= 0) { const w = X - TRAIN[j][0], q = other(j, z, S), b = W1[1]; f = w > -3 ? ease(16 - 8 * b, 1, w) * b : b * .75 * Math.exp((w + 3) / 26) * Math.exp(-Math.max(0, q) / 90); f = Math.max(f, .5 * ease(-26, -2, q) * Math.exp(-w * w / 1.2)); } if (c < 0) f = Math.max(f, carpet(u, z, s, m) * ease(190, 60, X)); else f = Math.max(f, trail * .55 * Math.exp((X + 46) / 60)); }
        V[u + 8] = L; V[u + 9] = Ls; V[u + 10] = Math.min(1, f); V[u + 11] = V[u + 6] - wa; V[u + 12] = wt; V[u + 13] = part == 1 ? ease(0, 3, V[u + 6]) : part == 2 ? 1 - ease(.3, .95, (c - WALL) / (BACK - WALL)) : 0; V[u + 14] = gx; V[u + 15] = gy; V[u + 16] = gk; V[u + 17] = part == 1 ? ease(.3, 2.8, V[u + 6]) : part == 2 ? 1 - ease(.25, .95, (c - WALL) / (BACK - WALL)) : 0;
      }
    }
    // normals from the neighbours; where the crest is only one point wide, the next different points are used
    for (let r = 0; r < R; r++) {
      const a = Math.max(0, r - 1) * M * 3, b = Math.min(R - 1, r + 1) * M * 3, c = r * M * 3, o = r * M * STR; let q = 0;
      for (let i = 0; i < M; i++) { if (i && Math.abs(pos[c + i * 3] - pos[c + q * 3]) + Math.abs(pos[c + i * 3 + 1] - pos[c + q * 3 + 1]) > .012) { prev[i] = i - 1; q = i; } else prev[i] = i ? prev[i - 1] : 0; }
      q = M - 1; for (let i = M - 1; i >= 0; i--) { if (i < M - 1 && Math.abs(pos[c + i * 3] - pos[c + q * 3]) + Math.abs(pos[c + i * 3 + 1] - pos[c + q * 3 + 1]) > .012) { next[i] = i + 1; q = i; } else next[i] = i < M - 1 ? next[i + 1] : M - 1; }
      for (let i = 0; i < M; i++) {
        const g0 = c + prev[i] * 3, h = c + next[i] * 3, ax = pos[h] - pos[g0], ay = pos[h + 1] - pos[g0 + 1], j = i * 3, bx = pos[b + j] - pos[a + j], by = pos[b + j + 1] - pos[a + j + 1], bz = pos[b + j + 2] - pos[a + j + 2];
        let nx = ay * bz, ny = -ax * bz, nz = ax * by - ay * bx; const l = 1 / (Math.hypot(nx, ny, nz) || 1); const u = o + i * STR; V[u + 3] = nx * l; V[u + 4] = ny * l; V[u + 5] = nz * l;
      }
    }
    ib.needsUpdate = true; if (globalThis.filmParts) { balls(); globalThis.filmParts.add(me); }
  }
  const me = { face };
  // where the lip has struck, foam spreads towards the shore: the longer ago the further, in torn fingers that belong to the water (noise by world place)
  let lace = 0, land = 0, wide = 0;
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => n1((a * 37 + b * 101) & 1023), a = h(i, j), b = h(i, j + 1); return a + (h(i + 1, j) - a) * u + (b + (h(i + 1, j + 1) - b) * u - a - (h(i + 1, j) - a) * u) * v; };
  function carpet(u, z, s, m) {
    const e = -V[u + 6], xw = V[u] + S.world; if (e > 70) return lace; const n = (n2(xw / 6.5, z / 4.1) + .6 * n2(xw / 2.9 + 9, z / 1.9) + .3 * n2(xw / 1.3, z / 1.1 + 5)) / .95 - 1;
    const q = s - S.open + 3.5 - .55 * Math.max(0, Math.abs(e - land) - 2) + 4.5 * n, on = ease(-3, 5, q), f = lace * (1 + .35 * n * ease(70, 40, e)) + .42 * ease(-13, 2, q) * (1 - lace) * ease(48, 14, e);
    return f + Math.max(0, .93 - .22 * ease(4, 34, s - S.open) - .22 * Math.max(0, -n) - f) * on * Math.exp(-Math.max(0, e - wide + 5 * n) / 6) * (ease(.3, 3.2, e) * (1 - m) + m) * (.8 + .2 * m);
  }
  const near = (X) => { for (let j = 0; j < TRAIN.length; j++) { const u = X - TRAIN[j][0]; if (u < 34 && u > -70) return j; } return -1; };
  const zAt = (q) => { ride(q, E); return E[2]; };
  return { geo: g, fill, S };
}
