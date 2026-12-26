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
        B.eye(H(sg * .0455, -.0275, .0880), .0130, Rx(hp) @ np.array([sg * .93, .08, .30]), [148, 108, 58]); B.ear(H(sg * .056, .018, .010), Rx(hp) @ np.array([sg * .92, .16, -.28]), Rx(hp) @ np.array([0, .12, 1.]), .112, .052, e, [112, 96, 78], [168, 154, 136], .40)
        if male: horn(B, H(.032, .040, .040), sg, .86, 128, 96, .042, .20, [84, 75, 64], 17)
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
if __name__ == '__main__':
    a = sys.argv[1:] or ['ibex1', 'ibex2', 'cow', 'swan']
    if 'ibex1' in a: ibex(True)
    if 'ibex2' in a: ibex(False)
    if 'cow' in a: cow()
    if 'swan' in a: swan()
