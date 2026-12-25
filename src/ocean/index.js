// The four dives as the app sees them: what is in each, what is said about it, how the viewer drifts, who is who, and the
// loading, which is cut into small steps so the space film keeps running while the sea is being built.
//
// const sea = createSea({ rr, U, tN, cam, quality });
//   sea.work(k, ms)   do loading steps of dive k for at most ms milliseconds (always at least one); returns true when it did something,
//                     2 when the last step gave the graphics driver work that this clock does not see
//   sea.ready(k) / sea.failed(k) / sea.share(k) 0..1
//   sea.enter(k)      the viewer arrives (call it while the picture is dark)
//   sea.view(k, V)    camera of this moment into V: x, y, z, heading (yaw), pan yaw, pan pitch
//   sea.step(k, dt, C) moves everything; C = Float32Array [x,y,z, fx,fy,fz]. sea.pre(k): the light maps, once a frame before drawing
//   sea.scene(k)      draw it for each eye into a target with depth
//   sea.look(k, C)    index into SCENES[k].who of the animal in the middle of the view, or -1
//   sea.time(k)       the dive's own clock (goes into U[0].w), sea.age(k) seconds since the viewer arrived
import { Scene, BufferGeometry } from 'three';
import { createCtx, ORD } from './core.js';
import * as reef from './reef.js';
import * as school from './school.js';
import * as giants from './giants.js';
import * as moreReef from './more-reef.js';
import * as moreBlue from './more-blue.js';
import * as moreDark from './more-dark.js';
import * as moreVents from './more-vents.js';
import * as glow from './glow.js';
import * as abyss from './abyss.js';
import * as terrain from '../peak/terrain.js';
import * as clouds from '../peak/clouds.js';
import * as camp from '../peak/camp.js';
import * as birds from '../peak/birds.js';
import * as beasts from '../peak/beasts.js';
import * as wave from '../surf/wave.js';
import * as land from '../surf/land.js';
import * as surfLife from '../surf/life.js';
import * as run from '../ski/run.js';
import * as scenery from '../ski/scenery.js';
import * as skiLife from '../ski/life.js';
import * as coast from '../salmon/place.js';
import * as salmon from '../salmon/salmon.js';
import * as coastLife from '../salmon/life.js';
import { along } from './path.js';

export const NDIVE = 8, PEAK = 4, SEQ = [5, 0, 1, 2, 3, 7, 4, 6]; // SEQ = the order they are shown in: 5 = The Wave (surf/), 6 = The Descent (ski/), 7 = The Salmon Run (salmon/)
// // the four dives, and the mountain (peak/), which is loaded and drawn in the same way
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// ---- who is who. at(i, o) puts the place of one animal of the kind into o; n = how many, r = how big (m), far = how far off it can be told
const arr = (A, n, r, far, k0 = 0) => ({ n, r, far, at(i, o) { const k = (i + k0) * 4; o[0] = A[k]; o[1] = A[k + 1]; o[2] = A[k + 2]; return A[k + 3] > 0; } });
const one = (F, r, far) => ({ n: 1, r, far, at(i, o) { o[0] = F[0]; o[1] = F[1]; o[2] = F[2]; return true; } });
const rider = (R, r, far) => ({ n: 1, r, far, at(i, o) { o[0] = R.x; o[1] = R.y; o[2] = R.z; return true; } });
const spots = (list, r, far) => ({ n: list.length, r, far, at(i, o) { const s = list[i]; o[0] = s[0]; o[1] = s[1]; o[2] = s[2]; return true; } });

// name, scientific name, one line. len = seconds of film, yaw = heading in degrees round from +z, sink = metres the viewer comes down at first,
// says = later captions [second, title, text]; pan = slow look round for flat screens without head tracking [second, yaw, pitch in degrees]
export const SCENES = [
  { title: 'Coral Garden', text: 'Eight metres down. Every ripple above is a lens that sweeps a bright net of sunlight over the sand.', len: 110, yaw: 0, sink: 1.8, wade: true, squint: .25, mods: [reef, school, giants, moreReef],
    says: [[17, 'Green Turtle', 'She flies on her front flippers, one slow stroke about every four seconds.'], [37, 'Reef Manta', 'It loops backwards through the plankton again and again, mouth wide open, then glides away overhead.'],
      [62, 'Soft Corals', 'In the shade of the arch they need no sunlight: they live on what the current brings.'], [82, 'The Drop-off', 'Here the reef ends. Sea fans grow across the current and comb it for food, and the wall falls away into the blue.']],
    pan: [[0, 0, -3], [13, 0, -3], [19, -14, 3], [24, -30, 9], [31, 2, 20], [36, 4, 28], [44, 4, 30], [46, 14, 34], [51, -34, 9], [57, -30, 3], [62, -8, 2], [65, 2, 8], [69, 5, 26], [75, -4, 12], [80, 2, -1], [86, 32, -12], [93, 24, -7], [100, 0, 4], [110, -30, 8]],
    drift(t, V) { V[0] += .10 * Math.sin(t * .31); V[1] += .06 * Math.sin(t * .23); },
    who(M, c) { const t = M[1]._t, g = c.ground, on = (x, z, h) => [x, g(x, z) + h, z], R = M[2].riders; return [
      ['Reef manta ray', 'Mobula alfredi', 'When food is thick it may loop backwards dozens of times in a row.', rider(R[0], 1.2, 15)],
      ['Green turtle', 'Chelonia mydas', 'Presses down, sweeps back, recovers: about four seconds for one stroke.', rider(R[1], .55, 11)],
      ['Blacktip reef shark', 'Carcharhinus melanopterus', 'Small fish draw close to the coral when it passes.', arr(t.shark.A, 1, .6, 9)],
      ['Palette surgeonfish', 'Paracanthurus hepatus', 'Folds a blade-sharp spine out of a groove on each side of its tail.', arr(t.tang.A, t.tang.n, .12, 4.5)],
      ['Threadfin butterflyfish', 'Chaetodon auriga', 'Often seen in pairs, picking over the reef side by side.', arr(t.butter.A, t.butter.n, .10, 4)],
      ['Moorish idol', 'Zanclus cornutus', 'The only living member of its family.', arr(t.idol.A, t.idol.n, .12, 4.5)],
      ['Bullethead parrotfish', 'Chlorurus spilurus', 'Its beak scrapes the coral rock, and what it grinds comes out as sand.', arr(t.parrot.A, t.parrot.n, .18, 6)],
      ['Clown anemonefish', 'Amphiprion ocellaris', 'Lives among stinging arms that leave it alone.', arr(t.clown.A, t.clown.n, .05, 3.6)],
      ['Sea goldie', 'Pseudanthias squamipinnis', 'When the male is gone, the largest female turns into the next one.', { n: 220, r: .05, far: 3.2, at(i, o) { const k = (i < 100 ? i : i + 28) * 4, A = t.anthias.A; o[0] = A[k]; o[1] = A[k + 1]; o[2] = A[k + 2]; return i < 100 || c.quality >= .5; } }], // 100 to 127 are chromis
      ['Blue-green chromis', 'Chromis viridis', 'Hangs in the current and picks plankton out of it.', arr(t.anthias.A, 28, .05, 3.2, 100)],
      ['Magnificent sea anemone', 'Heteractis magnifica', 'Its disc can be half a metre wide.', arr(reef.anemones, reef.nAnemones, .2, 5)],
      ['Giant clam', 'Tridacna gigas', 'Algae in its bright lips live on sunlight and share the food.', spots([on(1.35, 1.35, -.1), on(-1.2, -3.5, -.1)], .28, 5)],
      ['Blue sea star', 'Linckia laevigata', 'It can grow a lost arm again.', spots([on(.55, 1.9, .03), on(-.75, 3.7, .03), on(-.9, -1.9, .03)], .12, 4.5)]]; } },
  { title: 'Giants of the Blue', text: 'Fifteen metres down in open water. The whole sky shrinks into one bright circle overhead: Snell\u2019s window.', len: 110, yaw: 13, sink: 1.8, wade: true, squint: .45, mods: [school, giants, moreBlue],
    says: [[14, 'Humpback and Calf', 'She is fourteen metres long. Her calf stays at her side, where the water she moves helps to carry it.'], [36, 'Common Dolphins', 'They hunt sardines too, and drive them up towards the light.'], [50, 'Bait Ball', 'No fish leads. Each one follows its nearest neighbours, so the school parts round a hunter and closes behind it.'], [70, 'Against the Light', 'Some thirty tonnes pass overhead, carried by the water alone.']],
    pan: [[0, 0, 0], [5, 18, -12], [9, 36, -14], [12, 22, 6], [16, -6, 19], [21, -62, 13], [26, -84, 6], [30, -58, 3], [35, 12, 3], [39, 24, 9], [44, 4, 4], [52, -4, 2], [60, 22, 5], [67, 6, 18], [73, -8, 54], [78, -14, 48], [84, -10, 44], [91, 0, 52], [97, 4, 20], [103, 6, 2], [110, 10, 0]],
    drift(t, V) { V[0] += .3 * Math.sin(t * .13); V[1] += .2 * Math.sin(t * .19); },
    who(M, c) { const R = M[1].riders, s = M[0]._t.sailfish; return [
      ['Humpback whale', 'Megaptera novaeangliae', 'Her flippers reach about a third of her length.', rider(R[0], 5, 30)],
      ['Humpback calf', 'Megaptera novaeangliae', 'It almost never strays more than its own length from its mother.', rider(R[1], 2, 26)],
      ['Humpback escort', 'Megaptera novaeangliae', 'Usually a male. It tends to stay with a mother and calf for only a few hours.', rider(R[7], 4, 26)],
      ['Common dolphin', 'Delphinus delphis', 'Beats its tail for a while, then glides: that saves strength.', { n: 5, r: .9, far: 18, at(i, o) { const q = R[2 + i]; o[0] = q.x; o[1] = q.y; o[2] = q.z; return i < 3 || c.quality > .5; } }],
      ['Sailfish', 'Istiophorus platypterus', 'They take turns: one at a time slips its bill into the school.', arr(s.A, s.n, .8, 11)],
      ['Sardines', 'Sardinella aurita', 'A turn runs through a school faster than any of its fish can swim.', { n: 1, r: 1.5, far: 12, last: true, at(i, o) { const b = c.baitBall; o[0] = b[0]; o[1] = b[1]; o[2] = b[2]; return true; } }]]; } },
  { title: 'The Midnight Zone', text: 'Eight hundred metres down, at the edge of the midnight zone. The last trace of daylight fades here, and nearly every light is made by something alive.', len: 88, yaw: 2, sink: .35, mods: [abyss, glow, school, moreDark],
    says: [[17, 'Siphonophore', 'It looks like one animal but is a colony: some of its bodies swim, some catch food, and all share one long stem.'], [35, 'Comb Jellies', 'Eight rows of beating plates carry them along. The rainbow is only lamplight, split by the plates. The blue light is their own.'], [50, 'Giant Phantom Jelly', 'Its bell is more than a metre wide. Its four curtain-like arms can grow past ten metres.']],
    pan: [[0, 0, -2], [6, 14, -2], [11, 10, 0], [17, 0, 4], [30, -4, 4], [37, 6, 0], [44, 6, 2], [51, 12, 4], [58, -6, 0], [66, -50, -4], [71, -46, -3], [77, 4, 12], [88, 0, 14]],
    drift(t, V) { V[0] += .10 * Math.sin(t * .11); V[1] += .07 * Math.sin(t * .17); },
    who(M) { const f = M[1].foci, d = M[1].dbg, t = M[2]._t, q = d.squid; return [
      ['Atolla jelly', 'Atolla wyvillei', 'Touched, it sends rings of blue light racing round its bell.', arr(d.atolla.m.A, 3, .16, 5)],
      ['Glass medusa', 'Hydrozoa', 'Pushes off with a quick squeeze, then opens slowly and coasts.', arr(d.glass.m.A, 4, .22, 6)],
      ['Giant phantom jelly', 'Stygiomedusa gigantea', 'First collected in 1899 and still rarely seen.', arr(d.giant.m.A, 1, .7, 9)],
      ['Siphonophore', 'Siphonophorae', 'The largest are reported to be forty to fifty metres long.', { n: 5, r: .5, far: 8, at(i, o) { const k = (d.stem + 8 + i * 20) * 4; o[0] = d.T[k]; o[1] = d.T[k + 1]; o[2] = d.T[k + 2]; return true; } }],
      ['Comb jelly', 'Bolinopsis infundibulum', 'Rows of beating plates split lamplight into rainbows.', arr(d.comb.A, 6, .08, 3)],
      ['Salp chain', 'Salpidae', 'A chain of clones, each one a small jet, that swims in a slow spiral.', one(f.salp, .4, 5)],
      ['Lantern-bearing squid', 'Enoploteuthidae', 'Many tiny lights on its underside hide its shadow from hunters below.', arr(q.A, 8, .07, 3.5)],
      ['Glass squid', 'Cranchiidae', 'Almost everything in it is as clear as water.', arr(q.A, 2, .16, 4, 8)],
      ['Deep-sea anglerfish', 'Ceratioidei', 'She mostly hangs still and drifts. Bacteria make the light in her lure.', one(f.angler, .13, 4.5)],
      ['Dumbo octopus', 'Cirrata', 'Cruises on seven to sixteen strokes of its fins a minute.', one(f.dumbo, .2, 5)],
      ['Lanternfish', 'Myctophidae', 'Climbs towards the surface at dusk and sinks back before dawn.', { ...arr(t.lantern.A, t.lantern.n, .04, 1.8), last: true }]]; } },
  { title: 'Black Smokers', text: 'Two and a half kilometres down. Water at some 350 degrees bursts out of the rock and turns to black smoke as it meets the cold sea.', len: 88, yaw: 14, sink: 1.0, mods: [abyss, glow, moreVents],
    says: [[23, 'Giant Tube Worms', 'No mouth and no gut. Bacteria inside them live on what the vent pours out, and feed them. No sunlight needed.'], [45, 'Dumbo Octopus', 'It rows with two fins shaped like ears. Its family holds the depth record for all octopuses: almost seven kilometres.'], [61, 'Upside-Down Pool', 'Hot water rises, and is caught under the ledge. Where it meets the cold sea it shines like a mirror.']],
    pan: [[0, 0, 0], [11, 4, -5], [21, 27, -18], [28, 27, -20], [37, -38, 2], [41, -34, 5], [46, 30, 3], [51, 84, -5], [59, 86, -5], [66, 20, 9], [78, 20, 11], [88, 14, 4]],
    drift(t, V) { V[0] += .08 * Math.sin(t * .13); V[1] += .05 * Math.sin(t * .21); },
    who(M, c) { const a = M[0], g = c.ground; return [
      ['Dumbo octopus', 'Cirrata', 'One was filmed 6957 metres down in the Java Trench, deeper than any octopus before.', one(M[1].foci.dumbo, .2, 6)],
      ['Vent crab', 'Bythograea thermydron', 'One of the top hunters of the vents. It has been seen eating mussels.', arr(a.crabs.A, a.crabs.n, .07, 4.5)],
      ['Yeti crab', 'Kiwa hirsuta', 'Dense bristles full of bacteria cover its claws. What they do for the crab is still largely unknown.', arr(a.yetis.A, a.yetis.n, .06, 5.5)],
      ['Vent eelpout', 'Thermarces cerberus', 'Picks limpets and amphipods from among the tube worms.', arr(a.fish.A, a.fish.n, .13, 5)],
      ['Vent shrimp', 'Alvinocaris lusca', 'Lives only around vents, where it picks its food off the rock.', arr(a.shrimps.A, a.shrimps.n, .05, 3)],
      ['Giant tube worm', 'Riftia pachyptila', 'Its red gills carry oxygen and sulphide to the bacteria inside it.', { ...spots(a.thickets.map((p) => [p[0], g(p[0], p[1]) + .7, p[1]]), .55, 8), last: true }],
      ['Black smoker', 'a chimney of metal sulphides', 'It grows as metals drop out of the hot water where it meets the cold.', { ...spots([[-1.55, 0, 4.1], [-1.55, 1.2, 4.1], [2.5, .5, 7.5], [2.6, 2.6, 7.5], [-4.2, .3, 5.6], [-4.3, 2.2, 5.6], [-2.75, .3, -4.9], [5.4, .6, -5.5], [-6.3, .8, -4.4]], .6, 11), last: true }]]; } },
  { title: 'Roof of the World', text: 'High on a Himalayan ridge, before dawn. Up here there is only half as much air as at the sea, and the clouds lie below your feet.', len: 103, yaw: -4, sink: 0, mods: [terrain, clouds, camp, birds, beasts],
    says: [[13, 'First Light', 'The highest summits catch the sun first. Its light has crossed so much air that mostly red is left.'], [25, 'Snow Leopard', 'Few people ever see one in the wild. This one is coming down the slope on your left.'], [36.5, 'Bearded Vulture', 'Its wings can span more than two and a half metres. It rides the wind that rises over the ridge and hardly ever needs to beat them.'],
      [51, 'A Rest in the Sun', 'The snow leopard has settled on a rock at the edge. In winter its belly fur grows to twelve centimetres, and its broad furry paws work like snowshoes.'], [73, 'The Last Flags', 'Past the last cairn the ground falls away. Pilgrims leave their flags where the wind is strongest, so that it carries the prayers further.'],
      [86, 'Sea of Clouds', 'In the night, cold heavy air sank into the valleys and its moisture turned to cloud. Only the ridges and summits stand clear of it.']],
    pan: [[0, 0, 3], [7, -5, 9], [13, -14, 13], [18, 0, 12], [23, -58, 11], [28, -61, 4], [34, -60, 1], [38.5, -5, 2], [40.5, 8, 1], [43.5, 74, 1], [46, 72, 2], [50, -20, -5], [62, -20, -6], [69, -17, -7], [73.5, -56, -13], [77, -58, -5], [81, -8, 2], [83, 4, 0], [86.5, 62, 0], [90, 58, 0], [96, -2, -6], [104, -4, -5]],
    drift(t, V) { V[0] += .03 * Math.sin(t * .37); V[1] += .008 * Math.sin(t * .8); },
    who(M, c) { const p = M[2].places, b = M[3], a = M[4]; return [
      ['Snow leopard', 'Panthera uncia', 'It cannot roar. The long thick tail helps it balance, and wraps round it like a scarf when it rests.', one(a.leo.head, .5, 26)],
      ['Bearded vulture', 'Gypaetus barbatus', 'Lives mostly on bones. It drops large ones from high up so that they break on the rocks.', one(b.vulture, 1, 40)],
      ['Bearded vulture', 'Gypaetus barbatus', 'Its rusty orange colour comes from bathing in iron-rich mud.', one(b.mate, 2, 160)],
      ['Blue sheep', 'Pseudois nayaur', 'Neither quite a sheep nor quite a goat. When it stands still its coat vanishes against the rock.', arr(a.herd, 6, .5, 16)],
      ['Alpine chough', 'Pyrrhocorax graculus', 'Nests higher than any other bird, and has followed climbers above eight thousand metres.', arr(b.choughs, 40, .35, 14)],
      ['Bar-headed goose', 'Anser indicus', 'Crosses the Himalaya on its migration. One was tracked more than seven kilometres above the sea.', { n: 1, r: 12, far: 400, at(i, o) { const s = b.geese; o[0] = s[0]; o[1] = s[1]; o[2] = s[2]; return s[3] > 0; } }],
      ['Cushion plant', 'Arenaria bryophylla', 'One of the highest flowering plants on Earth. It was collected on Everest at 6180 metres.', spots([p.cushion], .16, 5)],
      ['Snow lotus', 'Saussurea gossypiphora', 'It wears a coat of white wool that shelters its flowers from the cold.', spots([p.wool], .16, 5)],
      ['Mani stone', 'carved prayer', 'Om mani padme hum: people carve the words, and leave the stone beside the path.', spots([p.mani], .22, 5)],
      ['Prayer flags', 'lung ta, the wind horse', 'Blue, white, red, green, yellow: sky, air, fire, water, earth. The wind carries the prayers away.', spots([p.flags], .6, 9)],
      ['Chorten', 'a shrine of stacked stone', 'Those who pass walk round it clockwise. The lamp inside burns butter.', { ...spots([p.chorten], .9, 12), last: true }]]; } },
  { title: 'The Wave', text: 'Out beyond the reef at sunrise. Far away a storm has sent these waves across half an ocean.', len: 104, yaw: 0, sink: 0, mods: [wave, land, surfLife], says: [[24, 'Light Through Water', 'Where the wave is thin the low sun shines through it. Water swallows red first, so what comes out is green.'], [62, 'Inside the Barrel', 'The crest outruns the water below it, falls ahead and closes a tunnel of air.']], pan: [[0, 0, -4], [5, -40, -2], [10, -62, 3], [15, -48, 2], [20, -8, -14], [25, -16, 2], [32, -26, 6], [38, -8, -6], [44, -34, 4], [50, -120, 4], [54, -118, 4], [59, -14, 6], [66, -4, 2], [74, -10, 6], [82, -4, 1], [88, -8, 4], [91, 16, 22], [96, 6, 26], [104, 0, 0]], drift() {}, who() { return []; } },
  { title: 'The Descent', text: 'From the roof of the world down through powder, ice and forest.', len: 156, yaw: 0, sink: 0, mods: [run, scenery, skiLife],
    says: [[3, 'Diamond Dust', 'Tiny crystals of ice float in the cold air. Light bent on its way through them draws a ring round the sun.'], [17, 'Powder', 'Fresh snow is mostly air. What the skis throw up hangs behind you and shines when the sun stands behind it.'], [40, 'Ice Fall', 'Where a glacier runs over a step it breaks into towers of ice.'], [56, 'Inside the Glacier', 'Old ice swallows red light first, so what comes through is blue.'],
      [84, 'Below the Tree Line', 'Snow lies like a blanket over the forest floor and keeps it warmer than the air above.'], [114, 'Avalanche', 'A cloud of powder snow can come down faster than two hundred kilometres an hour.'], [140, 'The Frozen Lake', 'The run ends here. Turn round and look back at the way you came.']],
    pan: [[0, 0, 0], [3, 48, 4], [8, 40, 0], [12, 0, -14], [18, 0, -8], [24, 50, -4], [30, 0, -6], [35, -50, 2], [40, 0, 0], [54, 0, 0], [68, 0, -4], [71, 0, -22], [75, 0, -6], [90, 30, 2], [100, 0, 0], [113, -30, 4], [120, -70, 8], [128, -20, 2], [138, 0, 2], [148, 0, 2], [156, 0, 2]], drift() {}, who() { return []; } },
  { title: 'The Salmon Run', text: 'Every autumn they come home, and the whole coast is waiting.', len: 140, yaw: 0, sink: 0, mods: [coast, salmon, coastLife],
    says: [[9, 'Bull Kelp', 'All of this grew in one summer, from the rock to the light, a hand\u2019s breadth and more each day.'], [26, 'The Gathering', 'Every autumn the salmon crowd into the mouths of the rivers, and everything that hunts knows it.'], [46, 'The Inlet', 'Ice cut this valley, and the sea filled it. Rain falls here on most days of the year.'],
      [68, 'Upstream', 'They find the river of their birth by its smell. From here on they no longer eat.'], [92, 'The Falls', 'Each leap spends what they saved up at sea. The bears know the place.'], [119, 'Home', 'They lay their eggs where they hatched, and die. What they bring from the sea feeds the forest.']],
    pan: [[0, 0, 4], [7, -18, 8], [13, 14, 18], [19, 4, 36], [25, 18, 8], [32, -10, 14], [36, 0, 26], [41, 0, 5], [49, -36, 8], [57, 30, 10], [66, 0, 3], [73, -26, 8], [81, 26, 4], [89, 0, 0], [98, 10, 3], [107, -12, 1], [115, 0, -5], [123, -4, -10], [131, 14, -1], [140, 0, 4]],
    drift(t, V) { if (t < 34) { const k = 1 - ease(24, 34, t); V[0] += .08 * k * Math.sin(t * .31); V[1] += .05 * k * Math.sin(t * .27); } }, who() { return []; } }
];

// ---- a burst of bubbles round the viewer as he goes under
const V_BUB = /*glsl*/`uniform vec4 E;flat out vec4 c; // where and when he went in
void main(){
  float id=float(gl_VertexID);vec3 h=h31(id*1.7+3.),g=h31(id*2.3+57.);float t=uTime-E.w-h.z*h.z*2.2,s=.0012+.0065*g.y*g.y*g.y;
  // small bubbles rise at .2 to .35 m/s and swing as they go
  float a=h.x*6.2832+.10*sin(t*(3.+3.*g.x)+g.z*6.),r=.85+2.4*h.y*h.y,y=-1.9+1.5*g.x+t*(.20+22.*s);
  vec3 P=E.xyz+vec3(sin(a)*r,y,cos(a)*r),v=toView(P);float D=length(v),px=s*2./max(pix(D),1e-5),sz=clamp(px*1.3,2.5,30.),k=smoothstep(0.,.3,t)*smoothstep(10.,6.,t)*min(px*px*2./(sz*sz),1.);
  vec3 e=wUp*1.6+(D>0.?waterLight(vec3(0,1,0)):vec3(0))*.5;
  c=vec4(glow(e,P)*k,sz);gl_PointSize=sz;gl_Position=k>.003&&v.z>.05?projV(v):vec4(2,2,2,1);
}`;
const F_BUB = /*glsl*/`flat in vec4 c;
void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q),a=1.-smoothstep(.8,1.,r);
  // bright rim, a glint of the sun above and its image below
  o=vec4(c.rgb*(.10+.95*r*r*r+1.6*exp(-dot(q-vec2(-.25,-.45),q-vec2(-.25,-.45))*18.)+.5*exp(-dot(q-vec2(.2,.5),q-vec2(.2,.5))*14.))*a,0);}`;

export function createSea({ rr, U, tN, cam, quality = 1, target, off = false, mark = () => {}, skip = new Set() }) {
  // quality = the level now; a dive that is finished after a change gets the new one
  const D = [], p = new Float32Array(3), C = new Float32Array(6);
  for (let k = 0; k < NDIVE; k++) D.push({ scene: new Scene(), ctx: null, mods: [], who: null, steps: [], at: 0, total: 1, ok: false, bad: off || skip.has('s' + k), t: 0, t0: 0, E: null, wait: 0, all: 0, worst: 0 });

  // the loading of one dive, in order: make the modules, start compiling the shaders, build the geometry, then draw each thing once out of sight
  function plan(k) {
    const d = D[k], S = SCENES[k], sc = d.scene, add = (...f) => d.steps.push(...f), gpu = (f) => { f.gpu = 1; d.steps.push(f); }; sc.matrixAutoUpdate = sc.matrixWorldAutoUpdate = false;
    const later = [], names = [], put = (list) => { for (const o of list) sc.add(o); };
    add(() => { d.ctx = createCtx({ rr, U, tN, dive: k, seed: 1, quality }); put(d.ctx.water.objects); later.push(...d.ctx.water.jobs); });
    for (const m of S.mods) add(() => { const x = m.create(d.ctx); d.mods.push(x); put(x.objects); later.push(...(x.jobs || [])); });
    add(() => {
      if (S.wade) { // the bubbles
        const g = new BufferGeometry(); g.setDrawRange(0, 170); d.E = { value: new Float32Array([0, 0, 0, -99]) };
        d.bub = d.ctx.mesh(g, d.ctx.mat({ vs: V_BUB, fs: F_BUB, blend: 'add', uniforms: { E: d.E } }), ORD.ADD + 5, true); d.bub.visible = false; sc.add(d.bub);
      }
      const seen = new Set(); for (const o of sc.children) if (!seen.has(o.material)) { seen.add(o.material); gpu(() => { d.wait++; rr.compileAsync(o, cam, sc).then(() => { d.wait--; }); }); }
      const cs = d.ctx.water.casters; if (cs) for (const o of cs.children) if (!seen.has(o.material)) { seen.add(o.material); gpu(() => { d.wait++; rr.compileAsync(o, cam, cs).then(() => { d.wait--; }); }); }
      const mats = [...seen]; for (const m of mats) names.push(() => { const p = rr.properties.get(m).currentProgram; if (p) { p.getUniforms(); p.getAttributes(); } });
      add(...later, () => { d.who = S.who(d.mods, d.ctx); if (quality < 1) setQuality(k, quality); for (const m of d.mods) if (m.start) m.start(); });
      let since = 0; add(() => { if (!since) since = performance.now(); return d.wait > 0 && performance.now() - since < 30000 ? false : true; });
      // ask for the names inside every program before anything is drawn: later the question would have to wait for the drawing
      add(...names);
      // send every buffer to the GPU and let the driver finish its programs, one object per step, into a tiny target
      (d.ctx.water.casters ? gpu : add)(() => { C[0] = C[1] = C[2] = C[3] = C[4] = 0; C[5] = 1; U.value[3] = 0; move(k, 1 / 60); d.ctx.water.pre(rr, 0); });
      for (const o of [...sc.children]) gpu(() => { const v = o.visible; o.visible = true; one1.children[0] = o; rr.setRenderTarget(target()); rr.clear(true, true, false); rr.render(one1, cam); o.visible = v; });
      // let the animals settle into their stride
      for (let i = 0; i < 20; i++) add(() => { for (let j = 0; j < 3; j++) move(k, 1 / 30); });
      // let go of everything only the building needed
      add(() => { d.ok = true; for (const m of d.mods) { if (m.jobs) m.jobs.length = 0; if (m.start) m.start(); } later.length = names.length = d.ctx.water.jobs.length = 0; });
      d.total = d.steps.length;
    });
  }
  const one1 = new Scene(); one1.matrixAutoUpdate = one1.matrixWorldAutoUpdate = false; one1.children = [null];
  function move(k, dt) { const d = D[k]; d.t += dt; d.ctx.water.update(dt, d.t, C); for (let i = 0; i < d.mods.length; i++) if (d.mods[i].update) d.mods[i].update(dt, d.t, C); }
  function setQuality(k, q) { quality = q; const d = D[k]; if (!d.ctx) return; d.ctx.quality = q; d.ctx.water.setQuality(q); for (const m of d.mods) if (m.setQuality) m.setQuality(q); }

  return {
    D, setQuality,
    work(k, ms) {
      const d = D[k]; if (d.ok || d.bad) return false; if (!d.steps.length) plan(k); mark('s:' + k);
      const t0 = performance.now(); let t = t0, f = null;
      try {
        while (d.at < d.steps.length) {
          f = d.steps[d.at]; if (f() === false) { if (t > t0) break; return false; } // the driver is still compiling
          const n = performance.now();
          //DBG
          (d.log = d.log || []).push([d.at, +(n - t).toFixed(1), String(d.steps[d.at]).slice(0, 70)]);
          //DBG
          d.steps[d.at++] = null; d.worst = Math.max(d.worst, n - t); d.all += n - t; t = n; if (f.heavy || t - t0 > ms) break; // heavy: a stretch of picture baked by the graphics chip, one a frame
        }
      } catch (e) { d.bad = true; console.error(e); } // the film leaves this dive out
      return f && (f.gpu || f.heavy) ? 2 : true;
    },
    giveUp(k) { D[k].bad = true; },
    ready: (k) => D[k].ok, failed: (k) => D[k].bad, share: (k) => D[k].at / Math.max(D[k].total, 40), time: (k) => D[k].t, age: (k) => D[k].t - D[k].t0, scene: (k) => D[k].scene,
    enter(k) { const d = D[k]; d.t0 = d.t; if (d.ctx.water.start) d.ctx.water.start(); for (const m of d.mods) if (m.start) m.start(); },
    splash(k, V) { const d = D[k]; if (!d.E) return; const e = d.E.value; e[0] = V[0]; e[1] = V[1]; e[2] = V[2]; e[3] = d.t; },
    view(k, V) {
      const S = SCENES[k], a = D[k].t - D[k].t0; along(k, a, V); S.drift(a, V); V[1] += S.sink * (1 - ease(-4, 15, a)) / (1 - ease(-4, 15, 0)); V[3] = S.yaw * .0174533;
      const P = S.pan; let i = 0; while (i < P.length - 2 && a > P[i + 1][0]) i++; const f = ease(P[i][0], P[i + 1][0], a); V[4] = (P[i][1] + (P[i + 1][1] - P[i][1]) * f) * .0174533; V[5] = (P[i][2] + (P[i + 1][2] - P[i][2]) * f) * .0174533;
    },
    step(k, dt, Q) { const d = D[k]; for (let i = 0; i < 6; i++) C[i] = Q[i]; move(k, dt); if (d.bub) d.bub.visible = d.t - d.E.value[3] < 12.5; },
    pre(k) { D[k].ctx.water.pre(rr, D[k].t); },
    look(k, Q) {
      const d = D[k], W = d.who, c = d.ctx; let best = -1, bs = 1, bx = 0, by = 0, bz = 0;
      for (let w = 0; w < W.length; w++) {
        const e = W[w][3]; if (e.last && best >= 0) continue; // crowds and scenery only when nobody else is there
        for (let i = 0; i < e.n; i++) {
          if (!e.at(i, p)) continue; const x = p[0] - Q[0], y = p[1] - Q[1], z = p[2] - Q[2], l = Math.sqrt(x * x + y * y + z * z); if (l > e.far || l < .3) continue;
          const f = x * Q[3] + y * Q[4] + z * Q[5]; if (f < l * .7) continue; const off = Math.sqrt(Math.max(l * l - f * f, 0)) / f, lim = Math.max(e.r / l, .05), s = off / lim;
          if (s < bs) { bs = s; best = w; bx = p[0]; by = p[1]; bz = p[2]; }
        }
      }
      if (best >= 0) { // nothing in the way?
        const x = bx - Q[0], y = by - Q[1], z = bz - Q[2], l = Math.sqrt(x * x + y * y + z * z), r = W[best][3].r;
        if (c.ground) for (let i = 1; i < 9; i++) { const f = i / 9; if (Q[1] + y * f < c.ground(Q[0] + x * f, Q[2] + z * f) - .12) return -1; }
        const s = c.solids; for (let i = 0, n = c.nSolids * 4; i < n; i += 4) { const ax = s[i] - Q[0], ay = s[i + 1] - Q[1], az = s[i + 2] - Q[2], f = (ax * x + ay * y + az * z) / l, m = s[i + 3] * .8; if (f > 0 && f < l - r - m && ax * ax + ay * ay + az * az - f * f < m * m) return -1; }
      }
      return best;
    }
  };
}
