// Ocean core: the contract every dive module follows, materials, instanced swarms and steering.
//
// FRAME. One unit = one metre, y up. The app's world is left-handed on screen: with y up, looking along +z puts +x on the
// right. Animals are modelled nose towards +z, back towards +y, right side at +x. The viewer floats near (0,0,0) of the
// dive; the water surface is at y = water.surf. All the vector algebra is the usual one (cross products, quaternions).
//
// MODULE. export function create(ctx) returns
//   { objects: [Mesh/Points...],          drawn in renderOrder; use ORD below
//     jobs: [() => {...}, ...],           build geometry or bake textures here, each slice under about 15 ms
//     update(dt, time, cam),              once per frame before drawing; cam = Float32Array [x,y,z, fx,fy,fz]; no allocations
//     dive: 0..3, setQuality(q)?,         q = 0 low .. 1 full, optional
//     focus?: Float32Array(3) }           optional: where the main animal is, for the viewer's --follow
// `time` is the same clock the shaders see as uTime (uC.w). Meshes may be made before their geometry exists: give them
// ctx.empty() and swap mesh.geometry in a job.
//
// ctx = { rr, dive, seed, quality, rnd() 0..1 seeded, range(a,b), tN (3D noise texture uniform), U (eye uniform), water,
//         empty(), mat(o), mesh(geo, mat, order), swarm(o), surf (height of the surface), ground (set by the scenery module:
//         ctx.ground = (x,z) => height), solids (Float32Array xyzr of big obstacles, ctx.nSolids, ctx.addSolid(x,y,z,r)), shy (1; the viewer's
//         tool sets 0 while its camera follows an animal, so the animal does not flee from it) }
//
// MATERIAL. ctx.mat({ vs, fs, blend, uniforms, side, swarm, defs }) returns a RawShaderMaterial (GLSL ES 3.0).
//   blend: 'solid' (depth write), 'cut' (solid, two-sided, you discard or write alpha for alpha to coverage),
//          'mix' (premultiplied translucent, no depth write), 'add' (glow, no depth write)
//   side:  'front' (default for solid and mix: back faces are culled) or 'both' (default for cut and add).
//          On two-sided surfaces turn the normal yourself: N = facing(N, V).
//   Your vs and fs hold only declarations and main(). Everything in GLSL_BASE, water.js GLSL_WATER and, in the vertex
//   shader, mesh.js GLSL_PART + GLSL_SWIM is already there. The fragment output is `o` (vec4).
//   Small or far things: call shade() in the vertex shader and pass the colour on; everything in it works there too.
//   cast: true (mountain only) lets the thing throw a shadow; 'cut' if its fragment shader discards.
//   swarm: true adds the per-instance attributes iA..iD (see GLSL_SWARM).
import { RawShaderMaterial, GLSL3, CustomBlending, NoBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, FrontSide, BackSide, DoubleSide,
  Mesh, Points, BufferGeometry, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, DynamicDrawUsage, Sphere } from 'three';
import { GLSL_WATER, V_MASK, createWater } from './water.js';
import { GLSL_AIR, createAir } from '../peak/air.js';
import { GLSL_SURF, createSurf } from '../surf/sea.js';
import { GLSL_COAST, createCoast } from '../salmon/light.js';
import { GLSL_PART, GLSL_SWIM } from './mesh.js';

// drawing order: solid things near to far, then the water behind them, then see-through things
export const ORD = { MASK: -100, SOLID: 0, CUT: 8, WATER: 20, SHAFT: 30, MIX: 40, SNOW: 50, ADD: 60 };
export const NEAR = .05, FAR = 400;

export const GLSL_BASE = /*glsl*/`precision highp float;precision highp int;precision highp sampler3D;
uniform vec4 U[6];
#define uC U[0]
#define uR U[1]
#define uU U[2]
#define uF U[3]
#define uP U[4]
#define uQ U[5]
#define uTime U[0].w
uniform sampler3D tN;
float sat(float x){return clamp(x,0.,1.);}
vec3 sat3(vec3 x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec3 nrm(vec3 v){return v/sqrt(max(dot(v,v),1e-12));}
// this eye's position, and the point midway between both eyes
vec3 eyeP(){return uC.xyz+uR.xyz*uR.w;}
// world point to view axes: x right, y up, z forward
#if CAST
// seen by the sun, for the shadow map (peak/air.js)
uniform vec4 W[20];
vec3 toView(vec3 p){return vec3(dot(vec4(p,1),W[11]),dot(vec4(p,1),W[12]),dot(vec4(p,1),W[13]));}
vec4 projV(vec3 v){return vec4(v,1);}
#else
vec3 toView(vec3 p){vec3 e=p-uC.xyz;return vec3(dot(e,uR.xyz)-uR.w,dot(e,uU.xyz),dot(e,uF.xyz));}
// world point to clip space, same picture as the rest of the app plus a real depth: near .05 m, far 400 m, 24 bit
#if DIVE>=4
vec4 projV(vec3 v){return vec4(v.x/uU.w+v.z*uP.x,v.y/uF.w,v.z*1.0000067-.4000013,v.z);} // near .2 m, far 60 km
#else
vec4 projV(vec3 v){return vec4(v.x/uU.w+v.z*uP.x,v.y/uF.w,v.z*1.00025003-.1000125,v.z);}
#endif
#endif
vec4 proj(vec3 p){return projV(toView(p));}
// size in metres of one pixel at distance d
float pix(float d){return d*uP.w*uF.w;}
// unit view ray for a screen position n in -1..1
vec3 rayN(vec2 n){return normalize(uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w));}
// true outside the round edge of the headset's view (the depth mask already hides it for everything that is depth tested)
bool hidden(vec2 n){vec2 q=vec2((n.x-uP.x)*uU.w,n.y*uF.w);return uQ.y>0.&&dot(q,q)>uQ.y;}
// two-sided surfaces: turn the normal towards the eye. gl_FrontFacing is not used because the app's view is mirrored
vec3 facing(vec3 N,vec3 V){return dot(N,V)<0.?-N:N;}
// quaternion rotation, and rotation of v by angle a about the unit axis k
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec3 arot(vec3 v,vec3 k,float a){float c=cos(a);return v*c+cross(k,v)*sin(a)+k*dot(k,v)*(1.-c);}
// hashes, and the tiling noise texture: r soft, g billowy cells, b finer soft, a fine cells; repeats every 1 unit of p
float h11(float x){x=fract(x*.1031);x*=x+33.33;x*=x+x;return fract(x);}
vec3 h31(float x){vec3 p=fract(vec3(x)*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.xxy+p.yzz)*p.zyx);}
vec4 noi(vec3 p,float lod){return textureLod(tN,p,lod);}
// noise seen from distance d at f repeats per metre: picks the mip level so it never shimmers
vec4 noid(vec3 p,float f,float d){return textureLod(tN,p*f,max(log2(pix(d)*f*64.+1e-6)+.3,0.));}
// part id made by mesh.js, from the attribute part or a varying copy of it
int partId(vec4 q){return int(q.z*32767.+.5);}
// screen-space dither, about one step of the packed HDR format
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;

// one animal of a swarm: iA = position + scale, iB = quaternion, iC = beat phase, beat strength 0..1, turn of the body
// (radians nose to tail, + bends to the right), pitch bend, iD = tint rgb + seed 0..1
export const GLSL_SWARM = /*glsl*/`in vec4 iA,iB,iC,iD;
vec3 toWorld(vec3 p){return iA.xyz+qrot(iB,p*iA.w);}
`;

const bound = new Sphere();
const HALF_FOV = 1.25; // tangent of the half view angle behind the lenses

// is a sphere inside the headset's round view? cam = xyz + forward
export function inView(cam, x, y, z, r) {
  x -= cam[0]; y -= cam[1]; z -= cam[2];
  const f = x * cam[3] + y * cam[4] + z * cam[5], d = x * x + y * y + z * z;
  return d < r * r * 1.5 || Math.sqrt(Math.max(d - f * f, 0)) - f * HALF_FOV < r * 1.62 + .1;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const SIDE = { front: BackSide, back: FrontSide, both: DoubleSide }; // mirrored view: "back" in three's terms is our outside
export function createCtx({ rr, U, tN, dive = 0, seed = 1, quality = 1, params }) {
  const rnd = rng(seed * 7919 + dive * 104729 + 17);
  const ctx = {
    rr, U, tN, dive, seed, quality, rnd, range: (a, b) => a + (b - a) * rnd(), ground: null, shy: 1, nSolids: 0, solids: new Float32Array(4 * 256),
    addSolid(x, y, z, r) { const k = ctx.nSolids * 4; if (k >= ctx.solids.length) return; ctx.solids[k] = x; ctx.solids[k + 1] = y; ctx.solids[k + 2] = z; ctx.solids[k + 3] = r; ctx.nSolids++; },
    empty() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); g.setDrawRange(0, 0); g.boundingSphere = bound; return g; },
    mat({ vs, fs, blend = 'solid', uniforms = {}, side, swarm = false, defs = '', cast }) {
      const mix = blend == 'mix', add = blend == 'add', see = mix || add;
      const peak = dive >= 4, MED = dive == 7 ? GLSL_COAST : dive == 5 ? GLSL_SURF : peak ? GLSL_AIR : GLSL_WATER, sw = swarm ? GLSL_SWARM : '', make = (c) => {
      const head = '#define DIVE ' + dive + '\n#define CAST ' + c + '\n#define SUNLIT ' + (dive < 2 || peak ? 1 : 0) + '\n' + defs + '\n' + GLSL_BASE, med = c ? MED.replace('uniform vec4 W[20];', '') : MED;
      return new RawShaderMaterial({
        glslVersion: GLSL3, uniforms: { U, tN, ...ctx.water.uniforms, ...uniforms },
        vertexShader: head + med + GLSL_PART + GLSL_SWIM + sw + vs,
        fragmentShader: head + 'out vec4 o;\n' + (c && cast != 'cut' ? 'void main(){o=vec4(1);}' : med + fs),
        side: c ? DoubleSide : SIDE[side || (blend == 'cut' || add ? 'both' : 'front')], depthTest: true, depthWrite: !see, transparent: see, alphaToCoverage: blend == 'cut' && !c,
        blending: see ? CustomBlending : NoBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: add ? OneFactor : OneMinusSrcAlphaFactor }); };
      const m = make(0); if (cast && peak) { const s = m.userData.cast = make(1); s.polygonOffset = true; s.polygonOffsetFactor = 2.5; s.polygonOffsetUnits = 4; } return m;
    },
    // a ring that hides what the lens can never show
    mask() { const g = new BufferGeometry(), I = []; for (let i = 0; i < 48; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); const m = ctx.mat({ vs: V_MASK, fs: 'void main(){o=vec4(0);}', side: 'both' }); m.colorWrite = false; m.depthFunc = 1; return ctx.mesh(g, m, ORD.MASK); },
    mesh(geo, mat, order = ORD.SOLID, points = false) { const o = fix(new (points ? Points : Mesh)(geo, mat), order); if (mat.userData.cast) ctx.water.caster(o); return o; },
    swarm: (o) => new Swarm(ctx, o)
  };
  ctx.water = (dive == 7 ? createCoast : dive == 5 ? createSurf : dive >= 4 ? createAir : createWater)(ctx, params);
  ctx.surf = ctx.water.surf;
  return ctx;
}
// the shaders place everything themselves, so three's matrices and culling stay out of the way
export function fix(o, order) { o.frustumCulled = false; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.renderOrder = order; if (o.geometry) o.geometry.boundingSphere = bound; return o; }

// ---- instanced animals with culling and up to three levels of detail
// const s = ctx.swarm({ n, mat, dist: [6, 15], radius: .4, order }); s.objects go into the module's objects;
// in a job: s.setGeo([near, mid, far]) with plain geometries from mesh.js merge(); fill s.A (xyz+scale), s.Q, s.C, s.D per
// animal (or hand them to Movers) and call s.commit(cam) at the end of update(). radius = reach of one animal at scale 1.
// cap: [40, 80] = most animals drawn at each finer level, the rest drop to the next, which keeps the triangle budget safe.
// mat may be an array, one per level, so far animals can use a cheaper shader.
export class Swarm {
  constructor(ctx, { n, mat, dist = [], cap = [], radius = 1, order = ORD.SOLID, levels = dist.length + 1 }) {
    this.n = n; this.radius = radius; this.levels = levels;
    this.dist = new Float32Array(levels).fill(1e9); for (let i = 0; i < dist.length; i++) this.dist[i] = dist[i] * dist[i];
    this.cap = new Int32Array(levels).fill(n); for (let i = 0; i < cap.length; i++) this.cap[i] = cap[i];
    this.A = new Float32Array(n * 4); this.Q = new Float32Array(n * 4); this.C = new Float32Array(n * 4); this.D = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { this.A[i * 4 + 3] = 1; this.Q[i * 4 + 3] = 1; this.C[i * 4 + 1] = 1; this.D.fill(1, i * 4, i * 4 + 3); this.D[i * 4 + 3] = ctx.rnd(); }
    this.bufs = []; this.objects = []; this.cnt = new Int32Array(levels); this.off = new Int32Array(levels); this.shown = 0;
    for (let l = 0; l < levels; l++) {
      const b = new InstancedInterleavedBuffer(new Float32Array(n * 16), 16); b.setUsage(DynamicDrawUsage); this.bufs.push(b);
      const m = fix(new Mesh(ctx.empty(), Array.isArray(mat) ? mat[l] : mat), order); m.visible = false; this.objects.push(m); if (m.material.userData.cast) ctx.water.caster(m);
    }
  }
  setGeo(list) {
    for (let l = 0; l < this.levels; l++) {
      const src = list[Math.min(l, list.length - 1)], g = new InstancedBufferGeometry(); g.setIndex(src.index); g.boundingSphere = bound;
      for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
      g.setAttribute('iA', new InterleavedBufferAttribute(this.bufs[l], 4, 0)); g.setAttribute('iB', new InterleavedBufferAttribute(this.bufs[l], 4, 4));
      g.setAttribute('iC', new InterleavedBufferAttribute(this.bufs[l], 4, 8)); g.setAttribute('iD', new InterleavedBufferAttribute(this.bufs[l], 4, 12));
      g.instanceCount = 0; this.objects[l].geometry = g; this.objects[l].userData.tris = src.index.count / 3;
    }
    this.ready = true;
  }
  commit(cam) {
    if (!this.ready) return;
    const A = this.A, Q = this.Q, C = this.C, D = this.D, n = this.n, dist = this.dist, cap = this.cap, cnt = this.cnt, bufs = this.bufs, objects = this.objects, levels = this.levels, cx = cam[0], cy = cam[1], cz = cam[2], fx = cam[3], fy = cam[4], fz = cam[5];
    cnt.fill(0); this.shown = 0;
    for (let i = 0, k = 0; i < n; i++, k += 4) {
      const s = A[k + 3]; if (s <= 0) continue;
      const x = A[k] - cx, y = A[k + 1] - cy, z = A[k + 2] - cz, f = x * fx + y * fy + z * fz, d = x * x + y * y + z * z, r = s * this.radius;
      if (d > r * r * 1.5 && Math.sqrt(Math.max(d - f * f, 0)) - f * HALF_FOV > r * 1.62 + .1) continue;
      let l = 0; while (l < levels - 1 && (d > dist[l] || cnt[l] >= cap[l])) l++;
      if (cnt[l] >= n) continue; const b = bufs[l].array; let o = cnt[l]++ * 16;
      b[o] = A[k]; b[o + 1] = A[k + 1]; b[o + 2] = A[k + 2]; b[o + 3] = s;
      b[o + 4] = Q[k]; b[o + 5] = Q[k + 1]; b[o + 6] = Q[k + 2]; b[o + 7] = Q[k + 3];
      b[o + 8] = C[k]; b[o + 9] = C[k + 1]; b[o + 10] = C[k + 2]; b[o + 11] = C[k + 3];
      b[o + 12] = D[k]; b[o + 13] = D[k + 1]; b[o + 14] = D[k + 2]; b[o + 15] = D[k + 3];
      this.shown++;
    }
    for (let l = 0; l < levels; l++) { const m = objects[l], c = cnt[l]; m.visible = c > 0; m.geometry.instanceCount = c; if (c) bufs[l].needsUpdate = true; }
  }
}

// ---- steering. Each animal keeps a unit heading H and a speed u and always moves along its heading, so nothing slides.
// Forces only turn the heading (limited, eased turning rate) and change the speed (limited acceleration). The beat phase
// runs at f = St * u / (tail sweep * length), so speed, beat and amplitude always agree. Order for every animal:
//   m.clear(i); m.wander/seek/avoid.../your own m.push(i,x,y,z); m.step(i, dt); then swarm.commit(cam)
// spec: L body length (m), U cruising speed (m/s), St Strouhal number, sweep = tail tip travel side to side / L,
//       turn = fastest turning (rad/s), acc = strongest speed change (m/s2), bank = roll per rad/s of turning, bankMax,
//       pitchMax (rad), ease = seconds a turn needs to build up
export class Movers {
  constructor(ctx, n, spec, swarm) {
    this.n = n; this.ctx = ctx;
    this.s = { L: .3, U: .5, St: .3, sweep: .2, turn: 1.5, acc: .5, bank: .35, bankMax: .9, pitchMax: .6, ease: .25, ...spec };
    this.A = swarm ? swarm.A : new Float32Array(n * 4).fill(1); this.Q = swarm ? swarm.Q : new Float32Array(n * 4); this.C = swarm ? swarm.C : new Float32Array(n * 4);
    this.H = new Float32Array(n * 3); this.F = new Float32Array(n * 3); this.W = new Float32Array(n * 3); // heading, force, turning
    this.u = new Float32Array(n).fill(this.s.U); this.goal = new Float32Array(n).fill(this.s.U); // speed now, speed wanted (set goal to burst or idle)
    this.amp = new Float32Array(n).fill(1); this.roll = new Float32Array(n); this.sd = new Float32Array(n); this.hz = new Float32Array(n); // hz = beats per second now
    for (let i = 0; i < n; i++) { this.sd[i] = ctx.rnd() * 1000; this.H[i * 3 + 2] = 1; this.C[i * 4] = ctx.rnd() * 6.2832; }
  }
  place(i, x, y, z, hx, hy, hz, scale = 1) {
    const l = 1 / Math.max(Math.hypot(hx, hy, hz), 1e-6), k = i * 4, j = i * 3;
    this.A[k] = x; this.A[k + 1] = y; this.A[k + 2] = z; this.A[k + 3] = scale; this.H[j] = hx * l; this.H[j + 1] = hy * l; this.H[j + 2] = hz * l;
    this.pose(i);
  }
  clear(i) { i *= 3; this.F[i] = this.F[i + 1] = this.F[i + 2] = 0; }
  push(i, x, y, z) { i *= 3; this.F[i] += x; this.F[i + 1] += y; this.F[i + 2] += z; } // m/s2
  // slow aimless wandering made of incommensurate sines, a different path per animal
  wander(i, t, a) {
    const s = this.sd[i], j = i * 3, h = this.H, c = a * (Math.sin(t * .31 + s) + Math.sin(t * .173 + s * 2.7) + .5 * Math.sin(t * .71 + s * 1.3));
    this.F[j] += h[j + 2] * c; this.F[j + 2] -= h[j] * c; this.F[j + 1] += a * .35 * Math.sin(t * .23 + s * 3.1) - h[j + 1] * a;
  }
  // turn towards a point; strength a, easing off inside radius r
  seek(i, x, y, z, a, r = 0) {
    const k = i * 4, A = this.A; x -= A[k]; y -= A[k + 1]; z -= A[k + 2];
    const d = Math.sqrt(x * x + y * y + z * z) + 1e-6, g = a * (r > 0 ? Math.min(1, d / r) : 1) / d; this.push(i, x * g, y * g, z * g);
  }
  // steer round a sphere that lies ahead; look = seconds of warning
  avoid(i, x, y, z, r, look = 2, a = 1) {
    const k = i * 4, j = i * 3, A = this.A, H = this.H, u = this.u[i]; x -= A[k]; y -= A[k + 1]; z -= A[k + 2];
    const R = r + this.s.L * A[k + 3] * .6, d = Math.sqrt(x * x + y * y + z * z) + 1e-6, ah = x * H[j] + y * H[j + 1] + z * H[j + 2], far = R + Math.max(u, this.s.U * .5) * look;
    if (d > far) return;
    let mx = H[j] * ah - x, my = H[j + 1] * ah - y, mz = H[j + 2] * ah - z; const m = Math.sqrt(mx * mx + my * my + mz * mz) + 1e-6; // from the centre to the line of travel
    if (d > R && (ah < 0 || m > R)) return;
    if (m < R * .02) { mx = H[j + 2]; my = .2; mz = -H[j]; } else { mx /= m; my /= m; mz /= m; }
    const near = Math.min(1, Math.max(0, (far - d) / (far - R + 1e-6))), g = a * this.s.turn * Math.max(u, this.s.U * .5) * near * near * (2 - near) * 1.5; this.push(i, mx * g, my * g, mz * g);
    if (d < R) { const o = a * this.s.acc * 2 * (R - d) / R / d; this.push(i, -x * o, -y * o, -z * o); }
  }
  // all of ctx.solids, the sea bed (clear = metres to keep above it), the surface and the viewer
  avoidWorld(i, cam, clear = .3, viewer = .6) {
    const c = this.ctx, S = c.solids, k = i * 4, j = i * 3, A = this.A, H = this.H;
    // most solids are far away: sort those out here, by the same distance avoid() uses
    const px = A[k], py = A[k + 1], pz = A[k + 2], reach = this.s.L * A[k + 3] * .6 + Math.max(this.u[i], this.s.U * .5) * 2;
    for (let q = 0, e = c.nSolids * 4; q < e; q += 4) { const x = S[q] - px, y = S[q + 1] - py, z = S[q + 2] - pz, f = S[q + 3] + reach; if (x * x + y * y + z * z < f * f) this.avoid(i, S[q], S[q + 1], S[q + 2], S[q + 3]); }
    if (c.shy) this.avoid(i, cam[0], cam[1], cam[2], viewer, 3, 1.5);
    const half = this.s.L * A[k + 3] * .5, look = this.u[i] * 1.5 + half, soft = 1 + this.u[i], up = this.s.turn * Math.max(this.u[i], this.s.U * .5);
    if (c.ground) {
      const h0 = A[k + 1] - c.ground(A[k], A[k + 2]), h1 = A[k + 1] + H[j + 1] * look - c.ground(A[k] + H[j] * look, A[k + 2] + H[j + 2] * look), low = clear * .4 - h0, g = 1 - (Math.min(h0, h1) - clear) / soft;
      if (low > 0) A[k + 1] += low; // never into the sea bed
      if (g > 0) this.push(i, 0, up * Math.min(g * g * 2, 3), 0);
    }
    const top = 1 - (c.surf - A[k + 1] - clear - half * .3) / soft; if (top > 0) this.push(i, 0, -up * Math.min(top * top * 2, 3), 0);
  }
  step(i, dt) {
    const s = this.s, k = i * 4, j = i * 3, A = this.A, H = this.H, F = this.F, W = this.W, C = this.C, sc = A[k + 3], L = s.L * sc;
    if (dt <= 0) return;
    let hx = H[j], hy = H[j + 1], hz = H[j + 2]; const u = this.u[i], al = F[j] * hx + F[j + 1] * hy + F[j + 2] * hz;
    // sideways force becomes a turning rate, limited and eased in
    let wx = F[j] - hx * al, wy = F[j + 1] - hy * al, wz = F[j + 2] - hz * al; const um = Math.max(u, s.U * .35); wx /= um; wy /= um; wz /= um;
    const lim = Math.sin(s.pitchMax); if (hy > lim * .8 && wy > 0) wy *= Math.max(0, (lim - hy) / (lim * .2)); if (hy < -lim * .8 && wy < 0) wy *= Math.max(0, (lim + hy) / (lim * .2));
    const w = Math.sqrt(wx * wx + wy * wy + wz * wz), c = w > s.turn ? s.turn / w : 1, e = 1 - Math.exp(-dt / s.ease);
    W[j] += (wx * c - W[j]) * e; W[j + 1] += (wy * c - W[j + 1]) * e; W[j + 2] += (wz * c - W[j + 2]) * e;
    const wd = W[j] * hx + W[j + 1] * hy + W[j + 2] * hz; W[j] -= hx * wd; W[j + 1] -= hy * wd; W[j + 2] -= hz * wd;
    hx += W[j] * dt; hy += W[j + 1] * dt; hz += W[j + 2] * dt;
    let l = 1 / Math.sqrt(hx * hx + hy * hy + hz * hz); hx *= l; hy *= l; hz *= l;
    if (hy > lim || hy < -lim) { hy = hy > 0 ? lim : -lim; l = Math.sqrt((1 - hy * hy) / Math.max(hx * hx + hz * hz, 1e-9)); hx *= l; hz *= l; }
    H[j] = hx; H[j + 1] = hy; H[j + 2] = hz;
    const v = this.u[i] = Math.max(0, u + Math.max(-s.acc, Math.min(s.acc, al * .5 + (this.goal[i] - u) * 1.5)) * dt);
    A[k] += hx * v * dt; A[k + 1] += hy * v * dt; A[k + 2] += hz * v * dt;
    // tail beat from the Strouhal number; the phase is wrapped so it stays exact for hours
    const amp = Math.max(.0, this.amp[i]), f = this.hz[i] = s.St * v / (s.sweep * L * Math.max(amp, .5));
    C[k] = (C[k] + 6.2831853 * f * dt) % 6.2831853; C[k + 1] = amp;
    // the body follows its own path: bend = path curvature times length, in the plane of the turn
    const hr = Math.sqrt(hx * hx + hz * hz) + 1e-6, yaw = (W[j] * hz - W[j + 2] * hx) / (hr * hr + .02), pit = W[j + 1] / Math.max(hr, .2), q = L / Math.max(v, s.U * .3);
    C[k + 2] += (Math.max(-1, Math.min(1, yaw * q)) - C[k + 2]) * e; C[k + 3] += (Math.max(-.6, Math.min(.6, pit * q)) - C[k + 3]) * e;
    this.roll[i] += (Math.max(-s.bankMax, Math.min(s.bankMax, yaw * s.bank)) - this.roll[i]) * (1 - Math.exp(-dt / (s.ease * 1.6)));
    this.pose(i);
  }
  pose(i) { quatFrom(this.Q, i * 4, this.H[i * 3], this.H[i * 3 + 1], this.H[i * 3 + 2], this.roll[i]); }
}

// quaternion that points +z along the unit vector h with the back up, then rolls by r (+ leans to the right)
export function quatFrom(Q, k, hx, hy, hz, r) {
  // yaw about y, pitch about x, roll about z
  const y = Math.atan2(hx, hz) * .5, p = -Math.asin(Math.max(-1, Math.min(1, hy))) * .5, a = -r * .5;
  const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), ca = Math.cos(a), sa = Math.sin(a);
  const x0 = cy * sp, y0 = sy * cp, z0 = -sy * sp, w0 = cy * cp;
  Q[k] = x0 * ca + y0 * sa; Q[k + 1] = y0 * ca - x0 * sa; Q[k + 2] = z0 * ca + w0 * sa; Q[k + 3] = w0 * ca - z0 * sa;
}

// ---- neighbours: a hash grid over positions stored as xyz + scale. h.build(A, n); then h.flock(m, i, ...) adds the classic
// three zones (keep apart, line up, stay together) from at most `most` neighbours
export class Hash {
  constructor(n, cell) { let b = 64; while (b < n * 2) b *= 2; this.cell = cell; this.mask = b - 1; this.head = new Int32Array(b); this.next = new Int32Array(n); }
  key(x, y, z) { return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & this.mask; }
  build(A, n) { const c = 1 / this.cell; this.head.fill(-1); for (let i = 0, k = 0; i < n; i++, k += 4) { const h = this.key(Math.floor(A[k] * c), Math.floor(A[k + 1] * c), Math.floor(A[k + 2] * c)); this.next[i] = this.head[h]; this.head[h] = i; } }
  // rs, ra, rc = radii of the zones (rc at most one cell); ws, wa, wc = strengths in m/s2
  flock(m, i, rs, ra, rc, ws, wa, wc, most = 12) {
    const A = m.A, H = m.H, F = m.F, k = i * 4, x = A[k], y = A[k + 1], z = A[k + 2], c = 1 / this.cell, X = Math.floor(x * c), Y = Math.floor(y * c), Z = Math.floor(z * c), R2 = rc * rc;
    let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, na = 0, nc = 0, seen = 0;
    for (let a = -1; a < 2 && seen < most; a++) for (let b = -1; b < 2 && seen < most; b++) for (let e = -1; e < 2 && seen < most; e++) {
      for (let q = this.head[this.key(X + a, Y + b, Z + e)]; q >= 0 && seen < most; q = this.next[q]) {
        if (q == i) continue;
        const o = q * 4, dx = A[o] - x, dy = A[o + 1] - y, dz = A[o + 2] - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R2 || d2 < 1e-9) continue;
        seen++; const d = Math.sqrt(d2);
        if (d < rs) { const g = (1 - d / rs) / d; sx -= dx * g; sy -= dy * g; sz -= dz * g; }
        else if (d < ra) { const p = q * 3; ax += H[p]; ay += H[p + 1]; az += H[p + 2]; na++; }
        else { cx += dx / d; cy += dy / d; cz += dz / d; nc++; }
      }
    }
    na = na ? wa / na : 0; nc = nc ? wc / nc : 0; const j = i * 3;
    F[j] += sx * ws + ax * na + cx * nc; F[j + 1] += sy * ws + ay * na + cy * nc; F[j + 2] += sz * ws + az * na + cz * nc;
    return seen;
  }
}

// ---- for the app: put one dive together. const d = createDive({ rr, U, tN, dive, modules: [create...] });
// run every d.jobs once (one per refresh), then each frame: d.update(dt, time, cam); d.pre(); render d.objects for each eye
// into a target WITH a 24-bit depth buffer (samples 2 or 4 recommended), clearing depth as well as colour for each eye.
export function createDive({ rr, U, tN, dive, modules = [], seed = 1, quality = 1, params }) {
  const ctx = createCtx({ rr, U, tN, dive, seed, quality, params }), mods = modules.map((c) => c(ctx));
  return { ctx, mods, dive, objects: [...ctx.water.objects, ...mods.flatMap((m) => m.objects)], jobs: [...ctx.water.jobs, ...mods.flatMap((m) => m.jobs || [])],
    pre() { ctx.water.pre(rr, U.value[3]); },
    update(dt, time, cam) { ctx.water.update(dt, time, cam); for (let i = 0; i < mods.length; i++) if (mods[i].update) mods[i].update(dt, time, cam); },
    setQuality(q) { ctx.quality = q; ctx.water.setQuality(q); for (const m of mods) if (m.setQuality) m.setQuality(q); } };
}
