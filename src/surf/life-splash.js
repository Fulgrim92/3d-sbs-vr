// Water thrown up by the animals: a crown of drops and torn sheets, a cloud of fine spray that hangs and drifts, and a ring of foam that spreads on the sea.
// Everything is a formula of the seconds since the splash, so any moment can be drawn at once. Heights follow v^2 / 2g.
import { BufferGeometry, InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute } from 'three';
import { ORD, rng } from '../ocean/core.js';
import { shore } from './ride.js';
import { skin } from './life-kit.js';

const V = /*glsl*/`in vec4 aH,aJ;uniform vec4 E[4];out vec2 c;flat out vec4 k;out vec3 P;flat out vec3 L;
// E0 = place now, seconds; E1 = direction of the body, size; E2 = normal of the water there, seed; E3 = metres it has drifted, how much of the drift the drops share, hang
void main(){
  float s=E[1].w,kind=aJ.w,age=E[0].w-aH.w*.16*sqrt(s),a=6.2832*aH.x+E[2].w,h=aH.y;vec2 r=vec2(cos(a),sin(a));
  vec3 up=E[2].xyz,t1=nrm(vec3(up.y,-up.x,0.)+vec3(1e-4,0,0)),t2=cross(up,t1),out1=t1*r.x+t2*r.y;
  float lobe=.35+1.1*sq(.5+.5*sin(a*3.+E[2].w*5.)*sin(a*5.+E[2].w*9.+1.)),H=s*(kind<.5?1.25:kind<1.5?.95:.8)*(.10+.90*h*h*h)*lobe,vy=sqrt(19.62*H),vr=(.25+1.3*aH.z*aH.z)*sqrt(s)*(kind<.5?1.7:1.2);
  vec3 v=up*vy+out1*vr+E[1].xyz*(.30+.25*aJ.x)*sqrt(s)+vec3(0,.0,0),p=E[0].xyz+out1*s*(.10+.22*aJ.y);float T=max(age,0.);
  // drops fly like stones, fine spray is braked by the air and drifts with the wind
  float b=kind<.5?.25:kind<1.5?.7:1.7,q=(1.-exp(-b*T))/b;vec3 d=v*q;d.y-=kind<1.5?9.81*(T-q)/b:min(9.81*(T-q)/b,.0)+.55*(T-q);if(kind>1.5)d+=vec3(-1.6,0,.6)*(T-q)*.5;
  p+=d;p.x-=E[3].x*(1.-.35*aJ.x);
  float land=dot(p-E[0].xyz+vec3(E[3].x*(1.-.35*aJ.x),0,0),up),life=kind<1.5?1.6*vy/9.81+.25:.9+1.6*sqrt(s),f=smoothstep(0.,.05,age)*(kind<1.5?smoothstep(-.25*s,.02*s,land):1.-smoothstep(.35*life,life,T));
  float R=kind<.5?(.0035+.012*aJ.x*aJ.x*aJ.x)*sqrt(s)*(1.+.3*s)*(1.+.7*sat(s*.4-1.)):kind<1.5?(.03+.06*aJ.x)*sqrt(s)*(.7+1.1*T)*(1.+.25*min(s,1.5)):(.14+.18*aJ.x)*s*(.5+1.2*sqrt(T));
  if(age<0.||age>life+1.){gl_Position=vec4(2,2,2,1);return;}
  vec3 e=eyeP()-p;float D=length(e);e/=D;f*=smoothstep(.45,1.3,D-R*(kind<.5?0.:.5));if(kind<.5){float m=max(R,pix(D)*.55);f*=min(1.,(R*R)/(m*m)*1.3);R=m;}
  vec3 w=v*exp(-b*T)-up*9.81*q,x=nrm(cross(vec3(.02,1,.03),e)),y=cross(e,x);float st=1.;if(kind<1.5){vec3 g=w-e*dot(w,e);float l=length(g);if(l>.2){y=g/l;x=cross(y,e);}st=1.+min(l*(kind<.5?.22:.20),2.6);}else{float o=aJ.z*6.28+T*(aJ.x-.5)*.8;vec3 z=x*cos(o)+y*sin(o);y=y*cos(o)-x*sin(o);x=z;}
  c=position.xy;P=p+(x*c.x+y*c.y*st)*R;k=vec4(kind,f*(kind<.5?.80:kind<1.5?mix(.30,.50,sat(s*.2-.3)):mix(.09,.035,sat(s*.2-.3))),aJ.z*31.+aH.x*7.,T);
  float m=max(dot(-e,L_SUN),0.);L=sunAt(p+vec3(0,9,0))*(.10+.16*sat(.5+.5*dot(e,L_SUN))+.55*pow(m,5.)+1.1*pow(m,40.))+ambient(vec3(0,1,0))*.27;gl_Position=proj(P);}`;
const F = /*glsl*/`in vec2 c;flat in vec4 k;in vec3 P;flat in vec3 L;
void main(){float r=dot(c,c);if(r>1.)discard;float a;vec3 C=L;
  if(k.x<.5){a=smoothstep(1.,.45,r);C*=1.2-.5*r;}
  else{vec4 n=noi(vec3(c*.17+k.z,k.w*.10+k.z*.37),0.),m=noi(vec3(c*.55+k.z*1.7,k.w*.2),0.);float d=n.r*.6+m.g*.55,z=1.-r;a=k.x<1.5?smoothstep(.62-.34*z,.80-.30*z,d)*z:sq(z)*smoothstep(.30,.75,d+.25*z);C*=.75+.5*m.r;}
  a*=k.y;if(WET>.5)a=0.;if(a<.004)discard;o=vec4(haze(C,P)*a,a);}`;
const VR = /*glsl*/`uniform vec4 E[4];out vec2 c;out vec3 P;void main(){c=position.xy;vec3 u=E[2].xyz,x=nrm(vec3(u.y,-u.x,0)),z=cross(u,x);float R=E[1].w*(.5+1.1*sqrt(max(E[0].w,0.)));P=E[0].xyz-vec3(E[3].x,0,0)+u*.05+(x*c.x+z*c.y)*R*1.6;gl_Position=proj(P);}`;
const FR = /*glsl*/`uniform vec4 E[4];in vec2 c;in vec3 P;void main(){float r=length(c),T=max(E[0].w,0.),q=E[2].w;vec4 n=noi(vec3(c*.33*E[1].w+q,q*.7),0.),m=noi(vec3(c*1.1*E[1].w+q,T*.05),0.);float e=smoothstep(1.,.8,r)*smoothstep(1.,.5,r+(n.r-.5)*.8)*(.45+.55*smoothstep(.2,.6,r)),a=e*smoothstep(.46+.10*T,.74+.08*T,n.g*.45+m.g*.6+.06)*exp(-T*.8)*smoothstep(0.,.15,T)*.55;if(WET>.5||a<.005)discard;
  o=vec4(haze(sunAt(vec3(P.x,9.,P.z))*.13+ambient(vec3(0,1,0))*.27,P)*a,a);}`;

export function createSplash(ctx, events, pool = 9, each = 1100) {
  const rnd = rng(12), H = new Float32Array(each * 4), J = new Float32Array(each * 4), slots = [], objects = [];
  for (let i = 0; i < each; i++) { H.set([rnd(), rnd(), rnd(), rnd()], i * 4); J.set([rnd(), rnd(), rnd(), i < each * .80 ? 0 : i < each * .95 ? 1 : 2], i * 4); }
  const g = new InstancedBufferGeometry(); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setAttribute('aH', new InstancedBufferAttribute(H, 4)); g.setAttribute('aJ', new InstancedBufferAttribute(J, 4)); g.instanceCount = each;
  const flat = new BufferGeometry(), fp = [], fi = [], N = 14; for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) { fp.push(x / N * 2 - 1, y / N * 2 - 1, 0); if (x < N && y < N) { const k = y * (N + 1) + x; fi.push(k, k + 1, k + N + 1, k + N + 1, k + 1, k + N + 2); } } flat.setIndex(fi); flat.setAttribute('position', new BufferAttribute(new Float32Array(fp), 3)); // small triangles, for the recorder
  for (let i = 0; i < pool; i++) { const E = new Float32Array(16), uniforms = { E: { value: E } }, a = ctx.mesh(flat, ctx.mat({ vs: VR, fs: FR, blend: 'mix', side: 'both', uniforms }), ORD.MIX + 1), b = ctx.mesh(g, ctx.mat({ vs: V, fs: F, blend: 'mix', side: 'both', uniforms }), ORD.MIX + 2); a.visible = b.visible = false; objects.push(a, b); slots.push({ E, a, b }); }
  const S = [0, 0, 0]; events.sort((a, b) => a.t - b.t); events.forEach((e, i) => { e.seed = i * 1.7 % 6.28; e.life = 1.8 + 1.9 * Math.sqrt(e.size); });
  return { objects, update(t) { let n = 0; for (const e of events) { const q = t - e.t; if (q < 0 || q > e.life || n >= pool) continue; const { E, a, b } = slots[n++], l = 1 / (Math.hypot(...e.V) || 1), d = (shore(t) - shore(e.t)) * (e.stay ?? .6);
    if (!e.N) { skin(e.P[0], e.P[1], e.P[2], e.t, S, 0); e.N = [Math.cos(S[0]), Math.max(.35, Math.sin(S[0])), 0]; const m = Math.hypot(e.N[0], e.N[1]); e.N[0] /= m; e.N[1] /= m; }
    E.set([e.P[0], e.P[1], e.P[2], q, e.V[0] * l, Math.max(0, e.V[1] * l), e.V[2] * l, e.size, e.N[0], e.N[1], 0, e.seed, d, 0, 0, 0]); a.visible = b.visible = true; } for (; n < pool; n++) slots[n].a.visible = slots[n].b.visible = false; } };
}
