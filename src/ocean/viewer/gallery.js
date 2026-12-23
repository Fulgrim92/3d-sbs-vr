// Dev only: one of everything mesh.js can build, to check shapes, normals and blending.
import { ORD } from '../core.js';
import { tube, branch, revolve, ball, fin, merge, place, paint, n } from '../mesh.js';
const VS = /*glsl*/`out vec3 P,N;out vec4 c,q;void main(){vec3 p=position;p.x+=.03*part.w*part.w*sin(uTime*1.3+p.y*3.);P=p;N=normal;c=color;q=part;gl_Position=proj(P);}`;
const FS = /*glsl*/`in vec3 P,N;in vec4 c,q;void main(){vec3 V=nrm(eyeP()-P);gAO=c.a;o=vec4(shade(c.rgb,P,nrm(N),V,.4,.15,vec3(0)),1);}`;
const FM = /*glsl*/`in vec3 P,N;in vec4 c,q;void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);float e=pow(1.-abs(dot(n,V)),2.),a=.10+.55*e;o=vec4(shade(vec3(.75,.55,.8),P,n,V,.8,.9,vec3(.05,.3,.9)*e*.4)*a,a);}`;
const FA = /*glsl*/`in vec3 P,N;in vec4 c,q;void main(){o=vec4(glow(vec3(.1,.6,1.)*(.5+.5*sin(q.x*40.-uTime*4.)),P),0);}`;
export function create(ctx) {
  const r = ctx.rnd, a = ctx.mesh(ctx.empty(), ctx.mat({ vs: VS, fs: FS })), b = ctx.mesh(ctx.empty(), ctx.mat({ vs: VS, fs: FM, blend: 'mix', side: 'both' }), ORD.MIX), g = ctx.mesh(ctx.empty(), ctx.mat({ vs: VS, fs: FA, blend: 'add' }), ORD.ADD);
  const col = (R, G, B) => (x, y, z, s) => [R, G, B, .4 + .6 * s];
  return { objects: [a, b, g], jobs: [() => {
    const staghorn = paint(place(branch({ rnd: r, len: .22, r: .02, levels: 4 }), { move: [-1.6, -.6, 2.6] }), col(.75, .45, .2));
    const fan = paint(place(branch({ rnd: r, len: .2, r: .012, levels: 6, kids: [2, 2], spread: .45, flat: 1, shrink: .82 }), { move: [-.7, -.6, 2.6] }), col(.6, .1, .3));
    const worm = paint(tube({ pts: [[.1, -.6, 2.6, .025], [.13, -.2, 2.5, .022], [.05, .2, 2.6, .02], [.12, .5, 2.55, .03]], seg: [24, 12] }), col(.85, .82, .75));
    const rock = paint(ball({ r: .3, sub: 3, at: [.8, -.4, 2.6], disp: (x, y, z) => 1 + .15 * Math.sin(x * 5 + 1) * Math.sin(y * 4) * Math.cos(z * 6) }), () => [.4, .38, .33, 1]);
    const barrel = paint(place(revolve({ prof: [[.12, 0], [.2, .2], [.22, .42], [.17, .5], [.13, .42], [.09, .15]], seg: [24, 40], ridge: (t) => 1 + .06 * Math.cos(t * 12) }), { move: [1.6, -.6, 2.6] }), col(.5, .2, .35));
    const f = paint(fin({ lead: [[0, .6, 2.6], [.2, .75, 2.5], [.5, .8, 2.4]], trail: [[0, .6, 2.3], [.25, .7, 2.3], [.5, .78, 2.32]], thick: .03, len: 1 }), () => [.3, .3, .35, 1]);
    a.geometry = merge([staghorn, fan, worm, rock, barrel, f]);
    b.geometry = merge([place(revolve({ prof: [[.3, 0], [.32, .1], [.25, .25], [.12, .33], [0, .35]], seg: [16, 32] }), { move: [-.6, .7, 2.6] })]);
    g.geometry = merge([tube({ pts: [[-.6, .7, 2.6, .01], [-.5, .3, 2.6, .008], [-.65, -.1, 2.6, .004]], seg: [30, 6] })]);
  }], update() {} };
}
