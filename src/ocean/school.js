// Fish of the dives: reef fish and a blacktip shark (0), a sardine bait ball hunted by sailfish (1), lanternfish on their way up (2).
//
// What it reads from ctx, all optional: ctx.anemones (flat x,y,z,r or a list; else those of reef.js), ctx.predators and ctx.whales (flat x,y,z,r per animal, r = its
// radius, r <= 0 = absent; they may move), ctx.solids, ctx.ground. It writes ctx.baitBall = Float32Array [x,y,z,radius] in dive 1.
// ctx.schoolFocus = 'clown' | 'tang' | 'butterfly' | 'idol' | 'parrot' | 'anthias' | 'shark' | 'sardine' | 'sailfish' | 'lantern' picks the viewer's focus.
//
// SOURCES (a = article opened, s = read in a search summary only, "estimate" = ours)
//  a Bartashevich et al. 2024, Commun. Biol. 7:1586 (PMC11603345): sardines under attack swim 1.83 m/s, striped marlin 3.35 m/s; prey do best
//    fleeing straight away from the predator but turned 30 degrees towards its rear, which makes the fountain
//  a Domenici et al. 2014 (PMC4043100): sardines 19 cm long, sailfish 1.8 m of which .3 m bill, closing in at 1.17 m/s, sail up while attacking,
//    bill in the school for .28 s, one hunter at a time
//  a Ballerini et al. 2008 (arXiv 0709.1916): each animal minds its nearest 6.5 +- .9 neighbours, whatever their distance
//  a Calovi et al. 2014 (arXiv 1308.2889): neighbours ahead count for more, weight 1 + cos(angle); milling rests on that weighting
//  a Sanchez-Rodriguez et al. 2023 (arXiv 2301.10466): tail sweep .2 L, U = 3.3 sweep f, so St = .30, and U = .7 L f over all sizes
//  a Vicsek and Zafeiris 2012 (arXiv 1010.5017) on Couzin et al. 2002: zones of repulsion, alignment, attraction, blind angle; mill and parallel group
//  s Gerlotto et al. 2006: waves of agitation run through an anchovy school at 7.45 m/s, fish rolling one after another; schools drift at .3 m/s
//  s Bait balls of sardines can be 10 to 20 m across (Wikipedia); ours, 6 to 7 m, is a small one, and that such a school takes in a diver is an estimate
//  s Kaartvedt et al. 2023: glacier lanternfish climb at 3 to 4 cm/s; s MEPS 2008: in steps of .4 to 2 m with rests of 36 to 69 s
//  s Fulton 2007: tangs, parrotfish and wrasses row with the breast fins, body and tail only for bursts; s Webb and Keyes 1982: blacktip about 1 m
import { BufferGeometry, BufferAttribute, InstancedBufferGeometry, Sphere } from 'three';
import { ORD, Movers, Hash, inView } from './core.js';
import { loft, ball, mirror, merge, place, curve, path, sheet, n } from './mesh.js';
import { anemones as HOSTS } from './reef.js';

const SARDINE = {
  L: .19, St: .30, sweep: .2, // Domenici 2014; Sanchez-Rodriguez 2023
  calm: .85,                  // m/s unhurried milling, 4.5 L/s (estimate)
  wary: 1.17,                 // with hunters close by (Domenici 2014)
  flee: 1.83,                 // under attack (Bartashevich 2024)
  turn: 3.2, dart: 11,        // rad/s cruising and escaping (estimates)
  near: .17, far: .42,        // zones: keep apart below, close up beyond, line up between (about .9 and 2.2 L, estimates)
  most: 7, blind: -.82,       // neighbours minded (Ballerini 2008); cosine of the blind cone behind, 35 degrees each side (estimate)
  wave: 7.45, angle: .5236 }; // Gerlotto 2006; 30 degrees (Bartashevich 2024)
const SAILFISH = { L: 1.85, U: 1.17, St: .30, sweep: .2, turn: 1.7, acc: 3.2, bank: .5, bankMax: 1.1, pitchMax: .7, ease: .22, attack: 3.35 }; // Domenici 2014; attack speed as measured for marlin
const CLOWN = { L: .085, U: .13, St: .30, sweep: .24, turn: 5, acc: .9, bank: .12, bankMax: .5, pitchMax: .8, ease: .11 }; // sizes and speeds of the reef fish are estimates
const TANG = { L: .22, U: .36, St: .30, sweep: .2, turn: 2.2, acc: .6, bank: .22, bankMax: .6, pitchMax: .6, ease: .2 };
const BUTTER = { L: .17, U: .24, St: .30, sweep: .2, turn: 2.6, acc: .5, bank: .18, bankMax: .5, pitchMax: .6, ease: .18 };
const IDOL = { L: .19, U: .30, St: .30, sweep: .2, turn: 2.2, acc: .5, bank: .2, bankMax: .5, pitchMax: .5, ease: .2 };
const PARROT = { L: .34, U: .42, St: .30, sweep: .2, turn: 1.9, acc: .55, bank: .25, bankMax: .6, pitchMax: .75, ease: .22 };
const ANTHIAS = { L: .095, U: .14, St: .30, sweep: .22, turn: 4, acc: .8, bank: .15, bankMax: .5, pitchMax: .7, ease: .13 };
const SHARK = { L: 1.35, U: .72, St: .30, sweep: .2, turn: .55, acc: .25, bank: .7, bankMax: .5, pitchMax: .3, ease: .6 };
const LANTERN = { L: .090, U: .045, St: .30, sweep: .2, turn: 1.3, acc: .12, bank: .1, bankMax: .3, pitchMax: 1.0, ease: .35, climb: .035 }; // Kaartvedt 2023

// ---- modelling: a body from key rows and fins that follow its outline. All numbers are fractions of the length L
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
// a thin fin in the plane of the body: base and top edge as lists of [height, s], or functions of 0..1
function veil(L, { base, top, seg, id, flex = 1, at, thick = .006 }) {
  const B = path(base), T = path(top), a = [], b = [];
  const p = sheet(seg[0], seg[1], false, (t, c) => {
    B(c, a); T(c, b); const y = a[0] + (b[0] - a[0]) * t, s = a[1] + (b[1] - a[1]) * t, e = 4 * c * (1 - c);
    return [thick * .5 * L * (1 - t * .85) * Math.min(1, e * 4) + 1e-5 * L, y * L, (.5 - s) * L, at ?? cl(s, 0, 1), c, flex * t];
  }, id);
  const P = p.p, I = p.i; let sx = 0; // outward on the +x side
  for (let k = 0; k < I.length; k += 3) { const u = I[k] * 3, v = I[k + 1] * 3, w = I[k + 2] * 3; sx += (P[v + 1] - P[u + 1]) * (P[w + 2] - P[u + 2]) - (P[v + 2] - P[u + 2]) * (P[w + 1] - P[u + 1]); }
  if (sx < 0) for (let k = 0; k < I.length; k += 3) { const s = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = s; }
  const m = mirror(p), nv = P.length / 3; return { p: P.concat(m.p), q: p.q.concat(m.q), i: I.concat(m.i.map((x) => x + nv)) };
}
// one species: rows = [s, half width, back, belly, squareness, widest height]; returns a part list to add to
function anatomy(L, rows, k, { to = .86, seg = [34, 18], nose = .05, tail = .04, gill = 0, crowd = .15, eye, sub, disp } = {}) {
  const f = curve(rows.map((r) => [r[0], r[1], r[2], r[3]])), P = [], o = [];
  const w = to; P.push(loft({ len: L, to: w, id: 0, seg: [n(seg[0], k, 5), n(seg[1], k, 6)], nose, tail, crowd, keys: rows.map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4] ?? 2, r[5] ?? .5]),
    disp: gill && k > .4 ? (s, a, x, y, z) => { const e = (s - gill - .03 * Math.cos(a * 2)) / .012; return L * (-.0065 * Math.exp(-e * e) + .004 * Math.exp(-((e + 2.2) ** 2) * .5)) * Math.max(0, Math.cos(a) ** 2) + (disp ? disp(s, a, x, y, z) : 0); } : disp }));
  return { P,
    // fin along the back (up = 1) or belly (-1) from s0 to s1; h = rows of [0..1 along the fin, height, sweep back]
    ridge(up, s0, s1, h, id, seg) { const H = curve(h), v = []; P.push(veil(L, { id, seg: [n(seg[0], k, 1), n(seg[1], k, 2)], thick: .007,
      base: (c, r) => { const s = s0 + (s1 - s0) * c; f(s, o); r[0] = up > 0 ? o[1] - .014 : o[2] + .014; r[1] = s; return r; },
      top: (c, r) => { const s = s0 + (s1 - s0) * c; f(s, o); H(c, v); r[0] = up > 0 ? o[1] + v[0] : o[2] - v[0]; r[1] = s + v[1]; return r; } })); },
    // the root of the tail fin grows out of the outline of the body: no step where the scales end
    tail(base, top, seg, flex = 1) { const m = Math.max(...base.map((r) => Math.abs(r[0]))); base = base.map(([y, s]) => { const e = Math.abs(y) / m; s -= .022 * e; f(s, o); return [(y > 0 ? o[1] : -o[2]) * Math.sign(y) * e * .985, s]; }); P.push(veil(L, { id: 1, flex, seg: [n(seg[0], k, 1), n(seg[1], k, 2)], thick: .009, base, top })); },
    // paired fin lying back along the flank, then swung out by splay and turned by roll; at = [x, y, s] of its root
    pair(id, at, base, top, seg, splay, roll = 0, pitch = 0) { if (k < .15) return; // far away nobody sees them
      const p = place(veil(L, { id, at: at[2], flex: 1, seg: [n(seg[0], k, 1), n(seg[1], k, 2)], thick: .006, base: base.map((r) => [r[0], r[1] + .5]), top: top.map((r) => [r[0], r[1] + .5]) }), { rot: [pitch, -splay, roll], move: [at[0] * L, at[1] * L, (.5 - at[2]) * L] });
      P.push(p, mirror(p)); },
    eye(x, y, s, r, squash = .5) { if (k < .15) return; const e = ball({ r: r * L, sub: sub ?? (k > .75 ? 2 : k > .3 ? 1 : 0), id: 4, at: [x * L, y * L, (.5 - s) * L], squash: [squash, 1, 1], s }); P.push(e, mirror(e)); },
    f, geo() { return merge(P); } };
}
const G = {}; // builders, k = detail
G.clown = (k) => {
  const a = anatomy(CLOWN.L, [[0, .022, .016, -.034], [.03, .046, .058, -.064], [.075, .064, .096, -.092], [.14, .083, .134, -.124], [.25, .098, .172, -.158], [.42, .094, .192, -.182], [.58, .072, .162, -.156], [.70, .046, .110, -.108], [.80, .027, .076, -.074], [.86, .014, .072, -.070]], k, { gill: .255, nose: .06 });
  a.ridge(1, .25, .80, [[0, .008, .01], [.08, .050, .02], [.25, .072, .03], [.45, .058, .03], [.56, .060, .03], [.75, .112, .06], [.92, .095, .08], [1, .02, .05]], 2, [4, 18]);
  a.ridge(-1, .57, .80, [[0, .01, .01], [.2, .07, .03], [.6, .098, .06], [.9, .075, .07], [1, .02, .04]], 5, [3, 10]);
  a.tail([[.066, .835], [0, .85], [-.066, .835]], [[.100, .90], [.128, .955], [.085, 1.0], [0, 1.012], [-.085, 1.0], [-.128, .955], [-.100, .90]], [5, 14]);
  a.pair(3, [.080, -.030, .285], [[.05, .0], [0, -.01], [-.05, .0]], [[.10, .10], [.09, .17], [.02, .205], [-.06, .175], [-.10, .09]], [4, 9], .75, -.15);
  a.pair(6, [.035, -.135, .30], [[.02, .0], [-.01, .01]], [[-.02, .16], [-.10, .15], [-.10, .06]], [3, 5], .35, .2);
  a.eye(.062, .040, .105, .030, .55); return a.geo();
};
G.tang = (k) => {
  const a = anatomy(TANG.L, [[0, .013, -.008, -.042], [.035, .027, .040, -.070], [.075, .037, .086, -.096], [.12, .046, .126, -.121], [.26, .058, .190, -.178], [.42, .056, .206, -.194], [.57, .042, .172, -.166], [.70, .024, .098, -.098], [.79, .013, .044, -.044], [.86, .008, .044, -.044]], k, { gill: .22 });
  a.ridge(1, .19, .775, [[0, .006, .01], [.06, .050, .03], [.3, .060, .035], [.8, .066, .05], [.95, .058, .065], [1, .012, .03]], 2, [3, 16]);
  a.ridge(-1, .42, .775, [[0, .006, .01], [.1, .040, .03], [.7, .060, .05], [.93, .055, .065], [1, .012, .03]], 5, [3, 11]);
  a.tail([[.040, .84], [0, .845], [-.040, .84]], [[.150, 1.005], [.10, .985], [.05, .968], [0, .962], [-.05, .968], [-.10, .985], [-.150, 1.005]], [5, 14]);
  a.pair(3, [.050, -.020, .235], [[.028, .0], [0, -.006], [-.028, .0]], [[.050, .13], [.03, .185], [-.015, .17], [-.045, .12], [-.055, .06]], [4, 8], .75, -.25);
  a.pair(6, [.018, -.178, .27], [[.01, 0], [-.01, .01]], [[-.02, .13], [-.045, .12], [-.05, .05]], [3, 4], .2, .15);
  a.eye(.034, .066, .115, .021); return a.geo();
};
G.butterfly = (k) => {
  const a = anatomy(BUTTER.L, [[0, .007, -.018, -.034], [.05, .013, -.002, -.042], [.10, .028, .036, -.064], [.16, .043, .098, -.108], [.27, .056, .196, -.172], [.41, .058, .238, -.214], [.55, .048, .222, -.210], [.67, .031, .150, -.150], [.77, .015, .064, -.066], [.85, .008, .050, -.050]], k, { gill: .25 });
  a.ridge(1, .27, .79, [[0, .008, .01], [.06, .045, .04], [.3, .062, .04], [.6, .070, .05], [.86, .100, .08], [.93, .090, .13], [.97, .075, .07], [1, .015, .02]], 2, [4, 20]);
  a.ridge(-1, .52, .79, [[0, .008, .01], [.15, .060, .03], [.6, .092, .05], [.88, .080, .07], [1, .015, .02]], 5, [4, 12]);
  a.tail([[.046, .83], [0, .835], [-.046, .83]], [[.090, .975], [.06, .99], [0, .994], [-.06, .99], [-.090, .975]], [4, 10]);
  a.pair(3, [.050, -.030, .285], [[.025, .0], [0, -.006], [-.025, .0]], [[.050, .12], [.03, .175], [-.015, .165], [-.045, .11], [-.05, .05]], [4, 8], .7, -.2);
  a.pair(6, [.022, -.195, .32], [[.01, 0], [-.01, .01]], [[-.03, .16], [-.06, .14], [-.05, .05]], [3, 4], .2, .15);
  a.eye(.030, .020, .125, .021); return a.geo();
};
G.idol = (k) => {
  const a = anatomy(IDOL.L, [[0, .007, -.030, -.048], [.05, .012, -.018, -.055], [.10, .021, .006, -.068], [.16, .034, .076, -.100], [.25, .046, .194, -.158], [.38, .050, .252, -.216], [.52, .043, .240, -.220], [.65, .027, .160, -.160], [.75, .013, .066, -.068], [.84, .007, .046, -.046]], k, { gill: .24 });
  // the back fin runs out into a long white streamer, the belly fin into a triangle
  const f = a.f, o = []; const back = (s) => { f(s, o); return o[1] - .014; };
  a.P.push(veil(IDOL.L, { id: 2, seg: [n(9, k, 4), n(8, k, 3)], thick: .007, base: (c, r) => { r[1] = .27 + .47 * c; r[0] = back(r[1]); return r; },
    top: curve([[0, .50, .53], [.1, .485, .56], [.22, .43, .585], [.45, .335, .64], [.75, .24, .74], [1, .085, .79]]) }));
  a.P.push(veil(IDOL.L, { id: 8, seg: [n(16, k, 6), 2], thick: .006, base: [[.492, .522], [.452, .565]], top: [[.33, 1.36], [.329, 1.362]] }));
  { // streamer: bend its line into an arch
    const p = a.P[a.P.length - 1], L = IDOL.L; for (let v = 0; v < p.p.length; v += 3) { const t = p.q[v / 3 * 4 + 3]; p.p[v + 1] += L * .22 * Math.sin(Math.min(1, t) * Math.PI * .85); p.q[v / 3 * 4] = Math.min(1, .5 + t * .5); } }
  a.ridge(-1, .47, .76, [[0, .01, .02], [.12, .140, .07], [.3, .165, .11], [.6, .125, .10], [.9, .075, .06], [1, .015, .02]], 5, [4, 10]);
  a.tail([[.042, .82], [0, .825], [-.042, .82]], [[.115, .985], [.06, .968], [0, .962], [-.06, .968], [-.115, .985]], [4, 10]);
  a.pair(3, [.042, -.035, .265], [[.022, .0], [0, -.006], [-.022, .0]], [[.045, .11], [.03, .15], [-.015, .145], [-.045, .10], [-.05, .05]], [4, 7], .7, -.2);
  a.pair(6, [.018, -.200, .30], [[.01, 0], [-.01, .01]], [[-.05, .17], [-.08, .15], [-.05, .05]], [3, 4], .15, .12);
  a.eye(.028, .044, .165, .020); return a.geo();
};
G.parrot = (k) => {
  const a = anatomy(PARROT.L, [[0, .027, .018, -.032], [.025, .042, .048, -.056], [.06, .054, .073, -.077], [.10, .066, .094, -.094], [.20, .082, .128, -.126], [.33, .087, .148, -.148], [.47, .080, .146, -.148], [.61, .061, .120, -.122], [.73, .040, .086, -.088], [.81, .027, .070, -.070], [.87, .015, .070, -.070]], k, { gill: .235, seg: [40, 20], nose: .04 });
  a.ridge(1, .25, .80, [[0, .008, .01], [.05, .045, .025], [.4, .056, .03], [.85, .062, .045], [.96, .054, .05], [1, .015, .02]], 2, [3, 20]);
  a.ridge(-1, .52, .80, [[0, .008, .01], [.12, .042, .025], [.8, .054, .045], [.95, .048, .05], [1, .012, .02]], 5, [3, 12]);
  a.tail([[.064, .845], [0, .855], [-.064, .845]], [[.128, 1.005], [.08, .985], [.03, .975], [-.03, .975], [-.08, .985], [-.128, 1.005]], [5, 12]);
  a.pair(3, [.078, -.005, .265], [[.034, .0], [0, -.008], [-.034, .0]], [[.060, .17], [.035, .215], [-.02, .185], [-.055, .12], [-.06, .05]], [5, 9], .8, -.35);
  a.pair(6, [.030, -.138, .29], [[.012, 0], [-.012, .01]], [[-.02, .14], [-.05, .13], [-.055, .05]], [3, 4], .25, .15);
  a.eye(.058, .055, .125, .0165); return a.geo();
};
G.anthias = (k) => {
  const a = anatomy(ANTHIAS.L, [[0, .017, .008, -.030], [.03, .034, .042, -.054], [.07, .046, .072, -.076], [.12, .055, .094, -.094], [.24, .063, .122, -.120], [.38, .058, .122, -.120], [.52, .043, .098, -.096], [.64, .027, .062, -.062], [.73, .017, .042, -.042], [.80, .009, .040, -.040]], k, { gill: .225, to: .80, seg: [28, 16] });
  a.ridge(1, .22, .70, [[0, .01, .0], [.07, .055, .015], [.13, .110, .03], [.19, .052, .03], [.5, .050, .03], [.8, .076, .06], [.95, .060, .08], [1, .012, .04]], 2, [3, 16]);
  a.ridge(-1, .48, .69, [[0, .01, .01], [.2, .058, .03], [.6, .078, .06], [.9, .055, .07], [1, .012, .03]], 5, [3, 8]);
  a.tail([[.038, .775], [0, .785], [-.038, .775]], [[.150, 1.0], [.092, .925], [.045, .885], [0, .872], [-.045, .885], [-.092, .925], [-.150, 1.0]], [5, 12]);
  a.pair(3, [.052, -.025, .235], [[.022, .0], [0, -.006], [-.022, .0]], [[.045, .12], [.02, .165], [-.02, .155], [-.05, .10], [-.05, .05]], [3, 6], .65, -.15);
  a.pair(6, [.022, -.112, .24], [[.01, 0], [-.01, .01]], [[-.04, .19], [-.065, .14], [-.05, .05]], [3, 4], .25, .15);
  a.eye(.041, .030, .098, .025); return a.geo();
};
G.sardine = (k) => {
  const a = anatomy(SARDINE.L, [[0, .010, .006, -.016], [.05, .026, .031, -.038], [.14, .040, .057, -.066], [.28, .047, .076, -.088], [.42, .045, .078, -.090], [.57, .034, .062, -.070], [.70, .022, .041, -.044], [.80, .012, .026, -.026], [.87, .007, .026, -.026]], k, { gill: .20, seg: [30, 14] });
  a.ridge(1, .37, .50, [[0, .008, .0], [.12, .072, .02], [.4, .045, .03], [1, .012, .03]], 2, [3, 5]);
  a.ridge(-1, .67, .78, [[0, .008, .01], [.3, .018, .015], [1, .006, .015]], 5, [2, 3]);
  a.tail([[.024, .855], [0, .86], [-.024, .855]], [[.120, 1.0], [.075, .952], [.035, .912], [0, .893], [-.035, .912], [-.075, .952], [-.120, 1.0]], [4, 10]);
  if (k > .5) a.pair(3, [.034, -.048, .215], [[.012, 0], [-.012, .0]], [[.008, .13], [-.018, .12], [-.03, .05]], [2, 3], .35, .5);
  if (k > .5) a.eye(.0285, .008, .070, .0185); return a.geo();
};
G.sailfish = (k) => {
  const L = SAILFISH.L, a = anatomy(L, [[0, .0012, .0015, -.0015], [.08, .0036, .0045, -.0040], [.15, .0075, .0085, -.0095], [.18, .014, .016, -.021], [.23, .026, .034, -.040], [.30, .037, .051, -.057], [.40, .042, .059, -.066], [.53, .038, .053, -.062], [.66, .027, .037, -.044], [.78, .015, .020, -.023], [.86, .0085, .0115, -.0115], [.915, .004, .011, -.011]], k, { gill: .30, to: .915, nose: .01, seg: [52, 16], crowd: 0 });
  const f = a.f, o = []; // the sail: id 7, folded in the shader by pulling it down into the back
  a.P.push(veil(L, { id: 7, seg: [n(5, k, 2), n(26, k, 6)], thick: .003, base: (c, r) => { r[1] = .285 + .405 * c; f(r[1], o); r[0] = o[1] - .006; return r; },
    top: (c, r) => { const s = .285 + .405 * c, H = curve([[0, .02], [.06, .105], [.16, .165], [.32, .195], [.5, .232], [.66, .245], [.8, .205], [.92, .105], [1, .02]]); f(s, o); r[0] = o[1] + H(c, [])[0] + (k > .6 ? .006 * Math.sin(c * 26 * Math.PI) * (c > .05 && c < .95 ? 1 : 0) : 0); r[1] = s + .035 + .03 * c; return r; } }));
  a.ridge(1, .745, .80, [[0, .004, .01], [.3, .028, .03], [1, .006, .04]], 2, [2, 3]);
  a.ridge(-1, .60, .69, [[0, .003, .01], [.22, .030, .040], [.32, .060, .075], [.45, .022, .055], [1, .004, .03]], 5, [4, 9]);
  a.ridge(-1, .745, .80, [[0, .004, .01], [.3, .028, .03], [1, .006, .04]], 5, [2, 3]);
  a.tail([[.010, .895], [0, .90], [-.010, .895]], [[.185, 1.0], [.130, .962], [.055, .932], [0, .922], [-.055, .932], [-.130, .962], [-.185, 1.0]], [7, 14]);
  a.pair(3, [.036, -.026, .325], [[.014, .0], [-.010, .004]], [[.004, .165], [-.004, .166]], [6, 4], .40, .75);
  a.pair(6, [.010, -.055, .345], [[.004, 0], [-.004, .003]], [[-.030, .205], [-.034, .206]], [6, 2], .10, .2);
  a.eye(.0235, .006, .212, .0088); return a.geo();
};
G.lantern = (k) => {
  const a = anatomy(LANTERN.L, [[0, .024, .014, -.028], [.035, .043, .052, -.062], [.11, .058, .086, -.092], [.24, .062, .100, -.104], [.40, .051, .088, -.090], [.55, .036, .066, -.068], [.68, .023, .045, -.047], [.80, .014, .033, -.034], [.88, .008, .034, -.034]], k, { gill: .255, seg: [30, 16], nose: .06 });
  a.ridge(1, .37, .54, [[0, .01, .01], [.15, .095, .03], [.5, .062, .05], [1, .012, .05]], 2, [3, 6]);
  a.ridge(-1, .52, .72, [[0, .01, .01], [.15, .080, .03], [.5, .050, .04], [1, .012, .04]], 5, [3, 6]);
  a.ridge(1, .70, .72, [[0, .008, .01], [.5, .035, .04], [1, .02, .04]], 2, [2, 2]);
  a.tail([[.030, .865], [0, .87], [-.030, .865]], [[.120, .995], [.07, .952], [.03, .925], [0, .915], [-.03, .925], [-.07, .952], [-.120, .995]], [4, 10]);
  a.pair(3, [.050, -.045, .285], [[.012, 0], [-.012, .0]], [[.012, .20], [-.012, .19], [-.035, .06]], [3, 4], .7, .1);
  a.eye(.043, .026, .092, .043, .5); return a.geo();
};
G.shark = (k) => {
  const L = SHARK.L, a = anatomy(L, [[0, .016, .010, -.004, 2.2], [.02, .036, .020, -.012, 2.3], [.06, .054, .036, -.028, 2.3, .45], [.12, .066, .054, -.046, 2.2, .45], [.21, .074, .074, -.062, 2.1, .45], [.31, .076, .085, -.069], [.42, .067, .076, -.063], [.54, .047, .054, -.047], [.65, .030, .035, -.032], [.74, .019, .024, -.021], [.80, .014, .024, -.018], [.86, .009, .055, .018], [.93, .005, .103, .075], [.985, .002, .140, .128]], k, { to: .985, nose: .05, tail: .02, seg: [56, 20], crowd: 0 });
  a.P.push(veil(L, { id: 1, seg: [n(6, k, 2), n(14, k, 5)], thick: .008, base: [[.012, .785], [.030, .835], [.066, .885], [.103, .94], [.136, .985]], top: [[-.095, .895], [-.030, .868], [.028, .915], [.075, .962], [.078, .985], [.146, 1.0]] })); // lower lobe and web of the tail
  a.P.push(veil(L, { id: 1, seg: [n(2, k, 1), n(8, k, 3)], thick: .008, base: [[.018, .79], [.050, .855], [.095, .92], [.136, .985]], top: [[.028, .785], [.075, .855], [.122, .92], [.150, 1.0]] }));
  a.ridge(1, .355, .455, [[0, .004, .01], [.18, .066, .048], [.31, .116, .094], [.38, .110, .104], [.50, .062, .078], [.80, .018, .052], [1, .006, .062]], 2, [7, 13]);
  a.ridge(1, .665, .705, [[0, .003, .01], [.35, .034, .035], [.6, .022, .04], [1, .005, .045]], 2, [3, 4]);
  a.ridge(-1, .665, .71, [[0, .003, .01], [.4, .036, .04], [.65, .020, .045], [1, .005, .045]], 5, [3, 4]);
  a.P.push(...(() => { const p = place(veil(L, { id: 3, at: .28, flex: 1, thick: .011, seg: [n(8, k, 3), n(6, k, 2)], base: [[.0, .455], [0, .50], [0, .55]], top: [[-.165, .575], [-.168, .600], [-.150, .612]] }), { rot: [0, 0, 1.12], move: [.052 * L, -.040 * L, (.5 - .262) * L] }); return [p, mirror(p)]; })());
  a.P.push(...(() => { const p = place(veil(L, { id: 6, at: .57, thick: .008, seg: [n(3, k, 1), n(4, k, 2)], base: [[.0, .47], [0, .53]], top: [[-.055, .535], [-.050, .565]] }), { rot: [0, 0, .95], move: [.024 * L, -.038 * L, (.5 - .565) * L] }); return [p, mirror(p)]; })());
  a.eye(.0540, .006, .072, .0098, .45); return a.geo();
};
// sardines far away: 26 and 18 triangles, normals and colours set by hand so the flank still reads as one mirror
function sliver(rings) {
  const L = SARDINE.L, p = [], q = [], i = [], N = [], z = (s) => (.5 - s) * L, v = (x, y, s, nx, ny, nz, fl = 0, id = 0) => { p.push(x * L, y * L, z(s)); q.push(s, ny, id, fl); const l = 1 / Math.hypot(nx, ny, nz); N.push(nx * l, ny * l, nz * l); return p.length / 3 - 1; };
  const nose = v(0, -.005, 0, 0, .25, .5), R = rings.map(([s, w, t, b]) => [v(w, -.01, s, 1, .05, 0), v(0, t, s, 0, 1, 0), v(-w, -.01, s, -1, .05, 0), v(0, b, s, 0, -1, 0)]), end = v(0, 0, .87, 0, .4, -.3);
  for (let a = 0; a < 4; a++) { const b = (a + 1) & 3; i.push(nose, R[0][a], R[0][b]); for (let r = 0; r + 1 < R.length; r++) i.push(R[r][a], R[r + 1][a], R[r][b], R[r][b], R[r + 1][a], R[r + 1][b]); i.push(R[R.length - 1][a], end, R[R.length - 1][b]); }
  const m = v(0, 0, .84, 1, 0, 0, .1, 1), h = v(0, 0, .91, 1, 0, 0, .6, 1), u = v(0, .115, 1, 1, 0, 0, 1, 1), d = v(0, -.115, 1, 1, 0, 0, 1, 1); i.push(m, u, h, m, h, d);
  return merge([{ p, q, i, n: N }]);
}

// ---- several fish in one: every sardine that thinks has mates which swim beside it, always the same place away in the water, so they move exactly
// as it does, never slide, and cost no thinking. The copy number sits in the part id, 16 per copy
function shoal(gs) {
  let nv = 0, ni = 0; for (const g of gs) { nv += g.attributes.position.count; ni += g.index.count; } const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), Q = new Int16Array(nv * 4), I = new Uint16Array(ni); let v = 0, i = 0;
  gs.forEach((g, c) => { const a = g.attributes, m = a.position.count; P.set(a.position.array, v * 3); N.set(a.normal.array, v * 4); Q.set(a.part.array, v * 4); for (let k = 0; k < m; k++) Q[(v + k) * 4 + 2] += c * 16; for (let k = 0; k < g.index.count; k++) I[i + k] = g.index.array[k] + v; v += m; i += g.index.count; });
  const o = new BufferGeometry(); o.setIndex(new BufferAttribute(I, 1)); o.setAttribute('position', new BufferAttribute(P, 3)); o.setAttribute('normal', new BufferAttribute(N, 4, true)); o.setAttribute('part', new BufferAttribute(Q, 4, true)); o.boundingSphere = new Sphere(); return o;
}
const MATES = /*glsl*/`uniform vec4 G[4];
// a wave of agitation passes: the fish rolls on its side and back
float agit(vec3 c){float r=0.;for(int i=0;i<4;i++){float d=distance(c,G[i].xyz),x=(uTime-G[i].w-d/7.45)/.5;r+=x>0.&&x<1.?sin(x*3.14159)*sin(x*3.14159)*exp(-d*.20):0.;}return min(r,1.2);}
// and in calm water bands of tilted flanks wander through the school: whole patches catch the sun together
float band(vec3 c){return .62*sq(sq(.5+.5*sin(dot(c,vec3(1.1,.75,.9))-uTime*1.25+1.3*sin(c.y*.8+c.x*.5-uTime*.31))));}
vec3 mate(float s,int c){if(c==0)return vec3(0);float k=float(c),w=uTime*.6+s*60.+k*2.;vec3 h=h31(s*311.+k*17.3)-.5;return nrm(h+vec3(0.,.001,0.))*(.16+.14*fract(s*53.+k*.41))+.03*vec3(sin(w),sin(w*1.3+1.),cos(w*.9));}
`;

// ---- shaders. One vertex and one fragment shader; a species adds its measures as defines and its skin as a function
const VS = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
#ifdef WAVES
${MATES}
#endif
void main(){
  vec3 p=position,n=normal;q=part;M=p/LEN;t=iD;int id=partId(part);vec4 C=iC;float sd=p.x<0.?-1.:1.;
  #ifdef WAVES
  int cp=id/16;id-=cp*16;q.z=float(id)/32767.;C.x+=float(cp)*2.2;t.w=fract(t.w+float(cp)*.37);vec3 off=mate(iD.w,cp);
  #endif
  // breast fins: rowers beat them with the stroke, the others hold them close at speed and scull when idle
  if(id==3){float w=q.w;
    #ifdef ROW
    float a=sin(C.x-w*.9);hinge(p,n,vec3(sd,1.,1.)*PEC*LEN,nrm(vec3(0.,.25,1.)),sd*(.15+(.62*C.y+.10)*a*(.45+.55*w)));
    hinge(p,n,vec3(sd,1.,1.)*PEC*LEN,vec3(0.,1.,0.),sd*(.18-.30*cos(C.x-w*.6)*(.3+C.y*.7)));
    #else
    hinge(p,n,vec3(sd,1.,1.)*PEC*LEN,nrm(vec3(0.,1.,.3)),sd*FOLD*sat(C.y*1.4-.2)-sd*.22*sin(uTime*8.+iD.w*40.-w)*(1.-sat(C.y*1.2)));
    #endif
  }
  #ifdef ROW
  C.y*=ROW;
  #endif
  // soft edges ripple a little of their own
  if(id==2||id==5)p.x+=LEN*.018*q.w*q.w*sin(uTime*5.+iD.w*30.+q.y*7.);
  MOVE
  vec4 pt=part;if(id==2||id==5||id==7)pt.w*=STIFF;swimSide(p,n,pt,LEN,C,ENV,LAM,SWEEP);
  #ifdef WAVES
  {float a=(agit(iA.xyz+off)*1.15+band(iA.xyz+off))*(t.w<.5?-1.:1.)+.10*sin(uTime*1.7+t.w*50.);float c=cos(a),s=sin(a);p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);}
  P=toWorld(p)+off;
  #else
  P=toWorld(p);
  #endif
  N=qrot(iB,n);gl_Position=proj(P);
}`;
const FS_HEAD = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
float D,px,gl=.55,tl=.10;vec3 em=vec3(0),n;
float line(float d,float w){float a=px/LEN;return 1.-smoothstep(w,w+max(a,w*.5),abs(d));}
float edge(float d,float w){return smoothstep(-max(w,px/LEN),max(w,px/LEN),d);}
// overlapping scales in offset rows: a net of rhombs, f per length, each with a slightly darker rear edge; tilts the normal, returns the shade of each plate
float scales(vec2 u,float f,float bump){
  u*=f*vec2(.8,.64);vec2 d=vec2(u.x+u.y,u.x-u.y),k=fract(d);float a=px/LEN*f,s=1.-smoothstep(.08,.45,a);
  n=nrm(N+s*bump*(vec3(0.,k.x-k.y,1.-k.x-k.y)*.7+(h11(dot(floor(d),vec2(1.,57.)))-.5)*.3));return 1.+s*(.04-.15*smoothstep(.70,1.,max(k.x,k.y)));}
// fin rays: fine spokes with thin skin between
float rays(float f){f*=2.;float a=smoothstep(.18,.55,fwidth(q.y)*f*.16);return mix(.84+.14*pow(sat(.5+.5*sin(q.y*f)),1.5),.9,a);}
`;
const FS_MAIN = /*glsl*/`
void main(){
  vec3 V=nrm(eyeP()-P);D=distance(P,uC.xyz);px=pix(D);n=nrm(N);int id=partId(q);float s=q.x,y=M.y;vec3 c;
  if(id==4){vec2 e=(vec2(M.y,.5-M.z)-EYE.xy)/EYE.z;float r=length(e);gl=1.;
    c=mix(vec3(.003),IRIS*(.75+.5*sat(e.x*.5+.5)),smoothstep(PUPIL,PUPIL+.10,r));c=mix(c,c*.25,smoothstep(.86,1.,r));gMir=.12*smoothstep(PUPIL,PUPIL+.1,r);EYES
  }else{
    c=skin(id,s,y);
    if(id==0){c*=.88+.24*noid(M+t.w*3.,3.5,D/LEN).r; // mouth, edge of the gill cover, softer light under the belly
      c*=1.-.75*line(y-MOUTH.x-(s-MOUTH.y)*MOUTH.z,.0028)*step(s,MOUTH.y);
      c*=1.-.45*line(s-GILL-.030*(1.-2.*q.y*q.y),.0030)*(1.-q.y*q.y);
    }else gAO=mix(.72,1.,smoothstep(0.,.35,q.w));
  }
  TINT
  o=vec4(shade(c,P,n,V,gl,tl,em),1);
}`;
const f3 = (a) => 'vec3(' + a.map((x) => (+x).toFixed(4)).join(',') + ')', f1 = (x) => (+x).toFixed(4);
// spec: the species table; m: measures of the model; skin: GLSL body of vec3 skin(int id,float s,float y)
function coat(ctx, spec, m, skin, more = {}) {
  const d = { LEN: f1(spec.L), SWEEP: f1(spec.sweep), LAM: f1(m.lam ?? 1), ENV: m.env || 'SUBCAR', PEC: f3([m.pec[0], m.pec[1], .5 - m.pec[2]]), FOLD: f1(m.fold ?? .45), EYE: f3(m.eye), IRIS: f3(m.iris), STIFF: f1(m.stiff ?? .6), PUPIL: f1(m.pupil ?? .5), MOUTH: f3(m.mouth || [0, .05, 0]), GILL: f1(m.gill ?? .23), MOVE: m.move || '', TINT: m.tint ?? 'c*=t.rgb;', EYES: m.eyes || '' };
  if (m.row != null) d.ROW = f1(m.row); if (m.waves) d.WAVES = 1;
  return ctx.mat({ vs: VS, fs: FS_HEAD + 'vec3 skin(int id,float s,float y){vec3 c;' + skin + 'return c;}' + FS_MAIN, swarm: true, uniforms: more, defs: Object.keys(d).map((k) => '#define ' + k + ' ' + d[k]).join('\n') });
}
const SKIN = {
  // orange with three white bars edged in black; the middle one bulges forward
  clown: /*glsl*/`
    c=mix(vec3(1.,.36,.045),vec3(1.,.17,.010),smoothstep(-.12,.10,y));
    float b1=abs(s-.262+.35*y*y+.05*y)-.034-.10*max(y,0.),b2=abs(s-.505+.055*exp(-sq(y/.055)))-.030-.020*exp(-sq(y/.055)),b3=abs(s-.800)-.021;
    float b=min(b1,min(b2,b3));if(id==3||id==6||id==1)b=1.;
    c=mix(c,vec3(.015,.010,.010),1.-edge(b-.011,.002));c=mix(c,vec3(.70,.74,.77),1.-edge(b,.002));
    if(id==0){c*=scales(vec2(s,y),44.,.13);gl=.62;tl=.18;}
    else{float r=rays(id==1?60.:80.);c*=r;tl=.65;gl=.35;float m=smoothstep(.70,.80,q.w);if(id==1)m=max(m,smoothstep(.90,.97,abs(q.y*2.-1.))*.6);
      c=mix(c,vec3(.012,.010,.014),m*(id==3?.75:1.));c=mix(c,vec3(.55,.75,.95),smoothstep(.955,.985,q.w)*.7);}`,
  // royal blue, the black palette mark round a blue oval, yellow tail
  tang: /*glsl*/`
    vec3 blue=mix(vec3(.010,.075,.80),vec3(.020,.20,1.),smoothstep(-.16,.12,y)*.6+.3*q.y*float(id==0));
    float up=mix(.052,-.040,smoothstep(.13,.42,s));up=mix(up,-.002,smoothstep(.52,.80,s));up+=.14*smoothstep(.17,.10,s);
    float k=edge(y-up,.004),lim=edge(.205-.30*sq(s-.42)-.022-y,.006);k*=mix(1.,lim,step(.18,s)*step(s,.70)*.92);
    float ov=length((vec2(s,y)-vec2(.375,.062-.09*(s-.375)))/vec2(.125,.046));k*=edge(ov-1.,.05);
    c=mix(blue,vec3(.006,.007,.016),k);
    if(id==0){c*=scales(vec2(s,y),75.,.10);gl=.72;gRim=1.3;}
    else if(id==1){float w=.030+.62*(s-.835),e=edge(w-abs(y),.004);c=mix(vec3(.006,.007,.016),vec3(1.,.70,.015),e);c*=rays(70.);tl=.55;gl=.35;c=mix(c,blue,smoothstep(.93,1.,abs(q.y*2.-1.)));}
    else if(id==3){c=mix(blue,vec3(1.,.72,.02),smoothstep(.35,.75,q.w));c*=rays(60.);tl=.8;gl=.3;}
    else{c=mix(c,mix(vec3(.006,.007,.016),blue,smoothstep(.80,.93,q.w)),float(id==2));c*=rays(150.);tl=.5;gl=.35;}`,
  // threadfin: white with fine slanting lines that meet, black eye band, yellow behind, a black spot on the back fin
  butterfly: /*glsl*/`
    vec3 white=vec3(.60,.62,.62),gold=vec3(1.,.62,.02);c=mix(white,gold,smoothstep(.58,.74,s+.12*y));
    if(id==0||id==2||id==5){
      float up=step(.0,y-.42*(s-.30)-.02),w1=(s*.80+y*.62),w2=(s*.72-y*.70),u=mix(w2,w1,up)*26.,f=fract(u)-.5,a=px/LEN*26.;
      float ln=(1.-smoothstep(.05,.05+max(a,.10),abs(f)-.05))*smoothstep(.24,.30,s)*(1.-smoothstep(.62,.72,s))*(1.-smoothstep(.25,.9,a)*.5);c=mix(c,vec3(.10,.11,.16),ln*.72*float(id==0));}
    float e=s-.128+.10*y-1.0*max(y-.06,0.)*.22;c=mix(c,vec3(.008),(1.-edge(abs(e)-.024,.004))*float(id==0));
    if(id==0){c*=scales(vec2(s,y),58.,.09);gl=.62;c=mix(c,c*vec3(.8,.84,.95),smoothstep(.05,.0,s)*.5);}
    else{c*=rays(id==1?55.:150.);tl=.65;gl=.35;if(id==3)c=vec3(.75,.80,.82)*rays(60.);
      if(id==2){c=mix(c,vec3(.008),1.-smoothstep(.030,.040,length(vec2(s-.80,(y-.155)*1.0))));c=mix(c,vec3(.95,.45,.02),smoothstep(.85,.95,q.w)*smoothstep(.5,.7,q.y));}
      if(id==1){c=mix(c,vec3(.02,.02,.03),line(s-.962,.004));c=mix(c,white,smoothstep(.965,.98,s));}}`,
  // moorish idol: black, white and yellow in broad bands, orange saddle on the snout, white streamer
  idol: /*glsl*/`
    vec3 ink=vec3(.010,.009,.013),white=vec3(.68,.68,.62),gold=vec3(1.,.72,.05);
    float a=edge(s-.158+.10*y-.0,.004)*edge(.345-.10*y-s,.004),b=edge(s-.585-.05*y,.004)*edge(.775-s,.003);
    c=mix(white,gold,smoothstep(.40,.58,s)*.85);c=mix(c,gold,smoothstep(.77,.785,s));
    c=mix(c,ink,max(a,b));c=mix(c,vec3(.45,.65,1.),line(s-.335+.10*y+.008,.0016)*.8*float(id==0));c=mix(c,vec3(.5,.7,1.),line(s-.752,.0016)*.8*float(id==0));
    if(id==0){float sn=1.-edge(s-.115,.004);c=mix(c,white,sn);c=mix(c,vec3(1.,.40,.03),sn*edge(y+.022-.10*s,.004)*edge(s-.03,.004));c=mix(c,ink,sn*(1.-edge(y+.046+.12*s,.003)));
      c*=scales(vec2(s,y),85.,.08);gl=.60;}
    else if(id==1){c=mix(ink,white,smoothstep(.955,.965,s));c*=rays(55.);tl=.5;gl=.35;}
    else if(id==8){c=white*(.9+.1*rays(20.));tl=.75;gl=.4;}
    else if(id==3){c=vec3(.8,.82,.75)*rays(50.);tl=.85;gl=.3;}
    else if(id==6){c=ink;}
    else{c=mix(c,white,smoothstep(.93,.99,q.w)*.6);c*=rays(130.);tl=.55;gl=.35;}`,
  // bullethead parrotfish in male colours: sea green scales edged with rose, streaked face, pale beak
  parrot: /*glsl*/`
    vec4 z=noid(M+t.w,5.,D/LEN);vec3 green=mix(vec3(.030,.42,.36),vec3(.05,.58,.62),z.r),rose=vec3(.85,.20,.30),blue=vec3(.05,.35,.80);
    c=mix(green,vec3(.10,.62,.55),smoothstep(.0,-.12,y));c=mix(c,vec3(.80,.66,.14),smoothstep(.10,.0,length(vec2((s-.70)*.6,y*1.2)))*.75);
    if(id==0){
      vec2 u=vec2(s,y)*24.;u.x+=.5*mod(floor(u.y),2.);vec2 f=fract(u)-.5;float r=length(f+vec2(.25,0.))*1.45,sc=(1.-smoothstep(.1,.5,px/LEN*24.))*smoothstep(.20,.26,s);
      c=mix(c,rose,smoothstep(.62,.88,r)*.72*mix(.55,1.,sc)*smoothstep(.20,.30,s));c*=scales(vec2(s,y),24.,.20);
      float hd=1.-smoothstep(.20,.25,s);c=mix(c,vec3(.12,.50,.42),hd);
      float st=line(y-.050-.10*(s-.125)+.010*sin(s*60.),.0055)+line(y-.012+.15*(s-.10),.006)+line(y+.045+.25*(s-.05),.006)*step(s,.14);c=mix(c,vec3(1.,.36,.28),sat(st)*hd*smoothstep(.02,.04,s)*.85);
      c=mix(c,vec3(.55,.88,.82),1.-edge(s-.030,.003));gl=.66;c=mix(c,vec3(.95,.45,.35),line(s-.034,.004)*.7);}
    else if(id==1){float e=abs(q.y*2.-1.);c=mix(vec3(.06,.45,.62),rose,smoothstep(.25,.0,abs(q.w-.45))*.75);c=mix(c,blue,smoothstep(.80,.92,max(e,q.w)));c*=rays(80.);tl=.5;gl=.4;}
    else if(id==3){c=mix(vec3(.30,.70,.75),vec3(.95,.45,.45),smoothstep(.0,.35,1.-q.y)*.6);c*=rays(70.);tl=.8;gl=.3;}
    else{c=mix(rose*1.05,blue,smoothstep(.72,.86,q.w));c=mix(c,vec3(.05,.55,.50),smoothstep(.22,.08,q.w));c*=rays(170.);tl=.55;gl=.35;}`,
  // t.x: 0 = lyretail anthias female, 1 = male, 2 = blue-green chromis, 3 = blackaxil-like golden damsel
  anthias: /*glsl*/`
    vec3 e=vec3(0);if(t.x<.5){c=mix(vec3(1.,.42,.20),vec3(1.,.24,.015),smoothstep(-.09,.05,y));c=mix(c,vec3(1.,.55,.05),smoothstep(.5,.8,s)*.4);
      float l=line(y+.012+.42*(s-.10),.0055)*smoothstep(.10,.13,s)*(1.-smoothstep(.24,.27,s));c=mix(c,vec3(.55,.20,.95),l*.9);}
    else if(t.x<1.5){c=mix(vec3(.80,.10,.34),vec3(.50,.035,.42),smoothstep(-.05,.10,y));c=mix(c,vec3(1.,.40,.10),.55*smoothstep(.16,.05,s));}
    else{c=mix(vec3(.58,.72,.98),vec3(.10,.27,.86),smoothstep(-.06,.09,y));gMir=.16;}
    if(id==0){float k=scales(vec2(s,y),50.,.17);c*=k;if(t.x>.5&&t.x<1.5)c=mix(c,vec3(1.,.55,.12),sat(k-1.05)*2.2);gl=.68;tl=.15;}
    else{c*=rays(id==1?70.:110.);tl=.75;gl=.3;if(t.x<1.5){c=mix(c,vec3(.75,.25,.95),smoothstep(.80,.96,q.w)*.65);if(id==3&&t.x>.5)c=mix(c,vec3(.55,.02,.25),smoothstep(.55,.75,q.w));}else c=mix(c,vec3(.55,.85,.85),.35);}
    c*=t.y;c.g*=t.z;`,
  shark: /*glsl*/`
    vec4 z=noid(M*vec3(1.,1.,.6),3.,D/LEN),w=noid(M,22.,D/LEN);float b=y-.012+.030*smoothstep(.30,.10,s)-(z.r-.5)*.010;
    float wedge=smoothstep(.40,.72,s)*.026-.10*smoothstep(.74,.80,s);
    vec3 top=mix(vec3(.085,.080,.070),vec3(.140,.130,.108),z.b)*(.92+.16*w.a),white=vec3(.56,.58,.57);
    c=mix(white,top,smoothstep(-.016,.012,b-.004+wedge*sin((s-.4)*9.)));
    if(id==0){for(int i=0;i<5;i++){float g=.205+.0125*float(i);c*=1.-.7*line(s-g-.012*sq((y-.0)/.05),.0011)*smoothstep(-.040,-.030,y)*smoothstep(.034,.020,y);}
      c*=1.-.65*line(s-.062-1.2*sq(M.x),.0022)*smoothstep(-.012,-.024,y)*step(s,.12);gl=.42;}
    else{gl=.38;tl=.10;c=id==3||id==6?mix(white,top,smoothstep(-.1,.3,N.y)):mix(c,top,.8);
      float k=id==2?(s<.6?y-.150:y-.054):id==5?-.056-y:(q.w-.72)*.1,e=id==1?max(smoothstep(.905,.955,s),smoothstep(-.050,-.066,y)):edge(k,.002),rim=smoothstep(-.045,-.004,k)*(1.-e)*float(id==2);
      c=mix(c,white*.8,rim*.55);c=mix(c,vec3(.012,.012,.013),e*(id==5||id==6?.8:1.));if(id==1)c=mix(c,vec3(.012),smoothstep(.93,1.,q.w)*.8);}`,
  // blue-green back, mirror flanks with a row of dark spots, white belly
  sardine: /*glsl*/`
    float b=smoothstep(.022,.044,y+.006*sin(s*31.+t.w*9.));vec3 back=mix(vec3(.012,.10,.17),vec3(.03,.24,.27),h11(floor(s*40.)+t.w*50.)*.5+.2);
    vec3 side=mix(vec3(.78,.86,.90),vec3(.90,.92,.92),smoothstep(-.02,-.06,y));c=mix(side,back,b);gMir=.86*(1.-b)+.22*b;
    c=mix(c,vec3(.35,.80,.85),smoothstep(.016,.0,abs(y-.024))*.45);
    if(id==0){float f=fract((s-.22)/.058)-.5;c=mix(c,vec3(.02,.05,.08),(1.-smoothstep(.0075,.012,length(vec2(f*.058,y-.020))))*step(.22,s)*step(s,.66)*.85);
      float k=scales(vec2(s,y),52.,.34);c*=k;gl=.92;c=mix(c,c*vec3(.75,.85,.7),smoothstep(.20,.17,s)*.35);float ey=1.-smoothstep(.009,.014,length(vec2(s-.070,y-.008)));c=mix(c,vec3(.006),ey);gMir*=1.-ey;}
    if(id==0)em=sunAt(P)*caustic(P,.02)*pow(max(dot(n,nrm(wL+nrm(eyeP()-P))),0.),6.)*gMir*.62;else{c=mix(vec3(.32,.40,.42),vec3(.05,.08,.09),smoothstep(.6,1.,q.w)*float(id==1))*rays(70.);gMir=.1;tl=.7;gl=.35;}`,
  // t.x = sail raised, t.y = hunting colours, t.z = slash of the bill
  sailfish: /*glsl*/`
    float b=smoothstep(-.004,.026,y);vec3 back=mix(vec3(.010,.028,.10),vec3(.015,.07,.24),t.y),side=mix(vec3(.42,.34,.24),vec3(.62,.72,.80),smoothstep(.01,-.02,y));c=mix(side,back,b);gMir=.55*(1.-b);gl=.85;
    if(id==0){float u=(s-.34)/.0235,f=fract(u)-.5,v=fract(y/.0125+.5*mod(floor(u),2.))-.5,k=(1.-smoothstep(.18,.34,length(vec2(f,v))))*step(.34,s)*step(s,.84),bar=(1.-smoothstep(.12,.30,abs(f)))*step(.34,s)*step(s,.84);
      c=mix(c,vec3(.25,.62,.95),max(k*.55,bar*t.y*.75)*smoothstep(-.050,-.02,y));em=vec3(.02,.16,.42)*bar*t.y*smoothstep(-.05,.0,y)*.35;
      float sn=1.-smoothstep(.15,.19,s);c=mix(c,mix(vec3(.10,.09,.09),vec3(.025,.03,.045),smoothstep(-.002,.002,y)),sn);gMir*=1.-sn;c*=.9+.2*noid(M,30.,D/LEN).a;}
    else if(id==7){vec2 a=vec2(M.z,M.y)*vec2(26.,30.);a.x+=.5*mod(floor(a.y),2.);vec3 z=h31(dot(floor(a),vec2(1.,41.))+7.);float sp=1.-smoothstep(.13+.12*z.z,.20+.12*z.z,length(fract(a)-.5+(z.xy-.5)*.55));c=mix(vec3(.012,.045,.22),vec3(.02,.12,.50),q.w*.6+t.y*.4);c=mix(c,vec3(.004,.006,.03),sp*.8);c*=rays(163.);tl=.6;gl=.5;gMir=0.;em=vec3(.01,.08,.30)*t.y*.12;}
    else{c=vec3(.012,.018,.05)*rays(60.);gMir=0.;gl=.5;tl=.25;}`,
  // t.x = fade, t.y = light of the belly organs, t.z = flash of the tail organ
  lantern: /*glsl*/`
    float b=smoothstep(-.02,.05,y);vec4 z=noid(M+t.w,7.,D/LEN);c=mix(vec3(.55,.62,.70),vec3(.085,.075,.085),b)*(.8+.4*z.r);gMir=.62*(1.-b)+.12;gl=.85;
    if(id==0){c*=scales(vec2(s,y),30.,.30);
      // light organs: a row along the belly, a second above it, and single ones on the flank
      float r=px/LEN,w=.0085,h=.095*(1.-.72*smoothstep(.30,.80,s)),gap=smoothstep(.003,.008,abs(s-.41))*smoothstep(.003,.008,abs(s-.60));
      vec2 e=vec2((fract(s/.036)-.5)*.036,(q.y+.80)*h);float d=length(e),on=step(.10,s)*step(s,.80);
      vec2 g=vec2((fract(s/.075+.3)-.5)*.075,(q.y+.42-.35*sin(s*17.))*h);float d2=length(g),on2=step(.20,s)*step(s,.74);
      float m=max(w,r*.8),fade=pow(w/m,1.1),k=on*exp(-sq(d/m)*1.6)*fade+on2*.8*exp(-sq(d2/m)*1.6)*fade;
      c=mix(c,vec3(.45,.62,.75),sat(k)*.7);
      vec3 blue=vec3(.05,.42,1.);em=blue*(k*5.+.14*smoothstep(-.35,-.95,q.y)*step(s,.82))*t.y;
      float tg=exp(-sq((s-.755)/.030))*smoothstep(.35,.85,q.y);em+=vec3(.08,.75,.85)*tg*t.z*5.;c=mix(c,vec3(.5,.6,.6),tg*.5);}
    else{c=vec3(.16,.15,.15)*rays(60.);gMir=0.;tl=.8;gl=.3;}
    c*=t.x;em*=t.x;gMir*=t.x;`
};
// distant sardines are lit once per corner
const VS_FAR = /*glsl*/`out vec3 c;
${MATES}void main(){vec3 p=position,n=normal;int id=partId(part),cp=id/16;id-=cp*16;vec3 off=mate(iD.w,cp);float sd=fract(iD.w+float(cp)*.37);swimSide(p,n,part,.19,iC+vec4(float(cp)*2.2,0.,0.,0.),SUBCAR,1.,.2);
  float a=(agit(iA.xyz+off)*1.15+band(iA.xyz+off))*(sd<.5?-1.:1.)+.10*sin(uTime*1.7+sd*50.),k=cos(a),s=sin(a);p.xy=vec2(p.x*k-p.y*s,p.x*s+p.y*k);n.xy=vec2(n.x*k-n.y*s,n.x*s+n.y*k);
  vec3 P=toWorld(p)+off,N=qrot(iB,n),V=nrm(eyeP()-P);float up=normal.y;
  // the flank is one mirror, tilted a little differently on every fish
  if(id==1)N=facing(N,V);N=nrm(N+(h31(sd*97.)-.5)*.16);
  gMir=id==1?.12:.86*(1.-smoothstep(.25,.9,up));vec3 al=id==1?vec3(.18,.24,.26):mix(vec3(.84,.90,.92),vec3(.01,.09,.13),smoothstep(.10,.65,up));
  // now and then a flank stands just right for the sun
  vec3 em=sunAt(P)*caustic(P,.02)*pow(max(dot(N,nrm(wL+V)),0.),6.)*gMir*1.4;
  c=shade(al*iD.rgb,P,N,V,.9,id==1?.6:.1,em);gl_Position=proj(P);}`;
// a colour worked out per corner can run below zero at the edge of a triangle
const FS_FAR = /*glsl*/`in vec3 c;void main(){o=vec4(max(c,0.),1);}`;
// scales torn loose by an attack: they sink, tumble and glint
const VS_FLAKE = /*glsl*/`in vec4 position;flat out vec4 c;
void main(){float id=float(gl_VertexID);vec3 h=h31(id*1.7+4.),g=h31(id*2.9+31.);float age=uTime-position.w;vec3 dir=nrm(h-.5);
  vec3 P=position.xyz+dir*(.25+.75*g.x)*(1.-exp(-age*1.6))+vec3(.06*sin(age*.9+g.y*9.),-.045*age*(.6+.8*g.z),.06*cos(age*.8+g.x*9.));
  vec3 a=nrm(g-.5),N=arot(a,nrm(cross(a,vec3(.3,.9,.2))),age*(2.+5.*h.x)),V=nrm(eyeP()-P);N=facing(N,V);gMir=.9;
  float life=smoothstep(0.,.15,age)*smoothstep(11.,6.,age),r=distance(P,uC.xyz),s=.0055/max(pix(r),1e-5),z=clamp(s,2.,9.);
  c=vec4(shade(vec3(.9),P,N,V,.9,.3,vec3(0))*life*min(s*s/(z*z),1.)*abs(dot(N,V)),0);gl_PointSize=z;gl_Position=life>.01&&r>.4?proj(P):vec4(2,2,2,1);}`;
const FS_FLAKE = /*glsl*/`flat in vec4 c;void main(){vec2 q=gl_PointCoord*2.-1.;o=vec4(c.rgb*smoothstep(1.,.4,dot(q,q)),0);}`;

// ---- helpers
const flat = (v) => { // [[x,y,z,r],...] or [{x,y,z,r}] or a flat array -> flat Float32Array x,y,z,r
  if (!v || !v.length) return null; if (typeof v[0] == 'number') return v;
  const o = new Float32Array(v.length * 4); v.forEach((p, i) => { const a = Array.isArray(p) || ArrayBuffer.isView(p) ? p : p.p || p.pos || [p.x, p.y, p.z, p.r]; o[i * 4] = a[0]; o[i * 4 + 1] = a[1]; o[i * 4 + 2] = a[2]; o[i * 4 + 3] = a[3] ?? p.r ?? .25; }); return o; };
// upload only the instances in use, without making garbage
function trim(s) { if (!s.rg) s.rg = s.bufs.map(() => ({ start: 0, count: 0 })); for (let l = 0; l < s.levels; l++) { const b = s.bufs[l], c = s.cnt[l]; if (c) { b.updateRanges.length = 0; s.rg[l].count = c * 16; b.updateRanges.push(s.rg[l]); } } }
// when a level is full, draw its limit in, so that it is always the nearest ones that get the detail
function fit(s) { if (!s.most) s.most = s.dist.slice(); for (let l = 0; l < s.levels - 1; l++) { if (s.cnt[l] >= s.cap[l] * .97) s.dist[l] *= .95; else if (s.dist[l] < s.most[l]) s.dist[l] = Math.min(s.most[l], s.dist[l] * 1.012); } trim(s); }
// a small group that is always drawn in one call: all of it uses the detail its nearest member needs
class Troop {
  constructor(ctx, jobs, objects, spec, count, mat, build, details, dist, reach = .62) {
    this.s = ctx.swarm({ n: count, radius: spec.L * reach, mat }); this.m = new Movers(ctx, count, spec, this.s); this.n = count; this.geos = []; this.dist = dist; this.lv = 0; objects.push(...this.s.objects);
    for (const k of details) jobs.push(() => { this.s.setGeo([build(k)]); this.geos.push(this.s.objects[0].geometry); });
  }
  commit(cam) {
    const A = this.m.A, g = this.geos; let d = 1e9; for (let i = 0; i < this.n; i++) { const k = i * 4, x = A[k] - cam[0], y = A[k + 1] - cam[1], z = A[k + 2] - cam[2]; d = Math.min(d, x * x + y * y + z * z); }
    d = Math.sqrt(d); let l = 0; while (l < g.length - 1 && d > this.dist[l] * (this.lv > l ? .9 : 1.1)) l++;
    if (g.length) { this.lv = l; this.s.objects[0].geometry = g[l]; } this.s.commit(cam); trim(this.s);
  }
  tint(ctx, a = .88, b = 1.08) { for (let i = 0; i < this.n; i++) { const v = ctx.range(a, b); this.s.D[i * 4] = v; this.s.D[i * 4 + 1] = v * ctx.range(.96, 1.04); this.s.D[i * 4 + 2] = v; } }
}
// the memory of one scene: its own clock, its own dice, and a copy of everything that moves, taken when the animals have settled.
// start() puts it all back, so every visit plays the same scene
class Memory {
  constructor(ctx) { this.t = -2; this.dice = new Float64Array([ctx.seed * 6151 + ctx.dive * 97 + 11]); this.kept = [this.dice]; this.copy = null; this.t0 = 0; this.moved = false; }
  keep(...list) { for (const m of list) if (m instanceof Movers) this.kept.push(m.A, m.Q, m.C, m.H, m.F, m.W, m.u, m.goal, m.amp, m.roll, m.hz); else this.kept.push(m); }
  luck() { const d = this.dice; return (d[0] = d[0] * 16807 % 2147483647) / 2147483647; }
  step(dt) { this.moved = true; return this.t += dt; }
  start() { if (this.copy) { for (let i = 0; i < this.kept.length; i++) this.kept[i].set(this.copy[i]); this.t = this.t0; } else if (this.moved) { this.copy = this.kept.map((a) => a.slice()); this.t0 = this.t; } }
}
const still = () => ({ objects: [], jobs: [], update() {} });

export function create(ctx) { return ctx.dive == 0 ? reef(ctx) : ctx.dive == 1 ? blue(ctx) : ctx.dive == 2 ? dusk(ctx) : still(); }

// ==== dive 0: the reef
function reef(ctx) {
  const objects = [], jobs = [], R = ctx.range, focus = new Float32Array(3), gy = (x, z) => (ctx.ground ? ctx.ground(x, z) : -2.4);
  const troop = (sp, count, look, skin, build, det, dist, reach) => new Troop(ctx, jobs, objects, sp, count, coat(ctx, sp, look, skin), build, det, dist, reach);
  // ---- places: anemones for the clownfish, coral heads for the rest
  let an = flat(ctx.anemones || (ctx.ground && !ctx.testStage ? HOSTS : null)); const home = [];
  if (an) for (let i = 0; i < an.length; i += 4) { if (an[i + 3] > 0) home.push([an[i], an[i + 1], an[i + 2], an[i + 3]]); }
  if (!home.length) for (const [x, z] of [[-1.3, 2.2], [2.4, 1.6]]) home.push([x, gy(x, z) + .18, z, .25]);
  home.sort((a, b) => Math.hypot(a[0], a[1], a[2]) - Math.hypot(b[0], b[1], b[2])); home.length = Math.min(home.length, 4);
  const heads = []; for (let i = 0; i < ctx.nSolids; i++) { const k = i * 4, S = ctx.solids, d = Math.hypot(S[k], S[k + 2]); if (d > 1.6 && d < 9 && S[k + 3] > .25) heads.push([S[k], ctx.ground ? gy(S[k], S[k + 2]) : S[k + 1] + S[k + 3], S[k + 2], S[k + 3], d, d - .45 * S[k + 2]]); } // y = top
  heads.sort((a, b) => a[5] - b[5]); // the near ones first, those in front before those behind
  if (!heads.length) for (const a of [.5, 2.4, 4.2]) { const x = Math.sin(a) * 4, z = Math.cos(a) * 4; heads.push([x, gy(x, z) + .6, z, .6, 4, 4]); }

  const clown = troop(CLOWN, Math.min(9, home.length * 3), { pec: [.080, -.030, .285], eye: [.040, .105, .030], iris: [.95, .32, .03], pupil: .55, row: .75, lam: .95, mouth: [-.020, .045, -.5], gill: .245, eyes: 'c=mix(c,vec3(.02,.01,.01),smoothstep(.72,.8,r));' }, SKIN.clown, G.clown, [.85, .5, .28], [1.3, 3]);
  const tang = troop(TANG, 9, { pec: [.050, -.020, .235], eye: [.066, .115, .021], iris: [.10, .06, .03], pupil: .62, row: .22, mouth: [-.028, .035, -.3], gill: .21 }, SKIN.tang, G.tang, [.85, .5, .28], [1.8, 4.5]);
  const butter = troop(BUTTER, 6, { pec: [.050, -.030, .285], eye: [.020, .125, .021], iris: [.05, .045, .05], pupil: .6, row: .2, mouth: [-.027, .030, 0], gill: .245 }, SKIN.butterfly, G.butterfly, [.85, .5, .28], [1.6, 4]);
  const idol = troop(IDOL, 4, { pec: [.042, -.035, .265], eye: [.044, .165, .020], iris: [.05, .035, .03], pupil: .6, row: .2, mouth: [-.040, .030, 0], gill: .235 }, SKIN.idol, G.idol, [.9, .55, .3], [1.8, 4.5], 1.1);
  const parrot = troop(PARROT, 3, { pec: [.078, -.005, .265], eye: [.055, .125, .0165], iris: [.90, .45, .10], pupil: .5, row: .16, mouth: [-.008, .040, -.2], gill: .235, move: 'p.z+=LEN*.11*iD.x;', tint: '' }, SKIN.parrot, G.parrot, [.9, .55, .3], [2.4, 5.5]);
  const shark = troop(SHARK, 1, { pec: [.052, -.040, .262], eye: [.006, .072, .0098], iris: [.15, .14, .10], pupil: .22, stiff: .15, lam: .95, env: 'SUBCAR', mouth: [0, 0, 0], gill: -1, fold: 0, eyes: 'c=mix(c,vec3(.004),1.-smoothstep(.12,.2,abs(e.y)));' }, SKIN.shark, G.shark, [1, .55], [5]);
  for (const g of [clown, tang, butter, idol, shark]) g.tint(ctx);

  // ---- a loose cloud of anthias over the coral heads, and blue-green chromis over others: they hang in the current and pick plankton
  const NA = 248, FEW = 128, sw = ctx.swarm({ n: NA, radius: ANTHIAS.L * .75, dist: [1.5, 3.4], cap: [9, 36], mat: coat(ctx, ANTHIAS, { pec: [.052, -.025, .235], eye: [.030, .098, .025], iris: [.35, .25, .75], pupil: .5, row: .55, mouth: [-.018, .045, -.5], gill: .225, tint: '', move: 'if(id==2&&iD.x>.5&&iD.x<1.5)p.y+=LEN*.10*q.w*exp(-sq((q.y-.13)*14.));' }, SKIN.anthias) }), am = new Movers(ctx, NA, ANTHIAS, sw), hash = new Hash(NA, .55), geoA = [];
  objects.push(...sw.objects); for (const k of [.85, .45, .1]) jobs.push(() => { geoA.push(G.anthias(k)); if (geoA.length == 3) sw.setGeo(geoA); });
  // 0 to 99 and 128 to 247 are goldies, 100 to 127 chromis; on weak phones only the first 128 are there
  const NC = 7, SEAT = [.62, -1.15, 2.9, 1.9, -.30, .28, -2.5], SHARE = [.12, .26, .37, .37, .65, .90, 1], CHR = 3, cloud = new Float32Array(NC * 5), kin = new Uint8Array(NA), spot = new Float32Array(NA * 3), held = new Float32Array(NA * 4), cur = [.075, .02]; // current, m/s (estimate)
  // each cloud stands over the highest growth of its quarter, 2 to 3.4 m from the viewer: x, top, z, spread, clearance
  for (let i = 0; i < NC; i++) { let top = -1e9; const wd = i == 4 || i == 5 ? .16 : .45; for (let a = -wd; a < wd + .01; a += wd / 3) for (let q = 2.1; q < 3.5; q += .22) { const b = SEAT[i] + a, x = Math.sin(b) * q, z = Math.cos(b) * q, h = gy(x, z) - Math.max(0, q - 2.6) * .15; if (h > top) { top = h; cloud[i * 5] = x; cloud[i * 5 + 1] = gy(x, z); cloud[i * 5 + 2] = z; } } cloud[i * 5 + 3] = i == 2 || i == 3 || i == 6 ? .95 : .8; cloud[i * 5 + 4] = .6; }
  // three of them wait further along his way: before the arch on both sides, and on the slope behind it
  for (const [i, x, z] of [[2, -2.2, 7.5], [6, 2.7, 7.4], [0, 3.1, 12.7]]) { cloud[i * 5] = x; cloud[i * 5 + 1] = Math.max(gy(x, z), -.45); cloud[i * 5 + 2] = z; }
  for (let i = 0; i < NA; i++) {
    const chrom = i >= 100 && i < FEW; let g = CHR; if (!chrom) { const f = i * .618034 % 1; g = 0; while (g == CHR || f > SHARE[g]) g++; } const k = g * 5, r = cloud[k + 3]; kin[i] = g;
    const a = R(0, 6.283), q = Math.sqrt(R(0, 1)) * r; spot[i * 3] = Math.cos(a) * q; spot[i * 3 + 1] = .18 + Math.pow(R(0, 1), 1.3) * (g == 4 || g == 5 ? 1.55 : 1.25); spot[i * 3 + 2] = Math.sin(a) * q;
    am.place(i, cloud[k] + spot[i * 3], cloud[k + 1] + spot[i * 3 + 1], cloud[k + 2] + spot[i * 3 + 2], cur[0] + R(-.02, .02), 0, cur[1] + R(-.02, .02), 1);
    const male = !chrom && i % 9 == 0; sw.A[i * 4 + 3] = chrom ? R(.8, 1.0) : male ? R(1.2, 1.4) : R(.75, 1.2); sw.D[i * 4] = chrom ? 2 : male ? 1 : 0; sw.D[i * 4 + 1] = R(.85, 1.08); sw.D[i * 4 + 2] = R(.8, 1.15); held[i * 4 + 3] = R(0, 9);
  }

  // ---- starting places
  const M = clown.m; for (let i = 0; i < clown.n; i++) { const h = home[(i / 3 | 0) % home.length], j = i % 3, a = R(0, 6.283); M.place(i, h[0] + Math.cos(a) * h[3] * .5, h[1] + .10 + .05 * j, h[2] + Math.sin(a) * h[3] * .5, Math.sin(a), 0, Math.cos(a), j == 0 ? 1.05 : j == 1 ? .82 : .55); }
  const ring = (g, i, a, r, h, sc, dir) => { const x = Math.sin(a) * r, z = Math.cos(a) * r; g.m.place(i, x, gy(x, z) + h, z, Math.cos(a) * dir, 0, -Math.sin(a) * dir, sc); };
  for (let i = 0; i < tang.n; i++) ring(tang, i, .7 - i * .09, 3.0 + R(-.5, .5), R(.7, 1.3), R(.8, 1.1), 1);
  for (let i = 0; i < butter.n; i++) ring(butter, i, -.5 + (i >> 1) * 2.1 + (i & 1) * .1, 2.3 + (i >> 1) * .5, .6, (i & 1) ? .92 : 1, -1);
  for (let i = 0; i < idol.n; i++) ring(idol, i, 1.9 - i * .10, 2.6 + R(-.2, .2), .9 + R(0, .3), R(.88, 1.08), 1);
  for (let i = 0; i < parrot.n; i++) ring(parrot, i, -1.1 + i * 2.2, 2.8, .7, i ? R(.75, .9) : 1.05, 1);
  ring(shark, 0, 2.6, 6.2, 1.5, 1, -1);
  const bite = new Float32Array(parrot.n * 7); for (let i = 0; i < parrot.n; i++) { bite[i * 7 + 3] = R(2, 6); parrot.s.D[i * 4] = 0; } // target xyz, clock, state, normal x z
  const mem = new Memory(ctx), rn = () => mem.luck(); const mid = new Float32Array(2); let frame = 0, eyeY = 0; mem.keep(mid); for (const g of [clown, tang, butter, idol, parrot, shark]) mem.keep(g.m); mem.keep(am, held, bite, parrot.s.D); const sa = shark.m.A, sh = shark.m.H, ang = new Float32Array(8);
  const watch = { clown, tang, butterfly: butter, idol, parrot, shark }[ctx.schoolFocus], who = watch ? watch.m.A : ctx.schoolFocus == 'anthias' ? am.A : sa;
  // swim about `below` metres under the viewer's eyes, but at least lo above the bottom
  const level = (m, i, lo, below, a) => { const k = i * 4, d = Math.max(gy(m.A[k], m.A[k + 2]) + lo, eyeY - below) - m.A[k + 1]; m.push(i, 0, a * Math.max(-1, Math.min(1, d * 1.6)) - m.H[i * 3 + 1] * a * .8, 0); };
  // keep d metres between the members of a small group
  const apart = (m, i, n, d) => { const A = m.A, k = i * 4, d2 = d * d; for (let j = 0; j < n; j++) if (j != i) { const o = j * 4, x = A[k] - A[o], y = A[k + 1] - A[o + 1], z = A[k + 2] - A[o + 2], q = x * x + y * y + z * z; if (q < d2 && q > 1e-8) { const w = .95 * (d2 - q) / d2 / Math.sqrt(q); m.push(i, x * w, y * w, z * w); } } };
  const fear = (m, i) => { const k = i * 4, x = m.A[k] - sa[0], y = m.A[k + 1] - sa[1], z = m.A[k + 2] - sa[2], d = Math.sqrt(x * x + y * y + z * z) + 1e-5; if (d < 1.9) { const g = (1.9 - d) * 1.6 / d; m.push(i, x * g, y * g * .4, z * g); return 1; } return 0; };

  return { objects, jobs, dive: 0, focus, _t: { clown: clown.m, tang: tang.m, butter: butter.m, idol: idol.m, parrot: parrot.m, shark: shark.m, anthias: am }, start() { mem.start(); frame = 0; }, setQuality(q) { sw.n = am.n = q < .5 ? FEW : NA; }, update(dt, time, cam) {
    time = mem.step(dt); frame++; eyeY = cam[1]; let m = shark.m;
    // the rounds of the fish go with him along the reef, up to the arch (mid = x, z of their middle)
    { const e = 1 - Math.exp(-dt / 5); mid[0] += (cam[0] - mid[0]) * e; mid[1] += (Math.min(cam[2] + 1.6, 6.2) - mid[1]) * e; }
    const mx = mid[0], mz = mid[1];
    // the shark patrols: a wide, slow circuit of changing radius, body never still
    { const a = Math.atan2(sa[0] - mx, sa[2] - mz), r = 4.1 + 1.3 * Math.sin(time * .041) + .5 * Math.sin(time * .013 + 2), b = a - .55, tx = mx + Math.sin(b) * r, tz = mz + Math.cos(b) * r;
      m.clear(0); m.seek(0, tx, sa[1], tz, .42); level(m, 0, .7, .35 + .55 * Math.sin(time * .07), .10); m.avoidWorld(0, cam, .55, 1.6); m.goal[0] = SHARK.U * (1 + .15 * Math.sin(time * .19)); m.amp[0] = .85 + .15 * Math.sin(time * .31); m.step(0, dt); }

    // tangs: a loose party on its rounds over the reef
    m = tang.m; { const A = m.A, H = m.H, n = tang.n; let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += A[i * 4] / n; cy += A[i * 4 + 1] / n; cz += A[i * 4 + 2] / n; }
      const a = Math.atan2(cx - mx, cz - mz) + .5, r = 2.4 + .6 * Math.sin(time * .053 + 3), tx = mx + Math.sin(a) * r, tz = mz + Math.cos(a) * r, rest = .5 + .5 * Math.sin(time * .16);
      for (let i = 0; i < n; i++) { const k = i * 4; m.clear(i); m.seek(i, tx, A[k + 1], tz, .30); const dx = cx - A[k], dy = cy - A[k + 1], dz = cz - A[k + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-5, g = Math.min(1, Math.max(0, d - .55)) * .45 / d; m.push(i, dx * g, dy * g, dz * g);
        apart(m, i, n, .45);
        m.wander(i, time, .10); level(m, i, .45, .45 + .35 * Math.sin(m.sd[i]) + .25 * Math.sin(time * .09), .16); const f = fear(m, i); m.avoidWorld(i, cam, .35, .95);
        m.goal[i] = TANG.U * (f ? 2 : .72 + .38 * rest + .2 * Math.sin(time * .5 + m.sd[i])); m.amp[i] = f ? 1.6 : .75 + .25 * Math.sin(time * .8 + m.sd[i]); m.step(i, dt); } }

    // butterflyfish: pairs for life; the second keeps a short way behind and beside the first
    m = butter.m; for (let i = 0; i < butter.n; i++) { const A = m.A, H = m.H, k = i * 4, p = i >> 1; m.clear(i);
      if (!(i & 1)) { const a = Math.atan2(A[k] - mx, A[k + 2] - mz) - .45, r = 1.75 + p * .5 + .4 * Math.sin(time * .06 + p * 2); m.seek(i, mx + Math.sin(a) * r, A[k + 1], mz + Math.cos(a) * r, .13); m.wander(i, time, .11); level(m, i, .32, .75 + .4 * Math.sin(time * .11 + p), .14); m.goal[i] = BUTTER.U * (.65 + .5 * Math.max(0, Math.sin(time * .37 + p * 2.4))); }
      else { const o = k - 4, h = (i - 1) * 3, sd = Math.sin(time * .09 + p) > 0 ? .20 : -.20, x = A[o] - H[h] * .16 + H[h + 2] * sd, y = A[o + 1] + .04, z = A[o + 2] - H[h + 2] * .16 - H[h] * sd, late = (x - A[k]) * H[h] + (y - A[k + 1]) * H[h + 1] + (z - A[k + 2]) * H[h + 2];
        m.seek(i, x + H[h] * .30, y + H[h + 1] * .3, z + H[h + 2] * .30, .55, .35); m.avoid(i, A[o], A[o + 1], A[o + 2], .10, .6, 1); m.goal[i] = Math.max(.05, m.u[i - 1] + Math.max(-.15, Math.min(.30, late * .8)) - .12); }
      apart(m, i, butter.n, .22);
      const f = fear(m, i); m.avoidWorld(i, cam, .22, .85); if (f) m.goal[i] = BUTTER.U * 2.2; m.amp[i] = f ? 1.5 : .8; m.step(i, dt); }

    // moorish idols: a small file, one behind the other
    m = idol.m; for (let i = 0; i < idol.n; i++) { const A = m.A, H = m.H, k = i * 4; m.clear(i);
      if (!i) { const a = Math.atan2(A[k] - mx, A[k + 2] - mz) + .45, r = 2.2 + .5 * Math.sin(time * .047 + 1); m.seek(i, mx + Math.sin(a) * r, A[k + 1], mz + Math.cos(a) * r, .20); m.wander(i, time, .08); level(m, i, .5, .25 + .4 * Math.sin(time * .083), .13); m.goal[i] = IDOL.U * (.85 + .3 * Math.sin(time * .29)); }
      else { const o = k - 4, h = (i - 1) * 3, s = i & 1 ? .10 : -.10, x = A[o] - H[h] * .34 + H[h + 2] * s, y = A[o + 1] + (i & 1 ? .07 : -.06), z = A[o + 2] - H[h + 2] * .34 - H[h] * s, late = (x - A[k]) * H[h] + (y - A[k + 1]) * H[h + 1] + (z - A[k + 2]) * H[h + 2]; m.seek(i, x + H[h] * .35, y + H[h + 1] * .35, z + H[h + 2] * .35, .55, .4); m.avoid(i, A[o], A[o + 1], A[o + 2], .11, .6, 1); m.goal[i] = Math.max(.06, m.u[i - 1] + Math.max(-.18, Math.min(.3, late * .8)) - .12); }
      const f = fear(m, i); m.avoidWorld(i, cam, .30, .9); if (f) m.goal[i] = IDOL.U * 2; m.amp[i] = f ? 1.4 : .8; m.step(i, dt); }

    // parrotfish: row to a spot on the coral, scrape it a few times, move on
    m = parrot.m; for (let i = 0; i < parrot.n; i++) { const A = m.A, k = i * 4, b = i * 7, D = parrot.s.D; m.clear(i); bite[b + 3] -= dt; const st = bite[b + 4];
      if (st == 0) { // on the way
        if (bite[b + 3] < 0 && m.u[i] > .1) { let best = -1, bd = 1e9; for (let t = 0; t < 4; t++) { const h = heads[Math.floor(rn() * heads.length)], x = h[0] - A[k], z = h[2] - A[k + 2], d = Math.sqrt(x * x + z * z) - (x * m.H[i * 3] + z * m.H[i * 3 + 2]) * .5; if (d < bd) { bd = d; best = t; ang[0] = h[0]; ang[1] = h[1]; ang[2] = h[2]; ang[3] = h[3]; } }
          let x = A[k] - ang[0], z = A[k + 2] - ang[2]; const l = Math.sqrt(x * x + z * z) + 1e-5, e = .35 + .5 * rn(), c = Math.cos(e); bite[b + 5] = x / l * c; bite[b + 6] = z / l * c; bite[b] = ang[0] + bite[b + 5] * ang[3]; bite[b + 2] = ang[2] + bite[b + 6] * ang[3]; bite[b + 1] = gy(bite[b], bite[b + 2]) + .02; bite[b + 4] = 1; bite[b + 3] = 14; }
        const a = Math.atan2(A[k] - mx, A[k + 2] - mz) + (i & 1 ? .5 : -.5); m.seek(i, mx + Math.sin(a) * 3.1, A[k + 1], mz + Math.cos(a) * 3.1, .18); m.wander(i, time, .13); level(m, i, .5, .9, .15); m.avoidWorld(i, cam, .3, 1.05); m.goal[i] = PARROT.U; m.amp[i] = .8; D[k] += (0 - D[k]) * Math.min(1, dt * 6);
      } else {
        const L = PARROT.L * A[k + 3], x = bite[b], y = bite[b + 1], z = bite[b + 2], wx = x + bite[b + 5] * L * .52, wz = z + bite[b + 6] * L * .52, hx = wx - A[k], hy = Math.max(y + L * .24, gy(wx, wz) + .15) - A[k + 1], hz = wz - A[k + 2], d = Math.sqrt(hx * hx + hy * hy + hz * hz);
        if (ctx.shy) m.avoid(i, cam[0], cam[1], cam[2], 1.05, 3, 1.5);
        if (st == 1) { m.push(i, hx / (d + .05) * .8, hy / (d + .05) * .8, hz / (d + .05) * .8); m.goal[i] = Math.min(PARROT.U, .05 + d * .75); m.amp[i] = .45 + .4 * Math.min(1, d); if (d < .13) { bite[b + 4] = 2; bite[b + 3] = 2.5 + 3 * rn(); } else if (bite[b + 3] < 0) { bite[b + 4] = 0; bite[b + 3] = 3; } }
        else { // feeding: about one and a half bites a second (estimate), nose to the coral
          m.push(i, (x - A[k]) * 2.2, (y - A[k + 1]) * 2.2, (z - A[k + 2]) * 2.2); m.goal[i] = 0; m.amp[i] = .22; const w = Math.max(0, Math.sin(time * 9.4 + m.sd[i])); D[k] += (w * w - D[k]) * Math.min(1, dt * 25);
          if (bite[b + 3] < 0) { bite[b + 4] = 3; bite[b + 3] = 1.2; } }
        if (st == 3) { m.push(i, bite[b + 6] * 1.2 + bite[b + 5] * .5, .5, -bite[b + 5] * 1.2 + bite[b + 6] * .5); m.goal[i] = bite[b + 3] < .7 ? PARROT.U * .8 : .04; m.amp[i] = .7; D[k] += (0 - D[k]) * Math.min(1, dt * 6); if (bite[b + 3] < 0) { bite[b + 4] = 0; bite[b + 3] = 3 + 6 * rn(); } }
      }
      { const lo = gy(A[k], A[k + 2]) + .11 - A[k + 1]; if (lo > 0) { m.push(i, 0, 1.5, 0); A[k + 1] += lo * Math.min(1, dt * 3); } }
      m.step(i, dt); }

    // clownfish: never far from their anemone; short dashes, hovering, down among the arms
    m = clown.m; for (let i = 0; i < clown.n; i++) { const A = m.A, k = i * 4, h = home[(i / 3 | 0) % home.length], j = i % 3, s = m.sd[i], r = h[3], w = time * (.42 + .13 * j) + s, dash = Math.max(0, Math.sin(time * .9 + s * 1.7) - .55) * 2.2;
      const q = r * (.45 + .45 * Math.sin(w * .43 + 1)), x = h[0] + Math.sin(w) * q, z = h[2] + Math.cos(w * .83 + s) * q, y = h[1] + .055 + .035 * j + (.05 + .10 * (j == 0)) * (1 + Math.sin(w * .61)); m.clear(i);
      const dx = x - A[k], dy = y - A[k + 1], dz = z - A[k + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-5, g = Math.min(1, d / .10) * 1.5 / d; m.push(i, dx * g, dy * g * .9 - m.H[i * 3 + 1] * .25, dz * g);
      for (let o = i - j; o < i - j + 3 && o < clown.n; o++) if (o != i) m.avoid(i, A[o * 4], A[o * 4 + 1], A[o * 4 + 2], .045, .35, .8);
      if (ctx.shy) m.avoid(i, cam[0], cam[1], cam[2], .65, 1.5, 1.5);
      m.goal[i] = Math.min(.42, CLOWN.U * (.35 + dash) + d * .55); m.amp[i] = Math.min(1.5, .55 + m.u[i] * 2.2); m.step(i, dt); }

    // anthias and chromis: nose into the current, a dart to a morsel, back to the cloud; close to the coral when something big comes by
    m = am; const NN = am.n; hash.build(m.A, NN); const A = m.A, H = m.H;
    for (let i = 0; i < NN; i++) { const k = i * 4, c = kin[i] * 5, f = i * 3;
      if ((i + frame) % 3 == 0 || dt > .04) {
        m.clear(i); const chrom = sw.D[k] > 1.5, bx = cloud[c] - sa[0], by = cloud[c + 1] - sa[1], bz = cloud[c + 2] - sa[2], scare = Math.max(0, 1 - (bx * bx + by * by + bz * bz) / 7); held[k + 3] -= dt * 3;
        if (held[k + 3] < 0) { held[k + 3] = .7 + 4 * rn(); held[k] = (rn() - .5) * .34; held[k + 1] = (rn() - .5) * .22; held[k + 2] = (rn() - .5) * .34; } // the next morsel
        const pull = 1 - .72 * scare, x = cloud[c] + spot[f] * pull + held[k] + .14 * Math.sin(time * .13 + kin[i]), y = cloud[c + 1] + spot[f + 1] * pull + held[k + 1], z = cloud[c + 2] + spot[f + 2] * pull + held[k + 2], dx = x - A[k], dy = y - A[k + 1], dz = z - A[k + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-5, near = Math.min(1, d / .14), g = near * 1.7 / d;
        m.push(i, dx * g + cur[0] * 9 * (1 - near * .75), dy * g * .8 - H[f + 1] * .5, dz * g + cur[1] * 9 * (1 - near * .75));
        hash.flock(m, i, .16, .17, .30, 3, .1, .05, 7);
        m.avoid(i, cloud[c], cloud[c + 1] - cloud[c + 4], cloud[c + 2], cloud[c + 4], 1, 1); if (ctx.shy) m.avoid(i, cam[0], cam[1], cam[2], .85, 2, 1.5);
        m.goal[i] = Math.min(chrom ? .5 : .55, .055 + d * .85 + scare * .25); m.amp[i] = Math.min(1.5, .35 + m.goal[i] * 2.4);
      }
      m.step(i, dt); A[k] -= cur[0] * dt; A[k + 2] -= cur[1] * dt; if ((i + frame) % 7 == 0) { const lo = gy(A[k], A[k + 2]) + .05 - A[k + 1]; if (lo > 0) A[k + 1] += lo * .3; } // the water carries them; they swim against it
    }
    sw.commit(cam); fit(sw); clown.commit(cam); tang.commit(cam); butter.commit(cam); idol.commit(cam); parrot.commit(cam); shark.commit(cam);
    focus[0] = who[0]; focus[1] = who[1]; focus[2] = who[2];
  } };
}

// ==== dive 1: the bait ball. Every fish is a real agent: each frame a twelfth of them look round (reaction time .2 s at 60 Hz, .07 s when startled) and all swim on
class Ball {
  constructor(ctx, N, sw) {
    this.ctx = ctx; this.N = N; this.A = sw.A; this.Q = sw.Q; this.C = sw.C; this.D = sw.D; this.H = new Float32Array(N * 3); this.T = new Float32Array(N * 3); this.u = new Float32Array(N).fill(SARDINE.calm); this.g = new Float32Array(N).fill(SARDINE.calm); this.w = new Float32Array(N).fill(SARDINE.turn); this.roll = new Float32Array(N); this.pref = new Float32Array(N);
    this.c = new Float32Array([0, 0, 0]); this.R = 2.8; this.hole = 0; this.open = 0; this.tall = 1; this.ax = new Float32Array([0, 1, 0]);
    this.S = 28; this.cell = .38; const m = this.S ** 3; this.start = new Int32Array(m + 1); this.item = new Int32Array(N); this.key = new Int32Array(N); this.o = new Float32Array(3); this.bd = new Float32Array(SARDINE.most); this.bi = new Int32Array(SARDINE.most); this.turnN = 0; this.alarm = 0;
  }
  seed(x, y, z) {
    const { ctx, N, A, H, T, C, D, pref } = this; this.c[0] = x; this.c[1] = y; this.c[2] = z;
    for (let i = 0; i < N; i++) {
      const a = ctx.range(0, 6.283), cy = ctx.range(-1, 1), p = pref[i] = .42 + .58 * Math.pow(ctx.rnd(), .6), r = this.R * p, h = Math.sqrt(1 - cy * cy), k = i * 4, j = i * 3;
      A[k] = x + Math.cos(a) * h * r; A[k + 1] = y + cy * r; A[k + 2] = z + Math.sin(a) * h * r; A[k + 3] = ctx.range(.86, 1.12); H[j] = T[j] = -Math.sin(a); H[j + 1] = T[j + 1] = 0; H[j + 2] = T[j + 2] = Math.cos(a);
      C[k] = ctx.range(0, 6.283); const v = ctx.range(.88, 1.06); D[k] = v; D[k + 1] = v; D[k + 2] = v * ctx.range(.98, 1.05);
    }
  }
  grid() { // counting sort into a cube of cells round the ball; strays are clamped into its outer cells
    const { S, start, item, key, A, N, o } = this, q = 1 / this.cell, h = S * this.cell * .5; o[0] = this.c[0] - h; o[1] = this.c[1] - h; o[2] = this.c[2] - h; start.fill(0);
    for (let i = 0, k = 0; i < N; i++, k += 4) { let x = (A[k] - o[0]) * q | 0, y = (A[k + 1] - o[1]) * q | 0, z = (A[k + 2] - o[2]) * q | 0; x = x < 0 ? 0 : x >= S ? S - 1 : x; y = y < 0 ? 0 : y >= S ? S - 1 : y; z = z < 0 ? 0 : z >= S ? S - 1 : z; const c = key[i] = (y * S + z) * S + x; start[c + 1]++; }
    for (let c = 0, e = S * S * S; c < e; c++) start[c + 1] += start[c];
    for (let i = N - 1; i >= 0; i--) item[--start[key[i] + 1]] = i; // start[c + 1] now holds the first item of cell c
  }
  // zones round the nearest seven neighbours, the mill, and hunters
  think(i, time, foes, nf, cam) {
    const { A, H, S, start, item, bd, bi, T } = this, B = SARDINE, k = i * 4, j = i * 3, x = A[k], y = A[k + 1], z = A[k + 2], hx = H[j], hy = H[j + 1], hz = H[j + 2], most = B.most, c = this.key[i], cx = c % S, cz = (c / S | 0) % S, cy = c / (S * S) | 0;
    let m = 0, seen = 0; for (let q = 0; q < most; q++) bd[q] = 1e9;
    for (let b = cy > 0 ? cy - 1 : 0, b1 = cy < S - 1 ? cy + 1 : cy; b <= b1; b++) for (let e = cz > 0 ? cz - 1 : 0, e1 = cz < S - 1 ? cz + 1 : cz; e <= e1; e++) {
      const r = (b * S + e) * S, s0 = start[r + (cx > 0 ? cx - 1 : 0) + 1], s1 = r + cx + (cx < S - 1 ? 2 : 1) + 1, end = s1 <= S * S * S ? start[s1] : this.N;
      for (let p = s0; p < end; p++) { // one row of three cells lies together in memory
        const q = item[p]; if (q == i) continue; const o = q * 4, dx = A[o] - x, dy = A[o + 1] - y, dz = A[o + 2] - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= bd[most - 1] || d2 < 1e-9) continue; const f = dx * hx + dy * hy + dz * hz; if (f < 0 && f * f > d2 * (B.blind * B.blind)) continue; // unseen behind
        let w = most - 1; while (w > 0 && bd[w - 1] > d2) { bd[w] = bd[w - 1]; bi[w] = bi[w - 1]; w--; } bd[w] = d2; bi[w] = q; if (m < most) m++;
      }
    }
    let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, gx = 0, gy = 0, gz = 0;
    for (let w = 0; w < m; w++) {
      const q = bi[w], o = q * 4, p = q * 3, d = Math.sqrt(bd[w]), dx = (A[o] - x) / d, dy = (A[o + 1] - y) / d, dz = (A[o + 2] - z) / d, om = 1 + dx * hx + dy * hy + dz * hz;
      if (d < B.near) { const g = 1 - d / B.near; sx -= dx * g; sy -= dy * g; sz -= dz * g; } else if (d < B.far) { ax += H[p] * om; ay += H[p + 1] * om; az += H[p + 2] * om; } else { gx += dx * om; gy += dy * om; gz += dz * om; }
    }
    m = m ? 1 / m : 0;
    // the ball: each fish keeps to its own depth in it and circles its axis. X = across, V = along the axis
    const X = this.ax, rx = x - this.c[0], ry = y - this.c[1], rz = z - this.c[2], v = rx * X[0] + ry * X[1] + rz * X[2], px = rx - X[0] * v, py = ry - X[1] * v, pz = rz - X[2] * v, pr = Math.sqrt(px * px + py * py + pz * pz) + 1e-4;
    // opened up (open 0..1) it is a wall round an empty middle of radius hole
    const p1 = this.pref[i], R = this.R * p1 + (this.hole + (this.R - this.hole) * (p1 - .42) * 1.724 - this.R * p1) * this.open, tall = this.tall, d = Math.sqrt(pr * pr + v * v / (tall * tall)) + 1e-4, off = (R / Math.sqrt(tall) - d) / this.R, pull = off > 1 ? 1.6 : off < -1.2 ? -1.9 : off * 1.6, core = pr < .75 ? (.75 - pr) * 1.4 : 0;
    const tx = (X[1] * pz - X[2] * py) / pr, ty = (X[2] * px - X[0] * pz) / pr, tz = (X[0] * py - X[1] * px) / pr, wob = this.pref[i] * 37 + time * .6;
    const al = .75 * (1 - .3 * this.open); let fx = sx * 2.1 + ax * m * al + gx * m * .5 + tx * .72 + px / d * pull + px / pr * core + .14 * Math.sin(wob + i), fy = sy * 2.1 + ay * m * al + gy * m * .5 + ty * .72 + (ry - py) / (d * tall) * pull + py / d * pull + .10 * Math.sin(wob * 1.3 + i * 2), fz = sz * 2.1 + az * m * al + gz * m * .5 + tz * .72 + pz / d * pull + pz / pr * core + .14 * Math.cos(wob * .9 + i);
    fy -= hy * .35; // they prefer to swim level
    let hurry = 0; if (this.open > .05) { const f = i * 4.74304 - time * .27, s = (Math.cos(f) * tx + Math.sin(f) * tz) * this.open; fx += tx * s * 1.4; fz += tz * s * 1.4; hurry = s * .4; } // round him they spread evenly, or half the wall would stand empty
    { const l = i * .618034 % 1; fy += cl((l * 2 - 1) * this.R * tall * (.62 + .13 * this.open) - v, -1.5, 1.5) * (.12 + 1.2 * this.open); } // each at its own height, or the school would settle into a ring
    // hunters: straight away, turned 30 degrees towards the hunter's tail
    let g = B.calm + hurry + (B.wary - B.calm) * this.alarm + .10 * Math.sin(i * 1.7 + time * .8), turn = B.turn; const E = foes;
    for (let q = 0, e = nf * 8; q < e; q += 8) {
      const far = E[q + 7]; if (far <= 0) continue; const X2 = x - E[q], Y2 = y - E[q + 1], Z2 = z - E[q + 2], d2 = X2 * X2 + Y2 * Y2 + Z2 * Z2; if (d2 > far * far) continue;
      const D = Math.sqrt(d2) + 1e-4, ux = X2 / D, uy = Y2 / D, uz = Z2 / D, al = ux * E[q + 4] + uy * E[q + 5] + uz * E[q + 6]; let bx = -E[q + 4] + ux * al, by = -E[q + 5] + uy * al, bz = -E[q + 6] + uz * al; const bl = Math.sqrt(bx * bx + by * by + bz * bz) + 1e-4;
      const s = 1 - D / far, a = 9 * s * (2 - s), big = E[q + 3] > 1.4, sn = big ? 0 : .5, cs = big ? 1 : .866; bx /= bl; by /= bl; bz /= bl; fx += (ux * cs + bx * sn) * a; fy += (uy * cs + by * sn) * a * .8; fz += (uz * cs + bz * sn) * a;
      const f = Math.min(1, s * 2.2); g += (B.flee - g) * f; turn += (B.dart - turn) * f;
    }
    // the viewer, and the surface
    if (this.ctx.shy) { const X2 = x - cam[0], Y2 = y - cam[1], Z2 = z - cam[2], d2 = X2 * X2 + Y2 * Y2 + Z2 * Z2; if (d2 < 4.8) { const D = Math.sqrt(d2) + 1e-4, a = (2.2 - D) * 5 / D; fx += X2 * a; fy += Y2 * a; fz += Z2 * a; if (D < 1.6) turn = B.dart; } }
    const top = y + 1.2 - this.ctx.surf; if (top > 0) fy -= top * 3;
    const l = 1 / (Math.sqrt(fx * fx + fy * fy + fz * fz) + 1e-5); T[j] = fx * l; T[j + 1] = fy * l; T[j + 2] = fz * l; this.g[i] = g; this.w[i] = turn;
  }
  step(dt, time, foes, nf, cam) {
    const { A, Q, C, H, T, u, N, roll } = this, B = SARDINE, slices = 12, tick = this.turnN++; if (!(tick & 1)) this.grid();
    for (let i = tick % slices; i < N; i += slices) this.think(i, time, foes, nf, cam);
    for (let i = tick % 4; i < N; i += 4) if (this.w[i] > B.turn + 1 && i % slices != tick % slices) this.think(i, time, foes, nf, cam); // the startled look round three times as often
    const beat = 6.2831853 * B.St / (B.sweep * B.L) * dt, ez = 1 - Math.exp(-dt * 9), e2 = 1 - Math.exp(-dt * 5);
    for (let i = 0, k = 0, j = 0; i < N; i++, k += 4, j += 3) {
      let hx = H[j], hy = H[j + 1], hz = H[j + 2]; const c = T[j] * hx + T[j + 1] * hy + T[j + 2] * hz, px = T[j] - hx * c, py = T[j + 1] - hy * c, pz = T[j + 2] - hz * c, s = Math.sqrt(px * px + py * py + pz * pz) + 1e-6;
      let w = (c > 0 ? s : 1) * 5.5; if (w > this.w[i]) w = this.w[i]; const g = w / s, wx = px * g, wy = py * g, wz = pz * g; hx += wx * dt; hy += wy * dt; hz += wz * dt; if (hy > .82) hy = .82; else if (hy < -.82) hy = -.82;
      const l = 1 / Math.sqrt(hx * hx + hy * hy + hz * hz); H[j] = hx *= l; H[j + 1] = hy *= l; H[j + 2] = hz *= l;
      let du = (this.g[i] - u[i]) * 3.5; if (du > 9) du = 9; else if (du < -2.5) du = -2.5; const v = u[i] += du * dt; A[k] += hx * v * dt; A[k + 1] += hy * v * dt; A[k + 2] += hz * v * dt;
      let ph = C[k] + beat * v / A[k + 3]; if (ph > 6.2831853) ph -= 6.2831853; C[k] = ph;
      const hr = Math.sqrt(hx * hx + hz * hz) + 1e-6, yaw = (wx * hz - wz * hx) / hr; let b = yaw * B.L / v; if (b > .9) b = .9; else if (b < -.9) b = -.9; C[k + 2] += (b - C[k + 2]) * ez; b = yaw * .11; if (b > .75) b = .75; else if (b < -.75) b = -.75; const r = roll[i] += (b - roll[i]) * e2;
      // the quaternion of core's quatFrom, by half-angle formulas instead of sines
      const co = hz / hr, cy = Math.sqrt(Math.max(0, (1 + co) * .5)), sy = hx < 0 ? -Math.sqrt(Math.max(0, (1 - co) * .5)) : Math.sqrt(Math.max(0, (1 - co) * .5)), cp = Math.sqrt((1 + hr) * .5), sp = -hy / (2 * cp), h = -r * .5, sa = h * (1 - h * h * .1667), ca = 1 - h * h * .5;
      const x0 = cy * sp, y0 = sy * cp, z0 = -sy * sp, w0 = cy * cp; Q[k] = x0 * ca + y0 * sa; Q[k + 1] = y0 * ca - x0 * sa; Q[k + 2] = z0 * ca + w0 * sa; Q[k + 3] = w0 * ca - z0 * sa;
    }
  }
}
// the scene in keys: seconds, centre of the ball (m from the viewer; it drifts at .3 m/s at most, Gerlotto 2006), radius, height / width, opened into a wall
// round the viewer 0..1. The school comes close, takes him in among the milling fish at 48 to 66 s, and moves on
// ==== company in the open water of dive 1, moved by the graphics chip alone (closed paths, so it costs no thinking and nothing ever slides or jumps):
// each of them drawn darker than the haze alone would make it, so it reads as a silhouette (artistic): two far schools of jacks that mill round and round in the haze, a squadron of devil rays passing further out than the whales go, and close by two chains of salps.
// Bigeye trevally rest by day in dense slowly turning schools; salps pulse .7 times a second and long chains wind in helices (MIT salp page). Sizes, speeds and places: estimates
const V_JACK = /*glsl*/`flat out vec3 c;
void main(){
  int k=gl_VertexID%42,t=k/3,m=k%3;float id=float(gl_VertexID/42),b=step(150.,id);vec3 h=h31(id*1.91+5.),g=h31(id*2.37+81.);
  // where in the ring: angle, distance from the axis, height
  float R=2.0+3.6*sqrt(h.x),v=.50+.05*g.z,d=b>.5?-1.:1.,y=(h.y+g.x+g.y-1.5)*2.3,a=h.z*6.2832+d*uTime*v/R;
  vec3 C=b>.5?vec3(33.,-3.,6.):vec3(-19.,-3.,23.5);C.y+=.7*sin(uTime*.071+b*2.);
  float w=.35*sin(uTime*.23+g.x*6.28);vec3 X=vec3(cos(a),0.,sin(a)),F=nrm(vec3(-X.z,(.10*d*cos(uTime*.23+g.x*6.28)),X.x)*vec3(d,1,d)),S=nrm(vec3(F.z,0,-F.x)),T=cross(F,S);
  vec3 P=C+X*(R+.25*sin(a*2.+g.y*6.))+vec3(0,y+w,0);
  // each flank is a fan of six faces round its fullest point, then a forked tail; the rear half swings from side to side
  const float L=.86;vec3 p;float s=t<6?1.:-1.,j=float(t%6+(m==1?0:1)),e=6.2831853*j/6.;
  if(t<12)p=m==0?vec3(.066*s,.0,.13):vec3(0.,.150*sin(e)*(1.+.15*cos(e)),.04+.45*cos(e));
  else{s=t==12?1.:-1.;p=m==0?vec3(0,0,-.37):m==1?vec3(0,.19*s,-.63):vec3(0,.05*s,-.47);}
  p.x+=.16*sq(max(.3-p.z,0.))*sin(uTime*6.6*(.9+.2*g.y)+id*2.1+p.z*5.);
  P+=(S*p.x+T*p.y+F*p.z)*L*(.85+.3*g.x);gl_Position=proj(P);
  // dark above, a little silver below
  c=gl_Position.w>0.?haze(mix(vec3(.16,.20,.23),vec3(.02,.03,.04),smoothstep(-.10,.06,p.y))*wUp,P)*vec3(.46,.53,.63):vec3(0);
}`;
const V_RAY = /*glsl*/`out vec3 c;
void main(){
  // wings of 2 x 10 strips, two triangles each, then a tail; the path is a wide circle round the viewer
  int k=gl_VertexID%123,q=k/6,m=k%6;float id=float(gl_VertexID/123);vec3 h=h31(id*3.7+2.);
  float R=30.+1.6*h.x+1.1*id,a=2.35-uTime*.030-id*.055*(1.+.4*h.y),y=6.8+1.3*sin(a*2.+.6)+.9*(h.z-.5);
  vec3 F=nrm(vec3(-cos(a),-2.6*cos(a*2.+.6)/R,sin(a))),S=nrm(vec3(F.z,0,-F.x)),T=cross(F,S),P=vec3(sin(a)*R,y,cos(a)*R+9.),p,n=vec3(0,1,0);
  if(k<120){
    float i=float(q%10)+(m==1||m==3||m==5?1.:0.),e=(m==2||m==4||m==5)?1.:0.,x=(i/5.-1.),w=abs(x),ph=uTime*1.75+h.y*6.28;
    float z=mix(.34-.46*w*w,-.36+.31*smoothstep(0.,.5,w)-.12*w*w,e);
    // the wave of the beat runs outwards, the tips come last
    float f=.42*w*sqrt(w)*sin(ph-1.1*w)+.06*w,g=.63*sqrt(w)*sin(ph-1.1*w)-.46*w*sqrt(w)*cos(ph-1.1*w);
    p=vec3(x*1.15*(1.-.12*f*f*4.),f,z);n=nrm(vec3(-g*sign(x)*.85,1.,0.));
  }else p=k==120?vec3(.02,0,-.30):k==121?vec3(-.02,0,-.30):vec3(0,-.02,-1.25);
  P+=S*p.x+T*p.y+F*p.z;vec3 V=nrm(eyeP()-P);n=nrm(S*n.x+T*n.y+F*n.z);float up=dot(n,V);gCau=0.;gVeil=.4;
  c=max(shade(up>0.?vec3(.035,.045,.055):vec3(.55,.58,.58),P,up>0.?n:-n,V,.35,.1,vec3(0)),0.)*vec3(.46,.52,.62);gl_Position=proj(P);
}`;
const NSALP = 46;
const V_SALP = /*glsl*/`uniform vec4 B;out vec3 N,V;out vec4 q;flat out vec4 e; // B = the bait ball: chains fade out where it passes
void main(){
  // every animal follows the one before it through the same water, along a closed path round the viewer, wound in a slow helix of two rows
  float id=float(gl_InstanceID),ch=floor(id/${NSALP}.),i=id-ch*${NSALP}.,R=2.35+.45*ch,s=uTime*.05+i*.031;
  float a=(ch<.5?-.35:2.4)-s/R,tw=s*5.5+3.14159*mod(i,2.),y=mix(-.15,-.30,ch)+.42*sin(a*2.+1.43+ch*2.);
  vec3 F=nrm(vec3(-cos(a),-.84*cos(a*2.+1.43+ch*2.)/R,sin(a))),S=nrm(vec3(F.z,0,-F.x)),T=cross(F,S),C=vec3(sin(a)*(R+.12*sin(a*3.)),y,cos(a)*(R+.12*sin(a*3.)))+mix(vec3(3.6,.9,1.),vec3(-3.6,-.9,14.),ch);
  vec3 O=S*cos(tw)+T*sin(tw),A=nrm(F*.85+O*.5),X=nrm(cross(A,O)),Y=cross(A,X);C+=O*.030;
  // a squeeze every 1.4 s, each a little out of step with its neighbours
  float z=(position.z+.5),sq1=pow(.5+.5*sin(uTime*4.4+i*.55),3.),w=1.-.20*sq1*smoothstep(0.,.35,z)*smoothstep(1.,.6,z);
  vec3 p=vec3(position.xy*w*.052,position.z*(.078*(1.-.05*sq1))),P=C+X*p.x+Y*p.y+A*p.z;N=X*normal.x+Y*normal.y+A*normal.z;V=eyeP()-P;
  float D=length(V),f=smoothstep(.7,1.2,D)*smoothstep(4.6,2.8,D)*smoothstep(B.w+.1,B.w+1.3,distance(C,B.xyz))*smoothstep(-.5,3.,i)*smoothstep(${NSALP}.+.5,${NSALP}.-3.,i)*.45; // faint, like glass
  vec3 L=sunAt(P);q=vec4(position,part.z);
  e=vec4((wUp*.55+waterLight(-V/D)*.35+L*.10)*exp(-wC*D),f);gl_Position=f>.004?proj(P):vec4(2,2,2,1);
}`;
const F_SALP = /*glsl*/`in vec3 N,V;in vec4 q;flat in vec4 e;
void main(){
  vec3 n=nrm(N),v=nrm(V);float nv=abs(dot(n,v)),r=1.-nv,z=q.z+.5;
  if(partId(q)==1){o=vec4(mix(vec3(.55,.20,.05),vec3(1.,.55,.18),nv)*e.rgb*1.1*e.a,.75*e.a);return;}
  // glass: a bright rim, muscle bands like hoops round the barrel, a glint of the sky
  float px=length(fwidth(q.xyz)),b=smoothstep(.55,.95,cos((z-.5)*44.))*smoothstep(.16,.24,z)*smoothstep(.86,.78,z)*(1.-smoothstep(.04,.12,px));
  float g=pow(max(dot(reflect(-v,n),nrm(vec3(.25,.9,.2))),0.),40.);
  o=vec4(e.rgb*(.05+1.25*r*r*r+.30*b+1.8*g)*e.a,(.03+.30*r*r+.10*b)*e.a);
}`;
function company(ctx, objects, jobs) {
  const plain = (n) => { const g = new BufferGeometry(); g.setDrawRange(0, n); g.boundingSphere = new Sphere(); return g; }, FF = 'in vec3 c;void main(){o=vec4(c,1);}';
  const jacks = ctx.mesh(plain(300 * 42), ctx.mat({ vs: V_JACK, fs: 'flat ' + FF, side: 'both' })), rays = ctx.mesh(plain(6 * 123), ctx.mat({ vs: V_RAY, fs: FF, side: 'both' }));
  const salps = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_SALP, fs: F_SALP, blend: 'mix', side: 'both', uniforms: { B: { value: ctx.baitBall } } }), ORD.MIX + 1);
  jobs.push(() => {
    const f = path([[.04, -.5], [.24, -.44], [.36, -.26], [.40, 0], [.36, .27], [.26, .43], [.15, .5]]), g = merge([ball({ r: .11, sub: 0, id: 1, at: [0, -.15, -.32] }), sheet(5, 8, true, (a, b) => { const [r, z] = f(a), e = b * 6.2831853; return [r * Math.cos(e), r * Math.sin(e), z, a, 0, 0]; }, 0)]);
    const o = new InstancedBufferGeometry(); o.setIndex(g.index); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.instanceCount = NSALP * 2; o.boundingSphere = new Sphere(); salps.geometry = o;
  });
  objects.push(jacks, rays, salps);
  // only the school in view is drawn, and fewer of its fish on weak phones
  let m = 42 * 150; const J = jacks.geometry.drawRange; return { quality(q) { m = 42 * Math.round(60 + 90 * q); }, look(cam) { const a = inView(cam, -19, -3, 23.5, 7), b = inView(cam, 33, -3, 6, 7); jacks.visible = a || b; J.start = a ? 0 : 42 * 150; J.count = a && b ? 42 * 150 + m : m; } };
}

const SHOW = [[0, 4.6, .8, 23, 3.0, 1.25, 0], [16, 4.0, .6, 16.4, 3.0, 1.3, 0], [28, 3.0, .3, 11, 2.9, 1.05, 0], [41, 1.8, 0, 5.2, 3.1, 1.1, .9], [52, .3, 0, .8, 3.2, 1.2, 1], [58, -.1, .1, -.1, 3.2, 1.25, 1], [64, .1, 0, .2, 3.2, 1.2, 1], [80, 2.6, -2.6, 1.6, 2.9, 1.0, 0], [110, 5, -3, 4, 2.9, 1, 0]];
function blue(ctx) {
  const objects = [], jobs = [], N = 2000, focus = new Float32Array(3), waves = new Float32Array(16).fill(-99), uni = { G: { value: waves } };
  const near = coat(ctx, SARDINE, { pec: [.034, -.048, .215], fold: .3, eye: [.008, .070, .0185], iris: [.75, .80, .72], pupil: .48, mouth: [-.012, .035, -.4], gill: .20, waves: 1 }, SKIN.sardine, uni), far = ctx.mat({ vs: VS_FAR, fs: FS_FAR, swarm: true, side: 'both', uniforms: uni });
  const sw = ctx.swarm({ n: N, radius: SARDINE.L * .55 + .32, dist: [1.8, 3.4, 5.6], cap: [4, 55, 340], mat: [near, near, far, far], order: ORD.SOLID }), geos = []; objects.push(...sw.objects);
  let copies = 3; const share = () => { for (let l = 0; l < geos.length; l++) sw.objects[l].geometry.setDrawRange(0, geos[l].index.count * (l ? copies / 3 : 1)); };
  jobs.push(() => geos.push(G.sardine(.9)), () => geos.push(G.sardine(.27)), () => { const [a, b] = geos, c = sliver([[.09, .031, .042, -.050], [.32, .046, .076, -.088], [.62, .030, .054, -.062]]), d = sliver([[.30, .046, .072, -.084]]); geos[0] = shoal([a, b, b]); geos[1] = shoal([b, b, b]); geos.push(shoal([c, c, c]), shoal([d, d, d])); sw.setGeo(geos); share(); });
  const key = new Float32Array(7), show = (t) => { let i = 0; while (i < SHOW.length - 2 && t > SHOW[i + 1][0]) i++; const a = SHOW[i], b = SHOW[i + 1], f = cl((t - a[0]) / (b[0] - a[0]), 0, 1); for (let q = 1; q < 7; q++) key[q] = a[q] + (b[q] - a[q]) * f; };
  const B = new Ball(ctx, N, sw); show(0); B.R = key[4]; B.seed(key[1], key[2], key[3]); ctx.baitBall = new Float32Array([B.c[0], B.c[1], B.c[2], B.R]);
  const NS = 4, sail = new Troop(ctx, jobs, objects, SAILFISH, NS, coat(ctx, SAILFISH, { pec: [.036, -.026, .325], fold: .1, eye: [.006, .212, .0088], iris: [.45, .50, .55], pupil: .5, env: 'THUNNI', lam: 1.15, stiff: .4, mouth: [-.004, .215, 0], gill: .305, tint: '',
    // the sail folds back into its groove; the bill whips sideways in a slash
    move: 'if(id==7){float f=.10+.90*iD.x,b=.058-.10*sq((q.x-.40)*1.7);p.y=b*LEN+(p.y-b*LEN)*f;p.z-=LEN*.05*(1.-f)*q.w;p.x+=LEN*.012*q.w*sin(q.x*46.-uTime*9.)*iD.x;}{float w=iD.z*.42*smoothstep(.42,.0,q.x);vec2 a=p.xz-vec2(0.,.12*LEN);float c=cos(w),s=sin(w);if(p.z>.12*LEN){p.xz=vec2(a.x*c+a.y*s,a.y*c-a.x*s)+vec2(0.,.12*LEN);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);}}' }, SKIN.sailfish), G.sailfish, [1, .55, .3], [3.2, 7], .62);
  const M = sail.m; ctx.sails = M.A; const foes = new Float32Array(24 * 8); let nf = 0; // x,y,z,radius, heading, reach of the scare
  for (let i = 0; i < NS; i++) { const a = i * 1.57 + .4; M.place(i, B.c[0] + Math.cos(a) * 4.9, B.c[1] + ctx.range(-.6, .8), B.c[2] + Math.sin(a) * 4.9, -Math.sin(a), 0, Math.cos(a), ctx.range(.92, 1.06)); sail.s.D[i * 4] = .15; sail.s.D[i * 4 + 1] = 0; sail.s.D[i * 4 + 2] = 0; }
  const st = new Float32Array(NS * 6), prev = new Float32Array(24 * 3); let turn = 0, next = 5, nw = 0, ph = 0, flick = 3; // state, clock, aim xyz, side
  // loose scales
  const NF = 420, FL = new Float32Array(NF * 4).fill(-99), fg = new BufferGeometry(), fa = new BufferAttribute(FL, 4), rg = { start: 0, count: NF * 4 }; fg.setAttribute('position', fa); fg.boundingSphere = new Sphere();
  const flakes = ctx.mesh(fg, ctx.mat({ vs: VS_FLAKE.replace('in vec4 position;', ''), fs: FS_FLAKE, blend: 'add' }), ORD.SNOW + 1, true); let fi = 0;
  { const m = flakes.material; m.vertexShader = m.vertexShader.replace('in vec3 position,normal;', 'in vec4 position;in vec3 normal;'); } objects.push(flakes);
  const crowd = company(ctx, objects, jobs);
  const mem = new Memory(ctx), rn = () => mem.luck(), who = ctx.schoolFocus == 'sailfish' ? M.A : ctx.schoolFocus == 'sardine' ? sw.A : B.c;
  const wave = (x, y, z, t) => { const k = nw++ % 4 * 4; waves[k] = x; waves[k + 1] = y; waves[k + 2] = z; waves[k + 3] = t; };
  // hunters and whales owned by other modules; heading taken from their movement
  const others = (list, dt, reach) => { if (!list) return; for (let i = 0; i + 3 < list.length && nf < 24; i += 4) { const r = list[i + 3]; if (!(r > 0)) continue; const o = nf * 8, p = nf * 3, vx = list[i] - prev[p], vy = list[i + 1] - prev[p + 1], vz = list[i + 2] - prev[p + 2], l = Math.sqrt(vx * vx + vy * vy + vz * vz); prev[p] = list[i]; prev[p + 1] = list[i + 1]; prev[p + 2] = list[i + 2];
    if (l > 1e-5 && l < 2) { foes[o + 4] = vx / l; foes[o + 5] = vy / l; foes[o + 6] = vz / l; } foes[o] = list[i]; foes[o + 1] = list[i + 1]; foes[o + 2] = list[i + 2]; foes[o + 3] = r; foes[o + 7] = r + reach; nf++; } };
  mem.keep(M, sail.s.D, st, prev, B.A, B.Q, B.C, B.H, B.T, B.u, B.g, B.w, B.roll, B.c);
  return { objects, jobs, dive: 1, focus, _t: { sailfish: M }, _b: B, setQuality(q) { crowd.quality(q); copies = q > .7 ? 3 : 2; sw.n = B.N = q > .5 ? N : q > .3 ? 1600 : 1200; sw.cap[0] = q > .5 ? 4 : 2; sw.cap[1] = Math.round(20 + 35 * q); sw.cap[2] = Math.round(100 + 240 * q); share(); },
    // the beginning of the scene: everybody is carried back to it as a whole, so the school keeps its order
    start() { if (mem.copy) mem.start(); ph = 0; next = 5; flick = 3; turn = nw = fi = B.turnN = 0; show(0); const x = key[1] - B.c[0], y = key[2] - B.c[1], z = key[3] - B.c[2]; for (const m of [B.A, M.A]) for (let k = 0; k < m.length; k += 4) { m[k] += x; m[k + 1] += y; m[k + 2] += z; } B.c[0] += x; B.c[1] += y; B.c[2] += z; B.alarm = 0; B.open = 0; waves.fill(-99); FL.fill(-99); fa.updateRanges.length = 0; fa.needsUpdate = true; for (let i = 0; i < NS; i++) st[i * 6] = st[i * 6 + 5] = 0; ctx.baitBall.set(B.c); if (!mem.copy) mem.start(); }, update(dt, time, cam) {
    const c = B.c, X = B.ax, A = M.A, H = M.H, D = sail.s.D; ph += dt; mem.step(dt);
    // foes: own sailfish first, then whatever the other modules report
    nf = 0; for (let i = 0; i < NS; i++) { const o = i * 8, k = i * 4, j = i * 3; for (let q = 0; q < 3; q++) { foes[o + q] = A[k + q] + H[j + q] * .35; foes[o + 4 + q] = H[j + q]; } foes[o + 3] = .3; foes[o + 7] = st[i * 6] == 1 ? 2.2 : 1.2; } nf = NS;
    others(ctx.predators, dt, 1.6); others(ctx.whales, dt, 2.5);
    // the ball drifts slowly along its course and keeps clear of whales
    show(ph); B.R = key[4]; B.open = key[6]; B.hole = 1.75 * key[6]; { let vx = cam[0] + key[1] - c[0], vy = key[2] + .25 * Math.sin(ph * .11) - c[1], vz = cam[2] + key[3] - c[2];
      for (let q = NS * 8; q < nf * 8; q += 8) { const x = c[0] - foes[q], y = c[1] - foes[q + 1], z = c[2] - foes[q + 2], d = Math.sqrt(x * x + y * y + z * z) + 1e-4, w = foes[q + 3] + B.R + 2 - d; if (w > 0) { vx += x / d * w * 3; vy += y / d * w * 2; vz += z / d * w * 3; } }
      const l = Math.sqrt(vx * vx + vy * vy + vz * vz) + 1e-4, s = Math.min(.3, l * .5) * dt / l; c[0] += vx * s; c[1] += vy * s; c[2] += vz * s; }
    // slow change between ball, doughnut and pillar, with the axis swaying
    B.tall = key[5] + .08 * Math.sin(ph * .21); X[0] = .26 * Math.sin(ph * .083); X[2] = .26 * Math.cos(ph * .067 + 1); const xl = 1 / Math.sqrt(X[0] * X[0] + 1 + X[2] * X[2]); X[0] *= xl; X[1] = xl; X[2] *= xl;
    // sailfish: they circle, and take turns to attack (Domenici 2014)
    const hw = ctx.whales, gx = hw ? hw[0] - cam[0] : 0, gy = hw ? hw[1] - cam[1] : 0, gw = hw ? hw[2] - cam[2] : 0, gl = gx * gx + gy * gy + gw * gw, gz = hw && ctx.shy ? cl((14 - Math.sqrt(gl)) / 2, 0, 1) : 0; // from the viewer to the mother's head; gz = 1 when she is near
    next -= dt; if (next < 0) { let k = -1, side = 0; for (let t = 0; t < NS; t++) { const i = (turn + t) % NS; if (st[i * 6] != 0) continue;
      // only along a line that keeps well clear of the viewer
      const o = i * 4, dx = A[o] - c[0], dz = A[o + 2] - c[2], h = Math.sqrt(dx * dx + dz * dz) + 1e-4, sd = rn() < .5 ? -1 : 1, off = sd * (.45 + .6 * rn() + 2.2 * B.open); side = off;
      const x = c[0] - dz / h * off - A[o], y = c[1] - A[o + 1], z = c[2] + dx / h * off - A[o + 2], l = Math.sqrt(x * x + y * y + z * z) + 1e-4, vx = cam[0] - A[o], vy = cam[1] - A[o + 1], vz = cam[2] - A[o + 2], al = Math.max(0, (vx * x + vy * y + vz * z) / l), ex = vx - x / l * al, ey = vy - y / l * al, ez = vz - z / l * al; if (ex * ex + ey * ey + ez * ez > 10 - 3.5 * B.open && (!gz || x * (hw[0] - c[0]) + z * (hw[2] - c[2]) < 0)) { // and never towards the mother
        k = i; break; } }
    if (k < 0) next = .4; if (k >= 0) { const s = k * 6; st[s] = 1; st[s + 1] = 0; st[s + 2] = (rn() - .5) * 1.0; st[s + 3] = (rn() - .5) * 1.0; st[s + 4] = side; turn = k + 1; next = 7 + 5 * rn(); } }
    // small alarms: again and again the fish next to a hunter roll, and the flash runs on through the school (how often: estimate)
    flick -= dt; if (flick < 0) { const i = nw % NS * 4, x = A[i] - c[0], y = A[i + 1] - c[1], z = A[i + 2] - c[2], g = B.R / (Math.sqrt(x * x + y * y + z * z) + 1e-4); wave(c[0] + x * g, c[1] + y * g, c[2] + z * g, time); flick = 1.8 + 2.4 * rn(); }
    let hot = 0; for (let i = 0; i < NS; i++) {
      const k = i * 4, s = i * 6, x = A[k] - c[0], y = A[k + 1] - c[1], z = A[k + 2] - c[2], d = Math.sqrt(x * x + y * y + z * z) + 1e-4; M.clear(i); st[s + 1] += dt; let raise = .12, col = .25, slash = 0;
      if (st[s] == 1) { // attack run: slow, sail up, then the rush through the edge of the ball
        const tx = c[0] - z / d * st[s + 4] + st[s + 2] * .4, ty = c[1] + st[s + 3], tz = c[2] + x / d * st[s + 4]; M.seek(i, tx, ty, tz, 5.5); hot = 1; raise = 1; col = 1; M.goal[i] = d > B.R + 1.5 ? 1.6 : SAILFISH.attack;
        if (d < B.R + .9 && st[s + 5] == 0) { st[s + 5] = 1; wave(A[k] - x / d * .8, A[k + 1] - y / d * .8, A[k + 2] - z / d * .8, time); flick = 2.5; }
        if (d < B.R * .95 && st[s + 5] == 1) { st[s + 5] = 2; st[s + 1] = 0; const q = i * 3; for (let f = 0; f < 70; f++) { const o = fi++ % NF * 4; FL[o] = A[k] + H[q] * .9 + (rn() - .5) * .5; FL[o + 1] = A[k + 1] + H[q + 1] * .9 + (rn() - .5) * .4; FL[o + 2] = A[k + 2] + H[q + 2] * .9 + (rn() - .5) * .5; FL[o + 3] = time + rn() * .3; } fa.updateRanges.length = 0; fa.updateRanges.push(rg); fa.needsUpdate = true; }
        if (st[s + 5] == 2) { slash = Math.sin(Math.min(st[s + 1] / .28, 2) * 6.283 * 1.5) * (st[s + 1] < .56 ? 1 : 0); if (st[s + 1] > .75) { st[s] = 2; st[s + 1] = 0; st[s + 5] = 0; } }
        if (st[s + 1] > 14) { st[s] = 0; st[s + 5] = 0; }
      } else { // round the ball, all the same way; after an attack first straight on and out
        const out = st[s] == 2; if (out && (st[s + 1] > 2.2 || d > B.R + 2.6)) st[s] = 0;
        if (!out) { const r = B.R + 2.1 + .5 * Math.sin(ph * .23 + i * 2), w = (r - d) * .5; M.push(i, x / d * w - z / d * .95 - H[i * 3] * .1, (c[1] + .8 * Math.sin(ph * .11 + i * 2.2) - A[k + 1]) * .3 - H[i * 3 + 1] * .4, z / d * w + x / d * .95 - H[i * 3 + 2] * .1); } else M.push(i, x / d * 1.2, 0, z / d * 1.2);
        M.goal[i] = out ? 2.3 : SAILFISH.U * (1 + .12 * Math.sin(ph * .4 + i)); raise = out ? .7 : .10 + .5 * Math.max(0, Math.sin(ph * .17 + i * 2.3) - .5); col = out ? .8 : .2;
      }
      for (let o = 0; o < NS; o++) if (o != i) { const q = o * 4; M.avoid(i, A[q], A[q + 1], A[q + 2], .55, 1.6, 1.2); const vx = A[k] - A[q], vy = A[k + 1] - A[q + 1], vz = A[k + 2] - A[q + 2], v = Math.sqrt(vx * vx + vy * vy + vz * vz) + 1e-4; if (v < 2.8) { const g = (2.8 - v) * 3.2 / v; M.push(i, vx * g, vy * g * 1.5, vz * g); } } // they keep a body length apart
      for (let q = NS * 8; q < nf * 8; q += 8) M.avoid(i, foes[q], foes[q + 1], foes[q + 2], foes[q + 3] + 1.0, 2.5, 2); M.avoidWorld(i, cam, 1.2, 2.1);
      for (let q = NS * 8; q < nf * 8; q += 8) { const vx = A[k] - foes[q], vy = A[k + 1] - foes[q + 1], vz = A[k + 2] - foes[q + 2], v = Math.sqrt(vx * vx + vy * vy + vz * vz) + 1e-4, g = (foes[q + 3] + 2.4 - v) * 3 / v; if (g > 0) M.push(i, vx * g, vy * g, vz * g); } // and never close to a whale or a dolphin
      // while the mother whale is near, nobody swims between her head and the viewer: a tube 2.2 m wide round that line is kept free, with a soft edge
      if (gz) { const px = A[k] - cam[0], py = A[k + 1] - cam[1], pz = A[k + 2] - cam[2], f = cl((px * gx + py * gy + pz * gw) / (gl + 1e-4), 0, 1), ex = px - gx * f, ey = py - gy * f, ez = pz - gw * f, v = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-4, g = Math.min(4.4 - v, 2.2) * 6 * gz / v; if (g > 0) M.push(i, ex * g, ey * g, ez * g); }
      if (ctx.shy) { const vx = A[k] - cam[0], vy = A[k + 1] - cam[1], vz = A[k + 2] - cam[2], v = Math.sqrt(vx * vx + vy * vy + vz * vz) + 1e-4; if (v < 3.2) { const g = (3.2 - v) * 5 / v; M.push(i, vx * g, vy * g, vz * g); } }
      M.amp[i] = M.u[i] > SAILFISH.U * 1.25 || M.goal[i] > M.u[i] ? 1 : .55 + .45 * Math.max(0, Math.sin(ph * .9 + i * 2)); M.step(i, dt);
      const e = 1 - Math.exp(-dt * 3.5); D[k] += (raise - D[k]) * e; D[k + 1] += (col - D[k + 1]) * e * .6; D[k + 2] += (slash - D[k + 2]) * Math.min(1, dt * 40);
    }
    B.alarm += (hot - B.alarm) * (1 - Math.exp(-dt * (hot ? 1.5 : .25)));
    B.step(dt, ph, foes, nf, cam); sw.commit(cam); fit(sw); sail.commit(cam); crowd.look(cam);
    ctx.baitBall[0] = c[0]; ctx.baitBall[1] = c[1]; ctx.baitBall[2] = c[2]; focus[0] = who[0]; focus[1] = who[1]; focus[2] = who[2];
  } };
}

// ==== dive 2: lanternfish on their way up from the deep
function dusk(ctx) {
  const objects = [], jobs = [], N = ctx.quality < .5 ? 130 : 210, focus = new Float32Array(3), mem = new Memory(ctx), R = (a, b) => a + (b - a) * mem.luck(), HI = 3.4, OUT = 3.7;
  const sw = ctx.swarm({ n: N, radius: LANTERN.L * .6, dist: [1.3, 3.2], cap: [14, 60], mat: coat(ctx, LANTERN, { pec: [.050, -.045, .285], fold: .4, eye: [.026, .092, .043], iris: [.10, .20, .22], pupil: .62, mouth: [-.030, .150, -.10], gill: .255, tint: '', eyes: 'c*=t.x;em=vec3(.03,.22,.20)*(1.-smoothstep(.25,.62,r))*sq(max(dot(V,n),0.))*t.x*.35;' }, SKIN.lantern) }), geos = []; objects.push(...sw.objects);
  for (const k of [.95, .45, .2]) jobs.push(() => { geos.push(G.lantern(k)); if (geos.length == 3) sw.setGeo(geos); });
  const m = new Movers(ctx, N, LANTERN, sw), hash = new Hash(N, 1.0), A = m.A, D = sw.D, fl = new Float32Array(N * 2); let frame = 0;
  const drop = (i, y) => { const a = R(0, 6.283), r = Math.pow(R(.06, 1), .62) * OUT; m.place(i, Math.cos(a) * r, y, Math.sin(a) * r, R(-1, 1), R(.2, .9), R(-1, 1), R(.62, 1.15)); };
  for (let i = 0; i < N; i++) { drop(i, R(-HI, HI)); D[i * 4] = 0; D[i * 4 + 1] = R(.6, 1.1); D[i * 4 + 2] = 0; fl[i * 2] = R(0, 30); fl[i * 2 + 1] = R(4, 60); }
  mem.keep(m, D, fl);
  return { objects, jobs, dive: 2, focus, _t: { lantern: m }, start() { mem.start(); frame = 0; }, setQuality(q) { sw.n = q < .5 ? Math.min(N, 130) : N; }, update(dt, time, cam) {
    time = mem.step(dt); frame++; hash.build(A, N); const H = m.H;
    for (let i = 0; i < N; i++) {
      const k = i * 4, x = A[k] - cam[0], y = A[k + 1] - cam[1], z = A[k + 2] - cam[2], s = m.sd[i], d = Math.sqrt(x * x + z * z);
      if ((i + frame) % 4 == 0 || dt > .06) { m.clear(i);
        // up in steps: a climb, then a rest (Kaartvedt; the pauses are shortened here from 36 to 69 s to about 15)
        const c = Math.sin(time * .16 + s), up = c > -.35 ? 1 : 0; m.push(i, 0, up ? (.75 - H[i * 3 + 1]) * .05 : (-.05 - H[i * 3 + 1]) * .05, 0); m.wander(i, time, .012); hash.flock(m, i, .22, .6, .95, .10, .022, .010, 7);
        if (d > OUT * .85) m.push(i, -x / d * .05, 0, -z / d * .05); if (ctx.shy) m.avoid(i, cam[0], cam[1], cam[2], .75, 5, 1.4);
        const close = Math.max(0, 1 - Math.sqrt(x * x + y * y + z * z) / 1.15) * ctx.shy; m.goal[i] = up ? LANTERN.U * (1 + .25 * Math.sin(s)) + close * .35 : .006 + close * .35; m.amp[i] = up ? .9 : .12 + close; }
      m.step(i, dt);
      if (y > HI) { drop(i, cam[1] - HI); A[k] += cam[0]; A[k + 2] += cam[2]; } // gone into the dark above: another comes from below
      const e = Math.max(0, Math.min(1, (HI - Math.abs(A[k + 1] - cam[1])) / 1.2)); D[k] = e;
      fl[i * 2 + 1] -= dt; if (fl[i * 2 + 1] < 0) { fl[i * 2 + 1] = 14 + 50 * Math.abs(Math.sin(s * 7 + time)); D[k + 2] = 1; } D[k + 2] *= Math.exp(-dt * 3.2); // now and then the tail organ flashes
    }
    sw.commit(cam); fit(sw); focus[0] = A[0]; focus[1] = A[1]; focus[2] = A[2];
  } };
}
export { SARDINE, CLOWN, TANG, BUTTER, IDOL, PARROT, ANTHIAS, SHARK, LANTERN, SAILFISH, anatomy, veil, coat, G, SKIN, Troop }; // for crowd.js and the more-*.js modules
