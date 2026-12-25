// Tools for the standing things of The Descent (scenery*.js): noise, solids that are carved out of distance functions, baking passes, and leaving out what an eye
// cannot see. Everything here is deterministic.
//
//   vn(x, y, z)            smooth value noise -1..1;   fbm(x, y, z, n)  n octaves of it;   cell(x, y, z, o)  distances to the two nearest points of a jittered grid
//   const j = carve(f, box, h, done, o)   a job (call it again while it returns false) that turns the distance function f(x, y, z) < 0 = inside into a mesh with cells of
//                          h metres (surface nets, Gibson 1998; only the blocks the surface runs through are looked at, so f must not grow faster than about o.lip (1.5) per metre).
//                          Every point also gets part = [open sky and room around it 0..1, thickness of the solid under it in metres, own tag o.tag(x, y, z, nx, ny, nz), 0]; o.paint(x, y, z, nx, ny, nz, out) fills color[4].
//   cull(mesh, x, y, z, r) this mesh lies in a ball: it is not drawn for a picture (cube face, eye) that cannot see the ball. The picture is asked, not the head's direction,
//                          so nothing is ever missing.
//   new Baker(ctx)         full screen passes into textures
import { Mesh, Scene, Camera, BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, RawShaderMaterial, GLSL3, NoBlending, CustomBlending, MaxEquation, OneFactor, WebGLRenderTarget, DataTexture,
  NearestFilter, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping } from 'three';
import { fix, rng } from '../ocean/core.js';

export const cl = (x, a, b) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
// ---- noise
const T = new Float32Array(512), PM = new Uint8Array(1024); { const R = rng(4711), p = []; for (let i = 0; i < 256; i++) p.push(i); for (let i = 255; i > 0; i--) { const j = R() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 1024; i++) PM[i] = p[i & 255]; for (let i = 0; i < 512; i++) T[i] = R() * 2 - 1; }
export function vn(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); x -= i; y -= j; z -= k; const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
  const I = i & 255, J = j & 255, K = k & 255, a = PM[I], b = PM[I + 1], aa = PM[a + J], ab = PM[a + J + 1], ba = PM[b + J], bb = PM[b + J + 1];
  const q = (h0, h1) => h0 + (h1 - h0) * u, y0 = q(T[PM[aa + K]], T[PM[ba + K]]), y1 = q(T[PM[ab + K]], T[PM[bb + K]]), y2 = q(T[PM[aa + K + 1]], T[PM[ba + K + 1]]), y3 = q(T[PM[ab + K + 1]], T[PM[bb + K + 1]]);
  const z0 = y0 + (y1 - y0) * v, z1 = y2 + (y3 - y2) * v; return z0 + (z1 - z0) * w;
}
export function fbm(x, y, z, n) { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * vn(x, y, z); const t = x * 1.62 + y * 1.18 + 7.3; y = y * 1.62 - x * 1.18 + 3.1; x = t; z = z * 2.02 + 11.7; a *= .5; } return s; }
export function cell(x, y, z, o) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = 9, b = 9, id = 0;
  for (let c = -1; c < 2; c++) for (let d = -1; d < 2; d++) for (let e = -1; e < 2; e++) { const h = PM[PM[PM[i + c & 255] + (j + d & 255)] + (k + e & 255)], X = i + c + .5 + T[h] * .42 - x, Y = j + d + .5 + T[h + 80] * .42 - y, Z = k + e + .5 + T[h + 160] * .42 - z, q = X * X + Y * Y + Z * Z; if (q < a) { b = a; a = q; id = h; } else if (q < b) b = q; }
  o[0] = Math.sqrt(a); o[1] = Math.sqrt(b); o[2] = id; return o; }
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);

// ---- distance function -> mesh
export function carve(f, box, h, done, o = {}) {
  let g = null; return () => { g = g || net(f, box, h, o); const t = performance.now(); let r; while (!(r = g.next()).done) if (performance.now() - t > 12) return false; done(r.value); };
}
function* net(f, [x0, y0, z0, x1, y1, z1], h, { lip = 1.5, ao = [.4, 1.2, 3.5], deep = [.5, 1.5, 4], tag = null, keep = null, paint = null, one = 0 }) {
  const B = 8, S = B + 1, bx = Math.ceil((x1 - x0) / h / B), by = Math.ceil((y1 - y0) / h / B), bz = Math.ceil((z1 - z0) / h / B), nx = bx * B, ny = by * B, blocks = new Map(), half = B * h / 2, reach = half * 1.74 * lip;
  for (let k = 0; k < bz; k++) { for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
    const X = x0 + i * B * h, Y = y0 + j * B * h, Z = z0 + k * B * h; if (Math.abs(f(X + half, Y + half, Z + half)) > reach) continue;
    const v = new Float32Array(S * S * S); let q = 0, neg = 0; for (let c = 0; c < S; c++) for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { const d = v[q++] = f(X + a * h, Y + b * h, Z + c * h); if (d < 0) neg++; }
    if (neg && neg < q) blocks.set(i + bx * (j + by * k), v); } yield; }
  const P = [], N = [], Q = [], K4 = [], L4 = [0, 0, 0, 0], I = [], id = new Map(), key = (a, b, c) => a + nx * (b + ny * c); let n = 0, cnt = 0;
  const D = new Float32Array(8);
  for (const [bk, v] of blocks) {
    const bi = bk % bx, bj = Math.floor(bk / bx) % by, bkz = Math.floor(bk / bx / by);
    for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
      const o0 = a + S * (b + S * c); let m = 0; for (let e = 0; e < 8; e++) { D[e] = v[o0 + (e & 1) + S * (e >> 1 & 1) + S * S * (e >> 2)]; if (D[e] < 0) m |= 1 << e; }
      if (!m || m == 255) continue; let px = 0, py = 0, pz = 0, w = 0;
      for (let e = 0; e < 8; e++) for (let s = 1; s < 8; s <<= 1) { if (e & s) continue; const d0 = D[e], d1 = D[e | s]; if (d0 < 0 == d1 < 0) continue; const t = d0 / (d0 - d1); px += (e & 1) + (s == 1 ? t : 0); py += (e >> 1 & 1) + (s == 2 ? t : 0); pz += (e >> 2) + (s == 4 ? t : 0); w++; }
      const x = x0 + (bi * B + a + px / w) * h, y = y0 + (bj * B + b + py / w) * h, z = z0 + (bkz * B + c + pz / w) * h; id.set(key(bi * B + a, bj * B + b, bkz * B + c), n++); P.push(x, y, z);
    }
    if (++cnt % 12 == 0) yield;
  }
  // facets: one for every edge of the grid that runs through the surface
  cnt = 0;
  for (const [bk, v] of blocks) {
    const bi = bk % bx * B, bj = Math.floor(bk / bx) % by * B, bkz = Math.floor(bk / bx / by) * B;
    for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) { const o0 = a + S * (b + S * c), d = v[o0] < 0, X = bi + a, Y = bj + b, Z = bkz + c;
      for (let s = 0; s < 3; s++) { if (v[o0 + (s == 0 ? 1 : s == 1 ? S : S * S)] < 0 == d) continue; let q;
        if (s == 0) q = [key(X, Y - 1, Z - 1), key(X, Y, Z - 1), key(X, Y, Z), key(X, Y - 1, Z)]; else if (s == 1) q = [key(X - 1, Y, Z - 1), key(X - 1, Y, Z), key(X, Y, Z), key(X, Y, Z - 1)]; else q = [key(X - 1, Y - 1, Z), key(X, Y - 1, Z), key(X, Y, Z), key(X - 1, Y, Z)];
        const A = id.get(q[0]), E = id.get(q[1]), F = id.get(q[2]), G = id.get(q[3]); if (A == null || E == null || F == null || G == null) continue;
        if (keep && !keep(P[A * 3], P[A * 3 + 1], P[A * 3 + 2])) continue;
        const l = (u, w) => (P[u * 3] - P[w * 3]) ** 2 + (P[u * 3 + 1] - P[w * 3 + 1]) ** 2 + (P[u * 3 + 2] - P[w * 3 + 2]) ** 2; // cut the four-cornered facet along its shorter diagonal
        if (d) { if (l(A, F) < l(E, G)) I.push(A, E, F, A, F, G); else I.push(A, E, G, E, F, G); } else if (l(A, F) < l(E, G)) I.push(A, F, E, A, G, F); else I.push(A, G, E, E, G, F); } }
    if (++cnt % 40 == 0) yield;
  }
  blocks.clear(); id.clear(); const e = h * .7;
  if (one) { // chips that hang in the air are left out: only what holds together with the main body stays
    const u = new Int32Array(n).map((_, i) => i), root = (a) => { while (u[a] != a) a = u[a] = u[u[a]]; return a; }, c = new Int32Array(n); for (let i = 0; i < I.length; i += 3) { const a = root(I[i]); u[root(I[i + 1])] = a; u[root(I[i + 2])] = a; } let best = 0; for (let i = 0; i < I.length; i += 3) { const a = root(I[i]); if (++c[a] > c[best]) best = a; }
    let k = 0; for (let i = 0; i < I.length; i += 3) if (c[root(I[i])] > c[best] * .06) { I[k++] = I[i]; I[k++] = I[i + 1]; I[k++] = I[i + 2]; } I.length = k; yield; }
  for (let q = 0; q < n; q++) {
    const x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2], a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e); let X = a - b - c + d, Y = -a - b + c + d, Z = -a + b - c + d; const l = 1 / (Math.hypot(X, Y, Z) || 1); X *= l; Y *= l; Z *= l; N.push(X, Y, Z);
    let s = 0, w = 0, g = 1; for (const r of ao) { s += g * cl(f(x + X * r, y + Y * r, z + Z * r) / r, 0, 1); w += g; g *= .8; }
    if (paint) paint(x, y, z, X, Y, Z, L4);
    let t = deep[deep.length - 1] * 1.5; for (const r of deep) { const u = f(x - X * r, y - Y * r, z - Z * r); if (u > 0) { t = r; break; } t = Math.min(t, r - u * 1.3); }
    Q.push(s / w, t, tag ? tag(x, y, z, X, Y, Z) : 0, 0); if (paint) K4.push(L4[0], L4[1], L4[2], L4[3]); if (q % 400 == 0) yield;
  }
  const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); G.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); G.setAttribute('part', new BufferAttribute(new Float32Array(Q), 4)); if (paint) G.setAttribute('color', new BufferAttribute(new Float32Array(K4), 4)); G.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1));
  return G;
}
// geometry from plain lists. a = { name: [numbers, size] }
export function geo(a, I, like) { const g = new BufferGeometry(); let n = 0; for (const k in a) { g.setAttribute(k, new BufferAttribute(a[k][0] instanceof Float32Array ? a[k][0] : new Float32Array(a[k][0]), a[k][1])); if (k == 'position') n = a[k][0].length / 3; } if (I) g.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); if (like) g.boundingSphere = like.boundingSphere; return g; }
export function gridI(I, v, nu, nv, wrap) { const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v + j * w + i, b = a + 1; I.push(a, a + w, b, b, a + w, b + w); } return I; }

// ---- is a ball in the picture that is being drawn now? U = the eye's data (core.js GLSL_BASE)
export function seen(U, x, y, z, r) {
  x -= U[0]; y -= U[1]; z -= U[2]; const vx = x * U[4] + y * U[5] + z * U[6], vy = x * U[8] + y * U[9] + z * U[10], vz = x * U[12] + y * U[13] + z * U[14];
  if (vz < -r) return false; const tx = U[11] * 1.02, ty = U[15] * 1.02, cx = U[16], a = tx * (1 - cx), b = -tx * (1 + cx); // x between b z and a z
  r += .05; return vx - a * vz < r * Math.sqrt(1 + a * a) && b * vz - vx < r * Math.sqrt(1 + b * b) && Math.abs(vy) - ty * vz < r * Math.sqrt(1 + ty * ty);
}
export function cull(ctx, m, x, y, z, r) {
  m.userData.ball = [x, y, z, r]; const inst = () => m.geometry.isInstancedBufferGeometry;
  m.onBeforeRender = () => { const b = m.userData.ball, g = m.geometry, on = seen(ctx.U.value, b[0], b[1], b[2], b[3]); if (m.userData.g != g) { m.userData.g = g; m.userData.n = g.drawRange.count; } g.drawRange.count = on ? m.userData.n : 0; };
  return m;
}
export function ballOf(m) { const p = m.geometry.attributes.position.array; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 3) for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], p[i + c]); b[c] = Math.max(b[c], p[i + c]); } return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2]; }

// ---- passes into textures
export const V_FULL = 'out vec2 uv;void main(){vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;uv=n*.5+.5;gl_Position=vec4(n,0,1);}';
export class Baker {
  constructor(ctx) { this.rr = ctx.rr; this.cam = new Camera(); this.sc = new Scene(); const g = new BufferGeometry(); g.setDrawRange(0, 3); g.boundingSphere = ctx.empty().boundingSphere; this.sc.matrixAutoUpdate = this.sc.matrixWorldAutoUpdate = this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false; this.q = fix(new Mesh(g, null), 0); this.sc.children.push(this.q); }
  tex(data, w, h, format, type, linear) { const t = new DataTexture(data, w, h, format, type); if (linear) t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t; }
  target(w, h, format, type, { mip, linear = mip, wrap = true, count = 1 } = {}) { const t = new WebGLRenderTarget(w, h, { count, format, type, depthBuffer: false, generateMipmaps: !!mip, minFilter: mip ? LinearMipmapLinearFilter : linear ? LinearFilter : NearestFilter, magFilter: linear ? LinearFilter : NearestFilter }); for (const x of t.textures) { x.mipmapsAutoUpdate = false; x.wrapS = wrap ? RepeatWrapping : ClampToEdgeWrapping; x.wrapT = wrap == 2 ? RepeatWrapping : ClampToEdgeWrapping; } return t; }
  pass(fs, uniforms, max) { return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: V_FULL, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, transparent: !!max, blending: max ? CustomBlending : NoBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor }); }
  draw(m, t, x = 0, y = 0, w = t.width, h = t.height) { const r = this.rr, was = r.getRenderTarget(); t.viewport.set(x, y, w, h); t.scissor.set(x, y, w, h); t.scissorTest = true; r.setRenderTarget(t); this.q.material = m; r.render(this.sc, this.cam); r.setRenderTarget(was); }
  // the same in tiles, one a job
  tiles(jobs, m, t, nx, ny, pre) { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const f = () => { const T = t(), last = i == nx - 1 && j == ny - 1, W = T.width / nx, H = T.height / ny; if (pre) pre(); if (last && T.texture.generateMipmaps) for (const x of T.textures) x.mipmapsAutoUpdate = true; this.draw(m(), T, i * W, j * H, W, H); for (const x of T.textures) x.mipmapsAutoUpdate = false; }; f.heavy = 1; jobs.push(f); } }
}
// the same for a piece whose corners are known: left out when all of them lie beyond one edge of the picture
export function cullHull(ctx, m, p) {
  m.onBeforeRender = () => { const U = ctx.U.value, g = m.geometry, tx = U[11] * 1.02, ty = U[15] * 1.02, cx = U[16], a = tx * (1 - cx), b = -tx * (1 + cx); let k = 31;
    for (let i = 0; i < p.length && k; i += 3) { const x = p[i] - U[0], y = p[i + 1] - U[1], z = p[i + 2] - U[2], vx = x * U[4] + y * U[5] + z * U[6], vy = x * U[8] + y * U[9] + z * U[10], vz = x * U[12] + y * U[13] + z * U[14]; k &= (vz < 0 ? 1 : 0) | (vx > a * vz + .1 ? 2 : 0) | (vx < b * vz - .1 ? 4 : 0) | (vy > ty * vz + .1 ? 8 : 0) | (vy < -ty * vz - .1 ? 16 : 0); }
    if (m.userData.g != g) { m.userData.g = g; m.userData.n = g.drawRange.count; } g.drawRange.count = k ? 0 : m.userData.n; };
  return m;
}

// ---- a thing of its own that also throws a shadow: the copy that the sun sees (peak/air.js) must not inherit what cull() left out for an eye
export function thing(ctx, mat, order) {
  const m = ctx.mesh(ctx.empty(), mat, order); if (!mat.userData.cast) return m;
  // the sun draws it twice: into the small map (what is within some 50 m) and into the wide one (175 m)
  const s = ctx.water.casters.children.at(-1); m.userData.sun = s; s.onBeforeRender = (r) => { const g = s.geometry, c = ctx.U.value, b = m.userData.ball, t = r.getRenderTarget(), e = EYE3, near = t && t.width < 3000;
    if (m.userData.g != g) { m.userData.g = g; m.userData.n = g.drawRange.count; } const d = b ? Math.hypot(b[0] - e[0], b[1] - e[1], b[2] - e[2]) - b[3] : 0; g.drawRange.count = d > (near ? 48 : 175) ? 0 : m.userData.n; }; return m;
}
export const EYE3 = [0, 0, 0]; // where the viewer is, set by scenery.js
// Single pieces that stand somewhere, each made of one kind of geometry in up to three finenesses: put(kind, [x, y, z], quaternion, size, seed). mat needs swarm: true.
export class Stands {
  constructor(ctx, mat, order, dist = [70, 190], shadow = 175) { this.ctx = ctx; this.mat = mat; this.order = order; this.dist = dist; this.shadow = shadow; this.all = []; this.objects = []; }
  put(kind, p, q, s, seed, tint = [1, 1, 1]) { const m = thing(this.ctx, this.mat, this.order); this.objects.push(m); this.all.push({ kind, m, p, q, s, at: -1, a: new InstancedBufferAttribute(new Float32Array([...p, s]), 4), b: new InstancedBufferAttribute(new Float32Array(q), 4), c: new InstancedBufferAttribute(new Float32Array([0, 1, 0, 0]), 4), d: new InstancedBufferAttribute(new Float32Array([...tint, seed]), 4), g: [] }); }
  // kind.geo = [fine, middle, coarse], kind.ball = [x, y, z, r] in its own frame
  update(c) { for (const o of this.all) { const k = o.kind; if (!k.geo) continue; if (!o.ball) { const v = turn(o.q, k.ball[0] * o.s, k.ball[1] * o.s, k.ball[2] * o.s); o.ball = [o.p[0] + v[0], o.p[1] + v[1], o.p[2] + v[2], k.ball[3] * o.s]; cull(this.ctx, o.m, ...o.ball); }
    const d = Math.hypot(o.ball[0] - c[0], o.ball[1] - c[1], o.ball[2] - c[2]) - o.ball[3] * .5, l = Math.min(k.geo.length - 1, d < this.dist[0] ? 0 : d < this.dist[1] ? 1 : 2);
    if (l != o.at) { o.at = l; if (!o.g[l]) { const s = k.geo[l], g = new InstancedBufferGeometry(); g.setIndex(s.index); for (const n in s.attributes) g.setAttribute(n, s.attributes[n]); g.setAttribute('iA', o.a); g.setAttribute('iB', o.b); g.setAttribute('iC', o.c); g.setAttribute('iD', o.d); g.instanceCount = 1; g.boundingSphere = this.ctx.empty().boundingSphere; o.g[l] = g; } o.m.geometry = o.g[l]; }
  } }
}
export const turn = (q, x, y, z) => { const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx]; };
export const quat = (yaw, tx = 0, tz = 0) => { const h = yaw / 2, a = [0, Math.sin(h), 0, Math.cos(h)], l = Math.hypot(tx, tz, 1), b = [tz / 2 / l, 0, -tx / 2 / l, 1 / 1], n = 1 / Math.hypot(...b), [x1, y1, z1, w1] = b.map((v) => v * n), [x2, y2, z2, w2] = a; // turn round, then lean by tx to the right and tz ahead
  return [w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2]; };
// a map of the ground for quick looks: g(x, z)
export function groundMap(ground, x0, z0, x1, z1, h) { const nx = Math.ceil((x1 - x0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, a = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) a[j * nx + i] = ground(x0 + i * h, z0 + j * h);
  return (x, z) => { const u = cl((x - x0) / h, 0, nx - 1.001), v = cl((z - z0) / h, 0, nz - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * nx + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + nx] * (1 - f) + a[k + nx + 1] * f) * g; }; }

// A crowd of things of a few kinds: put(kind, p, quaternion, size, id 0..1). Every frame each one goes into a list by kind, fineness and direction seen from the viewer (8 sectors), so that a
// face of the picture draws only the sectors it can see. mats = [{ mat, order, pick: (kind) => [fine, middle, coarse] geometries or null }, ...]
export class Crowd {
  constructor(ctx, kinds, mats, dist = [26, 85], far = 1e9) { this.ctx = ctx; this.kinds = kinds; this.mats = mats; this.dist = dist; this.far = far; this.all = []; this.objects = []; this.cells = null; }
  put(kind, p, q, s, id) { this.all.push({ kind, p, q, s, id, r: this.kinds[kind].ball[3] * s, c: [p[0], p[1] + this.kinds[kind].ball[1] * s, p[2]] }); }
  build() { const N = [], ctx = this.ctx; for (const o of this.all) N[o.kind] = (N[o.kind] || 0) + 1;
    this.cells = this.kinds.map((K, k) => [0, 1, 2].map((l) => [...Array(8)].map(() => { const n = Math.min(N[k] || 0, l == 0 ? 40 : l == 1 ? 90 : 400), c = { n: 0, max: n, ids: new Int32Array(n), had: -1, B: new Float32Array(n * 4), m: [] }; if (!n) return c; c.a = [0, 1, 2, 3].map(() => new InstancedBufferAttribute(new Float32Array(n * 4), 4)); for (let i = 0; i < n; i++) c.a[2].array[i * 4 + 1] = 1;
      for (const M of this.mats) { if (l >= (M.lods || 3)) continue; const g = new InstancedBufferGeometry(); g.instanceCount = 0; g.boundingSphere = ctx.empty().boundingSphere;
        const m = ctx.mesh(g, M.mat, M.order + l * .3), e = { m, g, n: 0, get: () => M.pick(K)?.[l] }; m.visible = false; m.onBeforeRender = () => { const U = ctx.U.value; let on = false; for (let i = 0; i < c.n && !on; i++) on = seen(U, c.B[i * 4], c.B[i * 4 + 1], c.B[i * 4 + 2], c.B[i * 4 + 3]); g.drawRange.count = on ? e.n : 0; };
        if (M.mat.userData.cast) { const u = ctx.water.casters.children.at(-1); u.onBeforeRender = (r) => { const t = r.getRenderTarget(); g.drawRange.count = (t && t.width < 3000 ? l < 2 : 1) ? e.n : 0; }; } c.m.push(e); this.objects.push(m); } return c; }))); }
  update(c) { if (!this.cells) return; const C = this.cells; for (const K of C) for (const L of K) for (const e of L) { e.n = 0; e.sum = 0; }
    for (let i = 0; i < this.all.length; i++) { const o = this.all[i], x = o.c[0] - c[0], y = o.c[1] - c[1], z = o.c[2] - c[2], h = Math.hypot(x, z), d = Math.hypot(h, Math.max(0, Math.abs(y) - o.r)); if (d > this.far) continue; const l = d < this.dist[0] ? 0 : d < this.dist[1] ? 1 : 2, e = C[o.kind][l][Math.floor(Math.atan2(x, z) / 6.2832 * 8 + 8) & 7]; if (e.n < e.max) { e.ids[e.n++] = i; e.sum = (e.sum * 31 + i + 1) | 0; } }
    for (const K of C) for (const L of K) for (const e of L) { for (const x of e.m) { if (!x.n) { const s = x.get(), g = x.g; if (!s) continue; g.setIndex(s.index); for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); for (let i = 0; i < 4; i++) g.setAttribute('iA iB iC iD'.split(' ')[i], e.a[i]); x.n = s.index.count; } x.m.visible = e.n > 0; x.g.instanceCount = e.n; } if (e.sum == e.had || !e.n) continue; e.had = e.sum; { const w = e.ids.subarray(0, e.n), f = (i) => { const o = this.all[i].c; return Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2]); }; w.sort((a, b) => f(a) - f(b)); } // what is near first: it hides the rest
      for (let j = 0; j < e.n; j++) { const o = this.all[e.ids[j]]; e.a[0].array.set(o.p, j * 4); e.a[0].array[j * 4 + 3] = o.s; e.a[1].array.set(o.q, j * 4); e.a[3].array[j * 4 + 3] = o.id; e.B.set(o.c, j * 4); e.B[j * 4 + 3] = o.r; } for (const t of e.a) { t.clearUpdateRanges(); t.addUpdateRange(0, e.n * 4); t.needsUpdate = true; } } }
}
