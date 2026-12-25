// The Descent: the land as pictures for the graphics card, worked out once while loading from ground() in ride.js. Used by run.js (the snow) and by
// peak/air.js (the shadow the land throws on everything). All maps lie along the run: o = x - mid(z) metres to the right, z along it.
//   near  400 x 7040 at .25 m, medium 420 x 2320 at 1 m, far 648 x 1408 at 2.5 m: height; slope, slope, light, openness
//   shadow height: how high above the sea one must be there to see the sun. The sun of a place is the sun of the moment he passes it.
//   road  every metre of his way: x of his skis, its slope, how hard he turns there (-1 left .. 1 right), when he passes
import { DataTexture, RedFormat, RGBAFormat, FloatType, HalfFloatType, NearestFilter, LinearFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping, DataUtils } from 'three';
import { ground, mid as middle, pathX, when, sun, dist, speed, CAVE, LAKE, SHORE, LEN } from './ride.js';

export const NEAR = { w: 400, h: 7040, d: .25, o: -50, z: -60 }, MEDIUM = { w: 420, h: 2320, d: 1, o: -210, z: -220 }, FAR = { w: 648, h: 1408, d: 2.5, o: -810, z: -820 }, ROAD = { n: 2048, z: -120 };
const f1 = (x) => { const s = x.toFixed(6); return s.replace(/0+$/, ''); }, box = (n, m) => `const vec4 ${n}=vec4(${f1(m.o)},${f1(m.z)},${f1(m.d)},${f1(1 / m.d)});const ivec2 ${n}S=ivec2(${m.w},${m.h});\n`;
export const GLSL_LAND = box('BN', NEAR) + box('BM', MEDIUM) + box('BF', FAR) + /*glsl*/`
uniform highp sampler2D tHN,tHM,tHF,tRd;
float midX(float z){return 26.*sin(z*.0105)+12.*sin(z*.0231+1.1)-10.694488;}
float lerpH(highp sampler2D t,vec2 q,vec4 B,ivec2 S){q=(q-B.xy)*B.w;ivec2 i=clamp(ivec2(floor(q)),ivec2(0),S-2);vec2 f=clamp(q-vec2(i),0.,1.);
  return mix(mix(texelFetch(t,i,0).r,texelFetch(t,i+ivec2(1,0),0).r,f.x),mix(texelFetch(t,i+ivec2(0,1),0).r,texelFetch(t,i+ivec2(1,1),0).r,f.x),f.y);}
// how much of the near (x) and medium (y) map counts at q = (off, z)
vec2 which(vec2 q){return vec2(smoothstep(49.,42.,abs(q.x))*smoothstep(-59.,-50.,q.y)*smoothstep(1699.,1690.,q.y),smoothstep(208.,185.,abs(q.x))*smoothstep(-218.,-190.,q.y)*smoothstep(2098.,2075.,q.y));}
// height of the snow, without his track
float land(vec2 xz){vec2 q=vec2(xz.x-midX(xz.y),xz.y),k=which(q);float h=0.;
  if(k.x<1.){if(k.y<1.)h=lerpH(tHF,q,BF,BFS)-max(abs(q.x)-790.,0.)*1.5;if(k.y>0.)h=mix(h,lerpH(tHM,q,BM,BMS),k.y);}
  if(k.x>0.)h=mix(h,lerpH(tHN,q,BN,BNS),k.x);return h;}
// his way at z: x, dx/dz, turn, time
vec4 road(float z){float q=clamp(z+120.,0.,2046.99);int i=int(q);return mix(texelFetch(tRd,ivec2(i,0),0),texelFetch(tRd,ivec2(i+1,0),0),q-float(i));}
`;

const MT = new Float32Array(9000); for (let i = 0; i < 9000; i++) MT[i] = middle(-1000 + i * .5);
const mid = (z) => { const q = Math.min(8998.9, Math.max(0, (z + 1000) * 2)), i = q | 0; return MT[i] + (MT[i + 1] - MT[i]) * (q - i); };

export function createLand() {
  // the lake's ice is drawn by scenery-lake.js: there the snow lies a little lower, so that the two never fight
  const under = (x, z) => { const e = Math.hypot((x - SHORE[0]) / SHORE[2], (z - SHORE[1]) / SHORE[3]); return .25 * Math.min(1, Math.max(0, (1.005 - e) / .02)); };
  const L = { ready: false, jobs: [], uniforms: {} }, U = L.uniforms, own = {};
  const tex = (name, w, h) => { const t = new DataTexture(new Float32Array(4), 1, 1, RedFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; U[name] = { value: t }; return t; };
  const maps = [[NEAR, 'N'], [MEDIUM, 'M'], [FAR, 'F']];
  for (const [B, k] of maps) {
    const H = own[k] = new Float32Array(B.w * B.h); const t = tex('tH' + k); L[k] = H;
    // slope, light, openness, with mips so that nothing shimmers
    const s = new DataTexture(new Uint16Array(4), 1, 1, RGBAFormat, HalfFloatType); s.minFilter = LinearMipmapLinearFilter; s.magFilter = LinearFilter; s.anisotropy = 4; s.wrapS = s.wrapT = ClampToEdgeWrapping; U['tN' + k] = { value: s };
    const part = k == 'N' ? 64 : 32; for (let a = 0; a < B.h; a += part) L.jobs.push(() => { for (let j = a; j < Math.min(B.h, a + part); j++) { const z = B.z + j * B.d, m = mid(z); for (let i = 0; i < B.w; i++) H[j * B.w + i] = ground(m + B.o + i * B.d, z) - under(m + B.o + i * B.d, z); } });
    L.jobs.push(() => { t.image = { data: H, width: B.w, height: B.h }; t.needsUpdate = true; });
  }
  // how high the shadow of the land reaches at a place: walk towards the sun and look how much stands in the way
  const read = (H, B, o, z) => { const a = Math.min(B.w - 1.001, Math.max(0, (o - B.o) / B.d)), b = Math.min(B.h - 1.001, Math.max(0, (z - B.z) / B.d)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * B.w + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + B.w] * (1 - u) + H[k + B.w + 1] * u) * v; };
  const at = (o, z) => { const a = Math.abs(o); return a < 49 && z > -59 && z < 1698 ? read(L.N, NEAR, o, z) : a < 208 && z > -218 && z < 2096 ? read(L.M, MEDIUM, o, z) : read(L.F, FAR, o, z); };
  const rows = [], sn = [0, 0]; L.jobs.push(() => { for (let z = -820; z <= 2700; z += 5) { sun(when(Math.max(0, Math.min(1697, z + 20))), sn); const a = sn[0] * Math.PI / 180, e = sn[1] * Math.PI / 180; rows.push([Math.sin(a), Math.cos(a), Math.tan(e)]); } });
  const NS = 34, far = new Float32Array(NS); for (let i = 0; i < NS; i++) far[i] = .3 * Math.pow(1.215, i) + i * .12; // .3 to about 190 m
  const out = [0, 0];
  const shade = (o, z, h, last) => { // out: height of the shadow over the ground (below 0 = in the sun), width of its soft edge
    const r = rows[Math.min(rows.length - 1, Math.max(0, Math.round((z + 820) / 5)))], x = mid(z) + o; let m = -1e9, w = 1;
    for (let i = 0; i < last; i++) { const d = far[i], Z = z + r[1] * d, q = at(x + r[0] * d - mid(Z), Z) - r[2] * d; const c = q - d * .006; if (c > m) { m = c; w = d; } } out[0] = m - h; out[1] = .02 + w * .014; return out; };
  // openness: how much lower or higher the snow round about lies
  const open = (H, B, i, j, k) => { const r = B.d < .5 ? 5 : 2, X = Math.min(B.w - 1, i + r) - i, Y = Math.max(0, i - r) - i, V = (Math.min(B.h - 1, j + r) - j) * B.w, W = (Math.max(0, j - r) - j) * B.w; const c = (H[k + X] + H[k + Y] + H[k + V] + H[k + W]) * .25 - H[k]; return Math.max(-1, Math.min(1, c / (r * B.d) * 1.6)); };
  const lm = new Float32Array(MEDIUM.w * MEDIUM.h); // light on the medium map: the near one only adds what stands within 9 m
  for (const [B, k] of [maps[1], maps[0], maps[2]]) {
    const D = new Uint16Array(B.w * B.h * 4), hf = DataUtils.toHalfFloat, SH = k == 'F' ? (L.S = new Float32Array(B.w * B.h)) : null, H = own[k], n = k == 'N' ? 17 : NS;
    const part = k == 'N' ? 40 : 24; for (let a = 0; a < B.h; a += part) L.jobs.push(() => { for (let j = a; j < Math.min(B.h, a + part); j++) { const z = B.z + j * B.d, mx = (mid(z + .5) - mid(z - .5)); for (let i = 0; i < B.w; i++) {
      const q = j * B.w + i, i0 = i ? -1 : 0, i1 = i < B.w - 1 ? 1 : 0, j0 = j ? -B.w : 0, j1 = j < B.h - 1 ? B.w : 0, o = B.o + i * B.d, h = H[q];
      const sx = (H[q + i1] - H[q + i0]) / ((i1 - i0) * B.d), sz = (H[q + j1] - H[q + j0]) / ((j1 - j0) / B.w * B.d) - sx * mx; shade(o, z, h, n);
      const e = -out[0] / out[1]; let l = Math.min(1, Math.max(0, .5 + .5 * e)); l = l * l * (3 - 2 * l); if (k == 'M') lm[q] = l; else if (k == 'N') l = Math.min(l, read(lm, MEDIUM, o, z)); const u = Math.min(1, Math.max(0, .5 - open(H, B, i, j, q) * .5));
      if (SH) SH[q] = h + out[0];
      D[q * 4] = hf(sx); D[q * 4 + 1] = hf(sz); D[q * 4 + 2] = hf(l); D[q * 4 + 3] = hf(u);
    } } });
    L.jobs.push(() => { // mips by hand: the average of four
      const t = U['tN' + k].value, M = [{ data: D, width: B.w, height: B.h }], fh = DataUtils.fromHalfFloat; let s = D, w = B.w, h = B.h;
      while (w > 1 || h > 1) { const W = Math.max(1, w >> 1), Hh = Math.max(1, h >> 1), d = new Uint16Array(W * Hh * 4); for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const a = Math.min(w - 1, i * 2), b = Math.min(w - 1, i * 2 + 1), e = Math.min(h - 1, j * 2) * w, f = Math.min(h - 1, j * 2 + 1) * w; for (let c = 0; c < 4; c++) d[(j * W + i) * 4 + c] = hf((fh(s[(e + a) * 4 + c]) + fh(s[(e + b) * 4 + c]) + fh(s[(f + a) * 4 + c]) + fh(s[(f + b) * 4 + c])) / 4); } M.push({ data: d, width: W, height: Hh }); s = d; w = W; h = Hh; }
      t.image = M[0]; t.mipmaps = M; t.generateMipmaps = false; t.needsUpdate = true; });
  }
  const tS = tex('tSH'), tR = tex('tRd'); // shadow height, his way
  L.jobs.push(() => { tS.image = { data: L.S, width: FAR.w, height: FAR.h }; tS.needsUpdate = true; });
  const R = new Float32Array(ROAD.n * 4); tR.format = RGBAFormat; L.turn = (z) => { const v = speed(when(Math.max(.2, Math.min(1690, z)))), k = pathX(z + 1) + pathX(z - 1) - 2 * pathX(z), m = mid(z + 1) + mid(z - 1) - 2 * mid(z); return Math.max(-1, Math.min(1, (k - m * .5) * v * v / 4.2)); };
  L.skiX = (z) => pathX(z) - .35 * L.turn(z); // his feet run outside of his head in a turn
  L.jobs.push(() => { for (let i = 0; i < ROAD.n; i++) { const z = ROAD.z + i; R[i * 4] = L.skiX(z); R[i * 4 + 1] = L.skiX(z + .5) - L.skiX(z - .5); R[i * 4 + 2] = L.turn(z); R[i * 4 + 3] = z < 0 ? z : z > 1697 ? 999 : when(z); } tR.image = { data: R, width: ROAD.n, height: 1 }; tR.needsUpdate = true; L.ready = true; });
  L.lit = (x, y, z) => { const h = read(L.S, FAR, x - mid(z), z); return Math.min(1, Math.max(0, (y - h) / 1.5 + .5)); };
  return L;
}
