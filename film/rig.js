// ---- the film recorder: one moment, seen by both eyes, as a half sphere each (VR180, side by side, equirectangular).
// Every eye gets a front face of 90 degrees and the inner half of the faces left, right, above and below. The faces are joined
// before glow and colour are added, so neither shows a seam. Only in the film build; put into main.js by film/build.py.
const FT = 1.03, FACES = [[0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, -1, 0]];
const SIDE = .8; // the outer faces need fewer pixels: near the front theirs are twice as dense as in their middle
let fmN = 0, fmM = 0, fmW = 0, fmH = 0, fmT = null, fmQ = null, fmO = null;
function filmSize(n, w, h) {
  fmN = Math.round(n * FT); fmM = Math.round(n * FT * SIDE); fmW = w; fmH = h; const s = Math.round(n * SIDE * (FT + .03) / 2);
  if (!DT) pickTarget(); const one = (a, b) => new WebGLRenderTarget(a, b, HDR);
  fmT = [[one(fmN, fmN), one(s, fmM)], [deepT(fmN, fmN, DT), deepT(s, fmM, DT)]];
  fmO = new WebGLRenderTarget(w * 2, h, { ...HDR, format: RGBAFormat, type: HalfFloatType, internalFormat: null });
  volT.setSize(Math.ceil(fmN / VD) + 2, Math.ceil(fmN / VD) + 1);
  for (let i = 0; i < NBL; i++) BL[i].setSize(Math.ceil(w * 2 / (4 << i)) + 2, Math.ceil(h / (4 << i)) + 1);
  fmQ = quadPass(`precision highp float;out vec4 o;uniform sampler2D t;uniform vec4 X,Y,F,H,E;void main(){
    vec2 a=((gl_FragCoord.xy-vec2(E.x,0))/E.yz-.5)*3.14159265;vec3 d=vec3(sin(a.x)*cos(a.y),sin(a.y),cos(a.x)*cos(a.y)),v=vec3(dot(d,X.xyz),dot(d,Y.xyz),dot(d,F.xyz)),b=abs(d);
    if(v.z<max(b.x,max(b.y,b.z))-1e-5)discard;v.xy/=v.z;o=vec4(texture(t,vec2(v.x/H.x+H.z,v.y/H.y)*.5+.5).rgb,1);}`,
    { t: { value: null }, X: vec(1, 0, 0, 0), Y: vec(0, 1, 0, 0), F: vec(0, 0, 1, 0), H: vec(1, 1, 0, 0), E: vec(0, 1, 1, 0) });
  rr.setPixelRatio(1); rr.setSize(w * 2, h, false); setSea(1);
}
function filmShot(px, py, pz, rx, ry, rz, ux, uy, uz, gx, gy, gz, D, sep, dv, ring, ex) {
  if (globalThis.FILM.dry) { if (globalThis.FILM.dry < 4 && dv >= 0) { UL[3] = sea.time(dv); U.value = UL; sea.pre(dv); } return; }
  const u = fmQ.material.uniforms, A = UL, near = [];
  const face = (e, i) => {
    const c = FACES[i], side = i > 0, tx = side ? .53 : FT, cx = side ? -.5 / .53 : 0;
    const X = side ? [0, 0, 1] : [1, 0, 0], Y = [c[1] * X[2] - c[2] * X[1], c[2] * X[0] - c[0] * X[2], c[0] * X[1] - c[1] * X[0]];
    const w = (v) => [v[0] * rx + v[1] * ux + v[2] * gx, v[0] * ry + v[1] * uy + v[2] * gy, v[0] * rz + v[1] * uz + v[2] * gz], R = w(X), V = w(Y), F = w(c), o = (e * 2 - 1) * sep * .5 * swap;
    const t = fmT[dv >= 0 ? 1 : 0][side ? 1 : 0], tw = t.width, th = t.height;
    A[0] = px + rx * o; A[1] = py + ry * o; A[2] = pz + rz * o; A[3] = dv >= 0 ? sea.time(dv) : time; A[7] = 0;
    for (let k = 0; k < 3; k++) { A[4 + k] = R[k]; A[8 + k] = V[k]; A[12 + k] = F[k]; }
    A[11] = tx; A[15] = FT; A[16] = cx; A[17] = D; A[18] = 2 / tw; A[19] = 2 / th; A[20] = cur == SKY ? ov : 0; A[21] = 0;
    return { t, tw, th, F, tx, cx, c, X, Y };
  };
  U.value = UL; face(0, 0); if (dv >= 0) sea.pre(dv);
  for (let e = 0; e < 2; e++) for (let i = 0; i < 5; i++) {
    const f = face(e, i), t = f.t;
    if (dv < 0) {
      const q = Math.acos(1 / Math.hypot(1, FT, FT));
      GRP.forEach((g, j) => { const x = g[0] - A[0], y = g[1] - A[1], z = g[2] - A[2], d = Math.hypot(x, y, z); near[j] = d; const vis = d < g[3] * 1.2 || Math.acos(Math.max(-1, Math.min(1, (x * f.F[0] + y * f.F[1] + z * f.F[2]) / d))) < q + Math.asin(Math.min(1, g[3] / d)) + .02; for (let k = 4; k < g.length; k++) g[k].visible = vis; });
      GRP.forEach((g, j) => { let o = 10; near.forEach((d) => { if (d > near[j]) o += 10; }); for (let k = 4; k < g.length; k++) g[k].renderOrder = o + k; });
      mIce.visible = mIce.visible && ring; mIce2.visible = mRock.visible = mIce.visible && near[5] < 80; if (mRock.visible) boulders(px, py, pz);
      mLine.visible = cur == SKY; mPhoto.visible = false; Z.value[0] = 0;
      if (mNebC.visible) { const nw = Math.ceil(f.tw / VD), nh = Math.ceil(f.th / VD); Z.value[1] = nw; Z.value[2] = nh; view(volT, 0, 0, nw, nh, true); rr.render(mNeb, cam); }
    }
    t.scissorTest = false; t.viewport.set(0, 0, f.tw, f.th); rr.setRenderTarget(t); rr.clear(true, true, false); rr.render(dv >= 0 ? sea.scene(dv) : world, cam);
    u.t.value = t.texture; u.X.value.set(f.X); u.Y.value.set(f.Y); u.F.value.set(f.c); u.H.value.set([f.tx, FT, f.cx, 0]); u.E.value.set([e * fmW, fmW, fmH, 0]);
    view(fmO, e * fmW, 0, fmW, fmH, !e && !i); rr.render(fmQ, cam);
  }
  downs[0].material.uniforms.t.value = fmO.texture; fin.material.uniforms.t.value = fmO.texture; pB.value[0] = 1;
  let sw = fmW, sh2 = fmH;
  for (let i = 0; i < NBL; i++) {
    const w = Math.ceil(fmW / (4 << i)), h = Math.ceil(fmH / (4 << i)), a = pA[i].value, b = pA[NBL + i].value;
    a[0] = sw; a[1] = sh2; a[2] = w; a[3] = h; sw = w; sh2 = h; b[0] = w; b[1] = h; b[2] = a[0]; b[3] = a[1]; view(BL[i], 0, 0, w * 2, h, true); rr.render(downs[i], cam);
  }
  for (let i = NBL - 1; i > 0; i--) { const b = pA[NBL + i].value; view(BL[i - 1], 0, 0, b[2] * 2, b[3], false); rr.render(ups[NBL - 1 - i], cam); }
  fA.value.set([fmW, fmH, fmW, fmH]); fC.value.set([ex, 1, 0, BLOOM]); fD.value[0] = pA[0].value[2]; fD.value[1] = pA[0].value[3]; fK.value.set([1, 1, 0, 0]);
  rr.setRenderTarget(null); rr.render(fin, cam);
}
// a scene always runs from its first moment, so that pieces filmed one by one fit together
async function filmStart(stop) {
  globalThis.FILM = globalThis.FILM || {}; const k = diveOf(stop); if (k >= 0) await __load(k); head = false; hasO = false; mode = 0; auto = true; depth = .05; swap = 1;
  time = 0; for (let i = 0; i < stop; i++) time += DW[i]; ov = stop == SKY ? 1 : 0; pend = -1; fadeT = 1; go(stop, 2); return k;
}
window.__film = async (stop, from, n, fps, size, W, H) => {
  globalThis.FILM = { dry: 9 }; filmSize(size, W, H); await filmStart(stop);
  for (let i = 0; i < from; i++) { FILM.dry = Math.min(9, from - i); __step(1 / fps); } FILM.dry = 0;
  const g = rr.getContext(), px = new Uint8Array(W * 2 * H * 4), T0 = performance.now();
  for (let i = 0; i < n; i++) { __step(1 / fps); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, W * 2, H, g.RGBA, g.UNSIGNED_BYTE, px); const e = g.getError(); if (e) console.log('gl error', e); const r = await fetch('/frame?' + i, { method: 'POST', body: px }); await r.text(); if (window.gc) gc(); }
  return (performance.now() - T0) / n;
};
// everything but the picture: the sound of a scene, and which named animal is where (twice a second: kind, degrees to the right, degrees up)
window.__track = async (stop, fps) => {
  globalThis.FILM = { dry: 9, log: [] }; const k = await filmStart(stop), sec = DW[stop], names = [], N = Math.round(sec * fps), o = new Float32Array(3), Q = new Float32Array(6);
  for (let i = 0; i < N; i++) {
    __step(1 / fps); if (k < 0 || i % 15) continue; const y0 = VW[3], c0 = Math.cos(y0), s0 = Math.sin(y0), row = [], W = sea.D[k].who;
    // his right hand is where the picture's right is: right = up x forward
    for (let w = 0; w < W.length; w++) { const e = W[w][3], near = []; for (let j = 0; j < e.n; j++) if (e.at(j, o)) { const x = o[0] - CP[0], y = o[1] - CP[1], z = o[2] - CP[2], l = Math.hypot(x, y, z); if (l < e.far && l > .3 && x * s0 + z * c0 > l * .1) near.push([l, x / l, y / l, z / l]); }
      near.sort((a, b) => a[0] - b[0]); for (const [, x, y, z] of near.slice(0, 3)) { Q.set([CP[0], CP[1], CP[2], x, y, z]); if (sea.look(k, Q) == w) { row.push(w, Math.round(Math.atan2(x * c0 - z * s0, x * s0 + z * c0) * 57.3), Math.round(Math.asin(y) * 57.3)); break; } } }
    names.push(row);
  }
  const L = FILM.log, R = 32000, oc = new OfflineAudioContext(2, sec * R, R), sn = createSound(oc); sn.start(); sn.volume(1); sn.scene(L[0][0], 3); for (let i = 0; i < 4000; i++) sn.tick(.03, L[0][1]);
  for (let t = .1; t < sec - .05; t += .1) { const i = Math.min(L.length - 1, Math.round(t * fps)); oc.suspend(t).then(() => { sn.scene(L[i][0], 3); sn.tick(.1, L[i][1]); oc.resume(); }); }
  const b = await oc.startRendering(), A = b.getChannelData(0), B2 = b.getChannelData(1), pcm = new Float32Array(A.length * 2); let peak = 0; for (let i = 0; i < A.length; i++) { pcm[i * 2] = A[i]; pcm[i * 2 + 1] = B2[i]; peak = Math.max(peak, Math.abs(A[i])); }
  await (await fetch('/pcm', { method: 'POST', body: pcm })).text(); const S = SCENES[k];
  return { stop, sec, title: TXT[stop * 2], text: TXT[stop * 2 + 1], says: k >= 0 ? S.says : [], who: k >= 0 ? sea.D[k].who.map((w) => w.slice(0, 3)) : [], names, peak };
};
