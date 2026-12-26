// Skywalk 3D on three.js. The tour, input, head-tracking, calibration and stereo set-up are carried over
// from the hand-written WebGPU version unchanged; everything that touches the GPU goes through three.js.
import {
  WebGLRenderer, Scene, Camera, Mesh, Points, BufferGeometry, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute,
  InstancedInterleavedBuffer, InterleavedBufferAttribute, RawShaderMaterial, Texture, Vector3, Sphere,
  WebGLRenderTarget, WebGLCubeRenderTarget, WebGL3DRenderTarget, WebGLArrayRenderTarget,
  GLSL3, CustomBlending, NoBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, DynamicDrawUsage,
  LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping, LinearSRGBColorSpace,
  RGBAFormat, RGBFormat, RGFormat, UnsignedByteType, HalfFloatType, UnsignedInt101111Type
} from 'three';
import { MM, MQ, SD, LD, NO1, OB } from './data.js';
import * as BK from './bake.js';
import { createSound } from './sound.js';
import * as SH from './shaders.js';
import { open, rescue, fresh, fine, mark, SKIP } from './rescue.js';
import { createSea, SCENES, NDIVE, PEAK, SEQ } from './ocean/index.js';

const $ = (s) => document.querySelectorAll(s);
const cv = $('#v')[0], FAR = window.Far, mob = !FAR && navigator.maxTouchPoints > 0; // FAR = this computer draws, a phone in the headset shows it (link/)
let loop = true;
const [glc, FULL] = open(cv), rr = new WebGLRenderer({ canvas: cv, context: glc, antialias: false, alpha: false, depth: false, stencil: false });
rr.autoClear = false; rr.outputColorSpace = LinearSRGBColorSpace; rr.info.autoReset = false;
rr.debug.checkShaderErrors = false;
// baked textures die with the context, so start over if the system drops it, at the stop where it happened. When it happens
// again within one visit the phone is short of memory: go lighter (LOST > 0), and in the end leave the dives out (LOST > 2)
let LOST = 0, BACK = -1, gone = false;
const qs = new URLSearchParams(location.search), AGAIN = qs.has('again');
if (qs.has('lost')) { LOST = +qs.get('lost') || 0; if (AGAIN) BACK = +(qs.get('at') || -1); } // the Android app keeps count itself
else try { const v = sessionStorage.sky3dlost; if (v) { LOST = +v.split(',')[0] || 0; BACK = +v.split(',')[1]; sessionStorage.sky3dlost = LOST + ',-1'; }
  } catch (e) {}
if (LOST && !qs.has('lost')) setTimeout(() => { if (!gone) { LOST = 0; try { sessionStorage.sky3dlost = '0,-1'; } catch (e) {} } }, 400000); // held out for a whole round: forgive
cv.addEventListener('webglcontextlost', () => {
  if (gone) return; gone = true; try { sessionStorage.sky3dlost = (LOST + (document.hidden ? 0 : 1)) + ',' + cur; } catch (e) {}
  if (LOST > 4) rescue(true, 'the graphics chip keeps restarting'); else setTimeout(fresh, 1200, 'graphics reset');
});
cv.addEventListener('webglcontextrestored', () => { if (!qs.has('lost')) fresh(); });
//DBG
rr.debug.checkShaderErrors = true;
if (/cap|hook/.test(location.search)) { // cap = the test script drives every frame, hook = it only listens in
  loop = !location.search.includes('cap');
  window.__st = () => [cur, prev, +tr.toFixed(2), +ph.toFixed(1), +sf.toFixed(2), +dol.toFixed(2), caps[0].className + ':' + caps[0].children[0].textContent];
  window.__gz = () => ({ gzId, gzT, gmOn, cur, zoom, hit, RQ: Array.from(RQ), w: [wx, wy, wz], nat: !!nat, scale, smax, mmW, sh, lg });
  window.__h = () => [+hroll.toFixed(3), cal, +sh.toFixed(4), hasO, armed, +still.toFixed(1)];
  let clk = 1e7;
  window.__step = (d) => { tsc = d / .1; clk += 1000; frame(clk); };
  window.__u = () => [Array.from(UL), Array.from(UR)];
  window.__look = (y, p, z) => { yaw = tyaw = y; pit = tpit = p; zoom = z; };
  window.__rr = rr;
  window.__lens = (v) => { if (v) ({ sh = sh, lk = lk, depth = depth, swap = swap } = v); label(); return { sh, lk, lg, lx0, ly0, lp }; };
  window.__goto = (i, t) => {
    cur = prev = i; tr = 1; sf = fade = 1; dol = 1; time = t || 0; T0.fill(0); zoom = 1; oaz = oel = 0; yaw = pit = tyaw = tpit = 0; hideCap(); tyv = mode ? .52 : .75; ov = i == SKY ? 1 : 0; pend = -1;
    const k = diveOf(i); if (k >= 0) { arrive(k); for (let j = 0; j < (t || 0) * 30; j++) __quiet(k); sayI = SCENES[k].says.length; }
    showCap(); label();
  };
  window.__sea = () => sea;
  window.__quiet = (k) => { sea.view(k, VW); const y = VW[3] + yaw, c = Math.cos(pit); CP[0] = VW[0]; CP[1] = VW[1]; CP[2] = VW[2]; CP[3] = Math.sin(y) * c; CP[4] = Math.sin(pit); CP[5] = Math.cos(y) * c; sea.step(k, 1 / 30, CP); };
  window.__load = async (k) => { while (!sea.ready(k) && !sea.failed(k)) { if (!sea.work(k, 50)) await new Promise((r) => setTimeout(r, 5)); } return [sea.failed(k), +sea.D[k].all.toFixed(0), +sea.D[k].worst.toFixed(0), sea.D[k].total]; };
  window.__bg = (v) => { bgLoad = v; };
  window.__dv = () => ({ pend, wait, sf, share: SCENES.map((_, k) => k).map((k) => sea.share(k)), ready: SCENES.map((_, k) => k).map((k) => sea.ready(k)), age: diveOf(cur) < 0 ? -1 : sea.age(diveOf(cur)), VW: Array.from(VW), scale, seaQ, due, period, dt: DT && DT[1] + (DT[0] == HDR ? ' packed' : ' half'), samples: dvT && dvT.samples, size: dvT && [dvT.width, dvT.height], look: diveOf(cur) < 0 ? -1 : sea.look(diveOf(cur), CP) });
  window.__set = (f) => f({ rows: T, bloom: (v) => { BLOOM = v; } });
  window.__draw = () => { fade = 1; frame(performance.now()); };
  window.__cap = () => { fade = 1; frame(performance.now()); return cv.toDataURL('image/png'); };
}
//DBG

// ---- three.js plumbing: one uniform block shared by all scene materials, swapped per eye
const UL = new Float32Array(24), UR = new Float32Array(24), U = { value: UL };
const cam = new Camera(); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
const world = new Scene(); world.matrixAutoUpdate = world.matrixWorldAutoUpdate = false;
const HDR = { ...(FULL ? { format: RGBFormat, type: UnsignedInt101111Type, internalFormat: 'R11F_G11F_B10F' } : { format: RGBAFormat, type: HalfFloatType }), minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false };
const mat = (vertexShader, fragmentShader, uniforms, blend = 1) => new RawShaderMaterial({
  glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, transparent: blend > 0,
  blending: blend ? CustomBlending : NoBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: blend == 2 ? OneFactor : OneMinusSrcAlphaFactor });
const bound = new Sphere(), IDX = new BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1);
const geo = (n) => { const g = new BufferGeometry(); g.setDrawRange(0, n); g.boundingSphere = bound; return g; };
const quads = (n, attrs) => {
  const g = new InstancedBufferGeometry(); g.setIndex(IDX); g.instanceCount = n; g.boundingSphere = bound;
  for (const k in attrs) g.setAttribute(k, attrs[k]);
  return g;
};
const gTri = geo(3), gQuad = quads(1);
const put = (o, order) => { o.frustumCulled = false; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; if (order != null) { o.renderOrder = order; world.add(o); } return o; };

// ---- baked textures (GPU, at start-up)
const jobs = [];
const cube = (n, src, o) => {
  if (LOST > 1) n >>= 1; // short of memory or time: a quarter of it
  //DBG
  n = +(/bk=(\d+)/.exec(location.search) || [0, n])[1];
  //DBG
  const rt = new WebGLCubeRenderTarget(n, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, mipmapsAutoUpdate: false, depthBuffer: false, anisotropy: 4, ...o });
  bakeInto(rt, src, 6, 1, 4); return rt.texture;
};
const bakes = new Scene();
function bakeInto(rt, src, layers, batch = 1, strips = 1) {
  const id = Object.keys(BK).find((k) => BK[k] == src);
  const f = { value: 0 }, m = mat('precision highp float;out vec2 n;void main(){n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(n,0,1);}', src, { face: f }, 0);
  const q = put(new Mesh(gTri, m)); q.name = id; bakes.add(q);
  for (let i = 0; i < layers; i += batch) for (let s = 0; s < strips; s++) jobs.push(() => {
    if (SKIP.has(id)) { if (s) return; rr.setRenderTarget(rt, i); rr.clear(true, false, false); return; } // left out: stays black
    mark('b:' + id);
    const h = rt.height / strips; rt.scissorTest = strips > 1; rt.scissor.set(0, h * s, rt.width, h);
    for (let k = i; k < i + batch; k++) {
      f.value = k; if (k == layers - 1 && s == strips - 1) rt.texture.mipmapsAutoUpdate = true;
      rr.setRenderTarget(rt, k); rr.render(q, cam);
    }
    if (i + batch >= layers && s == strips - 1) m.dispose();
  });
}
const flat = (w, h, src, o) => {
  const rt = new WebGLRenderTarget(w, h, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, mipmapsAutoUpdate: false, ...o });
  bakeInto(rt, src, 1, 1, h > 512 ? 16 : 1); return rt.texture;
};
const n3 = new WebGL3DRenderTarget(64, 64, 64, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, mipmapsAutoUpdate: false, depthBuffer: false });
n3.texture.wrapS = n3.texture.wrapT = n3.texture.wrapR = RepeatWrapping;
bakeInto(n3, BK.NOISE, 64, 16);
const tN = { value: n3.texture };
const tS = { value: cube(1024, BK.SKY, { ...HDR, anisotropy: 1 }) };
const tT = { value: flat(128, 32, BK.AIR, { type: HalfFloatType }) };
const tA = { value: cube(1024, BK.TERRA_A) }, tB = { value: cube(1024, BK.TERRA_B) }, tC = { value: cube(1024, BK.CLOUD, { format: RGFormat }) };
const tM = { value: cube(1024, BK.MOON) }, tG = { value: cube(1024, BK.GIANT) };
const tR = { value: flat(2048, 1, BK.RING, { minFilter: LinearMipmapLinearFilter, generateMipmaps: true }) };
const tX = { value: flat(LOST ? 1024 : 2048, LOST ? 1024 : 2048, BK.GALAXY, { minFilter: LinearMipmapLinearFilter, generateMipmaps: true }) };

// ---- real sky catalogue (already rotated into the scene frame)
const b64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const NOB = OB.length / 5, OD = new Float32Array(NOB * 3);
let NRS = 0, NLV = 0, NS0 = 0, vbS, vbL;
{
  const dir = (lo, la, o, k) => { const c = Math.cos(la); o[k] = c * Math.cos(lo); o[k + 1] = Math.sin(la); o[k + 2] = c * Math.sin(lo); };
  const sd = new DataView(b64(SD).buffer), ns = sd.byteLength / 6;
  const COL = [1, .85, .6, 1, .35, .5, .6, .75, 1, 1, .9, .7, .8, .8, .8];
  let nd = 0;
  for (let i = 0; i < NOB; i++) { dir(OB[i * 5], OB[i * 5 + 1], OD, i * 3); if (OB[i * 5 + 3] < 5) nd++; }
  const sv = new Float32Array((ns + nd) * 8);
  for (let i = 0; i < ns; i++) {
    const k = i * 8, o = i * 6, t = Math.max(0, Math.min(1, (sd.getUint8(o + 5) / 100 - .1) / 1.6));
    dir(sd.getUint16(o, true) / 65535 * 2 * Math.PI, sd.getUint16(o + 2, true) / 65535 * Math.PI - Math.PI / 2, sv, k);
    sv[k + 3] = 55 * Math.pow(2.512, -(sd.getUint8(o + 4) / 32 - .5));
    sv[k + 4] = Math.min(1, .62 + t * .9); sv[k + 5] = Math.min(.95, .75 + t * .5) - Math.max(0, t - .5) * .7; sv[k + 6] = 1 - t * .65;
  }
  for (let i = 0, k = ns * 8; i < NOB; i++) {
    const ty = OB[i * 5 + 3];
    if (ty > 4) continue;
    sv[k] = OD[i * 3]; sv[k + 1] = OD[i * 3 + 1]; sv[k + 2] = OD[i * 3 + 2]; sv[k + 3] = .22;
    sv[k + 4] = COL[ty * 3]; sv[k + 5] = COL[ty * 3 + 1]; sv[k + 6] = COL[ty * 3 + 2]; sv[k + 7] = Math.max(OB[i * 5 + 2], .0012);
    k += 8;
  }
  NRS = ns + nd; NS0 = ns;
  vbS = new InstancedInterleavedBuffer(sv, 8);
  const ld = new DataView(b64(LD).buffer), lv = new Float32Array(ld.byteLength / 4 * 6);
  for (let i = 0, prev = -1; i < ld.byteLength; i += 4) {
    const a = ld.getUint16(i, true);
    if (a == 65535) { prev = -1; continue; }
    if (prev >= 0) {
      dir(ld.getUint16(prev, true) / 65535 * 2 * Math.PI, ld.getUint16(prev + 2, true) / 65535 * Math.PI - Math.PI / 2, lv, NLV * 3); NLV++;
      dir(a / 65535 * 2 * Math.PI, ld.getUint16(i + 2, true) / 65535 * Math.PI - Math.PI / 2, lv, NLV * 3); NLV++;
    }
    prev = i;
  }
  vbL = new InstancedInterleavedBuffer(lv.slice(0, NLV * 3), 6);
}

const flux = (i, v) => { vbS.array[(NS0 + i) * 8 + 3] = v; vbS.addUpdateRange((NS0 + i) * 8, 8); vbS.needsUpdate = true; };

// ---- photo layer: real survey images streamed on demand (DSS2 colour, CDS Strasbourg) into a fixed pool of texture layers
const NSL = 24, PS = 512, NM = MQ.length / 2, layer = new Vector3();
const phT = new WebGLArrayRenderTarget(PS, PS, NSL, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
const vbP = new InstancedInterleavedBuffer(new Float32Array(NSL * 12), 12);
const PV = new Float32Array(12), slotObj = new Int16Array(NSL).fill(-1), objState = new Uint8Array(NM);
let busy = false, nextLoad = 0, vdx = 0, vdy = 0, vdz = 1;
const mrot = (x, y, z, o) => { PV[o] = MM[0] * x + MM[1] * y + MM[2] * z; PV[o + 1] = MM[3] * x + MM[4] * y + MM[5] * z; PV[o + 2] = MM[6] * x + MM[7] * y + MM[8] * z; };
function loadPhoto(i) {
  // take a free layer, else recycle the one farthest from where the viewer is looking
  let s = -1, far = 2;
  for (let k = 0; k < NSL; k++) {
    const j = slotObj[k];
    if (j < 0) { s = k; break; }
    const d = OD[j * 3] * vdx + OD[j * 3 + 1] * vdy + OD[j * 3 + 2] * vdz;
    if (d < far) { far = d; s = k; }
  }
  busy = true; objState[i] = 1;
  const ra = MQ[i * 2] * Math.PI / 180, dec = MQ[i * 2 + 1] * Math.PI / 180, half = Math.max(OB[i * 5 + 2] * 2.4, .0025);
  fetch('https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS%2FP%2FDSS2%2Fcolor&width=' + PS + '&height=' + PS + '&projection=TAN&coordsys=icrs&format=jpg&fov=' +
    (half * 360 / Math.PI).toFixed(4) + '&ra=' + MQ[i * 2] + '&dec=' + MQ[i * 2 + 1])
    .then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => createImageBitmap(b)).then((bm) => {
      const old = slotObj[s];
      if (old >= 0) { objState[old] = 0; flux(old, .22); }
      const src = new Texture(bm); layer.z = s;
      rr.copyTextureToTexture(src, phT.texture, null, layer); src.dispose();
      bm.close();
      const cd = Math.cos(dec), sd = Math.sin(dec), cr = Math.cos(ra), sr = Math.sin(ra);
      mrot(cd * cr, sd, cd * sr, 0); PV[3] = Math.tan(half);
      mrot(-sr, 0, cr, 4); PV[7] = s;
      mrot(-sd * cr, cd, -sd * sr, 8); PV[11] = 1;
      vbP.array.set(PV, s * 12); vbP.needsUpdate = true;
      flux(i, 0);
      slotObj[s] = i; objState[i] = 2;
    }).catch(() => { objState[i] = 3; }).finally(() => { busy = false; });
}


// ---- scene objects, drawn strictly in renderOrder
const il = (b, n, o) => new InterleavedBufferAttribute(b, n, o);
const body = (x, y, z, r) => ({ value: new Float32Array([x, y, z, r]) });
const vec = (x, y, z, w) => ({ value: new Float32Array([x, y, z, w]) });
const lite = (x, y, z, w) => { const l = Math.hypot(x, y, z); return vec(-x / l, -y / l, -z / l, w); };
put(new Mesh(gTri, mat(SH.V_FULL, SH.F_SKY, { U, tS }, 0)), 0).material.transparent = true;
put(new Points(geo(14000), mat(SH.V_STAR, SH.F_PT, { U }, 2)), 1);
put(new Mesh(quads(NRS, { a: il(vbS, 4, 0), b: il(vbS, 4, 4) }), mat(SH.V_CAT, SH.F_CAT, { U }, 2)), 2);
const mPhoto = put(new Mesh(quads(NSL, { a: il(vbP, 4, 0), b: il(vbP, 4, 4), c: il(vbP, 4, 8) }), mat(SH.V_PHOTO, SH.F_PHOTO, { U, tP: { value: phT.texture } }, 2)), 3);
const mLine = put(new Mesh(quads(NLV / 2, { a: il(vbL, 3, 0), b: il(vbL, 3, 3) }), mat(SH.V_LINE, SH.F_LINE, { U }, 2)), 4);
// bodies: [centre xyz, bounding radius, meshes...], re-ordered far to near every frame
const rock = (x, y, z, r, K, G, L) => put(new Mesh(gQuad, mat(SH.V_BODY, SH.F_ROCK, { U, tM, tN, B: body(x, y, z, r * 1.01), K, G, L })), 9);
const mSun = put(new Mesh(gQuad, mat(SH.V_BODY, SH.F_SUN, { U, tN, B: body(0, 0, 0, 147) })), 9);
const mTerra = put(new Mesh(gQuad, mat(SH.V_BODY, SH.F_TERRA, { U, tA, tB, tC, tT, tN, B: body(420, 0, 60, 6.21) })), 9);
const mMoon = rock(407, 3, 49, 1.6, vec(1, .96, .9, 2.1), vec(.7514, -.1734, .6358, .05), lite(420, 0, 60, 1.35));
const mG1 = rock(-190, 33, 890, 2.2, vec(1.15, .95, .7, .6), vec(-.94, -.31, -.13, .06), lite(-260, 25, 880, 1.6));
const mG2 = rock(-300, 19, 968, 1.5, vec(.85, .95, 1.08, 4), vec(.41, .06, -.91, .06), lite(-260, 25, 880, 1.6));
const mGiant = put(new Mesh(gQuad, mat(SH.V_BODY, SH.F_GIANT, { U, tG, tR, tN, B: body(-260, 25, 880, 23) })), 9);
const mRing = put(new Mesh(gQuad, mat(SH.V_BODY, SH.F_RING, { U, tR, tN, B: body(-260, 25, 880, 52.1) })), 9);
const mIce = put(new Mesh(quads(40000), mat(SH.V_ICE, SH.F_ICE, { U, tR })), 9);
const mIce2 = put(new Mesh(quads(30000), mat('#define NEARBY\n' + SH.V_ICE, SH.F_ICE, { U, tR })), 9);
const NRK = 170, rkA = new InstancedBufferAttribute(new Float32Array(NRK * 4), 4), rkB = new InstancedBufferAttribute(new Float32Array(NRK * 4), 4);
rkA.setUsage(DynamicDrawUsage); rkB.setUsage(DynamicDrawUsage);
const mRock = put(new Mesh(quads(NRK, { a: rkA, b: rkB }), mat(SH.V_ROCKS, SH.F_ROCKS, { U, tN })), 9);
const Z = vec(0, 1, 1, 0), tV = { value: null };
const NBB = body(2300, 500, -1700, 440);
const mNeb = put(new Mesh(gQuad, mat(SH.V_BODY, SH.F_NEB, { U, tN, B: NBB }, 0)));
const mNebC = put(new Mesh(gQuad, mat(SH.V_BODY, SH.F_NEBC, { U, tN, tV, Z, B: NBB })), 9);
const mNebS = put(new Points(geo(2200), mat(SH.V_NSTAR, SH.F_PT, { U, tN }, 2)), 9);
const mGal = put(new Mesh(gQuad, mat(SH.V_BODY, SH.F_GAL, { U, tX, B: body(-3600, 1900, 3800, 585) })), 9);
const mGalS = put(new Points(geo(50000), mat(SH.V_GSTAR, SH.F_PT, { U, tX }, 2)), 9);
const GRP = [[0, 0, 0, 147, mSun], [420, 0, 60, 6.3, mTerra], [407, 3, 49, 1.7, mMoon], [-190, 33, 890, 2.3, mG1], [-300, 19, 968, 1.6, mG2],
  [-260, 25, 880, 53, mGiant, mRing, mIce, mIce2, mRock], [2300, 500, -1700, 470, mNebC, mNebS], [-3600, 1900, 3800, 590, mGal, mGalS]];
const gd = new Float32Array(GRP.length);

// boulders drifting past the camera inside the rings: fixed orbits, wrapped round the viewer, sorted far to near
const rk = new Float32Array(NRK * 8), rkI = new Uint8Array(NRK), rkD = new Float32Array(NRK);
{
  let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < NRK; i++) {
    const z = rnd(), k = i * 8; rkI[i] = i;
    rk[k] = 33 + 15 * rnd(); rk[k + 1] = rnd() * .9; rk[k + 2] = (rnd() + rnd() + rnd() - 1.5) * .62 + (rnd() < .12 ? .8 : 0);
    rk[k + 3] = .035 + .05 * rnd() + .26 * Math.pow(z, 7); rk[k + 4] = rnd(); rk[k + 5] = rnd() * 1.6 - .8; rk[k + 6] = rnd();
  }
}
function boulders(px, py, pz) {
  const x = px + 260, y = py - 25, z = pz - 880, S = .45;
  const c = Math.atan2(x * B[15] + y * B[16] + z * B[17], x * B[9] + y * B[10] + z * B[11]) + .22;
  const a = rkA.array, b = rkB.array;
  for (let i = 0; i < NRK; i++) {
    const k = i * 8, r = rk[k];
    let d = rk[k + 1] + time * .03 / Math.pow(r / 30, 1.5) - c + S; d = d - Math.floor(d / (2 * S)) * 2 * S - S;
    const an = c + d, ca = Math.cos(an) * r, sa = Math.sin(an) * r, h = rk[k + 2];
    const wx = B[9] * ca + B[15] * sa + B[12] * h, wy = B[10] * ca + B[16] * sa + B[13] * h, wz = B[11] * ca + B[17] * sa + B[14] * h;
    rk[k + 7] = d; rkD[i] = (wx - x) * (wx - x) + (wy - y) * (wy - y) + (wz - z) * (wz - z);
  }
  for (let i = 1; i < NRK; i++) { const v = rkI[i], d = rkD[v]; let j = i - 1; while (j >= 0 && rkD[rkI[j]] < d) { rkI[j + 1] = rkI[j]; j--; } rkI[j + 1] = v; }
  for (let i = 0; i < NRK; i++) {
    const k = rkI[i] * 8, o = i * 4, r = rk[k], d = rk[k + 7], an = c + d, ca = Math.cos(an) * r, sa = Math.sin(an) * r, h = rk[k + 2];
    a[o] = B[9] * ca + B[15] * sa + B[12] * h - 260; a[o + 1] = B[10] * ca + B[16] * sa + B[13] * h + 25; a[o + 2] = B[11] * ca + B[17] * sa + B[14] * h + 880; a[o + 3] = rk[k + 3];
    b[o] = rk[k + 4]; b[o + 1] = rk[k + 5]; b[o + 2] = rk[k + 6]; b[o + 3] = Math.max(0, Math.min(1, (S - Math.abs(d)) / .08));
  }
  rkA.needsUpdate = rkB.needsUpdate = true;
}

// ---- post chain: scene -> quarter-size bright pass -> 3 halvings -> back up -> tone map
const NBL = 4, BL = [], VD = 3;
const quadPass = (fs, u, blend = 0) => put(new Mesh(gTri, mat(SH.V_POST, fs, u, blend)));
const pA = [], pB = vec(1, 0, 0, 0);
for (let i = 0; i < NBL * 2; i++) pA.push(vec(1, 1, 1, 1));
const hdrT = new WebGLRenderTarget(4, 4, HDR), volT = new WebGLRenderTarget(4, 4, { ...HDR, format: RGBAFormat, type: HalfFloatType, internalFormat: null });
for (let i = 0; i < NBL; i++) BL.push(new WebGLRenderTarget(4, 4, HDR));
tV.value = volT.texture;
const downs = BL.map((_, i) => quadPass(i ? SH.F_DOWN : SH.F_BRIGHT, { A: pA[i], B: pB, t: { value: (i ? BL[i - 1] : hdrT).texture } }));
const GLOW = !SKIP.has('down') && !SKIP.has('up'), ups = []; for (let i = NBL - 1; i > 0; i--) ups.push(quadPass(SH.F_UP, { A: pA[NBL + i], B: pB, t: { value: BL[i].texture }, w: { value: .9 } }, 2));
const fA = vec(1, 1, 1, 1), fC = vec(1, 1, 0, 0), fD = vec(1, 1, 0, 0), fG = vec(1, 1, 0, 0), fK = vec(1, 1, 0, 0), fJ = vec(0, 0, 0, 0);
const fin = quadPass(SH.F_FINAL, { A: fA, B: pB, C: fC, D: fD, G: fG, K: fK, J: fJ, t: { value: hdrT.texture }, tB: { value: BL[0].texture } });
// the dives: one target with depth, exactly as large as the picture drawn into it, so a tiled GPU touches no spare memory.
// Four samples a pixel (two on phones) keep fins and branches smooth. DT = the first kind of target that proves to work
let dvT = null, DT = null;
const tiny = new WebGLRenderTarget(8, 8, { ...HDR, depthBuffer: true }), none = new Scene(); none.matrixAutoUpdate = none.matrixWorldAutoUpdate = false;
const HALF = { ...HDR, format: RGBAFormat, type: HalfFloatType, internalFormat: null };
const deepT = (w, h, k) => new WebGLRenderTarget(w, h, { ...k[0], depthBuffer: true, samples: k[1], resolveDepthBuffer: false, storeMultisampledDepthBuffer: false });
function pickTarget() { // not every phone that offers a format can really draw it with several samples: clear one, resolve it and read it back
  const gl = rr.getContext(), px = new Float32Array(4), most = (f) => { const c = gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES), want = mob ? 2 : 4; let n = 0; if (c) for (let i = 0; i < c.length; i++) if (c[i] >= want && c[i] <= 4 && (!n || c[i] < n)) n = c[i]; return n; };
  const a = LOST ? 0 : most(gl.R11F_G11F_B10F), b = LOST ? 0 : most(gl.RGBA16F), list = [[HDR, a], [HALF, b], [HDR, 0], [HALF, 0]].filter((k, i) => i > 1 || k[1]);
  for (const k of list) {
    const t = deepT(16, 16, k); rr.setRenderTarget(t); let ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) == gl.FRAMEBUFFER_COMPLETE;
    if (ok) {
      rr.setClearColor(0x4080ff, 1); rr.clear(true, true, false); rr.setClearColor(0, 0); rr.render(none, cam); const n = t.samples; t.samples = 0; rr.setRenderTarget(t);
      gl.readPixels(8, 8, 1, 1, gl.RGBA, gl.FLOAT, px); t.samples = n; ok = px[2] > .9 && px[1] > px[0] + .1 && px[1] < .6; // blue, some green, less red
    }
    rr.setRenderTarget(null); t.dispose(); if (ok) { DT = k; break; }
  }
  while (gl.getError()) if (gl.isContextLost()) break;
  if (!DT) DT = [HDR, 0];
}
// both eyes side by side. three.js would resolve the samples after each eye, so it is told there are none until the last, empty, pass
function drawDive(k, E, vw, vh) {
  const w = vw * E; if (!DT) pickTarget(); if (!dvT) dvT = deepT(w, vh, DT); else if (dvT.width != w || dvT.height != vh) dvT.setSize(w, vh);
  const t = dvT, n = t.samples;
  t.scissorTest = false; t.viewport.set(0, 0, w, vh); rr.setRenderTarget(t); rr.clear(true, true, false); t.scissorTest = true;
  for (let e = 0; e < E; e++) {
    U.value = e ? UR : UL; t.viewport.set(e * vw, 0, vw, vh); t.scissor.set(e * vw, 0, vw, vh);
    rr.setRenderTarget(t); t.samples = 0; rr.render(sea.scene(k), cam); t.samples = n;
  }
  if (n) { t.scissorTest = false; t.viewport.set(0, 0, w, vh); rr.setRenderTarget(t); rr.render(none, cam); }
}
// ---- how sharp to draw. s = share of the full resolution. More than a quarter of the frames late within half a second: go down
// at once. No late frame for a while: try one step more, and if that fails go back and wait much longer before the next try,
// so it settles instead of swinging. space and sea each have their own, because they are not equally heavy
class Ladder {
  constructor(s) { this.s = s; this.bad = 9; this.wait = 4; this.hold = 2; this.rest = 1; this.t = this.n = this.miss = 0; this.up = 0; this.low = 0; }
  // ms = time since the last frame, due = what it should be; returns true when s has changed
  tick(ms, due, top) {
    const dt = Math.min(ms, 250) * .001; if (this.up > 0) this.up -= dt;
    if (this.rest > 0) { this.rest -= dt; return false; }
    this.t += dt; this.n++; if (ms > due * 1.3) this.miss++;
    if (this.t < .5) return false;
    const r = this.miss / this.n, t = this.t; this.t = this.n = this.miss = 0;
    if (r > .25) {
      if (this.up > 0) { this.bad = Math.min(this.bad, this.s); this.s -= .05; this.wait = Math.min(120, this.wait * 2.5); this.up = 0; }
      else { if (this.s <= .35) { this.low++; return false; } this.s -= r > .6 ? .1 : .05; this.bad = Math.min(this.bad, this.s + .05); }
      this.s = Math.max(.35, Math.round(this.s * 100) / 100); this.hold = this.wait; this.rest = .35; return true;
    }
    if (r > 0) { this.hold = Math.max(this.hold, .8); return false; }
    if ((this.hold -= t) > 0 || this.s >= top) return false;
    if (this.s >= this.bad - .001) this.bad = this.s + .05; // it held out here for a whole waiting time
    this.s = Math.min(top, Math.round((this.s + .05) * 100) / 100); this.up = 3; this.rest = .2; this.hold = this.s >= this.bad - .001 ? Math.max(3.2, this.wait) : .6; return true;
  }
}
let BLOOM = .42, smax = 1, CW = 0, CH = 0, dirty = true;

function resize() {
  const cw = Math.max(cv.clientWidth, cv.clientHeight);
  if (!cw) return;
  dirty = false;
  // lens headsets: slide each eye's image inward so the two centres sit IMGMM apart
  if (!shSet && (mob || FAR)) sh = Math.max(0, Math.min(.4, 1 - IMGMM / (cw * mmp())));
  label();
  const r = Math.min(devicePixelRatio || 1, 3);
  let w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r);
  const k = Math.min(1, 3840 / w, 2160 / h);
  w = Math.max(2, Math.round(w * k) & ~1); h = Math.max(2, Math.round(h * k) & ~1);
  const sm = mode || LOST ? 1 : 1.25; // lens correction magnifies the middle, so allow more pixels than the screen has
  if (w == CW && h == CH && sm == smax) return;
  CW = w; CH = h; smax = sm; if (!fix) { spaceL.s = Math.min(spaceL.s, sm); if (!deep) scale = spaceL.s; }
  rr.setSize(w, h, false);
  w = Math.ceil(w * sm / 2) * 2; h = Math.ceil(h * sm);
  hdrT.setSize(w, h); volT.setSize(Math.ceil(w / VD) + 2, Math.ceil(h / VD) + 1);
  for (let i = 0; i < NBL; i++) BL[i].setSize(Math.ceil(w / (4 << i)) + 2, Math.ceil(h / (4 << i)) + 1);
}
addEventListener('resize', () => { dirty = true; });

// ---- scene frames (must match the shader constants)
const B = new Float32Array(36);
function basis(o, x, y, z) {
  let l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
  l = Math.hypot(y, x);
  const bx = y / l, by = -x / l;
  B[o] = bx; B[o + 1] = by; B[o + 2] = 0;
  B[o + 3] = x; B[o + 4] = y; B[o + 5] = z;
  B[o + 6] = -z * by; B[o + 7] = z * bx; B[o + 8] = x * by - y * bx;
}
B[0] = B[4] = B[8] = 1;
basis(9, .35, 1, .15); basis(18, .3, 1, -.2); basis(27, -.877, .45, -.227);

// ---- tour: centre xyz, basis, radius, azimuth, elevation, orbit rate, look radius, look azimuth offset, look elevation, focus distance, exposure
const T = new Float32Array([
  420, 0, 60, 3, 6.45, 1.571, 1.2, 0, 1e5, -3.1416, -.2, 2.6, .8,
  420, 0, 60, 0, 17, 6.35, .3, -.031, 0, 0, 0, 13, 1,
  ...new Array(NDIVE * 13).fill(0), // the dives have their own cameras (ocean/index.js)
  407, 3, 49, 0, 4.3, 4.05, .5, .009, 17.3, -3.45, -.22, 3, 1.1,
  0, 0, 0, 0, 100, .5, .2, .02, 0, 0, 0, 78, .5,
  -260, 25, 880, 1, 105, 1.6, .3, .02, 0, 0, 0, 86, 1.2,
  -260, 25, 880, 1, 43, .54, .03, -.012, 37, .95, -.02, 5, 1.2,
  2300, 500, -1700, 0, 640, 2, .2, .02, 0, 0, 0, 520, 1.45,
  -3600, 1900, 3800, 2, 1050, 1, .6, .012, 0, 0, 0, 800, 1.7,
  420, 0, 60, 0, 40, 5.197, -0.129, .004, 1e5, 0, -0.129, 30, 1.6]);
const DV = 2, SKY = DV + NDIVE + 6, NSTOP = SKY + 1, TOP = DV + SEQ.indexOf(PEAK), dry = (a) => new Array(NDIVE).fill(a); // DV = first dive, right after the ocean world; TOP = the mountain
const diveOf = (i) => (i >= DV && i < DV + NDIVE ? SEQ[i - DV] : -1);
// movie pacing for the automatic tour: seconds per shot, and whether the move to the NEXT shot is a continuous glide (1) or a fade-through-black cut (0)
const DW = new Float32Array([40, 46, ...SEQ.map((k) => SCENES[k].len), 40, 42, 50, 56, 50, 56, 60]), GL = [1, 0, ...dry(0), 0, 0, 1, 0, 0, 0, 0];
let lid = 1, trT = 5, sf = 1, dol = 1, din = 1, tsc = 1; // din = how far out a shot in space begins
const T0 = new Float32Array(20); // when each stop was reached: its orbit starts from there, so every shot is seen as it was composed
const FLY = 1.7; // space is wide: every orbit runs this much faster than a comfortable walk round a model would
// head tracking state: latest sensor angles, smoothed orientation, reference orientation, roll, calibration timers
let ha = 0, hb = 0, hg = 0, hasO = false, head = true, href = false, hroll = 0, still = 0, armed = false;
// head movement: last raw pose, turning speed, native sensor from the Android app, seconds from sensor to screen, relative pose
let lqx = 0, lqy = 0, lqz = 0, lqw = 1, wx = 0, wy = 0, wz = 0, hseen = false, turn = 0;
let nat = window.Sky && window.Sky.q ? window.Sky : null;
const nq = new Float32Array(4), RQ = new Float32Array([0, 0, 0, 1]), LEAD = () => (FAR ? FAR.lead : .045);
let natOk = 0;
function readNative() {
  let t = ''; try { t = nat.q(); } catch (e) { return false; }
  if (!t) return ++natOk < 200;
  const v = t.split(','); for (let i = 0; i < 4; i++) nq[i] = +v[i];
  const n = Math.hypot(nq[0], nq[1], nq[2], nq[3]); if (!(n > .9 && n < 1.1)) return false;
  // both sensors must agree which way is down; if not, trust the browser's
  if (hb || hg) {
    const a = 2 * (nq[0] * nq[2] - nq[1] * nq[3]) + Math.cos(hb) * Math.sin(hg), b = 2 * (nq[1] * nq[2] + nq[0] * nq[3]) - Math.sin(hb);
    natBad = a * a + b * b > .12 ? natBad + 1 : 0; if (natBad > 90) return false;
  }
  return hasO = true;
}
let natBad = 0;
let hx = 0, hy = 0, hz = 0, hq = 1, qx0 = 0, qy0 = 0, qz0 = 0, qw0 = 1;
const TXT = [
  'Above the Sky', 'From low orbit the galaxy stretches overhead: a band of two hundred billion suns, split by dark lanes of dust.',
  'Ocean World', 'A thin blue shell of air, drifting cloud decks, and on the night side the faint glow of cities.',
  ...SEQ.flatMap((k) => [SCENES[k].title, SCENES[k].text]),
  'The Moon', 'Airless and ancient. Every crater is a record of an impact that the world next door has long since erased.',
  'The Star', 'Convection cells the size of continents boil across the surface while the corona streams into space.',
  'Ringed Giant', 'Storm bands wrap a world of gas. The rings cast their shadow across the cloud tops.',
  'Inside the Rings', 'Up close the rings are countless shards of water ice, each one a tiny moon on its own orbit.',
  'Emission Nebula', 'A stellar nursery. Hydrogen glows red and oxygen teal in the light of the newborn stars inside it.',
  'Spiral Galaxy', 'An island of stars a hundred thousand light-years across, turning once every quarter of a billion years.',
  'The Real Sky', 'Every star sits where it does in Earth\u2019s sky. Find the constellations and Messier objects, and zoom in like a telescope. Photos: DSS2 / CDS.'];

let time = 0, last = 0, cur = 0, prev = 0, tr = 1, ph = 0, auto = true, mode = mob || FAR ? 0 : 1, depth = .05, swap = 1;
let yaw = 0, pit = 0, tyaw = 0, tpit = 0, scale = mob ? (LOST > 1 ? .5 : .7) : 1, fade = 0, fix = false, skip = 0;
const spaceL = new Ladder(scale), seaL = new Ladder(mob ? (LOST > 1 ? .5 : .6) : 1);
let dx = 0, dy = 0, dz = 0, oaz = 0, oel = 0, zoom = 1, pad = false;
// body radius per stop: zoom scales the altitude above it
const RB = new Float32Array([6, 6, ...dry(0), 1.6, 30, 22, 22, 0, 0, 40]);
// headset lenses (FIYAPOO / VR Shinecon type: single PMMA lens per eye, sold as 100 degrees). The maker publishes no focal
// length or distortion figures: FOCAL and the default strength are estimates that together give the advertised width,
// and the calibration test lets the wearer correct the strength (lk) by eye. Keep in step with app/calib.html.
const FOCAL = 43, EDGE = 1.25;
// image spacing in mm: a little under the average 63 mm between eyes. Too wide forces eyes to turn outwards, which hurts;
// slightly narrow only brings infinity to about 2 m, which is where these lenses focus anyway.
const IMGMM = 61.5;
// colour spread of a PMMA lens (Abbe number 57.4), ray-traced over 30 plausible shapes: red +0.45 %, blue -0.69 %
const CAR = .0045, CAB = .0069;
// real width of the screen in mm, measured by the Android app; otherwise CSS pixel ~ 1/145 inch
let mmW = 0;
const mmp = () => { const w = Math.max(innerWidth, innerHeight), m = mmW / 2 / w; return m > .07 && m < .11 ? m : .0876; };
let lk = .35, lkSet = false, lg = .8, lx0 = 1, ly0 = 1, lp = 0;
const bend = (t) => t * (1 + lk * t * t * (1 + .35 * t * t));
// half the screen height as seen through the lens, as a tangent 
function lensSize() { lg = Math.max(.6, Math.min(1, Math.min(innerWidth, innerHeight) * mmp() / FOCAL)); }
// how much of the scene to render so the corrected picture reaches the edge of view: lx0, ly0 half size, lp lens centre
function lens(asp) {
  let r = EDGE; for (let i = 0; i < 6; i++) { const t = r * r; r -= (bend(r) - EDGE) / (1 + lk * t * (3 + 1.75 * t)); }
  r = Math.min(r, Math.hypot(lg, lg * asp * (1 + sh)));
  const f = bend(r) / r, a = Math.min(EDGE, lg * asp * (1 + sh) * f), b = Math.min(EDGE, lg * asp * (1 - sh) * f);
  lx0 = (a + b) / 2; ly0 = Math.min(EDGE, lg * f); lp = a / lx0 - 1;
}
let hasCal = false, sh = 0, shSet = false, cal = false, lab = false, ov = 0, ovOn = false, tyv = .52, hit = -2;
const S = new Float32Array(22);

function od(b, az, el) {
  const ce = Math.cos(el), x = ce * Math.cos(az), y = Math.sin(el), z = ce * Math.sin(az), o = b * 9;
  dx = B[o] * x + B[o + 3] * y + B[o + 6] * z;
  dy = B[o + 1] * x + B[o + 4] * y + B[o + 7] * z;
  dz = B[o + 2] * x + B[o + 5] * y + B[o + 8] * z;
}
// under water: life size, so the eyes are 63 mm apart at the standard depth setting (.05 x 1.26 m). The left stick shifts the viewer a little.
// More depth than that would shrink the animals, so the setting only goes up to WET there (69 mm).
const WET = .055, VW = new Float32Array(6), CP = new Float32Array(6), DD = 1.26, lim = (v, a) => (v < -a ? -a : v > a ? a : v);
function diveCam(k, o) {
  sea.view(k, VW); const free = mode || !hasO || !head, a = VW[3] + (free ? VW[4] : 0), b = free ? VW[5] : 0, s = Math.sin(a), c = Math.cos(a), q = Math.cos(b), x = lim(oaz * .4, .35);
  const up = pend >= 0 && diveOf(pend) < 0 ? 1 - sf : 0; // leaving for space he rises
  S[o] = VW[0] + c * x; S[o + 1] = VW[1] + lim(oel * .4, .3) + 2.4 * up * up; S[o + 2] = VW[2] - s * x;
  S[o + 3] = s * q; S[o + 4] = Math.sin(b); S[o + 5] = c * q; S[o + 6] = 0; S[o + 7] = 1; S[o + 8] = 0; S[o + 9] = DD;
  S[o + 10] = 1 + (SCENES[k].wade ? .7 * Math.exp(-sea.age(k) * .7) : 0); // bright foam at first, then the eye settles
}
function stopCam(i, o) {
  const dv = diveOf(i); if (dv >= 0) { diveCam(dv, o); return; }
  const k = i * 13, b = T[k + 3], az = T[k + 5] + T[k + 7] * FLY * (time - T0[i]) + oaz, zz = zoom * dol, r = RB[i] + (T[k + 4] - RB[i]) * zz, lr = T[k + 8];
  od(b, az, Math.max(-1.45, Math.min(1.45, T[k + 6] + oel)));
  const px = T[k] + dx * r, py = T[k + 1] + dy * r, pz = T[k + 2] + dz * r;
  od(b, az + T[k + 9], T[k + 10]);
  const fx = T[k] + dx * lr - px, fy = T[k + 1] + dy * lr - py, fz = T[k + 2] + dz * lr - pz, l = 1 / Math.hypot(fx, fy, fz);
  S[o] = px; S[o + 1] = py; S[o + 2] = pz;
  S[o + 3] = fx * l; S[o + 4] = fy * l; S[o + 5] = fz * l;
  S[o + 6] = B[b * 9 + 3]; S[o + 7] = B[b * 9 + 4]; S[o + 8] = B[b * 9 + 5];
  S[o + 9] = T[k + 11] * zz; S[o + 10] = T[k + 12];
}
// eye separation relative to the focus distance, eased at stops where ice or stars drift right past the viewer
const DF = new Float32Array([1, 1, ...dry(1), 1, 1, 1, .7, .85, 1, 1]);
function eye(A, sg, px, py, pz, rx, ry, rz, ux, uy, uz, fx, fy, fz, D, sep, tx, ty, vw, vh, tc) {
  A[0] = px; A[1] = py; A[2] = pz; A[3] = time;
  A[4] = rx; A[5] = ry; A[6] = rz; A[7] = sg * sep * .5;
  A[8] = ux; A[9] = uy; A[10] = uz; A[11] = tx;
  A[12] = fx; A[13] = fy; A[14] = fz; A[15] = ty;
  A[16] = sg * (mode ? depth * .5 / tc : -sh); A[20] = ov; A[17] = D; A[18] = 2 / vw * (mode == 2 ? .5 : 1); A[19] = 2 / vh;
}

// ---- captions and controls
const caps = $('.c'), bars = $('.b'), rets = $('.r s');
let capT = 0, uiT = 0;
let capOn = false, nameOn = false;
function showCap() { say(TXT[cur * 2], '', TXT[cur * 2 + 1], diveOf(cur) < 0 ? 14000 : 11000); }
function say(title, sci, text, ms) {
  for (let i = 0; i < 2; i++) {
    caps[i].children[0].textContent = title;
    caps[i].children[1].textContent = sci;
    caps[i].children[2].textContent = text;
    caps[i].className = sci ? 'c on n' : 'c on';
  }
  clearTimeout(capT); capT = setTimeout(hideCap, ms); capOn = true; nameOn = !!sci;
}
function hideCap() { for (let i = 0; i < 2; i++) caps[i].classList.remove('on'); capOn = nameOn = false; }
// between space and sea, and from one dive to the next, everything goes through the dark: pend = where to, fadeT = seconds to get there
// ---- sound: which scene is heard, where its main animal is, how fast the viewer moves
const snd = createSound(), SI = { age: 0, speed: 0, yaw: 0, vx: 0, vy: 0, vz: 1, near: 0 }, SID = ['reef', 'giants', 'midnight', 'vents', 'peak', 'wave', 'ski', 'salmon'], SPACE = Array.from({ length: 20 }, (_, i) => 'space' + (i < DV ? i : i - NDIVE + 5)) /* the names count five dives, as in the first versions */, STAR = [0, 0, 2, -1, 1], hp = new Float32Array(3), h0 = new Float32Array(3);
let mute = false; try { mute = !!localStorage.sky3dmute; } catch (e) {}
const hear = () => snd.volume(mute ? 0 : 1);
hear();
function listen(dt, x, y, z, fx, fz) {
  const k = diveOf(cur), v = Math.hypot(x - h0[0], y - h0[1], z - h0[2]) / Math.max(dt, .001); h0[0] = x; h0[1] = y; h0[2] = z; SI.near = 0;
  if (k >= 0 && v < 5) SI.speed += (v - SI.speed) * Math.min(1, dt * 3); else SI.speed = 0;
  SI.age = k >= 0 ? sea.age(k) : ph; SI.yaw = Math.atan2(fx, fz);
  if (k >= 0 && STAR[k] >= 0) { const w = sea.D[k].who[STAR[k]][3]; if (w.at(0, hp)) { const a = hp[0] - x, b = hp[1] - y, c = hp[2] - z, l = Math.hypot(a, b, c) || 1; SI.vx = a / l; SI.vy = b / l; SI.vz = c / l; SI.near = Math.max(0, Math.min(1, 1 - (l - w.r) / 8)); } }
  snd.scene(pend >= 0 ? '' : k >= 0 ? SID[k] : SPACE[cur], pend >= 0 ? fadeT : tr < 1 ? 8 : 3); snd.tick(dt, SI);
}
let pend = -1, fadeT = 1.2, wait = 0, sayI = 0;
function leave(n, sec) { pend = n; fadeT = sec; hideCap(); clearTimeout(capT); }
function arrive(k) { regain(); sea.enter(k); sea.view(k, VW); sea.splash(k, VW); sayI = 0; seen.fill(-99); lookId = -1; }
function go(n, film) {
  n = (n + NSTOP) % NSTOP;
  if (film != 2 && (diveOf(n) >= 0 || diveOf(cur) >= 0)) { if (n != cur || pend >= 0) leave(n, diveOf(n) >= 0 && cur < 2 ? 2 : 1.4); return; }
  pend = -1;
  // film = 2: hard cut made while the picture is black; 1: slow cinematic glide; otherwise a quick manual move
  if (n != cur) T0[n] = time; prev = cur; cur = n; tr = 0; ph = 0; tyaw = tpit = 0;
  trT = film == 1 ? 10 : 5; din = film == 2 ? 1.6 : 1;
  if (film == 2) { prev = cur; tr = 1; oaz = oel = 0; zoom = 1; dol = 1.6; href = false; gmOff = fadeT < 2; if (diveOf(cur) >= 0) arrive(diveOf(cur)); label(); } // the cut happens in the dark: the next scene starts wherever the viewer is facing
  hideCap();
  clearTimeout(capT); capT = setTimeout(showCap, film == 2 ? 3500 : trT * 750);
}
const MODES = ['VR headset', 'Full SBS', 'Half SBS', '2D'];
const BTN = ['p', '◀', 'n', '▶', 'a', 'Auto', 'm', '', 'd-', 'Depth −', 'd+', 'Depth +', 'x', 'Swap eyes', 'h', 'Head tracking', 'c', 'Recentre', 'k', 'Calibrate', 's+', 'Eyes closer', 's-', 'Eyes apart', 'l', 'Sky labels', 'e', 'Dive', 't', 'Mountain', 'f', 'Fullscreen', 'o', ''];
// two buttons that change with the place: into the sea or up from it, onto the mountain or away from it
const wayE = () => (diveOf(cur) < 0 || cur == TOP ? 'Dive' : 'Surface'), wayT = () => (cur == TOP ? 'To space' : 'Mountain');
function label() {
  document.body.className = ['vr', '', 'm2', 'm1'][mode] + (uiT ? ' ui' : '') + (ovOn ? ' lb' : '') + (cal ? ' cal' : '') + (wait > .4 ? ' dn' : '');
  const hwp = Math.max(innerWidth, innerHeight) / 4;
  lensSize();
  document.body.style.setProperty('--k', (mode ? 0 : sh * hwp) + 'px');
  // headset text floats just in front of the scene's subject, so it never sits behind what it overlaps
  spx = (mode ? 0 : (sh + (diveOf(cur) < 0 ? depth * .65 : Math.min(depth, WET) * 1.05) / (lg * Math.max(innerWidth, innerHeight) / 2 / Math.min(innerWidth, innerHeight))) * hwp);
  document.body.style.setProperty('--s', spx + 'px');
  for (let i = 0; i < 2; i++) {
    bars[i].children[2].textContent = auto ? 'Auto ✓' : 'Auto ✗';
    bars[i].children[3].textContent = MODES[mode];
    bars[i].children[BTN.indexOf('e') / 2].textContent = wayE(); bars[i].children[BTN.indexOf('t') / 2].textContent = wayT(); bars[i].children[BTN.indexOf('o') / 2].textContent = mute ? 'Sound ✗' : 'Sound ✓';
  }
}
for (let j = 0; j < 2; j++) for (let i = 0; i < BTN.length; i += 2) {
  const b = document.createElement('button'); b.dataset.a = BTN[i]; b.textContent = BTN[i + 1]; bars[j].appendChild(b);
}
function act(a) {
  if (a == 'p') go((pend < 0 ? cur : pend) - 1);
  else if (a == 'n') go((pend < 0 ? cur : pend) + 1);
  else if (a == 'e') go(wayE() == 'Dive' ? DV : 1);
  else if (a == 't') go(cur == TOP ? 1 : TOP);
  else if (a == 'a') auto = !auto;
  else if (a == 'o') { mute = !mute; hear(); try { localStorage.sky3dmute = mute ? 1 : ''; } catch (e) {} }
  else if (a == 'm') { mode = (mode + 1) % 4; dirty = true; }
  else if (a == 'd-') depth = Math.max(0, depth - .01);
  else if (a == 'd+') depth = Math.min(.12, depth + .01);
  else if (a == 'x') swap = -swap;
  else if (a == 'l') lab = !lab;
  else if (a == 'k') { if (hasCal) { location.href = 'calib.html'; return; } cal = !cal; still = 0; armed = false; }
  else if (a == 'h') { head = !head; href = false; }
  else if (a == 'c') { href = false; tyaw = tpit = 0; }
  else if (a == 's+') { sh = Math.min(.4, sh + .01); shSet = true; }
  else if (a == 's-') { sh = Math.max(0, sh - .01); shSet = true; }
  else if (a == 'r') { tyaw = tpit = oaz = oel = 0; zoom = 1; }
  else if (a == 'f') { document.fullscreenElement ? document.exitFullscreen() : full(); }
  save();
  label();
}
function save() { try { localStorage.sky3d3 = mode + ',' + depth + ',' + (shSet ? sh : '') + ',' + swap + (lkSet ? ',' + lk : ''); } catch (e) {} }
// fullscreen with the display cutout covered and landscape locked, so the eye split sits on the physical screen centre
function full() {
  const d = document.documentElement;
  if (!document.fullscreenElement && d.requestFullscreen)
    d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {});
}
if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(() => {});
// keep the screen awake: hold a wake lock and take it again whenever the browser drops it
let wl = null;
function keepOn() {
  if (!wl && navigator.wakeLock && document.visibilityState == 'visible')
    navigator.wakeLock.request('screen').then((l) => { wl = l; l.onrelease = () => { wl = null; }; }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { keepOn(); if (document.hidden) snd.pause(); else snd.resume(); });
document.addEventListener('fullscreenchange', keepOn);
setInterval(keepOn, 15000);
keepOn();
function wake() {
  keepOn();
  clearTimeout(uiT); uiT = setTimeout(() => { uiT = 0; label(); }, 4000); label();
}
for (const e of ['pointerdown', 'click', 'keydown']) addEventListener(e, () => snd.start());
if (window.App || window.Sky) setTimeout(() => snd.start(), 1500); // the Android app may play without a tap
addEventListener('click', (e) => { const a = e.target.dataset && e.target.dataset.a; if (a) act(a); wake(); });
addEventListener('keydown', (e) => {
  const a = { ArrowLeft: 'p', ArrowRight: 'n', ' ': 'a', m: 'm', '[': 'd-', ']': 'd+', x: 'x', f: 'f', l: 'l', ',': 's-', '.': 's+', k: 'k', d: 'e', o: 'o' }[e.key];
  if (a) act(a);
});
// ---- gamepad: left stick orbits, right stick looks, triggers zoom
const BM = ['n', 'p', 'm', 'a', 'p', 'n', '', '', 'x', 'u', 'l', 'r', 'd+', 'd-', 'p', 'n'], PB = new Uint8Array(16);
const zoomBy = (v) => { const d = diveOf(cur) >= 0; zoom = Math.max(d ? .5 : cur == SKY ? .3 : .45, Math.min(d ? 1 : 3, zoom * Math.exp(v))); };
const dzn = (v) => (Math.abs(v) < .15 ? 0 : v);
addEventListener('gamepadconnected', () => { pad = true; });
function poll(dt) {
  const g = navigator.getGamepads();
  let p = null;
  for (let i = 0; i < g.length; i++) if (g[i] && g[i].connected) { p = g[i]; break; }
  if (!p) { pad = false; return; }
  const a = p.axes, b = p.buttons;
  const x = dzn(a[0] || 0), y = dzn(a[1] || 0), u = dzn(a[2] || 0), v = dzn(a[3] || 0);
  const z = (b[6] ? b[6].value : 0) - (b[7] ? b[7].value : 0);
  oaz += x * dt * 1.2; oel = Math.max(-1.4, Math.min(1.4, oel - y * dt));
  tyaw += u * dt * 2.9 * tyv; tpit = Math.max(-1.5, Math.min(1.5, tpit - v * dt * 2.9 * tyv));
  zoomBy(z * dt * 1.2);
  if (x || y || u || v || z) ph = Math.min(ph, DW[cur] - 8);
  for (let i = 0; i < 16; i++) {
    const d = b[i] && b[i].pressed ? 1 : 0;
    if (d && !PB[i] && BM[i]) { const h = b[8] && b[8].pressed; if (h && i > 13) act(i == 14 ? 's-' : 's+'); else if (h && !i) act('k'); else if (BM[i] != 'u' && !(i == 8)) act(BM[i]); wake(); }
    PB[i] = d;
  }
}
// phone orientation sensors drive head tracking; the first reading on an uncalibrated headset opens calibration
addEventListener('deviceorientation', (e) => {
  if (e.alpha == null) return;
  ha = e.alpha * .0174533; hb = e.beta * .0174533; hg = e.gamma * .0174533;
  hasO = true;
});
let drag = false, lx = 0, ly = 0;
cv.addEventListener('pointerdown', (e) => { drag = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); keepOn(); if (mob) full(); });
cv.addEventListener('pointermove', (e) => {
  if (drag) { tyaw += (e.clientX - lx) * .0077 * tyv; tpit = Math.max(-1.5, Math.min(1.5, tpit - (e.clientY - ly) * .0077 * tyv)); lx = e.clientX; ly = e.clientY; }
});
cv.addEventListener('wheel', (e) => { zoomBy(e.deltaY * .001); ph = Math.min(ph, DW[cur] - 8); }, { passive: true });
cv.addEventListener('pointerup', () => { drag = false; });
cv.addEventListener('pointercancel', () => { drag = false; });
{
  try { mmW = +(new URLSearchParams(location.search).get('mm') || localStorage.sky3dmm || 0); if (mmW) localStorage.sky3dmm = mmW; } catch (e) {}
  try { const v = localStorage.sky3d3.split(','); mode = +v[0] % 4; depth = +v[1] || 0; if (v[2]) { sh = +v[2]; shSet = true; } swap = +v[3] < 0 ? -1 : 1; if (v[4]) { lk = Math.max(0, Math.min(.8, +v[4] || 0)); lkSet = true; } } catch (e) {}
if (mob && location.protocol != 'file:') fetch('calib.html', { method: 'HEAD' }).then((r) => {
  // calculated defaults suit the headset, so the test is offered in the menu instead of being forced
  hasCal = r.ok;
}).catch(() => {});
  const q = new URLSearchParams(location.search);
  if (q.has('stop')) { cur = prev = +q.get('stop') % NSTOP; auto = false; if (diveOf(cur) >= 0) { pend = cur; cur = prev = 1; sf = 0; } }
  else if (BACK >= 0 && BACK < NSTOP) { cur = prev = BACK; if (diveOf(cur) >= 0) { pend = cur; cur = prev = 1; sf = 0; } }
  if (q.has('mode')) mode = +q.get('mode') % 4;
  if (q.has('t')) time = +q.get('t');
  if (q.has('z')) zoom = +q.get('z');
  if (q.has('y')) tyaw = +q.get('y');
  if (q.has('p')) tpit = +q.get('p');
  if (q.has('q')) { fix = true; scale = +q.get('q') || 1; }
}
label();
// opening title card: up at once, timed from the moment the picture is ready
if (auto) for (let i = 0; i < 2; i++) { caps[i].children[0].textContent = 'Skywalk'; caps[i].children[2].textContent = AGAIN ? 'The graphics stopped, so this is a new start with lighter settings.' : mode ? 'A journey from home to the galaxies' : 'Turn your head to look around. Rest your gaze on a distant world to fly there. Look down for the menu.'; caps[i].classList.add('on'); }
function begin(shown) {
  if (auto) capT = setTimeout(() => { hideCap(); capT = setTimeout(showCap, 2500); }, Math.max(4000, 7000 - shown));
  else if (pend < 0) showCap();
}

// ---- hands-free exploring: rest the gaze on a world to fly there, look down for a menu, hold on a deep-sky object to zoom in
const BOD = new Float32Array([420, 0, 60, 6, 407, 3, 49, 1.6, 0, 0, 0, 30, -260, 25, 880, 22, 2300, 500, -1700, 300, -3600, 1900, 3800, 480]);
const SP = DV + NDIVE, BSTOP = [1, SP, SP + 1, SP + 2, SP + 4, SP + 5, DV], AT = [0, 0, ...dry(-1), 1, 2, 3, 3, 4, 5, -1]; // body -> stop (6 = down into the ocean), stop -> body
const zs = $('.z'), gm = $('.g'), MENU = ['p', '◀ Back', 'a', '', 'n', 'Next ▶', 'v', 'Centre', 'k', 'Adjust', 'e', '', 't', ''];
const NG = MENU.length / 2, gi = [], NL = NG - 2; // the last two, Dive and Mountain, sit in a second row
for (let e = 0; e < 2; e++) for (let i = 0; i < NG; i++) { const d = document.createElement('div'); d.textContent = MENU[i * 2 + 1]; gm[e].appendChild(d); gi.push(d); }
let gzId = -1, gzUsed = -1, gzT = 0, gzLost = 0, gmOn = false, gmOff = false, gmT = 0, gmYaw = 0, spx = 0, gScope = false, scT = 0, scLost = 0;
// screen offset (half screen heights) of a point the lens shows at tangent t
function unbend(t) { let r = t; for (let i = 0; i < 5; i++) { const q = r * r; r -= (bend(r) - t) / (1 + lk * q * (3 + 1.75 * q)); } return t > 1e-5 ? r / t / lg : 1 / lg; }
function setGaze(id) {
  gzId = id; gzT = 0;
  if (id >= 0) document.body.style.setProperty('--t', id < 10 ? '2.2s' : '1.4s');
  for (let i = 0; i < gi.length; i++) gi[i].className = i % NG == id - 10 ? 'on' : '';
  const t = id == 6 ? 'Dive into the ocean' : id >= 0 && id < 10 ? TXT[BSTOP[id] * 2] : '';
  for (let e = 0; e < 2; e++) { zs[e].children[1].textContent = t; zs[e].className = id < 0 ? 'z' : id < 10 ? 'z on' : 'z on m'; }
}
function menu(on) { gmOn = on; gm[0].className = gm[1].className = on ? 'g on' : 'g'; if (!on) setGaze(-1); }
function gaze(dt, px, py, pz, gx, gy, gz) {
  if (mode || !hasO || !head || cal) { if (gzId >= 0 || gmOn) menu(false); return; }
  const x = RQ[0], y = RQ[1], z = RQ[2], w = RQ[3];
  const ax = -2 * (x * z + y * w), ay = -2 * (y * z - x * w), az = 1 - 2 * (x * x + y * y); // forward: x right, y up, az towards the reference
  let id = -1;
  // under water there is much to see below, so the menu lies deeper: it opens at 52 degrees down and closes at 46
  // after a menu choice brought him to a new place it stays shut until he has looked up once
  if (gmOff && ay > -.4) gmOff = false;
  const wet = diveOf(cur) >= 0, show = !gmOff && ay < (wet ? (gmOn ? -.72 : -.79) : gmOn ? -.36 : -.5);
  if (show != gmOn) {
    gmOn = show; gmT = 0; gmYaw = Math.atan2(ax, az); gm[0].className = gm[1].className = show ? 'g on' : 'g';
    gi[1].textContent = gi[NG + 1].textContent = auto ? 'Stay' : 'Film';
    gi[NL].textContent = gi[NG + NL].textContent = wayE(); gi[NL + 1].textContent = gi[NG + NL + 1].textContent = wayT();
  }
  if (gmOn) {
    gmT += dt; let bd = wet && gmT < .8 ? 9 : .9925; // a glance down picks nothing
    const W4 = Math.max(innerWidth, innerHeight) / 4, H2 = Math.min(innerWidth, innerHeight) / 2;
    for (let i = 0; i < NG; i++) {
      const low = i >= NL, h = wet ? (low ? .358 : .545) : low ? .53 : .743, a = gmYaw + (low ? (i - NL - .5) * (wet ? 1.1 : .62) : (i - (NL - 1) / 2) * (wet ? .55 : .41)), dx = Math.sin(a) * h, dy = wet ? (low ? -.934 : -.839) : low ? -.848 : -.669, dz = -Math.cos(a) * h; // the second row lies below the first
      // reference frame -> head frame (inverse rotation)
      const tx = 2 * (y * dz - z * dy), ty = 2 * (z * dx - x * dz), tz = 2 * (x * dy - y * dx);
      const vx = dx - w * tx + (y * tz - z * ty), vy = dy - w * ty + (z * tx - x * tz), vz = -(dz - w * tz + (x * ty - y * tx));
      if (vz > bd) { bd = vz; id = 10 + i; }
      const ok = vz > .5, u = vx / vz, v = vy / vz, f = ok ? unbend(Math.hypot(u, v)) * H2 : 0;
      for (let e = 0; e < 2; e++) gi[e * NG + i].style.transform = ok ? 'translate(-50%,-50%) translate(' + (W4 + (e ? -spx : spx) + u * f).toFixed(1) + 'px,' + (H2 - v * f).toFixed(1) + 'px)' : 'translate(-999px,0)';
    }
  } else if (az < .985 && tr >= 1 && sf >= 1 && diveOf(cur) < 0) {
    // worlds seen from here, if the viewer has turned to look at one and nothing stands in front of it
    let bd = 0;
    for (let i = 0; i < 6; i++) {
      if (i == AT[cur]) continue;
      const k = i * 4, ex = BOD[k] - px, ey = BOD[k + 1] - py, ez = BOD[k + 2] - pz, d = Math.hypot(ex, ey, ez), c = (ex * gx + ey * gy + ez * gz) / d;
      const r = Math.min(.3, Math.max(.07, BOD[k + 3] / d * .8)), m = c - Math.cos(r);
      if (m <= 0 || m < bd) continue;
      let clear = true;
      for (let j = 0; j < 4 && clear; j++) {
        if (j == i) continue;
        const q = j * 4, ox = BOD[q] - px, oy = BOD[q + 1] - py, oz = BOD[q + 2] - pz, t = (ox * ex + oy * ey + oz * ez) / d;
        if (t > 0 && t < d && ox * ox + oy * oy + oz * oz - t * t < BOD[q + 3] * BOD[q + 3]) clear = false;
      }
      if (clear) { bd = m; id = i; }
    }
    // the ocean world itself, seen from its own stop: rest the gaze on it, away from the middle of the scene, to go below
    if (id < 0 && cur == 1) { const ex = 420 - px, ey = -py, ez = 60 - pz, f = ex * gx + ey * gy + ez * gz; if (f > 0 && ex * ex + ey * ey + ez * ez - f * f < 34) id = 6; }
  }
  if (id >= 0 && id == gzUsed) id = -1; else gzUsed = -1; // look away before the same thing can fire again
  if (id != gzId) { if (id < 0 && gzId >= 0 && (gzLost += dt) < .3) return; setGaze(id); }
  gzLost = 0;
  if (id >= 0 && (gzT += dt) > (id < 10 ? 2.4 : 1.6)) {
    setGaze(-1); gzUsed = id;
    if (id < 10) { go(BSTOP[id]); turn = 5; }
    else {
      const a = MENU[(id - 10) * 2];
      if (a == 'v') turn = 2.5; else { act(a); if (a != 'a' && a != 'k') turn = 5; }
      gi[1].textContent = gi[NG + 1].textContent = auto ? 'Stay' : 'Film';
    }
  }
  // the telescope: a steady gaze on a photographed object draws it closer
  if (cur == SKY && tr >= 1 && !gmOn && hit >= 0 && hit < NM) { scLost = 0; if ((scT += dt) > 1.6) gScope = true; }
  else if ((scLost += dt) > .7) { scT = 0; if (gScope && Math.abs(zoom - 1) < .01) { gScope = false; zoom = 1; } }
  if (gScope) zoom += ((scLost > .7 || cur != SKY ? 1 : .66) - zoom) * (1 - Math.exp(-dt * 1.1));
}

// ---- the sea: loading, captions that follow what is in view, and the name of whatever the viewer looks at for about a second
const Q0 = mob ? (LOST > 1 ? .4 : .6) : 1;
let seaQ = Q0, seaS = 9, seaLow = 9, seaN = 0, seaPay = 1, bgLoad = loop, heavy = false, lookId = -1, lookT = 0, lookN = 0, deep = false;
const sea = createSea({ rr, U, tN, cam, quality: seaQ, target: () => tiny, off: LOST > 2, mark, skip: SKIP }), seen = new Float32Array(32).fill(-99);
function setSea(q) { seaQ = q; for (let k = 0; k < NDIVE; k++) sea.setQuality(k, q); }
// a dive that held a good resolution from start to end earns one step of detail back, in the dark between two dives. If that was too
// much the next try waits twice as long
function regain() {
  if (seaQ < Q0 && seaLow < 9 && (seaLow >= .6 ? ++seaN : seaN = 0) >= seaPay) { setSea(Math.min(Q0, seaQ + .2)); seaN = 0; seaPay = Math.min(8, seaPay * 2); seaS = 9; }
  seaLow = 9;
}
let ease = 0; // frames to leave alone after a long step
function prepare() { // one step a frame while the film runs, except while the head turns; much more when somebody waits in the dark
  let k = diveOf(pend), rush = k >= 0 && sf <= 0; if (k < 0 || sea.ready(k)) { k = 0; rush = false; while (k < NDIVE && (sea.ready(k) || sea.failed(k))) k++; }
  if (k == NDIVE || (!rush && LOST && time < 20)) return; // after trouble the first scene comes up on its own
  if ((!rush && (ease-- > 0 || fade < 1 || (!mode && Math.hypot(wx, wy, wz) > .6)))) return;
  const t = performance.now(), w = sea.work(k, rush ? 40 : 2), d = performance.now() - t; heavy = d > 5 || w == 2; ease = rush ? 0 : d > 12 ? 8 : heavy ? 3 : 0;
  if (sea.ready(k) || sea.failed(k)) here = -1;
}
let here = -1, frames = 0;
function guide(k, dt) {
  const s = SCENES[k], a = sea.age(k);
  if (sayI < s.says.length && a > s.says[sayI][0]) { const c = s.says[sayI++]; if (pend < 0 && a < c[0] + 2) say(c[1], '', c[2], 11000); }
  lookT += dt; if (++lookN % 6) return;
  // on a flat screen names come up only when the viewer looks round by himself
  const w = pend < 0 && ((!mode && hasO && head) || !auto || Math.abs(yaw) + Math.abs(pit) > .06) && !gmOn && !cal ? sea.look(k, CP) : -1;
  if (w != lookId) { lookId = w; lookT = 0; }
  if (w >= 0 && lookT > 1 && (!capOn || nameOn) && a - seen[w] > 45 && a > 3) { const e = sea.D[k].who[w]; seen[w] = a; say(e[0], e[1], e[2], 7000); }
}

// ---- frame
// time between two refreshes of the screen, from the shorter ones among the last 48, and what we aim for: every refresh or every other
let period = 16.7, due = 16.7, rT = 0, rN = 0; const rA = new Float32Array(48);
function refresh(now) {
  const d = now - rT; rT = now; if (d < 4 || d > 60) return; rA[rN++] = d;
  if (rN == 48) { rN = 0; rA.sort(); period = Math.min(17, rA[12]); due = period * Math.ceil(12.5 / period - .02); }
}
function frame(now) {
  if (loop) requestAnimationFrame(frame);
  // on 90/120 Hz panels render every other refresh: an even 45-60 fps beats an uneven 120
  if (loop) { refresh(now); if (last && now - last < due - period * .5) return; }
  if (dirty) resize();
  const ms = last ? now - last : 16.7; last = now;
  const dt = Math.min(ms * .001, .1) * tsc;
  time += dt; fade = Math.min(1, fade + dt * .5);
  if (bgLoad) prepare();
  if (here != cur && (diveOf(pend) < 0 || sf > 0) && ++frames > 3) { let b = true; for (let k = 0; k < NDIVE; k++) if (sea.share(k) > 0 && !sea.ready(k) && !sea.failed(k)) b = false; if (b) { here = cur; mark('r:' + cur); } }

  // picture quality follows the frame rate. Frames that carried a big loading step, and the one after, say nothing about the picture
  if (heavy) { heavy = false; skip = 2; }
  if (skip) skip--;
  else if (!fix && loop && fade >= 1) {
    const L = deep ? seaL : spaceL; if (L.tick(ms, due, deep ? 1 : smax)) scale = L.s; if (deep) seaLow = Math.min(seaLow, L.s);
    // the sea has a second lever: fewer far animals and grains when it has to go low
    if (deep && seaQ > .2 && (L.s < .5 || L.low) && L.s < seaS - .001 + (L.low ? 1 : 0)) { seaS = L.s; L.low = 0; setSea(Math.max(.2, seaQ - .2)); }
  }

  // tour
  if (pad) poll(dt);
  if (tr < 1) { const q = Math.exp(-dt * 3); oaz *= q; oel *= q; zoom = 1 + (zoom - 1) * q; }
  // automatic tour plays like a film: each shot slowly pushes in, then either glides on or fades through black to the next
  if (auto && pend < 0) {
    ph += dt;
    if (ph > DW[cur]) { if (GL[cur]) go(cur + 1, 1); else leave((cur + 1) % NSTOP, 2.5); }
  }
  if (pend >= 0 && sf <= 0) {
    while (diveOf(pend) >= 0 && sea.failed(diveOf(pend))) pend = pend + 1;
    if (diveOf(pend) < 0 || sea.ready(diveOf(pend))) { go(pend, 2); if (wait) { wait = 0; document.body.classList.remove('dn'); } }
    else { if (gmOn) menu(false); if ((wait += dt) > .4) document.body.classList.add('dn'); if (wait > 30) { sea.giveUp(diveOf(pend)); wait = 15; } rr.setRenderTarget(null); rr.clear(true, false, false); return; }
  }
  const dv = diveOf(cur);
  // space and sea are not equally heavy, so each keeps its own resolution
  if (deep != (dv >= 0)) { deep = !deep; const L = deep ? seaL : spaceL; if (!fix) scale = L.s; L.t = L.n = L.miss = 0; L.rest = .6; }
  sf = pend >= 0 ? Math.max(0, sf - dt / fadeT) : Math.min(1, sf + dt / 3);
  const shot = Math.min(1, ph / DW[cur]);
  // in space a shot comes in fast from far out and slows down as it gets close; on the way into the sea or up to the mountain it falls towards the planet
  const fall = pend >= 0 && dv < 0 && diveOf(pend) >= 0 && cur < 2, near = 1 - shot;
  dol += ((fall ? .25 : auto ? .8 + (din - .8) * near * near * Math.sqrt(near) : 1) - dol) * (1 - Math.exp(-dt * (fall ? .9 : 1.2)));
  if (!auto && pend < 0 && dv >= 0 && sea.age(dv) > SCENES[dv].len + 25) leave(cur, 2.5); // the way is walked: from the start again
  tr = Math.min(1, tr + dt / trT);
  const s = tr * tr * tr * (tr * (tr * 6 - 15) + 10), s1 = 1 - s;
  stopCam(prev, 0); stopCam(cur, 11);
  let px = S[0] * s1 + S[11] * s, py = S[1] * s1 + S[12] * s, pz = S[2] * s1 + S[13] * s;
  if (tr < 1 && dv < 0) { // round a body, not through it: from one direction to the other on an arc, while the distance changes
    const a = prev * 13, b = cur * 13, X = T[b], Y = T[b + 1], Z = T[b + 2];
    if (T[a] == X && T[a + 1] == Y && T[a + 2] == Z) {
      const ax = S[0] - X, ay = S[1] - Y, az = S[2] - Z, bx = S[11] - X, by = S[12] - Y, bz = S[13] - Z, la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz), w = Math.acos(Math.max(-.999, Math.min(.9999, (ax * bx + ay * by + az * bz) / (la * lb)))), q = 1 / Math.sin(w), u = Math.sin(s1 * w) * q / la, v = Math.sin(s * w) * q / lb;
      let ex = ax * u + bx * v, ey = ay * u + by * v, ez = az * u + bz * v; const r = Math.exp(Math.log(la) * s1 + Math.log(lb) * s) / Math.hypot(ex, ey, ez); px = X + ex * r; py = Y + ey * r; pz = Z + ez * r;
    }
  }
  let fx = S[3] * s1 + S[14] * s, fy = S[4] * s1 + S[15] * s, fz = S[5] * s1 + S[16] * s;
  let ux = S[6] * s1 + S[17] * s, uy = S[7] * s1 + S[18] * s, uz = S[8] * s1 + S[19] * s;
  const D = Math.exp(Math.log(S[9]) * s1 + Math.log(S[20]) * s), ex = S[10] * s1 + S[21] * s;
  let l = 1 / Math.hypot(fx, fy, fz); fx *= l; fy *= l; fz *= l;
  let rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx;
  l = 1 / Math.hypot(rx, ry, rz); rx *= l; ry *= l; rz *= l;
  ux = fy * rz - fz * ry; uy = fz * rx - fx * rz; uz = fx * ry - fy * rx;
  // look-around offset
  const kk = 1 - Math.exp(-dt * 8);
  yaw += (tyaw - yaw) * kk; pit += (tpit - pit) * kk;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
  let gx = fx * cp * cy + rx * sy * cp + ux * sp, gy = fy * cp * cy + ry * sy * cp + uy * sp, gz = fz * cp * cy + rz * sy * cp + uz * sp;
  rx = uy * gz - uz * gy; ry = uz * gx - ux * gz; rz = ux * gy - uy * gx;
  l = 1 / Math.hypot(rx, ry, rz); rx *= l; ry *= l; rz *= l;
  ux = gy * rz - gz * ry; uy = gz * rx - gx * rz; uz = gx * ry - gy * rx;

  // head tracking: phone orientation -> rotation relative to where the viewer faced at the last recentre
  if (nat && !readNative()) nat = null;
  if (hasO) {
    let x, y, z, w;
    if (nat) {
      // full-precision fused sensor from the Android app, turned from z-up to y-up
      x = nq[0]; y = nq[2]; z = -nq[1]; w = nq[3];
    } else {
      const c1 = Math.cos(hb / 2), s1 = Math.sin(hb / 2), c2 = Math.cos(ha / 2), s2 = Math.sin(ha / 2), c3 = Math.cos(hg / 2), s3 = -Math.sin(hg / 2);
      x = s1 * c2 * c3 + c1 * s2 * s3; y = c1 * s2 * c3 - s1 * c2 * s3; z = c1 * c2 * s3 - s1 * s2 * c3; w = c1 * c2 * c3 + s1 * s2 * s3;
    }
    // camera looks out of the back of the phone, then undo the screen's rotation
    let x1 = .7071068 * (x - w), y1 = .7071068 * (y - z), z1 = .7071068 * (z + y), w1 = .7071068 * (w + x);
    const o = (screen.orientation ? screen.orientation.angle : 0) * .00872665, so = -Math.sin(o), co = Math.cos(o);
    x = co * x1 + y1 * so; y = co * y1 - x1 * so; z = w1 * so + co * z1; w = w1 * co - z1 * so;
    if (!hseen) { hseen = true; hx = lqx = x; hy = lqy = y; hz = lqz = z; hq = lqw = w; }
    if (hx * x + hy * y + hz * z + hq * w < 0) { x = -x; y = -y; z = -z; w = -w; }
    if (nat && dt > .001) {
      // turning speed of the head, from one frame to the next
      const sg = (lqx * x + lqy * y + lqz * z + lqw * w < 0 ? -2 : 2) / dt, kw = 1 - Math.exp(-dt * 25);
      wx += (sg * (lqw * x - lqx * w - lqy * z + lqz * y) - wx) * kw;
      wy += (sg * (lqw * y - lqy * w - lqz * x + lqx * z) - wy) * kw;
      wz += (sg * (lqw * z - lqz * w - lqx * y + lqy * x) - wz) * kw;
    }
    lqx = x; lqy = y; lqz = z; lqw = w;
    // steady when the head is still, immediate when it moves
    const sp2 = Math.hypot(wx, wy, wz), hk = 1 - Math.exp(-dt * (nat ? 14 + 90 * Math.min(1, sp2) : 30));
    hx += (x - hx) * hk; hy += (y - hy) * hk; hz += (z - hz) * hk; hq += (w - hq) * hk;
    l = 1 / Math.hypot(hx, hy, hz, hq); hx *= l; hy *= l; hz *= l; hq *= l;
    // reference keeps only the compass heading, so the horizon always matches real gravity
    if (!href) { href = true; hx = x; hy = y; hz = z; hq = w; const p = Math.atan2(2 * (x * z + y * w), 1 - 2 * (x * x + y * y)) * .5; qx0 = 0; qy0 = Math.sin(p); qz0 = 0; qw0 = Math.cos(p); turn = 0; }
    // after a gaze jump the new view swings round to wherever the viewer is facing
    if (turn > 0) {
      const p = Math.atan2(2 * (hx * hz + hy * hq), 1 - 2 * (hx * hx + hy * hy)), a = 2 * Math.atan2(qy0, qw0);
      let d = p - a; d -= Math.round(d / 6.2831853) * 6.2831853;
      const n = (a + d * (1 - Math.exp(-dt * 1.4))) * .5; qy0 = Math.sin(n); qw0 = Math.cos(n); turn -= dt;
    }
    // look ahead by the time a frame needs to reach the screen, so the world stays put while the head turns
    let vx = hx, vy = hy, vz = hz, vw2 = hq;
    if (nat) {
      const f = Math.max(0, Math.min(1, (sp2 - .06) / .3)), a = Math.min(.14, sp2 * LEAD() * f), k = sp2 > 1e-4 ? Math.sin(a / 2) / sp2 : 0, c = Math.cos(a / 2), ex = wx * k, ey = wy * k, ez = wz * k;
      vx = hq * ex + hx * c + hy * ez - hz * ey; vy = hq * ey + hy * c + hz * ex - hx * ez; vz = hq * ez + hz * c + hx * ey - hy * ex; vw2 = hq * c - hx * ex - hy * ey - hz * ez;
    }
    w = qw0 * vw2 + qx0 * vx + qy0 * vy + qz0 * vz;
    x = qw0 * vx - qx0 * vw2 - (qy0 * vz - qz0 * vy);
    y = qw0 * vy - qy0 * vw2 - (qz0 * vx - qx0 * vz);
    z = qw0 * vz - qz0 * vw2 - (qx0 * vy - qy0 * vx);
    RQ[0] = x; RQ[1] = y; RQ[2] = z; RQ[3] = w;
    // head forward and up in the reference frame (x right, y up, z back)
    const ax = -2 * (x * z + y * w), ay = -2 * (y * z - x * w), az = 2 * (x * x + y * y) - 1;
    const bx = 2 * (x * y - z * w), by = 1 - 2 * (x * x + z * z), bz = 2 * (y * z + x * w);
    hroll = Math.atan2(bx, by);
    if (head) {
      const nx = rx * ax + ux * ay - gx * az, ny = ry * ax + uy * ay - gy * az, nz = rz * ax + uz * ay - gz * az;
      const mx = rx * bx + ux * by - gx * bz, my = ry * bx + uy * by - gy * bz, mz = rz * bx + uz * by - gz * bz;
      gx = nx; gy = ny; gz = nz;
      rx = my * gz - mz * gy; ry = mz * gx - mx * gz; rz = mx * gy - my * gx;
      l = 1 / Math.hypot(rx, ry, rz); rx *= l; ry *= l; rz *= l;
      ux = gy * rz - gz * ry; uy = gz * rx - gx * rz; uz = gx * ry - gy * rx;
    }
    // hands-free calibration: a long sideways head tilt opens it, tilting adjusts eye spacing, holding still saves
    const ar = Math.abs(hroll);
    if (cal) {
      if (!armed) armed = ar < .14;
      else if (ar > .14) { sh = Math.max(0, Math.min(.4, sh - Math.sign(hroll) * (ar - .14) * dt * .12)); shSet = true; still = 0; label(); }
      else if ((still += dt) > 6) { cal = false; shSet = true; href = false; save(); label(); }
    } else if (ar > .6 && !mode) { if ((still += dt) > 2) { cal = true; armed = false; still = 0; label(); } } else still = 0;
  }

  gaze(dt, px, py, pz, gx, gy, gz);
  // looking up into the bright sky the eye closes down a little, and opens again on the way back
  { const q = dv >= 0 ? SCENES[dv].squint || 0 : 0, u = Math.max(0, Math.min(1, (gy - .42) / .45)), to = 1 - q * u * u * (3 - 2 * u); lid = sf <= .01 ? to : lid + (to - lid) * (1 - Math.exp(-dt / .3)); }
  if (dv >= 0) { CP[0] = px; CP[1] = py; CP[2] = pz; CP[3] = gx; CP[4] = gy; CP[5] = gz; sea.step(dv, dt, CP); guide(dv, dt); }
  listen(dt, px, py, pz, gx, gz);

  // sky overlay: constellation lines, telescope zoom and the readout for whatever is under the reticle
  const on = (lab && dv < 0) || (cur == SKY && tr > .5);
  if (on != ovOn) { ovOn = on; label(); }
  ov += ((on ? 1 : 0) - ov) * kk;
  const zt = cur == SKY || dv >= 0 ? Math.min(1, zoom) : 1;
  const ty0 = mode ? .52 : .75;
  tyv += (ty0 * (dv < 0 ? zt * zt * zt : zt) - tyv) * kk;
  if (on) {
    let best = -1, bd = Math.cos(.085 * tyv), cand = -1, cb = Math.cos(Math.atan(tyv * 2.3));
    for (let i = 0; i < NO1; i++) {
      const d = OD[i * 3] * gx + OD[i * 3 + 1] * gy + OD[i * 3 + 2] * gz;
      if (d > bd) { bd = d; best = i; }
      if (i < NM && d > cb && !objState[i]) { cb = d; cand = i; }
    }
    // stream in the photo of the unloaded object nearest the view centre, one at a time
    vdx = gx; vdy = gy; vdz = gz;
    if (cand >= 0 && !busy && time > nextLoad) { nextLoad = time + .3; loadPhoto(cand); }
    if (best < 0) { bd = .94; for (let i = NO1; i < NOB; i++) { const d = OD[i * 3] * gx + OD[i * 3 + 1] * gy + OD[i * 3 + 2] * gz; if (d > bd) { bd = d; best = i; } } }
    if (best != hit) { hit = best; rets[0].textContent = rets[1].textContent = best < 0 ? '' : OB[best * 5 + 4]; }
  }
  // viewports
  const mono = mode == 3, hw = mono ? CW : CW >> 1;
  const vw = Math.max(1, Math.floor(hw * scale)), vh = Math.max(1, Math.floor(CH * scale));
  const asp = hw / CH * (mode == 2 ? 2 : 1), tc = ty0 * asp;
  let ty = tyv, tx = ty * asp;
  if (!mode) { lens(asp); tx = lx0 * tyv / ty0; ty = ly0 * tyv / ty0; }
  const ring = (px + 260) * (px + 260) + (py - 25) * (py - 25) + (pz - 880) * (pz - 880) < 3e5;
  // keep the nearest ground at least half a metre away to the eye (separation 63 mm / 0.5 m = 0.126 of its distance)
  let alt = 1e9; for (let i = 0; i < 4; i++) { const k = i * 4; alt = Math.min(alt, Math.hypot(BOD[k] - px, BOD[k + 1] - py, BOD[k + 2] - pz) - BOD[k + 3]); }
  const sep = dv >= 0 ? Math.min(depth, WET) * DD : Math.min(depth * D * (DF[prev] * s1 + DF[cur] * s), mode ? 1e9 : Math.max(alt, .05) * 2.52 * depth);
  eye(UL, mono ? 0 : -swap, px, py, pz, rx, ry, rz, ux, uy, uz, gx, gy, gz, D, sep, tx, ty, vw, vh, tc);
  if (!mono) eye(UR, swap, px, py, pz, rx, ry, rz, ux, uy, uz, gx, gy, gz, D, sep, tx, ty, vw, vh, tc);
  // the lens sits over the same spot of each half whichever eye's picture is shown there
  if (!mode) { UL[16] = lp; UR[16] = -lp; }

  UL[21] = UR[21] = mode ? 0 : EDGE * EDGE * tyv * tyv / ty0 / ty0;

  const E = mono ? 1 : 2; pB.value[0] = E - 1;
  if (dv >= 0) {
    UL[3] = UR[3] = sea.time(dv); U.value = UL; sea.pre(dv); drawDive(dv, E, vw, vh);
  } else {
    // skip whatever is off screen, and order the rest far to near
    const mx = Math.hypot(1, tx * 1.5, ty);
    for (let i = 0; i < GRP.length; i++) {
      const g = GRP[i], ex = g[0] - px, ey = g[1] - py, ez = g[2] - pz, z = ex * gx + ey * gy + ez * gz, d = Math.hypot(ex, ey, ez);
      // inside the view cone, or close enough to surround the viewer
      const vis = d < g[3] * 1.2 || Math.acos(Math.max(-1, Math.min(1, z / d))) < Math.acos(1 / mx) + Math.asin(Math.min(1, g[3] / d)) + .02;
      gd[i] = d;
      for (let k = 4; k < g.length; k++) g[k].visible = vis;
    }
    for (let i = 0; i < GRP.length; i++) {
      let o = 10; for (let j = 0; j < GRP.length; j++) if (gd[j] > gd[i]) o += 10;
      for (let k = 4; k < GRP[i].length; k++) GRP[i][k].renderOrder = o + k;
    }
    mIce.visible = mIce.visible && ring;
    mIce2.visible = mRock.visible = mIce.visible && gd[5] < 80;
    if (mRock.visible) boulders(px, py, pz);
    mLine.visible = ov > .01; mPhoto.visible = slotObj[0] >= 0;
    if (mNebC.visible) {
      const nw = Math.max(1, Math.ceil(vw / VD)), nh = Math.max(1, Math.ceil(vh / VD));
      Z.value[1] = nw; Z.value[2] = nh;
      for (let e = 0; e < E; e++) { U.value = e ? UR : UL; view(volT, e * nw, 0, nw, nh, !e); rr.render(mNeb, cam); }
    }
    for (let e = 0; e < E; e++) { U.value = e ? UR : UL; Z.value[0] = e; view(hdrT, e * vw, 0, vw, vh, !e); rr.render(world, cam); }
  }
  const lit = dv >= 0 ? dvT.texture : hdrT.texture; downs[0].material.uniforms.t.value = lit; fin.material.uniforms.t.value = lit;
  let sw = vw, sh2 = vh;
  for (let i = 0; i < NBL; i++) {
    const w = Math.max(1, Math.ceil(vw / (4 << i))), h = Math.max(1, Math.ceil(vh / (4 << i))), a = pA[i].value;
    a[0] = sw; a[1] = sh2; a[2] = w; a[3] = h; sw = w; sh2 = h;
    const b = pA[NBL + i].value; b[0] = w; b[1] = h; b[2] = a[0]; b[3] = a[1];
    view(BL[i], 0, 0, w * E, h, true); if (GLOW) rr.render(downs[i], cam);
  }
  for (let i = NBL - 1; i > 0; i--) { const b = pA[NBL + i].value; view(BL[i - 1], 0, 0, b[2] * E, b[3], false); if (GLOW) rr.render(ups[NBL - 1 - i], cam); }
  let a = fA.value; a[0] = vw; a[1] = vh; a[2] = hw; a[3] = CH;
  a = fC.value; a[0] = ex * lid; a[1] = fade * sf; a[2] = UL[16]; a[3] = BLOOM;
  a = fD.value; a[0] = pA[0].value[2]; a[1] = pA[0].value[3];
  a = fG.value; a[0] = lx0; a[1] = ly0; a[2] = lp; a[3] = sh;
  a = fK.value; a[0] = lg * asp; a[1] = lg; a[2] = lk; a[3] = mode ? 0 : EDGE;
  fJ.value[0] = CAR; fJ.value[1] = CAB; fJ.value[2] = .8;
  rr.setRenderTarget(null); rr.render(fin, cam);
}
// bind a target with viewport and scissor on one eye; a full clear first lets a tiled GPU skip loading old contents
function view(t, x, y, w, h, clear) {
  if (clear) { t.scissorTest = false; rr.setRenderTarget(t); rr.clear(true, false, false); }
  t.viewport.set(x, y, w, h); t.scissor.set(x, y, w, h); t.scissorTest = true;
  rr.setRenderTarget(t);
}

// ---- start: compile everything while the title shows, bake one texture face per refresh, then run
(async () => {
  rr.initRenderTarget(phT);
  rr.setClearColor(0, 0);
  // one shader at a time, each finished before the next begins, and noted first: a driver that breaks on one of them can then do without it
  const one = new Scene(); one.matrixAutoUpdate = one.matrixWorldAutoUpdate = false;
  const idle = async () => { const y = glc.fenceSync(glc.SYNC_GPU_COMMANDS_COMPLETE, 0); glc.flush(); let w = 0; do await new Promise(requestAnimationFrame); while (y && w++ < 300 && !glc.isContextLost() && glc.getSyncParameter(y, glc.SYNC_STATUS) != glc.SIGNALED); glc.deleteSync(y); };
  Object.entries({ mSun, mTerra, mMoon, mG1, mG2, mGiant, mRing, mIce, mIce2, mRock, mNebC, mNebS, mGal, mGalS, mPhoto, mLine, mNeb }).forEach(([n, o]) => { o.name = n.slice(1); }); mMoon.name = mG1.name = mG2.name = 'globe';
  world.children.forEach((o, i) => { o.name = o.name || 'sky' + i; }); fin.name = 'final'; downs.forEach((o) => { o.name = 'down'; }); ups.forEach((o) => { o.name = 'up'; });
  const parts = [...world.children, mNeb].filter((o) => { if (!SKIP.has(o.name)) return true; if (o.parent) world.remove(o); return false; });
  for (const o of [...bakes.children, ...parts, fin, ...downs, ...ups]) { if (SKIP.has(o.name)) continue; mark('c:' + o.name); one.children[0] = o; await rr.compileAsync(one, cam); const g = rr.properties.get(o.material).currentProgram; if (g) glc.getProgramParameter(g.program, glc.LINK_STATUS); if (gone) return; }
  let many = 1, done = 0;
  for (const j of jobs) {
    j();
    //DBG
    if (location.search.includes('time')) { const t0 = performance.now(); rr.setRenderTarget(null); rr.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); console.log('bake', jobs.indexOf(j), (performance.now() - t0) | 0); }
    //DBG
    // the next strip only when this one is finished; as many a frame as the chip manages
    if (loop && ++done >= many) {
      done = 0; const y = glc.fenceSync(glc.SYNC_GPU_COMMANDS_COMPLETE, 0); glc.flush(); let w = 0;
      do await new Promise(requestAnimationFrame); while (y && w++ < 300 && !glc.isContextLost() && glc.getSyncParameter(y, glc.SYNC_STATUS) != glc.SIGNALED);
      glc.deleteSync(y); many = w < 2 ? Math.min(many * 2, LOST ? 2 : 8) : Math.max(1, many >> 1);
    }
    if (gone) return;
  }
  // and one tiny drawing with each
  if (loop) for (const o of parts) { mark('d:' + o.name); one.children[0] = o; const v = o.visible; o.visible = true; rr.setRenderTarget(tiny); rr.render(one, cam); o.visible = v; await idle(); if (gone) return; }
  mark('?:targets'); if (!DT) pickTarget();
  // the big steps of the first dive go under the title card, where nothing moves yet; the rest follows while the film runs
  const t0 = performance.now();
  if (loop && !LOST && diveOf(cur) < 0 && pend < 0) while (sea.share(0) < 1 && !sea.ready(0) && !sea.failed(0) && performance.now() - t0 < 4000) { sea.work(0, 12); await new Promise(requestAnimationFrame); }
  if (gone) return;
  fine(); mark('?:first picture'); begin(performance.now() - t0);
  last = 0; if (loop) requestAnimationFrame(frame);
  //DBG
  window.__ready = true;
  //DBG
})();
