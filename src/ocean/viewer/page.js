// Dev only: draws one ocean module (or the bare water) the way the app will. Driven by shot.mjs through window.run(options).
import { along } from '../path.js';
import { WebGLRenderer, Scene, Camera, Mesh, BufferGeometry, RawShaderMaterial, WebGLRenderTarget, WebGL3DRenderTarget, Sphere, GLSL3, NoBlending, CustomBlending, AddEquation, OneFactor,
  RGBFormat, RGBAFormat, UnsignedInt101111Type, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, LinearSRGBColorSpace } from 'three';
import { NOISE } from '../../bake.js';
import * as SH from '../../shaders.js';
import { createDive } from '../core.js';
import mods from 'ocean-modules';

const logs = window.__logs = [];
window.run = async (O) => {
  const cv = document.createElement('canvas'), [w, h] = O.size, E = O.stereo ? 2 : 1; cv.width = w * E; cv.height = h;
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, preserveDrawingBuffer: true });
  const link = gl.linkProgram.bind(gl); gl.linkProgram = (p) => { for (const s of gl.getAttachedShaders(p)) { const t = gl.getShaderInfoLog(s); if (t && t.replace(/\0/g, '').trim()) logs.push('shader: ' + t.trim().slice(0, 1500)); } link(p); const t = gl.getProgramInfoLog(p); if (t && t.trim()) logs.push('program: ' + t.trim().slice(0, 1500)); };
  const rr = new WebGLRenderer({ canvas: cv, context: gl }); rr.autoClear = false; rr.outputColorSpace = LinearSRGBColorSpace; rr.info.autoReset = false; rr.setSize(w * E, h, false); rr.setClearColor(0, 0);
  const cam = new Camera(), bound = new Sphere(), tri = new BufferGeometry(); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false; tri.setDrawRange(0, 3); tri.boundingSphere = bound;
  const mat = (vs, fs, uniforms, add) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, transparent: !!add, blending: add ? CustomBlending : NoBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });
  const quad = (m) => { const q = new Mesh(tri, m); q.frustumCulled = false; return q; }, V = (...a) => ({ value: new Float32Array(a) });
  // the app's noise volume
  const n3 = new WebGL3DRenderTarget(64, 64, 64, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, mipmapsAutoUpdate: false, depthBuffer: false });
  n3.texture.wrapS = n3.texture.wrapT = n3.texture.wrapR = RepeatWrapping;
  const face = { value: 0 }, nq = quad(mat('precision highp float;out vec2 n;void main(){n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(n,0,1);}', NOISE, { face }));
  for (let k = 0; k < 64; k++) { face.value = k; if (k == 63) n3.texture.mipmapsAutoUpdate = true; rr.setRenderTarget(n3, k); rr.render(nq, cam); }
  const UL = new Float32Array(24), UR = new Float32Array(24), U = { value: UL }, A = O.sep ?? .063;
  const list = mods.map((m) => m.create);
  const params = O.dive == 4 ? (O.elev != null ? { elev: O.elev } : undefined) : O.clear ? { c: [.002, .002, .002], kd: [0, 0, 0], sea: [.0004, .0004, .0004], snow: 0, shaft: 0, ...(O.dive > 1 ? { power: 14 } : { sun: [1.15, 1.1, 1], up: [.32, .34, .38], down: [.14, .13, .12] }) } : undefined;
  const dive = createDive({ rr, U, tN: { value: n3.texture }, dive: O.dive, modules: list, seed: O.seed, quality: O.q, params });
  if (O.follow || O.chase) dive.ctx.shy = 0; const jt = []; for (const j of dive.jobs) { const t0 = performance.now(); while (j() === false) await new Promise((r) => setTimeout(r, 2)); jt.push(performance.now() - t0); }
  const world = new Scene(); world.matrixAutoUpdate = world.matrixWorldAutoUpdate = false; const extra = []; for (const o of dive.objects) world.add(o); if (O.only) for (const o of dive.ctx.water.objects) if (o.renderOrder != -100 && O.dive != 4) o.visible = false;
  // the app's post chain
  const HDR = { format: RGBFormat, type: UnsignedInt101111Type, internalFormat: 'R11F_G11F_B10F', minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
  const hdr = new WebGLRenderTarget(w * E, h, { ...HDR, depthBuffer: true, samples: O.aa }), BL = [], pA = [], pB = V(E - 1, 0, 0, 0); for (let i = 0; i < 8; i++) pA.push(V(1, 1, 1, 1));
  for (let i = 0; i < 4; i++) BL.push(new WebGLRenderTarget(Math.ceil(w / (4 << i)) * E, Math.ceil(h / (4 << i)), HDR));
  const downs = BL.map((_, i) => quad(mat(SH.V_POST, i ? SH.F_DOWN : SH.F_BRIGHT, { A: pA[i], B: pB, t: { value: (i ? BL[i - 1] : hdr).texture } })));
  const ups = [3, 2, 1].map((i) => quad(mat(SH.V_POST, SH.F_UP, { A: pA[4 + i], B: pB, t: { value: BL[i].texture }, w: { value: .9 } }, 1)));
  const fin = quad(mat(SH.V_POST, SH.F_FINAL, { A: V(w, h, w, h), B: pB, C: V(O.exposure, 1, 0, .42), D: V(Math.ceil(w / 4), Math.ceil(h / 4), 0, 0), G: V(1, 1, 0, 0), K: V(1, 1, 0, 0), J: V(0, 0, 0, 0), t: { value: hdr.texture }, tB: { value: BL[0].texture } }));
  const view = (t, x, vw, vh, clear) => { if (clear) { t.scissorTest = false; rr.setRenderTarget(t); rr.clear(true, t == hdr, false); } t.viewport.set(x, 0, vw, vh); t.scissor.set(x, 0, vw, vh); t.scissorTest = true; rr.setRenderTarget(t); };
  const C = new Float32Array(6), f = [0, 0, 1]; let P = O.cam.slice(), time = O.t0; const was = [0, 0, 0], hd = [0, 1];
  const aim = () => {
    if (O.walk) { along(O.dive, time - O.t0, P); const y = O.walk[0] * Math.PI / 180, p = (O.walk[1] || 0) * Math.PI / 180; f[0] = Math.sin(y) * Math.cos(p); f[1] = Math.sin(p); f[2] = Math.cos(y) * Math.cos(p); for (let i = 0; i < 3; i++) { C[i] = P[i]; C[i + 3] = f[i]; } return; }
    let L = O.look; const fm = O.chase && dive.mods.find((x) => x.focus);
    if (fm) { const q = fm.focus, dx = q[0] - was[0], dz = q[2] - was[2], l = Math.hypot(dx, dz); if (l > 1e-5 && l < 1) { hd[0] += (dx / l - hd[0]) * .1; hd[1] += (dz / l - hd[1]) * .1; } was[0] = q[0]; was[2] = q[2]; const k = 1 / (Math.hypot(hd[0], hd[1]) || 1), sx = hd[1] * k, sz = -hd[0] * k, c = O.chase; P = [q[0] + sx * c[0] + hd[0] * k * c[2], q[1] + c[1], q[2] + sz * c[0] + hd[1] * k * c[2]]; L = q; }
    if (O.follow) { const m = dive.mods.find((x) => x.focus); if (m) { P = [m.focus[0] + O.follow[0], m.focus[1] + O.follow[1], m.focus[2] + O.follow[2]]; L = m.focus; } }
    f[0] = L[0] - P[0]; f[1] = L[1] - P[1]; f[2] = L[2] - P[2]; const l = Math.hypot(f[0], f[1], f[2]) || 1; f[0] /= l; f[1] /= l; f[2] /= l; for (let i = 0; i < 3; i++) { C[i] = P[i]; C[i + 3] = f[i]; }
  };
  const eye = (Z, sg) => {
    let rx = f[2], rz = -f[0], l = Math.hypot(rx, rz); if (l < 1e-4) { rx = 1; rz = 0; l = 1; } rx /= l; rz /= l; // right = up x forward, as in the app
    const ux = f[1] * rz, uy = f[2] * rx - f[0] * rz, uz = -f[1] * rx, ty = O.tan, tx = ty * w / h;
    Z.set([P[0], P[1], P[2], time, rx, 0, rz, sg * A / 2, ux, uy, uz, tx, f[0], f[1], f[2], ty, 0, 3, 2 / w, 2 / h, 0, O.round ? 1.5625 : 0, 0, 0]);
  };
  let ut = 0, un = 0, pt = 0; const up = (dt) => { time += dt; aim(); eye(UL, E > 1 ? -1 : 0); const t0 = performance.now(); dive.update(dt, time, C); ut += performance.now() - t0; un++; };
  const st = {}; const draw = () => {
    aim(); eye(UL, E > 1 ? -1 : 0); eye(UR, 1); U.value = UL; rr.info.reset(); dive.pre(); st.preTris = rr.info.render.triangles; st.preCalls = rr.info.render.calls;
    for (let e = 0; e < E; e++) { U.value = e ? UR : UL; rr.info.reset(); view(hdr, e * w, w, h, !e); rr.render(world, cam); }
    st.tris = rr.info.render.triangles; st.calls = rr.info.render.calls; st.points = rr.info.render.points;
    let sw = w, sh = h; for (let i = 0; i < 4; i++) { const a = pA[i].value, b = pA[4 + i].value, x = Math.ceil(w / (4 << i)), y = Math.ceil(h / (4 << i)); a[0] = sw; a[1] = sh; a[2] = b[0] = x; a[3] = b[1] = y; b[2] = sw; b[3] = sh; sw = x; sh = y; view(BL[i], 0, x * E, y, true); rr.render(downs[i], cam); }
    for (let i = 3; i > 0; i--) { const b = pA[4 + i].value; view(BL[i - 1], 0, b[2] * E, b[3], false); rr.render(ups[3 - i], cam); }
    rr.setRenderTarget(null); rr.render(fin, cam);
  };
  aim(); up(1 / 60);
  // play up to the wanted moment in small steps so behaviour is the same as live
  const run = (T) => { const m = Math.max(1, Math.ceil(T * O.hz - 1e-6)); if (T > 0) for (let i = 0; i < m; i++) up(T / m); };
  run(O.time); ut = 0; un = 0; let out = cv;
  if (O.sheet) {
    const [N, dt] = O.sheet, cols = N > 4 ? Math.ceil(N / 2) > 4 ? 4 : Math.ceil(N / 2) : N > 2 ? 2 : N, big = document.createElement('canvas'), rows = Math.ceil(N / cols); big.width = cols * w * E; big.height = rows * h; const g = big.getContext('2d');
    for (let i = 0; i < N; i++) { if (i) run(dt); draw(); g.drawImage(cv, (i % cols) * w * E, Math.floor(i / cols) * h); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText((O.time + i * dt).toFixed(2) + ' s', (i % cols) * w * E + 6, Math.floor(i / cols) * h + 18); } out = big;
  } else draw();
  const png = out.toDataURL('image/png');
  // cost of update() alone, after warm-up, and what it leaves on the heap
  const only = (N) => { for (let i = 0; i < N; i++) { time += 1 / 60; UL[3] = time; dive.update(1 / 60, time, C); } }; only(1500); if (window.gc) gc(); const m0 = performance.memory ? performance.memory.usedJSHeapSize : 0; const t1 = performance.now(); only(1000); ut = performance.now() - t1; un = 1000; const m1 = performance.memory ? performance.memory.usedJSHeapSize : 0;
  st.updateMs = ut / un; st.heapPerFrame = (m1 - m0) / 1000; st.jobs = jt.length; st.jobMax = Math.max(0, ...jt); st.gl = gl.getError(); st.logs = logs; st.pos = P.map((x) => +x.toFixed(2)); st.parts = dive.objects.map((o) => o.visible ? (o.geometry.index ? o.geometry.index.count / 3 * (o.geometry.instanceCount && isFinite(o.geometry.instanceCount) ? o.geometry.instanceCount : 1) : 0) | 0 : -1);
  return { png, st };
};
