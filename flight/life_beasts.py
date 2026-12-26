"""Ibex, cow and swan as moving models. Flesh is a smooth union of tapered capsules on the bones (as in src/peak/beasts.js), meshed once in its pose, bound to a few bones by nearness;
hair lies on it as thousands of single locks that follow the way the coat grows. Feet stand still; the trunk sways a little above them.
Measures: Capra ibex, male: shoulder .85-.94 m, head and body 1.3-1.5 m, horns .7-1 m; female: shoulder .70-.78 m, horns .15-.30 m. Brown Swiss cow: withers 1.36-1.48 m, trunk 1.6-1.7 m, head .5 m.
Cygnus olor: 1.4-1.6 m with outstretched neck, afloat about .9 m of body, head .6-.75 m above the water.
python life_beasts.py [ibex1|ibex2|cow|swan]"""
import sys
from life_lib import *
from scipy.spatial import cKDTree
D = np.pi / 180
def Rx(a): a = a * D; c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) # + lowers the front
def Ry(a): a = a * D; c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]) # + turns the front to the right
def Rz(a): a = a * D; c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])
def cap(p, a, ra, b, rb, sq=1.):
    a, b = np.array(a, float), np.array(b, float); q = np.array([1 / sq, 1, 1]); mid = (a[0] + b[0]) / 2; P = (p - [mid, 0, 0]) * q; A = (a - [mid, 0, 0]) * q; B = (b - [mid, 0, 0]) * q; v = B - A; t = np.clip((P - A) @ v / (v @ v + 1e-12), 0, 1); return (np.linalg.norm(P - A - t[:, None] * v, axis=1) - (ra + (rb - ra) * t)) * min(1, sq)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
class Beast:
    """F = list of (bone, a, ra, b, rb, squash, blend); bones = {name: (parent, joint)}"""
    def __init__(s, bones, F, axes, tau=.022, carve=()):
        s.names = list(bones); s.bones = bones; s.F = F; s.tau = tau; s.carve = carve; s.parts = []; N = [len(a) for a in axes]; Fg = np.empty(N, 'f4'); Y, Z = np.meshgrid(axes[1], axes[2], indexing='ij')
        for i, x in enumerate(axes[0]): Fg[i] = s.f(np.column_stack([np.full(Y.size, x), Y.ravel(), Z.ravel()])).reshape(Y.shape)
        from skimage.measure import marching_cubes
        v, t, _, _ = marching_cubes(Fg, 0); s.p = np.column_stack([np.interp(v[:, k], np.arange(N[k]), axes[k]) for k in range(3)]); s.t = t; e = 2e-3
        for _ in range(2): s.p = s.p - s.g(s.p) * np.clip(s.f(s.p), -.01, .01)[:, None]
        a = s.p[t]; ok = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-9; s.t = t[ok]; s.n = s.g(s.p); s.w = s.weigh(s.p); s.ao = np.clip(s.f(s.p + s.n * .05) / .05, 0, 1) * .6 + np.clip(s.f(s.p + s.n * .015) / .015, 0, 1) * .4
        f = np.cross(s.p[s.t[:, 1]] - s.p[s.t[:, 0]], s.p[s.t[:, 2]] - s.p[s.t[:, 0]]); s.area = np.linalg.norm(f, axis=1) / 2
        if (f * s.n[s.t[:, 0]]).sum() < 0: s.t = s.t[:, ::-1]
    def f(s, p):
        d = np.full(len(p), 9.)
        for b, a, ra, c, rb, sq, k in s.F:
            lo = np.minimum(np.array(a) - ra, np.array(c) - rb) - .12; hi = np.maximum(np.array(a) + ra, np.array(c) + rb) + .12; m = np.flatnonzero(((p > lo) & (p < hi)).all(1) | (d > 8)) # far things need no exact blend
            if len(m): d[m] = smin(d[m], cap(p[m], a, ra, c, rb, sq), k)
        for a, ra, c, rb, sq, k in s.carve: e = cap(p, a, ra, c, rb, sq); d = -smin(-d, e, k)
        return d
    def g(s, p, e=2.5e-3): return unit(np.column_stack([s.f(p + np.eye(3)[c] * e) - s.f(p - np.eye(3)[c] * e) for c in range(3)]))
    def weigh(s, p):
        w = np.zeros((len(p), len(s.names)))
        for b, a, ra, c, rb, sq, k in s.F: j = s.names.index(b); w[:, j] = np.maximum(w[:, j], np.exp(-np.maximum(cap(p, a, ra, c, rb, sq), 0) / s.tau))
        w += 1e-9 * (np.arange(len(s.names)) == 0); return w / w.sum(1, keepdims=True)
    def add(s, p, i, col, m, bone=None, w=None):
        p = np.asarray(p, float); n = len(p)
        if w is None: w = np.zeros((n, len(s.names))); w[:, s.names.index(bone)] = 1
        s.parts.append((p, np.asarray(i), np.column_stack([np.broadcast_to(np.asarray(col, float), (n, 3)), np.full(n, m)]), w))
    def skin(s, col): s.add(s.p, s.t, col, 6, w=s.w)
    def fur(s, n, L, W, flow, col, lift=.22, seed=1, keep=None):
        """locks of hair: thin triangles laid along flow(p, n); L, W, col are functions of place"""
        R = np.random.default_rng(seed); j = R.choice(len(s.t), n * 2, p=s.area / s.area.sum()); u, v = R.random((2, n * 2)); q = u + v > 1; u[q], v[q] = 1 - u[q], 1 - v[q]; b = np.column_stack([1 - u - v, u, v]); T = s.t[j]; p = (s.p[T] * b[..., None]).sum(1); nr = unit((s.n[T] * b[..., None]).sum(1)); w = (s.w[T] * b[..., None]).sum(1); l = L(p, nr); k = np.flatnonzero((l > .002) & (R.random(n * 2) < (keep(p, nr) if keep else 1)))[:n]; p, nr, w, l = p[k], nr[k], w[k], l[k] * R.uniform(.7, 1.3, len(k)); d = flow(p, nr) + R.normal(0, .16, p.shape); d = unit(d - nr * (d * nr).sum(1)[:, None]); sd = np.cross(nr, d); wd = W(p, nr) * R.uniform(.7, 1.3, len(k)); c = col(p, nr); tone = R.uniform(.84, 1.16, (len(k), 1)); bs = p - nr * .001; tip = p + d * l[:, None] + nr * (l * lift * R.uniform(.5, 1.5, len(k)))[:, None]; P = np.stack([bs - sd * wd[:, None] / 2, bs + sd * wd[:, None] / 2, tip], 1).reshape(-1, 3); C = np.stack([c * tone * .84, c * tone * .84, c * tone * 1.10], 1).reshape(-1, 3); s.add(P, np.arange(len(P)).reshape(-1, 3), C, 6, w=np.repeat(w, 3, 0)); return len(k)
    def eye(s, c, r, ax, iris, bone='head', slot=True, lid=(40, 32, 26)):
        c = np.array(c, float); ax = unit(np.array(ax, float)); n, m = 11, 16; u = unit(np.cross(UP, ax)); v = np.cross(ax, u); th = np.linspace(0, np.pi, n) ** 1.0; ph = np.arange(m) / m * 2 * np.pi; q = np.cos(th)[:, None, None] * ax + np.sin(th)[:, None, None] * (np.cos(ph)[None, :, None] * u + np.sin(ph)[None, :, None] * v); q = q.reshape(-1, 3); a, b = q @ u, q @ v; f = q @ ax; pu = (np.abs(a) < .50) & (np.abs(b) < .20) if slot else (a * a + b * b < .30); iri = (a * a + b * b < .62); col = np.where((pu & (f > 0))[:, None], np.array([7, 7, 9.]), np.where((iri & (f > 0))[:, None], np.array(iris, float), np.array([30, 24, 20.]))); s.add(c + q * r, grid(n, m, True), col, 4, bone)
        a = np.linspace(0, 2 * np.pi, 15)[:-1]; ring = c + ax * r * .30 + (np.cos(a)[:, None] * u * 1.18 + np.sin(a)[:, None] * v * .86) * r * 1.02; p, i = tube(np.vstack([ring, ring[:2]]), r * .24, 5, False); s.add(p, i, lid, 6, bone)
    def ear(s, root, d, up, L, W, bone, out, inn, cup=.35, n=9, thick=.004):
        """a leaf-shaped shell, open to the side 'up'"""
        root = np.array(root, float); d = unit(np.array(d, float)); up = np.array(up, float); up = unit(up - d * (up @ d)); sd = np.cross(up, d); t = np.linspace(0, 1, n); w = W * np.sin(np.pi * np.clip(t * .90 + .10, 0, 1) ** .80) ** .75 * .5 + W * .03; x = np.linspace(-1, 1, 7)
        for sg, col in ((-1, out), (1, inn)): P = root + d * (t * L)[:, None, None] + sd * (x[None, :] * w[:, None])[..., None] + up * ((np.abs(x)[None, :] ** 1.6 * w[:, None] * cup * 1.8) * (1 - .5 * t[:, None]) + sg * thick * (1 - np.abs(x)[None, :] ** 4) * .5 - .06 * L * t[:, None] ** 2)[..., None]; c = np.array(col, float)[None, None] * (.80 + .25 * np.abs(x)[None, :, None] + .1 * t[:, None, None]); s.add(P.reshape(-1, 3), grid(n, 7), np.broadcast_to(c, P.shape).reshape(-1, 3), 6, bone)
    def pose(s, q):
        """q[bone] = turning (3x3) at its joint; returns all corners"""
        M = {}
        for b in s.names: par, j = s.bones[b]; j = np.array(j, float); R = q.get(b, np.eye(3)); o = j - R @ j; M[b] = (R, o) if par is None else (M[par][0] @ R, M[par][0] @ o + M[par][1])
        p, w = s.P, s.W; o = np.zeros_like(p)
        for k, b in enumerate(s.names): m = w[:, k] > 1e-4; o[m] += w[m, k][:, None] * (p[m] @ M[b][0].T + M[b][1])
        return o
    def done(s): s.P = np.concatenate([x[0] for x in s.parts]); s.C = np.concatenate([x[2] for x in s.parts]); s.W = np.concatenate([x[3] for x in s.parts]); s.W[s.W < 1e-4] = 0; s.W /= s.W.sum(1, keepdims=True); k = 0; I = []; [I.append(x[1] + sum(len(y[0]) for y in s.parts[:j])) for j, x in enumerate(s.parts)]; s.I = np.concatenate(I)
def axes(lo, hi, h, fine):
    """grid lines h apart, closer inside the given stretch per axis: fine = [(from, to, h), ...] for x, y, z"""
    o = []
    for k in range(3):
        x, L = lo[k], []; 
        while x < hi[k]: L.append(x); a, b, g = fine[k]; e = float(sm(-.05, 0, x - a) * sm(.05, 0, x - b)) if fine[k] else 0; x += mix(h, g, e)
        o.append(np.array(L + [x]))
    return o
def bump(t, a, b, r=.4): return float(sm(a, a + r, t) * sm(b, b - r, t))
def leg(F, side, J, R, hoof, sq=.8, blend=.05):
    """J = joints from the hip or shoulder down, R = (radius at the top, at the bottom) of each piece"""
    for k in range(len(R)): a, b = J[k], J[k + 1]; F.append(('body', (side * a[0], a[1], a[2]), R[k][0], (side * b[0], b[1], b[2]), R[k][1], sq if k < 2 else .95, blend if k < 2 else .022))
    x, y, z = J[-1]; w = hoof
    for g in (-1, 1): F.append(('body', (side * x + g * w * .50, y - w * .9, z + w * .5), w * .62, (side * x + g * w * .48, w * .50, z + w * 1.35), w * .50, .95, .008)); F.append(('body', (side * x + g * w * .50, w * .62, z + w * .45), w * .62, (side * x + g * w * .48, w * .45, z + w * 1.2), w * .46, .95, .006)) # two toes
# ---------------------------------------------------------------- ibex
def horn(B, base, sg, L, turn, th0, r0, spread, col, knobs, bone='head', flat=.74):
    n = 150 if L > .4 else 50; m = 14; s_ = np.linspace(0, 1, n); th = (th0 - turn * s_ ** .92) * D; dz, dy = np.cos(th), np.sin(th); st = L / (n - 1); z = base[2] - np.concatenate([[0], np.cumsum(dz[:-1])]) * st; y = base[1] + np.concatenate([[0], np.cumsum(dy[:-1])]) * st; x = sg * (base[0] + spread * np.sin(s_ * 1.9) / np.sin(1.9) * s_ ** .9); P = np.column_stack([x, y, z]); T = unit(np.gradient(P, axis=0)); X = np.array([1., 0, 0]); X = unit(X - T * (T @ X)[:, None]); F = np.cross(X, T); front = F * np.sign(F[0] @ np.array([0, .2, 1])); r = r0 * (1 - s_) ** .72 + .004; a = np.arange(m) / m * 2 * np.pi; ca, sa = np.cos(a), np.sin(a); sup = lambda v: np.sign(v) * np.abs(v) ** .72
    ph = knobs * (s_ ** .86); k = (.5 + .5 * np.cos(2 * np.pi * ph)) ** 2.2 * sm(1, .80, s_) * sm(0, .03, s_) if knobs else 0 * s_; fine = .5 + .5 * np.sin(2 * np.pi * ph * 5); fa = sup(ca)[None] * (1 + (.20 * k[:, None] * np.clip(ca, 0, 1)[None] ** .5)) ; side = sup(sa)[None] * flat * (1 + .12 * k[:, None] * np.clip(ca + .35, 0, 1)[None]); p = P[:, None] + front[:, None] * (fa * r[:, None])[..., None] + X[:, None] * (side * r[:, None])[..., None]; c = np.array(col, float) * (.74 + .34 * k[:, None] * np.clip(ca + .3, 0, 1)[None] + .10 * fine[:, None] + .10 * (ca[None] > 0) + .14 * s_[:, None])[..., None]; q = np.vstack([p.reshape(-1, 3), P[-1] + T[-1] * .004]); i = grid(n, m, True); j = np.arange(m) + (n - 1) * m; i = np.vstack([i, np.column_stack([j, np.roll(j, -1), np.full(m, n * m)])]); B.add(q, i, np.vstack([c.reshape(-1, 3), c[-1, 0]]), 0, bone)
def ibex(male):
    k = 1. if male else .80 # the female is modelled in male size, then made smaller
    F = []; nk = 1. if male else .80
    F += [('body', (0, .675, .230), .202, (0, .672, 0), .208, .80, .07), ('body', (0, .670, 0), .206, (0, .695, -.24), .180, .92, .07), ('body', (0, .735, -.27), .148, (0, .735, -.42), .112, .98, .07), ('body', (0, .855, .19), .050, (0, .825, -.03), .045, 1, .08), ('body', (0, .825, -.03), .045, (0, .838, -.36), .046, 1, .07)]
    if male: # head up
        neck = [(0, .775, .275), (0, .900, .385), (0, 1.000, .470), (0, 1.075, .530)]; hd = np.array([0, 1.085, .555]); hp = 0.
    else: # grazing: neck stretched down in front of the feet
        neck = [(0, .740, .300), (0, .640, .470), (0, .480, .590), (0, .335, .660)]; hd = np.array([0, .300, .680]); hp = 30.
    rr = [.160, .132, .108, .084]; fr = [.105, .090, .078, .066]
    for j, b in enumerate(('neck1', 'neck2', 'neck3')): F.append((b, neck[j], rr[j] * nk, neck[j + 1], rr[j + 1] * nk, .78, .06))
    if male: F += [('neck1', (0, .640, .330), .110, (0, .800, .440), .092, .82, .07), ('neck2', (0, .800, .440), .092, (0, .930, .530), .072, .82, .05), ('neck3', (0, .930, .530), .070, (0, .995, .580), .055, .85, .05)]
    else: F += [('neck1', (0, .620, .300), .100, (0, .560, .440), .078, .8, .07), ('neck2', (0, .560, .440), .078, (0, .420, .560), .062, .8, .05)]
    H = lambda x, y, z: tuple(hd + Rx(hp) @ np.array([x, y, z]))
    F += [('head', H(0, -.004, .060), .050, H(0, -.098, .215), .0275, .72, .03), ('jaw', H(0, -.085, .040), .046, H(0, -.112, .110), .036, .80, .03)]
    F += [('head', H(0, -.010, 0), .064, H(0, -.030, .075), .057, .98, .04), ('head', H(0, -.050, .100), .050, H(0, -.128, .222), .0330, .88, .04), ('head', H(0, -.083, .195), .028, H(0, -.112, .243), .0225, 1.15, .02), ('jaw', H(0, -.078, .070), .044, H(0, -.146, .196), .0225, .85, .03), ('head', H(.040, -.004, .070), .021, H(.037, -.026, .105), .017, 1, .02), ('head', H(-.040, -.004, .070), .021, H(-.037, -.026, .105), .017, 1, .02), ('head', H(.030, .030, .034), .036 if male else .022, H(.026, .022, .050), .032 if male else .020, 1, .03), ('head', H(-.030, .030, .034), .036 if male else .022, H(-.026, .022, .050), .032 if male else .020, 1, .03)]
    F += [('tail', (0, .795, -.49), .034, (0, .735, -.60), .018, 1, .04)]
    st = (.0, .05, -.02, -.07) if male else (.10, -.07, .03, -.10) # how far each foot stands ahead: left and right front, left and right hind
    R1 = [(.060, .092), (.090, .066), (.064, .039), (.0385, .0290), (.0325, .0300)]; R2 = [(.128, .080), (.074, .039), (.0400, .0300), (.0335, .0300)]; R1, R2 = ([tuple(np.array(r) * (1 if male else .92)) for r in Q] for Q in (R1, R2))
    for sg, dz in ((-1, st[0]), (1, st[1])): leg(F, sg, [(.070, .795, .205), (.108, .640, .300 + dz * .15), (.113, .515, .195 + dz * .2), (.103, .290, .215 + dz * .65), (.099, .108, .208 + dz), (.099, .064, .228 + dz)], R1, .026); F.append(('body', (sg * .102, .285, .222 + dz * .65), .0370, (sg * .101, .262, .220 + dz * .7), .0330, .95, .02))
    for sg, dz in ((-1, st[2]), (1, st[3])): leg(F, sg, [(.080, .705, -.335), (.126, .545, -.272 + dz * .3), (.104, .370, -.478 + dz * .75), (.100, .112, -.450 + dz), (.100, .064, -.432 + dz)], R2, .026); F.append(('body', (sg * .080, .695, -.440), .096, (sg * .108, .470, -.440 + dz * .5), .042, .74, .05)); F.append(('body', (sg * .104, .392, -.497 + dz * .75), .024, (sg * .102, .345, -.480 + dz * .8), .032, .85, .02))
    bones = {'body': (None, (0, .7, 0)), 'neck1': ('body', neck[0]), 'neck2': ('neck1', neck[1]), 'neck3': ('neck2', neck[2]), 'head': ('neck3', neck[3]), 'jaw': ('head', H(0, -.06, .05)), 'earL': ('head', H(-.062, .016, .012)), 'earR': ('head', H(.062, .016, .012)), 'tail': ('body', (0, .80, -.49))}
    hz = (hd[2] - .06, hd[2] + .26); hy = (hd[1] - (.16 if male else .26), hd[1] + .06); h = .0175 if male else .0185
    B = Beast(bones, F, axes((-.26, -.01, -.68), (.26, 1.20, .95), h, [(-.07, .07, .0092), (*hy, .0092), (*hz, .0092)]), .024, [(H(.020, -.112, .262), .0055, H(.012, -.104, .238), .004, 1, .006), (H(-.020, -.112, .262), .0055, H(-.012, -.104, .238), .004, 1, .006), (H(.0555, -.026, .088), .013, H(.050, -.030, .086), .011, 1, .010), (H(-.0555, -.026, .088), .013, H(-.050, -.030, .086), .011, 1, .010)])
    ih = lambda p: (p - hd) @ Rx(hp) # into the head's own frame
    hb = lambda p: B.weigh(p)[:, [4, 5]].sum(1)
    def coat(p, n):
        x, y, z = p.T; q = ih(p); inh = (q[:, 2] > -.02) & (np.linalg.norm(q - [0, -.06, .1], axis=1) < .24); f = fbm(p * 7, 3, 3); base = np.array([116, 99, 80.]) if male else np.array([132, 112, 88.]); dark = np.array([62, 51, 43.]); pale = np.array([186, 175, 154.])
        c = np.tile(base, (len(p), 1)) * (.86 + .28 * f)[:, None]; c = mix(c, base * .80, (sm(.55, .95, n[:, 1]) * .35)[:, None]); fl = sm(.090, .02, np.abs(y - .560)) * sm(.30, .15, np.abs(z + .04)) * sm(.05, .12, np.abs(x)); c = mix(c, dark, fl[:, None] * .60)
        bel = sm(-.35, -.8, n[:, 1]) * sm(.62, .56, y) * sm(.26, .16, np.abs(z + .05)); c = mix(c, pale, bel[:, None]); lo = sm(.62, .46, y) * (~inh if not male else 1); legf = lo * (1 - bel) * np.where(np.abs(z) > .10, 1, 0); inner = sm(-.1, .7, -n[:, 0] * np.sign(x)); c = mix(c, dark, (legf * .85)[:, None]); c = mix(c, pale * .84, (legf * inner * sm(.10, .2, y) * .55)[:, None]); c = mix(c, pale * .9, (sm(.45, .30, y) * legf * sm(.2, .8, -n[:, 2]) * .45)[:, None])
        ru = sm(.35, .8, -n[:, 2]) * sm(-.42, -.50, z) * sm(.55, .66, y); c = mix(c, pale, ru[:, None] * .75); ch = sm(.2, .8, n[:, 2]) * sm(.80, .6, y) * sm(.24, .32, z) * (~inh); c = mix(c, dark * 1.15, ch[:, None] * .55); dor = sm(.022, .008, np.abs(x)) * sm(.7, .9, n[:, 1]) * sm(.25, .1, z); c = mix(c, dark, dor[:, None] * .55)
        ty = q[:, 1]; tz = q[:, 2]; hc = np.tile(base * [1.0, .98, .96], (len(p), 1)) * (.88 + .22 * f)[:, None]; hc = mix(hc, dark * 1.25, (sm(.12, .20, tz) * sm(.0, .7, n[:, 1]) * .55)[:, None]); hc = mix(hc, pale * .92, (sm(.205, .235, tz) * .55)[:, None]); hc = mix(hc, np.array([54, 44, 40.]), (sm(.232, .246, tz) * sm(-.095, -.105, ty) * 0 + sm(.012, .006, np.linalg.norm(np.column_stack([np.abs(q[:, 0]) - .018, ty + .110, tz - .256]), axis=1)))[:, None]); ey = np.linalg.norm(np.column_stack([np.abs(q[:, 0]) - .050, ty + .027, tz - .088]), axis=1); hc = mix(hc, dark * .8, (sm(.024, .015, ey) * .8)[:, None]); mth = sm(.004, .0015, np.abs(ty + .128 + (tz - .2) * .50)) * sm(.17, .19, tz); hc = mix(hc, np.array([40, 32, 30.]), mth[:, None] * .8); c = np.where(inh[:, None], hc, c)
        hf = sm(.052, .046, y) * (np.abs(x) > .05) * (~inh); return mix(c, np.array([44, 39, 36.]), hf[:, None])
    B.skin(coat(B.p, B.n) * (.52 + .44 * B.ao)[:, None])
    def L(p, n):
        y = p[:, 1]; q = ih(p); face = np.linalg.norm(q - [0, -.07, .13], axis=1) < .16; l = np.interp(y, [.05, .12, .35, .55, .7], [0, .012, .015, .026, .028]) if male else np.where(p[:, 2] > .40, .022, np.interp(y, [.05, .12, .35, .55, .7], [0, .012, .015, .024, .026])); neckm = sm(.25, .40, p[:, 2]) * (~face) * (y > (.62 if male else 9)); l = l + neckm * .014; l = np.where(face, mix(.017, .007, sm(.02, .14, q[:, 2])), l); e = np.linalg.norm(np.column_stack([np.abs(q[:, 0]) - .050, q[:, 1] + .027, q[:, 2] - .088]), axis=1); return np.where((e < .020) | (q[:, 2] > .236) & face, 0, l)
    def flow(p, n): q = ih(p); face = np.linalg.norm(q - [0, -.07, .12], axis=1) < .19; y = p[:, 1]; v = np.tile([0., -.45, -1], (len(p), 1)); lg = sm(.60, .48, y)[:, None]; v = v * (1 - lg) + np.array([0, -1., -.15]) * lg; nk_ = p[:, 2] > .33; v[nk_] = [0, -.9, -.55] if male else [0, .55, -.8]; v[face] = Rx(hp) @ np.array([0, .45, -1.]); return unit(v)
    B.fur(9500 if male else 8000, L, lambda p, n: np.interp(L(p, n), [.005, .03], [.0040, .0085]), flow, coat, .10)
    for sg, e in ((-1, 'earL'), (1, 'earR')):
        B.eye(H(sg * .0468, -.0275, .0880), .0132, Rx(hp) @ np.array([sg * .93, .08, .32]), [128, 92, 50]); B.ear(H(sg * .056, .018, .010), Rx(hp) @ np.array([sg * .92, .16, -.28]), Rx(hp) @ np.array([0, .12, 1.]), .112, .052, e, [112, 96, 78], [168, 154, 136], .40)
        if male: horn(B, H(.032, .040, .040), sg, .86, 128, 96, .042, .20, [80, 74, 66], 17)
        else: horn(B, H(.024, .032, .040), sg, .20, 50, 112, .0165, .035, [104, 92, 78], 6)
    R = np.random.default_rng(4)
    if male: # beard
        n = 230; u = R.random(n); b = np.array([H(0, -.128 - .016 * a, .120 + .070 * a) for a in u]) + R.normal(0, .010, (n, 3)) * [1, .2, 1]; d = unit(np.column_stack([R.normal(0, .12, n), -np.ones(n), R.normal(-.12, .10, n)])); p, i = tris(b, d, perp(d, R), R.uniform(.045, .085, n) * (1 - .5 * np.abs(u - .55)), .0045); B.add(p, i, np.repeat(np.array([[84, 68, 54.]]) * R.uniform(.8, 1.2, (n, 1)), 3, 0), 6, 'jaw')
    n = 160; u = R.random(n); b = np.array([0, .790, -.50]) + np.array([0, -.060, -.105]) * u[:, None] + R.normal(0, .010, (n, 3)); d = unit(np.column_stack([R.normal(0, .25, n), -.8 * np.ones(n), -np.ones(n)])); p, i = tris(b, d, perp(d, R), R.uniform(.025, .05, n), .008); B.add(p, i, np.repeat(np.array([[66, 52, 43.]]) * R.uniform(.8, 1.2, (n, 1)), 3, 0), 6, 'tail')
    B.done(); T, n = 10., 101; ts = np.linspace(0, T, n); keys = []; P0 = B.P; body = B.W[:, 0]; rib = np.exp(-((P0[:, 2] + .02) / .20) ** 2 - ((P0[:, 1] - .68) / .17) ** 2) * body; w = 2 * np.pi / T
    for t in ts:
        t = t % T; s = np.sin; br = .5 - .5 * np.cos(w * 3 * t); q = {}
        if male:
            look = 34 * (bump(t, 1.2, 4.6, .9)) - 26 * bump(t, 6.2, 9.0, .8); nod = 5 * bump(t, 4.4, 6.0, .6) + 1.2 * s(w * 2 * t); q = dict(neck1=Ry(look * .20) @ Rx(nod * .3), neck2=Ry(look * .28) @ Rx(nod * .3), neck3=Ry(look * .27), head=Ry(look * .30) @ Rx(nod * .5 + .05 * abs(look)), jaw=Rx(0)); el = 26 * bump(t, .3, .75, .2) + 18 * bump(t, 5.2, 5.6, .18) + 12 * bump(t, 5.6, 6.0, .18); er = 24 * bump(t, 2.6, 3.0, .18) + 20 * bump(t, 7.4, 7.8, .18) + 20 * bump(t, 7.8, 8.2, .18); sway = np.array([.012 * s(w * t), 0, .010 * s(w * t + 1.) - .010 * np.sin(1.)])
        else:
            g = np.exp(-((t % 1.25 - .55) / .13) ** 2) * (1 - bump(t, 7.3, 9.4, .5)); side = 11 * s(w * t) + 5 * s(2 * w * t); lift = 9 * bump(t, 7.2, 9.5, .7); q = dict(neck1=Ry(side * .35) @ Rx(-lift * .7), neck2=Ry(side * .35) @ Rx(-lift * .6), neck3=Ry(side * .2) @ Rx(-lift * .4), head=Rx(-4.5 * g + lift * .4) @ Rz(3 * s(w * 2 * t)), jaw=Rx(4 * (.5 + .5 * s(w * 12 * t)) * (.5 + .5 * bump(t, 7.3, 9.4, .5)))); el = 28 * bump(t, 2.1, 2.5, .18) + 20 * bump(t, 6.0, 6.4, .18); er = 28 * bump(t, 2.3, 2.7, .18) + 25 * bump(t, 8.2, 8.6, .18); sway = np.array([.008 * s(w * t), 0, .006 * s(w * 2 * t)])
        q['earL'] = Ry(-el) @ Rz(el * .5); q['earR'] = Ry(er) @ Rz(-er * .5); q['tail'] = Ry((30 if not male else 16) * s(w * 14 * t) * (bump(t, 3.0, 4.2, .3) + bump(t, 8.0, 8.9, .3))); p = B.pose(q); p = p + (sway * sm(.02, .72, P0[:, 1])[:, None] if male else sway * (sm(.02, .72, P0[:, 1]) * body + (1 - body))[:, None]); p[:, 0] += np.sign(P0[:, 0]) * rib * .0065 * br * sm(0, .05, np.abs(P0[:, 0])); p[:, 1] -= rib * sm(.62, .5, P0[:, 1]) * .005 * br; keys.append(p * k)
    keys = np.array(keys, 'f4'); print('closes', np.abs(keys[0] - keys[-1]).max(), 'largest step', np.linalg.norm(np.diff(keys, axis=0), axis=2).max().round(4), 'size', np.ptp(keys[0], axis=0).round(2)); save_anm('ibex1.anm' if male else 'ibex2.anm', ts, keys, B.C, B.I, T)
# ---------------------------------------------------------------- cow
def cow():
    F = [('body', (0, .985, .40), .335, (0, .965, .05), .365, .78, .12), ('body', (0, .945, .05), .375, (0, .940, -.36), .372, .94, .12), ('body', (0, .980, -.36), .350, (0, 1.02, -.56), .290, .92, .12), ('body', (0, 1.150, -.48), .215, (0, 1.140, -.84), .155, 1.12, .12), ('body', (0, 1.330, .36), .066, (0, 1.295, 0), .055, 1, .14), ('body', (0, 1.295, 0), .055, (0, 1.325, -.55), .060, 1, .14), ('body', (0, 1.325, -.55), .060, (0, 1.325, -.90), .045, 1, .12), ('body', (0, .800, .52), .200, (0, .700, .28), .150, .70, .12)]
    for sg in (1, -1): F += [('body', (sg * .235, 1.235, -.50), .050, (sg * .200, 1.200, -.56), .055, 1, .10), ('body', (sg * .125, 1.185, -.94), .050, (sg * .120, 1.120, -.88), .060, 1, .08)]
    neck = [(0, 1.110, .500), (0, .950, .860), (0, .720, 1.110), (0, .545, 1.230)]; rr = [.265, .190, .145, .122]
    for j, b in enumerate(('neck1', 'neck2', 'neck3')): F.append((b, neck[j], rr[j], neck[j + 1], rr[j + 1], .60, .10))
    F += [('neck1', (0, .860, .580), .150, (0, .680, .900), .080, .42, .09), ('neck2', (0, .680, .900), .080, (0, .520, 1.080), .055, .45, .08)]
    hd = np.array([0, .490, 1.260]); hp = 31.; H = lambda x, y, z: tuple(hd + Rx(hp) @ np.array([x, y, z]))
    F += [('head', H(0, -.010, 0), .102, H(0, -.040, .140), .098, 1.02, .06), ('head', H(0, -.055, .160), .088, H(0, -.172, .390), .062, .90, .05), ('head', H(0, -.190, .400), .062, H(0, -.215, .462), .056, 1.22, .04), ('head', H(0, -.010, .100), .070, H(0, -.140, .380), .044, .85, .04), ('jaw', H(0, -.120, .060), .078, H(0, -.185, .200), .058, .78, .05), ('jaw', H(0, -.185, .200), .058, H(0, -.250, .410), .036, 1.0, .04), ('head', H(0, .060, .010), .050, H(0, .055, .030), .050, 1.5, .05)]
    for sg in (1, -1): F.append(('head', H(sg * .072, .008, .118), .036, H(sg * .068, -.018, .165), .030, 1, .03))
    tl = [(0, 1.335, -.92), (0, 1.265, -1.030), (0, 1.080, -1.060), (0, .880, -1.060), (0, .690, -1.055), (0, .500, -1.050)]
    for j in range(5): F.append((f'tail{j + 1}', tl[j], .040 - .005 * j, tl[j + 1], .035 - .005 * j, 1, .03))
    R1 = [(.105, .155), (.128, .096), (.094, .062), (.060, .046), (.050, .052)]; R2 = [(.225, .140), (.125, .062), (.064, .047), (.053, .052)]; st = (.10, -.09, .06, -.12)
    for sg, dz in ((-1, st[0]), (1, st[1])): leg(F, sg, [(.165, 1.130, .380), (.215, .870, .540 + dz * .15), (.205, .720, .345 + dz * .2), (.190, .435, .365 + dz * .65), (.183, .165, .345 + dz), (.183, .108, .375 + dz)], R1, .050, .8, .09); F.append(('body', (sg * .190, .440, .378 + dz * .65), .068, (sg * .188, .395, .374 + dz * .7), .058, .95, .04))
    for sg, dz in ((-1, st[2]), (1, st[3])): leg(F, sg, [(.150, 1.040, -.600), (.245, .800, -.470 + dz * .3), (.190, .545, -.850 + dz * .75), (.183, .165, -.800 + dz), (.183, .108, -.770 + dz)], R2, .050, .8, .09); F.append(('body', (sg * .125, 1.050, -.800), .160, (sg * .195, .680, -.800 + dz * .5), .070, .74, .09)); F.append(('body', (sg * .190, .590, -.885 + dz * .75), .040, (sg * .188, .500, -.855 + dz * .8), .056, .85, .03))
    ud = len(F); F += [('body', (0, .650, -.590), .160, (0, .640, -.420), .120, 1.02, .06)]
    for x in (.062, -.062):
        for z in (-.60, -.47): F.append(('body', (x, .515, z), .021, (x * 1.05, .455, z), .013, 1, .03))
    bones = {'body': (None, (0, 1, 0)), 'neck1': ('body', neck[0]), 'neck2': ('neck1', neck[1]), 'neck3': ('neck2', neck[2]), 'head': ('neck3', neck[3]), 'jaw': ('head', H(0, -.09, .05)), 'earL': ('head', H(-.105, .02, .02)), 'earR': ('head', H(.105, .02, .02)), 'bell': ('neck2', (0, .62, 1.0))}
    for j in range(5): bones[f'tail{j + 1}'] = ('body' if j == 0 else f'tail{j}', tl[j])
    nos = [(H(sg * .036, -.183, .512), .012, H(sg * .030, -.178, .485), .010, 1, .012) for sg in (1, -1)] + [(H(sg * .1125, -.028, .146), .021, H(sg * .1050, -.030, .144), .018, 1, .015) for sg in (1, -1)]
    B = Beast(bones, F, axes((-.42, -.02, -1.16), (.42, 1.46, 1.75), .0285, [(-.13, .13, .0150), (.0, .52, .0165), (1.22, 1.75, .0150)]), .045, nos); ih = lambda p: (p - hd) @ Rx(hp)
    def coat(p, n):
        x, y, z = p.T; q = ih(p); inh = (q[:, 2] > -.02) & (np.linalg.norm(q - [0, -.1, .2], axis=1) < .40); f = fbm(p * 3.2, 3, 3); g = fbm(p * 30, 7, 2); base, dark, pale = np.array([127, 111, 95.]), np.array([86, 75, 66.]), np.array([188, 176, 158.]); c = np.tile(base, (len(p), 1)); c = mix(c, dark, (sm(.25, .60, z) * sm(1.32, 1.15, y) * .55)[:, None]); c = mix(c, dark, (sm(-.55, -.85, z) * sm(1.05, .8, y) * sm(.0, .5, np.abs(n[:, 0])) * .35)[:, None]); c = mix(c, pale * .92, (sm(.6, .95, n[:, 1]) * sm(1.22, 1.30, y) * .40)[:, None]); lo = sm(.70, .5, y) * (~inh) * (np.abs(x) > .06); inner = sm(-.1, .7, -n[:, 0] * np.sign(x)); c = mix(c, dark * .95, (lo * (1 - inner) * .45)[:, None]); c = mix(c, pale, (np.maximum(lo * inner * .55, sm(-.3, -.85, n[:, 1]) * sm(.8, .62, y) * (~inh) * .55))[:, None]); c = c * (.84 + .22 * f + .10 * g)[:, None]
        ud_ = np.exp(-np.maximum(np.minimum(cap(p, (0, .650, -.590), .160, (0, .640, -.420), .120, 1.02), np.linalg.norm(p - [0, .50, -.535], axis=1) - .11), 0) / .03) * (y < .68) * (np.abs(x) < .175) * (z > -.80) * (z < -.26); c = mix(c, np.array([206, 170, 152.]), ud_[:, None] * .9)
        ty, tz = q[:, 1], q[:, 2]; hc = np.tile(dark * 1.12, (len(p), 1)) * (.88 + .24 * f)[:, None]; hc = mix(hc, base * 1.05, (sm(.22, .02, tz) * sm(.05, .6, n[:, 1]) * .5)[:, None]); ring = sm(.340, .440, tz + .02 * (f - .5)); hc = mix(hc, np.array([196, 184, 166.]), ring[:, None] * .85); pad = sm(.462, .478, tz) * sm(-.262, -.240, ty) ; hc = mix(hc, np.array([52, 48, 49.]), pad[:, None]); hc = mix(hc, np.array([26, 23, 23.]), sm(.018, .009, np.linalg.norm(np.column_stack([np.abs(x) - .036, ty + .183, tz - .507]), axis=1))[:, None]); mth = sm(.007, .003, np.abs(ty + .243 + (tz - .4) * .12)) * sm(.33, .37, tz); hc = mix(hc, np.array([70, 60, 56.]), mth[:, None] * .8); ey = np.linalg.norm(np.column_stack([np.abs(x) - .105, ty + .028, tz - .145]), axis=1); hc = mix(hc, pale, (sm(.055, .032, ey) * .35)[:, None]); hc = mix(hc, np.array([38, 31, 28.]), (sm(.032, .024, ey) * .9)[:, None]); c = np.where(inh[:, None], hc, c); tw = z < -1.02; c = np.where((tw & (y < 1.1))[:, None], dark * 1.05, c)
        return mix(c, np.array([48, 43, 40.]), (sm(.100, .090, y) * (np.abs(x) > .1) * (~inh))[:, None])
    B.skin(coat(B.p, B.n) * (.52 + .44 * B.ao)[:, None])
    def L(p, n): y = p[:, 1]; q = ih(p); face = np.linalg.norm(q - [0, -.12, .25], axis=1) < .30; l = np.interp(y, [.10, .2, .5, .8], [0, .014, .020, .026]); l = np.where(face, mix(.022, .008, sm(.05, .35, q[:, 2])), l); e = np.linalg.norm(np.column_stack([np.abs(q[:, 0]) - .105, q[:, 1] + .028, q[:, 2] - .145]), axis=1); u = (np.abs(p[:, 0]) < .16) & (y < .66) & (np.abs(p[:, 2] + .5) < .22); return np.where((e < .034) | (q[:, 2] > .43) & face | u, 0, l)
    def flow(p, n): q = ih(p); face = np.linalg.norm(q - [0, -.12, .22], axis=1) < .34; y = p[:, 1]; v = np.tile([0., -.55, -1], (len(p), 1)); lg = sm(.75, .6, y)[:, None]; v = v * (1 - lg) + np.array([0, -1., -.1]) * lg; k = p[:, 2] > .62; v[k] = [0, .35, -1.]; v[face] = Rx(hp) @ np.array([0, .4, -1.]); return unit(v)
    B.fur(8600, L, lambda p, n: np.interp(L(p, n), [.008, .03], [.0055, .0085]), flow, coat, .07)
    R = np.random.default_rng(8)
    for sg, e in ((-1, 'earL'), (1, 'earR')):
        B.eye(H(sg * .0985, -.0285, .145), .0205, Rx(hp) @ np.array([sg * .92, .05, .34]), [52, 34, 24]); d = Rx(hp) @ np.array([sg * .96, -.14, -.16]); up = Rx(hp) @ np.array([0, .10, 1.]); B.ear(H(sg * .092, .018, .015), d, up, .205, .125, e, [112, 95, 80], [202, 186, 166], .36, 11, .007)
        n = 60; t = R.uniform(.12, .85, n); b = np.array(H(sg * .092, .018, .015)) + d * (t * .205)[:, None] + up * .012 + np.cross(up, d) * (R.uniform(-.8, .8, n) * .045 * np.sin(np.pi * t))[:, None]; dd = unit(d * .6 + up * .35 + R.normal(0, .4, (n, 3))); p, i = tris(b, dd, perp(dd, R), R.uniform(.02, .04, n), .004); B.add(p, i, [206, 192, 172], 6, e) # hair in the ear
        u = np.linspace(0, 1, 16); P = np.array([H(sg * (.070 + .150 * a - .03 * a ** 3), .068 + .030 * a + .085 * a ** 2.4, .020 + .055 * a ** 1.6) for a in u]); p, i = tube(P, .0235 * (1 - u) ** .62 + .003, 10); B.add(p, i, np.vstack([np.repeat(mix(np.array([176, 164, 142.]), np.array([52, 46, 44.]), sm(.55, .95, u)[:, None]) * (1 - .12 * np.sin(u * 60)[:, None] * sm(.5, 0, u)[:, None]), 10, 0), [[150, 140, 120]], [[50, 44, 42]]]), 4, 'head')
    n = 420; u = R.random(n); b = np.array([0, .600, -1.052]) - UP * (u * .13)[:, None] + R.normal(0, .010, (n, 3)); d = unit(np.column_stack([R.normal(0, .13, n), -np.ones(n), R.normal(0, .13, n)])); p, i = tris(b, d, perp(d, R), R.uniform(.12, .24, n), .008); B.add(p, i, np.repeat(np.array([[60, 50, 43.]]) * R.uniform(.7, 1.25, (n, 1)), 3, 0), 6, 'tail5')
    # collar and bell: the strap follows the skin of the neck
    c = np.array([0, .815, 1.010]); ax = unit(np.array(neck[2]) - neck[1]); e1 = np.array([1., 0, 0]); e2 = np.cross(ax, e1); m = 36; a = np.arange(m) / m * 2 * np.pi; rays = np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * e2; r = np.full(m, .40)
    for _ in range(40): r -= B.f(c + rays * r[:, None]) * .8
    r = np.maximum(r, np.roll(r, 1) * .5 + np.roll(r, -1) * .5) + .012; rows = []
    for w, o in ((-.040, 0), (-.040, .010), (.040, .010), (.040, 0)): rows.append(c + rays * (r + o)[:, None] + ax * w)
    w2 = np.zeros((m * 4, len(B.names))); w2[:, B.names.index('neck2')] = 1; B.add(np.concatenate(rows), grid(4, m, True), np.repeat([[70, 42, 26], [118, 70, 38], [118, 70, 38], [70, 42, 26.]], m, 0), 0, w=w2)
    for j in range(0, m, 3): q, i = tube(np.array([c + rays[j] * (r[j] + .009), c + rays[j] * (r[j] + .015)]), .010, 8); B.add(q, i, [196, 160, 84], 7, 'neck2')
    j = int(np.argmin((c + rays * r[:, None])[:, 1])); top = c + rays[j] * (r[j] + .012); B.bones['bell'] = ('neck2', tuple(top)); B.bones = B.bones; pr = np.array([[0, .012], [.004, .030], [.016, .046], [.050, .058], [.100, .072], [.140, .082], [.158, .092], [.160, .088], [.140, .076], [.060, .054]]); m = 24; a = np.arange(m) / m * 2 * np.pi; p = np.concatenate([top + np.column_stack([np.cos(a) * rr_ * 1.0, np.full(m, -.012 - y), np.sin(a) * rr_ * .74]) for y, rr_ in pr]); col = np.repeat(np.array([[150, 118, 62.]]) * np.array([.8, .9, 1, 1, 1.05, 1.1, 1.15, .9, .5, .3])[:, None], m, 0) * (.9 + .2 * vn(p * 40, 3))[:, None]; B.add(p, grid(len(pr), m, True), col, 7, 'bell'); q, i = tube(np.array([top + UP * .012, top - UP * .02]), .014, 8); B.add(q, i, [96, 58, 32], 0, 'bell'); q, i = tube(np.array([top - UP * .10, top - UP * .165, top - UP * .185]), [.006, .016, .010], 8); B.add(q, i, [90, 84, 78], 7, 'bell')
    B.done(); T, n = 8., 97; ts = np.linspace(0, T, n); keys = []; P0 = B.P; body = B.W[:, 0]; rib = np.exp(-((P0[:, 2] + .18) / .34) ** 2 - ((P0[:, 1] - .95) / .28) ** 2) * body; w = 2 * np.pi / T; s = np.sin
    for t in ts:
        t = t % T; g = np.exp(-((t % 1.0 - .5) / .13) ** 2); side = 9 * s(w * t) + 4 * s(2 * w * t); lift = 3 * s(w * 2 * t + .6) - 3 * np.sin(.6); q = dict(neck1=Ry(side * .35) @ Rx(-lift * .5), neck2=Ry(side * .35) @ Rx(-lift * .4), neck3=Ry(side * .2), head=Rx(-3.5 * g + lift * .5) @ Ry(3.5 * g * s(w * t * 2 + 1)) @ Rz(2.5 * s(w * 2 * t)), jaw=Rx(4.5 * (.5 - .5 * np.cos(w * 10 * t))), bell=Rz(-side * .5 + 7 * s(w * 8 * t) * (.5 + .5 * s(w * 2 * t))) @ Rx(-4 * g + lift))
        a = 22 * s(w * 2 * t) * bump(t, .4, 4.4, 1.0) + 40 * s(w * 3 * t + 1.2) * bump(t, 4.4, 7.6, .9) # tail: a wave that runs down
        for j in range(5): tt = (t - .16 * j) % T; e = bump(tt, .4, 4.2, 1.0); f = bump(tt, 4.4, 7.4, .9); q[f'tail{j + 1}'] = Rz((14 * s(w * 4 * tt) * e + 23 * s(w * 5 * tt) * f) * [.55, .6, .6, .7, .8][j]) @ Rx(6 * f * j * .5)
        el = 26 * bump(t, 1.0, 1.4, .18) + 22 * bump(t, 1.4, 1.8, .18) + 20 * bump(t, 5.6, 6.0, .18); er = 24 * bump(t, 1.1, 1.5, .18) + 26 * bump(t, 3.7, 4.1, .18); q['earL'] = Ry(-el) @ Rz(el * .6); q['earR'] = Ry(er) @ Rz(-er * .6); p = B.pose(q); sway = np.array([.012 * s(w * t), 0, .008 * s(w * t)]); p = p + (sway * (sm(.04, 1.05, P0[:, 1]) * body + (1 - body) * sm(-.3, .6, P0[:, 1]))[:, None]); br = .5 - .5 * np.cos(w * 2 * t); p[:, 0] += np.sign(P0[:, 0]) * rib * .011 * br * sm(0, .08, np.abs(P0[:, 0])); p[:, 1] -= rib * sm(.9, .65, P0[:, 1]) * .006 * br; keys.append(p)
    keys = np.array(keys, 'f4'); print('closes', np.abs(keys[0] - keys[-1]).max(), 'largest step', np.linalg.norm(np.diff(keys, axis=0), axis=2).max().round(4), 'size', np.ptp(keys[0], axis=0).round(2)); save_anm('cow.anm', ts, keys, B.C, B.I, T)
# ---------------------------------------------------------------- mute swan
def scales(B, n, L, W, flow, col, R, lift=.10, where=None, bone=None, camber=.18):
    """feathers like tiles over the skin, evenly spread, the hind ones below the front ones"""
    from life_birds import Blades, tipround
    j = R.choice(len(B.t), n * 12, p=B.area / B.area.sum()); u, v = R.random((2, n * 12)); q = u + v > 1; u[q], v[q] = 1 - u[q], 1 - v[q]; b = np.column_stack([1 - u - v, u, v]); T = B.t[j]; p = (B.p[T] * b[..., None]).sum(1); nr = unit((B.n[T] * b[..., None]).sum(1)); w = (B.w[T] * b[..., None]).sum(1)
    if where is not None: k = where(p, nr); p, nr, w = p[k], nr[k], w[k]
    keep = []; l = L(p); ds = W(p) * .62; tree = cKDTree(p); dead = np.zeros(len(p), bool)
    for k in range(len(p)):
        if dead[k]: continue
        keep.append(k); dead[tree.query_ball_point(p[k], ds[k])] = True
        if len(keep) >= n: break
    p, nr, w = p[keep], nr[keep], w[keep]; m = len(p); l = L(p) * R.uniform(.88, 1.12, m); d = flow(p, nr); d = unit(d - nr * (d * nr).sum(1)[:, None]); Q = Blades(m, 4, 3, l, W(p) * R.uniform(.92, 1.1, m), lambda t, x, i: (.68 + .32 * sm(0, .4, t)) * tipround(t, .5), camber); X = Q.place(p + nr * .0012, unit(d + nr * lift), nr, bend=-.07); t, x, k = Q.tx(); c = col(p)[k] * mix(.88, 1.03, t)[:, None] * R.uniform(.93, 1.03, m)[k][:, None]; B.add(X, Q.idx, c, 6, w=w[k]); return m
def swan():
    from life_birds import Blades, tipround
    F = [('body', (0, .055, .200), .150, (0, .060, -.060), .172, .98, .08), ('body', (0, .060, -.060), .172, (0, .095, -.300), .095, 1.02, .08), ('body', (0, .110, -.300), .080, (0, .150, -.420), .035, 1.3, .05), ('body', (0, .070, .260), .125, (0, .090, .300), .110, .95, .08), ('body', (0, .135, .080), .118, (0, .165, -.200), .092, .95, .05), ('body', (0, .165, -.200), .092, (0, .160, -.360), .040, 1, .05)]
    for sg in (1, -1): F += [('body', (sg * .105, .130, .130), .080, (sg * .118, .165, -.080), .088, .62, .035), ('body', (sg * .118, .165, -.080), .088, (sg * .060, .185, -.310), .050, .62, .035)]
    N = [(0, .110, .310), (0, .190, .385), (0, .300, .400), (0, .420, .365), (0, .530, .325), (0, .625, .325), (0, .690, .365)]; r = [.088, .064, .052, .045, .0410, .0385, .0380]
    from scipy.interpolate import CubicSpline
    u = np.arange(7); sp = CubicSpline(u, np.array(N)); rs = CubicSpline(u, r)
    for k in range(12): a, b = k / 2, (k + 1) / 2; F.append((f'n{k // 2 + 1}', tuple(sp(a)), float(rs(a)), tuple(sp(b)), float(rs(b)), .92, .003))
    hd = np.array([0, .706, .392]); hp = 8.; H = lambda x, y, z: tuple(hd + Rx(hp) @ np.array([x, y, z])); F += [('head', H(0, .004, 0), .0385, H(0, -.002, .040), .0350, .90, .02), ('head', H(0, -.006, .040), .0290, H(0, -.0135, .064), .0215, .90, .02)]
    bones = {'body': (None, (0, .05, 0))}
    for k in range(6): bones[f'n{k + 1}'] = ('body' if k == 0 else f'n{k}', N[k])
    bones['head'] = ('n6', N[6]); bones['tail'] = ('body', (0, .14, -.36))
    B = Beast(bones, F, axes((-.24, -.13, -.48), (.24, .78, .55), .0165, [(-.055, .055, .0085), (.30, .78, .0105), (.28, .55, .0095)]), .012, [(H(sg * .0345, .004, .047), .0050, H(sg * .030, .004, .047), .004, 1, .006) for sg in (1, -1)])
    ih = lambda p: (p - hd) @ Rx(hp)
    def coat(p, n=None): c = np.tile([233., 231, 225], (len(p), 1)) * (.95 + .08 * fbm(p * 9, 2, 2))[:, None]; c = mix(c, np.array([224, 208, 178.]), (sm(.50, .72, p[:, 1]) * .38)[:, None]); return mix(c, np.array([176, 172, 160.]), (sm(.045, -.01, p[:, 1]) * .5)[:, None])
    c = coat(B.p) * (.62 + .36 * B.ao)[:, None]; q = ih(B.p); face = sm(.071, .076, q[:, 2] + .25 * (q[:, 1] + .01)) * (B.p[:, 1] > .6); lore = sm(1.3, .8, np.abs(q[:, 1] - .003 + (q[:, 2] - .048) * .35) / (.0035 + .45 * np.maximum(0, q[:, 2] - .050))) * sm(.046, .050, q[:, 2]) * (np.abs(q[:, 0]) > .012); c = mix(c, np.array([24, 22, 23.]), np.maximum(face, lore)[:, None]); B.skin(c); R = np.random.default_rng(21)
    white = lambda p: coat(p); fl = lambda p, n: np.tile([0, -.10, -1.], (len(p), 1))
    scales(B, 330, lambda p: np.interp(p[:, 2], [-.4, 0, .3], [.075, .055, .034]), lambda p: np.interp(p[:, 2], [-.4, 0, .3], [.034, .030, .022]), fl, white, R, .07, lambda p, n: (p[:, 2] < .30) & (p[:, 1] > -.02) & ((p[:, 1] < .26) | (p[:, 2] < .1)))
    B.fur(3600, lambda p, n: np.where((p[:, 1] > .13) & (p[:, 2] > .26) & (ih(p)[:, 2] < .045), np.interp(p[:, 1], [.15, .4, .7], [.018, .012, .007]), 0), lambda p, n: np.interp(p[:, 1], [.15, .4, .7], [.0065, .0045, .0030]), lambda p, n: np.where((p[:, 1] > .69)[:, None], [0, -.2, -1.], np.where((p[:, 1] > .40)[:, None], [0, -1., -.1], [0, -1., -.5])), lambda p, n: coat(p), .05)
    # the folded wing: coverts, then long plumes that arch over the back and end above the tail
    top = lambda x, z: np.interp(z, [-.44, -.32, -.20, 0, .14, .20], [.190, .232, .264, .268, .238, .205]) - .55 * np.abs(x) ** 1.35 * np.interp(z, [-.4, 0], [1.9, 1.5])
    for sg in (1, -1):
        rows = [(14, -.10, .23, .050, .012), (16, -.03, .20, .044, .030), (18, .04, .15, .040, .048), (18, .09, .110, .034, .064), (17, .135, .085, .030, .080), (15, .170, .060, .026, .09)]
        for ri, (n, z, L, W, h) in enumerate(rows): # rows from behind to the front, each over the next
            a = np.linspace(0, 1, n) ** .72; x = mix(.008, .170 - .012 * ri, a ** .85); zz = z - .035 * a + R.normal(0, .004, n) - .02 * (1 - a); y = top(x, zz) - .118 * a ** 2.6 + .0022 * ri; r0 = np.column_stack([x * sg, y, zz]); z2 = zz - .06; y2 = top(x * .97, z2) - .118 * a ** 2.6 * .97; d = np.column_stack([sg * (-.05 - .16 * a), (y2 - y) / .06 + .016, -np.ones(n)]); nr = unit(np.column_stack([sg * mix(.15, 1.0, a ** 1.2), mix(1, .45, a), np.full(n, .10)])); Q = Blades(n, 8, 5, L * R.uniform(.92, 1.08, n) * mix(1.0, .92, a), W, lambda t, x_, i: (.62 + .38 * sm(0, .35, t)) * tipround(t, .72), .22); X = Q.place(r0, d, nr, bend=-.06, roll=-7 * D * sg); t, xx, k = Q.tx(); cc = np.array([234, 232, 227.]) * mix(.84, 1.02, t)[:, None] * mix(1, .955, sm(.2, .0, np.abs(xx)))[:, None] * R.uniform(.95, 1.02, n)[k][:, None]; B.add(X, Q.idx, cc, 6, 'body')
        n = 7; a = np.linspace(0, 1, n); r0 = np.column_stack([sg * (.085 - .035 * a), .178 + .020 * a, -.20 - .012 * a]); d = np.column_stack([-sg * (.26 + .06 * a), .10 + .06 * a, -np.ones(n)]); Q = Blades(n, 10, 5, .235 - .018 * (1 - a), .030, lambda t, x_, i: (.6 + .4 * sm(0, .3, t)) * (1 - .45 * t) * tipround(t, .8), .15); X = Q.place(r0, d, np.tile([sg * .4, 1, 0.], (n, 1)), bend=.03); t, xx, k = Q.tx(); B.add(X, Q.idx, np.array([228, 226, 220.]) * mix(.88, 1.02, t)[:, None], 6, 'body') # tips of the hand feathers
    n = 14; m_ = np.linspace(-1, 1, n); r0 = np.column_stack([m_ * .030, .160 - .012 * np.abs(m_), np.full(n, -.395)]); d = np.column_stack([m_ * .38, np.full(n, .34) - .05 * m_ ** 2, -np.ones(n)]); Q = Blades(n, 8, 5, .165 - .055 * np.abs(m_) ** 1.5, .036, lambda t, x_, i: (.6 + .4 * sm(0, .3, t)) * (1 - .35 * t) * tipround(t, .7), .12); X = Q.place(r0, d, np.tile(UP, (n, 1)), roll=6 * D * np.sign(m_)); t, xx, k = Q.tx(); B.add(X, Q.idx, np.array([230, 228, 222.]) * mix(.86, 1.02, t)[:, None], 6, 'tail')
    # bill: orange, black at the base, the knob, the nostrils and the nail
    K = np.array([[.060, .0190, .0195, -.0085], [.068, .0175, .0180, -.0105], [.080, .0155, .0145, -.0145], [.098, .0145, .0108, -.0205], [.118, .0150, .0085, -.0270], [.136, .0155, .0072, -.0322], [.150, .0135, .0060, -.0360], [.1585, .0085, .0045, -.0388], [.1610, .0020, .0015, -.0400]]); m = 18; a = np.arange(m) / m * 2 * np.pi; q = np.stack([np.sin(a)[None] * K[:, 1:2], np.cos(a)[None] * K[:, 2:3] + K[:, 3:4], np.repeat(K[:, :1], m, 1)], -1).reshape(-1, 3); z = q[:, 2]; y = q[:, 1] - np.repeat(K[:, 3], m); cc = np.tile([212., 92, 38], (len(q), 1)); cc = mix(cc, np.array([24, 21, 21.]), np.maximum.reduce([sm(.090, .084, z - .3 * np.abs(q[:, 0])), sm(.150, .156, z), sm(-.004, -.006, y) * .75])[:, None]); B.add(hd + q @ Rx(hp).T, grid(len(K), m, True), cc, 4, 'head')
    from life_birds import ball
    q, i = ball((0, 0, 0), 1., 10, 14); B.add(hd + (q * [.0098, .0100, .0125] + [0, .0140, .0670]) @ Rx(hp).T, i, [22, 20, 21], 4, 'head')
    for sg in (1, -1): q, i = ball((0, 0, 0), 1., 7, 8); B.add(hd + (q * [.0016, .0022, .0068] + [sg * .0125, -.0105, .088]) @ Rx(hp).T, i, [26, 20, 18], 4, 'head'); B.eye(H(sg * .0292, .0045, .0470), .0050, Rx(hp) @ np.array([sg * .95, .05, .3]), [34, 24, 20], slot=False, lid=(28, 26, 26))
    B.done(); T, n = 8., 81; ts = np.linspace(0, T, n); keys = []; w = 2 * np.pi / T; s = np.sin; P0 = B.P
    for t in ts:
        t = t % T; look = 30 * bump(t, 1.0, 3.6, .9) - 20 * bump(t, 5.0, 7.4, .9); bow = 5 * bump(t, 3.6, 5.2, .6); k = 1.2 * s(w * 4 * t); q = {f'n{j + 1}': Ry(look * [0, .04, .08, .12, .18, .22][j]) @ Rx([1.2, .8, .2, -.6, -.8, -.6][j] * k + [.9, .9, .5, .2, 0, 0][j] * bow) for j in range(6)}; q['head'] = Ry(look * .36) @ Rx(-.4 * k - bow * .8) @ Rz(3 * s(w * 2 * t)); q['tail'] = Ry(14 * s(w * 10 * t) * bump(t, 4.0, 5.0, .35)); q['body'] = Rx(.7 * s(w * 4 * t + 1.) - .7 * np.sin(1.)) @ Rz(1.1 * s(w * 2 * t)) @ Ry(1.5 * s(w * 2 * t)); p = B.pose(q); p[:, 1] += .004 * s(w * 4 * t); p[:, 2] += .008 * s(w * 4 * t + .7) - .008 * np.sin(.7); keys.append(p)
    keys = np.array(keys, 'f4'); print('closes', np.abs(keys[0] - keys[-1]).max(), 'largest step', np.linalg.norm(np.diff(keys, axis=0), axis=2).max().round(4), 'size', np.ptp(keys[0], axis=0).round(2)); save_anm('swan.anm', ts, keys, B.C, B.I, T)
if __name__ == '__main__':
    a = sys.argv[1:] or ['ibex1', 'ibex2', 'cow', 'swan']
    if 'ibex1' in a: ibex(True)
    if 'ibex2' in a: ibex(False)
    if 'cow' in a: cow()
    if 'swan' in a: swan()
