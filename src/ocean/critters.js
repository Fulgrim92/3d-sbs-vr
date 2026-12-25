// Animals with arms and with skins that change: octopus, cuttlefish; morays in their holes; fields of garden eels.
// Octopus: eight arms as soft lines of eight points each that lie on the real ground; arms step one after the other and stay where they hold on while the body
// moves (Levy et al. 2015: octopuses crawl by pushing with any arm, without a rhythm; here a plain cycle, an estimate). Colours by chromatophores:
// mottled brown, pale sand, dark red, and the dark band that wanders over a hunting octopus or cuttlefish ("passing cloud").
import { ORD, quatFrom } from './core.js';
import { loft, ball, sheet, tube, revolve, mirror, place, merge, n, smooth } from './mesh.js';
import { Crowd, cl, mix, ease, hash, TAU } from './crowd.js';

export const SKINS = /*glsl*/`
// how far a colour cell is open: M = place on the skin, m = brightness wanted 0 dark..1 pale
vec3 chroma(vec3 M,float d,vec3 dark,vec3 mid,vec3 pale,float m,float rough,float seed){
  vec4 a=noid(M+seed,3.2,d),b=noid(M+seed*3.,13.,d),e=noid(M,60.,d);float k=clamp(m+(a.r-.5)*rough*1.5+(b.g-.5)*rough*1.1,0.,1.);
  vec3 c=k<.5?mix(dark,mid,k*2.):mix(mid,pale,k*2.-1.);return c*(.80+.4*mix(.5,e.r,.8));}
// dark bands that run over the animal
float cloud(float x,float t,float on){float f=fract(x*1.6-t);return on*smoothstep(.0,.12,f)*smoothstep(.55,.38,f);}
`;

// ---- octopus. at(t, o): place on the ground o[0], o[2], o[3], o[4] = heading (x, z); look(t, o) o = [brightness, roughness, redness, bands, spread of the arms, raise of the mantle]
export function octopus(ctx, objects, jobs, { size = 1, at, look, ground, when = [0, 1e9], deep = false, dark = [.10, .035, .022], mid = [.36, .17, .09], pale = [.82, .74, .60] }) {
  const NP = 8, K = new Float32Array(8 * NP * 4), B = new Float32Array(16), f = (v) => v.map((x) => x.toFixed(3)).join(',');
  const uniforms = { K: { value: K }, B: { value: B } };
  const m = ctx.mat({ uniforms, side: 'both', vs: /*glsl*/`uniform vec4 K[64],B[4];out vec3 P,N,M;out vec4 q;
vec3 arm(int a,float u,out vec3 T){float x=clamp(u,0.,.9999)*7.;int i=int(x);float f=x-float(i);int o=a*8;vec3 p0=K[o+max(i-1,0)].xyz,p1=K[o+i].xyz,p2=K[o+i+1].xyz,p3=K[o+min(i+2,7)].xyz;
  T=.5*((p2-p0)+2.*f*(2.*p0-5.*p1+4.*p2-p3)+3.*f*f*(3.*p1-p0-3.*p2+p3));return .5*(2.*p1+(p2-p0)*f+(2.*p0-5.*p1+4.*p2-p3)*f*f+(3.*p1-p0-3.*p2+p3)*f*f*f);}
void main(){int id=partId(part);q=part;vec3 F=B[1].xyz,U=B[2].xyz,R=cross(U,F);
  if(id==0){int a=int(part.x*8.+.5);float u=part.y,v=part.w*6.2832;vec3 T,C=arm(a,u,T);T=nrm(T+vec3(1e-5));vec3 S=nrm(cross(vec3(0,1,0),T)+R*1e-3),W=cross(T,S);float r=B[0].w*(.044*pow(1.-u,.9)+.0028)*(1.+.12*sin(u*150.));N=S*cos(v)+W*sin(v);P=C+N*r*vec3(1.,mix(1.,.8,step(sin(v),0.)),1.)+W*r*.55;M=vec3(cos(v)*.03,sin(v)*.03,u*.8+float(a)*2.3);}
  else if(id==3){ // the web between two arms, hollowed at its edge
    int a=int(part.x*8.+.5),b=(a+1)%8;float v=part.w,u=part.y*(.44-.17*sin(v*3.1416));vec3 T,T2,C=arm(a,u,T),D=arm(b,u,T2);float sag=sin(v*3.1416);P=mix(C,D,v)+U*B[0].w*(.012+.045*sag*(1.-part.y)-.02*sag*part.y);N=nrm(cross(D-C+vec3(1e-4),mix(T,T2,v)+vec3(0,1e-4,0)));if(N.y<0.)N=-N;M=vec3(u*.8,v*.12,float(a)*2.3);}
  else{vec3 p=position,n=normal;M=p;
    if(id==1){float k=smoothstep(.02,-.14,p.z),br=1.+.06*sin(B[3].w)*k;p.xy*=br;p.y+=k*k*B[2].w*.10;p.x+=k*.012*sin(B[3].w*.5);}
    P=B[0].xyz+(R*p.x+U*p.y+F*p.z)*B[0].w;N=nrm(R*n.x+U*n.y+F*n.z);}
  gl_Position=proj(P);}`,
    fs: SKINS + /*glsl*/`uniform vec4 B[4];in vec3 P,N,M;in vec4 q;
void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V),c;float D=distance(P,uC.xyz),g=.5;vec3 X=id==0?M:M*1.0;
  float s=id==0?.55+q.y*.5:id==3?.5+q.y*.2:.35-M.z*1.4,cl=cloud(s,B[3].z,B[3].y);
  c=chroma(X,D,vec3(${f(dark)}),mix(vec3(${f(mid)}),vec3(.45,.09,.05),B[3].x),vec3(${f(pale)}),B[1].w-cl*.6,.75,1.7);
  vec4 h=noid(X,24.,D);n=nrm(n+(h.rgb-.5)*(.5+.9*(1.-B[1].w)));
  if(id==0&&sin(q.w*6.2832)<-.25){float k=fract(q.y*26.);c=mix(c,vec3(.80,.66,.56),.75*smoothstep(.40,.30,abs(k-.5)));c*=.75+.25*smoothstep(.0,.2,abs(k-.5));}
  if(id==2){vec3 e=nrm(M);float y=e.y;c=mix(vec3(.78,.62,.26),c,.25);c=mix(c,vec3(.004),smoothstep(.022,.012,abs(M.y-.066))*step(abs(M.z-.008),.011));g=1.1;}
  o=vec4(shade(c,P,n,V,g,id==3?.5:.12,vec3(0)),1);}` });
  const o1 = ctx.mesh(ctx.empty(), m, ORD.SOLID + 1); o1.visible = false; objects.push(o1);
  jobs.push(() => { const P = [], S = 34, R = 9; for (let a = 0; a < 8; a++) { P.push(sheet(S, R, false, (u, v) => [a / 8, u, v, a / 8, u, v], 0), sheet(6, 8, false, (u, v) => [a / 8, u, v, a / 8, u, v], 3)); }
    // the mantle hangs behind the eyes; the head is narrow between them
    P.push(loft({ len: .30, id: 1, seg: [30, 20], nose: .12, tail: .16, keys: [[0, .026, .046, -.016], [.18, .044, .060, -.018], [.34, .040, .058, -.012], [.46, .050, .070, -.018], [.64, .070, .096, -.032], [.82, .064, .088, -.034], [1, .024, .046, -.006]], disp: (s, a) => .004 * Math.sin(a * 5 + s * 21) * Math.sin(s * 37) }));
    { const b = P[P.length - 1]; for (let v = 2; v < b.p.length; v += 3) b.p[v] -= .085; } const e = ball({ r: .0185, sub: 3, id: 2, at: [.031, .062, .004], squash: [.8, .95, 1.05] }); P.push(e, mirror(e)); o1.geometry = merge(P); o1.geometry.boundingSphere = null; o1.userData.ok = 1; o1.frustumCulled = false; });
  const g = [0, 0, 0, 0, 1], l = [0, 0, 0, 0, 0, 0], h = [0, 0, 0, 0, 1]; let dist = 0, last = null;
  return { start() { dist = 0; last = null; }, at: B, update(dt, t, cam) {
    o1.visible = !!o1.userData.ok && t > when[0] && t < when[1]; if (!o1.visible) { return; }
    at(t, g); look(t, l); if (last) dist += Math.hypot(g[0] - last[0], g[2] - last[1]); last = [g[0], g[2]]; at(t - .3, h); const v = Math.hypot(g[0] - h[0], g[2] - h[2]) / .3, L = size, fx = g[3], fz = g[4], k = 1 / Math.hypot(fx, fz), F = [fx * k, fz * k], gy = ground(g[0], g[2]), lift = l[5];
    B[0] = g[0]; B[1] = gy + (.075 + .05 * lift) * L; B[2] = g[2]; B[3] = L; const sl = (ground(g[0] + F[0] * .12, g[2] + F[1] * .12) - ground(g[0] - F[0] * .12, g[2] - F[1] * .12)) / .24, sn = 1 / Math.hypot(1, sl); B[4] = F[0] * sn; B[5] = sl * sn; B[6] = F[1] * sn; B[7] = l[0]; B[8] = -F[0] * sl * sn; B[9] = sn; B[10] = -F[1] * sl * sn; B[11] = lift; B[12] = l[2]; B[13] = l[3]; B[14] = t * .55; B[15] = t * 2.2;
    for (let a = 0; a < 8; a++) { const w = (a + .5) / 8 * TAU, ca = Math.cos(w), sa = Math.sin(w), ph = dist / (.34 * L) + [0, .5, .25, .75, .12, .62, .37, .87][a], p = ph - Math.floor(ph), mv = Math.min(1, v / .05), sw = p < .72 ? .5 - p / .72 : -.5 + ease(.72, 1, p), up = p > .72 ? Math.sin((p - .72) / .28 * Math.PI) : 0;
      for (let j = 0; j < NP; j++) { const u = j / (NP - 1), i = (a * NP + j) * 4, reach = (.035 + .43 * u * l[4]) * L, curl = 1.1 * u * u * Math.sin(a * 2.4 + t * .23) + .35 * u * Math.sin(t * .6 + a * 1.9 - u * 3) + (p > .72 ? .4 * up * u : 0), cw = Math.cos(curl), sw2 = Math.sin(curl);
        let rf = (ca * cw - sa * sw2) * reach * (ca < 0 ? .85 : 1.08) + sw * .30 * L * u * mv, rs = (sa * cw + ca * sw2) * reach; if (u > .7) { const c = (u - .7) / .3; rf += Math.cos(w + 4.5 * c + t * .4) * .05 * L * c; rs += Math.sin(w + 4.5 * c + t * .4) * .05 * L * c; }
        const x = g[0] + F[0] * rf + F[1] * rs, z = g[2] + F[1] * rf - F[0] * rs, y = ground(x, z), root = (1 - ease(0, .35, u)); K[i] = x; K[i + 2] = z; K[i + 1] = mix(y + .010 * L, B[1] - .012 * L, root) + up * mv * .07 * L * u + (u > .8 ? .015 * L * (1 + Math.sin(t * .9 + a)) * (u - .8) * 5 : 0); }
    }
  } };
}

// ---- cuttlefish: a broad body, a skirt that ripples, eight arms held together, W-shaped pupils. B: brightness, zebra, bands, raised arms
export const CUTTLE = { L: .34, U: .16, bank: .2, ease: .5 };
export function cuttle(ctx, objects, jobs, { n: N = 2, where, look, when, scale = [.9, 1.15], off = 1.1, face }) {
  const geo = (k) => { const L = .34, P = [];
    P.push(loft({ len: L, id: 0, seg: [n(46, k, 14), n(30, k, 12)], nose: .02, tail: .05, to: 1, from: .30, keys: [[.30, .16, .100, -.085, 2.2], [.34, .185, .125, -.105, 2.2], [.50, .200, .135, -.118], [.70, .175, .118, -.105], [.88, .100, .075, -.065], [1, .02, .02, -.02]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4] || 2]) }));
    P.push(loft({ len: L, id: 1, seg: [n(26, k, 8), n(24, k, 10)], nose: .10, tail: .03, from: .06, to: .36, keys: [[.06, .070, .050, -.055], [.14, .115, .070, -.075], [.22, .138, .080, -.085], [.30, .125, .078, -.080], [.36, .11, .07, -.07]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L]) }));
    // skirt
    for (const s of [1, -1]) P.push(sheet(n(110, k, 40), n(5, k, 3), false, (u, v) => { const z = .33 + .66 * u, w = Math.sin(Math.min(1, u * 1.05) * Math.PI) ** .35, b = [.185, .200, .175, .10, .02], x = u * 4, i = Math.min(3, Math.floor(x)), h = b[i] + (b[i + 1] - b[i]) * (x - i); return [s * (h * .97 + v * .115 * w) * L, -.012 * L, (.5 - z) * L, z, v, v]; }, 2));
    for (let a = 0; a < 8; a++) { const s = (a & 1 ? -1 : 1), j = a >> 1, x = s * [.022, .058, .078, .040][j] * L, y = [.040, .022, -.018, -.045][j] * L, pts = []; for (let i = 0; i <= 5; i++) { const u = i / 5; pts.push([x * (1 + .3 * u - .9 * u * u), y * (1 + .1 * u) - .10 * L * u * u, (.44 + .34 * u) * L, (.034 * (1 - u) ** .8 + .003) * L]); } const t = tube({ pts, seg: [n(18, k, 6), n(8, k, 4)], id: j ? 3 : 4 }); P.push(t); }
    const e = ball({ r: .040 * L, sub: k > .5 ? 3 : 2, id: 5, at: [.128 * L, .012 * L, .285 * L], squash: [.62, 1, 1.15] }); P.push(e, mirror(e)); return merge(P); };
  const B = new Float32Array(4 * N), mat = ctx.mat({ swarm: true, side: 'both', uniforms: { B: { value: B } }, defs: '#define NB ' + N, vs: /*glsl*/`uniform vec4 B[NB];out vec3 P,N,M;out vec4 q;flat out vec4 b;
void main(){vec3 p=position,n=normal;q=part;M=p;int id=partId(part);b=B[int(iD.w+.5)];float L=.34;
  if(id==2){float w=part.w,a=.030*L*w*1.25;float ph=part.x*30.-uTime*7.5+iD.w*2.;p.y+=a*sin(ph);n=nrm(vec3(0,1,-a*30./L*cos(ph)*.45));}
  if(id==4){float u=part.x;p.y+=b.w*L*(.42*u*u);p.z-=b.w*L*.30*u*u;p.x*=1.+b.w*1.2*u;}else if(id==3){float u=part.x;p.x+=.012*L*u*sin(uTime*1.3+part.y*3.+M.x*80.);p.y+=.012*L*u*sin(uTime*1.1+M.x*60.);}
  if(id==0)p.xy*=1.+.02*sin(uTime*1.7+iD.w*3.);
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`, fs: SKINS + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 b;
void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V),c;float D=distance(P,uC.xyz),L=.34,s=.5-M.z/L,g=.55,top=smoothstep(-.05,.05,M.y/L+.03);
  vec4 w=noid(vec3(M.x*1.,M.y,M.z*.7),5.,D);float z=abs(fract(s*7.5+(w.r-.5)*1.6+.25*sin(M.x*30.))-.5)*2.,zeb=smoothstep(.42,.58,z);
  float k=b.x-.62*cloud(s,uTime*.8,b.z);c=chroma(M,D,vec3(.07,.030,.020),vec3(.42,.20,.10),vec3(.86,.78,.64),k,.55,b.x*.0+2.);
  c=mix(c,mix(vec3(.05,.022,.018),vec3(.90,.86,.78),zeb),b.y*top*(id==1?.6:1.));c=mix(vec3(.72,.66,.58),c,.35+.65*top);
  if(id==2){float l=1.-smoothstep(.04,.10,abs(q.w-.42));c=mix(c*.9+.06,vec3(.55,.85,.95),l*.5);c=mix(c,vec3(.95),smoothstep(.93,.98,q.w)*.6);}
  if(id==3||id==4)c=mix(c,vec3(.45,.75,.72),.35*smoothstep(.2,1.,q.x));
  if(id==5){vec2 e=vec2(M.z-.285*L,M.y-.012*L)/(.040*L);float W=abs(e.y+.10+.35*cos(e.x*8.)*.5);c=mix(vec3(.72,.66,.45),vec3(.004),smoothstep(.17,.10,W)*step(abs(e.x),.62));g=1.2;}
  n=nrm(n+(noid(M,26.,D).rgb-.5)*.35);o=vec4(shade(c,P,n,V,g,id==2?.75:.15,vec3(0)),1);}` });
  const c = new Crowd(ctx, objects, jobs, { spec: CUTTLE, n: N, mat, dist: [3.5], geos: [() => geo(1), () => geo(.45)], reach: 1, where, when, scale, off, hz: () => .2, aim: face, dress: (i, D, k) => { D[k] = D[k + 1] = D[k + 2] = 1; D[k + 3] = i; } });
  c.o.after = (_, dt, t) => { for (let i = 0; i < N; i++) look(i, t, B, i * 4); }; return c;
}

// ---- morays: the front third leans out of a hole in the rock, sways, breathes with an open mouth. holes = [[x, y, z, dx, dy, dz, length out, seed], ...]
export function morays(ctx, objects, jobs, holes, pal = [[.10, .075, .04], [.52, .42, .22]]) {
  const N = holes.length, L = 1.3, geo = (k) => { const P = [], K = [[0, .012, .012, -.004], [.03, .024, .024, -.010], [.08, .034, .042, -.018], [.14, .042, .062, -.030], [.22, .048, .070, -.052], [.32, .048, .068, -.058], [.6, .046, .062, -.056], [1, .040, .054, -.050]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L]);
    P.push(loft({ len: L, id: 0, seg: [n(56, k, 18), n(24, k, 10)], nose: .02, tail: .01, keys: K, crowd: .5 })); P.push(loft({ len: L, id: 1, from: .006, to: .17, seg: [n(20, k, 8), n(14, k, 8)], nose: .05, tail: .03, keys: [[0, .010, -.004, -.016], [.05, .024, -.008, -.030], [.12, .036, -.006, -.046], [.17, .040, .0, -.050]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L]) }));
    P.push(sheet(n(30, k, 10), 2, false, (u, v) => [0, (.062 + .034 * v * Math.min(1, u * 6) + .006 * Math.sin(Math.PI * Math.min(1, u * 3))) * L, (.5 - (.17 + .83 * u)) * L, .17 + .83 * u, v, v], 2)); const e = ball({ r: .0085 * L, sub: 2, id: 3, at: [.026 * L, .026 * L, (.5 - .062) * L], squash: [.6, 1, 1] }); P.push(e, mirror(e)); return merge(P); };
  const s = ctx.swarm({ n: N, radius: 1.4, dist: [4], mat: ctx.mat({ swarm: true, side: 'both', vs: /*glsl*/`out vec3 P,N,M;out vec4 q;flat out float sd;
void main(){vec3 p=position,n=normal;q=part;M=p;sd=iD.w;int id=partId(part);float L=1.3,s=.5-p.z/L,op=iC.y;
  if(id==1){hinge(p,n,vec3(0,-.004*L,(.5-.15)*L),vec3(1,0,0),op*.42);}else if(id==0||id==3)hinge(p,n,vec3(0,.01*L,(.5-.15)*L),vec3(1,0,0),-op*.10*smoothstep(.16,.10,s));
  // the body leans out in an arc and sways; behind it stays put in the hole
  float o=1.-smoothstep(0.,iC.w,s),x=iC.z*o*o;float dx=-2.*o*iC.z/(iC.w*L)*step(s,iC.w);p.x+=x;p.y+=.10*o*o;n=nrm(vec3(n.x,n.y,n.z-dx*n.x*0.6));p.x+=.012*sin(s*14.-uTime*1.1+iD.w*9.)*o;
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`, fs: /*glsl*/`in vec3 P,N,M;in vec4 q;flat in float sd;
void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=nrm(N),c;bool back=dot(n,V)<0.;n=facing(n,V);float D=distance(P,uC.xyz),g=.8;vec4 a=noid(M+sd*5.,7.,D),b=noid(M+sd*9.,22.,D);
  c=mix(vec3(${pal[0]}),vec3(${pal[1]}),smoothstep(.40,.62,a.r*.7+b.g*.4));c*=.8+.4*b.r;if(id==1&&(back||M.y>-.018*1.3&&N.y>.3)||back&&id==0)c=vec3(.62,.34,.30);if(id==2)c*=.8;if(id==3){c=vec3(.75,.72,.62);float r=length(vec2(M.y-.026*1.3,M.z-(.5-.062)*1.3));c=mix(c,vec3(.005),smoothstep(.0058,.0045,r));g=1.3;}
  o=vec4(shade(c,P,n,V,g,.05,vec3(0)),1);}` }) }); objects.push(...s.objects); jobs.push(() => s.setGeo([geo(1), geo(.45)]));
  jobs.push(() => { for (let i = 0; i < N; i++) { const h = typeof holes[i] == 'function' ? holes[i]() : holes[i]; if (!h) { s.A[i * 4 + 3] = 0; continue; } const L1 = L, sc = .8 + .35 * hash(i, 4); s.A.set([h[0] - h[3] * (.5 * L1 - h[6]) * sc, h[1] - h[4] * (.5 * L1 - h[6]) * sc, h[2] - h[5] * (.5 * L1 - h[6]) * sc, sc], i * 4); quatFrom(s.Q, i * 4, h[3], h[4], h[5], 0); s.C[i * 4 + 3] = h[6] / L1 + .05; s.D[i * 4 + 3] = hash(i, 5); } });
  return { update(dt, t, cam) { for (let i = 0; i < N; i++) { const k = i * 4, p = hash(i, 8) * 30; s.C[k + 1] = .45 + .40 * Math.sin(t * 1.5 + p) + .15 * Math.sin(t * .37 + p); s.C[k + 2] = .12 * Math.sin(t * .33 + p) + .06 * Math.sin(t * .81 + p * 2); } s.commit(cam); } };
}

// ---- garden eels: finger thick, half a metre long, tail in the sand, all turned to the current; they sink away when he comes near and rise behind him.
export function gardenEels(ctx, objects, jobs, { n: N, spots, near = [1.5, 2.6], flow = [.9, 0, -.44] }) {
  const s = ctx.swarm({ n: N, radius: .3, dist: [2.6, 6], mat: ctx.mat({ swarm: true, vs: /*glsl*/`out vec3 P,N;out vec4 q;flat out float sd;
void main(){q=part;sd=iD.w;float u=part.x,L=.40*iA.w,out1=iC.y,y=(u-1.+out1)*L; // u = 0 in the sand, 1 = head
  float up=max(y,0.)/L,ph=uTime*1.1+iD.w*40.;vec2 f=iC.zw,g=vec2(-f.y,f.x);float lean=.30*up*up+.05*sin(ph+up*4.)*up,sw=.055*sin(ph*.7+up*3.5)*up;
  // the neck bends over so that the mouth faces the current
  float h=smoothstep(.80,1.,u)*step(.0,y),d=.055*h*h;vec3 C=iA.xyz+vec3(f.x*(d-lean*.35*L*0.-lean*L*.5),y-.018*h*h,f.y*(d-lean*L*.5))+vec3(g.x,0,g.y)*sw*L;
  float r=(.0052+.0022*smoothstep(.86,.95,u)*smoothstep(1.02,.95,u))*iA.w,a=part.y*6.2832;vec3 T=nrm(vec3(f.x*(h*1.4-lean),1.-h*.85,f.y*(h*1.4-lean))),S=nrm(cross(T,vec3(f.x,.01,f.y)+vec3(0,.2,0))+vec3(1e-4)),W=cross(S,T);if(part.w>.5)r=0.;N=S*cos(a)+W*sin(a);P=C+N*r;if(y<-.03)P.y=iA.y-.03;gl_Position=proj(P);}`,
    fs: /*glsl*/`in vec3 P,N;in vec4 q;flat in float sd;void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);float u=q.x,a=q.y*6.2832;vec2 k=vec2(u*62.,q.y*7.);vec2 e=fract(k)-.5;vec3 c=mix(vec3(.84,.80,.70),vec3(.10,.08,.06),(1.-smoothstep(.20,.34,length(e)))*.8);c=mix(c,vec3(.03),1.-smoothstep(.010,.016,abs(u-.80)));
      if(abs(u-.965)<.012&&abs(abs(sin(a))-.55)<.35)c=vec3(.01);o=vec4(shade(c,P,n,V,.4,.2,vec3(0)),1);}` }) });
  objects.push(...s.objects); const geo = (a, b) => merge([sheet(a, b, true, (u, v, i) => [0, u, 0, u, v, i == a ? 1 : 0], 0)]); jobs.push(() => s.setGeo([geo(26, 7), geo(14, 5), geo(8, 3)]));
  const X = new Float32Array(N * 3); s.C.fill(0); jobs.push(() => { const S = spots(); for (let i = 0; i < N; i++) { const p = S[i]; if (!p) { s.A[i * 4 + 3] = 0; continue; } s.A.set([p[0], p[1], p[2], .75 + .5 * hash(i, 2)], i * 4); s.D[i * 4 + 3] = hash(i, 3); const a = Math.atan2(flow[2], flow[0]) + (hash(i, 6) - .5) * .5; s.C[i * 4 + 2] = Math.cos(a); s.C[i * 4 + 3] = Math.sin(a); s.C[i * 4 + 1] = 0; } });
  return { start() { this.first = true; }, first: true, update(dt, t, cam) { for (let i = 0; i < N; i++) { const k = i * 4, d = Math.hypot(s.A[k] - cam[0], s.A[k + 2] - cam[2]), j = hash(i, 7), w = ease(near[0] + j * .5, near[1] + j * .8, d) * (.62 + .25 * hash(i, 9) + .08 * Math.sin(t * .3 + j * 40)); const c = s.C[k + 1]; s.C[k + 1] = this.first ? w : c + cl(w - c, -1.6 * dt, .22 * dt); } this.first = false; s.commit(cam); } };
}
