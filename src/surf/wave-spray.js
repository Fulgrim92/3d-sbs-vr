// Everything white that flies, falls, rolls or hangs in the air round The Wave: whitewater of the broken part, the splash where the lip lands, water ropes and drops
// from its edge, spindrift the trade wind tears off the crests, the fan from the board's rail, mist and the spit inside the tube, and under water clouds and ropes of bubbles.
// All of it is one draw call of soft sprites that always turn towards the eye (the same way for every face of the film camera). Where each one is follows from the clock alone:
// it belongs to a fixed place along the wave and its age is how long ago the breaking point ran past, so nothing has to be remembered from picture to picture.
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, DynamicDrawUsage, Sphere, BufferGeometry, WebGLRenderTarget, RGBAFormat, ClampToEdgeWrapping, LinearFilter, LinearMipmapNearestFilter, Scene, Mesh, Camera, RawShaderMaterial, GLSL3, NoBlending } from 'three';
import { ORD, fix } from '../ocean/core.js';
import { sect, rest, other, W1, G, TRAIN, NC, WALL, OUTER, NO, TROUGH, ease, n1 } from './wave-shape.js';
import { inFace } from './wave-mesh.js';
import { ride, board, at, T_IN, turn, speed } from './ride.js';

// ---- pictures of spray, 4 x 2 in one: 0, 1 billowing whitewater; 2 mist; 3 a splash of drops; 4, 5 ropes of water; 6 bubbles; 7 torn veil. rg = shape (normal), b = light and dark, a = cover
const F_ATLAS = /*glsl*/`precision highp float;precision highp int;precision highp sampler3D;out vec4 o;uniform sampler3D tN;
float sat(float x){return clamp(x,0.,1.);}
vec4 no(vec3 p){return textureLod(tN,p,0.);}
vec3 h3(float x){vec3 p=fract(vec3(x)*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.xxy+p.yzz)*p.zyx);}
float hill(vec2 q,float k,float f){float r=length(q);vec3 p=vec3(q*.36,k*.37+.1);vec4 w=no(p*.7+.3);p.xy+=(w.rb-.5)*.16;float a=no(p).g,b=no(p*2.3+.2).g,c=no(p*5.1+.5).a,d=no(p*11.+.1).a;
  return (1.-r*1.12)*1.15+(a-.62)*1.5+(b-.6)*.62+(.42-c)*.34*f+(.42-d)*.13*f;}
void main(){
  vec2 c=gl_FragCoord.xy/512.,q=fract(c)*2.-1.;float k=floor(c.x)+4.*floor(c.y),r=length(q),edge=smoothstep(1.,.86,max(abs(q.x),abs(q.y)));vec3 n=vec3(0,0,1);float a=0.,b=1.;
  if(k<1.5){float h0=hill(q,k,1.),e=.05,h=hill(q,k,.25),x=hill(q+vec2(e,0),k,.25),y=hill(q+vec2(0,e),k,.25);a=smoothstep(.02,.40,h0);float z=sqrt(max(h,.02));
    n=normalize(vec3(-(sqrt(max(x,.02))-z)/e*.55+q.x*.5,-(sqrt(max(y,.02))-z)/e*.55+q.y*.5,1.));b=.55+.6*no(vec3(q*.9,k*.31)).g+.25*(no(vec3(q*2.7,.4+k*.31)).g-.5);
    // single drops thrown off the edge
    float d=0.;for(int i=0;i<60;i++){vec3 g=h3(float(i)*3.7+k*91.);float t=g.x*6.283,l=.62+.36*g.y;d=max(d,smoothstep(1.,.5,length(q-vec2(cos(t),sin(t))*l)/(.006+.018*g.z*g.z)));}a=max(a,d*.9);}
  else if(k<2.5){float f=no(vec3(q*.22,.2)).r*.6+no(vec3(q*.5+.3,.6)).r*.4;a=pow(sat(1.-r),1.3)*smoothstep(.22,.72,f)*1.25;n=normalize(vec3(q*.7,1.));b=1.;}
  else if(k<3.5){for(int i=0;i<150;i++){vec3 g=h3(float(i)*5.1+7.);float t=g.x*6.283,l=pow(g.y,.8)*.92,s=(.007+.03*g.z*g.z*g.z)*(1.2-.6*l);vec2 e=vec2(cos(t),sin(t)),u=q-e*l;u=vec2(dot(u,e)*.55,u.x*e.y-u.y*e.x);float m=length(u)/s;if(m<1.3){float v=smoothstep(1.2,.7,m);if(v>a){a=v;n=normalize(vec3(-(q-e*l)/s*.7*-1.,.6));b=.8+.4*g.y;}}}
    a=max(a,sat(1.-r*1.3)*.34*no(vec3(q*.8,.3)).g);}
  else if(k<5.5){float m=no(vec3(q.x*.9,q.y*.10,k*.3)).b,w=no(vec3(q.x*.35,q.y*.16,k*.21+.4)).r-.5,x=q.x+w*.55,s=0.,y=q.y*.5+.5;
    for(int i=0;i<9;i++){vec3 g=h3(float(i)*2.3+k*17.);float u=x-(g.x*1.5-.75)-.10*sin(q.y*3.+g.y*6.),l=mix(.35,1.,g.z),t=smoothstep(l,l-.4,y),wd=(.035+.05*g.y)*(.35+.65*t)*(.7+.6*no(vec3(g.x,q.y*.5+g.y,.5)).r);float f=smoothstep(wd,wd*.45,abs(u))*smoothstep(l+.02,l-.25,y+.25*(no(vec3(g.z,q.y*1.1,.2)).a-.5));if(f>s){s=f;n=normalize(vec3(u/wd,0.,.7));}}
    a=s*smoothstep(0.,.10,y)*smoothstep(1.,.7,abs(q.x));b=.7+.6*m;}
  else if(k<6.5){for(int i=0;i<90;i++){vec3 g=h3(float(i)*7.7+3.);float t=g.x*6.283,l=sqrt(g.y)*.9,s=.012+.07*g.z*g.z*g.z;vec2 u=(q-vec2(cos(t),sin(t))*l)/s;float m=length(u);if(m<1.){float v=(.25+.75*m*m*m)*smoothstep(1.,.88,m)+.9*exp(-dot(u-vec2(-.3,.45),u-vec2(-.3,.45))*14.);if(v>a){a=v;n=normalize(vec3(u,.6));}}}a=sat(a);b=1.;}
  else{vec2 u=vec2(q.x*.16,q.y*.62);vec4 w=no(vec3(u*.5,.7));float f=no(vec3(u.x+w.r*.12,u.y+w.b*.2,.33)).r*.55+no(vec3(u.x*2.4,u.y*3.+w.r*.3,.66)).r*.3+no(vec3(u.x*7.,u.y*7.,.1)).b*.15;
    a=smoothstep(.40,.72,f)*sat(1.-q.y*q.y)*sat(1.-q.x*q.x);n=normalize(vec3(q*.4,1.));b=.8+.5*f;}
  o=vec4(n.xy*.5+.5,b*.5,a*edge);
}`;
const V_SPRAY = /*glsl*/`in vec4 iA,iB,iC;out vec3 X,Yy,Zz,P;out vec2 uv;flat out vec4 c;flat out float k;flat out vec3 cM,cF,cT; // iA = place, size; iB = direction it is drawn out along (0 = none: then w turns it), stretch; iC = cover, sunlight 0..1, daylight 0..1, picture + turn
void main(){
  vec2 q=vec2(gl_VertexID%4,gl_VertexID/4)*(2./3.)-1.;vec3 d=iA.xyz-uC.xyz;float D=length(d);d/=max(D,1e-4);k=floor(iC.w);float w=fract(iC.w)*6.2831853;
  X=nrm(cross(vec3(0,1,0),d)+vec3(1e-4,0,0));Yy=cross(d,X);
  if(dot(iB.xyz,iB.xyz)>.01){Yy=nrm(iB.xyz-d*dot(iB.xyz,d)+vec3(0,1e-4,0));X=cross(Yy,d);}else{float C=cos(w),S=sin(w);vec3 x=X*C+Yy*S;Yy=Yy*C-X*S;X=x;}
  Zz=-d;P=iA.xyz+(X*q.x+Yy*q.y*iB.w)*iA.w;uv=(vec2(mod(k,4.),floor(k/4.))+q*.498+.5)*vec2(.25,.5);c=iC;
  // what changes little across a sprite is worked out here: light of mist, light thrown forwards by drops, air between
  float x=dot(d,L_SUN),fw=.10+.45*pow(max(x*.5+.5,0.),4.)+2.6*pow(max(x,0.),18.);cT=vec3(1);cF=vec3(0);
  if(WET<.5){cM=W[14].rgb*iC.y*fw*.30;if(D>60.){cT=exp(-D*W[12].rgb);cF=skyB(vec3(d.x,.012,d.z),4.5)*(1.-cT);}if(k==2.||k==7.){vec3 n=nrm(Zz+vec3(0,.6,0));cM+=(W[14].rgb*iC.y*.42+ambient(n)*iC.z*1.15)*.3183*vec3(.90,.96,1.);}}
  else{cM=vec3(1);cT=exp(-wC*D);cF=waterLight(d)*(1.-exp(-rate(d)*D));}
  // drawn as if a little nearer, so that it does not end in a hard line where it touches the water
  vec4 g=proj(P),h=proj(P-d*min(iA.w*(k==7.?.08:.2),D*.3));g.z=h.z/h.w*g.w;gl_Position=g;
}`;
const F_SPRAY = /*glsl*/`in vec3 X,Yy,Zz,P;in vec2 uv;flat in vec4 c;flat in float k;flat in vec3 cM,cF,cT;uniform sampler2D tA;
void main(){
  vec4 t=texture(tA,uv);float a=t.a*c.x;if(a<.006)discard;float b=t.b*2.;vec3 col;
  if(WET<.5&&(k==2.||k==7.))col=cM*(.35+.65*b);
  else{vec2 m=t.rg*2.-1.;vec3 N=normalize(X*m.x+Yy*m.y+Zz*sqrt(max(1.-dot(m,m),.05)));
    if(WET<.5)col=(W[14].rgb*c.y*(.62*pow(max(dot(N,L_SUN)*.5+.5,0.),1.4)+.16)+ambient(N)*c.z*1.15)*.3183*mix(vec3(.66,.90,1.),vec3(.92,.96,1.),c.y)*(.35+.65*b)+cM*(1.-a*.75);
    else{N=normalize(mix(Zz,N,.8));b=mix(1.,b,.8);float up=N.y*.5+.5,nl=dot(N,L_WATER);vec3 S=W[4].rgb*exp(wK*min(P.y,0.)/wL.y);
      col=(S*c.y*(1.05*max(nl*.7+.3,0.)+.25*pow(max(dot(-Zz,L_WATER),0.),3.))+mix(wDown,wUp,up*up)*1.25*c.z)*vec3(.55,.93,1.)*b*.42;}}
  col=col*cT+cF;
  o=vec4(col*a,a);
}`;

const MAX = 9000, F = 12;
const T = new Float32Array(4096); { let a = 99; for (let i = 0; i < 4096; i++) { a = Math.imul(a, 1103515245) + 12345 | 0; T[i] = ((a >>> 9) & 65535) / 65536; } }
const h = (k, j) => T[(Math.imul(k, 73) + j * 911 + ((k >> 9) * 37)) & 4095]; // a fixed chance number for place k, purpose j
const fr = (x) => x - Math.floor(x);

export function createSpray(ctx) {
  const rr = ctx.rr, D = new Float32Array(MAX * F), key = new Float32Array(MAX), ord = [], ib = new InstancedInterleavedBuffer(new Float32Array(MAX * F), F), g = new InstancedBufferGeometry(); ib.setUsage(DynamicDrawUsage);
  { const I = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const q = y * 4 + x; I.push(q, q + 1, q + 4, q + 4, q + 1, q + 5); } g.setIndex(I); } ['iA', 'iB', 'iC'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(ib, 4, i * 4))); g.instanceCount = 0; g.boundingSphere = new Sphere();
  const tA = new WebGLRenderTarget(2048, 1024, { format: RGBAFormat, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, minFilter: LinearMipmapNearestFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
  const mesh = ctx.mesh(g, ctx.mat({ vs: V_SPRAY, fs: F_SPRAY, blend: 'mix', side: 'both', uniforms: { tA: { value: tA.texture } } }), ORD.MIX);
  const bake = () => { const tri = new BufferGeometry(), sc = new Scene(), cam = new Camera(); tri.setDrawRange(0, 3); sc.matrixAutoUpdate = sc.matrixWorldAutoUpdate = cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
    sc.add(fix(new Mesh(tri, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: 'precision highp float;void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}', fragmentShader: F_ATLAS, uniforms: { tN: ctx.tN }, depthTest: false, depthWrite: false, blending: NoBlending, side: 2 })), 0)); rr.setRenderTarget(tA); rr.render(sc, cam); rr.setRenderTarget(null); }; bake.heavy = 1;

  let n = 0, ex = 0, ey = 0, ez = 0; const E = [0, 0, 0], B = [0, 0, 0], sun = ctx.water.sun, C = new Map();
  // near = how close to the eyes it may come before it has faded away
  function put(x, y, z, size, kind, alpha, sv, dl, ax = 0, ay = 0, az = 0, st = 1, rot = 0, near = .7) {
    const q = Math.hypot(x - ex, y - ey, z - ez); alpha *= ease(near * .6 + size * 1.2, near + .5 + size * 2.3, q); if (alpha < .008 || n >= MAX) return;
    const o = n * F; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = size; D[o + 4] = ax; D[o + 5] = ay; D[o + 6] = az; D[o + 7] = st; D[o + 8] = alpha > 1 ? 1 : alpha; D[o + 9] = sv; D[o + 10] = dl; D[o + 11] = kind + (rot - Math.floor(rot)) * .999; key[n] = q; n++;
  }
  // the cross-section at z, kept for all who ask in the same picture
  const pool = []; let used = 0;
  function cut(z, S) { const k = Math.round(z * 4); let c = C.get(k); if (c) return c; c = pool[used] || (pool[used] = { Q: new Float64Array(NC * 2) }); used++; S.fine = 1; sect(k / 4, S, c.Q); c.cx = G.cx + S.cx; c.cy = G.cy; c.k = G.k; c.r = rest(S.cx + 1, k / 4, S); c.s2 = G.s2; c.m = G.broken; C.set(k, c); return c; }
  // does the sun get over the crest to this place? (as in the shader)
  const lit = (x, y, z, S) => { const d = x - (S.cx - 1.2); if (d <= 0) return 1; const t = d / Math.max(-sun[0], .02), s = S.bz - z - sun[2] * t; return ease(-.5, .6, y + sun[1] * t - 1.6 - 2.7 * ease(-70, -6, s) + 2 * ease(S.open + 10, S.open + 30, s)); };

  function dry(t, S) {
    const bz = S.bz, cx = S.cx, op = S.open, dp = bz - ez;
    // ---- the rolling whitewater behind: lumps that rise on its front and sink back on its top
    for (let k = Math.floor((bz - op - 190) / .3); k * .3 < bz - op - 1; k++) {
      const z = (k + h(k, 1)) * .3, s = bz - z, far = Math.abs(z - ez); if (far > 40 && (k & 1)) continue; if (far > 90 && (k & 3)) continue; const big = far > 90 ? 1.9 : far > 40 ? 1.35 : 1;
      const c = cut(z, S), life = 1.5 + h(k, 2), u = fr(h(k, 3) + t / life), cyc = Math.floor(h(k, 3) + t / life), gr = ease(op + 1, op + 9, s), q = .06 + .94 * Math.pow(fr(h(k + cyc * 7, 4) + u * .25), .8);
      const i = Math.round(TROUGH + 6 + q * (OUTER + NO - 14 - TROUGH)), inside = i < WALL && c.m < .35; if (inside && c.m < .3) continue;
      const x = c.Q[i * 2] + cx, y = c.Q[i * 2 + 1] + c.r, sz = (.55 + .75 * h(k, 5)) * big * (1 + .3 * u), a = gr * Math.sin(u * Math.PI) ** .6 * Math.exp(-Math.max(0, s - 60) / 90);
      put(x + .25 * sz, y + .30 * sz, z, sz, k & 1, a, lit(x + .5, y + .5, z, S), .85, 0, 0, 0, 1, h(k, 6) + t * .02 * (h(k, 7) - .5));
    }
    // ---- the splash where the lip lands
    for (let k = Math.floor((bz - op - 16) / .09); k * .09 < bz - op + 1.5; k++) {
      const z = (k + h(k, 11)) * .09, s = bz - z, ta = (s - op + 1.2 - h(k, 12) * 3) / 9, life = .7 + .9 * h(k, 13); if (ta < 0 || ta > life || Math.abs(z - ez) > 110) continue; const u = ta / life, c = cut(bz - op, S), v = 2.5 + 4.6 * h(k, 14) ** 1.5, w = -.4 + 3.6 * h(k, 15);
      const x = c.Q[WALL * 2] + cx + .25 + w * ta, y = -.6 + c.r + v * ta - 4.6 * ta * ta, big = h(k, 16) < .5; if (y < -1.1) continue;
      put(x, y, z + (h(k, 17) - .3) * 1.2 * ta, big ? .12 + .65 * u + .35 * h(k, 18) ** 2 : .3 + .5 * u, big ? k & 1 : 3, (1 - u * u) * ease(0, .12, u) * (big ? .85 : .95), lit(x, y, z, S), .9, 0, 0, 0, 1, h(k, 19) + ta * (h(k, 20) - .5) * .4);
    }
    // ---- the edge of the lip: feathering first, then ropes and drops that fall ahead of it
    for (let k = Math.floor((bz - op - 1) / .07); k * .07 < bz + 5; k++) {
      const z = (k + h(k, 21)) * .07, s = bz - z, c = cut(z, S), o = WALL * 2; if (Math.abs(z - ez) > 45 && (k & 3)) continue; const x = c.Q[o] + cx, y = c.Q[o + 1] + c.r; let dx = c.Q[o] - c.Q[o - 6], dy = c.Q[o + 1] - c.Q[o - 5]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const st = ease(-5, 1.5, s) * (1 - ease(op - 1, op + .5, s)), sl = lit(x, y, z, S), r = h(k, 22), th = ease(1, 5, s);
      if (r < .30) { const L = (.16 + .42 * h(k, 23) ** 2) * (.4 + .6 * th); put(x - dx * L * .15, y - dy * L * .15, z, .055 + .075 * h(k, 24), 4 + (k & 1), st * .8, sl, .9, dx, dy, (h(k, 25) - .5) * .3, L / .1, 0, .45); }
      else { const life = .35 + .35 * h(k, 26), a = h(k, 27) + t / life, u = fr(a), ta = u * life, q = h(k + Math.floor(a) * 13, 28), v = 2 + 3 * q; put(x + dx * v * ta + (q - .5) * .1, y + dy * v * ta - 4.9 * ta * ta * th + (1 - th) * 1.3 * ta, z + (h(k, 29) - .5) * ta, (.06 + .13 * h(k, 30)) * (1 + 1.6 * u), r < .75 ? 3 : 2, st * (1 - u) * (r < .75 ? .9 : .45), sl, .9, 0, 0, 0, 1, h(k, 31), .5); }
    }
    // ---- the torn edge while it stands over him: knots of white water along it, sheets of drops thrown on ahead, and a veil the wind lifts off its back
    if (S.torn > 0) for (let k = Math.floor((bz - op - 1) / .025); k * .025 < Math.min(bz + 26, ez + 60); k++) {
      const z = (k + h(k, 101)) * .025, far = Math.abs(z - ez); if (far > 22 && (k & 3)) continue; const s = bz - z, c = cut(z, S), o = WALL * 2, x = c.Q[o] + cx, y = c.Q[o + 1] + c.r; let dx = c.Q[o] - c.Q[o - 6], dy = c.Q[o + 1] - c.Q[o - 5]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const st = S.torn * ease(-16, 0, s) * (1 - ease(op - 1, op + .5, s)), th = ease(0, 6, s), gu = ease(-.5, .35, n1(z * .45 + 17) + .6 * n1(z * 1.7 + 3)), r = h(k, 102), sl = lit(x, y, z, S), big = far > 22 ? 1.8 : 1;
      if (r < .42) { const w = h(k, 103), e = (w - .75) * .34; put(x + dx * e, y + dy * e + .02, z, (.03 + .10 * h(k, 104) ** 2) * big * (.6 + .6 * gu), k & 1, st * (.25 + .6 * gu), sl, .95, 0, 0, 0, 1, h(k, 105) + t * .15 * (h(k, 106) - .5), .4); }
      else if (r < .80) { const life = .5 + .5 * h(k, 107), a = h(k, 108) + t / life, u = fr(a), ta = u * life, q = h(k + Math.floor(a) * 17, 109), v = 1.2 + 4.2 * q * q; put(x + dx * v * ta, y + dy * v * ta + (1.6 * (1 - th) + .5) * ta - 4.9 * ta * ta * (.35 + .65 * th), z + (h(k, 110) - .35) * 1.6 * ta, (.07 + .16 * h(k, 111)) * big * (1 + 1.5 * u), 3, st * (.3 + .7 * gu) * (1 - u) * ease(0, .06, u), sl, .95, 0, 0, 0, 1, h(k, 112), .45); }
      else { const life = .7 + .6 * h(k, 113), a = h(k, 114) + t / life, u = fr(a), ta = u * life, q = h(k + Math.floor(a) * 7, 115); put(x - 5.5 * ta, y + .08 + (1.2 + 1.8 * q) * ta - 1.4 * ta * ta, z + 1.6 * ta, (.16 + .8 * u) * big, 7, st * gu * .42 * (1 - u) ** 1.2 * ease(0, .08, u), 1, 1, -.95, .22 - .25 * ta, .25, 1.8, h(k, 116), .45); }
    }
    // ---- spindrift: the wave runs into the trade wind, which tears a veil off the crest and leaves it hanging behind
    for (let k = Math.floor((bz - op - 9) / .22); k * .22 < Math.max(bz + 42, ez + 90); k++) {
      const z = (k + h(k, 41)) * .22, s = bz - z; if (Math.abs(z - ez) > 40 && (k & 1) || Math.abs(z - ez) > 100) continue; const c = cut(z, S), i = OUTER + NO - 1, life = .9 + .8 * h(k, 42), a = h(k, 43) + t / life, u = fr(a), ta = u * life, q = h(k + Math.floor(a) * 5, 44), gu = .35 + .65 * ease(-.35, .55, n1(z * .14 - t * .35) + .5 * n1(z * .5 - t));
      const st = (.22 + .78 * ease(-40, -3, s)) * (1 - ease(op + 2, op + 9, s)) * gu, x = c.Q[i * 2] + cx - 8.5 * ta - .2, y = c.Q[i * 2 + 1] + c.r + .1 + (1.0 + 1.5 * q) * ta - 1.25 * ta * ta;
      put(x, y, z + 2.2 * ta, .22 + 1.0 * u + .3 * q, q < .3 ? 3 : 7, st * (q < .3 ? .55 : .30) * (1 - u) ** 1.2 * ease(0, .08, u), 1, 1, -.95, .16 - .25 * ta, .25, q < .3 ? 1 : 1.9, h(k, 45));
    }
    // ---- the other waves of the set
    for (let j = 0; j < TRAIN.length; j++) { const X0 = cx + TRAIN[j][0], fd = Math.abs(X0); if (fd > 420) continue; const bj = bz + TRAIN[j][2];
      for (let k = Math.floor(Math.max(bj - 170, ez - 260) / 1.1); k * 1.1 < Math.min(bj + 45, ez + 260); k++) {
        const z = (k + h(k, 51 + j)) * 1.1, s = other(j, z, S), hh = W1[0], b = W1[1]; if (hh < .9) continue; const life = 1.6 + h(k, 52), a = h(k, 53 + j) + t / life, u = fr(a), q = h(k + Math.floor(a) * 3, 54 + j), y = hh + rest(X0, z, S) - W1[0];
        const sp = ease(-55, -4, s) * (1 - ease(4, 26, s)); if (sp > .05) put(X0 - 1 - 6 * u * life, hh + .3 + .8 * u, z, 1.0 + 1.8 * u, 7, sp * .42 * (1 - u) * ease(0, .1, u), 1, 1, -.95, .1, .2, 1.7, q);
        if (b > .1) put(X0 + 1.4 + 2.2 * q, hh * (.1 + .75 * h(k, 55)) - .1, z, 1.1 + .9 * q, k & 1, b * Math.sin(u * Math.PI) * Math.exp(-Math.max(0, s - 30) / 70), .75, .9, 0, 0, 0, 1, q);
      } }
    // ---- his own spray: a fan off the rail in the turns, and the wash behind the fins
    if (t > 19 && t < 91) {
      const rate = 900; for (let k = Math.max(Math.ceil((t - 1.25) * rate), 19 * rate); k < t * rate; k++) {
        const tb = k / rate, ta = t - tb; board(tb, B); const v = speed(tb), w = Math.max(-1, Math.min(1, turn(tb))), hard = Math.abs(w) ** 1.3 * (1 - .8 * ease(57, 61, tb)), r = h(k, 61), fan = h(k, 62) < .72;
        const sx = w > 0 ? 1 : -1, z0 = B[2] - .55 - .5 * h(k, 63);
        if (fan) { const p = r ** .7, vx = sx * (.5 + 3.4 * p) * (.35 + hard), vy = (.7 + 3.6 * p * (.6 + .4 * h(k, 64))) * (.25 + hard), vz = v * (.30 + .28 * h(k, 65)), x = B[0] - sx * .12 + vx * ta + (sx < 0 ? -.4 * ta : 0), y = B[1] + .04 + vy * ta - 4.9 * ta * ta; if (y < B[1] - 1.8) continue;
          put(x, y, z0 + vz * ta, (.035 + .06 * h(k, 66)) * (1 + 4.5 * ta), h(k, 67) < .62 ? 3 : 2, (.12 + .88 * hard) * (1 - ta / 1.25) * (h(k, 67) < .62 ? .95 : .5), lit(x, y, z0, S), .95, 0, 0, 0, 1, h(k, 68), .9); }
        else if (ta < .9) put(B[0] + (r - .5) * .3 * (1 + 2 * ta), B[1] + .05 + 1.1 * ta - 2.4 * ta * ta, z0 + v * .12 * ta, .035 + .17 * ta, h(k, 69) < .3 ? k & 1 : h(k, 69) < .65 ? 3 : 2, .30 * (1 - ta / .9), lit(B[0], B[1], z0, S), .9, 0, 0, 0, 1, h(k, 68), .9);
      } }
    // ---- inside the tube: the foam ball that chases him, mist, and the breath the tube blows out now and then
    if (dp > -4) {
      const z1 = Math.min(bz - op - 2.2, ez - 5.2);
      for (let k = Math.floor((z1 - 15) / .10); k * .10 < z1; k++) { const z = (k + h(k, 71)) * .10, c = cut(z, S), de = ease(0, 6, z1 - z), an = h(k, 72) * 6.283 - t * (2.2 + h(k, 73)), r = Math.sqrt(h(k, 74)) * (1.0 - .1 * de), low = h(k, 75) < .4;
        const rx = Math.cos(an) * r * 2.3 * c.k, ry = Math.sin(an) * r * 2.3 * c.k; put(c.cx + rx, c.cy + (low ? -Math.abs(ry) : ry) + c.r - .15, z, .5 + .7 * h(k, 76) + .5 * de, h(k, 78) < .75 ? k & 1 : 2, (low ? .85 : .75) * de ** (low ? .6 : 1.3), .13, .95 - .25 * de, 0, 0, 0, 1, h(k, 77) - t * .1); }
      const puff = (t0) => { const q = t - t0; return q > 0 && q < 5 ? q : -1; };
      for (const t0 of [63.4, 72.6, 82.2]) { const q = puff(t0); if (q < 0) continue; for (let k = 0; k < 150; k++) { const v = 9 + 9 * h(k, 81), z = ez - 11 + (v - 1.5 * q) * q * .72 - 4 * h(k, 82), an = h(k, 83) * 6.283, c = cut(z, S), sz = .6 + .6 * h(k, 85) + .3 * q, r = Math.sqrt(h(k, 84)) * Math.max(.25, 2.1 * c.k - sz), out = ease(-2, 6, z - bz + 5);
          put(c.cx + Math.cos(an) * r + out * 1.2, Math.max(-.6, c.cy + Math.sin(an) * r * .9 + c.r), z, sz, 2, .09 * ease(0, .5, q) * (1 - ease(1.6, 4.5, q)), .35 + .65 * out, .6 + .4 * out, 0, 0, 0, 1, h(k, 86) + t * .03, 1.1); } }
      for (let k = Math.floor((ez - 9) / .6); k * .6 < bz + 3; k++) { const z = (k + h(k, 91)) * .6, c = cut(z, S), an = h(k, 92) * 6.283 + t * .5 * (h(k, 93) - .5), sz = .6 + .6 * h(k, 95), r = Math.sqrt(h(k, 94)) * Math.max(.25, 2.1 * c.k - sz), o = ease(-1, 7, bz - z); put(c.cx + Math.cos(an) * r, c.cy + Math.sin(an) * r + c.r, z, sz, 2, .11 * o, .4 + .6 * (1 - ease(0, op, bz - z)), .7, 0, 0, 0, 1, h(k, 96) + t * .02, 1.2); }
    }
  }
  function wet(t, S) {
    const bz = S.bz, cx = S.cx, q0 = t - T_IN;
    // ---- clouds of bubbles the broken wave drives down, anchored in the still water; they brighten as the wave passes, then rise and thin out
    const g = 1.35; for (let i = Math.floor((S.world - 26) / g); i * g < S.world + Math.min(cx + 7, 60); i++) for (let j = Math.floor((ez - 34) / g); j * g < Math.min(ez + 46, bz + 2); j++) {
      const k = i * 131 + j, x = (i + h(k, 1)) * g - S.world, z = (j + h(k, 2)) * g, u = cx - x, age = u / 9, s = bz - z, on = ease(S.open - 6, S.open + 1, s) * ease(-5, 1.5, u); if (on < .02) continue;
      const dep = h(k, 3), y = -.25 - (.3 + 2.3 * dep * dep) * ease(-4, 3, u) * Math.exp(-age / 5) + rest(x, z, S) * .5 + (.8 + 3.5 * n1(z * .2 + 7) * 0) * ease(6, 0, u) * (1 - dep) * .8, roll = age < 1.2 ? (1.2 - age) * 1.2 : 0;
      put(x, y, z, .7 + .8 * h(k, 4) + .15 * Math.min(age, 4), k & 1, .72 * on * Math.exp(-Math.max(0, age - .4) / (1.0 + 2.2 * (1 - dep))), .8, 1, 0, 0, 0, 1, h(k, 5) + roll + t * .02, 1.0);
    }
    // ---- ropes of bubbles wound round the vortices that hang under the roller, drawn out from the lip to the back of the wave
    for (let j = Math.floor((ez - 26) / 3.1); j * 3.1 < Math.min(ez + 40, bz - 3); j++) { const z0 = (j + h(j, 11)) * 3.1, s = bz - z0, on = ease(S.open - 2, S.open + 5, s); for (let k = 0; k < 130; k++) { const p = (k + h(k + j * 31, 12)) / 130, u = -1.5 + 15 * p, x = cx - u, age = u / 9, an = p * 26 + t * 5 + j, r = (.10 + .34 * p) * (.45 + .9 * h(k + j * 7, 16)) * (1 + .3 * Math.sin(p * 9 + j)), y0 = -.9 - 1.5 * Math.sin(Math.min(1, p * 1.25) * 2.6) + .35 * Math.sin(p * 7 + j * 2 + t * .8);
        put(x, y0 + Math.sin(an) * r, z0 + .9 * Math.sin(p * 4 + j) + Math.cos(an) * r, .07 + .16 * p * (.6 + .8 * h(k, 13)), h(k, 14) < .45 ? 6 : k & 1, on * .55 * (1 - p) ** .7 * ease(0, .06, p), 1, 1, 0, 0, 0, 1, h(k, 15) + t * .3, .9); } }
    // ---- what he takes down with him: a burst of white that clears within two seconds, then streams of bubbles on their way up
    for (let k = 0; k < 420; k++) { const a = h(k, 21) * 6.283, el = Math.asin(h(k, 22) * 2 - 1), r = .9 + 2.6 * h(k, 23) + q0 * .5, v = .25 + .35 * h(k, 24); put(ex + Math.cos(a) * Math.cos(el) * r, ey + at0(t) * 0 + Math.sin(el) * r + v * q0 - .4 * q0, ez + Math.sin(a) * Math.cos(el) * r, .25 + .55 * h(k, 25), h(k, 26) < .4 ? 6 : 2 * (k & 1), .34 * (1 - ease(.3, 2.2 + 1.5 * h(k, 27), q0)), .9, 1, 0, 0, 0, 1, h(k, 28) + t * .1, .55); }
    for (let k = 0; k < 700; k++) { const col = k % 28, a = h(col, 31) * 6.283, r = 1.6 + 5.5 * h(col, 32), life = 5 + 3 * h(col, 33), w = h(k, 34) + t / life, u = fr(w), y = -9 + 9.2 * u; put(Math.cos(a) * r + .16 * Math.sin(u * 14 + k) + .3 * Math.sin(u * 3 + col), y, 658 - 5 * h(col, 35) * 0 + Math.sin(a) * r + (ez - 658) * .8 + .16 * Math.cos(u * 11 + k * 2), .02 + .045 * u * h(k, 36), 6, .8 * ease(0, .1, u) * ease(1, 3, q0), 1, 1, 0, 0, 0, 1, h(k, 37), .7); }
  }
  const at0 = () => 0;
  function fill(t, S) {
    n = 0; C.clear(); used = 0; ride(t, E); ex = E[0]; ey = E[1]; ez = E[2]; if (t > T_IN) wet(t, S); else dry(t, S);
    ord.length = n; for (let i = 0; i < n; i++) ord[i] = i; ord.sort((a, b) => key[b] - key[a]); face(null); globalThis.filmParts?.add(me);
  }
  // hands over the sprites from far to near; for the film only those this face of the cube shows
  function face(c) { const A = ib.array; let k = 0; for (let i = 0; i < n; i++) { const a = ord[i] * F; if (c && !inFace(c, D[a], D[a + 1], D[a + 2], D[a + 3] * 1.42 * Math.max(1, D[a + 7]))) continue; for (let j = 0; j < F; j++) A[k + j] = D[a + j]; k += F; }
    ib.clearUpdateRanges(); ib.addUpdateRange(0, Math.max(F, k)); ib.needsUpdate = true; g.instanceCount = k / F; }
  const me = { face };
  return { objects: [mesh], jobs: [bake], fill, lit, count: () => n };
}
