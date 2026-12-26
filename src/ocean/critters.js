// Animals with arms and with skins that change: octopus, cuttlefish; morays in their holes; fields of garden eels.
// Octopus: eight arms as soft lines of eight points each that lie on the real ground; arms step one after the other and stay where they hold on while the body
// moves (Levy et al. 2015: octopuses crawl by pushing with any arm, without a rhythm; here a plain cycle, an estimate). Colours by chromatophores:
// mottled brown, pale sand, dark red, and the dark band that wanders over a hunting octopus or cuttlefish ("passing cloud").
import { ORD, quatFrom } from './core.js';
import { loft, ball, sheet, tube, revolve, mirror, place, merge, n, smooth, curve } from './mesh.js';
import { Crowd, cl, mix, ease, hash, TAU } from './crowd.js';

export const SKINS = /*glsl*/`
// how far a colour cell is open: M = place on the skin, m = brightness wanted 0 dark..1 pale
vec3 chroma(vec3 M,float d,vec3 dark,vec3 mid,vec3 pale,float m,float rough,float seed){
  vec4 a=noid(M+seed,4.5,d),b=noid(M+seed*3.,21.,d),e=noid(M,75.,d);float k=clamp(m+(a.r-.5)*rough*1.25+(b.g-.5)*rough*.85+(e.g-.5)*rough*.75,0.,1.);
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
  if(id==0){int a=int(part.x*8.+.5);float u=part.y,v=part.w*6.2832;vec3 T,C=arm(a,u,T);T=nrm(T+vec3(1e-5));vec3 S=nrm(cross(vec3(0,1,0),T)+R*1e-3),W=cross(T,S);float r=B[0].w*(.044*pow(1.-u,.9)+.0028)*(1.+.030*sin(u*150.)+.05*sin(u*47.+part.x*9.));N=S*cos(v)+W*sin(v);P=C+N*r*vec3(1.,mix(1.,.8,step(sin(v),0.)),1.)+W*r*.55;M=vec3(cos(v)*.03,sin(v)*.03,u*.8+float(a)*2.3);}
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
  if(id==2){ // the eye looks out of a hump of skin: a dark bar lying level, a gold rim, lids above and below
    vec3 e=vec3(abs(M.x)-.031,M.y-.058,M.z-.004)/.0165;float w1=1.-.45*sq(e.z),up=.42*w1,lo=-.46*w1,lid=max(max(smoothstep(up-.04,up+.06,e.y),smoothstep(lo+.04,lo-.06,e.y)),smoothstep(.45,.25,e.x));
    vec3 ir=mix(vec3(.34,.24,.09),vec3(.62,.52,.30),sat(.5+e.y+(h.r-.5)));ir=mix(ir,vec3(.05,.03,.02),smoothstep(.50,.85,abs(e.z)));float ba=smoothstep(.20,.12,abs(e.y+.02))*smoothstep(.60,.50,abs(e.z));c=mix(mix(ir,vec3(.004),ba),c*.85,lid);g=mix(1.2,.4,lid);}
  o=vec4(shade(c,P,n,V,g,id==3?.5:.12,vec3(0)),1);}` });
  const o1 = ctx.mesh(ctx.empty(), m, ORD.SOLID + 1); o1.visible = false; objects.push(o1);
  jobs.push(() => { const P = [], S = 34, R = 9; for (let a = 0; a < 8; a++) { P.push(sheet(S, R, false, (u, v) => [a / 8, u, v, a / 8, u, v], 0), sheet(6, 8, false, (u, v) => [a / 8, u, v, a / 8, u, v], 3)); }
    // the mantle hangs behind the eyes; the head is narrow between them
    P.push(loft({ len: .30, id: 1, seg: [30, 20], nose: .12, tail: .16, keys: [[0, .026, .046, -.016], [.18, .044, .060, -.018], [.34, .040, .058, -.012], [.46, .050, .070, -.018], [.64, .070, .096, -.032], [.82, .064, .088, -.034], [1, .024, .046, -.006]], disp: (s, a, x, y, z) => .004 * Math.sin(a * 5 + s * 21) * Math.sin(s * 37) + .012 * Math.exp(-((y - .050) ** 2 + (z - .089) ** 2) / .0005) * smooth(.008, .02, Math.abs(x)) + .0035 * Math.sin(a * 3 + 1) * Math.sin(s * 9) * smooth(.5, .7, s) }));
    { const b = P[P.length - 1]; for (let v = 2; v < b.p.length; v += 3) b.p[v] -= .085; } const e = ball({ r: .0165, sub: 3, id: 2, at: [.031, .058, .004], squash: [.95, .9, 1.1] }); P.push(e, mirror(e)); o1.geometry = merge(P); o1.geometry.boundingSphere = null; o1.userData.ok = 1; o1.frustumCulled = false; });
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

// ---- cuttlefish. Proportions as parts of the mantle length (Sepia; measured on photographs, estimates): mantle width .48, depth .34, fin .10 on each side, head width .40, eye .12, arms held together .48.
// The skin: chromatophores in blotches, soft zebra bands, a thin bright line where the fin joins, papillae in a row above the fins, over the eyes and scattered on the back; "passing cloud" bands that run forward.
// The eye: a silvery ball under a heavy lid of skin, the pupil a W. The fin's wave runs from front to back, its hem trailing. B: brightness, zebra, bands, raised arms
export const CUTTLE = { L: .34, U: .16, bank: .2, ease: .5 };
export function cuttle(ctx, objects, jobs, { n: N = 2, where, look, when, scale = [.9, 1.15], off = 1.1, face }) {
  const EY = [.124, .020, .283], ER = .037; // the eye, parts of the length
  const geo = (k) => { const L = .34, P = [], near = k > .7;
    const M = loft({ len: L, id: 0, seg: [n(46, k, 14), n(30, k, 12)], nose: .03, tail: .05, to: 1, from: .30, keys: [[.30, .125, .096, -.074, 2.2], [.35, .166, .130, -.090, 2.2], [.46, .184, .150, -.096, 2.1], [.60, .180, .146, -.094], [.74, .152, .120, -.080], [.87, .098, .078, -.056], [.96, .040, .034, -.034], [1, .014, .010, -.018]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4] || 2, .30]) }); P.push(M);
    // the mantle's front edge reaches forward over the neck as a broad tongue
    for (let v = 0; v < M.p.length; v += 3) { const x = M.p[v] / L, y = M.p[v + 1] / L, s = .5 - M.p[v + 2] / L; M.p[v + 2] += .040 * L * Math.exp(-((x / .075) ** 2)) * smooth(.0, .07, y) * smooth(.42, .31, s); }
    // head: swollen round the eyes, a brow above them
    P.push(loft({ len: L, id: 1, seg: [n(26, k, 8), n(26, k, 10)], nose: .10, tail: .03, from: .06, to: .36, keys: [[.06, .060, .052, -.056], [.12, .088, .070, -.076], [.17, .106, .080, -.086], [.22, .116, .084, -.088], [.28, .112, .080, -.084], [.36, .105, .074, -.074]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L]),
      disp: (s, a, x, y, z) => { const dy = y / L - EY[1], dz = z / L - EY[2]; return L * (.016 * Math.exp(-(dy * dy + dz * dz) / .0040) + .016 * Math.exp(-((dy - .050) ** 2 / .0004 + dz * dz / .0022))) * smooth(.02, .07, Math.abs(x) / L); } }));
    // the fin all round the mantle
    for (const s of [1, -1]) P.push(sheet(n(110, k, 40), n(5, k, 3), false, (u, v) => { const z = .325 + .670 * u, w = Math.sin(Math.min(1, u * 1.02) * Math.PI) ** .30, b = [.146, .182, .181, .157, .096, .012], x = u * 5, i = Math.min(4, Math.floor(x)), h = b[i] + (b[i + 1] - b[i]) * (x - i); return [s * (h * .96 + v * .082 * w) * L, (-.024 - .008 * v) * L, (.5 - z) * L, z, v, v]; }, 2));
    // arms: four pairs, flat and broad at the root, laid together into a wedge that droops
    for (let a = 0; a < 8; a++) { const s = (a & 1 ? -1 : 1), j = a >> 1, x = s * [.022, .052, .066, .032][j] * L, y = [.040, .020, -.016, -.046][j] * L, pts = [], W = [.028, .032, .036, .038][j], len = [.27, .29, .31, .33][j]; for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push([x * (1 + .35 * u - 1.05 * u * u), y * (1 - .35 * u) - .115 * L * u * u, (.355 + (len + .055) * u) * L, (W * (1 - u) ** .75 * (.62 + .38 * Math.min(1, u * 5)) + .0025) * L]); } const t = tube({ pts, seg: [n(18, k, 6), n(8, k, 4)], id: j ? 3 : 4, ridge: (u, c) => 1 + .22 * Math.abs(Math.cos(c)) }); P.push(t); }
    P.push(tube({ pts: [[0, -.072 * L, .13 * L, .040 * L], [0, -.084 * L, .19 * L, .032 * L], [0, -.090 * L, .245 * L, .020 * L]], seg: [n(6, k, 3), n(10, k, 5)], id: 1, flex: 0 })); // funnel
    const e = ball({ r: ER * L, sub: near ? 3 : 2, id: 5, at: EY.map((x) => x * L), squash: [.62, 1, 1.15] }); P.push(e, mirror(e));
    // papillae: soft points of skin
    if (near) { const pap = (x, y, z, dx, dy, dz, h, r) => { r *= 1.15; for (const s of [1, -1]) P.push(tube({ pts: [[s * x * L, y * L, z * L, r * L], [s * (x + dx * h * .5) * L, (y + dy * h * .5) * L, (z + dz * h * .5) * L, r * .62 * L], [s * (x + dx * h) * L, (y + dy * h) * L, (z + dz * h) * L, r * .30 * L]], seg: [3, 5], id: x > .11 && z > .2 ? 1 : 0, flex: 0 })); };
      for (const [z, h] of [[.262, .013], [.288, .020], [.309, .011]]) pap(.100, .078, z, .45, .85, -.35, h, .012);
      const hw = curve([[.35, .160], [.46, .176], [.60, .172], [.74, .146], [.87, .094]]); for (let i = 0; i < 8; i++) { const s = .37 + .066 * i, w = hw(s, [])[0]; pap(w * .90, .052 * (1 - i * .05), .5 - s, .62, .70, -.35, .008 + .010 * hash(i, 3), .012); }
      for (let i = 0; i < 7; i++) { const s = .38 + .078 * i, w = hw(s, [])[0], q = .38 + .3 * hash(i, 5), y = [.130, .144, .142, .132, .118, .096, .072][i] * Math.sqrt(1 - q * q); pap(w * q, y - .004, .5 - s, .3 * q, .95, -.3, .006 + .008 * hash(i, 6), .011); } }
    return merge(P); };
  const B = new Float32Array(4 * N), mat = ctx.mat({ swarm: true, side: 'both', uniforms: { B: { value: B } }, defs: '#define NB ' + N, vs: /*glsl*/`uniform vec4 B[NB];out vec3 P,N,M;out vec4 q;flat out vec4 b;
void main(){vec3 p=position,n=normal;q=part;M=p;int id=partId(part);b=B[int(iD.w+.5)];float L=.34;
  if(id==2){ // two waves on the fin, larger behind, the hem late and folding a little inwards
    float w=part.w,ph=part.x*20.-uTime*5.6+iD.w*2.-w*1.1,A=L*w*(.030+.018*smoothstep(.35,.75,part.x))*smoothstep(.325,.42,part.x)*smoothstep(1.,.90,part.x),k=sin(ph)+.18*sin(2.*ph+.6);
    p.y+=A*k;p.x-=sign(p.x)*A*.35*k*k;n=nrm(vec3(-sign(p.x)*.030/.082*k*.8,1.,A*20./L*cos(ph)));}
  if(id==4){float u=part.x;p.y+=b.w*L*(.42*u*u);p.z-=b.w*L*.30*u*u;p.x*=1.+b.w*1.2*u;p.xy+=.010*L*u*vec2(sin(uTime*.9+M.x*90.),sin(uTime*1.2+M.x*70.));}
  else if(id==3){float u=part.x,s=uTime+M.x*30.;p.x+=.014*L*u*u*sin(s*1.3+M.y*80.);p.y+=.016*L*u*u*sin(s*1.05);}
  if(id==0){float br=sin(uTime*1.7+iD.w*3.),f=smoothstep(-.35,.20,M.z/L);p.xy*=1.+.022*br*f*(1.-.6*step(0.,M.y));} // it breathes with the lower front of the mantle
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`, fs: SKINS + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 b;
void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V),c;float D=distance(P,uC.xyz),L=.34,s=.5-M.z/L,x=abs(M.x)/L,g=.42,px=pix(D),ao=1.;
  float top=smoothstep(-.050,.030,M.y/L+.014),hw=.184*(1.-sq(sq((s-.50)/.52)));
  vec4 w=noid(vec3(M.x,M.y,M.z*.7)+b.x*.0+q.z*0.,5.,D),m=noid(M+3.,17.,D),f=noid(M,55.,D);
  // zebra: ten wavy bands, broken here and there, softer on the head; on the arms the stripes run along them
  float an=s*12.5+(w.r-.5)*2.0+(m.g-.5)*.7+1.8*x,z=.5+.5*sin(an*6.2832),br=smoothstep(.30,.55,w.b*.6+m.r*.4),zeb=smoothstep(.30,.72,z+(f.r-.5)*.35);
  float cs=(s+(w.g-.5)*.10)*1.7+uTime*.42,cl=b.z*pow(.5+.5*sin(cs*6.2832),2.2);
  float k=b.x+.10-.42*cl;k+=(w.r-.5)*.55+(m.b-.5)*.40+(f.g-.5)*.22;k=sat(k);
  vec3 dark=vec3(.085,.045,.030),mid=vec3(.33,.185,.105),pale=vec3(.74,.64,.49);
  c=k<.5?mix(dark,mid,k*2.):mix(mid,pale,sq(k*2.-1.));
  vec3 zc=mix(vec3(.125,.070,.046)*(.75+.6*m.g),vec3(.64,.55,.42)*(.78+.4*m.r),zeb);
  float zo=b.y*(id<2?mix(.40,.86,br)*(id==1?.55:1.):id>2?.35:.5);if(id>2)zc=mix(vec3(.12,.07,.05),vec3(.74,.67,.55),smoothstep(.35,.7,.5+.5*sin(atan(M.y,M.x)*9.+m.r*3.)));c=mix(c,zc,zo*top);
  c=mix(c,vec3(.78,.74,.66),smoothstep(.60,.78,m.r)*smoothstep(.42,.66,f.b)*.38*(id<2?top:0.));        // white flecks
  c*=.86+.28*f.r;
  { // single colour cells where he is near enough to see them
    float fade=smoothstep(.0011,.0004,px);vec4 d=noi(M*230.,0.);c*=1.+(d.r-.5)*.9*fade;}
  c=mix(mix(vec3(.62,.56,.47),vec3(.72,.68,.62),m.r)*(.9+.2*f.g),c,.22+.78*top);                       // pale below
  vec3 bump1=(m.rbg-.5)*.42+(f.gbr-.5)*.50;
  if(id==0){float ln=1.-smoothstep(.004,.010,abs(x-hw*.985)+abs(M.y/L+.018)*.5);c=mix(c,vec3(.58,.80,.86),ln*.45*(.5+.5*step(.4,fract(s*34.))));ao*=1.-.30*smoothstep(.014,.0,abs(x-hw))*step(M.y,.012);}
  if(id==2){float h=q.w;vec3 fc=mix(c,mix(vec3(.24,.18,.13),vec3(.46,.40,.31),m.g),.45+.25*h);fc*=.80+.30*sin(s*150.+m.r*4.)*.35*(1.-smoothstep(.0008,.003,px))+.12;c=mix(fc,vec3(.60,.84,.92),.45*(1.-smoothstep(.02,.09,abs(h-.10))));c=mix(c,vec3(.80,.79,.74),smoothstep(.91,.97,h)*.5);ao*=mix(.72,1.,smoothstep(0.,.25,h));bump1*=.5;}
  if(id==1){vec2 e=vec2(M.z/L-.283,M.y/L-.020);float r=length(e*vec2(.87,1.));if(M.y/L>-.06){c*=mix(1.,.80,smoothstep(.060,.038,r)*step(.10,x));ao*=1.-.25*smoothstep(.050,.036,r)*step(.10,x);}}
  if(id==3||id==4){float u=q.x;c=mix(c,vec3(.42,.62,.58),.22*smoothstep(.3,1.,u));ao*=mix(.62,1.,smoothstep(-.9,.5,n.y));}
  if(id==5){vec2 e=vec2(M.z/L-.283,M.y/L-.020)/.037;e.x/=1.15;float r=length(e),cx=cos(e.x*8.4);
    // the lid: skin that closes in from above and a little from below, darker at its rim
    float up=.36-.26*e.x*e.x-.10*e.x,lo=-.58+.26*e.x*e.x-.06*e.x,lid=max(smoothstep(up-.02,up+.05,e.y),smoothstep(lo+.03,lo-.05,e.y)),rimL=smoothstep(up-.26,up,e.y);
    float W=abs(e.y+.13-.105*cx-.05*e.x*e.x),th=.075+.045*(1.-cx)*.5,wide=.62,pu=smoothstep(th+.03+px*10.,th-.012,W)*smoothstep(wide+.06,wide-.03,abs(e.x));
    vec3 ir=mix(vec3(.30,.25,.15),vec3(.56,.52,.38),sat(.40+e.y*.5+(f.r-.5)*.9+(m.b-.5)*.8));ir=mix(ir,vec3(.72,.70,.58),.45*smoothstep(th+.12,th+.03,W)*smoothstep(wide+.1,wide-.1,abs(e.x)));
    ir=mix(ir,vec3(.07,.05,.035),smoothstep(.58,.95,r)*.85);vec3 eyeC=mix(ir*(1.-.65*rimL),vec3(.003),pu);c*=1.-.35*smoothstep(up+.22,up+.02,e.y)*step(up,e.y);c=mix(eyeC,c*.88,lid);g=mix(1.15,.35,lid);bump1*=lid;gMir=.07*(1.-lid)*(1.-pu);
    c+=vec3(.55,.70,.75)*pow(max(dot(reflect(-V,nrm(N)),nrm(vec3(.15,.95,0)+V*.7)),0.),90.)*(1.-lid)*.8;ao*=1.-.40*rimL*(1.-lid);}
  n=nrm(n+bump1*(1.-.5*smoothstep(.0008,.004,px)));gAO=ao;o=vec4(shade(c,P,n,V,g,id==2?.30:.15,vec3(0)),1);}` });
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
