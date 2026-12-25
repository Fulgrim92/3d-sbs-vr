// Clouds of The Wave: caps and rags that hang on the island's summits, and towers of cumulus far out over the open ocean.
// Each cloud is a small volume of puffs and noise, marched once while loading as it looks from the wave (the viewer moves 900 m, the clouds are 3 to 40 km
// away), into one tile of an atlas: r = sunlight that reaches the parts seen (with the path towards the sun marched as well), g = sky light, b = how much of the
// light comes through thin edges, a = cover. The colours are put in when drawing, so they follow the sun as it climbs.
import { WebGLRenderTarget, RGBAFormat, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, Camera, BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute } from 'three';
import { ORD, fix, rng } from '../ocean/core.js';
import { GLSL_MIST } from './land-isle.js';

const TILE = 512, COLS = 6;
const V_BAKE = /*glsl*/`out vec2 v;void main(){v=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(v,.5,1);}`;
const F_BAKE = /*glsl*/`in vec2 v;uniform vec4 Q[14]; // 0: sun in the cloud's frame, kind; 1: size of the noise, raggedness, how solid, seed; 2..13 puffs: centre, radius
float puffs(vec3 p){float d=9.;for(int i=2;i<14;i++){if(Q[i].w<=0.)break;vec3 e=p-Q[i].xyz;e.y*=e.y<0.?1.7:1.;float r=length(e)-Q[i].w,h=clamp(.5+.5*(d-r)/.10,0.,1.);d=mix(d,r,h)-.10*h*(1.-h);}return d;}
float dens(vec3 p,float d){
  if(d>.24)return 0.;vec3 q=p*Q[1].x+Q[1].w;vec4 a=noi(q*.42,0.),b=noi(q*1.07+.3,0.),c=noi(q*2.6+.7,0.);
  float e=.055+(a.r-.5)*.34+(.62-a.g)*.34+(.6-b.g)*.24+(.6-c.g)*.12;
  d+=e*Q[1].y;d+=smoothstep(.10*Q[0].w+.05*(b.r-.5)+.03,.10*Q[0].w,p.y)*.40;
  return smoothstep(.0,-.09,d);
}
void main(){
  vec3 p=vec3(v.x,(v.y*.5+.5)*Q[0].w,-1.15),L=normalize(Q[0].xyz);float T=1.,z=-1.15,k=34.*Q[1].z;vec3 s=vec3(0);z+=.02*h11(dot(gl_FragCoord.xy,vec2(1.,57.31)));
  for(int i=0;i<64;i++){
    p.z=z;float d=puffs(p);if(z>1.15||T<.012)break;if(d>.24){z+=max(d-.2,.03);continue;}
    float r=dens(p,d),h=.032;
    if(r>.004){
      float t=0.,x=.030;vec3 l=p;for(int j=0;j<6;j++){l+=L*x;t+=dens(l,puffs(l))*x;x*=1.55;}
      float a=1.-exp(-r*k*h),dir=.86*exp(-t*k*.75)+.24*exp(-t*k*.16);
      float sk=mix(.35,1.,smoothstep(.0,.7,p.y/Q[0].w))*mix(1.05,.45,smoothstep(.06,-.20,d));
      s+=T*a*vec3(dir,sk,exp(-t*k*1.6));T*=1.-a;}
    z+=h;
  }
  float e=smoothstep(1.,.86,abs(v.x))*smoothstep(1.,.88,v.y)*smoothstep(-1.,-.97,v.y);o=vec4(s,1.-T)*e;
}`;
const V_CLOUD = /*glsl*/`uniform vec4 G;in vec4 aP,aS;out vec2 u;out vec3 P;flat out vec4 t; // aP = world place of the foot's middle, width; aS = height, tile, drift, haze
void main(){int i=gl_VertexID;vec2 q=vec2(i&1,i>>1);vec3 c=aP.xyz-vec3(G.x*(aS.w>0.?1.:0.),0,0);c.z+=aS.z*(G.y-50.);
  vec2 f=normalize(aP.xz-vec2(300.,300.));vec3 r=vec3(f.y,0,-f.x);P=c+r*(q.x-.5)*aP.w+vec3(0,q.y*aS.x,0);u=q;t=vec4(aS.yzw,aP.w);gl_Position=proj(P);}`;
const F_CLOUD = GLSL_MIST + /*glsl*/`uniform sampler2D tA;uniform vec4 G,uG;in vec2 u;in vec3 P;flat in vec4 t;
void main(){
  // the noise moves the edges a little: clouds boil, slowly
  vec3 n=noi(vec3(u*vec2(1.7,1.),t.x*.37+G.y*.0035),0.).rbr-.5;vec2 q=clamp(u+n.xy*.018,.004,.996);
  q=(vec2(mod(t.x,uG.x),floor(t.x/uG.x))+q)*uG.yz;vec4 c=texture(tA,q);if(c.a<.004)discard;
  vec3 V=normalize(P-eyeP()),S=sunAt(P+vec3(0,600,0));float m=max(dot(V,L_SUN),0.);
  vec3 k=S*(c.r*.25+c.b*(.03+.75*pow(m,6.)))+(ambient(vec3(0,1,0))*.72+ambient(vec3(0,-1,0))*.28)*c.g*.36;
  k/=max(c.a,.01);vec3 h=t.z>0.?haze(k,P):haze(k,P);h=mist(h,P);o=vec4(h*c.a,c.a);
}`;

export function createClouds(ctx, G) {
  const rnd = rng(77), list = [], R = (a, b) => a + (b - a) * rnd();
  const add = (x, y, z, w, h, puffs, o = {}) => list.push({ x, y, z, w, h, puffs, freq: o.freq || 1.6, rag: o.rag ?? 1, solid: o.solid ?? 1, drift: o.drift ?? 1.2, near: o.near ?? 1, seed: rnd() * 9 });
  // a cap: wide, low, torn. Puffs in tile units: x -1..1, y 0..1, z -1..1
  const cap = (n = 9) => { const p = []; for (let i = 0; i < n; i++) { const x = R(-.74, .74), m = 1 - x * x; p.push([x, .26 + .16 * m * rnd(), R(-.3, .3), (.13 + .13 * rnd()) * (.55 + .6 * m)]); } return p; };
  const tower = () => { const n = 7, p = [], lean = R(-.12, .12), c = R(-.25, .25); for (let i = 0; i < 5; i++) p.push([-.66 + .33 * i + R(-.06, .06), .12, R(-.2, .2), R(.13, .20)]); for (let i = 0; i < n; i++) { const u = i / (n - 1), y = .14 + .62 * u ** 1.1, r = (.30 - .14 * u) * R(.85, 1.15); p.push([c + lean * u + R(-.34, .34) * (1 - u * .8), Math.max(y, r * .6), R(-.25, .25), r]); } return p; };
  const heap = (n = 9) => { const p = []; for (let i = 0; i < n; i++) { const x = R(-.72, .72), m = 1 - x * x; const r = (.13 + .13 * rnd()) * (.6 + .6 * m); p.push([x, .10 + r * .7 + .24 * m * rnd(), R(-.25, .25), r]); } return p; };
  createClouds.make && createClouds.make(add);
  // summits (land-isle.js SPIRES): in front of the high ground, a little below the tops
  add(3560, 640, 1200, 1300, 460, cap(9), { rag: 1.2, solid: .5 }); add(4300, 900, 250, 1900, 620, cap(11), { rag: 1.0, solid: .5 }); add(3000, 470, -560, 900, 330, cap(8), { rag: 1.3, solid: .5 }); add(3450, 700, -2350, 1500, 520, cap(10), { rag: 1.1, solid: .5 });
  add(4350, 860, 2650, 1700, 560, cap(11), { rag: 1.0, solid: .5 }); add(2800, 380, 1900, 620, 210, cap(7), { rag: 1.35, solid: .5 }); add(3750, 700, 4500, 1300, 420, cap(9), { rag: 1.2, solid: .5 }); add(2830, 520, 3400, 560, 200, cap(7), { rag: 1.4, solid: .5 }); add(3250, 560, -3650, 1100, 420, cap(9), { rag: 1.2, solid: .5 });
  // behind the island, high heaps of the trade wind that is lifted over it
  add(7600, 1000, 1500, 5200, 2300, heap(12), { freq: 2.1 }); add(8200, 1050, -2800, 4600, 2100, heap(11), { freq: 2.1 }); add(7800, 1000, 6200, 4200, 1900, heap(11), { freq: 2.0 });
  // the open ocean: towers far off, small heaps between them. Degrees round from +z, km
  for (const [a, d, w, h, k] of [[-14, 24, 7, 5.2, 1], [-31, 31, 9, 7.6, 1], [-47, 26, 9, 3.0, 0], [-66, 34, 10, 9.0, 1], [-83, 27, 8, 4.8, 1], [-104, 36, 13, 5.0, 0], [-122, 30, 9, 8.0, 1], [-141, 27, 9, 3.4, 0], [-158, 33, 9, 6.6, 1], [-176, 26, 8, 3.6, 0], [6, 30, 8, 4.2, 0], [168, 32, 9, 5.4, 1], [-22, 22, 9, 1.5, 0], [-39, 20, 8, 1.3, 0], [-57, 23, 9, 1.7, 0], [-75, 19, 8, 1.2, 0], [-93, 22, 9, 1.5, 0], [-113, 20, 8, 1.4, 0], [-131, 22, 9, 1.6, 0], [-150, 19, 8, 1.3, 0], [-167, 21, 9, 1.5, 0]])
    add(Math.sin(a * Math.PI / 180) * d * 1000, 480, Math.cos(a * Math.PI / 180) * d * 1000, w * 1000, h * 1000, k ? tower() : heap(), { freq: k ? 1.9 : 2.2, drift: 0, near: 0, rag: .85 });
  const n = list.length, ROWS = Math.ceil(n / COLS), rt = new WebGLRenderTarget(COLS * TILE, ROWS * TILE, { format: RGBAFormat, type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
  const Q = { value: new Float32Array(56) }, bake = ctx.mat({ vs: V_BAKE, fs: F_BAKE, uniforms: { Q }, side: 'both' }); bake.depthTest = bake.depthWrite = false;
  const tri = new BufferGeometry(); tri.setDrawRange(0, 3); const quad = fix(new Mesh(tri, bake), 0), cam = new Camera(); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  const g = new InstancedBufferGeometry(); g.setIndex(new BufferAttribute(new Uint16Array([0, 1, 2, 1, 3, 2]), 1)); const aP = new Float32Array(n * 4), aS = new Float32Array(n * 4);
  // far ones first
  list.map((c, i) => [c, i]).sort((a, b) => Math.hypot(b[0].x, b[0].z) - Math.hypot(a[0].x, a[0].z)).forEach(([c, i], k) => { aP.set([c.x, c.y - c.h * .10, c.z, c.w], k * 4); aS.set([c.h, i, c.drift, c.near], k * 4); });
  g.setAttribute('aP', new InstancedBufferAttribute(aP, 4)); g.setAttribute('aS', new InstancedBufferAttribute(aS, 4)); g.instanceCount = n;
  const uG = { value: new Float32Array([COLS, 1 / COLS, 1 / ROWS, 0]) }, mesh = ctx.mesh(g, ctx.mat({ vs: V_CLOUD, fs: F_CLOUD, blend: 'mix', side: 'both', uniforms: { G, uG, tA: { value: rt.texture } } }), ORD.WATER + 2);
  let done = false;
  return { objects: [mesh], bake(sun) { // once, when the sun is known
    if (done) return; done = true; const rr = ctx.rr; rt.texture.generateMipmaps = false;
    list.forEach((c, i) => {
      const q = Q.value; q.fill(0); let fx = c.x - 300, fz = c.z - 300; const l = Math.hypot(fx, fz); fx /= l; fz /= l; const y = Math.max(sun[1], .16);
      q[0] = sun[0] * fz - sun[2] * fx; q[1] = y; q[2] = sun[0] * fx + sun[2] * fz; const ay = q[3] = 2 * c.h / c.w; q[4] = c.freq; q[5] = c.rag; q[6] = c.solid; q[7] = c.seed; c.puffs.slice(0, 12).forEach((p, k) => q.set([p[0], p[1] * ay, p[2], Math.min(p[3] * Math.max(ay, .6), ay * .42)], 8 + k * 4));
      if (i == list.length - 1) rt.texture.generateMipmaps = true; rt.scissorTest = true; const X = (i % COLS) * TILE, Y = Math.floor(i / COLS) * TILE; rt.viewport.set(X, Y, TILE, TILE); rt.scissor.set(X, Y, TILE, TILE); rr.setRenderTarget(rt); rr.render(quad, cam);
    });
    rr.setRenderTarget(null);
  } };
}
