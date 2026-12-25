// New animals of the sunlit dives (0 and 1): models and coats, all in the manner of school.js (anatomy, coat) and giants.js.
// Each entry of SP: { spec, mat(ctx), far(ctx), build(k), slim() }. L = length in metres (from field guides, rounded: estimates), U = easy speed, m/s (estimates).
// Proportions were drawn from memory of photographs, not measured. Beat rates follow from the speed by the Strouhal number of school.js unless a rate is given.
import { anatomy, coat, veil, G as G0, SKIN as SKIN0, SHARK } from './school.js';
import { loft, fin, ball, sheet, curve, tube, mirror, place, merge, revolve, n, smooth } from './mesh.js';
import { slim, far, cl, TAU } from './crowd.js';

export const SP = {};
const fish = (name, spec, rows, { opt = {}, parts, look, skin, hue, tail, env, lam }) => {
  SP[name] = { spec, rows, build: (k) => { const a = anatomy(spec.L, rows, k, opt); parts(a, k); return a.geo(); }, slim: () => slim(spec.L, rows, { tail }), mat: (ctx) => coat(ctx, spec, { env, lam, ...look }, skin), far: (ctx) => far(ctx, spec, hue, { env, lam }) };
};

// ---- schooling fish of the reef edge
// bigeye trevally: by day it rests in dense slowly turning schools of many hundreds
fish('trevally', { L: .55, U: .62, St: .3, sweep: .2, bank: .3, ease: .25 },
  [[0, .012, .002, -.020], [.04, .032, .044, -.048], [.12, .054, .098, -.090], [.24, .064, .140, -.134], [.38, .062, .148, -.146], [.54, .046, .120, -.118], [.68, .026, .068, -.068], [.78, .013, .028, -.028], [.87, .009, .018, -.018]], {
    opt: { gill: .235, seg: [34, 18], nose: .045 }, tail: [.155, .91],
    parts(a) {
      a.ridge(1, .30, .43, [[0, .006, .01], [.15, .055, .03], [.5, .045, .04], [1, .008, .03]], 2, [3, 6]); a.ridge(1, .45, .80, [[0, .006, .01], [.07, .085, .045], [.16, .072, .06], [.35, .026, .035], [.9, .018, .03], [1, .006, .03]], 2, [4, 14]);
      a.ridge(-1, .52, .80, [[0, .006, .01], [.08, .075, .045], [.18, .060, .055], [.4, .024, .035], [.9, .018, .03], [1, .006, .03]], 5, [4, 12]);
      a.tail([[.020, .845], [0, .85], [-.020, .845]], [[.175, 1.0], [.115, .952], [.05, .912], [0, .895], [-.05, .912], [-.115, .952], [-.175, 1.0]], [6, 13]);
      a.pair(3, [.056, -.030, .255], [[.020, .0], [-.016, .004]], [[.0, .235], [-.022, .240], [-.050, .10]], [6, 6], .30, .45); a.pair(6, [.018, -.130, .29], [[.008, 0], [-.008, .003]], [[-.03, .085], [-.045, .06]], [2, 3], .15, .15); a.eye(.034, .030, .105, .030, .5);
    },
    look: { pec: [.056, -.030, .255], fold: .12, eye: [.030, .105, .030], iris: [.62, .60, .42], pupil: .58, mouth: [-.016, .055, -.25], gill: .225, stiff: .35 },
    skin: /*glsl*/`
      float b=smoothstep(.02,.13,y);vec3 back=mix(vec3(.10,.17,.19),vec3(.05,.10,.12),q.y*.5+.5),side=mix(vec3(.70,.76,.78),vec3(.84,.85,.84),smoothstep(.0,-.10,y));c=mix(side,back,b);gMir=.74*(1.-b)+.15*b;gl=.85;
      if(id==0){c*=scales(vec2(s,y),60.,.16);c=mix(c,vec3(.010),(1.-smoothstep(.010,.016,length(vec2(s-.255,y-.052))))*.9);
        float ll=.040*smoothstep(.50,.30,s);c=mix(c,vec3(.04,.05,.055),line(y-ll,.0055)*step(.5,s)*step(s,.86)*.75);gMir*=1.-.6*line(y-ll,.0055)*step(.5,s);}
      else{c=mix(vec3(.22,.24,.22),vec3(.05,.055,.055),smoothstep(.3,.9,q.w))*rays(90.);gMir=.10;tl=.5;gl=.4;if(id==2)c=mix(c,vec3(.8),smoothstep(.93,.98,q.w)*step(q.y,.25));if(id==3)c=vec3(.42,.40,.30)*rays(60.);}`,
    hue: 'gMir=id==1?.1:.74*(1.-smoothstep(.2,.8,up));gl=.85;return id==1?vec3(.08,.09,.09):mix(vec3(.78,.83,.85),vec3(.05,.10,.12),smoothstep(.05,.65,up));' });
// yellow-tailed fusilier: streams over the reef in long columns
fish('fusilier', { L: .27, U: .62, St: .3, sweep: .2, bank: .3, ease: .16 },
  [[0, .010, .006, -.012], [.05, .030, .040, -.036], [.14, .050, .080, -.078], [.28, .060, .108, -.110], [.42, .056, .108, -.112], [.58, .042, .082, -.086], [.70, .024, .047, -.049], [.78, .013, .027, -.028], [.86, .008, .028, -.028]], {
    opt: { gill: .215 }, tail: [.16, .915],
    parts(a) {
      a.ridge(1, .30, .70, [[0, .008, .01], [.12, .045, .03], [.4, .036, .04], [.9, .022, .05], [1, .008, .04]], 2, [2, 9]); a.ridge(-1, .55, .71, [[0, .008, .01], [.25, .036, .03], [.8, .020, .04], [1, .006, .03]], 5, [2, 5]);
      a.tail([[.030, .84], [0, .85], [-.030, .84]], [[.160, 1.0], [.10, .955], [.045, .915], [0, .90], [-.045, .915], [-.10, .955], [-.160, 1.0]], [5, 12]);
      a.pair(3, [.052, -.030, .245], [[.014, 0], [-.012, .002]], [[.005, .15], [-.02, .15], [-.03, .06]], [3, 5], .45, .3); a.eye(.035, .018, .090, .021, .5);
    },
    look: { pec: [.052, -.030, .245], eye: [.018, .090, .021], iris: [.70, .62, .30], pupil: .5, mouth: [-.010, .04, -.4], gill: .21 },
    skin: /*glsl*/`
      vec4 z=noid(M+t.w,6.,D/LEN);float lim=.030-.22*(s-.45);c=mix(vec3(.040,.19,.66),vec3(.09,.45,.86),z.r);c=mix(c,vec3(.62,.62,.70),smoothstep(-.015,-.08,y));float b=edge(y-max(lim,-.012),.006)*smoothstep(.22,.38,s);c=mix(c,vec3(1.,.66,.03),max(b,smoothstep(.73,.80,s)));gMir=.28*(1.-b)*step(s,.76);gl=.8;
      if(id==0){c*=scales(vec2(s,y),62.,.18);c=mix(c,vec3(.35,.80,1.),line(y-.006+.05*(s-.4),.0045)*step(.2,s)*step(s,.72)*.5);}else{c=(id==1?vec3(1.,.66,.03):id==2?vec3(.85,.62,.10):vec3(.7,.66,.7))*rays(75.);tl=.65;gl=.35;gMir=0.;if(id==1)c=mix(c,vec3(.02,.015,.03),smoothstep(.93,.99,q.w));}`,
    hue: 'gMir=0.;gl=.45;return id==1?vec3(1.,.60,.02):mix(mix(vec3(.30,.42,.66),vec3(.03,.25,.80),smoothstep(-.8,-.1,up)),vec3(1.,.60,.02),max(smoothstep(.1,.6,up)*smoothstep(.2,.4,s),smoothstep(.66,.74,s)));' });
// bluestripe snapper: rests over the coral by day, nose to tail
fish('snapper', { L: .25, U: .22, St: .3, sweep: .2, bank: .2, ease: .25 },
  [[0, .010, -.006, -.030], [.05, .028, .034, -.052], [.13, .050, .096, -.092], [.25, .062, .142, -.126], [.38, .060, .146, -.128], [.54, .046, .114, -.108], [.67, .028, .068, -.066], [.77, .017, .043, -.043], [.85, .011, .044, -.044]], {
    opt: { gill: .255 }, tail: [.12, .95],
    parts(a) {
      a.ridge(1, .27, .78, [[0, .006, .01], [.08, .052, .03], [.25, .066, .035], [.55, .046, .035], [.75, .058, .045], [.92, .046, .05], [1, .01, .02]], 2, [3, 17]); a.ridge(-1, .58, .77, [[0, .006, .01], [.2, .062, .03], [.8, .042, .045], [1, .01, .02]], 5, [3, 7]);
      a.tail([[.040, .84], [0, .845], [-.040, .84]], [[.125, 1.0], [.08, .972], [.03, .955], [0, .950], [-.03, .955], [-.08, .972], [-.125, 1.0]], [4, 12]);
      a.pair(3, [.055, -.045, .275], [[.018, 0], [-.014, .002]], [[.02, .17], [-.02, .17], [-.04, .07]], [4, 6], .55, .1); a.pair(6, [.022, -.118, .28], [[.01, 0], [-.01, .01]], [[-.03, .13], [-.06, .10]], [3, 3], .25, .15); a.eye(.040, .044, .125, .026, .5);
    },
    look: { pec: [.055, -.045, .275], eye: [.044, .125, .026], iris: [.85, .62, .16], pupil: .5, mouth: [-.030, .075, -.5], gill: .245, row: .5 },
    skin: /*glsl*/`
      vec3 y1=vec3(1.,.62,.035);c=mix(y1,vec3(.82,.72,.56),smoothstep(-.03,-.10,y));
      if(id==0){float h=(y-.055)/.036+(s-.4)*.55,f=abs(fract(h)-.5),k=step(-2.6,h)*step(h,1.9),w=(1.-smoothstep(.10,.10+max(px/LEN/.036,.05),f-.03))*k*smoothstep(.10,.13,s)*(1.-smoothstep(.74,.80,s));c=mix(c,vec3(.03,.02,.05),w*.75*smoothstep(.0,.05,f));c=mix(c,vec3(.30,.55,1.),w*(1.-smoothstep(.05,.11,f)));c*=scales(vec2(s,y),55.,.12);gl=.66;}
      else{c=y1*rays(id==1?55.:120.);tl=.65;gl=.35;}`,
    hue: 'gl=.6;return id==1?vec3(1.,.62,.04):mix(mix(vec3(.85,.70,.45),vec3(1.,.62,.05),smoothstep(-.6,.0,up)),vec3(.62,.58,.40),smoothstep(-.1,.2,abs(up-.25)*-1.+.2));' });
// silversides: finger-long, glassy with a mirror stripe
fish('silverside', { L: .085, U: .30, St: .3, sweep: .2, bank: .2, ease: .12 },
  [[0, .012, .008, -.012], [.06, .034, .034, -.040], [.16, .046, .056, -.064], [.32, .050, .068, -.078], [.50, .042, .060, -.066], [.68, .026, .040, -.042], [.80, .013, .024, -.024], [.87, .008, .022, -.022]], {
    opt: { gill: .22, seg: [22, 12] }, tail: [.10, .92],
    parts(a) { a.ridge(1, .44, .52, [[0, .006, .01], [.3, .045, .02], [1, .006, .03]], 2, [2, 3]); a.ridge(1, .60, .72, [[0, .006, .01], [.2, .060, .02], [1, .010, .03]], 2, [2, 3]); a.ridge(-1, .56, .74, [[0, .006, .01], [.2, .060, .02], [1, .010, .03]], 5, [2, 4]);
      a.tail([[.022, .86], [0, .865], [-.022, .86]], [[.105, 1.0], [.05, .94], [0, .915], [-.05, .94], [-.105, 1.0]], [3, 8]); a.eye(.036, .012, .075, .030, .5); },
    look: { pec: [.046, 0, .24], eye: [.012, .075, .030], iris: [.8, .85, .8], pupil: .5, mouth: [-.002, .03, -.3], gill: .2 },
    skin: /*glsl*/`float b=smoothstep(.02,.05,y),m=1.-smoothstep(.016,.034,abs(y-.006));c=mix(vec3(.50,.60,.60),vec3(.16,.30,.28),b);c=mix(c,vec3(.92,.96,.97),m);gMir=.30+.62*m;gl=.92;tl=.35;if(id==0){c*=scales(vec2(s,y),40.,.2);em=sunAt(P)*pow(max(dot(n,nrm(wL+nrm(eyeP()-P))),0.),6.)*gMir*.45;}else{c=vec3(.45,.50,.48)*rays(50.);gMir=0.;tl=.8;gl=.3;}`,
    hue: 'gMir=id==1?.1:.80*(1.-smoothstep(.35,.9,up));gl=.9;return id==1?vec3(.4,.45,.45):mix(vec3(.86,.93,.94),vec3(.12,.26,.25),smoothstep(.3,.8,up));' });
// golden sweepers: hang in the shade of arches by the thousand, copper and glass
fish('sweeper', { L: .075, U: .10, St: .3, sweep: .22, bank: .15, ease: .16 },
  [[0, .012, .006, -.030], [.06, .038, .062, -.070], [.16, .056, .118, -.130], [.30, .058, .132, -.158], [.44, .046, .104, -.132], [.60, .026, .066, -.080], [.74, .013, .040, -.044], [.85, .008, .032, -.032]], {
    opt: { gill: .24, seg: [22, 14] }, tail: [.12, .93],
    parts(a) { a.ridge(1, .30, .44, [[0, .006, .01], [.3, .095, .04], [1, .012, .04]], 2, [2, 4]); a.ridge(-1, .46, .80, [[0, .006, .01], [.1, .060, .03], [.5, .040, .04], [1, .006, .03]], 5, [2, 8]); a.tail([[.030, .845], [0, .85], [-.030, .845]], [[.120, 1.0], [.06, .95], [0, .925], [-.06, .95], [-.120, 1.0]], [3, 8]); a.eye(.042, .018, .100, .046, .5); },
    look: { pec: [.05, -.02, .26], eye: [.018, .100, .046], iris: [.85, .72, .45], pupil: .58, mouth: [-.022, .05, -.7], gill: .23, row: .6 },
    skin: /*glsl*/`c=mix(vec3(.95,.42,.16),vec3(.90,.70,.52),smoothstep(.02,-.10,y));c=mix(c,vec3(.85,.86,.80),(1.-smoothstep(.10,.16,length(vec2(s-.26,(y+.03)*1.1))))*.8);gMir=.45*(1.-smoothstep(.10,.17,length(vec2(s-.26,(y+.03)*1.1))))+.12;gl=.85;tl=.55;if(id!=0){c=vec3(.9,.55,.35)*rays(45.);tl=.85;gMir=0.;}`,
    hue: 'gMir=.3*smoothstep(.45,.2,s);gl=.8;return id==1?vec3(.8,.45,.25):mix(vec3(.9,.62,.42),vec3(.80,.34,.14),smoothstep(-.2,.6,up));' });
// chevron barracuda: hangs in slow silver walls off the reef
fish('barracuda', { L: .95, U: .42, St: .3, sweep: .16, bank: .2, ease: .4 },
  [[0, .006, -.002, -.020], [.08, .017, .012, -.028], [.17, .028, .030, -.038], [.30, .038, .046, -.050], [.48, .040, .050, -.052], [.64, .031, .042, -.042], [.78, .016, .024, -.024], [.88, .010, .018, -.018]], {
    opt: { gill: .255, seg: [40, 14], nose: .02 }, tail: [.10, .93], lam: 1.1,
    parts(a) { a.ridge(1, .42, .50, [[0, .004, .005], [.25, .048, .02], [1, .008, .03]], 2, [3, 4]); a.ridge(1, .68, .76, [[0, .004, .01], [.25, .048, .035], [1, .008, .03]], 2, [3, 4]); a.ridge(-1, .67, .75, [[0, .004, .01], [.25, .048, .035], [1, .008, .03]], 5, [3, 4]);
      a.tail([[.020, .865], [0, .87], [-.020, .865]], [[.105, 1.0], [.07, .965], [.03, .935], [0, .925], [-.03, .935], [-.07, .965], [-.105, 1.0]], [5, 12]); a.pair(3, [.034, -.012, .28], [[.010, 0], [-.010, 0]], [[0, .075], [-.018, .07]], [3, 3], .35, .2); a.eye(.022, .004, .150, .0135, .5); },
    look: { pec: [.034, -.012, .28], eye: [.004, .150, .0135], iris: [.75, .78, .70], pupil: .45, mouth: [-.012, .125, 0], gill: .245 },
    skin: /*glsl*/`float b=smoothstep(.012,.045,y);c=mix(mix(vec3(.76,.80,.82),vec3(.9),smoothstep(0.,-.03,y)),vec3(.11,.16,.17),b);gMir=.72*(1.-b)+.1;gl=.88;
      if(id==0){float v=fract((s+abs(y-.004)*.9)*21.)-.5;c=mix(c,vec3(.09,.12,.13),(1.-smoothstep(.10,.22,abs(v)))*step(.27,s)*step(s,.86)*smoothstep(-.030,-.006,y)*.65);c*=scales(vec2(s,y),75.,.12);}else{c=mix(vec3(.25,.27,.26),vec3(.05),q.w)*rays(60.);gMir=0.;tl=.5;gl=.35;}`,
    hue: 'gMir=id==1?.1:.7*(1.-smoothstep(.2,.8,up));gl=.88;return id==1?vec3(.10,.11,.11):mix(vec3(.80,.85,.87),vec3(.09,.14,.15),smoothstep(.1,.7,up));' });
// longfin batfish: tall silver discs that follow divers out of curiosity
fish('batfish', { L: .42, U: .30, St: .3, sweep: .18, bank: .2, ease: .35 },
  [[0, .010, -.02, -.055], [.05, .026, .060, -.105], [.13, .046, .190, -.185], [.26, .058, .292, -.262], [.42, .056, .318, -.288], [.58, .040, .250, -.230], [.70, .022, .130, -.125], [.79, .012, .062, -.062], [.86, .008, .060, -.060]], {
    opt: { gill: .25, seg: [30, 20] }, tail: [.13, .97],
    parts(a) { a.ridge(1, .26, .80, [[0, .01, .02], [.25, .09, .10], [.6, .30, .20], [.80, .36, .26], [.93, .16, .14], [1, .02, .03]], 2, [7, 16]); a.ridge(-1, .42, .80, [[0, .01, .02], [.3, .12, .13], [.62, .33, .24], [.80, .36, .27], [.93, .15, .14], [1, .02, .03]], 5, [7, 14]);
      a.tail([[.056, .84], [0, .845], [-.056, .84]], [[.135, .995], [.07, .985], [0, .98], [-.07, .985], [-.135, .995]], [4, 10]); a.pair(3, [.052, -.04, .28], [[.025, 0], [-.02, 0]], [[.05, .11], [0, .14], [-.05, .08]], [4, 6], .7, -.1); a.pair(6, [.02, -.25, .28], [[.012, 0], [-.012, .01]], [[-.16, .16], [-.20, .10]], [4, 3], .15, .1); a.eye(.034, .040, .11, .024, .5); },
    look: { pec: [.052, -.04, .28], eye: [.040, .11, .024], iris: [.65, .45, .12], pupil: .55, mouth: [-.035, .035, -.2], gill: .24, row: .35 },
    skin: /*glsl*/`c=mix(vec3(.62,.66,.68),vec3(.44,.47,.50),smoothstep(-.2,.3,y));gMir=.42;gl=.8;float e1=1.-edge(abs(s-.118+.05*(y-.04))-.020,.006),e2=1.-edge(abs(s-.285+.10*y)-.022,.008);c=mix(c,vec3(.03,.028,.03),e1*.85);c=mix(c,vec3(.05,.045,.045),e2*.65);c=mix(c,vec3(.10,.09,.08),smoothstep(.55,.85,s)*.5);
      if(id==0){c*=scales(vec2(s,y),60.,.08);}else{c=mix(vec3(.18,.17,.16),vec3(.02),smoothstep(.45,1.,q.w))*rays(id==1?60.:110.);gMir=.05;tl=.45;gl=.35;if(id==3||id==6)c=vec3(.95,.70,.10)*rays(40.);}`,
    hue: 'gMir=.4;return id==1?vec3(.1):vec3(.55,.58,.60);' });
// yellowfin tuna: the fastest of the hunters round a bait ball
fish('tuna', { L: 1.25, U: 3.2, St: .28, sweep: .16, bank: .5, bankMax: 1.0, ease: .22 },
  [[0, .008, .002, -.012], [.05, .036, .036, -.042], [.14, .064, .080, -.080], [.28, .083, .112, -.110], [.42, .083, .114, -.112], [.58, .062, .088, -.086], [.72, .034, .048, -.047], [.83, .014, .020, -.020], [.93, .007, .008, -.008]], {
    opt: { gill: .235, to: .93, seg: [38, 18] }, tail: [.21, .94], env: 'THUNNI', lam: 1.15,
    parts(a, k) { a.ridge(1, .31, .50, [[0, .004, .01], [.08, .075, .035], [.35, .040, .035], [1, .006, .02]], 2, [4, 8]); a.ridge(1, .52, .62, [[0, .004, .02], [.25, .090, .09], [.42, .130, .135], [.55, .050, .08], [1, .005, .02]], 2, [5, 8]); a.ridge(-1, .57, .67, [[0, .004, .02], [.25, .090, .09], [.42, .130, .135], [.55, .050, .08], [1, .005, .02]], 5, [5, 8]);
      if (k > .3) for (let j = 0; j < 7; j++) for (const u of [1, -1]) a.ridge(u, .665 + j * .033, .683 + j * .033, [[0, .002, .004], [.5, .016, .018], [1, .003, .022]], 7, [1, 2]);
      a.tail([[.008, .915], [0, .92], [-.008, .915]], [[.225, 1.0], [.15, .968], [.06, .943], [0, .935], [-.06, .943], [-.15, .968], [-.225, 1.0]], [8, 14]); a.pair(3, [.070, -.004, .27], [[.018, 0], [-.012, .004]], [[-.012, .27], [-.02, .272], [-.03, .12]], [6, 5], .28, .55); a.eye(.0475, .012, .085, .0145, .5); },
    look: { pec: [.070, -.004, .27], fold: .1, eye: [.012, .085, .0145], iris: [.5, .5, .4], pupil: .55, mouth: [-.010, .06, -.2], gill: .225, stiff: .2 },
    skin: /*glsl*/`float b=smoothstep(.022,.040,y);c=mix(mix(vec3(.62,.66,.68),vec3(.80),smoothstep(0.,-.06,y)),vec3(.012,.035,.10),b);c=mix(c,vec3(.95,.62,.08),line(y-.032,.012)*.55*step(.1,s));gMir=.60*(1.-b)+.1;gl=.92;
      if(id==0){c*=scales(vec2(s,y),110.,.05);c*=.92+.16*smoothstep(.2,.8,fract(s*30.+y*8.))*(1.-b);}else{c=(id==7||id==2||id==5?vec3(1.,.68,.03):vec3(.05,.055,.07));gMir=0.;tl=.15;gl=.6;if(id==2&&s<.52)c=vec3(.12,.13,.12);}`,
    hue: 'gMir=.55*(1.-smoothstep(.1,.5,up));gl=.9;return id==1?vec3(.04):mix(vec3(.72,.76,.78),vec3(.012,.035,.10),smoothstep(.1,.45,up));' });
// bumphead parrotfish: more than a metre long, they travel in herds and break the coral loudly
fish('bumphead', { L: 1.05, U: .55, St: .3, sweep: .18, bank: .2, ease: .45 },
  [[0, .030, -.010, -.060], [.025, .046, .060, -.086], [.055, .058, .150, -.104], [.10, .074, .192, -.125], [.18, .092, .196, -.152], [.32, .100, .192, -.178], [.47, .092, .176, -.172], [.61, .068, .138, -.136], [.73, .043, .096, -.096], [.81, .029, .076, -.076], [.87, .016, .076, -.076]], {
    opt: { gill: .245, seg: [44, 24], nose: .035 }, tail: [.15, .98],
    parts(a) { a.ridge(1, .28, .80, [[0, .008, .01], [.05, .036, .02], [.4, .044, .025], [.85, .050, .04], [.96, .044, .045], [1, .012, .02]], 2, [3, 18]); a.ridge(-1, .54, .80, [[0, .008, .01], [.12, .036, .02], [.8, .046, .04], [1, .012, .02]], 5, [3, 10]);
      a.tail([[.070, .845], [0, .855], [-.070, .845]], [[.150, 1.0], [.09, .985], [.03, .978], [-.03, .978], [-.09, .985], [-.150, 1.0]], [5, 12]); a.pair(3, [.092, -.010, .27], [[.036, .0], [0, -.008], [-.036, .0]], [[.060, .17], [.035, .21], [-.02, .185], [-.055, .12], [-.06, .05]], [5, 9], .8, -.35); a.pair(6, [.034, -.165, .30], [[.012, 0], [-.012, .01]], [[-.02, .13], [-.055, .10]], [3, 3], .25, .15); a.eye(.076, .062, .130, .0125, .6); },
    look: { pec: [.092, -.010, .27], eye: [.062, .130, .0125], iris: [.65, .35, .10], pupil: .5, mouth: [-.040, .030, -.2], gill: .245, row: .2 },
    skin: /*glsl*/`vec4 z=noid(M+t.w,3.,D/LEN),z2=noid(M*1.7+t.w,9.,D/LEN);c=mix(vec3(.11,.25,.21),vec3(.23,.38,.31),z.r);c=mix(c,vec3(.10,.17,.16),smoothstep(.45,.8,s)*.6);
      if(id==0){float hd=smoothstep(.13,.05,s-.03*z.b);c=mix(c,mix(vec3(.62,.38,.36),vec3(.74,.60,.50),z2.g),hd*smoothstep(-.10,.05,y)*.9);c=mix(c,vec3(.85,.86,.78),smoothstep(.032,.026,s)*smoothstep(-.08,-.05,y)*smoothstep(.01,-.015,y));c*=scales(vec2(s,y),21.,.22)*(.85+.3*z2.r);gl=.5;c=mix(c,c*vec3(1.2,1.1,.9),smoothstep(.2,.5,z.a)*.5);}
      else{c=mix(c,vec3(.09,.16,.17),.5)*rays(70.);tl=.35;gl=.35;}`,
    hue: 'return mix(vec3(.28,.42,.36),vec3(.12,.24,.20),smoothstep(-.4,.6,up));' });
// reef sharks of dive 0 in the coat of school.js: grey reef shark = without the black tips
SP.shark = { spec: { ...SHARK, ease: .5 }, build: G0.shark, mat: (ctx) => coat(ctx, SHARK, { pec: [.052, -.040, .262], eye: [.006, .072, .0098], iris: [.15, .14, .10], pupil: .22, stiff: .15, lam: .95, env: 'SUBCAR', mouth: [0, 0, 0], gill: -1, fold: 0, eyes: 'c=mix(c,vec3(.004),1.-smoothstep(.12,.2,abs(e.y)));' }, SKIN0.shark) };

// ---- scalloped hammerhead
const HAM = { L: 2.6, U: .85, St: .3, sweep: .2, bank: .5, bankMax: .45, ease: .6 };
SP.hammer = { spec: HAM,
  build(k) {
    const L = HAM.L, a = anatomy(L, [[0, .020, .010, -.010, 2.2], [.025, .034, .014, -.016, 2.3], [.06, .046, .024, -.026, 2.3], [.12, .056, .046, -.042, 2.2], [.22, .064, .070, -.058], [.32, .064, .080, -.064], [.43, .056, .070, -.058], [.55, .040, .050, -.043], [.66, .026, .033, -.030], [.75, .017, .023, -.020], [.81, .013, .023, -.017], [.87, .008, .052, .016], [.94, .005, .102, .074], [.985, .002, .142, .130]], k, { to: .985, nose: .05, tail: .02, seg: [52, 18], crowd: 0 });
    // the hammer: a flat wing with a scalloped front edge
    const z = (s) => (.5 - s) * L, h = fin({ id: 9, len: L, at: .03, thick: .030, tip: .75, seg: [n(18, k, 5), n(10, k, 4)], flex: .02, lead: [[0, 0, z(-.004)], [.035 * L, 0, z(.000)], [.075 * L, .0, z(.012)], [.112 * L, 0, z(.030)], [.130 * L, 0, z(.046)]], trail: [[0, 0, z(.075)], [.035 * L, 0, z(.070)], [.075 * L, 0, z(.058)], [.112 * L, 0, z(.062)], [.131 * L, 0, z(.066)]] }); a.P.push(h, mirror(h));
    a.P.push(veil(L, { id: 1, seg: [n(6, k, 2), n(14, k, 5)], thick: .008, base: [[.012, .795], [.030, .845], [.066, .895], [.103, .945], [.138, .985]], top: [[-.090, .895], [-.028, .870], [.028, .918], [.075, .962], [.078, .985], [.148, 1.0]] }));
    a.P.push(veil(L, { id: 1, seg: [n(2, k, 1), n(8, k, 3)], thick: .008, base: [[.018, .80], [.050, .86], [.095, .92], [.136, .985]], top: [[.028, .79], [.075, .855], [.122, .92], [.152, 1.0]] }));
    a.ridge(1, .295, .395, [[0, .004, .01], [.16, .085, .040], [.28, .165, .085], [.36, .168, .102], [.48, .100, .080], [.78, .022, .055], [1, .006, .062]], 2, [8, 13]); a.ridge(1, .665, .70, [[0, .003, .01], [.4, .030, .035], [1, .005, .05]], 2, [3, 4]); a.ridge(-1, .655, .71, [[0, .003, .01], [.35, .042, .045], [1, .005, .05]], 5, [3, 4]);
    for (const [y, s, sp, id, w] of [[-.036, .25, 1.05, 3, 1], [-.040, .545, .95, 6, .45]]) { const p = place(veil(L, { id, at: s, flex: 1, thick: .010, seg: [n(7, k, 3), n(6, k, 2)], base: [[0, .46], [0, .50], [0, .545]], top: [[-.135 * w, .555], [-.140 * w, .585], [-.120 * w, .60]] }), { rot: [0, 0, sp], move: [.046 * L * (id == 3 ? 1 : .5), y * L, z(s)] }); a.P.push(p, mirror(p)); }
    if (k > .3) { const e = ball({ r: .0095 * L, sub: 1, id: 4, at: [.131 * L, 0, z(.052)], squash: [.7, 1, 1], s: .05 }); a.P.push(e, mirror(e)); } return a.geo();
  },
  mat: (ctx) => coat(ctx, HAM, { pec: [.046, -.036, .25], fold: 0, eye: [0, .052, .0095], iris: [.55, .50, .35], pupil: .45, stiff: .15, lam: .95, mouth: [9, 0, 0], gill: -1 }, /*glsl*/`
    float up=id==9?smoothstep(-.3,.3,n.y):smoothstep(-.020,.012,y+.006*sin(s*20.));vec4 z=noid(M+t.w,2.5,D/LEN);c=mix(vec3(.74,.74,.70),mix(vec3(.17,.17,.155),vec3(.27,.26,.23),z.r),up);gl=.42;
    if(id==0){for(int i=0;i<5;i++)c*=1.-.6*line(s-.185-.014*float(i)-.02*(y+.02),.0014)*step(abs(y+.002),.028);}
    if(id==3||id==1||id==5){c=mix(c,vec3(.03),smoothstep(.86,.97,q.w)*(id==1?.5:.8));if(id==3)c=mix(c,vec3(.7),.0);}`) };

// ---- whale shark: the largest fish. Every one has its own pattern of pale spots between pale bars
const WS = { L: 8.5, U: .95, St: .28, sweep: .16, bank: .5, bankMax: .3, ease: 1.2 };
SP.whaleshark = { spec: WS,
  build(k) {
    const L = WS.L, a = anatomy(L, [[0, .058, .012, -.014, 3.2], [.012, .074, .022, -.026, 3], [.05, .088, .036, -.042, 2.7], [.10, .095, .050, -.056, 2.4], [.18, .100, .070, -.070, 2.2], [.28, .100, .088, -.078], [.40, .088, .086, -.070], [.52, .066, .068, -.054], [.64, .044, .046, -.036], [.74, .028, .030, -.024], [.80, .020, .026, -.020], [.86, .013, .056, .006], [.93, .007, .110, .072], [.985, .003, .152, .138]], k, { to: .985, nose: .015, tail: .02, seg: [72, 40], crowd: 0,
      disp: (s, A) => { const u = Math.sin(A), lim = smooth(.10, .2, s) * (1 - smooth(.72, .84, s)); let d = 0; for (const h of [.42, .68, .93]) d += Math.exp(-(((u - h) / .035) ** 2)) * .05; return (d * lim - (u > -.12 && u < .02 && s < .02 ? .10 : 0)); } });
    a.P.push(veil(L, { id: 1, seg: [n(9, k, 3), n(18, k, 6)], thick: .012, base: [[.016, .78], [.036, .84], [.074, .895], [.112, .945], [.146, .985]], top: [[-.125, .915], [-.050, .872], [.020, .905], [.080, .955], [.120, .985], [.160, 1.0]] }), veil(L, { id: 1, seg: [n(3, k, 1), n(10, k, 3)], thick: .012, base: [[.022, .785], [.056, .85], [.105, .92], [.146, .985]], top: [[.036, .78], [.090, .85], [.150, .925], [.178, 1.0]] }));
    a.ridge(1, .44, .53, [[0, .004, .01], [.2, .046, .035], [.36, .084, .060], [.5, .070, .062], [.8, .022, .05], [1, .006, .055]], 2, [8, 12]); a.ridge(1, .66, .70, [[0, .003, .01], [.4, .030, .03], [1, .005, .04]], 2, [4, 5]); a.ridge(-1, .66, .70, [[0, .003, .01], [.4, .030, .03], [1, .005, .04]], 5, [4, 5]);
    for (const [x, y, s, sp, id, w] of [[.082, -.045, .255, .95, 3, 1], [.044, -.045, .54, .85, 6, .4]]) { const p = place(veil(L, { id, at: s, flex: 1, thick: .014, seg: [n(12, k, 4), n(9, k, 3)], base: [[0, .44], [0, .50], [0, .56]], top: [[-.165 * w, .565], [-.172 * w, .595], [-.150 * w, .61]] }), { rot: [0, 0, sp], move: [x * L, y * L, (.5 - s) * L] }); a.P.push(p, mirror(p)); }
    a.eye(.0860, -.004, .040, .0055, .6);
    // five gill slits stand as folds; remoras under the belly
    if (k > .3) for (const [x, y, s, l] of [[.03, -.088, .36, .55], [-.05, -.080, .42, .45], [.012, -.085, .31, .38]]) a.P.push(place(loft({ len: l, id: 8, seg: [n(16, k, 6), n(10, k, 5)], keys: [[0, .035 * l, .018 * l, -.02 * l], [.12, .062 * l, .035 * l, -.045 * l], [.35, .058 * l, .040 * l, -.060 * l], [.7, .026 * l, .026 * l, -.032 * l], [.88, .008 * l, .015 * l, -.015 * l], [.95, .004 * l, .045 * l, -.045 * l], [1, .002 * l, .050 * l, -.050 * l]] }), { move: [x * L, y * L, (.5 - s) * L] })); return a.geo();
  },
  mat: (ctx) => coat(ctx, WS, { pec: [.082, -.045, .255], fold: 0, eye: [-.004, .040, .0055], iris: [.10, .10, .10], pupil: .6, stiff: .12, lam: 1.05, mouth: [9, 0, 0], gill: -1 }, /*glsl*/`
    vec4 z=noid(M+t.w,1.3,D/LEN),z2=noid(M,7.,D/LEN);float up=smoothstep(-.046,-.026,y);if(id==1||id==2||id==5)up=1.;if(id==3||id==6)up=smoothstep(-.2,.2,nrm(N).y);
    vec3 dark=mix(vec3(.050,.068,.080),vec3(.10,.125,.140),z.r);float w=atan(M.x,y+.02);
    vec2 u=id==0?vec2(s*34.,w*4.4):vec2(M.z*34.,(y+M.x)*34.);float bar=0.,row=0.;
    if(id==0){float hs=smoothstep(.20,.12,s);u*=mix(1.,1.9,hs);float f=fract(u.x)-.5;row=1.-smoothstep(.05,.10,abs(f));vec2 g=vec2(u.x+.5,u.y);vec2 e=fract(g)-.5+(h31(dot(floor(g),vec2(1.,37.))+3.).xy-.5)*.28;float sp=1.-smoothstep(.15,.21,length(e*vec2(1.,.95)));c=mix(dark,vec3(.70,.74,.70),max(sp*.95,row*.42*(1.-hs))*(.65+.35*z.g));}
    else{vec2 e=fract(u)-.5+(h31(dot(floor(u),vec2(1.,37.))+3.).xy-.5)*.4;c=mix(dark,vec3(.66,.70,.67),(1.-smoothstep(.16,.24,length(e)))*.85);}
    c=mix(vec3(.72,.74,.72),c,up);c*=.86+.28*z2.g;gl=.35;
    if(id==0){for(int i=0;i<5;i++){float g=line(s-.175-.015*float(i)-.015*y,.0022)*step(-.040,y)*step(y,.035);c*=1.-.75*g;}c=mix(c,vec3(.008,.010,.012),line(y+.004,.0045)*smoothstep(.030,.012,s));}
    if(id==8){c=mix(vec3(.10,.115,.13),vec3(.34,.36,.37),z2.r);}`) };

// ---- ocean sunfish, tilted on its side near the light, with its two tall fins that beat together
const MOLA = { L: 1.9, U: .28, St: .3, sweep: .1, bank: .2, ease: 1.2 };
SP.mola = { spec: MOLA, hz: () => .42,
  build(k) {
    const L = MOLA.L, a = anatomy(L, [[0, .030, .030, -.030], [.04, .060, .110, -.110], [.12, .092, .220, -.215], [.26, .115, .318, -.310], [.42, .112, .345, -.340], [.58, .086, .320, -.315], [.72, .054, .270, -.268], [.82, .030, .245, -.243], [.875, .016, .240, -.238]], k, { to: .875, nose: .05, tail: .03, seg: [40, 30], gill: 0 });
    a.P.push(veil(L, { id: 1, seg: [n(5, k, 2), n(24, k, 8)], thick: .03, base: [[.235, .855], [.10, .865], [0, .868], [-.10, .865], [-.235, .855]], top: (c, r) => { r[0] = (.5 - c) * .50; r[1] = .985 + .014 * Math.cos(c * TAU * 6) - .10 * (2 * c - 1) ** 2; return r; } }));
    a.P.push(veil(L, { id: 2, seg: [n(16, k, 5), n(8, k, 3)], thick: .05, base: [[.26, .62], [.25, .74], [.22, .845]], top: [[.80, .90], [.815, .945], [.78, .985]] }), veil(L, { id: 5, seg: [n(16, k, 5), n(8, k, 3)], thick: .05, base: [[-.26, .62], [-.25, .74], [-.22, .845]], top: [[-.78, .90], [-.795, .945], [-.76, .985]] }));
    a.pair(3, [.108, -.02, .33], [[.05, 0], [0, -.01], [-.05, 0]], [[.05, .10], [0, .13], [-.05, .09]], [4, 6], .8, -.2); a.eye(.082, .045, .115, .020, .6); return a.geo();
  },
  mat: (ctx) => coat(ctx, MOLA, { pec: [.108, -.02, .33], eye: [.045, .115, .020], iris: [.30, .28, .22], pupil: .6, mouth: [.004, .022, 0], gill: -1, stiff: 0, row: .02,
    move: 'if(id==2||id==5){float a=.62*sin(uTime*2.6+iD.w*9.-q.w*1.1)*q.w;p.x+=a*LEN*.55*q.w;p.y-=sign(p.y)*abs(a)*LEN*.10*q.w;}if(id==1)p.x+=LEN*.035*q.w*sin(uTime*2.6+iD.w*9.+q.y*3.);' }, /*glsl*/`
    vec4 z=noid(M+t.w,2.2,D/LEN),z2=noid(M*1.3+t.w,9.,D/LEN);float b=smoothstep(-.16,.22,y+(z.r-.5)*.3);c=mix(vec3(.62,.64,.64),vec3(.20,.22,.24),b*.8);c=mix(c,vec3(.80,.82,.80),smoothstep(.62,.72,z.b)*.55);c*=.82+.36*z2.g;gMir=.10;gl=.5;if(id!=0){c*=.62;tl=.15;}if(id==0)c=mix(c,c*.6,line(length(vec2(s-.268,y-.03))-.012,.004));`) };

// ---- eagle ray and devil ray: a flat diamond whose wings beat, a head, a whip of a tail
function rayBody(k, { L, wing, head, tail, thick = 1 }) { // wing = rows [distance from the midline, front z, rear z, thickness above, below]
  const W = curve(wing), B = wing[wing.length - 1][0], ns = n(56, k, 16) & ~1, nc = n(14, k, 6), o = [], P = [];
  P.push(sheet(ns, nc * 2, true, (u, v, i, j) => { const a = u * 2 - 1, A = Math.abs(a), X = B * (.55 * A + .45 * A * A), up = j <= nc, w = up ? j / nc : 2 - j / nc, sg = up ? 1 : -1; W(X, o); const c = .5 - .5 * Math.cos(Math.PI * w), th = Math.min(1.02, Math.sqrt(c) * 1.6 * (1 - c) ** .85 * (1 + .5 * c)); return [Math.sign(a) * X, sg * (sg > 0 ? o[2] : o[3]) * th * thick, o[0] + (o[1] - o[0]) * c, cl(.5 - (o[0] + (o[1] - o[0]) * c) / L, 0, 1), sg * (.02 + .98 * c), X / B]; }, 0));
  P.push(...head(k)); const [z0, len, r] = tail; P.push(tube({ pts: [[0, .01, z0, r], [0, .01, z0 - len * .3, r * .5], [0, 0, z0 - len * .7, r * .28], [0, 0, z0 - len, r * .12]], seg: [n(28, k, 8), n(6, k, 3)], id: 1 })); return P;
}
const RAY_V = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){
  vec3 p=position,n=normal;q=part;t=iD;int id=partId(part);M=p;float x=abs(p.x),w=x/HALF,ph=iC.x-1.15*w-.8*(.5-p.z/LEN)+.5,g=ph-.22*sin(ph),f=pow(w+1e-4,1.7),df=1.7*f/(w+1e-3),A=AMP*iC.y;
  float h=A*(f*sin(g)-.05*sin(g+.4))+.07*HALF*w*w,hw=A*(df*sin(g)-1.15*f*cos(g))+.14*HALF*w,hz=A*.8/LEN*f*cos(g);
  if(id==1){float v=part.x;h=.05*LEN*v*v*sin(iC.x-2.4*v-1.);hw=hz=0.;p.x+=.05*LEN*v*v*sin(uTime*.6+iD.w*30.-3.*v);}else if(id>1){h=-A*.05*sin(g+.4);hw=hz=0.;}
  float sx=hw/HALF*sign(p.x);n=nrm(vec3(n.x-sx*n.y,n.y,n.z-hz*n.y));p.y+=h;p.x-=sign(p.x)*.42*h*h/(x+.3*HALF);
  vec2 a=p.yz,b=n.yz;swimBend(a,b,p.z,LEN,iC.w);p.yz=a;n.yz=b;a=p.xz;b=n.xz;swimBend(a,b,p.z,LEN,iC.z*.6);p.xz=a;n.xz=b;P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const RAY_F = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),g=.5,tl=.25*smoothstep(.5,1.,q.w);vec4 a=noid(M+t.w*3.,.9,D),b=noid(M+t.w*5.,4.,D);float top=id==0?smoothstep(-.012,.012,q.y):smoothstep(-.02,.012,M.y);if(id==1)top=1.;
  SKIN
  c*=.86+.28*b.g;float nv=1.-sat(dot(n,V)),ov=smoothstep(.35,.9,-V.y);c*=1.-.35*ov*(1.-top);gRim=1.25;gCau=1.3;o=vec4(shade(c*t.rgb,P,n,V,g,tl,wUp*(.20*nv*nv*smoothstep(-.1,.8,n.y)+.6*ov*sq(sq(nv)))),1);}`;
const ray = (name, spec, model, skin) => { SP[name] = { spec, hz: spec.hz, build: (k) => merge(rayBody(k, model)), mat: (ctx) => ctx.mat({ swarm: true, vs: RAY_V, fs: RAY_F.replace('SKIN', skin), defs: `#define LEN ${model.L.toFixed(3)}\n#define HALF ${model.wing[model.wing.length - 1][0].toFixed(3)}\n#define AMP ${spec.amp.toFixed(3)}` }) }; };
ray('eagleray', { L: 1.15, U: 1.0, amp: .34, bank: .5, bankMax: .6, ease: .35, hz: (u) => .28 + .16 * u }, { L: 1.15, tail: [-.50, 2.6, .022],
  wing: [[0, .44, -.52, .125, .095], [.10, .46, -.50, .120, .090], [.20, .36, -.42, .092, .070], [.32, .285, -.30, .060, .044], [.50, .19, -.21, .035, .025], [.70, .02, -.20, .018, .013], [.86, -.16, -.27, .008, .006], [.95, -.30, -.33, .002, .002]],
  head: (k) => { const h = loft({ len: .42, id: 2, seg: [n(20, k, 7), n(16, k, 7)], nose: .08, tail: .05, keys: [[0, .030, .000, -.022, 2.4], [.15, .060, .030, -.034, 2.4], [.35, .085, .078, -.050], [.6, .110, .105, -.070], [.85, .120, .110, -.080], [1, .10, .09, -.07]] }); for (let v = 0; v < h.p.length; v += 3) h.p[v + 2] += .44; for (let v = 0; v < h.q.length; v += 4) h.q[v] = .1; const e = ball({ r: .018, sub: 1, id: 5, at: [.098, .012, .46], s: .1 }), pl = []; for (const s of [1, -1]) pl.push(place(veil(1.15, { id: 4, at: .9, flex: 0, seg: [3, 4], thick: .01, base: [[0, .0], [0, .09]], top: [[-.01, .05], [-.01, .14]] }), { rot: [0, 0, s * 1.2], move: [s * .05, 0, -.98 + .57] })); return [h, e, mirror(e), ...pl]; } },
  /*glsl*/`{vec3 dark=mix(vec3(.030,.036,.050),vec3(.075,.080,.095),a.r),pale=mix(vec3(.74,.75,.74),vec3(.86),b.r);vec2 u=M.xz*vec2(11.5,11.5)+vec2(.5*mod(floor(M.z*11.5),2.),0.);vec3 h=h31(dot(floor(u),vec2(1.,61.))+t.w*17.);vec2 e=fract(u)-.5+(h.xy-.5)*.42;float r=length(e),w=.14+.12*h.z,ring=1.-smoothstep(.05,.09,abs(r-w*1.25)),dot1=1.-smoothstep(w,w+.05,r),far1=smoothstep(.30,-.1,M.z);
  c=mix(pale,mix(dark,vec3(.80,.82,.80),mix(dot1,ring,far1*step(.45,h.z))*smoothstep(.98,.80,q.w)*(id==1||id==5?0.:1.)*(1.-smoothstep(.10,.30,px*11.5)*.6)),top);if(id==2)c=mix(c,vec3(.45,.42,.38),smoothstep(.60,.72,M.z)*.6);if(id==5){c=vec3(.01);g=1.2;}if(id==1)c=vec3(.02);
  if(id==0){float e2=0.;for(int i=0;i<5;i++){float d=abs(M.z-.20+.055*float(i));e2=max(e2,(1.-smoothstep(.003,.009,d))*step(.07,abs(M.x))*step(abs(M.x),.15));}c=mix(c,vec3(.10),e2*(1.-top)*.8);}}`);
ray('mobula', { L: 1.05, U: 1.15, amp: .42, bank: .6, bankMax: .7, ease: .3, hz: (u) => .35 + .22 * u }, { L: 1.05, tail: [-.42, .95, .015],
  wing: [[0, .40, -.44, .085, .066], [.14, .41, -.42, .080, .062], [.24, .36, -.33, .058, .044], [.42, .29, -.22, .034, .026], [.66, .12, -.19, .018, .013], [.88, -.10, -.27, .007, .005], [1.02, -.33, -.37, .002, .001]],
  head: (k) => { const h = fin({ id: 2, len: 1.05, at: .1, thick: .012, tip: .5, seg: [n(8, k, 3), n(5, k, 2)], flex: 0, lead: [[.155, .03, .34], [.160, .035, .44], [.150, .02, .54]], trail: [[.155, -.03, .33], [.160, -.035, .43], [.150, -.02, .545]] }), e = ball({ r: .015, sub: 1, id: 5, at: [.188, .004, .37], s: .1 }); return [h, mirror(h), e, mirror(e)]; } },
  /*glsl*/`{vec3 dark=mix(vec3(.040,.036,.034),vec3(.085,.075,.066),a.r);float sh=smoothstep(.05,-.02,abs(M.z-.26+.35*abs(M.x))-.05)*smoothstep(.12,.2,abs(M.x))*smoothstep(.62,.4,abs(M.x));c=mix(mix(vec3(.72,.72,.70),vec3(.35),smoothstep(.75,1.,q.w)),mix(dark,vec3(.20,.18,.16),sh*.6),top);if(id==5){c=vec3(.01);g=1.2;}
  if(id==0){float e2=0.;for(int i=0;i<5;i++){float d=abs(M.z-.20+.045*float(i));e2=max(e2,(1.-smoothstep(.002,.007,d))*step(.05,abs(M.x))*step(abs(M.x),.14));}c=mix(c,vec3(.10),e2*(1.-top)*.8);}}`);

// ---- sperm whale: a third of it is head
const SPERM = { L: 11.5, U: 1.2, St: .28, sweep: .18, bank: .5, ease: 1.5 };
SP.sperm = { spec: SPERM,
  build(k) {
    const L = SPERM.L, z = (s) => (.5 - s) * L, K = (r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4] || 2, r[5] ?? .5], P = [];
    P.push(loft({ len: L, to: .985, seg: [n(80, k, 20), n(40, k, 12)], nose: .018, tail: .02, id: 0, keys: [[0, .046, .070, -.022, 2.7], [.02, .060, .080, -.034, 2.8], [.08, .070, .090, -.050, 2.8], [.18, .078, .094, -.064, 2.6], [.28, .084, .094, -.078, 2.4], [.36, .092, .096, -.096, 2.2], [.46, .096, .098, -.100, 2.1], [.56, .086, .092, -.088, 2], [.66, .064, .076, -.064, 1.8], [.76, .040, .056, -.042, 1.6], [.86, .022, .036, -.024, 1.5], [.94, .011, .016, -.012, 1.7], [.985, .004, .005, -.005, 2]].map(K),
      disp: (s, a) => { const u = Math.sin(a), back = smooth(.36, .44, s) * (1 - smooth(.72, .8, s)), top = Math.exp(-(((u - 1) / .12) ** 2)); let d = .045 * back * Math.sin(s * 95 + Math.sin(a * 3 + s * 20) * 1.8) * (.6 + .4 * Math.sin(a * 5)); if (s > .60 && s < .72) d += .26 * top * Math.exp(-(((s - .645) / .018) ** 2)); if (s > .68 && s < .88) d += .10 * top * Math.max(0, Math.sin((s - .68) * 150)); return d; } }));
    P.push(loft({ len: .235 * L, seg: [n(26, k, 8), n(10, k, 5)], nose: .06, tail: .02, id: 7, keys: [[0, .010 * L, .006 * L, -.008 * L], [.3, .013 * L, .008 * L, -.011 * L], [.7, .020 * L, .012 * L, -.014 * L], [1, .040 * L, .02 * L, -.012 * L]] })); { const j = P[1]; for (let v = 0; v < j.p.length; v += 3) { j.p[v + 1] -= .060 * L + .02 * L * (1 - (j.p[v + 2] / (.235 * L) + .5)); j.p[v + 2] += z(.165); } for (let v = 0; v < j.q.length; v += 4) j.q[v] = .05 + .23 * j.q[v]; }
    const fl = fin({ id: 2, len: L, thick: .10, tip: .25, seg: [n(18, k, 6), n(8, k, 3)], flex: 1, lead: [[0, 0, z(.915)], [.045 * L, 0, z(.940)], [.095 * L, 0, z(.970)], [.128 * L, 0, z(.998)]], trail: [[0, 0, z(.982)], [.040 * L, 0, z(1.000)], [.090 * L, 0, z(1.002)], [.127 * L, 0, z(1.003)]] }), pc = fin({ id: 3, len: L, at: .38, thick: .11, tip: .4, seg: [n(12, k, 4), n(7, k, 3)], flex: 1, lead: [[.075 * L, -.060 * L, z(.345)], [.118 * L, -.085 * L, z(.365)], [.142 * L, -.108 * L, z(.405)]], trail: [[.075 * L, -.060 * L, z(.405)], [.108 * L, -.085 * L, z(.425)], [.138 * L, -.108 * L, z(.428)]] }); P.push(fl, mirror(fl), pc, mirror(pc));
    const e = ball({ r: .0045 * L, sub: 1, id: 5, at: [.081 * L, -.050 * L, z(.285)], squash: [.6, 1, 1], s: .285 }); P.push(e, mirror(e)); return merge(P);
  },
  mat: (ctx) => ctx.mat({ swarm: true, vs: /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;void main(){vec3 p=position,n=normal;q=part;t=iD;M=p;swimUp(p,n,part,11.5,iC,CETACEA,1.3,.18);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`, fs: /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
    void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),s=q.x;vec4 a=noid(M+t.w*3.,.30,D),b=noid(M*vec3(1.,1.,.35)+t.w*5.,1.6,D),f=noid(M,6.,D);vec3 c=mix(vec3(.085,.082,.080),vec3(.17,.16,.15),a.r);c=mix(c,vec3(.36,.35,.33),smoothstep(.62,.75,b.b)*.35);
      float ln=1.-smoothstep(.0,.008+px*2.,abs(noid(vec3(M.xy*.5,M.z*.22)+t.w*7.,.9,D).b-.5));c=mix(c,vec3(.42),ln*.35*smoothstep(.4,.6,a.g));if(id==7)c=mix(c,vec3(.62,.60,.56),.75);if(id==0)c=mix(c,vec3(.55,.53,.5),smoothstep(.030,.0,abs(M.y+.052*11.5+.02*11.5*(1.-s/.25)))*step(s,.25)*.5);if(id==5)c=vec3(.01);
      c*=.8+.4*f.g;n=nrm(n+(vec3(b.r,b.b,b.g)-.5)*.30);gRim=1.35;gCau=1.4;o=vec4(shade(c,P,n,V,.5,0.,vec3(0)),1);}` }) };

// ---- moon jellies and their like: a bell that pulses, a fringe, four frilled arms. See-through (blend mix)
SP.jelly = { spec: { L: .32, U: .06, bank: 0, ease: 1.5 }, hz: () => .55,
  build(k) { // Aurelia: a shallow saucer with a scalloped edge, four frilled mouth arms about as long as the bell is wide, a short fringe
    const P = [], bell = revolve({ id: 0, seg: [n(16, k, 6), n(28, k, 10)], prof: [[.001, .080], [.05, .076], [.10, .058], [.140, .026], [.158, -.008], [.150, -.020], [.120, -.004], [.07, .034], [.001, .050]] }); P.push(bell);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4, ca = Math.cos(a), sa = Math.sin(a), lg = .24 + .04 * Math.sin(i * 2.3); P.push(sheet(n(18, k, 6), n(4, k, 2), false, (u, v) => { const x = v * 2 - 1, w = x * (.012 + .026 * Math.sin(Math.min(1, u * 2.2) * 1.57)) * (1 - .8 * u), hem = Math.abs(x), rr = .022 + .040 * Math.sin(u * 2.6) + hem * .013 * Math.sin(u * 46 + x * 1.7 + i) * (1 - .6 * u) + .012 * (1 - hem), tw = .7 * u * Math.sin(i * 1.9 + u * 3); const c = Math.cos(a + tw), s = Math.sin(a + tw); return [c * rr - s * w, .036 - u * lg, s * rr + c * w, u, x, u]; }, 1)); }
    const N = n(40, k, 14); for (let i = 0; i < N; i++) { const a = i / N * TAU, c = Math.cos(a), s = Math.sin(a), l = .032 + .034 * Math.abs(Math.sin(i * 2.4)); P.push(sheet(n(8, k, 4), 1, false, (u, v) => [c * .154 - s * (v - .5) * .0022, -.012 - u * l, s * .154 + c * (v - .5) * .0022, u, v, u], 2)); } return merge(P);
  },
  // the bell squeezes in a quarter of the beat, then its elastic jelly opens it again slowly; the edge follows the crown late, flares while it closes and curls under at the end
  mat: (ctx) => ctx.mat({ swarm: true, blend: 'mix', side: 'both', vs: /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
    float beat(float p){p=fract(p);return p<.25?smoothstep(0.,.25,p):1.-smoothstep(.25,.92,p);}
    void main(){vec3 p=position,n=normal;q=part;t=iD;M=p;int id=partId(part);float ph=iC.x/6.2832,r=length(p.xz),e=smoothstep(.02,.16,r),ru=min(r/.158,1.);
      if(id==0){float c=beat(ph-.10*ru*ru),dc=beat(ph-.10*ru*ru+.03)-beat(ph-.10*ru*ru-.03),lob=.5+.5*cos(atan(p.z,p.x)*8.);p.xz*=(1.-.27*c*e)*(1.+.035*(lob-.6)*smoothstep(.75,1.,ru));p.y+=.018*c*(1.-ru)-.046*c*ru*ru+.10*dc*smoothstep(.7,1.,ru)*.35;n=nrm(vec3(n.x*(1.+.5*c),n.y,n.z*(1.+.5*c)));}
      else{float u=part.x,c=beat(ph-.10-u*.30);p.xz*=1.-(id==2?.29:.10)*c*(1.-.4*u);
        p.xz+=vec2(sin(uTime*.6+iD.w*30.-u*3.),cos(uTime*.47+iD.w*50.-u*2.6))*.045*u*u;p.y+=(id==2?-.046*beat(ph-.10):.012*c)*(1.-u)+.020*c*u;if(id==1)p.xz+=normalize(p.xz+1e-5)*.006*sin(u*24.-uTime*1.6+iD.w*20.)*u;}
      // the model's crown points along +y; the crowd steers noses, so nose = crown
      p=vec3(p.x,-p.z,p.y);n=vec3(n.x,-n.z,n.y);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`,
    fs: /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
    void main(){int id=partId(q);vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);float D=distance(P,uC.xyz),nv=sat(dot(n,V)),rim=1.-nv,a;vec3 c;float r=length(M.xz),an=atan(M.z,M.x),px=pix(D);
      vec3 L=wUp*1.1+waterLight(-V)*.55+sunAt(P)*(.22+.75*pow(sat(dot(-V,wL)),3.));
      if(id==0){ // clear jelly, whitish where one looks along it; fine canals that fork towards the edge; four horseshoes open to the middle
        float w1=abs(sin(an*8.)),fk=abs(sin(an*16.+1.57)),w=.10+px*8./max(r,.02),rib=smoothstep(w*1.6,0.,w1)*smoothstep(.055,.08,r)+smoothstep(w*2.,0.,fk)*smoothstep(.095,.115,r)*.7,g=0.;
        for(int i=0;i<4;i++){float w=float(i)*1.5708+.4;vec2 d=vec2(cos(w),sin(w)),k=M.xz-d*.047;float l=length(k),open=smoothstep(-.80,-.35,dot(k/max(l,1e-4),d))*step(.68,q.x);g=max(g,(1.-smoothstep(.0045,.0095+px,abs(l-.024)))*open);}
        float z=noid(vec3(M.xz,t.w),24.,D).r,hem=smoothstep(.146,.157,r);
        a=.022+.045*z+.52*rim*rim*rim+.12*rib+.24*hem+.85*g;c=mix(t.rgb*(.85+.3*z),vec3(.88,.46,.80)*(.75+.5*z),g*.85);c=mix(c,vec3(1.),.4*rib+.4*hem);}
      else if(id==1){float h=abs(q.y),fr=.5+.5*sin(q.x*46.+q.y*1.7);a=(.16+.30*h*h+.22*exp(-q.y*q.y*18.)+.12*fr*h)*(1.-.65*q.x);c=mix(vec3(1.),t.rgb,.55)*(.78+.34*fr);}else{a=.34*(1.-q.x*.8)*min(1.,.0022/max(px,1e-5));c=vec3(.95);}
      a=min(a,.92);vec3 H=haze(c*L*1.0,P);o=vec4(H*a,a);}` }) };

// ---- pilot fish: banded, a hand long, they ride the bow wave of big animals
fish('pilot', { L: .30, U: 1.0, St: .3, sweep: .18, bank: .25, ease: .2 },
  [[0, .012, .004, -.016], [.05, .032, .038, -.040], [.14, .054, .080, -.076], [.30, .064, .108, -.104], [.46, .056, .100, -.096], [.62, .036, .068, -.064], [.75, .017, .032, -.032], [.85, .011, .020, -.020]], {
    opt: { gill: .22 }, tail: [.14, .91],
    parts(a) { a.ridge(1, .38, .78, [[0, .006, .01], [.12, .060, .03], [.4, .036, .04], [1, .008, .03]], 2, [3, 8]); a.ridge(-1, .54, .78, [[0, .006, .01], [.15, .050, .03], [.5, .030, .04], [1, .008, .03]], 5, [2, 6]); a.tail([[.022, .84], [0, .845], [-.022, .84]], [[.145, 1.0], [.08, .95], [0, .905], [-.08, .95], [-.145, 1.0]], [4, 10]); a.pair(3, [.054, -.02, .26], [[.018, 0], [-.014, .002]], [[.01, .13], [-.03, .10]], [3, 4], .5, .2); a.eye(.036, .020, .085, .018, .5); },
    look: { pec: [.054, -.02, .26], eye: [.020, .085, .018], iris: [.7, .6, .35], pupil: .5, mouth: [-.008, .035, -.2], gill: .215 },
    skin: 'float b=smoothstep(.16,.30,abs(fract(s*7.2+.12)-.5)),k=step(.14,s)*step(s,.88);c=mix(mix(vec3(.62,.70,.76),vec3(.80,.84,.84),smoothstep(0.,-.08,y)),vec3(.025,.035,.07),(1.-b)*k);c=mix(c,vec3(.05,.08,.16),smoothstep(.06,.10,y)*.7);gMir=.25*b;gl=.7;if(id==0)c*=scales(vec2(s,y),60.,.12);else{c*=rays(80.);tl=.4;gMir=0.;if(id==1)c=mix(c,vec3(.85),smoothstep(.92,.98,q.w));}',
    hue: 'gl=.6;float b=smoothstep(.16,.30,abs(fract(s*7.2+.12)-.5));return mix(vec3(.03,.04,.08),vec3(.66,.72,.76),b);' });

// ---- orca: the largest dolphin, 6 m; the bull's back fin stands 1.5 m high (field guides, rounded)
const ORCA = { L: 6.2, U: 2.6, St: .28, sweep: .19, bank: .5, bankMax: .5, ease: .8 };
SP.orca = { spec: ORCA,
  build(k) {
    const L = ORCA.L, z = (s) => (.5 - s) * L, P = [];
    P.push(loft({ len: L, to: .985, seg: [n(70, k, 20), n(34, k, 12)], nose: .03, tail: .02, id: 0, keys: [[0, .020, .012, -.026, 2.2], [.03, .040, .028, -.044, 2.2], [.09, .066, .062, -.064], [.17, .088, .088, -.080], [.28, .102, .104, -.098], [.42, .104, .106, -.104], [.56, .086, .092, -.088], [.70, .056, .068, -.058, 1.8], [.82, .026, .044, -.032, 1.6], [.92, .010, .020, -.014, 1.7], [.985, .004, .005, -.005]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4] || 2]) }));
    P.push(fin({ id: 1, len: L, at: .45, thick: .10, tip: .3, seg: [n(14, k, 5), n(8, k, 3)], flex: 1, lead: [[0, .090 * L, z(.37)], [0, .15 * L, z(.415)], [0, .225 * L, z(.465)]], trail: [[0, .088 * L, z(.51)], [0, .15 * L, z(.500)], [0, .222 * L, z(.495)]] }));
    const fl = fin({ id: 2, len: L, thick: .07, tip: .25, seg: [n(14, k, 5), n(8, k, 3)], flex: 1, lead: [[0, 0, z(.895)], [.05 * L, 0, z(.925)], [.10 * L, 0, z(.960)], [.128 * L, 0, z(.995)]], trail: [[0, 0, z(.965)], [.04 * L, 0, z(.990)], [.09 * L, 0, z(.997)], [.127 * L, 0, z(1.003)]] }), pc = fin({ id: 3, len: L, at: .26, thick: .10, tip: .5, seg: [n(12, k, 4), n(8, k, 3)], flex: 1, lead: [[.075 * L, -.052 * L, z(.205)], [.125 * L, -.085 * L, z(.215)], [.165 * L, -.115 * L, z(.260)]], trail: [[.075 * L, -.052 * L, z(.285)], [.120 * L, -.085 * L, z(.320)], [.160 * L, -.115 * L, z(.312)]] }); P.push(fl, mirror(fl), pc, mirror(pc));
    const e = ball({ r: .005 * L, sub: 1, id: 5, at: [.062 * L, -.006 * L, z(.098)], squash: [.6, 1, 1], s: .1 }); P.push(e, mirror(e)); return merge(P);
  },
  mat: (ctx) => ctx.mat({ swarm: true, vs: /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;void main(){vec3 p=position,n=normal;q=part;t=iD;M=p;swimUp(p,n,part,6.2,iC,CETACEA,1.2,.19);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`, fs: /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
    void main(){vec3 V=nrm(eyeP()-P),n=nrm(N);int id=partId(q);float D=distance(P,uC.xyz),s=.5-M.z/6.2,y=M.y/6.2,x=abs(M.x)/6.2;vec4 a=noid(M+t.w*5.,.8,D);vec3 blk=vec3(.010,.012,.016),wh=vec3(.86,.87,.86),c=blk;float e=.004+pix(D)/6.2;
      if(id==0){float lim=-.050-.012*sin(s*20.)+.030*smoothstep(.12,.0,s);float w=smoothstep(lim+e,lim-e,y)*step(s,.86);
        // the flank patch that sweeps up and back, the patch above and behind the eye, the grey saddle behind the fin
        vec2 p=vec2(s-.665,(y+.030-.55*(s-.62))*2.6);w=max(w,smoothstep(.075+e,.075-e,length(p*vec2(1.,1.)))*step(.58,s)*step(x,.2));vec2 r=vec2((s-.142)*.52,y-.030);w=max(w,smoothstep(.0135+e,.0135-e,length(r)));c=mix(blk,wh,w);c=mix(c,vec3(.24,.26,.29),smoothstep(.040,.018,length(vec2((s-.555)*.55,y-.090+(a.r-.5)*.02)))*.8);}
      if(id==2)c=M.y<0.?wh*.9:blk;if(id==2)c=mix(c,blk,step(0.,n.y));if(id==5)c=vec3(.004);
      gRim=1.4;gCau=1.4;o=vec4(shade(c,P,n,V,.72,0.,vec3(0)),1);}` }) };

// ---- northern gannet under water: wings folded half back as it plunges, a white dart with black tips
SP.gannet = { spec: { L: .92, U: 6, St: .3, sweep: .1, bank: .2, ease: .12 }, hz: (u) => (u > 3 ? .01 : 1.6),
  build(k) { const L = .92, z = (s) => (.5 - s) * L, P = [loft({ len: L, id: 0, seg: [n(44, k, 14), n(18, k, 8)], nose: .01, tail: .05, keys: [[0, .001, .001, -.001], [.06, .010, .009, -.010], [.115, .018, .018, -.016], [.16, .034, .036, -.030], [.24, .036, .038, -.034], [.34, .046, .046, -.046], [.48, .070, .062, -.070], [.62, .068, .058, -.066], [.78, .040, .036, -.036], [.90, .022, .014, -.012], [1, .010, .004, -.004]].map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L]) })];
    const w = fin({ id: 1, len: L, at: .5, thick: .022, tip: .3, seg: [n(20, k, 7), n(6, k, 3)], flex: 1, lead: [[.05 * L, .03 * L, z(.36)], [.24 * L, .05 * L, z(.40)], [.30 * L, .04 * L, z(.55)], [.33 * L, .02 * L, z(1.02)]], trail: [[.05 * L, .02 * L, z(.62)], [.17 * L, .04 * L, z(.68)], [.24 * L, .035 * L, z(.80)], [.325 * L, .02 * L, z(1.03)]] }); P.push(w, mirror(w)); const e = ball({ r: .006 * L, sub: 1, id: 5, at: [.028 * L, .010 * L, z(.155)] }); P.push(e, mirror(e)); return merge(P); },
  mat: (ctx) => ctx.mat({ swarm: true, side: 'both', vs: /*glsl*/`out vec3 P,N,M;out vec4 q;void main(){vec3 p=position,n=normal;q=part;M=p;if(partId(part)==1){float a=iC.y*.9*sin(iC.x)*part.w;hinge(p,n,vec3(sign(p.x)*.05,.02,.1),vec3(0,0,1),sign(p.x)*a);}P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`,
    fs: /*glsl*/`in vec3 P,N,M;in vec4 q;void main(){vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);int id=partId(q);float D=distance(P,uC.xyz),s=.5-M.z/.92;vec4 a=noid(M*vec3(3.,3.,1.),9.,D);vec3 c=vec3(.86)*(.86+.2*a.r);if(id==0){c=mix(c,vec3(.90,.66,.30),smoothstep(.30,.20,s)*step(.115,s)*.75);if(s<.115)c=vec3(.50,.58,.62);}if(id==1)c=mix(c,vec3(.025),smoothstep(.60,.70,q.w));if(id==5)c=vec3(.01);o=vec4(shade(c,P,n,V,.35,.1,vec3(0)),1);}` }) };
