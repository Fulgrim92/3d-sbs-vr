// ---- the film recorder: one moment, seen by both eyes. Only in the film build; put into main.js by film/build.py.
// Two formats: '360' = the whole sphere, six faces packed into the atlas of film/atlas.glsl (see film/FORMAT.md), stereo all round;
// '180' = the half sphere of the first films (VR180, side by side, equirectangular), kept for comparison.
let FMT = '360';

// ==== 180 ====
// Every eye gets a front face of 90 degrees and the inner half of the faces left, right, above and below. The faces are joined
// before glow and colour are added, so neither shows a seam.
const FT = 1.03, FACES = [[0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, -1, 0]];
const SIDE = .8; // the outer faces need fewer pixels: near the front theirs are twice as dense as in their middle
let fmN = 0, fmM = 0, fmW = 0, fmH = 0, fmT = null, fmQ = null, fmO = null;
function filmSize180(n, w, h) {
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
function filmShot180(px, py, pz, rx, ry, rz, ux, uy, uz, gx, gy, gz, D, sep, dv, ring, ex) {
  const u = fmQ.material.uniforms, A = UL, near = [];
  const face = (e, i) => {
    const c = FACES[i], side = i > 0, tx = side ? .53 : FT, cx = side ? -.5 / .53 : 0;
    const X = side ? [0, 0, 1] : [1, 0, 0], Y = [c[1] * X[2] - c[2] * X[1], c[2] * X[0] - c[0] * X[2], c[0] * X[1] - c[1] * X[0]];
    const w = (v) => [v[0] * rx + v[1] * ux + v[2] * gx, v[0] * ry + v[1] * uy + v[2] * gy, v[0] * rz + v[1] * uz + v[2] * gz], R = w(X), V = w(Y), F = w(c), o = (e * 2 - 1) * sep * .5 * swap;
    const t = fmT[dv >= 0 ? 1 : 0][side ? 1 : 0], tw = t.width, th = t.height;
    A[0] = px + rx * o; A[1] = py + ry * o; A[2] = pz + rz * o; A[3] = dv >= 0 ? sea.time(dv) : time; A[7] = 0;
    for (let k = 0; k < 3; k++) { A[4 + k] = R[k]; A[8 + k] = V[k]; A[12 + k] = F[k]; }
    A[11] = tx; A[15] = FT; A[16] = cx; A[17] = D; A[18] = 2 / tw; A[19] = 2 / th; A[20] = cur == SKY ? ov : 0; A[21] = 0; A[24] = ux; A[25] = uy; A[26] = uz; A[27] = A[28] = 0; A[29] = 2 / tw; A[30] = 2 / th; A[31] = 2 * FT / th;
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

// ==== 360 ====
// EXACT STEREO ALL ROUND ("omnidirectional stereo"): both eyes sit on a small circle round the middle of the head, and every direction is
// seen as if the head were turned that way. The shift is made in the shaders (film/build.py: odsP for points, eyeD for rays), with uH = up
// axis and signed half eye distance; it fades to nothing between 58 and 84 degrees up and down, where "left" and "right" lose their meaning.
// FACES: every eye draws six faces of 90 degrees, one after the other. Not flat pictures: every corner is put where the atlas wants it (film/build.py: warp), so no pixel is
// drawn that the atlas cannot hold, and the middle is sharpest. The front goes over pixel for pixel; the coarser tiles are drawn a little finer and averaged.
// The glow is computed on small cube maps, so nothing in it knows about edges.
//          right        up          forward      kind
const F6 = [[[1, 0, 0], [0, 1, 0], [0, 0, 1], 0], [[0, 0, -1], [0, 1, 0], [1, 0, 0], 1], [[-1, 0, 0], [0, 1, 0], [0, 0, -1], 2], [[0, 0, 1], [0, 1, 0], [-1, 0, 0], 1], [[1, 0, 0], [0, 0, -1], [0, 1, 0], 3], [[1, 0, 0], [0, 0, 1], [0, -1, 0], 3]];
// kinds: pixels across and up for an atlas 1920 wide, how far the picture reaches (1 = 45 degrees, the rest is padding), samples of the atlas's pixel across and up
const KIND = [[1088, 1088, 544 / 540, 544 / 540, 0, 0], [800, 1072, 1.012, 536 / 532, .25, 0], [640, 1072, 1.005, 536 / 532, .25, 0], [832, 768, 416 / 412, 1.022, 0, .25]];
const FREF = 1 / 640, FCUB = 256; // the angle that fine things are measured by (radians, the same everywhere, so nothing changes at an edge); the glow's cube
const FFS = /*glsl*/`precision highp float;out vec4 o;
// tile of the atlas (pixels from its top left corner, for a picture 1920 x 2160) -> place e on the face; un() -> tangent. The inverse of atlas() in film/atlas.glsl
vec2 un(vec2 e){return sign(e)*(2.-sqrt(4.-3.*min(abs(e),1.3)));}
float uw(float w,float c){return (1.-sqrt(max(1.-4.*c*(w-c),0.)))/(2.*c);} // solves w = e + c (1 - e^2)
vec2 tile(vec2 p,int f){
  if(f==0)return vec2(p.x-544.,544.-p.y)/540.;
  if(f>3){float w=f==4?(540.-p.y)/268.-1.:(p.y-548.)/268.-1.;return vec2((p.x-1504.)/412.,uw(w,.125)*(f==4?1.:-1.));}
  float y=(1624.-p.y)/532.;
  if(f==2)return vec2((p.x-960.)/256.,y);
  return f==1?vec2(uw((p.x-354.)/350.,.134),y):vec2(-uw((1566.-p.x)/350.,.134),y);}
`;
const RECT = [[0, 0, 1088, 1088], [0, 1088, 704, 1072], [704, 1088, 512, 1072], [1216, 1088, 704, 1072], [1088, 0, 832, 544], [1088, 544, 832, 544]];
const CF = new Float32Array(12); // place and axes of the face being drawn, for leaving out what it does not show
let fc = null; // everything the 360 recorder owns
function filmSize(w) {
  if (fc) { for (const k in fc) for (const o of [fc[k]].flat()) if (o && o.dispose && o.isRenderTarget) o.dispose(); fc = null; }
  const h = w * 9 / 8, s = w / 1920, sh = s * (globalThis.FILM.sharp || 1), N = KIND.map((k) => [Math.round(k[0] * sh / 2) * 2, Math.round(k[1] * sh / 2) * 2]); if (!DT) pickTarget();
  fc = { w, h, s, N, R: Math.round(1088 * s), a: FREF / sh, col: new WebGLRenderTarget(w, h, HALF), cube: [] };
  for (let i = 0; i < NBL; i++) fc.cube.push(new WebGLCubeRenderTarget(FCUB >> i, HALF));
  volT.setSize(Math.ceil(N[0][0] / VD) + 2, Math.ceil(N[0][0] / VD) + 1);
  const F = vec(0, 0, 0, 0), t = { value: null };
  fc.F = F; fc.t = t;
  fc.J = vec(1, 1, 0, 0); // reach of the picture, samples
  fc.put = quadPass(FFS + `uniform sampler2D t;uniform vec4 F,J;void main(){int f=int(F.x);vec2 p=vec2(gl_FragCoord.x,F.z-gl_FragCoord.y)/F.y;vec3 s=vec3(0);
    for(int i=0;i<2;i++)s+=texture(t,tile(p+(float(i)*2.-1.)*J.zw/F.y,f)/J.xy*.5+.5).rgb;o=vec4(s*.5,1);}`, { t, F, J: fc.J });
  // the direction of a pixel of a cube map's face i, viewer axes
  const CD = `uniform vec4 F;vec3 cd(vec2 q){int i=int(F.x);vec3 d=i==0?vec3(1,-q.y,-q.x):i==1?vec3(-1,-q.y,q.x):i==2?vec3(q.x,1,q.y):i==3?vec3(q.x,-1,-q.y):i==4?vec3(q.x,-q.y,1):vec3(-q.x,-q.y,-1);return d;}
    void ax(vec3 d,out vec3 X,out vec3 Y){X=normalize(cross(abs(d.y)>.9999?vec3(0,0,-1):vec3(0,1,0),d));Y=cross(d,X);}`;
  fc.X = vec(0, 0, 0, 0); fc.Y = vec(0, 0, 0, 0);
  fc.bright = quadPass(`precision highp float;out vec4 o;uniform sampler2D t;uniform vec4 X,Y,J;${CD}
    vec3 k(vec3 c){c=clamp(c,0.,6e4);float l=max(max(c.r,c.g),c.b);return c*(smoothstep(.35,1.8,l)*.92+.05)/(1.+l*.10);}
    void main(){vec3 s=vec3(0);for(int j=0;j<4;j++)for(int i=0;i<4;i++){vec2 q=(gl_FragCoord.xy+(vec2(i,j)-1.5)*.27)/F.y*2.-1.;vec3 d=cd(q);vec2 e=vec2(dot(d,X.xyz),dot(d,Y.xyz));e*=(4.-abs(e))/3.;s+=k(texture(t,e/J.xy*.5+.5).rgb);}o=vec4(s/16.,1);}`, { t, F, X: fc.X, Y: fc.Y, J: fc.J });
  const cb = (fs, bl) => { const u = { t: { value: null }, F: vec(0, 0, 0, 0) }; return quadPass(`precision highp float;out vec4 o;uniform samplerCube t;vec3 d,x,y;${CD}vec3 S(float a,float b){return texture(t,d+x*a+y*b).rgb;}
    void main(){d=normalize(cd(gl_FragCoord.xy/F.y*2.-1.));ax(d,x,y);x*=F.z;y*=F.z;${fs}}`, u, bl); };
  fc.down = cb('o=vec4(S(0.,0.)*.5+(S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.))*.125,1);', 0);
  fc.up = cb('o=vec4((S(0.,0.)*4.+(S(-1.,0.)+S(1.,0.)+S(0.,-1.)+S(0.,1.))*2.+S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.))*(.0625*.9),1);', 2);
  // glow and tone as in SH.F_FINAL
  const film = SH.F_FINAL.slice(SH.F_FINAL.indexOf('vec3 cv('), SH.F_FINAL.indexOf('float lu('));
  const fs = (body) => FFS + `uniform sampler2D t;uniform samplerCube tB;uniform vec4 F,C;${film}
    void main(){vec2 g=vec2(gl_FragCoord.x-F.x,gl_FragCoord.y),p=vec2(g.x,F.z-g.y)/F.y;${body}
    float z=fract(52.9829189*fract(dot(g,vec2(.06711056,.00583715)))),y=fract(52.9829189*fract(dot(g.yx+17.,vec2(.06711056,.00583715))));
    h=film(h*C.x);h=mix(h*12.92,1.055*pow(max(h,1e-5),vec3(1./2.4))-.055,step(.0031308,h))*C.y;o=vec4(h+(z+y-1.)/255.,1);}`;
  fc.C = vec(1, 1, 0, 0); fc.G = vec(0, s, h, 0);
  fc.fin = quadPass(fs(`int f=p.y<1088.?(p.x<1088.?0:p.y<544.?4:5):p.x<704.?1:p.x<1216.?2:3;vec2 q=un(tile(p,f));
    vec3 d=f==0?vec3(q,1):f==1?vec3(1,q.y,-q.x):f==2?vec3(-q.x,q.y,-1):f==3?vec3(-1,q.y,q.x):f==4?vec3(q.x,1,-q.y):vec3(q.x,-1,q.y);
    vec3 h=texelFetch(t,ivec2(g),0).rgb+texture(tB,d).rgb*C.w;`), { t: { value: fc.col.texture }, tB: { value: fc.cube[0].texture }, F: fc.G, C: fc.C });
  // for the seam test (FMT=cube): the six pictures side by side, no glow
  fc.flat = quadPass(fs('vec3 h=texture(t,(gl_FragCoord.xy-F.xw)/F.y).rgb;'), { t, tB: { value: null }, F: fc.H = vec(0, 1, 1, 0), C: fc.C });
  if (FMT == 'cube') rr.setSize(fc.R * 6, fc.R * 2, false); else rr.setSize(w * 2, h, false);
  rr.setPixelRatio(1); setSea(1);
}
// where the time goes (SYNC=1): waits for the drawing and notes the time since the last call
let lapT = 0; function lap(n) { const g = rr.getContext(), f = globalThis.FILM; g.readPixels(0, 0, 1, 1, g.RGBA, g.FLOAT, new Float32Array(4)); const t = performance.now(); if (n) (f.laps[n] = f.laps[n] || []).push(Math.round(t - lapT)); lapT = t; }
// PROF=1: what every object costs when it is drawn alone, all six faces of one eye
function weigh(sc, t) { const L = []; sc.traverse((o) => { if (o !== sc && o.visible && (o.isMesh || o.isPoints || o.isLine)) L.push(o); }); const g = globalThis.FILM.costs = globalThis.FILM.costs || new Map(); const one = () => { rr.clear(true, true, false); rr.render(sc, cam); view(fc.col, 0, 0, 4, 4, false); fc.t.value = t.texture; rr.render(fc.put, cam); lap(''); return performance.now(); };
  for (const o of L) o.visible = false; let a = one(); a = one() - a; const zero = Math.max(0, a); for (const o of L) { o.visible = true; rr.setRenderTarget(t); const s = performance.now(); const d = one() - s - zero; o.visible = false; const c = g.get(o) || [0, 0]; c[0] += d; const q = o.geometry; c[1] += (q.instanceCount && isFinite(q.instanceCount) ? q.instanceCount : 1) * Math.min(q.drawRange.count, q.index ? q.index.count : q.attributes.position ? q.attributes.position.count : 0) / 3; g.set(o, c); }
  for (const o of L) o.visible = true; rr.setRenderTarget(t); rr.clear(true, true, false); rr.render(sc, cam); }
function filmTarget(dive, c) { // one target per kind and size, made when first needed
  const k = (dive ? 'd' : 's') + c, n = fc.N[c]; return fc[k] || (fc[k] = dive ? deepT(n[0], n[1], globalThis.FILM.msaa != null ? [DT[0], globalThis.FILM.msaa] : DT) : new WebGLRenderTarget(n[0], n[1], HDR));
}
function filmShot(px, py, pz, rx, ry, rz, ux, uy, uz, gx, gy, gz, D, sep, dv, ring, ex) {
  const fl = globalThis.FILM; if (fl.dry) { if (fl.dry < 4 && dv >= 0) { UL[3] = sea.time(dv); U.value = UL; sea.pre(dv); } return; }
  if (fl.yaw) { const c = Math.cos(fl.yaw / 57.29578), s = Math.sin(fl.yaw / 57.29578), a = [rx, ry, rz], b = [gx, gy, gz]; rx = a[0] * c - b[0] * s; ry = a[1] * c - b[1] * s; rz = a[2] * c - b[2] * s; gx = b[0] * c + a[0] * s; gy = b[1] * c + a[1] * s; gz = b[2] * c + a[2] * s; } // turned round, for the stereo test
  if (FMT == '180') return filmShot180(px, py, pz, rx, ry, rz, ux, uy, uz, gx, gy, gz, D, sep, dv, ring, ex);
  const A = UL, near = [], W3 = (v) => [v[0] * rx + v[1] * ux + v[2] * gx, v[0] * ry + v[1] * uy + v[2] * gy, v[0] * rz + v[1] * uz + v[2] * gz];
  A[0] = px; A[1] = py; A[2] = pz; A[3] = dv >= 0 ? sea.time(dv) : time; A[7] = 0; A[16] = 0; A[17] = D; A[28] = 1 / 3; A[31] = fc.a; A[20] = cur == SKY ? ov : 0; A[21] = 0;
  A[24] = ux; A[25] = uy; A[26] = uz; A[27] = 0; U.value = UL;
  const aim = (i) => { const f = F6[i], R = W3(f[0]), V = W3(f[1]), F = W3(f[2]); for (let k = 0; k < 3; k++) { A[4 + k] = R[k]; A[8 + k] = V[k]; A[12 + k] = F[k]; } const n = fc.N[f[3]], q = KIND[f[3]]; A[11] = q[2]; A[15] = q[3]; A[18] = fc.a / q[2]; A[19] = fc.a / q[3]; A[29] = 2 / n[0]; A[30] = 2 / n[1]; fc.J.value.set(q.slice(2)); return F; };
  if (fl.sync) lap('update'); aim(0); if (dv >= 0) sea.pre(dv); if (fl.sync) { rr.setRenderTarget(filmTarget(false, 0)); lap('light'); }
  fc.C.value.set([ex, 1, 0, BLOOM]);
  for (let e = 0; e < 2; e++) {
    A[27] = (e * 2 - 1) * sep * .5 * swap;
    for (let i = 0; i < 6; i++) {
      const f = F6[i], F = aim(i), t = filmTarget(dv >= 0, f[3]), n = t.width, m = t.height; if (fl.only != null && fl.only != i) continue;
      if (dv < 0) {
        const q = Math.acos(1 / Math.hypot(1, 1.04, 1.04));
        GRP.forEach((g, j) => { const x = g[0] - px, y = g[1] - py, z = g[2] - pz, d = Math.hypot(x, y, z); near[j] = d; const vis = d < g[3] * 1.2 || Math.acos(Math.max(-1, Math.min(1, (x * F[0] + y * F[1] + z * F[2]) / d))) < q + Math.asin(Math.min(1, g[3] / d)) + .02; for (let k = 4; k < g.length; k++) g[k].visible = vis; });
        GRP.forEach((g, j) => { let o = 10; near.forEach((d) => { if (d > near[j]) o += 10; }); for (let k = 4; k < g.length; k++) g[k].renderOrder = o + k; });
        mIce.visible = mIce.visible && ring; mIce2.visible = mRock.visible = mIce.visible && near[5] < 80; if (mRock.visible && !e) boulders(px, py, pz);
        mLine.visible = cur == SKY; mPhoto.visible = false; Z.value[0] = 0;
        if (mNebC.visible) { const nw = Math.ceil(n / VD), nh = Math.ceil(m / VD); Z.value[1] = nw; Z.value[2] = nh; view(volT, 0, 0, nw, nh, true); rr.render(mNeb, cam); }
      }
      if (dv >= 0) { for (let k = 0; k < 3; k++) { CF[k] = A[k]; CF[3 + k] = F[k]; CF[6 + k] = A[4 + k]; CF[9 + k] = A[8 + k]; } if (!fl.all) for (const o of globalThis.filmParts || []) o.face(CF); }
      t.scissorTest = false; t.viewport.set(0, 0, n, m); rr.setRenderTarget(t); rr.clear(true, true, false); rr.render(dv >= 0 ? sea.scene(dv) : world, cam); if (fl.prof && !e) weigh(dv >= 0 ? sea.scene(dv) : world, t);
      fc.t.value = t.texture;
      if (FMT == 'cube') { fc.H.value.set([i * fc.R, fc.R, 1, (1 - e) * fc.R]); rr.setRenderTarget(null); rr.setViewport(i * fc.R, (1 - e) * fc.R, fc.R, fc.R); rr.render(fc.flat, cam); rr.setViewport(0, 0, fc.R * 6, fc.R * 2); continue; }
      const r = RECT[i], s = fc.s; fc.F.value.set([i, s, fc.h, 0]); view(fc.col, r[0] * s, fc.h - (r[1] + r[3]) * s, r[2] * s, r[3] * s, false); rr.render(fc.put, cam);
      // into the glow's cube: the face that lies the same way
      const c = i == 0 ? 4 : i == 1 ? 0 : i == 2 ? 5 : i == 3 ? 1 : i == 4 ? 2 : 3; fc.F.value.set([c, FCUB, 0, 0]); fc.X.value.set(f[0]); fc.Y.value.set(f[1]); rr.setRenderTarget(fc.cube[0], c); rr.render(fc.bright, cam); if (fl.sync) lap(e + ' face ' + i);
    }
    if (FMT == 'cube') continue;
    const px1 = Math.PI / 480; // the glow's finest step: 1/480 of half a turn
    for (let i = 1; i < NBL; i++) for (let c = 0; c < 6; c++) { const u = fc.down.material.uniforms; u.t.value = fc.cube[i - 1].texture; u.F.value.set([c, FCUB >> i, px1 * (1 << (i - 1)), 0]); rr.setRenderTarget(fc.cube[i], c); rr.render(fc.down, cam); }
    for (let i = NBL - 1; i > 0; i--) for (let c = 0; c < 6; c++) { const u = fc.up.material.uniforms; u.t.value = fc.cube[i].texture; u.F.value.set([c, FCUB >> (i - 1), px1 * (1 << i), 0]); rr.setRenderTarget(fc.cube[i - 1], c); rr.render(fc.up, cam); }
    fc.G.value[0] = e * fc.w; rr.setRenderTarget(null); rr.setViewport(e * fc.w, 0, fc.w, fc.h); rr.render(fc.fin, cam); rr.setViewport(0, 0, fc.w * 2, fc.h); if (fl.sync) { rr.setRenderTarget(fc.cube[0], 0); lap(e + ' glow'); }
  }
  for (const o of globalThis.filmParts || []) o.face(null);
}
// a scene always runs from its first moment, so that pieces filmed one by one fit together
async function filmStart(stop) {
  if (globalThis.filmParts) filmParts.clear();
  globalThis.FILM = globalThis.FILM || {}; const k = diveOf(stop); if (k >= 0) await __load(k); head = false; hasO = false; mode = 0; auto = true; depth = .05; swap = 1;
  time = 0; for (let i = 0; i < stop; i++) time += DW[i]; ov = stop == SKY ? 1 : 0; pend = -1; fadeT = 1; go(stop, 2); return k;
}
// W = width of one eye. o: fmt '360' (default), '180', 'cube' (seam test); size = faces of the 180 format; sharp = size of the 360 faces, 1 = as in FSZ
window.__film = async (stop, from, n, fps, W, o = {}) => {
  FMT = o.fmt || '360'; globalThis.FILM = { dry: 9, laps: {}, ...o }; let H = W; if (FMT == '180') filmSize180(o.size || W * 2 / 3, W, W); else { filmSize(W); H = W * 9 / 8; if (FMT == 'cube') { W = fc.R * 3; H = fc.R * 2; } }
  await filmStart(stop);
  for (let i = 0; i < from; i++) { FILM.dry = Math.min(9, from - i); __step(1 / fps); } FILM.dry = 0;
  const g = rr.getContext(), px = new Uint8Array(W * 2 * H * 4); let T0 = performance.now();
  for (let i = 0; i < n; i++) { __step(1 / fps); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, W * 2, H, g.RGBA, g.UNSIGNED_BYTE, px); const e = g.getError(); if (e) console.log('gl error', e); const r = await fetch('/frame?' + i, { method: 'POST', body: px }); await r.text(); if (window.gc) gc(); if (!i && n > 1) T0 = performance.now(); }
  const ms = (performance.now() - T0) / Math.max(1, n - 1); if (o.prof) { const L = []; let i = 0; for (const [m, c] of FILM.costs) L.push([c[0] / n, c[1] / n, m.renderOrder, i++, (m.material.vertexShader || '').replace(/\s+/g, ' ').slice(-90)]); L.sort((a, b) => b[0] - a[0]); console.warn('costs\n' + L.slice(0, 24).map((l) => l[0].toFixed(0) + ' ms ' + (l[1] / 1000).toFixed(1) + 'k tris, order ' + l[2] + ' #' + l[3] + ' ' + l[4]).join('\n')); } return o.sync ? Math.round(ms) + ' ' + Object.entries(FILM.laps).map(([k, v]) => k + ' ' + v.slice(n > 1 ? 1 : 0).join('/')).join(', ') : ms;
};
window.__lens = () => Array.from(DW); // seconds of every stop, for film/queue.py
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
