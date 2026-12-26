// The Midnight Zone, the living lights. What happens, in seconds since the viewer arrived (0 = the way he faces, 90 = right, 180 = behind):
//  always sparks, jellies, lanternfish, hatchetfish and comb jellies on every side; a siphonophore 45 m long wound in a wide coil round the whole scene;
//  12-20 the lamp steps back and hundreds of lanternfish answer it;  24, 50 and 71 alarms: a front of blue light runs through everything that lives here, from one side to the other
//  30-46 a vampire squid on the right, which spreads its cloak and lets go a cloud of glowing slime (37);  32-60 a pyrosome, a glowing tube 5 m long, on the left
//  44-62 a giant squid passes from right to left in front of him and looks at him;  60-76 a gulper eel on the left opens its mouth like a balloon;  viperfish all along
// Sources: siphonophores of over 40 m: Schmidt Ocean Institute 2020; vampire squid ejects glowing particles from its arm tips: Robison et al. 2003; pyrosomes answer light with light:
// Bowlby et al. 1990; giant squid in life: Kubodera and Mori 2005; crown jellies' alarm: Herring and Widder 2004. Sizes rounded, distances and the speed of the fronts are the art of the show.
import { BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute } from 'three';
import { ORD, quatFrom } from './core.js';
import { loft, fin, tube, ball, sheet, revolve, mirror, place, merge, n, smooth } from './mesh.js';
import { Crowd, Way, stream, hover, cl, mix, ease, hash, keys, far, slim, TAU } from './crowd.js';
import { LANTERN, coat, G, SKIN, anatomy } from './school.js';
import { SP } from './species.js';

// alarm fronts: x, y, z of where each begins, second it begins
const FRONT = [[4.5, .6, 6.5, 24], [-3.5, -1.8, -4.5, 50], [1.5, 3.6, 3.0, 71], [-6, 0, 3, 8.5]], SPEED = 2.6;
const front = (x, y, z, t) => { let e = 0; for (const f of FRONT) { const u = t - f[3] - Math.hypot(x - f[0], y - f[1], z - f[2]) / SPEED; if (u > 0) e = Math.max(e, Math.min(u * 5, 1) * Math.exp(-Math.max(u - .2, 0) * 1.1)); } return e; };
const FR = /*glsl*/`uniform vec4 F[4];uniform float T[1];
float front(vec3 p,float lag){float e=0.;for(int i=0;i<4;i++){float u=T[0]-F[i].w-distance(p,F[i].xyz)/${SPEED.toFixed(2)}-lag;if(u>0.)e=max(e,min(u*5.,1.)*exp(-max(u-.2,0.)*1.1));}return e;}
`;

export function create(ctx) {
  const objects = [], jobs = [], C = [], T = { value: new Float32Array(1) }, uF = { value: new Float32Array(FRONT.flat()) }, U = { F: uF, T }, q = [0, 0, 0], o6 = [0, 0, 0, 0, 0, 0], tick = [];

  // ---- sparks: plankton that flashes when something touches it or when the light of the others passes over it
  { const N = 15000, P = new Float32Array(N * 3), S = new Float32Array(N); for (let i = 0; i < N; i++) { const a = hash(i, 1) * TAU, u = hash(i, 2) * 2 - 1, r = 1.3 + 13 * Math.pow(hash(i, 3), .7), h = Math.sqrt(1 - u * u); P[i * 3] = Math.sin(a) * h * r; P[i * 3 + 1] = u * r * .8; P[i * 3 + 2] = 1 + Math.cos(a) * h * r; S[i] = hash(i, 4); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('b', new BufferAttribute(S, 1));
    objects.push(ctx.mesh(g, ctx.mat({ blend: 'add', uniforms: U, vs: FR + /*glsl*/`in float b;out vec3 c;void main(){vec3 h=h31(b*913.+1.),P=position+.22*vec3(sin(T[0]*.21+h.x*40.),.7*sin(T[0]*.17+h.y*40.),cos(T[0]*.19+h.z*40.));float e=1.7*front(P,h.y*.35)*(.35+h.x)+.8*step(.72,h.z)*flash(T[0]+40.,b,31.);
      gl_Position=proj(P);float D=distance(P,uC.xyz),s=.0085*(.5+1.3*h.x*h.x),px=s*2./pix(D),z=clamp(px*3.2,3.5,20.);gl_PointSize=z;c=glow(mix(vec3(.02,.45,1.),vec3(.08,1.,.62),step(.8,h.y))*2.6*e,P)*min(1.,sq(px*3.2/z)*1.4)*smoothstep(.5,1.1,D);if(e<.004)gl_Position=vec4(2,2,2,1);}`,
      fs: 'in vec3 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(c*(exp(-r*9.)*1.6+.22*sq(1.-r)),0);}' }), ORD.ADD, true)); }

  // ---- small jellies on every side; when a front passes the ring of lights along the rim answers
  { const FS = FR + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
    void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);float D=distance(P,uC.xyz),nv=sat(dot(n,V)),rim=1.-nv,a;vec3 c,e=vec3(0);float r=length(M.xz),an=atan(M.z,M.x),seed=t.w,f=front(P,0.)+.7*flash(T[0]+20.,seed,37.);
      vec3 L=lampOn(P)+wUp*1.4,glo=mix(vec3(.03,.42,1.),vec3(.10,.95,.75),step(.7,fract(seed*7.3)));bool red=t.x>1.5;
      if(id==0){float rib=smoothstep(.35,.0,abs(sin(an*(red?10.:8.))))*smoothstep(.03,.12,r),edge1=smoothstep(.115,.155,r),dots=smoothstep(.45,.9,cos(an*20.));
        a=(red?.55:.10)+.55*rim*rim+.12*rib+(red?.3*smoothstep(.09,.05,r):0.);c=red?mix(vec3(.55,.03,.04),vec3(.85,.16,.10),rib):vec3(.75,.88,1.);
        float run=.35+.65*pow(.5+.5*sin(an*1.-T[0]*9.),4.);e=glo*(edge1*(.25+dots)*(f*4.5*run+.10)+rib*.5*f+.05*rim*rim);}
      else if(id==1){a=.30*(1.-q.x*.7);c=red?vec3(.75,.10,.08):vec3(.95);e=glo*.12*f;}else{a=.25*(1.-q.x)*min(1.,.0022/max(pix(D),1e-5));c=red?vec3(.8,.2,.15):vec3(.9);e=glo*(.5*f*(1.-q.x)+.02)*min(1.,.0022/max(pix(D),1e-5));}
      vec3 H=haze(c*L,P);o=vec4(H*a+glow(e,P),a);}`, VS = SP.jelly.mat(ctx), src = VS.vertexShader;
    const mat = ctx.mat({ swarm: true, blend: 'mix', side: 'both', uniforms: U, vs: src.slice(src.indexOf('out vec3 P,N,M;out vec4 q;flat out vec4 t;')), fs: FS });
    C.push(new Crowd(ctx, objects, jobs, { spec: SP.jelly.spec, n: 360, mat, dist: [1.6, 4], geos: [() => SP.jelly.build(1), () => SP.jelly.build(.5), () => SP.jelly.build(.2)], order: ORD.MIX, hz: (u, i) => .3 + .25 * hash(i, 3), scale: [.22, 1.0], off: .95,
      // (none may hang in front of the giant squid)
      where: (i, t, o) => { const a = hash(i, 1) * TAU, r = 1.3 + 7.5 * Math.pow(hash(i, 2), .8), p = hash(i, 5) * 50; o[0] = Math.sin(a) * r + .2 * Math.sin(t * .11 + p); const y0 = -5.4 + 10 * hash(i, 4), z0 = .8 + Math.cos(a) * r, x0 = Math.sin(a) * r; o[1] = y0 + .25 * Math.sin(t * .13 + p * 2) - (z0 > 2.9 && z0 < 6.4 && x0 > -1.6 && x0 < 4.2 && y0 > -1 && y0 < 1.7 ? 2.7 : 0); o[2] = z0 + .2 * Math.cos(t * .09 + p); },
      aim: (i, t, o) => { const p = hash(i, 6) * 60; o[0] = .8 * Math.sin(p + t * .06); o[1] = .85; o[2] = .8 * Math.cos(p * 1.7 + t * .05); }, dress: (i, D, k) => { const h = hash(i, 7); D[k] = h < .34 ? 2 : 1; D[k + 1] = D[k + 2] = 1; } })); }

  // ---- lanternfish: two shoals that circle him; their lights go up when the lamp steps back, and with every front
  const lm = coat(ctx, LANTERN, { pec: [.050, -.045, .285], fold: .4, eye: [.026, .092, .043], iris: [.10, .20, .22], pupil: .62, mouth: [-.030, .150, -.10], gill: .255, tint: '', eyes: 'c*=t.x;em=vec3(.03,.22,.20)*(1.-smoothstep(.25,.62,r))*sq(max(dot(V,n),0.))*t.x*.35;' }, SKIN.lantern);
  { const w = [new Way([[2.6, .9, -4.6], [3.6, .4, -1], [3.2, .6, 3], [1.4, 1.5, 6.4], [-2.2, 1.7, 6.6], [-3.8, .9, 3], [-3.6, .4, -1.4], [-1.4, .5, -4.8]]), new Way([[0, -1.7, 6.0], [3, -1.5, 3.4], [3.4, -1.2, -.8], [1.2, -1.3, -3.8], [-2.4, -1.5, -3.4], [-3.4, -1.8, .6], [-2.4, -2.0, 4.4]])], f = [stream(w[0], { U: .16, s0: 11, wide: .50, tall: .38, weave: .22 }), stream(w[1], { U: -.15, s0: 9, wide: .55, tall: .36, weave: .22 }), stream(new Way([[-2.4, 1.1, -4.4], [.6, 1.6, -5.4], [3.2, .5, -4.2], [2.6, -.7, -2.4], [.2, -.9, -2.0], [-2.4, -.1, -2.4]]), { U: .15, s0: 8, wide: .6, tall: .5, weave: .25 })], L = LANTERN.L;
    const c = new Crowd(ctx, objects, jobs, { spec: { ...LANTERN, ease: .3 }, n: 1800, mat: lm, dist: [1.1, 2.6], geos: [() => G.lantern(.8), () => G.lantern(.3), () => G.lantern(.1)], off: .9, scale: [.9, 1.45], where: (i, t, o) => f[i % 7 < 3 ? 0 : i % 7 < 5 ? 1 : 2](i, t, o), dress: (i, D, k) => { D[k] = D[k + 1] = 1; D[k + 2] = 0; } });
    c.o.after = (s, dt, t) => { const up = 1 + 1.6 * ease(12, 17, t) * (1 - .55 * ease(24, 34, t)); for (let i = 0; i < s.n; i++) { const k = i * 4, e = front(s.A[k], s.A[k + 1], s.A[k + 2], t), h = hash(i, 11), b = 12.5 + 5 * hash(i, 12), a = t > b ? Math.exp(-(t - b) * 1.3) : 0; s.D[k + 1] = 1.7 * up * (.7 + .7 * h) + 5 * e; s.D[k + 2] = Math.max(1.3 * a, 1.4 * e, h < .25 ? Math.pow(.5 + .5 * Math.sin(t * .5 + h * 90), 40) : 0); } }; C.push(c); }

  // ---- hatchetfish: silver coins on edge, lit from below by their own belly lamps, looking up
  { const H = { L: .075, U: .07, St: .3, sweep: .2, bank: .2, ease: .3 }, rows = [[0, .020, .020, -.050], [.07, .050, .090, -.170], [.17, .068, .160, -.300], [.30, .066, .185, -.350], [.44, .050, .165, -.300], [.56, .030, .110, -.160], [.68, .016, .060, -.060], [.80, .010, .036, -.036], [.87, .007, .032, -.032]];
    const mat = coat(ctx, H, { pec: [.05, -.06, .3], eye: [.055, .120, .052], iris: [.5, .75, .7], pupil: .62, mouth: [-.02, .05, -.9], gill: .24, row: .4, tint: '' }, /*glsl*/`c=mix(vec3(.72,.76,.80),vec3(.09,.08,.09),smoothstep(.07,.14,y));gMir=.78*(1.-smoothstep(.08,.15,y));gl=.95;
      if(id==0){c*=scales(vec2(s,y),30.,.10);float k=fract(s*21.)-.5,row=smoothstep(-.70,-.80,q.y)*smoothstep(-1.,-.93,q.y),d=1.-smoothstep(.12,.34,abs(k));em=vec3(.05,.55,.95)*d*row*step(.10,s)*step(s,.80)*5.*t.y;}else{c=vec3(.25)*rays(50.);gMir=0.;tl=.7;gl=.3;}`);
    const at = hover([[1.9, 1.0, 1.9, .9, .9], [-1.9, -.7, -1.3, .9, .9], [-2.3, .9, 3.9, 1.0, .8], [.6, -1.7, 3.4, 1.2, .6], [2.6, -.3, -2.6, 1, 1]], .05), c = new Crowd(ctx, objects, jobs, { spec: H, n: 190, mat, dist: [1.3], geos: [0, 1].map((j) => () => { const a = anatomy(H.L, rows, j ? .3 : .9, { gill: .24, seg: [30, 20] }); a.ridge(1, .34, .50, [[0, .008, .01], [.3, .07, .03], [1, .01, .04]], 2, [2, 4]); a.ridge(-1, .56, .76, [[0, .008, .01], [.4, .05, .04], [1, .01, .04]], 5, [2, 4]); a.tail([[.032, .85], [0, .855], [-.032, .85]], [[.15, .99], [.05, .94], [0, .93], [-.05, .94], [-.15, .99]], [3, 8]); a.pair(3, [.05, -.06, .3], [[.012, 0], [-.012, 0]], [[.03, .20], [-.02, .18]], [2, 4], .8, .2); a.eye(.052, .055, .12, .052, .55); return a.geo(); }), off: .85, level: .3, where: at, dress: (i, D, k) => { D[k] = 1; D[k + 1] = .8 + .5 * hash(i, 3); D[k + 2] = 0; } }); C.push(c); }

  // ---- viperfish: hang still, teeth outside the closed mouth, a row of lamps below
  { const V = { L: .27, U: .05, St: .3, sweep: .2, bank: .2, ease: .6 }, rows = [[0, .016, .028, -.030], [.06, .030, .044, -.050], [.13, .034, .050, -.056], [.24, .030, .050, -.052], [.45, .026, .046, -.046], [.70, .018, .034, -.034], [.86, .009, .020, -.020], [.93, .006, .018, -.018]];
    const mat = coat(ctx, V, { pec: [.03, -.03, .18], eye: [.026, .062, .017], iris: [.15, .55, .60], pupil: .5, mouth: [9, 0, 0], gill: .15, tint: '', lam: .9 }, /*glsl*/`vec4 z=noid(M+t.w,20.,D/LEN);c=mix(vec3(.05,.055,.075),vec3(.14,.16,.20),z.r);gl=.9;gMir=.25;
      if(id==0){vec2 h=vec2(s*36.,(y+.0)*36.);c*=.7+.6*smoothstep(.05,.45,abs(fract(h.x+floor(h.y)*.5)-.5));float k=abs(fract(s*32.)-.5),row=smoothstep(-.72,-.80,q.y)*smoothstep(-.98,-.92,q.y),r2=smoothstep(.05,.0,abs(q.y+.45));em=vec3(.05,.50,1.)*(smoothstep(.30,.10,k)*(row*4.+r2*2.2))*t.y;c=mix(c,vec3(.02),step(s,.085)*smoothstep(.006,.002,abs(y+.012-.2*(s-.03))));}
      else if(id==9){c=vec3(.75,.85,.88);tl=.8;gl=1.;gMir=0.;}else if(id==10){c=vec3(.1);em=vec3(.10,.75,1.)*6.*smoothstep(.93,.97,q.x)*(.5+.5*sin(uTime*1.7+t.w*30.));}else{c=vec3(.12)*rays(40.);tl=.6;gMir=0.;}`);
    C.push(new Crowd(ctx, objects, jobs, { spec: V, n: 9, mat, dist: [2.5], geos: [0, 1].map((j) => () => { const L = V.L, a = anatomy(L, rows, j ? .4 : 1, { gill: .15, seg: [44, 14] }); a.tail([[.018, .92], [0, .925], [-.018, .92]], [[.06, .995], [.03, .97], [0, .96], [-.03, .97], [-.06, .995]], [3, 8]); a.ridge(-1, .80, .90, [[0, .006, .01], [.4, .05, .03], [1, .01, .03]], 5, [2, 4]); a.pair(6, [.02, -.045, .45], [[.01, 0], [-.01, 0]], [[-.02, .12], [-.03, .10]], [2, 3], .4, .1); a.eye(.030, .026, .062, .017, .5);
      for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const z = (.5 - .004 - i * .011) * L, up = i < 3, h = [.050, .036, .024, .050, .034, .022][i] * L, x = s * (.012 + .003 * i) * L, y = up ? -.034 * L : .016 * L; a.P.push(tube({ pts: [[x, y, z, .0016 * L], [x * 1.25, y + (up ? h * .6 : -h * .6), z + .008 * L, .0011 * L], [x * 1.15, y + (up ? h : -h), z + .002 * L, .0002 * L]], seg: [5, 4], id: 9, flex: 0 })); }
      a.P.push(tube({ pts: [[0, .048 * L, .30 * L, .0022 * L], [0, .14 * L, .36 * L, .0014 * L], [0, .19 * L, .47 * L, .001 * L], [0, .165 * L, .56 * L, .0042 * L]], seg: [12, 5], id: 10, flex: 0 })); return a.geo(); }), off: 1.05, level: .3, hz: () => .12, beat: () => .3,
      where: (i, t, o) => { const a = i * 2.39996 + .8, r = 1.5 + 1.3 * hash(i, 2); o[0] = Math.sin(a) * r + .12 * Math.sin(t * .09 + i); o[1] = -.9 + 2.0 * hash(i, 3) + .08 * Math.sin(t * .13 + i * 2); o[2] = 1.4 + Math.cos(a) * r * 1.3 + .12 * Math.cos(t * .08 + i); }, aim: (i, t, o) => { const a = i * 2.39996 + 2.6 + .5 * Math.sin(t * .05 + i); o[0] = Math.sin(a); o[1] = .1; o[2] = Math.cos(a); }, dress: (i, D, k) => { D[k] = D[k + 1] = 1; D[k + 2] = 0; } })); }

  // ---- the great siphonophore: one coil of 45 m round everything
  { const N = 40, K = new Float32Array(N * 4); let len = 0; for (let j = 0; j < N; j++) { const u = j / (N - 1), a = 2.6 - u * TAU * 1.12, r = 5.4 - 1.5 * Math.sin(u * 9 + .5) - .8 * u, y = 2.7 - 4.6 * u + .55 * Math.sin(u * 19); K.set([Math.sin(a) * r, y, 1.2 + Math.cos(a) * r, 0], j * 4); if (j) len += Math.hypot(K[j * 4] - K[j * 4 - 4], K[j * 4 + 1] - K[j * 4 - 3], K[j * 4 + 2] - K[j * 4 - 2]); K[j * 4 + 3] = len; }
    const uK = { value: K }, HEAD = FR + /*glsl*/`uniform vec4 K[${N}];
vec3 cr(vec3 a,vec3 b,vec3 c,vec3 d,float f,out vec3 T){T=.5*((c-a)+2.*f*(2.*a-5.*b+4.*c-d)+3.*f*f*(3.*b-a-3.*c+d));return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f);}
vec3 rope(float s,out vec3 T){float x=clamp(s,0.,.99999)*${(N - 1).toFixed(1)};int i=int(x);vec3 p=cr(K[max(i-1,0)].xyz,K[i].xyz,K[i+1].xyz,K[min(i+2,${N - 1})].xyz,x-float(i),T);T=nrm(T);float w=T[0]*0.+1.;p+=vec3(.16*sin(s*31.-uTime*.31),.12*sin(s*43.+uTime*.27),.16*cos(s*37.-uTime*.23));return p;}
// light runs along it from the head: a slow pulse all the time, a bright one with every alarm
float pulse(float s,vec3 P){float a=fract(s*2.2-T[0]*.085),b=0.;b=pow(1.-abs(a*2.-1.),10.);return .16+1.1*b+2.6*front(P,0.);}
`, um = { ...U, K: uK };
    // stem
    { const g = merge([sheet(900, 5, true, (u, v) => [0, u, 0, u, v, 0], 0)]); objects.push(ctx.mesh(g, ctx.mat({ uniforms: um, vs: HEAD + /*glsl*/`out vec3 P,N;out float s,p;void main(){vec3 Td,c;s=part.x;c=rope(s,Td);vec3 S=nrm(cross(Td,vec3(0,1,0)+vec3(1e-4))),W=cross(S,Td);float a=part.y*6.2832,r=.009+.004*sin(s*900.);N=S*cos(a)+W*sin(a);P=c+N*r;p=pulse(s,P);gl_Position=proj(P);}`,
      fs: /*glsl*/`in vec3 P,N;in float s,p;void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);float k=.5+.5*sin(s*2200.);o=vec4(shade(mix(vec3(.9,.45,.25),vec3(.95,.85,.7),k),P,n,V,.5,.6,vec3(.05,.45,1.)*p*(.35+.5*k)),1);}` }), ORD.SOLID)); }
    // bells and bracts round the stem, and under each a stinging thread with its beads
    const inst = (src, n0) => { const g = new InstancedBufferGeometry(); g.setIndex(src.index); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); const a = new Float32Array(n0 * 2); for (let i = 0; i < n0; i++) { a[i * 2] = i / n0; a[i * 2 + 1] = hash(i, 5); } g.setAttribute('j', new InstancedBufferAttribute(a, 2)); g.instanceCount = n0; return g; };
    const bell = merge([revolve({ id: 0, seg: [7, 10], prof: [[.001, .055], [.022, .048], [.034, .022], [.036, -.012], [.026, -.034], [.018, -.026], [.001, .015]] })]);
    objects.push(ctx.mesh(inst(bell, 1300), ctx.mat({ blend: 'mix', side: 'both', uniforms: um, vs: HEAD + /*glsl*/`in vec2 j;out vec3 P,N;out float p,h;void main(){vec3 Td,c;float s=j.x;c=rope(s,Td);vec3 S=nrm(cross(Td,vec3(0,1,0)+vec3(1e-4))),W=cross(S,Td);float a=j.y*6.2832+s*700.,big=mix(1.,1.7,smoothstep(.05,.0,s)),b=1.-.15*smoothstep(.3,1.,sin(uTime*2.4-s*260.))*step(s,.06);vec3 R=S*cos(a)+W*sin(a),Y=nrm(R*.75-Td*.6),X=nrm(cross(Y,Td+vec3(1e-3))),Z=cross(X,Y);vec3 l=position*big*(1.15+.9*j.y*j.y);l.xz*=b;P=c+R*.036+X*l.x+Y*l.y+Z*l.z;N=X*normal.x+Y*normal.y+Z*normal.z;h=normal.y;p=pulse(s,P);gl_Position=proj(P);}`,
      fs: /*glsl*/`in vec3 P,N;in float p,h;void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);float r=1.-sat(dot(n,V)),a=.10+.55*r*r;vec3 c=haze(vec3(.8,.9,1.)*(lampOn(P)+wUp),P)*a;o=vec4(c+glow(mix(vec3(.02,.36,1.),vec3(.05,.80,.85),r)*p*(.10+.75*r*r),P),a);}` }), ORD.MIX));
    { const g = merge([sheet(18, 1, false, (u, v) => [0, u, 0, u, v, u], 0)]); objects.push(ctx.mesh(inst(g, 760), ctx.mat({ blend: 'add', side: 'both', uniforms: um, vs: HEAD + /*glsl*/`in vec2 j;out float u,p,k;out vec3 P;void main(){vec3 Td,c;float s=j.x;c=rope(s,Td);u=part.x;float L=(.35+2.0*j.y*j.y)*(.75+.25*sin(uTime*.23+j.y*50.));P=c+vec3(.10*u*sin(uTime*.35+j.y*40.-u*4.),-L*u,.10*u*cos(uTime*.31+j.y*70.-u*3.5));p=pulse(s,P);vec3 e=nrm(eyeP()-P),X=nrm(cross(e,vec3(0,1,0)));float D=distance(P,uC.xyz),w=max(.0016,pix(D)*.8);k=.0016/w;P+=X*(part.y*2.-1.)*w;gl_Position=proj(P);}`,
      fs: /*glsl*/`in float u,p,k;in vec3 P;void main(){float b=smoothstep(.30,.0,abs(fract(u*15.)-.5));o=vec4((glow(vec3(.04,.50,1.)*p*(.22+1.6*b),P)+lampOn(P)*exp(-wC*distance(P,uC.xyz))*(.05+.25*b)*vec3(1.,.8,.7))*k*(1.-u*.6),0);}` }), ORD.ADD)); } }

  // ---- pyrosome
  { const g = merge([sheet(150, 64, true, (u, v) => [0, u, 0, u, v, 0], 0)]), B = { value: new Float32Array(4) }, mesh = ctx.mesh(g, ctx.mat({ side: 'both', blend: 'mix', uniforms: { ...U, B }, vs: FR + /*glsl*/`uniform float B[4];out vec3 P,N;out vec2 u;out float w;
vec3 ax(float s){return vec3(B[0],B[1],B[2])+vec3((s-.5)*1.7+.10*sin(s*5.-uTime*.3),(s-.5)*1.5+.22*sin(s*4.+uTime*.21),(s-.5)*4.4);}
void main(){float s=part.x,a=part.y*6.2832,r=.31*pow(sin(min(s*1.9+.03,1.5708)),.55)*(1.-.18*s)*(1.+.03*sin(s*30.-uTime*1.2));vec3 c=ax(s),Td=nrm(ax(s+.01)-ax(s-.01)),S=nrm(cross(Td,vec3(0,1,0))),W=cross(S,Td);N=S*cos(a)+W*sin(a);u=vec2(s*74.,part.y*30.);vec2 f=fract(u+vec2(0.,.5*mod(floor(u.x),2.)))-.5;P=c+N*r;w=s;gl_Position=proj(P);}`,
      fs: FR + /*glsl*/`uniform float B[4];in vec3 P,N;in vec2 u;in float w;void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);vec2 v=u+vec2(0.,.5*mod(floor(u.x),2.)),id=floor(v),f=fract(v)-.5;vec3 h=h31(dot(id,vec2(1.,71.)));float d=length(f+(h.xy-.5)*.25),b=smoothstep(.42,.12,d),r=1.-sat(dot(n,V));
        // a wave of light runs from its closed end to the mouth, each little animal passing it on
        float a1=fract(w*.9-T[0]*.14+h.x*.05),wave=pow(1.-abs(a1*2.-1.),6.)*B[3]+2.*front(P,h.y*.3);vec3 col=mix(vec3(.05,.75,1.),vec3(.35,.45,1.),h.z);
        n=nrm(n+vec3(f.x,f.y,0.)*b*.9);float a=.22+.45*r+.25*b;vec3 c=shade(mix(vec3(.75,.55,.62),vec3(.95,.80,.82),b),P,n,V,.8,.6,vec3(0));o=vec4(c*a+glow(col*(b*(.10+2.6*wave)+.25*wave),P),a);}` }), ORD.MIX - .5); objects.push(mesh); tick.push((t) => { mesh.visible = true; const p = keys0(t), o = Math.max(0, t - 80); /* there all the time; after its last key it drifts on */ B.value.set([p[0] - .012 * o * o, p[1] + .004 * o * o, p[2] - .02 * o * o, p[3]]); }); }

  // ---- the giant squid
  tick.push(giantSquid(ctx, objects, jobs, U)); tick.push(vampire(ctx, objects, jobs, U)); tick.push(gulper(ctx, objects, jobs, U));

  let clock = 0; const start = () => { clock = 0; T.value[0] = 0; for (const c of C) c.start(); };
  return { objects, jobs, dive: 2, crowds: C, focus: new Float32Array(3), start, update(dt, time, cam) { dt = Math.min(dt, .1); clock += dt; T.value[0] = clock; for (const c of C) c.update(dt, clock, cam); for (const f of tick) f(clock, dt, cam); } };
}
const keys0 = keys([[0, -9, -2, 6, 0], [24, -7, -1.2, 5.4, .2], [32, -4.6, -.3, 4.4, 1], [44, -3.7, .2, 3.0, 1], [56, -4.2, .6, 1.2, 1], [80, -8, 1.6, -3, .3]]);

// Architeuthis: tail first, eight arms and two far longer tentacles trailing. Ten soft lines of eight points hang on the way it has come
function giantSquid(ctx, objects, jobs, U) {
  const w = new Way([[13, -1.5, 9], [9, -.6, 7.6], [5.4, .3, 6.6], [2.4, .55, 5.9], [-.6, .35, 5.9], [-3.6, -.1, 6.5], [-7, -.9, 8], [-12, -2.4, 11], [-19, -5, 16]], false), NA = 10, K = new Float32Array(NA * 32), B = new Float32Array(20), o6 = [0, 0, 0, 0, 0, 0], L = 1.75;
  const mat = ctx.mat({ side: 'both', uniforms: { K: { value: K }, B: { value: B } }, vs: /*glsl*/`uniform vec4 K[80],B[5];out vec3 P,N,M;out vec4 q;
void main(){int id=partId(part);q=part;vec3 F=B[1].xyz,Y=B[2].xyz,R=B[3].xyz;
  if(id==0){int a=int(part.x*10.+.5),o=a*8;float u=part.y,x=clamp(u,0.,.9999)*7.,v=part.w*6.2832;int i=int(x);float f=x-float(i);vec3 p0=K[o+max(i-1,0)].xyz,p1=K[o+i].xyz,p2=K[o+i+1].xyz,p3=K[o+min(i+2,7)].xyz,T=nrm(.5*((p2-p0)+2.*f*(2.*p0-5.*p1+4.*p2-p3)+3.*f*f*(3.*p1-p0-3.*p2+p3))+vec3(1e-5)),C=.5*(2.*p1+(p2-p0)*f+(2.*p0-5.*p1+4.*p2-p3)*f*f+(3.*p1-p0-3.*p2+p3)*f*f*f);
    float r=a<8?.052*pow(1.-u,.8)+.004:.020+.030*smoothstep(.86,.93,u)*smoothstep(1.,.95,u)-.008*smoothstep(.95,1.,u);vec3 S=nrm(cross(Y,T)+R*1e-3),W=cross(T,S);N=S*cos(v)+W*sin(v);P=C+N*r;M=vec3(cos(v)*.1,sin(v)*.1,u*3.+float(a));}
  else{vec3 p=position,n=normal;M=p;if(id==1){float k=smoothstep(.75,-.6,p.z);p.xy*=1.+.05*B[0].w*k;}if(id==2){float w=part.w;p.y+=.13*w*sin(uTime*2.1-p.z*4.5);}
    P=B[0].xyz+R*p.x+Y*p.y+F*p.z;N=nrm(R*n.x+Y*n.y+F*n.z);}
  gl_Position=proj(P);}`, fs: /*glsl*/`in vec3 P,N,M;in vec4 q;
void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V),c;float D=distance(P,uC.xyz),g=.75;vec4 a=noid(M,.9,D),b=noid(M*vec3(1.,1.,.5),6.,D),e=noid(M,30.,D);
  vec4 h=noid(M*vec3(1.,1.,.3),17.,D);c=mix(vec3(.23,.040,.026),vec3(.50,.135,.078),a.r*.6+b.g*.4);c=mix(c,vec3(.46,.34,.24),smoothstep(.46,.72,h.r*.55+a.g*.5)*.55);c=mix(c,vec3(.12,.018,.015),smoothstep(.55,.72,h.g)*.5);if(id>0)c=mix(c*1.05,c*.62,smoothstep(.2,1.,q.y)*.6);c*=.70+.6*e.r;gMir=.10+.32*smoothstep(.45,.70,h.b);n=nrm(n+(h.rgb-.5)*.16+(e.rgb-.5)*.14); // a coppery sheen where the skin is worn thin
  if(id==0){float s=q.w*6.2832;if(q.x<.75?sin(s)<-.35:q.y>.84&&sin(s)<.2){vec2 k=vec2(fract(q.y*(q.x<.75?46.:150.))-.5,cos(s)*1.2);float r=min(length(k-vec2(0,.45)),length(k+vec2(0,.45)));c=mix(vec3(.80,.55,.48),vec3(.95,.90,.85),smoothstep(.36,.30,r)*smoothstep(.10,.18,r));}}
  if(id==4){vec3 l=nrm(M-vec3(sign(M.x)*.115,.02,-.98));float r=length(l.yz);vec3 sk=c*.85;float ld=smoothstep(.72,.80,r+.10*l.y);c=mix(vec3(.003),mix(vec3(.20,.21,.19),vec3(.40,.40,.35),b.r)*(1.-.5*smoothstep(.62,.76,r)),smoothstep(.50,.545,r));c=mix(c,sk,ld);g=mix(1.3,.5,ld);gMir=.15*ld;gAO=1.-.5*smoothstep(.10,.0,abs(r-.74));}
  gRim=1.5;o=vec4(shade(c,P,n,V,g,.12,vec3(0)),1);}` }), m = ctx.mesh(ctx.empty(), mat, ORD.SOLID); m.visible = false; objects.push(m); let ok = 0;
  jobs.push(() => { const P = []; for (let a = 0; a < NA; a++) P.push(sheet(a < 8 ? 44 : 90, 10, true, (u, v) => [a / 10, u, v, a / 10, u, v], 0));
    const z = (s) => (.5 - s) * L; P.push(loft({ len: L, id: 1, seg: [60, 28], nose: .01, tail: .02, keys: [[0, .004, .004, -.004], [.06, .030, .030, -.030], [.2, .085, .085, -.085], [.45, .140, .140, -.140], [.75, .158, .158, -.158], [.95, .148, .148, -.148], [1, .135, .135, -.135]] }));
    P.push(loft({ len: .62, id: 3, seg: [30, 22], nose: .02, tail: .02, keys: [[0, .11, .10, -.10], [.3, .135, .115, -.115], [.6, .165, .125, -.125], [.8, .15, .12, -.12], [1, .10, .10, -.10]] })); { const h = P[P.length - 1]; for (let v = 2; v < h.p.length; v += 3) h.p[v] -= 1.02; }
    const f = fin({ id: 2, len: L, thick: .03, tip: .3, seg: [12, 10], flex: 1, lead: [[.01, 0, z(.0)], [.12, 0, z(.10)], [.24, 0, z(.24)]], trail: [[.07, 0, z(.42)], [.15, 0, z(.38)], [.245, 0, z(.28)]] }); P.push(f, mirror(f)); const e = ball({ r: .115, sub: 3, id: 4, at: [.115, .02, -.98] }); P.push(e, mirror(e)); m.geometry = merge(P); m.frustumCulled = false; ok = 1; });
  // metres along the way, and where the head's middle stands
  const s = (t) => .86 * (t - 40) + .25 * Math.sin(t * 1.4);
  return (t) => { m.visible = !!ok && t > 40 && t < 66; if (!m.visible) { if (t < 70) ctx.water.light(3, 0, -99, 0, 0, 0, 0, 0); return; } w.at(s(t) - 1, o6); { const g = 2.6 * ease(42, 46, t) * (1 - ease(57.5, 62.5, t)); // from 62.5 s on the gulper eel has this lamp
    ctx.water.light(3, o6[0], o6[1] + 1.1, o6[2] - 1.9, 5.5, 1.0 * g, 1.15 * g, 1.35 * g); } w.at(s(t), o6); const F = [o6[3], o6[4], o6[5]], h = 1 / Math.hypot(F[0], F[2]), R = [F[2] * h, 0, -F[0] * h], up = [F[1] * R[2] * -1 + F[2] * R[1], F[2] * R[0] - F[0] * R[2], F[0] * R[1] - F[1] * R[0]]; up[0] = F[1] * R[2] - F[2] * R[1]; up[0] = F[1] * R[2] - F[2] * R[1];
    const u = [F[1] * R[2] - F[2] * R[1], F[2] * R[0] - F[0] * R[2], F[0] * R[1] - F[1] * R[0]]; if (u[1] < 0) { u[0] = -u[0]; u[1] = -u[1]; u[2] = -u[2]; R[0] = -R[0]; R[2] = -R[2]; }
    B.set([o6[0], o6[1], o6[2], Math.sin(t * 2.2)], 0); B.set(F, 4); B.set(u, 8); B.set(R, 12);
    for (let a = 0; a < NA; a++) { const ten = a > 7, an = ten ? (a == 8 ? .5 : -.5) : (a + .5) / 8 * TAU, ca = Math.cos(an), sa = Math.sin(an), len = ten ? 4.4 : 1.75 + .25 * Math.sin(a * 5); for (let j = 0; j < 8; j++) { const v = j / 7, d = 1.22 + len * v; w.at(s(t) - d, o6); const sp = (ten ? .07 + .05 * v : .075 + .20 * Math.sin(v * 2.6)) + .05 * v * Math.sin(t * .9 + a * 1.7 - v * 4), x = sa * sp + .07 * v * Math.sin(t * .8 - v * 5 + a), y = ca * sp + .07 * v * Math.cos(t * .7 - v * 4.4 + a * 2), i = (a * 8 + j) * 4; for (let k = 0; k < 3; k++) K[i + k] = o6[k] + R[k] * x + u[k] * y; } } };
}

// Vampyroteuthis: a hand and a half long, dark red, webbed to the tips, eyes like lamps, two ear fins; alarmed it turns its cloak over itself and leaves a glowing cloud
function vampire(ctx, objects, jobs, U) {
  const c = new Crowd(ctx, objects, jobs, { spec: { L: .30, U: .05, bank: .2, ease: .5 }, n: 1, order: ORD.SOLID, details: [1], hz: () => .8, when: [24, 60], scale: [1.15, 1.15], off: 1.0, mat: ctx.mat({ swarm: true, side: 'both', uniforms: U, vs: FR + /*glsl*/`out vec3 P,N,M;out vec4 q;
void main(){vec3 p=position,n=normal;q=part;M=p;int id=partId(part);float op=iC.y;
  if(id==1){float u=part.x,a=part.y*6.2832,ab=pow(.5+.5*cos(a*8.),5.),sg=.5-.5*cos(a*8.),wv=sin(uTime*1.3+a*2.)+.6*sin(uTime*.9-u*4.+a*3.);
    // eight arms carry the cloak; between them the skin sags inwards and its hem is hollowed, the thin tips of the arms stand out and curl
    float r=.030+(.05+.085*op)*pow(u,.8)-(.020+.012*op)*sg*u*u+.0055*ab*(1.-.6*u)+.004*wv*u,z=-.050-.150*u*(1.-.45*op*u)+.034*sg*u*u*u-.012*ab*u*u*u;
    p=vec3(cos(a)*r,sin(a)*r,z);p.xy+=vec2(cos(a),sin(a))*.012*ab*pow(u,6.)*sin(uTime*.7+a*3.);float da=(.020+.012*op)*4.*sin(a*8.)*u*u/max(r,.02);vec3 er=vec3(cos(a),sin(a),0.),et=vec3(-sin(a),cos(a),0.);n=nrm(er+vec3(0,0,.45+.5*op)+et*da);M=p;}
  if(id==3){float w=part.w;p.y+=.028*w*sin(iC.x)*1.2;p.z-=.010*w*cos(iC.x);}
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`, fs: FR + /*glsl*/`in vec3 P,N,M;in vec4 q;void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=nrm(N),c,e=vec3(0);bool in1=dot(n,V)<0.;n=facing(n,V);float D=distance(P,uC.xyz),g=.7;vec4 a=noid(M,14.,D);vec4 a2=noid(M,45.,D);c=mix(vec3(.085,.016,.018),vec3(.235,.050,.036),a.r*.7+a2.g*.4);n=nrm(n+(a.rgb-.5)*.22+(a2.rgb-.5)*.12);
  if(id==1){float rib=cos(q.y*50.265),ab=pow(.5+.5*rib,5.);c=mix(c*1.12,c*.80,ab);c*=1.+.10*sin(q.x*60.+a.g*7.)*(1.-ab)*q.x;if(in1){c=vec3(.030,.012,.016);float ci=abs(fract(q.x*13.)-.5);c=mix(c,vec3(.36,.16,.13),smoothstep(.22,.10,ci)*smoothstep(.12,.02,abs(rib-.80))*smoothstep(.15,.3,q.x)*.8);}float tip=smoothstep(.93,.985,q.x)*smoothstep(.75,.95,rib);float al=smoothstep(36.2,36.8,T[0])*smoothstep(43.,40.,T[0]);e=vec3(.05,.55,1.)*tip*(.6+5.*al*(.6+.4*sin(T[0]*17.+q.y*9.)));}
  if(id==2){float r=length(cross(nrm(M-vec3(sign(M.x)*.034,.012,-.020)),vec3(sign(M.x),.0,.12)));float ey=smoothstep(.52,.58,r);vec3 sk=c*.9;c=mix(vec3(.004,.006,.012),mix(vec3(.10,.26,.42),vec3(.13,.22,.28),smoothstep(.58,.78,r)),ey);e=vec3(.01,.07,.16)*ey*.30*smoothstep(.95,.7,r);float ld=smoothstep(.80,.90,r);c=mix(c,sk,ld);e*=1.-ld;g=mix(1.3,.5,ld);}
  if(id==0){float d=length(M-vec3(sign(M.x)*.026,.028,.055));e=vec3(.08,.7,1.)*smoothstep(.0065,.003,d)*2.5;}
  o=vec4(shade(c,P,n,V,g,id==1?.45:.2,e),1);}` }),
    build: () => { const P = [loft({ len: .16, id: 0, seg: [30, 22], nose: .14, tail: .05, keys: [[0, .022, .022, -.022], [.2, .040, .040, -.040], [.5, .045, .045, -.045], [.8, .038, .038, -.038], [1, .032, .032, -.032]] })]; for (let v = 2; v < P[0].p.length; v += 3) P[0].p[v] += .025; P.push(sheet(26, 96, true, (u, v) => [0, u, v, u, v, u], 1)); const f = fin({ id: 3, len: .3, thick: .06, tip: .6, seg: [8, 6], flex: 1, at: .3, lead: [[.034, .010, .070], [.060, .014, .085], [.086, .012, .070]], trail: [[.036, .010, .035], [.064, .014, .038], [.088, .012, .052]] }); P.push(f, mirror(f)); const e = ball({ r: .0145, sub: 3, id: 2, at: [.034, .012, -.020] }); P.push(e, mirror(e)); return merge(P); },
    where: (i, t, o) => { const k = kv(t); o[0] = k[0]; o[1] = k[1] + .03 * Math.sin(t * .8); o[2] = k[2]; }, aim: (i, t, o) => { const a = 2.2 + .25 * Math.sin(t * .2) + 2.2 * ease(41, 44, t); o[0] = Math.sin(a) * .9; o[1] = .55 - .5 * ease(41, 44, t); o[2] = Math.cos(a) * .9; }, beat: (i, t) => .35 + .1 * Math.sin(t * 1.1) + .55 * ease(35.2, 36.4, t) * (1 - ease(41, 42.5, t)) });
  const kv = keys([[24, 2.9, -.5, 1.2], [31, 1.55, .0, 1.15], [40, 1.35, .10, 1.35], [44, 1.6, .2, 1.3], [50, 3.4, -.1, 1.0], [60, 7, -1, .5]]);
  // the cloud: hundreds of motes that hang and wink blue for some seconds
  const N = 1500, g = new BufferGeometry(), a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { a[i * 3] = hash(i, 1); a[i * 3 + 1] = hash(i, 2); a[i * 3 + 2] = hash(i, 3); } g.setAttribute('position', new BufferAttribute(a, 3)); const at = kv(37.6), m = ctx.mesh(g, ctx.mat({ blend: 'add', uniforms: U, vs: FR + /*glsl*/`out vec3 c;void main(){vec3 h=position;float t=T[0]-37.-h.x*2.6,z=h.y*2.-1.,a=h.z*6.2832,s=sqrt(1.-z*z),r=(.10+.42*pow(h31(h.x*77.).y,.6))*(1.-exp(-max(t,0.)*.9));vec3 P=vec3(${at[0].toFixed(2)},${(at[1] - .05).toFixed(2)},${at[2].toFixed(2)})+vec3(s*cos(a),z*.8,s*sin(a))*r+vec3(.02*t,-.006*t,-.03*t)+.03*sin(vec3(h.x*30.,h.y*40.,h.z*50.)+T[0]*.7);
      float e=step(0.,t)*min(t*3.,1.)*exp(-t*.19)*(.45+.55*sq(.5+.5*sin(T[0]*(2.+3.*h.y)+h.z*60.)));gl_Position=proj(P);float D=distance(P,uC.xyz),px=.0042*2./pix(D)*3.,k=clamp(px,3.,20.);gl_PointSize=k;c=glow(mix(vec3(.03,.42,1.),vec3(.10,.95,.95),h.y*h.y)*2.2*e,P)*min(1.,sq(px/k));if(e<.003)gl_Position=vec4(2,2,2,1);}`, fs: 'in vec3 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(c*(exp(-r*8.)*1.5+.2*sq(1.-r)),0);}' }), ORD.ADD, true); m.visible = false; objects.push(m);
  return (t, dt, cam) => { c.update(dt, t, cam); m.visible = t > 37 && t < 64; };
}

// gulper eel (Eurypharynx): jaws a fifth of the body long, hinged far behind the tiny eyes; between the rods of the lower jaw hangs a bag of skin. It gapes to nearly a right angle, the bag
// fills like a balloon and closes again slowly while the water runs out. A whip of a tail with a pink light at its end. Lengths after photographs (estimates)
function gulper(ctx, objects, jobs, U) {
  const L = .85, kg = keys([[52, -4.8, -.7, 7.6], [60, -2.3, -.40, 5.9], [67, -1.05, -.22, 4.9], [72, -1.25, -.05, 3.9], [80, -2.4, .1, 2.0], [92, -5, -.3, -2]]), c = new Crowd(ctx, objects, jobs, { spec: { L, U: .2, bank: .2, ease: .4 }, n: 1, details: [1], when: [52, 1e9], off: 1.0, scale: [1.1, 1.1], hz: () => .7, mat: ctx.mat({ swarm: true, side: 'both', defs: '#define LEN .85', vs: /*glsl*/`out vec3 P,N,M;out vec4 q;out float op;
const float ZH=.215,HY=-.030,JL=.205; // the hinge of the jaws, length of the jaw
// the bag: r = 0 at the rim (the lower jaw, from hinge to chin to hinge, a = -1..1), 1 at the throat
vec3 bag(float r,float a){
  float o1=smoothstep(0.,1.,op),be=.12-1.12*o1,th=a*1.5708,A=abs(a),wide=mix(.022,.062,sqrt(o1)),l=JL*(1.-pow(A,1.15));
  vec3 h=vec3(sign(a)*wide*pow(A,.75),HY+sin(be)*l,ZH+cos(be)*l);
  vec3 T=vec3(0.,-.030,ZH-.055),d=nrm(vec3(sin(th)*1.05,-.80-.25*cos(th),.18*cos(th)-.35*o1));
  float s=r*r*(3.-2.*r),f=sin(r*3.14159),pl=sin(a*21.+r*3.)*(1.-.75*o1)*f; // pleats, pulled smooth when it is full
  return mix(h,T,mix(r,s,.4))+d*pow(f,.72)*mix(.010,.092,o1)+d*pl*.0035;}
// the skin of the cheeks, from the lower jaw (v = 0) up to the side of the head (1): in front of the hinge (u > 0) its free edge is hollowed, behind it (u < 0) it closes the throat
vec3 cheek(float u,float v,float sd){float o1=smoothstep(0.,1.,op),l=max(u,0.)*(.30+.62*sq(2.*v-1.)),bk=max(-u,0.);vec3 A=bag(bk,sd*max(pow(1.-l,1./1.15),.02)*.99),B=vec3(sd*mix(mix(.023,.036,o1),mix(.010,.014,o1),l),mix(-.008,-.002,l),ZH+JL*l),n=vec3(0);
  hinge(B,n,vec3(0,.012,ZH-.01),vec3(1,0,0),-.46*o1);B=mix(B,vec3(sd*.012,-.012,ZH-.075),bk);vec3 C=mix(A,B,v);C.x+=sd*.026*o1*sin(v*3.1416)*(1.-l)*(1.-bk);return C;}
void main(){vec3 p=position,n=normal;q=part;op=iC.y;int id=partId(part);M=p;float s=part.x;
  if(id==4){float sd=part.w>.5?1.:-1.,u=part.x*2.-1.,v=part.y;p=cheek(u,v,sd);n=nrm(cross(cheek(u+.03,v,sd)-p,cheek(u,v+.03,sd)-p)+vec3(1e-7));M=p;s=.24;}
  else if(id==1){float a=part.y*1.98-.99,r=part.x;p=bag(r,a);vec3 u=bag(min(r+.02,1.),a)-bag(max(r-.02,0.),a),v=bag(r,a+.02)-bag(r,a-.02);n=nrm(cross(u,v)+vec3(0,-1e-6,0));M=p;s=.24;}
  else if(id<4){float k=smoothstep(.29,.21,s)*smoothstep(0.,1.,op);p.x*=1.+.55*k*smoothstep(.0,.07,s);hinge(p,n,vec3(0,.012,ZH-.01),vec3(1,0,0),-.46*k);}
  // the wave of the body grows towards the tail, which trails in loose loops
  float b=smoothstep(.24,1.,s),ph=s*9.-iC.x;p.x+=LEN*(.075*b+.07*b*b)*sin(ph);p.y+=LEN*(.11*b*b*sin(s*7.-iC.x*.6)-.05*b*b);p.z+=LEN*.10*b*b*b;n=nrm(vec3(n.x,n.y,n.z+n.x*.9*b*cos(ph)));P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`,
    fs: /*glsl*/`in vec3 P,N,M;in vec4 q;in float op;void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=nrm(N),c,e=vec3(0);bool in1=dot(n,V)<0.;n=facing(n,V);float D=distance(P,uC.xyz),g=.62,tl=0.,px=pix(D);vec4 a=noid(M,30.,D),b=noid(M*vec3(1.,1.,.35),9.,D);
    c=mix(vec3(.040,.034,.040),vec3(.092,.074,.076),a.r*.6+b.g*.4);gRim=1.3;
    if(id==0){float y=q.y;c=mix(c,vec3(.20,.18,.18),smoothstep(.93,.985,y)*step(.27,q.x)*.6); // the pale groove along the back, small pale knobs of the side line
      float dt=length(vec2(fract(q.x*52.)-.5,(M.y-.002)*62.));c=mix(c,vec3(.34,.32,.33),smoothstep(.26,.12,dt)*step(.30,q.x)*step(q.x,.80)*(1.-smoothstep(.001,.004,px))*.38);
      float mr=smoothstep(.0035,.0,abs(M.y+.004+.026*smoothstep(0.,.24,q.x)))*step(q.x,.25);c*=1.-.7*mr*(1.-op);if(q.x<.23&&q.y<-.55)c=mix(c,vec3(.15,.10,.105)*(.7+.5*a.r),op*.7);
      e=vec3(1.,.10,.32)*smoothstep(.972,.988,q.x)*(1.4+1.3*sin(uTime*3.))+vec3(1.,.10,.32)*.03*smoothstep(.90,.98,q.x);}
    else if(id==1){float th=q.y*1.98-.99,rim=1.-smoothstep(.0,.045,q.x),fold=.5+.5*sin(th*42.+q.x*4.+b.r*3.),vein=smoothstep(.55,.72,b.b*.6+a.g*.4),st=op*sin(min(q.x*1.1,1.)*3.1416);
      c=mix(c,vec3(.074,.055,.060),st*.7);c*=mix(.62+.55*fold,.86+.22*fold,op);c=mix(c,c*.55,vein*.6*st);if(in1)c=mix(vec3(.105,.066,.070),vec3(.024,.017,.021),smoothstep(.0,.75,q.x))*(.7+.6*a.r);
      c=mix(c,vec3(.17,.14,.14),rim*.7);tl=.40*st;gAO=in1?mix(1.,.45,q.x):1.;n=nrm(n+(b.rgb-.5)*.35*(1.-.5*op)+(a.rgb-.5)*.18);g=.72;}
    else if(id==4){c=mix(c,vec3(.070,.054,.058),op*.7)*(.80+.3*sin(q.x*40.+b.r*4.)*(1.-.6*op));c=mix(c,vec3(.21,.17,.17),smoothstep(.95,.99,q.x)*.6);if(in1)c*=.6;tl=.35;g=.7;n=nrm(n+(b.rgb-.5)*.3);}
    else if(id==2){c=vec3(.10,.085,.09)*(.6+.5*step(.5,fract(q.x*150.)));tl=.5;g=.3;}
    else{float r=length(cross(nrm(M-vec3(sign(M.x)*.0105,.0068,.482*LEN)),vec3(sign(M.x),0.,0.)));c=r<.55?vec3(.004,.006,.010):vec3(.10,.12,.14);g=1.3;e=vec3(.004,.016,.022);}
    o=vec4(shade(c,P,n,V,g,tl,e),1);}`.replaceAll('LEN)', '.85)') }),
    build: () => { const P = [loft({ len: L, id: 0, seg: [84, 12], nose: .02, tail: .01, keys: [[0, .005, .004, -.003], [.04, .011, .012, -.006], [.10, .017, .018, -.013], [.17, .022, .023, -.022], [.24, .025, .026, -.031], [.30, .022, .025, -.030], [.38, .015, .020, -.020], [.48, .010, .014, -.013], [.65, .0055, .008, -.0075], [.88, .0026, .0035, -.0035], [.975, .0040, .0060, -.0060], [1, .0012, .0016, -.0016]] }), sheet(20, 26, false, (u, v) => [0, u, v, u, v, 0], 1)];
      for (const w of [0, 1]) P.push(sheet(12, 8, false, (u, v) => [w, u, v, u, v, w], 4));
      for (const y of [1, -1]) P.push(sheet(64, 1, false, (u, v) => { const s = (y > 0 ? .27 : .40) + (y > 0 ? .64 : .52) * u, h = .022 * (1 - s) ** .9 + .003; return [0, y * (h * .6 + v * .013 * Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (1 - .5 * u)), (.5 - s) * L, s, v, 0]; }, 2));
      const e = ball({ r: .0034, sub: 1, id: 3, at: [.0105, .0068, .482 * L], s: .02 }); P.push(e, mirror(e)); return merge(P); },
    where: (i, t, o) => { const k = kg(t); o[0] = k[0]; o[1] = k[1]; o[2] = k[2]; }, beat: (i, t) => ease(63.5, 65.5, t) * (1 - .9 * ease(67.5, 71, t)) + .04 });
  return (t, dt, cam) => { c.update(dt, t, cam); if (t > 62.5) { const k = kg(t), g = 1.5 * ease(62.5, 66, t) * (1 - ease(78, 86, t)); ctx.water.light(3, k[0] + .5, k[1] + .7, k[2] - .5, 3, .9 * g, .9 * g, 1.1 * g); } };
}
