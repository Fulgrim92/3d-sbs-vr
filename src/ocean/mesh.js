// Ocean modelling kit: closed bodies, fins, tubes, branches, shells, rocks and ground as plain JS "parts", merged into one
// compact BufferGeometry. Everything is in real metres in the animal's own frame: nose +z, back +y, right side +x.
//
// A part = { p: [xyz...], q: [4 per vertex], i: [triangles], c?: [rgba 0..1 per vertex], n?: normals }. q becomes the `part` attribute:
//   part.x  along the body, 0 nose .. 1 tail (for tubes and branches: 0 root .. 1 tip)
//   part.y  bodies: -1 belly .. 1 back; fins: 0 leading .. 1 trailing edge (use it for fin rays); tubes: height round the section
//   part.z  part id: in GLSL partId(part) gives the integer back (0..255)
//   part.w  flexibility 0..1: how far a fin or tip trails behind the body; for fins it also runs base (0) to tip
// Usage:
//   const body = loft({ len: .3, keys: [[s, halfWidth, top, bottom, squareness], ...], seg: [40, 20], nose: .04, tail: .02, id: 0 });
//   const tail = fin({ lead: [[x,y,z],...], trail: [[x,y,z],...], thick: .002, seg: [8, 6], len: .3, id: 1, flex: 1 });
//   const geo = merge([body, tail, mirror(pectoral)]);          // normals are made here unless a part brings its own
// LOD: call your own builder with a detail factor k and use seg: [n(40, k), n(20, k)].
// Grooves, ridges, eye sockets: disp(s, a, x, y, z) returns metres to push out along the surface (a = angle, 0 right, pi/2 back).
import { BufferGeometry, BufferAttribute, Sphere } from 'three';

export const n = (count, k, least = 3) => Math.max(least, Math.round(count * k));
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// smooth curve through key rows [t, a, b, ...] that never overshoots (Fritsch and Carlson slopes); f(t, out) fills out
export function curve(keys) {
  const N = keys.length, m = keys[0].length - 1, sl = [];
  for (let c = 0; c < m; c++) {
    const d = [], s = [];
    for (let i = 0; i < N - 1; i++) d.push((keys[i + 1][c + 1] - keys[i][c + 1]) / Math.max(keys[i + 1][0] - keys[i][0], 1e-9));
    for (let i = 0; i < N; i++) {
      if (i == 0) s.push(d[0]); else if (i == N - 1) s.push(d[N - 2]);
      else if (d[i - 1] * d[i] <= 0) s.push(0);
      else { const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; s.push((w1 + w2) / (w1 / d[i - 1] + w2 / d[i])); }
    }
    sl.push(s);
  }
  return (t, out = []) => {
    t = cl(t, keys[0][0], keys[N - 1][0]); let i = 0; while (i < N - 2 && t > keys[i + 1][0]) i++;
    const h = Math.max(keys[i + 1][0] - keys[i][0], 1e-9), x = (t - keys[i][0]) / h, x2 = x * x, x3 = x2 * x;
    for (let c = 0; c < m; c++) out[c] = (2 * x3 - 3 * x2 + 1) * keys[i][c + 1] + (x3 - 2 * x2 + x) * h * sl[c][i] + (3 * x2 - 2 * x3) * keys[i + 1][c + 1] + (x3 - x2) * h * sl[c][i + 1];
    return out;
  };
}
// smooth 3D path through points (centripetal-ish Catmull-Rom); extra columns such as a radius are carried along
export function path(pts) {
  if (typeof pts == 'function') return pts;
  const N = pts.length - 1, m = pts[0].length;
  return (t, out = []) => {
    const u = cl(t, 0, 1) * N, i = Math.min(N - 1, Math.floor(u)), x = u - i, a = pts[i], b = pts[i + 1];
    for (let c = 0; c < m; c++) {
      const s0 = i > 0 ? (b[c] - pts[i - 1][c]) / 2 : b[c] - a[c], s1 = i < N - 1 ? (pts[i + 2][c] - a[c]) / 2 : b[c] - a[c], x2 = x * x, x3 = x2 * x;
      out[c] = (2 * x3 - 3 * x2 + 1) * a[c] + (x3 - 2 * x2 + x) * s0 + (3 * x2 - 2 * x3) * b[c] + (x3 - x2) * s1;
    }
    return out;
  };
}

// a sheet of (nu + 1) rows; closed = the last column joins the first. f(u, v) -> [x, y, z, partx, party, flex]
export function sheet(nu, nv, closed, f, id = 0) {
  const p = [], q = [], i = [], w = closed ? nv : nv + 1;
  for (let a = 0; a <= nu; a++) for (let b = 0; b < w; b++) { const r = f(a / nu, b / nv, a, b); p.push(r[0], r[1], r[2]); q.push(r[3] || 0, r[4] || 0, id, r[5] || 0); }
  for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const c = (b + 1) % w, k = a * w, l = k + w; if ((a + b) & 1) i.push(k + b, l + b, k + c, k + c, l + b, l + c); else i.push(k + b, l + b, l + c, k + b, l + c, k + c); }
  return { p, q, i };
}

const se = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e);
// closed body. keys: [s 0 nose..1 tail, half width, top y, bottom y, squareness (2 ellipse, 3 boxy, 1.4 keeled), widest height 0..1 (default .5)]
// from, to: stretch of the animal this body covers (to = .82 when the tail fin takes the rest); keys always use s of the whole animal.
// nose, tail: rounded cap lengths as a fraction of this body; crowd > 0 packs rings towards the head
export function loft({ len, keys, seg = [40, 20], nose = .03, tail = .02, id = 0, flex = 0, crowd = 0, from = 0, to = 1, disp, spine }) {
  const f = curve(keys.map((k) => [k[0], k[1], k[2], k[3], k[4] ?? 2, k[5] ?? .5])), k = [], [ns, na] = seg;
  const row = (t) => { const c = .5 - .5 * Math.cos(Math.PI * t); let s = t * .45 + c * .55; if (crowd) s = Math.pow(s, 1 + crowd); return s; };
  const part = sheet(ns, na, true, (u, v) => {
    const s = row(u), z = from + (to - from) * s, a = v * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a); f(z, k);
    let cap = 1; if (s < nose) cap = Math.sqrt(Math.max(0, 1 - (1 - s / nose) ** 2)); if (s > 1 - tail) cap = Math.min(cap, Math.sqrt(Math.max(0, 1 - (1 - (1 - s) / tail) ** 2)));
    const e = 2 / k[3], mid = k[2] + (k[1] - k[2]) * k[4], h = sa > 0 ? k[1] - mid : mid - k[2];
    return [k[0] * cap * se(ca, e), mid + h * cap * se(sa, e), (.5 - z) * len, z, sa, flex];
  }, id);
  if (disp) push(part, (x, y, z, o, q0, q1) => { const s = q0; return disp(s, Math.atan2(q1, x === 0 ? 1e-9 : Math.sign(x) * Math.sqrt(Math.max(0, 1 - q1 * q1))), x, y, z); });
  if (spine) for (let v = 0; v < part.p.length; v += 3) { const d = spine(part.q[v / 3 * 4]); part.p[v] += d[0] || 0; part.p[v + 1] += d[1] || 0; }
  return part;
}
// move every vertex along its normal by fn(x, y, z, index, part.x, part.y) metres
export function push(part, fn) {
  const N = normals(part), P = part.p, d = [];
  for (let v = 0, k = 0; v < P.length; v += 3, k += 4) d.push(fn(P[v], P[v + 1], P[v + 2], k / 4, part.q[k], part.q[k + 1]) || 0);
  for (let v = 0; v < P.length; v++) P[v] += N[v] * d[v / 3 | 0];
  part.n = null; return part;
}

const foil = (c) => 10 * (.2969 * Math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c * c * c - .1036 * c * c * c * c); // NACA 4-digit half thickness, 1 at its thickest
// fin or fluke with a real wing section. lead, trail = edges from base to tip (points or functions of 0..1). thick = greatest thickness.
// at = body coordinate of the root for fins that should move as one piece (pectorals); leave it out for fins along the back and tail.
// cup(t, c) = metres of camber. The base stays open, so start it a little inside the body.
export function fin({ lead, trail, thick = .003, tip = .25, seg = [8, 6], len = 1, id = 1, flex = 1, at, cup }) {
  const L = path(lead), T = path(trail), [ns, nc] = seg, a = [], b = [], a1 = [], b1 = [];
  const part = sheet(ns, nc * 2, true, (t, v, i, j) => {
    const up = j <= nc, w = up ? j / nc : 2 - j / nc, c = .5 - .5 * Math.cos(Math.PI * cl(w, 0, 1)); L(t, a); T(t, b); const e = t > .97 ? -.02 : .02; L(t + e, a1); T(t + e, b1);
    const cx = b[0] - a[0], cy = b[1] - a[1], cz = b[2] - a[2], sx = (a1[0] + b1[0] - a[0] - b[0]) * e, sy = (a1[1] + b1[1] - a[1] - b[1]) * e, sz = (a1[2] + b1[2] - a[2] - b[2]) * e;
    let nx = cy * sz - cz * sy, ny = cz * sx - cx * sz, nz = cx * sy - cy * sx; const l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
    const chord = Math.hypot(cx, cy, cz), th = Math.min(thick * .5 * (1 + (tip - 1) * t), chord * .12) * Math.sqrt(Math.max(0, 1 - t ** 8)) * foil(c) * (up ? 1 : -1) + (cup ? cup(t, c) : 0);
    const x = a[0] + cx * c + nx * th, y = a[1] + cy * c + ny * th, z = a[2] + cz * c + nz * th;
    return [x, y, z, at ?? cl(.5 - z / len, 0, 1.2) / 1.2 * 1.2, c, flex * t];
  }, id);
  return outward(part);
}

// round tube along points [x, y, z, radius]; end: 'round' or 'open'. For tentacles, worms, stalks, ribs
export function tube({ pts, seg = [16, 8], id = 0, flex = 1, end = 'round', ridge }) {
  const f = path(pts), [ns, na] = seg, o = [], q = [], up = [0, 0, 0], fr = [];
  // carry one sideways direction along the path so the tube never twists
  let len = 0; const last = [];
  for (let a = 0; a <= ns; a++) { f(a / ns, o); if (a) len += Math.hypot(o[0] - last[0], o[1] - last[1], o[2] - last[2]); fr.push([o[0], o[1], o[2], o[3], len]); last[0] = o[0]; last[1] = o[1]; last[2] = o[2]; }
  let ux = 0, uy = 0, uz = 0;
  for (let a = 0; a <= ns; a++) {
    const A = fr[Math.max(0, a - 1)], B = fr[Math.min(ns, a + 1)]; let tx = B[0] - A[0], ty = B[1] - A[1], tz = B[2] - A[2], l = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= l; ty *= l; tz *= l;
    if (!a) { if (Math.abs(ty) < .9) { ux = 0; uy = 1; } else { ux = 1; uy = 0; } }
    const d = ux * tx + uy * ty + uz * tz; ux -= tx * d; uy -= ty * d; uz -= tz * d; l = 1 / (Math.hypot(ux, uy, uz) || 1); ux *= l; uy *= l; uz *= l;
    q.push([ux, uy, uz, ty * uz - tz * uy, tz * ux - tx * uz, tx * uy - ty * ux]);
  }
  const part = sheet(ns, na, true, (t, v, i) => {
    const F = fr[i], u = q[i], a = v * 2 * Math.PI, left = len - F[4], r0 = F[3]; let r = r0;
    if (end == 'round' && left < r0) r = Math.sqrt(Math.max(0, r0 * r0 - (r0 - left) ** 2));
    if (ridge) r *= ridge(t, a);
    const c = Math.cos(a) * r, s = Math.sin(a) * r; return [F[0] + u[0] * c + u[3] * s, F[1] + u[1] * c + u[4] * s, F[2] + u[2] * c + u[5] * s, t, Math.cos(a), flex * t];
  }, id);
  return outward(part);
}

// branching colony (staghorn coral, gorgonian, bush). Grows from root [x,y,z] along dir. flat 0..1 squeezes it into a fan facing +z.
// part.x = distance from the root over the whole colony, part.y = branch level / levels, flex grows with part.x
export function branch({ rnd, root = [0, 0, 0], dir = [0, 1, 0], len = .2, r = .012, levels = 4, kids = [2, 3], spread = .6, shrink = .75, thin = .72, up = .15, flat = 0, seg = 4, around = 6, bend = .25, id = 0, flex = 1 }) {
  const out = []; let far = 1e-6;
  const grow = (x, y, z, dx, dy, dz, L, R, lv, d0) => {
    const bx = (rnd() - .5) * bend * L, by = (rnd() - .5) * bend * L, bz = (rnd() - .5) * bend * L * (1 - flat), ex = x + dx * L, ey = y + dy * L, ez = z + dz * L, R1 = R * thin, tip = lv + 1 >= levels;
    const t = tube({ pts: [[x, y, z, R], [x + dx * L * .5 + bx, y + dy * L * .5 + by, z + dz * L * .5 + bz, (R + R1) * .5], [ex, ey, ez, tip ? R1 * .8 : R1]], seg: [tip ? seg + 1 : seg, Math.max(3, around - lv)], end: tip ? 'round' : 'open', id });
    for (let v = 0; v < t.q.length; v += 4) { t.q[v + 3] = 0; t.q[v] = d0 + t.q[v] * L; t.q[v + 1] = lv / levels; } out.push(t); far = Math.max(far, d0 + L);
    if (tip) return;
    const c = kids[0] + Math.floor(rnd() * (kids[1] - kids[0] + 1)), ph = rnd() * 6.283;
    for (let k = 0; k < c; k++) {
      const a = ph + k / c * 6.283 + (rnd() - .5) * .8, s = spread * (.6 + .8 * rnd()); let vx = dx + Math.cos(a) * s, vy = dy + Math.sin(a) * s * .5 + up, vz = (dz + Math.sin(a) * s) * (1 - flat); if (flat > .5) vx = dx + (k - (c - 1) / 2) * s * 1.4 + (rnd() - .5) * .3;
      const l = 1 / Math.hypot(vx, vy, vz); grow(ex, ey, ez, vx * l, vy * l, vz * l, L * shrink * (.75 + .5 * rnd()), R1, lv + 1, d0 + L);
    }
  };
  const l = 1 / Math.hypot(...dir); grow(root[0], root[1], root[2], dir[0] * l, dir[1] * l, dir[2] * l, len, r, 0, 0);
  const m = join(out); for (let v = 0; v < m.q.length; v += 4) { m.q[v] /= far; m.q[v + 3] = flex * m.q[v]; } return m;
}

// surface of revolution about y: prof = points [radius, y] from bottom to top (a bell, sponge, shell, barrel). ridge(a, t) scales the radius
export function revolve({ prof, seg = [16, 24], id = 0, flex = 0, ridge }) {
  const f = path(prof), o = [];
  return sheet(seg[0], seg[1], true, (t, v) => { f(t, o); const a = v * 2 * Math.PI, r = Math.max(0, o[0]) * (ridge ? ridge(a, t) : 1); return [r * Math.cos(a), o[1], r * Math.sin(a), t, Math.cos(a), flex * t]; }, id);
}

// sphere made of evenly sized triangles: sub 0..5 gives 20 * 4^sub triangles. disp(x, y, z on the unit sphere) = radius factor
export function ball({ r = 1, sub = 2, id = 0, at = [0, 0, 0], squash = [1, 1, 1], disp, flex = 0, s = 0 }) {
  const t = (1 + Math.sqrt(5)) / 2; let P = [-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1];
  let I = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let v = 0; v < P.length; v += 3) { const l = 1 / Math.hypot(P[v], P[v + 1], P[v + 2]); P[v] *= l; P[v + 1] *= l; P[v + 2] *= l; }
  for (let k = 0; k < sub; k++) {
    const mid = new Map(), J = [], m = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; let v = mid.get(key); if (v == null) { const x = P[a * 3] + P[b * 3], y = P[a * 3 + 1] + P[b * 3 + 1], z = P[a * 3 + 2] + P[b * 3 + 2], l = 1 / Math.hypot(x, y, z); v = P.length / 3; P.push(x * l, y * l, z * l); mid.set(key, v); } return v; };
    for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], d = m(a, b), e = m(b, c), f = m(c, a); J.push(a, d, f, b, e, d, c, f, e, d, e, f); } I = J;
  }
  const p = [], q = [];
  for (let v = 0; v < P.length; v += 3) { const x = P[v], y = P[v + 1], z = P[v + 2], k = r * (disp ? disp(x, y, z) : 1); p.push(at[0] + x * k * squash[0], at[1] + y * k * squash[1], at[2] + z * k * squash[2]); q.push(s, y, id, flex); }
  return { p, q, i: I };
}

// ground sheet centred on the viewer, fine nearby and coarse far away: h(x, z) = height. part.x = distance / r1
export function ground({ h, r0 = .3, r1 = 40, rings = 60, spokes = 96, id = 0, cx = 0, cz = 0 }) {
  const g = Math.pow(r1 / r0, 1 / (rings - 1));
  const part = sheet(rings, spokes, true, (t, v, i) => { const a = v * 2 * Math.PI, r = i ? r0 * Math.pow(g, i - 1) : 0, x = cx + r * Math.cos(a), z = cz + r * Math.sin(a); return [x, h(x, z), z, r / r1, 0, 0]; }, id);
  for (let k = 0; k < part.i.length; k += 3) { const s = part.i[k + 1]; part.i[k + 1] = part.i[k + 2]; part.i[k + 2] = s; } return part;
}

// ---- edits
export function mirror(part, id) { const m = { p: part.p.slice(), q: part.q.slice(), i: part.i.slice(), c: part.c && part.c.slice() }; for (let v = 0; v < m.p.length; v += 3) m.p[v] = -m.p[v]; for (let k = 0; k < m.i.length; k += 3) { const s = m.i[k]; m.i[k] = m.i[k + 1]; m.i[k + 1] = s; } if (id != null) for (let v = 2; v < m.q.length; v += 4) m.q[v] = id; return m; }
// scale, then turn (radians about x, then y, then z), then move
export function place(part, { scale = 1, rot = [0, 0, 0], move = [0, 0, 0] }) {
  const s = typeof scale == 'number' ? [scale, scale, scale] : scale, [a, b, c] = rot, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c), P = part.p;
  for (let v = 0; v < P.length; v += 3) {
    let x = P[v] * s[0], y = P[v + 1] * s[1], z = P[v + 2] * s[2], t = y * ca - z * sa; z = y * sa + z * ca; y = t; t = x * cb + z * sb; z = z * cb - x * sb; x = t; t = x * cc - y * sc; y = x * sc + y * cc; x = t;
    P[v] = x + move[0]; P[v + 1] = y + move[1]; P[v + 2] = z + move[2];
  }
  part.n = null; return part;
}
// vertex colour: fn(x, y, z, partx, party, nx, ny, nz) -> [r, g, b, shade], each 0..1; reaches the shader as `color`
export function paint(part, fn) { const N = normals(part), P = part.p; part.c = []; for (let v = 0, k = 0; v < P.length; v += 3, k += 4) { const c = fn(P[v], P[v + 1], P[v + 2], part.q[k], part.q[k + 1], N[v], N[v + 1], N[v + 2]); part.c.push(c[0], c[1], c[2], c[3] ?? 1); } return part; }
export function copy(part) { return { p: part.p.slice(), q: part.q.slice(), i: part.i.slice(), c: part.c && part.c.slice() }; }
export function join(parts) {
  const o = { p: [], q: [], i: [] }; let any = false; for (const a of parts) if (a.c) any = true; if (any) o.c = [];
  for (const a of parts) { const b = o.p.length / 3; for (const x of a.p) o.p.push(x); for (const x of a.q) o.q.push(x); for (const x of a.i) o.i.push(x + b); if (any) for (let v = 0, e = a.p.length / 3 * 4; v < e; v++) o.c.push(a.c ? a.c[v] : 1); }
  return o;
}
function outward(part) { // flip a closed part that came out inside out
  const P = part.p, I = part.i; let V = 0, cx = 0, cy = 0, cz = 0; const m = P.length / 3; for (let v = 0; v < P.length; v += 3) { cx += P[v] / m; cy += P[v + 1] / m; cz += P[v + 2] / m; }
  for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ax = P[a] - cx, ay = P[a + 1] - cy, az = P[a + 2] - cz, bx = P[b] - cx, by = P[b + 1] - cy, bz = P[b + 2] - cz, dx = P[c] - cx, dy = P[c + 1] - cy, dz = P[c + 2] - cz; V += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx); }
  if (V < 0) for (let k = 0; k < I.length; k += 3) { const s = I[k]; I[k] = I[k + 1]; I[k + 1] = s; } return part;
}
// smooth normals, joined across seams and poles by position
export function normals(part) {
  if (part.n) return part.n;
  const P = part.p, I = part.i, N = new Float32Array(P.length), id = new Int32Array(P.length / 3); let lo = 1e9, hi = -1e9; for (let k = 0; k < P.length; k++) { const x = P[k]; if (x < lo) lo = x; if (x > hi) hi = x; }
  const e = 1 / (Math.max(hi - lo, 1e-6) * 8e-6), M = 131072;
  let size = 64; while (size < id.length * 2) size *= 2; // a small open hash table: vertices in the same place share their first index
  const slot = new Int32Array(size).fill(-1), key = new Float64Array(id.length);
  for (let v = 0; v < id.length; v++) {
    const a = Math.round((P[v * 3] - lo) * e), b = Math.round((P[v * 3 + 1] - lo) * e), c = Math.round((P[v * 3 + 2] - lo) * e), k = key[v] = (a * M + b) * M + c;
    let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & size - 1, w; while ((w = slot[h]) >= 0 && key[w] != k) h = h + 1 & size - 1;
    if (w < 0) slot[h] = w = v; id[v] = w;
  }
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2], nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u;
    for (let j = 0; j < 3; j++) { const o = id[I[k + j]] * 3; N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
  }
  for (let v = 0; v < id.length; v++) { const o = id[v] * 3; if (o < v * 3) { N[v * 3] = N[o]; N[v * 3 + 1] = N[o + 1]; N[v * 3 + 2] = N[o + 2]; continue; } const l = 1 / (Math.hypot(N[o], N[o + 1], N[o + 2]) || 1); N[o] *= l; N[o + 1] *= l; N[o + 2] *= l; }
  return part.n = N;
}
const bound = new Sphere();
// one geometry with packed attributes: position float x3, normal int8 x4, part int16 x4, color uint8 x4 when any part is painted (28 bytes at most)
export function merge(parts) {
  let nv = 0, ni = 0, col = false; for (const a of parts) { nv += a.p.length / 3; ni += a.i.length; if (a.c) col = true; }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), Q = new Int16Array(nv * 4), C = col ? new Uint8Array(nv * 4).fill(255) : null, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v0 = 0, i0 = 0;
  for (const a of parts) {
    const m = a.p.length / 3, nn = normals(a); P.set(a.p, v0 * 3); for (let k = 0; k < a.i.length; k++) I[i0 + k] = a.i[k] + v0;
    for (let v = 0; v < m; v++) { const o = (v0 + v) * 4; for (let j = 0; j < 3; j++) N[o + j] = Math.round(cl(nn[v * 3 + j], -1, 1) * 127); Q[o] = Math.round(cl(a.q[v * 4], 0, 1) * 32767); Q[o + 1] = Math.round(cl(a.q[v * 4 + 1], -1, 1) * 32767); Q[o + 2] = a.q[v * 4 + 2]; Q[o + 3] = Math.round(cl(a.q[v * 4 + 3], 0, 1) * 32767); if (a.c) for (let j = 0; j < 4; j++) C[o + j] = Math.round(cl(a.c[v * 4 + j], 0, 1) * 255); }
    v0 += m; i0 += a.i.length;
  }
  const g = new BufferGeometry(); g.setIndex(new BufferAttribute(I, 1)); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 4, true)); g.setAttribute('part', new BufferAttribute(Q, 4, true));
  if (C) g.setAttribute('color', new BufferAttribute(C, 4, true)); g.boundingSphere = bound; return g;
}

export const GLSL_PART = /*glsl*/`in vec3 position,normal;in vec4 part,color;
`;

// Swimming. The midline of the body carries a wave h(s,t) = a(s) sin(2 pi s / wavelength - phase) that runs from nose to tail;
// each cross-section slides with the midline and turns with its slope, so the body keeps its thickness and the normals stay right.
// Envelope a(s) = E.x + E.y s + E.z s^2 is relative to the tail tip (a(1) = 1). Wavelengths are in body lengths.
// CARANGI: steadily swimming saithe, Videler and Hess 1984 as used by Maertens et al. (arXiv 1604.01065): .2 - .825 s + 1.625 s^2, wavelength 1.
// The other envelopes are estimates shaped after the usual descriptions: SUBCAR (trout, cod, most reef fish) bends more of the body, ANGUILLI
// (eels) is close to exp(s - 1), THUNNI (tunas) keeps the front still, CETACEA beats up and down from behind the ribs.
export const GLSL_SWIM = /*glsl*/`
const vec3 CARANGI=vec3(.2,-.825,1.625),SUBCAR=vec3(.24,-.62,1.38),ANGUILLI=vec3(.37,.34,.29),THUNNI=vec3(.10,-.75,1.65),CETACEA=vec3(.22,-1.02,1.80);
// a = (sideways, along) position, b = the same for the normal, s body coordinate, zs its place on the midline
void swimWave(inout vec2 a,inout vec2 b,float s,float fl,float zs,float L,vec4 C,vec3 E,float lam,float sweep){
  float A=.5*sweep*L*C.y*(1.+.12*fl),k=6.2831853/lam,ph=k*s-C.x-.7*fl,e=E.x+E.y*s+E.z*s*s;
  float h=A*e*sin(ph),dh=-A*((E.y+2.*E.z*s)*sin(ph)+e*k*cos(ph))/L;
  vec2 T=vec2(dh,1.)/sqrt(1.+dh*dh),X=vec2(T.y,-T.x);
  a=vec2(h,zs)+X*a.x+T*(a.y-zs);b=X*b.x+T*b.y;
}
// even bend of the whole body by ang radians from nose to tail
void swimBend(inout vec2 a,inout vec2 b,float zs,float L,float ang){
  float f=ang*zs/L,g=abs(f)<.01?.5*f:(1.-cos(f))/f,c=abs(f)<.01?1.-f*f/6.:sin(f)/f;
  vec2 T=vec2(sin(f),cos(f)),X=vec2(T.y,-T.x);
  a=vec2(g,c)*zs+X*a.x+T*(a.y-zs);b=X*b.x+T*b.y;
}
// p, n in the animal's frame (metres, before the instance transform); q = part; L = model length; C = iC (phase, strength, turn, pitch)
// sweep = tail tip travel from side to side in body lengths, .2 for most fish. Fish: swimSide. Whales, dolphins, manta bodies: swimUp
void swimSide(inout vec3 p,inout vec3 n,vec4 q,float L,vec4 C,vec3 E,float lam,float sweep){
  float zs=(.5-q.x)*L;vec2 a=p.xz,b=n.xz;swimWave(a,b,q.x,q.w,zs,L,C,E,lam,sweep);
  swimBend(a,b,zs,L,C.z);p.xz=a;n.xz=b;a=p.yz;b=n.yz;swimBend(a,b,zs,L,C.w);p.yz=a;n.yz=b;
}
void swimUp(inout vec3 p,inout vec3 n,vec4 q,float L,vec4 C,vec3 E,float lam,float sweep){
  float zs=(.5-q.x)*L;vec2 a=p.yz,b=n.yz;swimWave(a,b,q.x,q.w,zs,L,C,E,lam,sweep);
  swimBend(a,b,zs,L,C.w);p.yz=a;n.yz=b;a=p.xz;b=n.xz;swimBend(a,b,zs,L,C.z);p.xz=a;n.xz=b;
}
// turn a part about a hinge: flapping, folding, steering fins
void hinge(inout vec3 p,inout vec3 n,vec3 at,vec3 axis,float ang){p=at+arot(p-at,axis,ang);n=arot(n,axis,ang);}
`;
