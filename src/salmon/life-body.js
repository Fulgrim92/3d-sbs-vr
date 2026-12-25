// Bodies of the four-legged animals of The Salmon Run: grizzly bear, spirit bear, grey wolf, black-tailed deer, river otter.
//
// The method is that of ski/life-body.js (The Descent), copied with changes: flesh is a smooth union of tapered capsules hung on the bones (a distance field), lofts
// send rays out to that common surface, every vertex follows up to four bones, and the coat is painted in JS into one atlas per kind.
//
// Sources: Mammalian Species accounts (Ursus arctos 439, Ursus americanus 647, Canis lupus 37, Odocoileus hemionus 219, Lontra canadensis 730) and field guides: a coastal
// grizzly stands .95 to 1.2 m at the shoulder, 1.8 to 2.2 m long, and over 2.4 m upright; an otter is 1.1 m long with its tail. Lengths of single bones inside those outlines
// and all colours are estimates by eye after photographs.
import { InstancedBufferGeometry, BufferAttribute } from 'three';
import { ball, tube, normals } from '../ocean/mesh.js';

export const PI = Math.PI, cl = (x, a, b) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => a - Math.round(a / (2 * PI)) * 2 * PI, unit = (v) => { const l = 1 / Math.hypot(...v); return v.map((x) => x * l); };
// the same bones for all. Right side is +x; a left bone comes first, its right twin follows after the whole left leg
export const PEL = 0, LOIN = 1, CH = 2, NK1 = 3, NK2 = 4, HEAD = 5, JAW = 6, EARL = 7, EARR = 8, FL = 9, HL = 19, TAIL = 27, NB = 35, TW = 80; // front leg: shoulder blade, upper arm, forearm, hand, toes; hind leg: thigh, shank, foot, toes

// ---- the animals. flesh: [group (0 trunk, 1 foreleg, 2 hind leg), bone in the leg, a xyz, radius, b xyz, radius, squash in x, blend]; legs are given for the right side
// lofts: group, side, centre line, rows, columns, rounded rows at start and end, atlas rectangle
const lofts = (body, head, tail, max, k = 1, hs = [18, 24]) => [
  { g: 0, pts: body, seg: [Math.round(34 * k), 28], cap: [4, 0], r: [0, 0, 400, 280], max }, { g: 0, pts: head, seg: hs, cap: [0, 5], r: [0, 280, 190, 232], head: 1 }, { g: 0, pts: tail, seg: [Math.round(18 * k), 12], cap: [0, 4], r: [400, 0, 112, 280], tail: 1 },
  ...[1, 2].flatMap((g) => [-1, 1].map((side, i) => ({ g, side, pts: g == 1 ? 'front' : 'hind', seg: [22, 12], cap: [0, 3], r: [190 + 80 * (g * 2 - 2 + i), 280, 80, 232] })))];
const paws = (g, b, x, y, z, r, w) => [-1, -.34, .34, 1].map((k) => [g, b, x + k * w, y, z - Math.abs(k) * r * .9, r, x + k * w * 1.06, y - r * .1, z + r * .8 - Math.abs(k) * r * .7, r * .9, 1, r * .45]);
const hoof = (g, b, x, y, z, r) => [-1, 1].map((k) => [g, b, x + k * r * .55, y + r * .9, z, r, x + k * r * .6, y + r * .25, z + r * 1.3, r * .72, .8, r * .3]);

// a big male of the coast in autumn: hump over the shoulder blades as the highest point, neck as thick as the head, dished face, deep belly, trousers down to the heel, five long claws.
// Head from nose to occiput .20 of nose to rump, nose to eye .45 of the head, head .65 as wide as long (estimates from general knowledge, checked by eye against two photographs)
const bear = (p) => ({
  L: 1.0, tau: .034, rmax: .50, A: [0, .78, .34], B: [0, .80, -.44], plant: 1, flex: .20,
  ax: { joints: [[0, .84, -.68], [0, .88, -.22], [0, .88, .05], [0, .85, .42], [0, .895, .58], [0, .935, .735]], hw: [.05, .16, .16, .12, .09, .06], lean: .35, y0: .86 },
  tail: { z: -.70, y: .80, d: .010 }, jaw: [0, .884, .835], ear: [p.ex, p.ey, .752], muz: [0, .880, 1.114], earH: .03,
  front: [[.10, 1.00, .22], [.175, .73, .41], [.188, .49, .265], [.172, .150, .32], [.165, .060, .375], [.165, 0, .42]],
  hind: [[.14, .78, -.46], [.205, .47, -.29], [.172, .125, -.515], [.165, .062, -.36], [.165, 0, -.30]],
  flesh: [
    [0, 0, 0, .745, .36, .245, 0, .672, .03, .282 * p.fat, .95, .14], [0, 0, 0, .672, .03, .282 * p.fat, 0, .700, -.30, .276 * p.fat, 1.0, .14], [0, 0, 0, .735, -.34, .255, 0, .745, -.53, .222, 1.02, .14],
    [0, 0, 0, p.hump, .33, .110, 0, p.hump - .035, .16, .115, 1.15, .16], [0, 0, 0, .895, .06, .090, 0, .890, -.44, .098, 1.2, .14],
    [0, 0, 0, .835, .44, .222, 0, .920, .695, .152, .95, .12], [0, 0, 0, .715, .46, .165, 0, .845, .70, .122, .95, .12], [0, 0, .060, .880, .690, .095, .064, .890, .765, .074, 1, .07], // neck, throat, ruff on the cheeks
    // head: skull, cheeks, muzzle, bridge, jaw, brows, nose
    [0, 0, 0, .950, .755, .112, 0, .950, .838, .096, 1.08, .05], [0, 0, .052, .972, .750, .098, .043, .976, .852, .076, 1, .035], [0, 0, .066, .915, .800, .070, .044, .905, .905, .055, 1, .05], [0, 0, 0, .908, .900, .066, 0, .899, 1.040, .053, .98, .035],
    [0, 0, 0, p.brow, .885, .042, 0, .926, 1.055, .030, 1.15, .035], [0, 0, 0, .862, .855, .046, 0, .853, 1.012, .032, 1.10, .020], [0, 0, .040, 1.004, .882, .026, .066, .992, .856, .026, 1, .022], [0, 0, 0, .918, 1.072, .032, 0, .915, 1.100, .026, 1.25, .010],
    [0, 0, 0, .800, -.70, .055, 0, .775, -.765, .034, 1, .05],
    [1, 0, .125, .930, .245, .110, .168, .760, .385, .148, .84, .11], [1, 1, .172, .745, .395, .145, .190, .520, .275, .112, .92, .08], [1, 2, .188, .530, .230, .068, .186, .420, .262, .070, 1, .08], [1, 2, .188, .505, .275, .112, .174, .175, .320, .081, .98, .05], [1, 3, .172, .150, .322, .080, .168, .080, .360, .074, 1.08, .03],
    [1, 4, .165, .064, .378, .068, .165, .054, .425, .060, 1.40, .03], ...[-2, -1, 0, 1, 2].map((k) => [1, 4, .165 + k * .038, .043, .450 - Math.abs(k) * .012, .032, .165 + k * .040, .034, .498 - k * k * .008, .027, 1, .012]),
    [2, 0, .135, .745, -.420, .200, .197, .505, -.312, .145, .84, .12], [2, 0, .130, .700, -.545, .175, .185, .405, -.462, .108, .88, .12], [2, 1, .202, .475, -.312, .124, .176, .190, -.482, .082, .94, .06], [2, 2, .172, .098, -.512, .070, .166, .068, -.385, .066, 1.12, .04],
    [2, 3, .165, .062, -.365, .064, .165, .052, -.315, .057, 1.38, .03], ...[-2, -1, 0, 1, 2].map((k) => [2, 3, .165 + k * .036, .040, -.292 - Math.abs(k) * .012, .030, .165 + k * .038, .032, -.250 - k * k * .008, .025, 1, .012])],
  mouth: [.869, .880], lofts: lofts([[0, .790, -.60], [0, .750, -.42], [0, .705, -.10], [0, .720, .14], [0, .775, .32], [0, .835, .48], [0, .885, .61], [0, .925, .75]], [[0, .925, .700], [0, .940, .800], [0, .920, .890], [0, .895, 1.024]], [[0, .800, -.68], [0, .780, -.75]], .40, 1.25, [21, 28]),
  eyeAt: [[0, .964, .800], [.435, .09, .90], .0118, .0058], eyeF: [.46, .06, .88], ears: [p.ear * .98, p.ear, [.44, .89, -.10], [.38, .02, .92], .022, .04], neck0: -.12, tilt: .12, hang: .16, heavy: 1, ...p.x
});
const bite = () => { const T = [-1, 1].flatMap((m) => [[[[.025, .890, 1.026, .0080], [.026, .874, 1.032, .0066], [.026, .855, 1.032, .0012]], HEAD], [[[.022, .850, 1.010, .0075], [.023, .868, 1.018, .0062], [.023, .885, 1.019, .0012]], JAW]].map(([P, b]) => { const c = tube({ pts: P.map((p) => [p[0] * m, p[1], p[2], p[3]]), seg: [4, 5] }); c.id = 3; c.bone = b; for (let k = 0; k < c.q.length; k += 4) { c.q[k] = 0; c.q[k + 1] = 1; } return c; })), t = ball({ sub: 1 }); // four canines and the tongue
  for (let v = 0, k = 0; v < t.p.length; v += 3, k += 4) { t.p[v] *= .024; t.p[v + 1] = .862 + t.p[v + 1] * .009; t.p[v + 2] = .945 + t.p[v + 2] * .066; t.q[k] = t.q[k + 1] = 0; } t.n = null; t.id = 3; t.bone = JAW; return [...T, t]; };
// water running off: drops that hang at the lowest hairs of belly, flanks, elbows, throat and chin and fall (V_SKIN moves them); q = moment and pace of each
const DRIP = [[CH, .10, .47, .22], [CH, -.12, .46, .12], [CH, .02, .44, .30], [CH, .17, .52, .10], [CH, -.19, .55, .18], [LOIN, .04, .42, -.02], [LOIN, -.09, .43, -.08], [LOIN, .16, .47, -.05], [LOIN, -.21, .52, .02], [PEL, .02, .45, -.22], [PEL, .13, .47, -.30], [PEL, -.15, .48, -.26], [NK1, .02, .60, .50], [NK1, -.08, .62, .46], [NK2, .05, .76, .66], [JAW, .008, .828, .955], [JAW, -.014, .832, .93], [FL + 6, .19, .47, .20], [FL + 1, -.19, .47, .20], [FL + 7, .18, .30, .24], [FL + 2, -.18, .32, .24], [HL + 4, .20, .42, -.44], [HL, -.20, .42, -.44], [CH, .26, .70, .12], [CH, -.26, .72, .05], [PEL, .27, .72, -.30], [PEL, -.27, .70, -.36]];
const drips = () => DRIP.flatMap(([b, x, y, z], i) => [0].map((n) => { const e = ball({ r: 1, sub: 0 }), k0 = (i * .618 + n * .5) % 1, k1 = (i * .37 + n * .21) % 1; for (let v = 0, k = 0; v < e.p.length; v += 3, k += 4) { e.n = null; e.w = e.w || []; e.w.push(e.p[v], e.p[v + 1], e.p[v + 2]); e.p[v] = x + .05 * n * Math.cos(i * 2.4); e.p[v + 1] = y; e.p[v + 2] = z + .05 * n * Math.sin(i * 2.4); e.q[k] = k0; e.q[k + 1] = k1; } e.id = 6; e.bone = b; return e; }));
const claws = (len) => () => bite().concat(drips(),  [-1, 1].flatMap((m) => [-2, -1, 0, 1, 2].flatMap((k) => { const f = [[m * (.165 + k * .039), .040, .505 - k * k * .008, .0085], [m * (.165 + k * .040), .041, .530 - k * k * .008, .0085], [m * (.165 + k * .041), .030, .530 + len * .6 - k * k * .008, .0062], [m * (.165 + k * .041), .010, .530 + len - k * k * .008, .0012]], c = tube({ pts: f, seg: [6, 6] }); c.id = 3; c.bone = (m < 0 ? FL : FL + 5) + 4;
  const g = f.map((p) => [p[0] * .985, p[1] - .004, p[2] - .742, p[3] * .9]), d = tube({ pts: g, seg: [5, 6] }); d.id = 3; d.bone = (m < 0 ? HL : HL + 4) + 3; return [c, d]; })));
export const BEAR = bear({ hump: .985, brow: .938, fat: 1, ear: .047, ex: .122, ey: 1.050, x: { id: 0, fur: .085, st: 1.25, extra: claws(.062) } });
// the spirit bear is a black bear with a white coat: no hump, straight face, taller ears, shorter claws. In the grizzly's measures; it is drawn at .80
export const KERM = bear({ hump: .915, brow: .962, fat: .94, ear: .060, ex: .112, ey: 1.072, x: { id: 1, fur: .070, st: 1.25, extra: claws(.030) } });
const horn = (P, seg, id, ridge) => [-1, 1].map((m) => { const h = tube({ pts: P.map((p) => [p[0] * m, p[1], p[2], p[3]]), seg, ridge }); h.id = id; h.bone = HEAD; return h; });
// the wolf, from the table of dogs of The Descent
const canid = (p) => ({
  L: .70, tau: .016, A: [0, .64, .22], B: [0, .64, -.36],
  rmax: .34, ax: { joints: [[0, .66, -.49], [0, .69, -.16], [0, .69, .03], [0, .66, .30], [0, .735, .425], [0, .805, .525]], hw: [.03, .10, .10, .06, .05, .035], lean: .4, y0: .66 },
  tail: { z: -.49, y: .665, d: p.tail / 8 }, jaw: [0, .785, .610], ear: [.052 * p.hd, .912 + p.ear * .35 + (p.hd - 1) * .06, .535], earH: p.ear * .5,
  front: [[.055, .765, .155], [.085, .595, .285], [.092, .450, .165], [.080, .185, .200], [.080, .055, .218], [.080, 0, .250]],
  hind: [[.075, .655, -.36], [.105, .455, -.240], [.085, .235, -.470], [.085, .052, -.430], [.085, 0, -.395]],
  flesh: [
    [0, 0, 0, .605, .24, .142, 0, .598, .04, .148, .70, .06], [0, 0, 0, .598, .02, .146, 0, .640, -.22, .108, .76, .06], [0, 0, 0, .665, -.24, .108, 0, .662, -.42, .082, .85, .06], [0, 0, 0, .745, .16, .050, 0, .730, -.36, .046, 1, .06],
    [0, 0, 0, .660, .27, .128 * p.mane, 0, .785, .485, .094 * p.mane, .86, .06], [0, 0, 0, .590, .33, .088 * p.mane, 0, .735, .480, .078 * p.mane, .86, .06], // neck and mane
    [0, 0, 0, .832, .535, .070 * p.hd, 0, .835, .590, .058 * p.hd, 1.08, .04], [0, 0, .044 * p.hd, .800, .545, .052 * p.hd, .028 * p.hd, .800, .620, .036 * p.hd, 1, .03], [0, 0, 0, .806, .625, .041 * p.muz, 0, .794, .745, .0285 * p.muz, .95, .025], [0, 0, 0, .832, .620, .023 * p.hd, 0, .811, .752, .0155, 1.1, .02], [0, 0, 0, .782, .605, .026 * p.hd, 0, .776, .725, .0170 * p.muz, 1, .015], [0, 0, .027, .857, .600, .017, .036, .850, .585, .015, 1, .016], [0, 0, 0, .806, .752, .0165, 0, .806, .766, .0135, 1.1, .006],
    [0, 0, 0, .665, -.44, .046, 0, .665, -.49 - p.tail * .25, p.brush * .85, 1, .05], [0, 0, 0, .665, -.49 - p.tail * .25, p.brush * .85, 0, .665, -.49 - p.tail * .68, p.brush, 1, .03], [0, 0, 0, .665, -.49 - p.tail * .68, p.brush, 0, .665, -.49 - p.tail * .97, p.brush * .35, 1, .03],
    [1, 0, .062, .720, .180, .045, .086, .605, .275, .064, .76, .05], [1, 1, .086, .600, .278, .062, .092, .465, .180, .046, .8, .045], [1, 2, .092, .450, .168, .044, .081, .200, .200, .0275 * p.leg, .95, .03], [1, 3, .080, .185, .200, .0275 * p.leg, .080, .062, .218, .0265 * p.leg, 1.05, .02], [1, 4, .080, .040, .224, .031, .080, .033, .254, .028, 1.15, .02], ...paws(1, 4, .080, .019, .272, .0165, .026),
    [2, 0, .070, .630, -.325, .094, .098, .470, -.255, .056, .74, .05], [2, 0, .068, .620, -.415, .076, .090, .400, -.390, .038, .74, .05], [2, 1, .102, .455, -.250, .050, .086, .255, -.450, .030 * p.leg, .85, .035], [2, 2, .085, .235, -.466, .0275 * p.leg, .085, .062, -.432, .0255 * p.leg, 1, .025], [2, 3, .085, .038, -.426, .030, .085, .032, -.396, .027, 1.15, .02], ...paws(2, 3, .085, .018, -.378, .0160, .025)],
  lofts: lofts([[0, .665, -.45], [0, .655, -.28], [0, .615, -.05], [0, .610, .10], [0, .625, .23], [0, .670, .33], [0, .740, .43], [0, .800, .53]], [[0, .790, .490], [0, .822, .560], [0, .812, .630], [0, .799, .740]], [[0, .665, -.46], [0, .665, -.49 - p.tail * .5], [0, .665, -.49 - p.tail * .98]], .19),
  eyeAt: [[0, .828, .575], [.50, .28, .82], .0125, .0075], eyeF: [.50, .15, .85], ears: [p.earW, p.ear, [.30, .94, -.08], [.36, -.06, .92], .020, .62], muz: [0, .806, .785], neck0: -.12, tilt: .05, ...p.x
});
export const WOLF = canid({ tail: .46, ear: .049, earW: .037, muz: 1.52, hd: 1.36, mane: 1.40, brush: .068, leg: 1.16, x: { id: 2, fur: .080, hang: .20 } });
// deer in the measures of a red deer (The Descent), drawn at .72 with small antlers or none: the black-tailed deer of the coast
export const DEER = {
  id: 4, L: 1.0, fur: .042, tau: .024, A: [0, .97, .34], B: [0, .99, -.46],
  ax: { joints: [[0, 1.03, -.64], [0, 1.05, -.20], [0, 1.05, .06], [0, .99, .43], [0, 1.22, .585], [0, 1.44, .720]], hw: [.05, .12, .12, .09, .08, .045], lean: .8, y0: 1.0 },
  tail: { z: -.64, y: 1.03, d: .019 }, jaw: [0, 1.395, .825], ear: [.085, 1.525, .700], muz: [0, 1.325, 1.075], earH: .02,
  front: [[.075, 1.140, .240], [.130, .870, .435], [.128, .690, .270], [.108, .385, .300], [.108, .112, .296], [.108, 0, .345]],
  hind: [[.105, 1.000, -.46], [.155, .735, -.315], [.118, .500, -.610], [.118, .122, -.545], [.118, 0, -.492]],
  flesh: [
    [0, 0, 0, .915, .35, .212, 0, .895, .05, .225, .72, .08], [0, 0, 0, .895, .02, .225, 0, .935, -.34, .195, .78, .08], [0, 0, 0, .985, -.38, .180, 0, .995, -.56, .132, .90, .08], [0, 0, 0, 1.115, .24, .055, 0, 1.105, -.50, .058, 1, .08],
    [0, 0, 0, .970, .40, .165, 0, 1.380, .670, .088, .76, .08], [0, 0, 0, .860, .46, .115, 0, 1.230, .665, .085, .74, .08],
    [0, 0, 0, 1.462, .735, .075, 0, 1.445, .830, .064, .94, .05], [0, 0, 0, 1.415, .845, .055, 0, 1.335, 1.035, .037, .86, .04], [0, 0, 0, 1.385, .800, .052, 0, 1.310, .990, .030, .82, .035], [0, 0, .046, 1.460, .815, .022, .036, 1.430, .870, .016, 1, .02],
    [0, 0, 0, 1.030, -.62, .042, 0, .945, -.755, .024, 1, .04],
    [1, 0, .080, 1.080, .265, .065, .125, .885, .420, .092, .70, .08], [1, 1, .125, .870, .425, .088, .128, .705, .280, .060, .8, .06], [1, 2, .128, .690, .275, .058, .109, .400, .300, .036, .9, .035], [1, 3, .108, .385, .300, .035, .108, .130, .297, .026, .95, .02], [1, 4, .108, .110, .299, .031, .108, .065, .325, .028, 1, .015], ...hoof(1, 4, .108, 0, .336, .029),
    [2, 0, .092, .975, -.405, .145, .145, .760, -.330, .082, .70, .08], [2, 0, .092, .960, -.525, .115, .128, .670, -.520, .050, .70, .08], [2, 1, .148, .740, -.325, .072, .121, .530, -.585, .040, .85, .045], [2, 2, .118, .502, -.607, .038, .118, .140, -.548, .027, .95, .02], [2, 3, .118, .120, -.542, .031, .118, .065, -.512, .028, 1, .015], ...hoof(2, 3, .118, 0, -.501, .029)],
  lofts: lofts([[0, .995, -.56], [0, .970, -.36], [0, .915, 0], [0, .925, .22], [0, .970, .37], [0, 1.080, .485], [0, 1.250, .590], [0, 1.440, .710]], [[0, 1.450, .700], [0, 1.435, .820], [0, 1.375, .940], [0, 1.328, 1.030]], [[0, 1.030, -.61], [0, .950, -.75]], .26),
  eyeAt: [[0, 1.447, .820], [1, .12, .15], .0200, .002], eyeF: [.88, .10, .35], ears: [.040, .098, [.86, .46, -.22], [.35, .05, .92], .024, .72], neck0: -.34, tilt: .32, hoof: 1
};
DEER.extra = () => { const A = (P) => horn(P, [12, 6], 4); return [ // main beam, brow, bez and trez tines, crown
  ...A([[.040, 1.520, .720, .024], [.080, 1.640, .660, .021], [.200, 1.800, .570, .019], [.330, 1.980, .540, .018], [.395, 2.170, .580, .016], [.400, 2.300, .640, .013], [.385, 2.400, .690, .004]]), ...A([[.050, 1.555, .715, .018], [.085, 1.570, .820, .015], [.115, 1.635, .930, .010], [.125, 1.730, .975, .003]]), ...A([[.075, 1.625, .670, .015], [.130, 1.670, .770, .012], [.170, 1.765, .860, .003]]),
  ...A([[.245, 1.860, .555, .016], [.330, 1.905, .650, .012], [.390, 2.010, .730, .003]]), ...A([[.392, 2.150, .575, .015], [.480, 2.260, .570, .011], [.530, 2.390, .600, .003]]), ...A([[.400, 2.190, .590, .014], [.400, 2.290, .500, .010], [.420, 2.420, .455, .003]])]; };
// river otter, in metres times 2 (drawn at .5): long and low, flat head, thick tapering tail
export const OTTER = {
  id: 5, L: .5, fur: .022, tau: .014, plant: 1, A: [0, .30, .24], B: [0, .31, -.36], flex: .55,
  ax: { joints: [[0, .32, -.56], [0, .34, -.20], [0, .33, .02], [0, .31, .32], [0, .35, .44], [0, .39, .54]], hw: [.05, .12, .12, .07, .06, .03], lean: .3, y0: .32 },
  tail: { z: -.56, y: .32, d: .100 }, jaw: [0, .365, .600], ear: [.072, .435, .555], muz: [0, .385, .745], earH: .010,
  front: [[.060, .360, .20], [.085, .255, .285], [.098, .150, .215], [.095, .050, .250], [.095, .024, .275], [.095, 0, .295]],
  hind: [[.075, .290, -.36], [.110, .165, -.290], [.100, .055, -.400], [.100, .024, -.330], [.100, 0, -.290]],
  flesh: [
    [0, 0, 0, .275, .24, .110, 0, .280, .0, .122, 1.0, .05], [0, 0, 0, .280, 0, .122, 0, .290, -.30, .125, 1.0, .05], [0, 0, 0, .295, -.32, .122, 0, .305, -.50, .098, 1.0, .05], [0, 0, 0, .290, .28, .105, 0, .375, .52, .082, 1.02, .05],
    [0, 0, 0, .390, .545, .072, 0, .390, .610, .061, 1.30, .03], [0, 0, 0, .380, .640, .052, 0, .376, .695, .041, 1.28, .025], [0, 0, .034, .366, .680, .031, .029, .366, .703, .027, 1, .014], [0, 0, 0, .352, .610, .034, 0, .350, .682, .022, 1.2, .015], [0, 0, 0, .390, .715, .021, 0, .388, .732, .016, 1.25, .008],
    [0, 0, 0, .310, -.52, .080, 0, .312, -.80, .058, 1.05, .05], [0, 0, 0, .312, -.80, .058, 0, .314, -1.10, .036, 1.05, .03], [0, 0, 0, .314, -1.10, .036, 0, .316, -1.36, .014, 1, .03],
    [1, 0, .055, .320, .215, .058, .080, .255, .275, .055, .85, .04], [1, 1, .085, .255, .280, .052, .096, .160, .220, .040, .9, .03], [1, 2, .097, .150, .216, .038, .096, .060, .247, .028, 1, .02], [1, 3, .095, .050, .250, .027, .095, .030, .270, .026, 1.1, .015], [1, 4, .095, .022, .278, .024, .095, .016, .310, .017, 1.7, .012],
    [2, 0, .070, .275, -.340, .085, .105, .180, -.295, .056, .85, .05], [2, 1, .110, .165, -.292, .050, .101, .070, -.390, .030, .9, .03], [2, 2, .100, .048, -.398, .029, .100, .028, -.340, .027, 1.2, .015], [2, 3, .100, .024, -.330, .026, .100, .015, -.275, .018, 1.9, .012]],
  lofts: lofts([[0, .300, -.52], [0, .290, -.36], [0, .280, -.10], [0, .280, .10], [0, .290, .26], [0, .318, .36], [0, .350, .44], [0, .385, .54]], [[0, .380, .500], [0, .390, .570], [0, .380, .640], [0, .376, .695]], [[0, .312, -.50], [0, .313, -.85], [0, .316, -1.35]], .16, 1.1),
  eyeAt: [[0, .405, .640], [.62, .42, .66], .0105, .0045], eyeF: [.62, .40, .68], ears: [.018, .018, [.60, .75, -.20], [.60, .05, .80], .006, .05], neck0: -.10, tilt: .02
};
export const KINDS = [BEAR, KERM, WOLF, DEER, OTTER];
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mid = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
for (const S of KINDS) {
  const F = S.front, H = S.hind, k = F[1][1] * .07; S.lf0 = gap(F[1], F[2]); S.lf1 = gap(F[2], F[3]); S.lh0 = gap(H[0], H[1]); S.lh1 = gap(H[1], H[2]); S.LB = S.A[2] - S.B[2];
  S.front2 = [mid(F[0], F[1], .42), F[1], F[2], F[3], F[4], [F[5][0], k, F[5][2] + .008]]; S.front2[0][0] += .012; S.hind2 = [mid(H[0], H[1], .05), mid(H[0], H[1], .5), mid(H[1], H[2], .06), H[2], H[3], [H[4][0], k, H[4][2] + .010]]; S.hind2[2][0] -= .006;
  const [, a, b] = S.ax.joints; S.loin = [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; S.earJ = [S.ear[0], S.ear[1] - S.earH, S.ear[2]]; S.tj = Array.from({ length: 9 }, (_, i) => [0, S.tail.y, S.tail.z - S.tail.d * i]);
}

// ---- distance field
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function prim(f, x, y, z) {
  const sx = 1 / f[10], ax = f[2] * sx, ay = f[3], az = f[4], bx = f[6] * sx - ax, by = f[7] - ay, bz = f[8] - az, px = x * sx - ax, py = y - ay, pz = z - az, t = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9), 0, 1), dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  return (Math.sqrt(dx * dx + dy * dy + dz * dz) - mix(f[5], f[9], t)) * Math.min(1, f[10]);
}
function field(F, x, y, z, g) { x = Math.abs(x); let d = 9; for (let i = 0; i < F.length; i++) { const f = F[i]; if (g != null && f[0] != g) continue; const e = prim(f, x, y, z); if (e < d + f[11]) d = smin(d, e, f[11]); } return d; }
function march(F, o, d, g) { let t = 0; for (let i = 0; i < 26; i++) { const e = field(F, o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t, g); t -= e * .9; if (Math.abs(e) < 2e-4 || t < 0) break; } return Math.max(t, 0); }

// ---- one loft: rays from a centre line to the skin. Fills pos, nor, uv, bones; keeps the grid for the coat painter
function loftOf(S, l) {
  const F = S.flesh, src = typeof l.pts == 'string' ? S[l.pts + '2'].map((p) => [p[0] * l.side, p[1], p[2]]) : l.pts, N = src.length - 1, len = [0]; for (let i = 0; i < N; i++) len.push(len[i] + Math.hypot(src[i + 1][0] - src[i][0], src[i + 1][1] - src[i][1], src[i + 1][2] - src[i][2]));
  const at = (t) => { t = cl(t, 0, 1) * len[N]; let i = 0; while (i < N - 1 && t > len[i + 1]) i++; const x = (t - len[i]) / (len[i + 1] - len[i]), a = src[i], b = src[i + 1], p = src[Math.max(0, i - 1)], q = src[Math.min(N, i + 2)], x2 = x * x, x3 = x2 * x; return a.map((_, c) => (2 * x3 - 3 * x2 + 1) * a[c] + (x3 - 2 * x2 + x) * (b[c] - p[c]) * .5 + (3 * x2 - 2 * x3) * b[c] + (x3 - x2) * (q[c] - a[c]) * .5); };
  const [nr, nc] = l.seg, [c0, c1] = l.cap, R = []; for (let i = 0; i < c0; i++) R.push([0, -(1 - i / c0) * .5 * PI]); for (let i = 0; i <= nr; i++) R.push([i / nr, 0]); for (let i = 1; i <= c1; i++) R.push([1, i / c1 * .5 * PI]);
  const G = { l, nr: R.length, nc: nc + 1, p: [], n: [], out: [], f: [], ao: [], mo: {} };
  return { G, rows: R.length, row(i) {
    const [t, tilt] = R[i], o = at(t), a = at(t - .03), b = at(t + .03); let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], k = 1 / Math.hypot(tx, ty, tz); tx *= k; ty *= k; tz *= k;
    let ux = 1 - tx * tx, uy = -tx * ty, uz = -tx * tz; k = 1 / Math.hypot(ux, uy, uz); ux *= k; uy *= k; uz *= k; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, ct = Math.cos(tilt), st = Math.sin(tilt), d = [0, 0, 0];
    const dir = (an) => { const c = Math.cos(an) * ct, s = Math.sin(an) * ct; d[0] = ux * c + vx * s + tx * st; d[1] = uy * c + vy * s + ty * st; d[2] = uz * c + vz * s + tz * st; };
    // a mouth that can open: four columns on each side keep to the lips, two of them are folded inwards and make the hollow of the mouth
    const mo = l.head && S.mouth && o[2] > S.mouth[1] - .07 && tilt < 1.3 ? S.mouth[0] : 0, JL = 4, open = mo && sm(S.mouth[1] - .005, S.mouth[1] + .04, o[2]); let aL = 0, aU = 0; if (mo) { const lip = (y) => { let a = -.5 * PI, b = .5 * PI; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; dir(m); if (o[1] + d[1] * march(F, o, d) < y) a = m; else b = m; } return (a + b) / 2; }; aL = lip(mo - .0012); aU = lip(mo + .0012); }
    if (l.head && S.mouth && tilt > 1.3) { dir(0); const r = march(F, o, d), P = [0, o[1] + d[1] * r, o[2] + d[2] * r], y = S.mouth[0], q = [0, y - .0012, o[2]], z = q[2] + march(F, q, [0, 0, 1]); // the tip: upper lip under the nose, lower lip on the jaw
      for (let j = 0; j <= nc; j++) { const i = j > nc / 2 ? nc - j : j, f = i <= JL ? 0 : i < JL + 3 ? i - JL : 3; if (f == 0) { G.p.push(0, y - .0012, z); G.n.push(0, -.3, .95); } else if (i == JL + 3) { G.p.push(0, y + .0012, z + .004); G.n.push(0, -.2, .97); } else if (f == 3) { G.p.push(...P); G.n.push(0, 0, 1); } else { G.p.push(0, y + (f == 1 ? -.009 : .009), z - .06); G.n.push(0, f == 1 ? 1 : -1, 0); G.mo[G.p.length / 3 - 1] = 1; } G.out.push(1); G.f.push(0); G.ao.push(f % 3 ? .5 : 1); } return; }
    for (let j = 0; j <= nc; j++) {
      let an = (j % nc / nc - .25) * 2 * PI, fold = 0; if (mo) { const m = j > nc / 2, i = m ? nc - j : j; an = i <= JL ? mix(-.5 * PI, aL, i / JL) : i < JL + 3 ? (fold = i - JL, fold == 1 ? aL : aU) : mix(aU, .5 * PI, (i - JL - 3) / (nc / 2 - JL - 3)); if (m) an = PI - an; } dir(an);
      const own = march(F, o, d, l.g), all = own > 0 ? march(F, o, d) : 0, r = Math.min(all, own + .035, tilt ? l.max || 1 : S.rmax || .34), x = o[0] + d[0] * r, y = o[1] + d[1] * r, z = o[2] + d[2] * r, e = .003;
      if (fold && open > 0) { const u = fold == 1 ? -1 : 1; G.p.push(x * mix(1, .45, open), mo + u * mix(.0012, .009, open), z - (.014 + .03 * Math.sin(tilt)) * open); G.n.push(0, -u, 0); G.out.push(1); G.f.push(0); G.ao.push(.5); G.mo[G.p.length / 3 - 1] = open; continue; }
      let nx = field(F, x + e, y, z) - field(F, x - e, y, z), ny = field(F, x, y + e, z) - field(F, x, y - e, z), nz = field(F, x, y, z + e) - field(F, x, y, z - e); const q = 1 / (Math.hypot(nx, ny, nz) || 1);
      G.p.push(x, y, z); G.n.push(nx * q, ny * q, nz * q); G.out.push(r < all - .002 ? 0 : 1); G.f.push(field(F, x, y, z)); G.ao.push(cl(field(F, x + nx * q * .07, y + ny * q * .07, z + nz * q * .07) / .07, 0, 1));
    }
  } };
}
// which bones move a point of the skin: trunk bones share by place along the back, leg bones by nearness
const W0 = new Float32Array(NB);
function weigh(S, x, y, z, g, I, W) {
  W0.fill(0); const F = S.flesh, ax = Math.abs(x), side = x < 0 ? 0 : 1, tau = S.tau || .014; let dA = 9;
  for (const f of F) if (f[0] == 0) dA = Math.min(dA, prim(f, ax, y, z));
  const T = S.ax, c = z + T.lean * (y - T.y0) * sm(.08, .3, z), wa = Math.exp(-Math.max(dA, 0) / tau), ps = sm(-.045, .045, c - T.joints[0][2]);
  if (ps < 1) { const q = cl((S.tail.z - z) / S.tail.d - .5, 0, 7), i = Math.floor(q), e = sm(.1, .9, q - i); W0[TAIL + i] += wa * (1 - e) * (1 - ps); W0[TAIL + Math.min(7, i + 1)] += wa * e * (1 - ps); }
  let left = ps; for (let i = 5; i >= 0; i--) { const j = T.joints[i], h = T.hw[i], zc = j[2] + T.lean * (j[1] - T.y0) * sm(.08, .3, j[2]), e = i ? sm(zc - h, zc + h, c) : 1; W0[i] += wa * left * e; left *= 1 - e; }
  for (const f of F) if (f[0]) { const b = f[0] == 1 ? FL + side * 5 + f[1] : HL + side * 4 + f[1]; W0[b] = Math.max(W0[b], Math.exp(-Math.max(prim(f, ax, y, z), 0) / tau) * 1.0); }
  const yj = S.mouth ? S.mouth[0] + .001 : S.jaw[1] - .012; if (g == 0 && z > S.jaw[2] + .02 && y < yj) { const e = sm(yj, yj - (S.mouth ? .002 : .006), y) * sm(S.jaw[2] + .02, S.jaw[2] + .05, z); W0[JAW] = W0[HEAD] * e; W0[HEAD] *= 1 - e; }
  let s = 0; for (let k = 0; k < 4; k++) { let b = 0; for (let i = 1; i < NB; i++) if (W0[i] > W0[b]) b = i; I.push(b); W.push(W0[b]); s += W0[b]; W0[b] = -1; }
  for (let k = W.length - 4; k < W.length; k++) W[k] = Math.max(W[k], 0) / s;
}

// ---- coats: painted once in JS, colours stored as square roots. a = black markings, stronger in rams
const AT = 512, hsh = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 - 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function vn(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); c *= c * (3 - 2 * c);
  return mix(mix(mix(hsh(i, j, k), hsh(i + 1, j, k), a), mix(hsh(i, j + 1, k), hsh(i + 1, j + 1, k), a), b), mix(mix(hsh(i, j, k + 1), hsh(i + 1, j, k + 1), a), mix(hsh(i, j + 1, k + 1), hsh(i + 1, j + 1, k + 1), a), b), c); }
function gridAt(G, u, v, o) { // point and normal on a loft, u along, v round
  const a = cl(u, 0, 1) * (G.nr - 1), b = cl(v, 0, 1) * (G.nc - 1), i = Math.min(G.nr - 2, a | 0), j = Math.min(G.nc - 2, b | 0), f = a - i, g = b - j, A = (i * G.nc + j) * 3, B = A + G.nc * 3;
  for (let c = 0; c < 3; c++) { o[c] = (G.p[A + c] * (1 - g) + G.p[A + 3 + c] * g) * (1 - f) + (G.p[B + c] * (1 - g) + G.p[B + 3 + c] * g) * f; o[c + 3] = (G.n[A + c] * (1 - g) + G.n[A + 3 + c] * g) * (1 - f) + (G.n[B + c] * (1 - g) + G.n[B + 3 + c] * g) * f; }
  o[6] = G.out[A / 3] && G.out[A / 3 + 1] && G.out[B / 3] && G.out[B / 3 + 1];
}
const col = [0, 0, 0, 0], set = (r, g, b) => { col[0] = r; col[1] = g; col[2] = b; }, to = (r, g, b, t) => { col[0] += (r - col[0]) * t; col[1] += (g - col[1]) * t; col[2] += (b - col[2]) * t; };
const mask = (d, r, e) => sm(r + e, r - e, d);
// grizzly: dark brown, darker on the legs and the hump's foot, tips of the guard hairs pale over neck, hump and back; muzzle paler. o[7..] stays unused
function coatBear(S, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 130, y * 26, z * 130) : vn(x * 110, y * 110, z * 24), big = vn(x * 4 + 2, y * 4, z * 4), w = big - .5, lock = vn(x * 26, y * 26, z * 8);
  set(.150, .088, .046);
  if (leg) { to(.062, .036, .021, sm(.62, .22, y + w * .1)); if (y < .035) set(.030, .024, .020); }
  else if (l.head) { to(.270, .185, .112, sm(.86, .95, z) * .72); to(.085, .050, .028, sm(.016, .004, ax) * sm(.99, 1.01, y) * .55); to(.105, .060, .032, sm(.0, .9, ny) * sm(1.0, .85, z) * .45); to(.090, .058, .038, sm(.045, .022, Math.hypot(ax - S.eye[0], y - S.eye[1], z - S.eye[2])) * .75);
    const d = Math.hypot(ax - S.eye[0], (y - S.eye[1]) * 1.35, z - S.eye[2]); to(.016, .012, .010, Math.max(sm(.0195, .0140, d), .8 * sm(.007, .003, Math.hypot(ax - S.eye[0] + .013, (y - S.eye[1] + .006) * 1.3, (z - S.eye[2] - .014) * .6)))); const pad = sm(1.086, 1.096, z) * sm(.892, .900, y) * sm(.037, .031, ax); to(.040, .034, .032, pad); to(.003, .002, .002, pad * sm(.0095, .0055, Math.hypot(ax - .0155, (y - .914) * .9))); to(.030, .020, .016, sm(.006, .002, Math.abs(y - .872 + .006 * sm(.96, .90, z))) * sm(.888, .915, z) * .9); }
  else if (!l.tail) { const tip = sm(-.15, .75, ny + w * .5) * (.25 + .75 * lock) * (.45 + .55 * sm(-.45, .25, z)); to(.36, .245, .135, tip * .62); to(.085, .050, .028, sm(-.35, -.9, ny) * .7); to(.075, .044, .025, sm(.10, .0, Math.abs(z - .02 - (y - .7) * .25)) * sm(.80, .66, y) * .4); }
  for (let c = 0; c < 3; c++) col[c] *= .70 + .46 * st + .42 * w;
}
// Kermode: cream, warmer along the back and head, nose and rims of the eyes dark grey-brown
function coatKerm(S, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 130, y * 26, z * 130) : vn(x * 110, y * 110, z * 24), w = vn(x * 4 + 2, y * 4, z * 4) - .5;
  set(.46, .405, .315); to(.44, .335, .210, sm(.1, .95, ny + w * .5) * .55); if (leg) { to(.38, .31, .225, sm(.35, .05, y) * .6); if (y < .032) set(.10, .085, .075); }
  else if (l.head) { to(.48, .40, .295, .6); const d = Math.hypot(ax - S.eye[0], (y - S.eye[1]) * 1.15, z - S.eye[2]); to(.36, .265, .19, sm(.040, .020, d) * .5); to(.030, .022, .019, sm(.0210, .0160, d)); to(.115, .080, .068, sm(1.085, 1.096, z) * sm(.890, .899, y) * sm(.040, .032, ax)); to(.16, .11, .09, sm(.006, .002, Math.abs(y - .872 + .006 * sm(.96, .90, z))) * sm(.888, .915, z) * .8); }
  for (let c = 0; c < 3; c++) col[c] *= .82 + .26 * st + .26 * w;
}
// river otter: rich dark brown, silvery throat and lips
function coatOtter(S, o, l) {
  const [x, y, z, nx, ny] = o, ax = Math.abs(x), st = vn(x * 170, y * 170, z * 40), w = vn(x * 9, y * 9, z * 9) - .5; set(.085, .050, .030); to(.27, .215, .165, sm(-.1, -.7, ny + w * .3) * sm(.05, .3, z) * .9);
  if (l.head) { to(.33, .27, .21, sm(.385, .368, y) * .9); const d = Math.hypot(ax - S.eye[0], y - S.eye[1], z - S.eye[2]); to(.012, .010, .009, sm(.0150, .0115, d)); to(.018, .014, .013, sm(.728, .737, z) * sm(.376, .384, y) * sm(.026, .018, ax)); to(.05, .034, .026, sm(.004, .0015, Math.abs(y - .356)) * sm(.655, .675, z) * .8); } for (let c = 0; c < 3; c++) col[c] *= .74 + .4 * st + .36 * w;
}
function coatWolf(S, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 220, y * 40, z * 220) : vn(x * 170, y * 170, z * 34), big = vn(x * 8 + 2, y * 8, z * 6), w = big - .5, lock = vn(x * 40, y * 40, z * 11);
  set(.255, .205, .150); // timber grey: cream undercoat, black-tipped guard hairs over the back and shoulders
  if (leg) { to(.34, .235, .140, .75); to(.44, .365, .27, sm(.1, .7, -nx * Math.sign(x)) * .7); to(.16, .13, .11, sm(.02, .008, Math.abs(ax - .080)) * sm(.3, .7, nz) * sm(.40, .25, y) * .5); if (y < .013) set(.03, .027, .025); }
  else if (l.head) { to(.13, .11, .095, sm(.0, .8, ny) * .85); to(.52, .47, .39, Math.max(sm(.806, .790, y) * sm(.52, .60, z), sm(.016, .006, Math.hypot(ax - .030, y - .866, z - .605) - .010) * .7, sm(.035, .05, ax) * sm(.845, .81, y) * .6)); to(.30, .20, .12, sm(.60, .66, z) * sm(.030, .012, ax) * .5);
    const d = Math.hypot(ax - S.eye[0], (y - S.eye[1]) * 1.25, z - S.eye[2]); to(.022, .018, .016, sm(.0180, .0140, d)); to(.03, .025, .023, sm(.0035, .001, Math.abs(y - .7905 + .02 * (z - .7))) * sm(.61, .64, z) * .8); to(.015, .013, .013, sm(.757, .761, z) * sm(.798, .802, y)); }
  else { const top = sm(-.25, .80, ny * .35 + (y - .640) * 5.2 + w * .9), saddle = l.tail ? sm(-.2, .6, ny) : top * sm(-.50, -.3, z + .1); to(.085, .075, .070, cl(saddle, 0, 1) * (.35 + .65 * lock)); to(.48, .42, .335, sm(-.2, -.8, ny + w * .3) * .85); if (!l.tail) to(.46, .39, .30, sm(.30, .40, z) * sm(.70, .62, y) * .7); if (l.tail) { const u = (-.49 - z) / .48; to(.035, .030, .028, sm(.78, .90, u + w * .2) * .9); to(.05, .043, .04, sm(.035, .012, Math.abs(u - .24)) * sm(.5, .9, ny) * .7); } to(.44, .40, .34, sm(.06, .02, Math.abs(z - .11 - (y - .62) * .3)) * sm(.2, .7, nx * Math.sign(x)) * .16); }
  for (let c = 0; c < 3; c++) col[c] *= .72 + .44 * st + .4 * w; col[3] = 0;
}
function coatDeer(S, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 160, y * 34, z * 160) : vn(x * 130, y * 130, z * 30), big = vn(x * 5 + 2, y * 5, z * 5), w = big - .5;
  set(.215, .150, .098); to(.155, .108, .074, sm(.3, 1, ny) * .6); // winter coat: grey-brown, the neck of a stag dark and shaggy
  if (leg) { to(.105, .072, .052, sm(.80, .5, y) * .8); to(.33, .26, .185, sm(.15, .8, -nx * Math.sign(x)) * .55); if (y < .045) set(.022, .019, .018); }
  else if (l.head) { to(.165, .118, .082, .7); to(.36, .29, .21, sm(1.345, 1.315, y - (z - .95) * -.42) * .8); to(.075, .055, .042, sm(.2, .9, ny) * sm(.85, 1.0, z) * .6); const d = Math.hypot(ax - S.eye[0], y - S.eye[1], z - S.eye[2]); to(.38, .30, .21, sm(.048, .030, d) * .55); to(.018, .014, .012, sm(.0255, .021, d)); to(.016, .014, .013, sm(1.050, 1.060, z)); to(.55, .50, .42, sm(1.02, 1.04, z) * sm(1.315, 1.300, y)); }
  else if (l.tail) { set(.44, .31, .185); to(.10, .07, .05, sm(.4, .9, ny) * .7); }
  else { to(.085, .060, .044, sm(.36, .50, z - (y - 1.0) * -.2) * (.65 + w * .5) * .85); to(.055, .040, .032, sm(-.6, -.95, ny) * sm(.32, .2, z) * .6); const r = Math.hypot(x * 1.25, (y - .945) * .75, z + .70); to(.52, .405, .260, sm(.190, .165, r + w * .02) * sm(.1, .4, -nz)); }
  for (let c = 0; c < 3; c++) col[c] *= .76 + .42 * st + .36 * w; col[3] = 0;
}
const COATS = [coatBear, coatKerm, coatWolf, null, coatDeer, coatOtter];

// ---- putting the parts together. part = atlas u, v (or place on an eye, ear, horn), id, length of the fur; bI, bW = bones and weights; color.r = openness
const ID = { FUR: 0, EAR: 1, EYE: 2, HORN: 3, LEG: 5 };
const parts = () => ({ J: [], P: [], N: [], Q: [], O: [], BI: [], BW: [], I: [] });
function addLoft(S, { J, P, N, Q, O, BI, BW, I }, G) {
  {
    const l = G.l, [rx, ry, rw, rh] = l.r, tall = rh > rw * 1.05, v0 = P.length / 3, W = G.nc;
    for (let i = 0; i < G.nr; i++) for (let j = 0; j < W; j++) {
      const k = i * W + j, x = G.p[k * 3], y = G.p[k * 3 + 1], z = G.p[k * 3 + 2], ny = G.n[k * 3 + 1], a = i / (G.nr - 1), b = j / (W - 1), u = tall ? b : a, v = tall ? a : b; P.push(x, y, z); N.push(G.n[k * 3], ny, G.n[k * 3 + 2], 0); O.push(G.ao[k], G.mo[k] || 0, 0, 0);
      const zh = S.ax.joints[5][2], yl = S.front[1][1], fur = l.g ? mix(S.hoof ? .04 : .14, .62, sm(yl * .35, yl * 1.05, y)) : l.head ? (S.heavy ? mix(.80 + .15 * sm(.1, -.6, ny), .09, sm(zh + .01, mix(zh, S.muz[2], .60), z - .05 * sm(.92, .86, y))) : mix(.50, S.hoof ? .06 : .10, sm(zh + .02, mix(zh, S.muz[2], .55), z))) : l.tail ? (S.hoof ? .5 : .95) : .55 + .35 * sm(.1, -.6, ny) + .25 * sm(S.A[2] - .02, S.A[2] + .18, z);
      Q.push((rx + 1.5 + u * (rw - 3)) / AT, (ry + 1.5 + v * (rh - 3)) / AT, l.g ? ID.LEG : ID.FUR, fur); weigh(S, x, y, z, l.g, BI, BW);
    }
    const tri = (a, b, c) => { const cut = l.g || l.head ? -.05 : -9; if (G.f[a] < cut && G.f[b] < cut && G.f[c] < cut) return; const p = G.p, e = [0, 1, 2].map((q) => p[b * 3 + q] - p[a * 3 + q]), f = [0, 1, 2].map((q) => p[c * 3 + q] - p[a * 3 + q]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (Math.hypot(...n) < 1e-9) return;
      const A = a + v0, B = b + v0, C = c + v0; if (flip) I.push(A, C, B); else I.push(A, B, C); if (Q[A * 4 + 3] + Q[B * 4 + 3] + Q[C * 4 + 3] > .72) { if (flip) J.push(A, C, B); else J.push(A, B, C); } }; let flip = 0, vote = 0;
    for (let i = 0; i + 1 < G.nr; i++) for (let j = 0; j + 1 < W; j++) { const a = (i * W + j) * 3, b = a + 3, c = a + W * 3, p = G.p, e = [0, 1, 2].map((q) => p[b + q] - p[a + q]), f = [0, 1, 2].map((q) => p[c + q] - p[a + q]); vote += (e[1] * f[2] - e[2] * f[1]) * G.n[a] + (e[2] * f[0] - e[0] * f[2]) * G.n[a + 1] + (e[0] * f[1] - e[1] * f[0]) * G.n[a + 2]; } flip = vote < 0;
    for (let i = 0; i + 1 < G.nr; i++) for (let j = 0; j + 1 < W; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; if ((i + j) & 1) { tri(a, b, c); tri(b, d, c); } else { tri(a, b, d); tri(a, d, c); } }
  }
}
function pack({ J, P, N, Q, O, BI, BW, I }, extra) {
  for (const e of extra) { const v0 = P.length / 3, n = e.w || normals(e); for (let v = 0; v < e.p.length / 3; v++) { P.push(e.p[v * 3], e.p[v * 3 + 1], e.p[v * 3 + 2]); N.push(n[v * 3], n[v * 3 + 1], n[v * 3 + 2], 0); O.push(1, 0, 0, 0); Q.push(e.q[v * 4], e.q[v * 4 + 1], e.id, e.fur || 0); BI.push(e.bone, 0, 0, 0); BW.push(1, 0, 0, 0); } for (const i of e.i) (e.fur ? J : I).push(i + v0); }
  const put = (A, a, k) => { for (let i = 0; i < A.length; i++) a[i] = Math.round(A[i] * k(i)); return a; }, g = {};
  g.index = new BufferAttribute(new Uint16Array(I), 1); g.long = new BufferAttribute(new Uint16Array(J), 1); g.position = new BufferAttribute(new Float32Array(P), 3); g.normal = new BufferAttribute(put(N, new Int8Array(N.length), () => 127), 4, true);
  g.part = new BufferAttribute(put(Q, new Int16Array(Q.length), (i) => (i % 4 == 2 ? 1 : 32767)), 4, true); g.color = new BufferAttribute(put(O, new Uint8Array(O.length), () => 255), 4, true); g.bI = new BufferAttribute(new Uint8Array(BI), 4); g.bW = new BufferAttribute(put(BW, new Uint8Array(BW.length), () => 255), 4, true); return g;
}
// an ear: a thin bowl open towards f, long axis up. q = place across and along; the sign of q.x tells the hollow side
function ear(S, side, w, h, up, f, cup, tip, bone, sub = 2) {
  const e = ball({ sub }), [cx, cy, cz] = S.ear, rx = up[1] * f[2] - up[2] * f[1], ry = up[2] * f[0] - up[0] * f[2], rz = up[0] * f[1] - up[1] * f[0]; for (let v = 0, k = 0; v < e.p.length; v += 3, k += 4) {
    const a = e.p[v], b = e.p[v + 1], c = e.p[v + 2], t = b * .5 + .5, s = a * w * (1 - tip * t * t), u = b * h, d = c * .004 - cup * (1 - Math.min(1, a * a + b * b)); e.q[k] = c > 0 ? 1 : 0; e.q[k + 1] = Math.sqrt(a * a + b * b);
    e.p[v] = side * (cx + rx * s + up[0] * u + f[0] * d); e.p[v + 1] = cy + ry * s + up[1] * u + f[1] * d; e.p[v + 2] = cz + rz * s + up[2] * u + f[2] * d; }
  let V = 0; const P = e.p, I = e.i; for (let k = 0; k < I.length; k += 3) { const [a, b, c] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3], o = [side * cx, cy, cz], A = [0, 1, 2].map((q) => P[a + q] - o[q]), B = [0, 1, 2].map((q) => P[b + q] - o[q]), C = [0, 1, 2].map((q) => P[c + q] - o[q]); V += A[0] * (B[1] * C[2] - B[2] * C[1]) + A[1] * (B[2] * C[0] - B[0] * C[2]) + A[2] * (B[0] * C[1] - B[1] * C[0]); }
  if (V < 0) for (let k = 0; k < I.length; k += 3) { const t = I[k]; I[k] = I[k + 1]; I[k + 1] = t; } e.n = null; e.id = ID.EAR; e.bone = bone; return e;
}
function eyeball(S, side) { const [x, y, z, r] = S.eye, f = unit([side * S.eyeF[0], S.eyeF[1], S.eyeF[2]]), e = ball({ r, sub: 2, at: [side * x, y, z] }), R = unit([f[2], 0, -f[0]]); for (let v = 0, k = 0; v < e.p.length; v += 3, k += 4) { const a = (e.p[v] - side * x) / r, b = (e.p[v + 1] - y) / r, c = (e.p[v + 2] - z) / r; e.q[k] = a * R[0] + c * R[2]; e.q[k + 1] = b; if (a * f[0] + b * f[1] + c * f[2] < 0) e.q[k] = e.q[k + 1] = 1; } e.id = ID.EYE; e.bone = HEAD; return e; }

// everything one kind needs, made in jobs: B.skin and B.long (geometries for n animals; long = only where the fur is long, times the number of shells) and B.px, the coat
export function build(S, jobs) {
  const px = new Uint8Array(AT * AT * 4), Gs = [], sink = parts(), B = { S, px, AT, skin: null, long: null, ready: false }; 
  for (const l of S.lofts) { const b = loftOf(S, l); Gs.push(b.G); for (let i = 0; i < b.rows; i += 8) jobs.push(() => { for (let q = i; q < Math.min(b.rows, i + 8); q++) b.row(q); }); }
  jobs.push(() => { const [o, d, r, k] = S.eyeAt, u = unit(d), t = march(S.flesh, o, u); S.eye = [o[0] + u[0] * (t - k), o[1] + u[1] * (t - k), o[2] + u[2] * (t - k), r]; });
  for (const G of Gs) jobs.push(() => addLoft(S, sink, G));
  const one = COATS[S.id], trunk = { ...S.lofts[0] }, yl = S.front[1][1], zh = S.ax.joints[5][2], rest = [0, 0, 0], coat = (S, o, l) => { // the colours of the trunk run down into the legs
    const k = l.g ? sm(yl * 1.02, yl * .66, o[1]) : l.head ? sm(zh - .02 * S.L, zh + .11 * S.L, o[2]) : 1; if (k < 1) { one(S, o, trunk); for (let c = 0; c < 3; c++) rest[c] = col[c]; one(S, o, l); for (let c = 0; c < 3; c++) col[c] = mix(rest[c], col[c], k); } else one(S, o, l); };
  for (const G of Gs) { const [rx, ry, rw, rh] = G.l.r, tall = rh > rw * 1.05, o = new Array(7), step = 24; for (let r = 0; r < rh; r += step) jobs.push(() => { for (let j = r; j < Math.min(rh, r + step); j++) for (let i = 0; i < rw; i++) { const u = (i + .5 - 1.5) / (rw - 3), v = (j + .5 - 1.5) / (rh - 3); gridAt(G, tall ? v : u, tall ? u : v, o); col[3] = 0; coat(S, o, G.l); const q = ((ry + j) * AT + rx + i) * 4; for (let c = 0; c < 3; c++) px[q + c] = Math.sqrt(cl(col[c], 0, 1)) * 255; px[q + 3] = 255; } }); }
  jobs.push(() => {
    const [w, h, up, f, cup, tip] = S.ears, A = pack(sink, [-1, 1].flatMap((m) => [ear(S, m, w, h, unit(up), unit(f), cup, tip, m < 0 ? EARL : EARR), eyeball(S, m), ...(S.heavy ? [Object.assign(ear(S, m, w, h, unit(up), unit(f), cup, tip, m < 0 ? EARL : EARR, 1), { fur: .30 })] : [])]).concat(S.extra ? S.extra() : []));
    const geo = (long) => { const g = new InstancedBufferGeometry(); g.setIndex(long ? A.long : A.index); for (const k of ['position', 'normal', 'part', 'color', 'bI', 'bW']) g.setAttribute(k, A[k]); g.instanceCount = 0; return g; };
    B.skin = geo(false); B.long = geo(true); B.ready = true;
  });
  return B;
}
