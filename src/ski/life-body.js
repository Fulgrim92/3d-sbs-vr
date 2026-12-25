// Bodies of the four-legged animals of The Descent: snow leopard, ibex, wolf, red fox, red deer, mountain hare.
//
// The method is that of peak/beasts.js (which stays as it is): flesh is a smooth union of tapered capsules hung on the bones (a distance field), lofts
// send rays out to that common surface, every vertex follows up to four bones, and the coat is painted in JS into one atlas per kind.
// What is new here: a finer skin, long winter fur, bones and flesh of four more animals, and centre lines of the legs that are worked out from the bones.
//
// Sources: outlines of body, shoulder height and tail from the Mammalian Species accounts (Panthera uncia 20, Canis lupus 37, Vulpes vulpes 537, Cervus elaphus,
// Lepus timidus) and field guides for Capra sibirica (males .88 to 1.10 m at the shoulder, horns 1 to 1.3 m along the curve). Lengths of single bones inside those
// outlines and all colours are estimates by eye.
import { InstancedBufferGeometry, BufferAttribute } from 'three';
import { ball, tube, normals } from '../ocean/mesh.js';

export const PI = Math.PI, cl = (x, a, b) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => a - Math.round(a / (2 * PI)) * 2 * PI, unit = (v) => { const l = 1 / Math.hypot(...v); return v.map((x) => x * l); };
// the same bones for all. Right side is +x; a left bone comes first, its right twin follows after the whole left leg
export const PEL = 0, LOIN = 1, CH = 2, NK1 = 3, NK2 = 4, HEAD = 5, JAW = 6, EARL = 7, EARR = 8, FL = 9, HL = 19, TAIL = 27, NB = 35, TW = 80; // front leg: shoulder blade, upper arm, forearm, hand, toes; hind leg: thigh, shank, foot, toes

// ---- the animals. flesh: [group (0 trunk, 1 foreleg, 2 hind leg), bone in the leg, a xyz, radius, b xyz, radius, squash in x, blend]; legs are given for the right side
// lofts: group, side, centre line, rows, columns, rounded rows at start and end, atlas rectangle
const lofts = (body, head, tail, max, k = 1) => [
  { g: 0, pts: body, seg: [Math.round(34 * k), 28], cap: [4, 0], r: [0, 0, 400, 280], max }, { g: 0, pts: head, seg: [18, 24], cap: [3, 5], r: [0, 280, 190, 232], head: 1, max: Math.min(.15, max * .62) }, { g: 0, pts: tail, seg: [Math.round(18 * k), 12], cap: [0, 4], r: [400, 0, 112, 280], tail: 1 },
  ...[1, 2].flatMap((g) => [-1, 1].map((side, i) => ({ g, side, pts: g == 1 ? 'front' : 'hind', seg: [26, 12], cap: [0, 3], r: [190 + 80 * (g * 2 - 2 + i), 280, 80, 232] })))];
const paws = (g, b, x, y, z, r, w) => [-1, -.34, .34, 1].map((k) => [g, b, x + k * w, y, z - Math.abs(k) * r * .9, r, x + k * w * 1.06, y - r * .1, z + r * .8 - Math.abs(k) * r * .7, r * .9, 1, r * .45]);
const hoof = (g, b, x, y, z, r) => [-1, 1].map((k) => [g, b, x + k * r * .55, y + r * .9, z, r, x + k * r * .6, y + r * .25, z + r * 1.3, r * .72, .8, r * .3]);

export const LEO = {
  id: 0, L: .55, fur: .050, ruff: .60, jr: .026, tau: .015, A: [0, .50, .22], B: [0, .50, -.33], // A chest and B pelvis: the points the body is carried by
  ax: { joints: [[0, .49, -.41], [0, .53, -.16], [0, .53, .02], [0, .50, .27], [0, .525, .375], [0, .562, .468]], hw: [.03, .09, .09, .055, .045, .03], lean: .15, y0: .5 },
  tail: { z: -.41, y: .487, d: .117 }, jaw: [0, .538, .555], ear: [.069, .640, .497], muz: [0, .556, .671], earH: .018,
  front: [[.052, .572, .165], [.088, .405, .275], [.096, .287, .168], [.086, .108, .205], [.086, .042, .226], [.086, 0, .255]],
  hind: [[.076, .455, -.335], [.104, .283, -.232], [.088, .140, -.405], [.088, .040, -.372], [.088, 0, -.340]],
  flesh: [
    [0, 0, 0, .455, .235, .128, 0, .440, .02, .134, .84, .05], [0, 0, 0, .440, .02, .132, 0, .452, -.22, .112, .88, .05], [0, 0, 0, .475, -.24, .100, 0, .470, -.375, .082, .95, .05],
    [0, 0, 0, .535, .16, .045, 0, .545, -.28, .042, 1, .05], [0, 0, 0, .468, .25, .108, 0, .535, .43, .086, .94, .05], [0, 0, 0, .400, .315, .062, 0, .460, .42, .066, 1.15, .05], // back line, neck, ruff
    // head: skull, forehead, cheeks, muzzle, whisker pads, bridge of the nose, brows, chin
    [0, 0, 0, .575, .492, .080, 0, .583, .545, .069, 1.12, .04], [0, 0, 0, .606, .540, .047, 0, .600, .582, .034, 1.25, .03], [0, 0, .052, .540, .520, .057, .040, .536, .572, .043, 1, .03], [0, 0, 0, .552, .598, .048, 0, .546, .637, .036, 1.18, .03],
    [0, 0, .0235, .540, .632, .0295, .0205, .540, .647, .0250, 1, .010], [0, 0, 0, .593, .600, .026, 0, .566, .652, .0190, 1.25, .020], [0, 0, .030, .611, .576, .021, .048, .603, .562, .018, 1, .016], [0, 0, 0, .519, .608, .028, 0, .514, .636, .0190, 1.3, .012],
    [0, 0, 0, .487, -.36, .056, 0, .487, -.55, .046, 1, .05], [0, 0, 0, .487, -.55, .046, 0, .487, -1.00, .058, 1, .03], [0, 0, 0, .487, -1.00, .058, 0, .487, -1.285, .050, 1, .03], // tail
    [1, 0, .056, .565, .165, .044, .088, .425, .262, .064, .8, .05], [1, 1, .090, .410, .268, .067, .095, .300, .180, .052, .85, .045], [1, 2, .096, .292, .175, .051, .087, .115, .204, .0390, .95, .03], [1, 3, .086, .108, .205, .0390, .086, .050, .226, .0385, 1.1, .02],
    [1, 4, .086, .040, .232, .041, .086, .035, .268, .036, 1.42, .02], ...paws(1, 4, .086, .021, .288, .0205, .038),
    [2, 0, .068, .430, -.300, .080, .096, .300, -.240, .054, .8, .05], [2, 0, .066, .425, -.375, .070, .090, .260, -.345, .038, .8, .05], [2, 1, .101, .285, -.240, .054, .089, .165, -.385, .033, .85, .035], [2, 2, .088, .143, -.398, .0300, .088, .050, -.374, .0325, 1, .025],
    [2, 3, .088, .036, -.372, .034, .088, .033, -.332, .032, 1.36, .02], ...paws(2, 3, .088, .020, -.311, .0190, .035)],
  lofts: lofts([[0, .47, -.40], [0, .465, -.28], [0, .447, -.10], [0, .447, .08], [0, .458, .22], [0, .485, .32], [0, .520, .40], [0, .555, .52]], [[0, .550, .43], [0, .570, .50], [0, .570, .56], [0, .556, .603], [0, .548, .634]], [[0, .487, -.40], [0, .487, -.80], [0, .487, -1.29]], .165),
  eyeAt: [[0, .574, .560], [.46, .30, .85], .0145, .0095], eyeF: [.42, .17, .88], ears: [.028, .025, [.42, .90, -.10], [.42, -.08, .90], .013, .10], neck0: -.10, tilt: .05
};
// Siberian ibex, a ram: deep, short-legged, thick in the neck. Ewes and young are the same, smaller, with short horns (k.x)
export const IBEX = {
  id: 1, L: .75, fur: .050, jr: .034, tau: .020, A: [0, .76, .27], B: [0, .78, -.38],
  ax: { joints: [[0, .82, -.54], [0, .83, -.18], [0, .83, .03], [0, .79, .34], [0, .94, .48], [0, 1.075, .585]], hw: [.04, .10, .10, .08, .07, .04], lean: .7, y0: .80 },
  tail: { z: -.54, y: .83, d: .017 }, jaw: [0, 1.03, .66], ear: [.075, 1.115, .585], muz: [0, .985, .845], earH: .01,
  front: [[.065, .92, .19], [.112, .70, .335], [.115, .545, .205], [.100, .295, .235], [.100, .090, .230], [.100, 0, .270]],
  hind: [[.090, .79, -.38], [.135, .575, -.27], [.105, .375, -.500], [.105, .100, -.455], [.105, 0, -.410]],
  flesh: [
    [0, 0, 0, .735, .28, .185, 0, .725, .04, .200, .76, .07], [0, 0, 0, .725, .02, .200, 0, .745, -.26, .180, .84, .07], [0, 0, 0, .785, -.30, .150, 0, .785, -.45, .112, .92, .07], [0, 0, 0, .925, .17, .052, 0, .880, -.02, .050, 1, .09], [0, 0, 0, .880, -.02, .050, 0, .890, -.40, .052, 1, .07],
    [0, 0, 0, .790, .30, .160, 0, 1.035, .535, .100, .80, .07], [0, 0, 0, .650, .38, .110, 0, .925, .545, .086, .80, .07],
    [0, 0, 0, 1.090, .600, .070, 0, 1.080, .670, .062, .96, .04], [0, 0, 0, 1.055, .685, .052, 0, .992, .822, .035, .88, .035], [0, 0, 0, 1.020, .640, .048, 0, .970, .790, .027, .85, .03], [0, 0, .040, 1.095, .660, .021, .034, 1.070, .710, .015, 1, .02], [0, 0, .028, 1.135, .625, .034, .020, 1.135, .610, .032, 1, .03],
    [0, 0, 0, .945, .755, .024, 0, .875, .735, .019, .8, .02], [0, 0, 0, .875, .735, .019, 0, .815, .705, .007, .8, .02], // beard
    [0, 0, 0, .825, -.52, .036, 0, .775, -.645, .018, 1, .04],
    [1, 0, .070, .870, .205, .060, .108, .715, .325, .085, .72, .07], [1, 1, .108, .700, .330, .082, .115, .555, .215, .060, .8, .05], [1, 2, .115, .545, .210, .058, .101, .305, .235, .038, .9, .03], [1, 3, .100, .295, .236, .038, .100, .105, .231, .029, .95, .02], [1, 4, .100, .088, .233, .033, .100, .055, .252, .030, 1, .015], ...hoof(1, 4, .100, 0, .262, .029),
    [2, 0, .080, .760, -.335, .122, .126, .590, -.280, .072, .72, .07], [2, 0, .080, .750, -.440, .098, .112, .510, -.430, .046, .72, .07], [2, 1, .130, .580, -.280, .066, .108, .400, -.480, .038, .85, .04], [2, 2, .105, .378, -.497, .037, .105, .115, -.457, .029, .95, .02], [2, 3, .105, .098, -.453, .033, .105, .055, -.428, .031, 1, .015], ...hoof(2, 3, .105, 0, -.418, .029)],
  lofts: lofts([[0, .79, -.46], [0, .765, -.28], [0, .735, 0], [0, .740, .18], [0, .775, .29], [0, .860, .385], [0, .970, .475], [0, 1.080, .575]], [[0, 1.090, .570], [0, 1.070, .670], [0, 1.020, .760], [0, .985, .815]], [[0, .825, -.51], [0, .775, -.64]], .23),
  eyeAt: [[0, 1.080, .670], [1, .10, .12], .0165, .001], eyeF: [.90, .10, .30], ears: [.027, .060, [.88, .30, -.36], [.35, .10, .92], .011, .75], neck0: -.10, tilt: .30, hoof: 1
};
const horn = (P, seg, id, ridge) => [-1, 1].map((m) => { const h = tube({ pts: P.map((p) => [p[0] * m, p[1], p[2], p[3]]), seg, ridge }); h.id = id; h.bone = HEAD; return h; });
IBEX.extra = () => horn([[.038, 1.120, .605, .045], [.050, 1.230, .612, .045], [.076, 1.350, .575, .042], [.112, 1.445, .485, .038], [.156, 1.485, .365, .033], [.200, 1.465, .240, .027], [.232, 1.390, .135, .020], [.246, 1.290, .075, .012], [.244, 1.215, .055, .004]], [52, 9], 3, (t, a) => .96 + .24 * Math.pow(Math.abs(Math.sin(t * 40)), 4) * (1 - t) * (.6 + .4 * Math.cos(a)));
// wolf and fox are one table: p = what differs
const canid = (p) => ({
  L: .70, tau: .016, jr: .0275 * p.leg, A: [0, .64, .22], B: [0, .64, -.36],
  ax: { joints: [[0, .66, -.49], [0, .69, -.16], [0, .69, .03], [0, .66, .30], [0, .735, .425], [0, .805, .525]], hw: [.03, .10, .10, .06, .05, .035], lean: .4, y0: .66 },
  tail: { z: -.49, y: .665, d: p.tail / 8 }, jaw: [0, .785, .610], ear: [.052 * p.hd, .904 + p.ear * .35 + (p.hd - 1) * .04, .530], earH: p.ear * .5,
  front: [[.055, .765, .155], [.085, .595, .285], [.092, .450, .165], [.080, .185, .200], [.080, .055, .218], [.080, 0, .250]],
  hind: [[.075, .655, -.36], [.105, .455, -.240], [.085, .235, -.470], [.085, .052, -.430], [.085, 0, -.395]],
  flesh: [
    [0, 0, 0, .605, .24, .142, 0, .598, .04, .148, .70, .06], [0, 0, 0, .598, .02, .146, 0, .640, -.22, .108, .76, .06], [0, 0, 0, .665, -.24, .108, 0, .662, -.42, .082, .85, .06], [0, 0, 0, .757, .15, .052, 0, .727, -.03, .046, 1, .08], [0, 0, 0, .727, -.03, .046, 0, .732, -.36, .046, 1, .06],
    [0, 0, 0, .660, .27, .128 * p.mane, 0, .785, .485, .094 * p.mane, .86, .06], [0, 0, 0, .590, .33, .088 * p.mane, 0, .735, .480, .078 * p.mane, .86, .06], // neck and mane
    [0, 0, 0, .830, .530, .065 * p.hd, 0, .831, .588, .050 * p.hd, 1.22, .04], [0, 0, .044 * p.hd, .800, .545, .052 * p.hd, .028 * p.hd, .800, .620, .036 * p.hd, 1, .03], [0, 0, 0, .806, .625, .041 * p.muz, 0, .794, .745, .0285 * p.muz, .95, .025], [0, 0, 0, .832, .620, .023 * p.hd, 0, .811, .752, .0155, 1.1, .02], [0, 0, 0, .782, .605, .026 * p.hd, 0, .776, .725, .0170 * p.muz, 1, .015], [0, 0, .027, .857, .600, .017, .036, .850, .585, .015, 1, .016], [0, 0, 0, .806, .752, .0165, 0, .806, .766, .0135, 1.1, .006],
    [0, 0, 0, .665, -.44, .046, 0, .665, -.49 - p.tail * .25, p.brush * .85, 1, .05], [0, 0, 0, .665, -.49 - p.tail * .25, p.brush * .85, 0, .665, -.49 - p.tail * .68, p.brush, 1, .03], [0, 0, 0, .665, -.49 - p.tail * .68, p.brush, 0, .665, -.49 - p.tail * .97, p.brush * .35, 1, .03],
    [1, 0, .062, .720, .180, .045, .086, .605, .275, .064, .76, .05], [1, 1, .086, .600, .278, .062, .092, .465, .180, .046, .8, .045], [1, 2, .092, .450, .168, .044, .081, .200, .200, .0275 * p.leg, .95, .03], [1, 3, .080, .185, .200, .0275 * p.leg, .080, .062, .218, .0265 * p.leg, 1.05, .02], [1, 4, .080, .040, .224, .031, .080, .033, .254, .028, 1.15, .02], ...paws(1, 4, .080, .019, .272, .0165, .026),
    [2, 0, .070, .630, -.325, .094, .098, .470, -.255, .056, .74, .05], [2, 0, .068, .620, -.415, .076, .090, .400, -.390, .038, .74, .05], [2, 1, .102, .455, -.250, .050, .086, .255, -.450, .030 * p.leg, .85, .035], [2, 2, .085, .235, -.466, .0275 * p.leg, .085, .062, -.432, .0255 * p.leg, 1, .025], [2, 3, .085, .038, -.426, .030, .085, .032, -.396, .027, 1.15, .02], ...paws(2, 3, .085, .018, -.378, .0160, .025)],
  lofts: lofts([[0, .665, -.45], [0, .655, -.28], [0, .615, -.05], [0, .610, .10], [0, .625, .23], [0, .670, .33], [0, .740, .43], [0, .800, .53]], [[0, .790, .490], [0, .822, .560], [0, .812, .630], [0, .799, .740]], [[0, .665, -.46], [0, .665, -.49 - p.tail * .5], [0, .665, -.49 - p.tail * .98]], .19),
  eyeAt: [[0, .826, .575], [.50, .28, .82], .0130, .0060], eyeF: [.50, .15, .85], ears: [p.earW, p.ear, [.30, .94, -.08], [.36, -.06, .92], .022, .80], muz: [0, .806, .785], neck0: -.12, tilt: .05, ...p.x
});
export const WOLF = canid({ tail: .48, ear: .076, earW: .044, muz: 1.38, hd: 1.30, mane: 1.16, brush: .050, leg: 1.12, x: { id: 2, fur: .078, body: .42, ruff: .9 } });
// the winter ruff of a wolf: neck and cheeks as wide as the chest
WOLF.flesh.push([0, 0, .040, .745, .350, .112, .050, .790, .465, .096, 1, .07], [0, 0, .042, .800, .500, .072, .046, .806, .555, .048, 1, .04], [0, 0, 0, .640, .370, .108, 0, .715, .490, .088, 1.15, .06]);
export const FOX = canid({ tail: .88, ear: .088, earW: .052, muz: .84, hd: 1.02, mane: 1, brush: .112, leg: 1.0, x: { id: 3, fur: .075, ruff: .7 } }); // in wolf's measures: scale .47
// red deer, a stag of the mountain forests; hinds without antlers
export const DEER = {
  id: 4, L: 1.0, fur: .046, jr: .033, tau: .024, A: [0, .97, .34], B: [0, .99, -.46],
  ax: { joints: [[0, 1.03, -.64], [0, 1.05, -.20], [0, 1.05, .06], [0, .99, .43], [0, 1.22, .585], [0, 1.44, .720]], hw: [.05, .12, .12, .09, .08, .045], lean: .8, y0: 1.0 },
  tail: { z: -.64, y: 1.03, d: .019 }, jaw: [0, 1.395, .825], ear: [.085, 1.525, .700], muz: [0, 1.325, 1.075], earH: .02,
  front: [[.075, 1.140, .240], [.130, .870, .435], [.128, .690, .270], [.108, .385, .300], [.108, .112, .296], [.108, 0, .345]],
  hind: [[.105, 1.000, -.46], [.155, .735, -.315], [.118, .500, -.610], [.118, .122, -.545], [.118, 0, -.492]],
  flesh: [
    [0, 0, 0, .915, .35, .212, 0, .895, .05, .225, .72, .08], [0, 0, 0, .895, .02, .225, 0, .935, -.34, .195, .78, .08], [0, 0, 0, .985, -.38, .180, 0, .995, -.56, .132, .90, .08], [0, 0, 0, 1.150, .20, .060, 0, 1.100, -.06, .055, 1, .10], [0, 0, 0, 1.100, -.06, .055, 0, 1.112, -.50, .060, 1, .08],
    [0, 0, 0, .990, .38, .180, 0, 1.375, .655, .094, .76, .08], [0, 0, 0, .850, .47, .120, 0, 1.110, .640, .105, .80, .08], [0, 0, 0, 1.110, .640, .105, 0, 1.310, .715, .075, .80, .07],
    [0, 0, 0, 1.462, .735, .075, 0, 1.445, .830, .064, .94, .05], [0, 0, 0, 1.415, .845, .055, 0, 1.335, 1.035, .037, .86, .04], [0, 0, 0, 1.385, .800, .052, 0, 1.310, .990, .030, .82, .035], [0, 0, .046, 1.460, .815, .022, .036, 1.430, .870, .016, 1, .02],
    [0, 0, 0, 1.000, -.54, .128, 0, .965, -.585, .118, 1.02, .08], [0, 0, .055, .955, -.52, .108, .075, .820, -.545, .088, .85, .08], [0, 0, 0, 1.045, -.65, .036, 0, .955, -.785, .016, .9, .035],
    [1, 0, .080, 1.080, .265, .065, .125, .885, .420, .092, .70, .08], [1, 1, .125, .870, .425, .088, .128, .705, .280, .060, .8, .06], [1, 2, .128, .690, .275, .058, .109, .400, .300, .036, .9, .035], [1, 3, .108, .385, .300, .035, .108, .130, .297, .026, .95, .02], [1, 4, .108, .110, .299, .031, .108, .065, .325, .028, 1, .015], ...hoof(1, 4, .108, 0, .336, .029),
    [2, 0, .092, .975, -.405, .145, .145, .760, -.330, .082, .70, .08], [2, 0, .092, .960, -.525, .115, .128, .670, -.520, .050, .70, .08], [2, 1, .148, .740, -.325, .072, .121, .530, -.585, .040, .85, .045], [2, 2, .118, .502, -.607, .038, .118, .140, -.548, .027, .95, .02], [2, 3, .118, .120, -.542, .031, .118, .065, -.512, .028, 1, .015], ...hoof(2, 3, .118, 0, -.501, .029)],
  lofts: lofts([[0, .995, -.56], [0, .970, -.36], [0, .915, 0], [0, .925, .22], [0, .970, .37], [0, 1.080, .485], [0, 1.250, .590], [0, 1.440, .710]], [[0, 1.450, .700], [0, 1.435, .820], [0, 1.375, .940], [0, 1.328, 1.030]], [[0, 1.045, -.64], [0, .960, -.775]], .26),
  eyeAt: [[0, 1.447, .820], [1, .12, .15], .0200, .002], eyeF: [.88, .10, .35], ears: [.040, .098, [.86, .46, -.22], [.35, .05, .92], .024, .72], neck0: -.16, up: .16, tilt: .32, hoof: 1
};
DEER.extra = () => { const A = (P) => horn(P, [12, 6], 4); return [ // main beam, brow, bez and trez tines, crown
  ...A([[.040, 1.520, .720, .024], [.084, 1.640, .660, .021], [.225, 1.800, .570, .019], [.401, 1.980, .540, .018], [.514, 2.170, .580, .016], [.520, 2.300, .640, .013], [.501, 2.400, .690, .004]]), ...A([[.050, 1.555, .715, .018], [.086, 1.570, .820, .015], [.120, 1.635, .930, .010], [.136, 1.730, .975, .003]]), ...A([[.078, 1.625, .670, .015], [.138, 1.670, .770, .012], [.188, 1.765, .860, .003]]),
  ...A([[.283, 1.860, .555, .016], [.389, 1.905, .650, .012], [.480, 2.010, .730, .003]]), ...A([[.510, 2.150, .575, .015], [.624, 2.260, .570, .011], [.689, 2.390, .600, .003]]), ...A([[.520, 2.190, .590, .014], [.520, 2.290, .500, .010], [.546, 2.420, .455, .003]])]; };
// mountain hare in its white coat, in metres times 2 (scale .5): the bones of the others, folded the hare's way
export const HARE = {
  id: 5, L: .5, fur: .042, tau: .016, A: [0, .37, .20], B: [0, .42, -.26],
  ax: { joints: [[0, .40, -.38], [0, .47, -.12], [0, .46, .02], [0, .40, .26], [0, .46, .325], [0, .52, .385]], hw: [.03, .08, .08, .05, .04, .03], lean: .5, y0: .42 },
  tail: { z: -.38, y: .43, d: .014 }, jaw: [0, .505, .455], ear: [.028, .690, .385], muz: [0, .515, .585], earH: .10,
  front: [[.045, .455, .150], [.065, .330, .240], [.068, .235, .160], [.055, .095, .195], [.055, .035, .210], [.055, 0, .235]],
  hind: [[.075, .420, -.260], [.115, .310, -.090], [.090, .140, -.330], [.090, .035, -.150], [.090, 0, -.100]],
  flesh: [
    [0, 0, 0, .365, .20, .105, 0, .375, .02, .125, .84, .05], [0, 0, 0, .375, .02, .125, 0, .395, -.20, .140, .90, .06], [0, 0, 0, .400, -.20, .135, 0, .390, -.29, .115, .95, .05], [0, 0, 0, .480, -.05, .050, 0, .480, -.22, .050, 1, .05],
    [0, 0, 0, .385, .22, .092, 0, .500, .385, .066, .95, .05], [0, 0, 0, .535, .400, .066, 0, .530, .460, .056, .95, .04], [0, 0, .022, .510, .470, .042, .014, .510, .545, .030, 1, .02], [0, 0, 0, .545, .470, .034, 0, .522, .555, .024, 1, .02],
    [0, 0, 0, .425, -.36, .048, 0, .450, -.47, .040, 1, .04],
    [1, 0, .050, .420, .165, .045, .066, .335, .230, .052, .8, .04], [1, 1, .066, .330, .232, .046, .068, .245, .168, .036, .85, .03], [1, 2, .068, .235, .163, .033, .056, .105, .194, .024, 1, .02], [1, 3, .055, .095, .195, .024, .055, .042, .209, .024, 1, .02], [1, 4, .055, .026, .214, .024, .055, .022, .245, .021, 1.2, .01],
    [2, 0, .070, .400, -.240, .120, .112, .325, -.120, .080, .72, .05], [2, 0, .070, .370, -.290, .095, .100, .270, -.190, .060, .8, .05], [2, 1, .112, .310, -.100, .055, .092, .160, -.310, .030, .85, .03], [2, 2, .090, .130, -.325, .028, .090, .040, -.160, .026, 1.1, .02], [2, 3, .090, .028, -.150, .028, .090, .024, -.090, .024, 1.3, .01]],
  lofts: lofts([[0, .390, -.30], [0, .390, -.20], [0, .385, -.05], [0, .375, .08], [0, .370, .18], [0, .405, .26], [0, .460, .325], [0, .515, .385]], [[0, .515, .360], [0, .525, .430], [0, .515, .490], [0, .510, .545]], [[0, .425, -.35], [0, .450, -.46]], .17, .8),
  eyeAt: [[0, .540, .465], [1, .22, .22], .0170, .003], eyeF: [.93, .12, .20], ears: [.034, .120, [.20, .95, -.24], [.50, .05, .84], .020, .55], neck0: .05, tilt: .05
};
export const KINDS = [LEO, IBEX, WOLF, FOX, DEER, HARE];
// what makes a leg a leg: the point of the elbow, the knob of the wrist, the tendon to the heel and the heel itself, standing out behind; r = radius of the shin
const joints = ([, , e, k], [, n, h], r) => [[1, 2, e[0], e[1] + r * .9, e[2] - r * 1.5, r * .8, e[0], e[1] - r * 1.6, e[2] - r * .1, r, .8, r], [1, 3, k[0], k[1] + r * .5, k[2] + r * .14, r * 1.16, k[0], k[1] - r * .9, k[2] + r * .06, r * 1.05, .95, r * .5],
  [2, 1, mix(n[0], h[0], .5), mix(n[1], h[1], .42), mix(n[2], h[2], .66), r * .95, h[0], h[1] + r * 1.1, h[2] - r * 1.05, r * .48, .75, r * .8], [2, 2, h[0], h[1] + r * 1.1, h[2] - r * 1.0, r * .55, h[0], h[1] - r * 1.1, h[2] - r * .25, r * .85, .8, r * .5]];
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mid = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
for (const S of KINDS) {
  if (S.jr) S.flesh.push(...joints(S.front, S.hind, S.jr));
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
function field(F, x, y, z, g) { x = Math.abs(x); let d = 9; for (let i = 0; i < F.length; i++) { const f = F[i]; if (g != null && f[0] != g) continue; const e = prim(f, x, y, z); if (e < d + .06) d = smin(d, e, f[11]); } return d; }
function march(F, o, d, g) { let t = 0; for (let i = 0; i < 26; i++) { const e = field(F, o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t, g); t -= e * .9; if (Math.abs(e) < 2e-4 || t < 0) break; } return Math.max(t, 0); }

// ---- one loft: rays from a centre line to the skin. Fills pos, nor, uv, bones; keeps the grid for the coat painter
function loftOf(S, l) {
  const F = S.flesh, src = typeof l.pts == 'string' ? S[l.pts + '2'].map((p) => [p[0] * l.side, p[1], p[2]]) : l.pts, N = src.length - 1, len = [0]; for (let i = 0; i < N; i++) len.push(len[i] + Math.hypot(src[i + 1][0] - src[i][0], src[i + 1][1] - src[i][1], src[i + 1][2] - src[i][2]));
  const at = (t) => { t = cl(t, 0, 1) * len[N]; let i = 0; while (i < N - 1 && t > len[i + 1]) i++; const x = (t - len[i]) / (len[i + 1] - len[i]), a = src[i], b = src[i + 1], p = src[Math.max(0, i - 1)], q = src[Math.min(N, i + 2)], x2 = x * x, x3 = x2 * x; return a.map((_, c) => (2 * x3 - 3 * x2 + 1) * a[c] + (x3 - 2 * x2 + x) * (b[c] - p[c]) * .5 + (3 * x2 - 2 * x3) * b[c] + (x3 - x2) * (q[c] - a[c]) * .5); };
  const [nr, nc] = l.seg, [c0, c1] = l.cap, R = []; for (let i = 0; i < c0; i++) R.push([0, -(1 - i / c0) * .5 * PI]); for (let i = 0; i <= nr; i++) R.push([i / nr, 0]); for (let i = 1; i <= c1; i++) R.push([1, i / c1 * .5 * PI]);
  const G = { l, nr: R.length, nc: nc + 1, p: [], n: [], out: [], f: [], ao: [] };
  return { G, rows: R.length, row(i) {
    const [t, tilt] = R[i], o = at(t), a = at(t - .03), b = at(t + .03); let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], k = 1 / Math.hypot(tx, ty, tz); tx *= k; ty *= k; tz *= k;
    let ux = 1 - tx * tx, uy = -tx * ty, uz = -tx * tz; k = 1 / Math.hypot(ux, uy, uz); ux *= k; uy *= k; uz *= k; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, ct = Math.cos(tilt), st = Math.sin(tilt), d = [0, 0, 0];
    for (let j = 0; j <= nc; j++) {
      const an = (j % nc / nc - .25) * 2 * PI, c = Math.cos(an) * ct, s = Math.sin(an) * ct; d[0] = ux * c + vx * s + tx * st; d[1] = uy * c + vy * s + ty * st; d[2] = uz * c + vz * s + tz * st;
      const own = march(F, o, d, l.g), all = own > 0 ? march(F, o, d) : 0, r = Math.min(all, own + .035, tilt ? l.max || 1 : .34), x = o[0] + d[0] * r, y = o[1] + d[1] * r, z = o[2] + d[2] * r, e = .003;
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
  if (g == 0 && z > S.jaw[2] + .02 && y < S.jaw[1] - .012) { const e = sm(S.jaw[1] - .012, S.jaw[1] - .018, y) * sm(S.jaw[2] + .02, S.jaw[2] + .05, z); W0[JAW] = W0[HEAD] * e; W0[HEAD] *= 1 - e; }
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
const CELL = .06, cellOf = (x, y, z) => (Math.floor(x / CELL) + 64) * 65536 + (Math.floor(y / CELL) + 64) * 256 + Math.floor(z / CELL) + 64;
// spacing of the spots over the leopard's body, metres
function spacing(o, l) { const [x, y, z, nx, ny] = o; if (l.head) return z > .625 ? 0 : mix(.032, .019, sm(.48, .56, z)); if (l.tail) return z < -.80 ? 0 : .066; if (l.g) { const t = sm(.06, .40, y); return mix(.024, .080, t * t * .6 + t * .4); }
  if (ny < -.62) return 0; return z > .26 ? mix(.074, .036, sm(.26, .47, z)) : ny > .86 ? .060 : .086; }
function seedSpots(Gs, rnd) {
  const { S, at } = seedSpots.o || (seedSpots.o = { S: [], at: new Array(7) }), map = new Map();
  for (let k = 0; k < 2200; k++) {
    const G = Gs[Math.min(6, [0, 0, 0, 0, 1, 1, 2, 3, 4, 5, 6][Math.floor(rnd() * 11)])]; gridAt(G, rnd(), rnd(), at); if (!at[6]) continue; const s = spacing(at, G.l); if (!s) continue; let ok = 1;
    for (const q of S) { const r = (s + q.s) * .5, e = (at[0] - q.x) ** 2 + (at[1] - q.y) ** 2 + (at[2] - q.z) ** 2; if (e < r * r * .82) { ok = 0; break; } } if (!ok) continue;
    const N = [at[3], at[4], at[5]], h = G.l.g ? [0, -1, -.2] : [0, 0, 1], d = N[0] * h[0] + N[1] * h[1] + N[2] * h[2], T = h.map((v, c) => v - N[c] * d), l = 1 / (Math.hypot(...T) || 1); for (let c = 0; c < 3; c++) T[c] *= l;
    S.push({ x: at[0], y: at[1], z: at[2], s, N, T, B: [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]], ros: s > .052 ? sm(.050, .062, s) : 0, f: rnd() * 6.283, g: rnd() * 6.283, m: 3 + Math.floor(rnd() * 3), e: 1 + rnd() * .30, w: .86 + rnd() * .3 });
  }
  for (const q of S) { const c = cellOf(q.x, q.y, q.z); (map.get(c) || map.set(c, []).get(c)).push(q); } return map;
}
const col = [0, 0, 0, 0], set = (r, g, b) => { col[0] = r; col[1] = g; col[2] = b; }, to = (r, g, b, t) => { col[0] += (r - col[0]) * t; col[1] += (g - col[1]) * t; col[2] += (b - col[2]) * t; };
function coatLeo(S, spots, o, l) {
  let [x, y, z, nx, ny, nz] = o; const zz = z; if (l.head && z > .60) z = .60 + (z - .60) / .79; const ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 260, y * 45, z * 260) : vn(x * 260, y * 260, z * 45), big = vn(x * 9 + 5, y * 9, z * 9), inn = leg ? sm(.15, .75, -nx * Math.sign(x)) * .6 : 0;
  // smoky grey back, cream flanks, white belly, chest and inner legs
  set(.265, .260, .250); to(.36, .350, .330, sm(.55, -.25, ny)); to(.200, .194, .185, sm(.6, 1, ny) * .5); if (l.tail) to(.45, .43, .39, .5);
  const white = Math.max(leg ? 0 : sm(-.25, -.75, ny + (big - .5) * .3), inn * .85, leg ? sm(.09, .03, y) * .35 : 0); to(.70, .69, .66, white); for (let c = 0; c < 3; c++) col[c] *= .86 + .22 * st + .12 * (big - .5);
  const E = S.eye, u = ax - E[0], v = y - E[1] - .22 * u;
  if (l.head) to(.52, .505, .475, Math.max(sm(.570, .545, y) * sm(.57, .61, z) * .9, sm(.024, .012, Math.hypot(u * .8, y - E[1] - .025)) * .6, sm(.030, .018, Math.hypot(u * .7, y - E[1] + .026)) * .5)); // white muzzle, chin, and above and below the eye
  // spots and rosettes
  const j = (st - .5) * .010; let dark = 0, ins = 0; const jx = x + (vn(x * 60, y * 60, z * 60) - .5) * .014, jy = y + (vn(x * 60 + 9, y * 60, z * 60) - .5) * .014 + (leg ? j : 0), jz = zz + (leg ? 0 : j), cx = Math.floor(x / CELL) + 64, cy = Math.floor(y / CELL) + 64, cz = Math.floor(z / CELL) + 64;
  if (white < .9) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const L = spots.get((cx + a) * 65536 + (cy + b) * 256 + cz + c); if (L) for (const q of L) {
    const dx = jx - q.x, dy = jy - q.y, dz = jz - q.z, R = q.s * (q.ros ? .445 : l.head ? .32 : .31) * q.w; if (dx * dx + dy * dy + dz * dz > R * R * 2.6 || nx * q.N[0] + ny * q.N[1] + nz * q.N[2] < -.1) continue;
    const u = (dx * q.T[0] + dy * q.T[1] + dz * q.T[2]) / q.e, v = dx * q.B[0] + dy * q.B[1] + dz * q.B[2], w = Math.atan2(v, u), h = (dx * q.N[0] + dy * q.N[1] + dz * q.N[2]) * .5, r = Math.sqrt(u * u + v * v + h * h) / R * (1 + .13 * Math.sin(2 * w + q.f) + .09 * Math.sin(3 * w + q.g));
    const ring = sm(.44, .70, r) * sm(1.12, .88, r), gap = sm(-.95, -.35, Math.cos(q.m * w + q.g) + .35 * Math.sin(w + q.f)); dark = Math.max(dark, mix(sm(1.10, .66, r), ring * (.18 + .78 * gap), q.ros)); ins = Math.max(ins, q.ros * sm(.72, .5, r)); } }
  if (l.tail) { const a = z * 1 + .02 * (vn(x * 30, y * 30, z * 30) - .5), k = sm(.05, .5, Math.sin(a * 62) + .25 * (big - .5)) * sm(-.78, -.86, z) * sm(-.75, -.35, ny + (big - .5) * .5); dark = Math.max(dark, k, sm(-1.24, -1.30, z)); }
  if (!l.head && !leg && !l.tail && z < .32) dark = Math.max(dark, .75 * sm(.016, .009, ax + (vn(z * 40, 3, 1) - .5) * .012) * sm(.93, .97, ny)); // the dark line along the spine
  to(.185, .170, .152, ins * .50 * (1 - white)); to(.026, .022, .019, dark * (1 - white * .8) * .95);
  if (leg && y < .012) to(.10, .08, .07, .8); // pads
  if (l.head) {
    const d = Math.hypot(u * .82, v * (v > 0 ? 1.15 : 1), (zz - E[2]) * .8), nose = .564;
    to(.17, .16, .145, sm(.013, .006, ax) * sm(.60, .66, z) * sm(.560, .580, y) * .6); // darker bridge of the nose
    to(.014, .012, .011, Math.max(sm(.0212, .0182, d), sm(.0050, .0020, Math.abs(u + (E[1] - y) * .55)) * sm(E[1] - .034, E[1] - .022, y) * sm(E[1] - .004, E[1] - .012, y) * .75, sm(.0045, .002, Math.abs(y - E[1] + .10 * u + .004)) * sm(.010, .016, u) * sm(.034, .022, u) * .8)); // rim, tear line, outer corner
    to(.060, .044, .042, sm(.0185, .0155, ax + Math.max(0, nose - y) * .8) * sm(nose - .017, nose - .013, y) * sm(nose + .0105, nose + .007, y) * sm(.668, .674, z)); to(.02, .015, .014, sm(.0035, .0015, Math.abs(ax - .0085)) * sm(.003, .0015, Math.abs(y - nose + .008)) * sm(.672, .678, z));
    const mouth = .5245 - .006 * sm(.002, .026, ax); // upper lip parted in the middle, corners low
    to(.03, .022, .02, Math.max(sm(.0032, .0012, Math.abs(y - mouth)) * sm(.605, .625, z) * sm(.040, .026, ax), sm(.0026, .0010, ax) * sm(nose - .015, nose - .019, y) * sm(.520, .524, y) * sm(.65, .66, z)) * .75);
    const wh = Math.abs(((y - .530) * 150 + .5) % 1 - .5) * 2; if (z > .632 && z < .676 && ax > .017 && y > .530 && y < .558) to(.10, .09, .08, sm(.5, .2, wh) * .5); // rows of whisker spots
  }
}
const mask = (d, r, e) => sm(r + e, r - e, d);
function coatIbex(S, spots, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 200, y * 40, z * 200) : vn(x * 160, y * 160, z * 36), big = vn(x * 7 + 2, y * 7, z * 7), w = big - .5;
  // winter ram: dark brown, a pale saddle over neck, shoulders and back, dark line along the spine
  set(.255, .195, .140); to(.31, .245, .180, sm(-.1, .5, ny) * .5);
  if (leg) { to(.055, .042, .034, sm(.66, .44, y) * .95); const back = nz * -.8 - nx * Math.sign(x) * .5; to(.42, .36, .28, sm(.40, .30, y) * sm(.1, .6, back) * .8); if (y < .072) set(.030, .026, .024); }
  else if (l.head) { to(.25, .190, .135, .6); to(.075, .056, .045, sm(.70, .80, z) * sm(.2, .8, ny) * .7); to(.33, .27, .20, sm(1.01, .97, y - (z - .72) * -.45) * .55); to(.05, .04, .034, sm(.812, .835, z)); to(.030, .022, .018, sm(.955, .930, y) * .92); const d = Math.hypot(ax - S.eye[0], y - S.eye[1], z - S.eye[2]); to(.36, .29, .21, sm(.040, .024, d) * .5); to(.02, .016, .014, sm(.0215, .0175, d)); }
  else if (l.tail) set(.045, .034, .028);
  else { const sad = Math.max(sm(.18, .30, z - (y - .8) * .35 + w * .2) * sm(.58, .74, y), sm(.15, .62, ny + w * .5) * sm(.30, .05, Math.abs(z + .02)) * .9); to(.46, .375, .275, cl(sad, 0, 1) * .62); to(.040, .030, .025, sm(.030, .012, ax) * sm(.6, .95, ny) * .8); to(.46, .41, .34, sm(-.50, -.88, ny + w * .3) * sm(.28, .1, z)); to(.52, .47, .39, sm(-.50, -.545, z) * sm(.09, .05, ax) * .9); to(.09, .068, .052, sm(.30, .40, z) * sm(.70, .58, y) * .7); }
  for (let c = 0; c < 3; c++) col[c] *= .98 * (.74 + .46 * st + .34 * w); col[3] = 0;
}
function coatWolf(S, spots, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 220, y * 40, z * 220) : vn(x * 170, y * 170, z * 34), big = vn(x * 8 + 2, y * 8, z * 6), w = big - .5, lock = vn(x * 40, y * 40, z * 11);
  set(.35, .300, .240);  // timber grey, pale throat and ruff, dark cape over the shoulders: cream undercoat, black-tipped guard hairs over the back and shoulders
  if (leg) { to(.50, .430, .330, .85); to(.56, .51, .43, sm(.1, .7, -nx * Math.sign(x)) * .7); to(.16, .13, .11, sm(.02, .008, Math.abs(ax - .080)) * sm(.3, .7, nz) * sm(.40, .25, y) * .5); if (y < .013) set(.03, .027, .025); }
  else if (l.head) { to(.115, .098, .086, sm(-.1, .5, ny) * sm(.800, .825, y) * (.65 + .35 * lock)); to(.25, .18, .12, sm(.61, .66, z) * sm(.022, .012, ax) * sm(.800, .815, y) * .75); // dark forehead, warm bridge of the nose; the mask: cheeks, sides of the muzzle, chin and a spot over each eye white
    to(.80, .77, .71, Math.max(sm(.822, .806, y) * sm(.50, .57, z), sm(.024, .036, ax) * sm(.846, .822, y) * sm(.53, .57, z) * .9, sm(.017, .006, Math.hypot(ax - .032, y - .862, z - .600) - .008) * .75)); to(.10, .085, .075, sm(.010, .004, Math.abs(ax - .052 - (.605 - z) * .55)) * sm(.846, .834, y) * sm(.80, .815, y) * sm(.62, .59, z) * .6);
    const d = Math.hypot(ax - S.eye[0], (y - S.eye[1]) * 1.25, z - S.eye[2]); to(.022, .018, .016, sm(.0200, .0150, d)); to(.03, .025, .023, sm(.0035, .001, Math.abs(y - .7905 + .02 * (z - .7))) * sm(.61, .64, z) * .8); to(.015, .013, .013, sm(.757, .761, z) * sm(.798, .802, y)); }
  else { const top = sm(-.25, .80, ny * .35 + (y - .640) * 5.2 + w * .9), saddle = l.tail ? sm(-.2, .6, ny) : top * sm(-.50, -.3, z + .1); to(.052, .046, .044, cl(saddle, 0, 1) * (.70 + .30 * lock)); to(.56, .52, .45, sm(-.2, -.8, ny + w * .3) * .85); if (!l.tail) { to(.76, .73, .67, sm(.30, .42, z) * sm(.80, .70, y - (z - .40) * .55 + w * .05) * .92); to(.055, .048, .045, sm(.10, .03, Math.abs(z - .20 - (y - .70) * .2)) * sm(.60, .70, y + w * .06) * (.6 + .4 * lock)); } if (l.tail) { const u = (-.49 - z) / .48; to(.035, .030, .028, sm(.78, .90, u + w * .2) * .9); to(.05, .043, .04, sm(.035, .012, Math.abs(u - .24)) * sm(.5, .9, ny) * .7); } to(.40, .36, .30, sm(.10, .0, Math.abs(z - .10 - (y - .62) * .3) + big * .05) * sm(.2, .8, nx * Math.sign(x)) * sm(.74, .66, y) * .35); }
  for (let c = 0; c < 3; c++) col[c] *= (l.head ? .80 : leg ? .74 : .62) * (.70 + .48 * st + .4 * w); col[3] = 0;
}
function coatFox(S, spots, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 200, y * 40, z * 200) : vn(x * 150, y * 150, z * 32), big = vn(x * 7 + 2, y * 7, z * 7), w = big - .5;
  set(.47, .185, .052); to(.36, .125, .035, sm(.2, .95, ny + w * .4) * .7); to(.50, .25, .09, sm(.1, -.4, ny) * .7);
  if (leg) { to(.018, .014, .013, sm(.36, .26, y + w * .06) * sm(-.5, .3, nz + sm(.25, .15, y))); if (y < .013) set(.02, .017, .016); }
  else if (l.head) { to(.80, .78, .74, Math.max(sm(.808, .792, y - .05 * (z - .62)) * sm(.50, .57, z), sm(.034, .046, ax) * sm(.838, .80, y) * .9)); to(.05, .035, .03, sm(.010, .004, Math.abs((z - .665) + (y - .815) * 1.4)) * sm(.012, .02, ax) * .35);
    const d = Math.hypot(ax - S.eye[0], (y - S.eye[1]) * 1.2, z - S.eye[2]); to(.018, .013, .012, sm(.0195, .0150, d)); to(.03, .022, .02, sm(.0035, .001, Math.abs(y - .789)) * sm(.62, .65, z) * .8); to(.012, .011, .011, sm(.757, .761, z) * sm(.798, .802, y)); }
  else { to(.74, .71, .66, sm(-.25, -.75, ny + w * .3) * (l.tail ? .3 : .95)); if (!l.tail) to(.82, .80, .76, sm(.31, .40, z) * sm(.71, .63, y)); if (l.tail) { const u = (-.49 - z) / .88; to(.20, .075, .028, sm(.3, .7, u) * .55); to(.86, .85, .82, sm(.84, .89, u + w * .12)); } }
  for (let c = 0; c < 3; c++) col[c] *= .76 + .38 * st + .34 * w; col[3] = 0;
}
function coatDeer(S, spots, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), leg = l.g > 0, st = leg ? vn(x * 160, y * 34, z * 160) : vn(x * 130, y * 130, z * 30), big = vn(x * 5 + 2, y * 5, z * 5), w = big - .5;
  set(.205, .152, .108); to(.150, .110, .080, sm(.3, 1, ny) * .6); // winter coat: grey-brown, the neck of a stag dark and shaggy
  if (leg) { to(.105, .072, .052, sm(.80, .5, y) * .8); to(.33, .26, .185, sm(.15, .8, -nx * Math.sign(x)) * .55); if (y < .082) set(.024, .020, .018); }
  else if (l.head) { to(.165, .118, .082, .7); to(.36, .29, .21, sm(1.345, 1.315, y - (z - .95) * -.42) * .8); to(.075, .055, .042, sm(.2, .9, ny) * sm(.85, 1.0, z) * .6); const d = Math.hypot(ax - S.eye[0], y - S.eye[1], z - S.eye[2]); to(.38, .30, .21, sm(.048, .030, d) * .55); to(.018, .014, .012, sm(.0255, .021, d)); to(.016, .014, .013, sm(1.050, 1.060, z)); to(.55, .50, .42, sm(1.02, 1.04, z) * sm(1.315, 1.300, y)); }
  else if (l.tail) { to(.50, .405, .275, sm(-.68, -.71, z)); to(.13, .09, .062, sm(.2, .8, ny) * .7 * sm(-.70, -.73, z)); }
  else { to(.080, .056, .041, sm(.30, .50, z - (y - 1.0) * -.2) * (.65 + w * .5) * .95); to(.055, .040, .032, sm(-.6, -.95, ny) * sm(.32, .2, z) * .6); }
  if (!l.head) { const r = Math.hypot(x * 1.15, (y - .955) * .66, (z + .70) * 1.1); to(.50, .405, .275, sm(.215, .140, r + w * .06 + (st - .5) * .03) * Math.max(sm(.0, .6, -nz), sm(-.62, -.66, z)) * sm(-.53, -.60, z) * (l.tail ? sm(-.73, -.69, z) : 1)); }
  for (let c = 0; c < 3; c++) col[c] *= .62 * (.76 + .42 * st + .36 * w); col[3] = 0;
}
function coatHare(S, spots, o, l) {
  const [x, y, z, nx, ny, nz] = o, ax = Math.abs(x), st = vn(x * 150, y * 150, z * 40), w = vn(x * 9, y * 9, z * 9) - .5;
  set(.74, .745, .75); to(.52, .49, .45, sm(.3, 1, ny + w) * .28); if (l.head) { const d = Math.hypot(ax - S.eye[0], y - S.eye[1], z - S.eye[2]); to(.30, .25, .20, sm(.70, .52, z) * sm(.3, .9, ny) * .3); to(.05, .04, .035, sm(.0225, .018, d)); to(.20, .14, .13, sm(.560, .572, z) * sm(.012, .006, ax) * .8); }
  for (let c = 0; c < 3; c++) col[c] *= .84 + .22 * st + .16 * w; col[3] = 0;
}
const COATS = [coatLeo, coatIbex, coatWolf, coatFox, coatDeer, coatHare];

// ---- putting the parts together. part = atlas u, v (or place on an eye, ear, horn), id, length of the fur; bI, bW = bones and weights; color.r = openness
const ID = { FUR: 0, EAR: 1, EYE: 2, HORN: 3, LEG: 5 };
const parts = () => ({ J: [], P: [], N: [], Q: [], O: [], BI: [], BW: [], I: [] });
function addLoft(S, { J, P, N, Q, O, BI, BW, I }, G) {
  {
    const l = G.l, [rx, ry, rw, rh] = l.r, tall = rh > rw * 1.05, v0 = P.length / 3, W = G.nc;
    for (let i = 0; i < G.nr; i++) for (let j = 0; j < W; j++) {
      const k = i * W + j, x = G.p[k * 3], y = G.p[k * 3 + 1], z = G.p[k * 3 + 2], ny = G.n[k * 3 + 1], a = i / (G.nr - 1), b = j / (W - 1), u = tall ? b : a, v = tall ? a : b; P.push(x, y, z); N.push(G.n[k * 3], ny, G.n[k * 3 + 2], 0); O.push(G.ao[k], 0, 0, 0);
      const zh = S.ax.joints[5][2], yl = S.front[1][1], fur = l.g ? mix(S.hoof ? .04 : .14, .62, sm(yl * .35, yl * 1.05, y)) : l.head ? mix(S.ruff || .5, S.hoof ? .06 : .10, sm(zh + .02, mix(zh, S.muz[2], .55), z)) : l.tail ? (S.hoof ? .5 : .95) : mix((S.body || .55) + (S.id ? .35 : .45) * sm(.1, -.6, ny) + .25 * sm(S.A[2] - .02, S.A[2] + .18, z), S.ruff || .5, sm(.50, .95, a)); // trunk and head meet in the same fur
      const near = l.head ? mix(.12, 1, sm(S.eye[3] * 1.2, S.eye[3] * 3.6, Math.hypot(Math.abs(x) - S.eye[0], y - S.eye[1], z - S.eye[2]))) : 1; // no hair over the eyes
      Q.push((rx + 1.5 + u * (rw - 3)) / AT, (ry + 1.5 + v * (rh - 3)) / AT, l.g ? ID.LEG : ID.FUR, cl(fur * near, 0, 1)); weigh(S, x, y, z, l.g, BI, BW);
    }
    const tri = (a, b, c) => { if (G.f[a] < -.03 && G.f[b] < -.03 && G.f[c] < -.03) return; const p = G.p, e = [0, 1, 2].map((q) => p[b * 3 + q] - p[a * 3 + q]), f = [0, 1, 2].map((q) => p[c * 3 + q] - p[a * 3 + q]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (Math.hypot(...n) < 1e-9) return;
      const A = a + v0, B = b + v0, C = c + v0; if (flip) I.push(A, C, B); else I.push(A, B, C); if (Q[A * 4 + 3] + Q[B * 4 + 3] + Q[C * 4 + 3] > .72) { if (flip) J.push(A, C, B); else J.push(A, B, C); } }; let flip = 0, vote = 0;
    for (let i = 0; i + 1 < G.nr; i++) for (let j = 0; j + 1 < W; j++) { const a = (i * W + j) * 3, b = a + 3, c = a + W * 3, p = G.p, e = [0, 1, 2].map((q) => p[b + q] - p[a + q]), f = [0, 1, 2].map((q) => p[c + q] - p[a + q]); vote += (e[1] * f[2] - e[2] * f[1]) * G.n[a] + (e[2] * f[0] - e[0] * f[2]) * G.n[a + 1] + (e[0] * f[1] - e[1] * f[0]) * G.n[a + 2]; } flip = vote < 0;
    for (let i = 0; i + 1 < G.nr; i++) for (let j = 0; j + 1 < W; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; if ((i + j) & 1) { tri(a, b, c); tri(b, d, c); } else { tri(a, b, d); tri(a, d, c); } }
  }
}
function pack({ J, P, N, Q, O, BI, BW, I }, extra) {
  for (const e of extra) { const v0 = P.length / 3, n = normals(e); for (let v = 0; v < e.p.length / 3; v++) { P.push(e.p[v * 3], e.p[v * 3 + 1], e.p[v * 3 + 2]); N.push(n[v * 3], n[v * 3 + 1], n[v * 3 + 2], 0); O.push(1, 0, 0, 0); Q.push(e.q[v * 4], e.q[v * 4 + 1], e.id, 0); BI.push(e.bone, 0, 0, 0); BW.push(1, 0, 0, 0); } for (const i of e.i) I.push(i + v0); }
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
export function build(S, jobs, rnd) {
  const px = new Uint8Array(AT * AT * 4), Gs = [], sink = parts(), B = { S, px, AT, skin: null, long: null, ready: false }; let spots = null;
  for (const l of S.lofts) { const b = loftOf(S, l); Gs.push(b.G); for (let i = 0; i < b.rows; i += 8) jobs.push(() => { for (let q = i; q < Math.min(b.rows, i + 8); q++) b.row(q); }); }
  jobs.push(() => { const [o, d, r, k] = S.eyeAt, u = unit(d), t = march(S.flesh, o, u); S.eye = [o[0] + u[0] * (t - k), o[1] + u[1] * (t - k), o[2] + u[2] * (t - k), r]; });
  if (S === LEO) for (let k = 0; k < 4; k++) jobs.push(() => { spots = seedSpots(Gs, rnd); if (k == 3) seedSpots.o = null; });
  for (const G of Gs) jobs.push(() => addLoft(S, sink, G));
  const one = COATS[S.id], trunk = { ...S.lofts[0] }, yl = S.front[1][1], zh = S.ax.joints[5][2], rest = [0, 0, 0], coat = S === LEO ? one : (S, spots, o, l) => { // the colours of the trunk run down into the legs
    const k = l.g ? sm(yl * 1.02, yl * .66, o[1]) : l.head ? sm(zh - .02 * S.L, zh + .11 * S.L, o[2]) : 1; if (k < 1) { one(S, spots, o, trunk); for (let c = 0; c < 3; c++) rest[c] = col[c]; one(S, spots, o, l); for (let c = 0; c < 3; c++) col[c] = mix(rest[c], col[c], k); } else one(S, spots, o, l); };
  for (const G of Gs) { const [rx, ry, rw, rh] = G.l.r, tall = rh > rw * 1.05, o = new Array(7), step = 24; for (let r = 0; r < rh; r += step) jobs.push(() => { for (let j = r; j < Math.min(rh, r + step); j++) for (let i = 0; i < rw; i++) { const u = (i + .5 - 1.5) / (rw - 3), v = (j + .5 - 1.5) / (rh - 3); gridAt(G, tall ? v : u, tall ? u : v, o); col[3] = 0; coat(S, spots, o, G.l); const q = ((ry + j) * AT + rx + i) * 4; for (let c = 0; c < 3; c++) px[q + c] = Math.sqrt(cl(col[c], 0, 1)) * 255; px[q + 3] = 255; } }); }
  jobs.push(() => {
    const [w, h, up, f, cup, tip] = S.ears, A = pack(sink, [-1, 1].flatMap((m) => [ear(S, m, w, h, unit(up), unit(f), cup, tip, m < 0 ? EARL : EARR), eyeball(S, m)]).concat(S.extra ? S.extra() : []));
    const geo = (long) => { const g = new InstancedBufferGeometry(); g.setIndex(long ? A.long : A.index); for (const k of ['position', 'normal', 'part', 'color', 'bI', 'bW']) g.setAttribute(k, A[k]); g.instanceCount = 0; return g; };
    B.skin = geo(false); B.long = geo(true); B.ready = true;
  });
  return B;
}
