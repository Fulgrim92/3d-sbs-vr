"""Golden eagle and alpine chough, gliding and beating their wings. Every flight feather, tail feather and covert is a cambered blade of its own that hangs on a jointed wing
(shoulder, elbow, wrist); the shape of each key is worked out anew from the pose, nothing is skinned by nearness.
Measures: Aquila chrysaetos span 1.8-2.3 m, length .66-1.0 m, tail .27-.38 m, seven fingered primaries, wings held in a shallow V; Pyrrhocorax graculus .37-.39 m, span .75-.85 m.
python life_birds.py [eagle|chough] [glide|flap]"""
import sys
from life_lib import *
D = np.pi / 180
def Rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]]) # + lifts a point at +x
def Ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c.item() if hasattr(c, 'item') else c]]) # + moves a point at +x to -z (back)
def Rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) # + lowers a point at +z
EAGLE = dict(name='eagle', J=np.array([[.070, .032, .135], [.262, .038, .060], [.500, .038, .172]]), span=1.05, nP=10, nS=15, nT=12,
  le=[(.05, .165), (.16, .172), (.30, .186), (.42, .205), (.50, .208), (.58, .180), (.66, .150)], arm=[(.05, .235), (.16, .235), (.30, .215), (.42, .185), (.50, .150), (.58, .100), (.66, .045)], thick=.044,
  priL=[.375, .390, .410, .440, .480, .520, .545, .550, .520, .435], priA=[20, 27, 34, 41.5, 49, 57, 65, 73, 81, 88], priW=.066, notch=[0, 0, 0, .35, .7, 1, 1, 1, 1, .9], secL=(.300, .345), secW=.066, tailL=(.325, .300), tailW=.056, tailZ=-.205, tailY=.012, fan=20, dih=(9, 7), nCov=(15, 9), covL=.052, covW=.034)
CHOUGH = dict(name='chough', J=np.array([[.020, .010, .050], [.082, .012, .024], [.162, .012, .066]]), span=.40, nP=10, nS=11, nT=12,
  le=[(.012, .060), (.05, .066), (.10, .074), (.15, .082), (.19, .076), (.22, .062)], arm=[(.012, .080), (.05, .080), (.10, .072), (.15, .056), (.19, .036), (.22, .016)], thick=.016,
  priL=[.138, .146, .155, .167, .185, .204, .220, .225, .210, .150], priA=[14, 22, 30, 38.5, 47, 56, 64.5, 73, 81, 89], priW=.0285, notch=[0, 0, 0, .3, .7, 1, 1, 1, .9, .7], secL=(.108, .122), secW=.029, tailL=(.158, .138), tailW=.026, tailZ=-.082, tailY=.004, fan=13, dih=(5, 3), nCov=(11, 6), covL=.024, covW=.0155)
def rows(P): return np.interp
class Blades:
    """n feathers of nt steps and nw corners across; place() gives their corners for roots, directions and normals of one moment"""
    def __init__(s, n, nt, nw, L, W, prof, camber=.10): 
        s.n, s.nt, s.nw = n, nt, nw; s.t = 1 - (1 - np.linspace(0, 1, nt)) ** 1.35; s.x = np.linspace(-1, 1, nw); s.L = np.broadcast_to(np.asarray(L, float), (n,)); s.W = np.broadcast_to(np.asarray(W, float), (n,)); w = prof(s.t[None, :, None], s.x[None, None, :], np.arange(n)[:, None, None]); s.w = np.broadcast_to(w, (n, nt, nw)); s.cam = camber; q = grid(nt, nw); s.idx = (q[None] + (np.arange(n) * nt * nw)[:, None, None]).reshape(-1, 3)
    def place(s, r, d, nr, bend=0., sweep=0., roll=0.):
        d = unit(d); a = unit(np.cross(nr, d)); m = np.cross(d, a); c, z = np.cos(roll), np.sin(roll); c, z = np.broadcast_to(c, (s.n,))[:, None], np.broadcast_to(z, (s.n,))[:, None]; a, m = a * c + m * z, m * c - a * z; bend = np.broadcast_to(bend, (s.n,))[:, None, None]; sweep = np.broadcast_to(sweep, (s.n,))[:, None, None]; t = s.t[None, :, None]; L = s.L[:, None, None]
        off = s.w * s.x * s.W[:, None, None] * .5; v = L * bend * t ** 2.2 - s.cam * np.abs(off) * np.abs(s.x) * .8; u = off + L * sweep * t ** 2; l = L * t * (1 - .5 * bend ** 2 * t * t)
        return (r[:, None, None] + d[:, None, None] * l[..., None] + a[:, None, None] * u[..., None] + m[:, None, None] * v[..., None]).reshape(-1, 3)
    def tx(s): t = np.broadcast_to(s.t[None, :, None], (s.n, s.nt, s.nw)).reshape(-1); x = np.broadcast_to(s.x[None, None], (s.n, s.nt, s.nw)).reshape(-1); return t, x, np.repeat(np.arange(s.n), s.nt * s.nw)
def tipround(t, k=.86): return np.sqrt(np.clip(1 - np.clip((t - k) / (1 - k), 0, 1) ** 2, .0, 1))
class Bird:
    def __init__(s, K, body, colour):
        s.K = K; s.parts = []; s.fix = []; J = K['J']; x0 = J[2, 0]; rng = np.random.default_rng(3); le = lambda x: np.interp(x, *zip(*K['le'])); arm = lambda x: np.interp(x, *zip(*K['arm'])); s.le, s.arm = le, arm; s.sc = K['span'] / 1.05
        # flight feathers: root, angle from straight back, normal, share of the wing's joints
        nP, nS = K['nP'], K['nS']; hx = np.linspace(x0 + .012 * s.sc, K['le'][-1][0], nP); g = np.arange(nP) / (nP - 1); root = np.column_stack([hx, np.full(nP, J[2, 1]) - .001 * s.sc + .0016 * s.sc * np.arange(nP) * 0, le(hx) - arm(hx) * mix(.62, .45, g)]); s.pr, s.pa = root, np.array(K['priA']) * D
        nt = np.array(K['notch'])[:, None, None]
        def pp(t, x, i): lead = (x > 0); w = (.55 + .45 * sm(0, .22, t)) * tipround(t, .86) * (1 - .20 * t); cut = sm(.42, .60, t - .06 * (i / 9)); w = w * (1 - nt * cut * np.where(lead, .26, .46)); return w * np.where(lead, .62, 1.25)
        s.P = Blades(nP, 20, 7, K['priL'], K['priW'], pp)
        sx = np.linspace(K['le'][0][0] + .012 * s.sc, x0 + .006 * s.sc, nS); u = np.linspace(0, 1, nS); s.sr = np.column_stack([sx, np.full(nS, J[2, 1] - .004 * s.sc), le(sx) - arm(sx) * .62]); s.sa = mix(-3, 15, u ** 1.5) * D; full = (le(sx) - arm(sx) * .62)
        s.Q = Blades(nS, 12, 7, mix(*K['secL'], sm(0, .55, u)) * (1 - .05 * sm(.75, 1, u)) - .02 * s.sc * sm(.25, 0, u), K['secW'], lambda t, x, i: (.6 + .4 * sm(0, .25, t)) * tipround(t, .88) * np.where(x > 0, .75, 1.15))
        # tail
        nT = K['nT']; m = np.linspace(-1, 1, nT); s.tm = m; s.T = Blades(nT, 14, 7, mix(*K['tailL'], np.abs(m) ** 1.6), K['tailW'], lambda t, x, i: (.55 + .45 * sm(0, .35, t)) * tipround(t, .90) * np.where(np.sign(x) == np.sign(m[i] + 1e-6), .8, 1.1))
        # skin of the arm: upper and lower sheet, u along, v from the front edge backwards
        nu, nv = 25, 9; U = np.linspace(K['le'][0][0], K['le'][-1][0] + .012 * s.sc, nu); Vv = np.linspace(0, 1, nv) ** 1.5; s.skin = []
        for up in (1, -1): x = np.repeat(U, nv); v = np.tile(Vv, nu); s.skin.append(np.column_stack([x, J[2, 1] + s.foil(x, v, up), le(x) - arm(x) * v]))
        s.sidx = [grid(nu, nv), grid(nu, nv)[:, ::-1]]
        # rows of coverts, back rows first: x, place along the chord, length, width, which side
        cv = []; nr, nc = K['nCov'][1], K['nCov'][0]
        for up in (1, -1):
            for r_ in range(nr):
                f = r_ / (nr - 1); n = int(nc * (1.35 + 1.1 * (1 - f) + .5)); xs = np.linspace(K['le'][0][0], K['le'][-1][0], n) + rng.normal(0, .002 * s.sc, n) + (r_ % 2) * .4 * (K['le'][-1][0] / n); xs = np.minimum(xs, K['le'][-1][0]); big = r_ == 0 or r_ == 1; v = mix(.80, .05, f ** .85) + rng.normal(0, .010, n); l = K['covL'] * mix(1.75, .55, f ** .7); pc = {0: 2.0, 1: 1.45}.get(r_, 1.) - 1; 
                for x, vv in zip(xs, v): cv.append((x, vv, l * rng.uniform(.9, 1.12) * (mix(1, .75, sm(.5, .66, x / s.sc)) + pc * sm(.45, .53, x / s.sc)), K['covW'] * mix(1.15, .62, f) * rng.uniform(.9, 1.1), up, f, rng.random()))
        c = np.array(cv).T; s.cv = c; y = J[2, 1] + s.foil(c[0], c[1], c[4]) + c[4] * .0022 * s.sc; s.cr = np.column_stack([c[0], y, le(c[0]) - arm(c[0]) * c[1]]); e = .02; y2 = J[2, 1] + s.foil(c[0], np.minimum(c[1] + e, 1.3), c[4]); s.cs = np.clip((y2 - y + c[4] * .0022 * s.sc) / (arm(c[0]) * e), -.35, .35) * mix(1, .1, sm(.42, .52, c[0] / s.sc)); s.cr[:, 1] += c[4] * .003 * s.sc * sm(.42, .52, c[0] / s.sc) # slope of the skin backwards
        s.ca = np.interp(c[0], np.r_[s.sr[:, 0], s.pr[:, 0]], np.r_[s.sa, s.pa * .92]); s.C = Blades(len(c[0]), 5, 3, c[2], c[3], lambda t, x, i: (.65 + .35 * sm(0, .4, t)) * tipround(t, .55), .22)
        s.body = body(K); s.colour = colour; q = s.sc * (1.0 if K['name'] == 'eagle' else 1.05); nr_ = 5; ro = np.repeat(np.arange(nr_), 15); j = np.tile(np.arange(15), nr_); n = len(ro); u = (j + .5 * (ro % 2) + rng.uniform(-.2, .2, n)) / 15; z0 = mix(.158, -.085, u) * q; x0_ = np.array([.009, .031, .053, .075, .097])[ro] * q * mix(.80, 1.05, sm(0, .3, u)); f_ = s.body['f'](z0); by = f_[:, 2] + f_[:, 1] * np.sqrt(np.clip(1 - (x0_ / np.maximum(f_[:, 0], .01 * q)) ** 2, .0, 1)); xi = np.full(n, K['le'][1][0]); wy = K['J'][0, 1] + s.foil(xi, np.clip((le(xi) - z0) / arm(xi), .0, 1.1), 1)
        s.Sw = sm(.030, .100, x0_ / q); y0 = np.maximum(by, mix(by, wy, s.Sw)) + .0035 * q; s.Sc = Blades(n, 6, 3, mix(.052, .098, u) * q * rng.uniform(.9, 1.12, n), mix(.030, .040, u) * q, lambda t, x, i: (.6 + .4 * sm(0, .4, t)) * tipround(t, .5), .14); s.Sr = np.column_stack([x0_, y0, z0]); s.Sd = unit(np.column_stack([.02 + .05 * ro + rng.normal(0, .02, n), mix(.01, -.09, u) + rng.normal(0, .008, n), -np.ones(n)])); s.Sn = unit(np.column_stack([.05 + .10 * ro * (1 - s.Sw), np.ones(n), np.full(n, .03)])); s.build()
    def foil(s, x, v, up): th = s.K['thick'] * np.interp(x / s.K['J'][2, 0], [0, .2, 1, 1.4], [1.05, 1, .55, .28]); v = np.clip(v, 0, 1.2); h = 1.7 * np.sqrt(v) * np.clip(1 - v, 0, 1) ** 1.05; return th * h * np.where(np.asarray(up) > 0, .82, .30) + th * .10 * np.sin(np.pi * np.clip(v, 0, 1))
    def pose(s, q):
        """q: arm, hand = lift angles; fold 0..1; twist of arm and hand; bend = load on the feather tips; spread of the fingers; for one side"""
        J = s.K['J']; f = q['fold']; ya = np.array([22 * f, -26 * f, 44 * f]) * D; li = np.array([q['arm'], q['arm'] * .92 + q['hand'] * .10 , q['arm'] * .80 + q['hand']]) * D; tw = np.array([q['tw'] * .4, q['tw'] * .7, q['tw'] + q['twh']]) * D; R = [Rz(li[k]) @ Ry(ya[k]) @ Rx(tw[k]) for k in range(3)]; O = [J[0] + [0, q.get('dy', 0), 0]]; O.append(O[0] + R[0] @ (J[1] - J[0])); O.append(O[1] + R[1] @ (J[2] - J[1])); return R, O, ya, li, tw
    def move(s, p, R, O):
        J = s.K['J']; h = [.09 * s.sc, .06 * s.sc]; x = p[:, 0]; w1, w2 = sm(J[1, 0] - h[0], J[1, 0] + h[0], x), sm(J[2, 0] - h[1], J[2, 0] + h[1], x); w = [1 - w1, w1 * (1 - w2), w1 * w2]; o = sum(w[k][:, None] * ((p - J[k]) @ R[k].T + O[k]) for k in range(3)); r = sm(J[0, 0] - .02 * s.sc, J[0, 0] + .05 * s.sc, x)[:, None]; return p * (1 - r) + o * r, w
    def wing(s, q):
        R, O, ya, li, tw = s.pose(q); f = q['fold']; out = []
        # primaries
        a = s.pa - (s.pa - s.pa[0]) * .16 * f + (s.pa - s.pa.mean()) * q['spread']; r, _ = s.move(s.pr, R, O); up = Rz(li[2]) @ Rx(tw[2]); aa = a + ya[2] * -1 * 0 ; yaw = ya[2]; d = np.column_stack([np.sin(aa - yaw * .92), np.zeros(len(a)), -np.cos(aa - yaw * .92)]) @ up.T; g = np.arange(len(a)) / (len(a) - 1.); n = np.tile(up @ UP, (len(a), 1)); d = unit(d + n * (.012 - .020 * g)[:, None]); out.append(s.P.place(r + n * (.0012 * s.sc * (4 - np.arange(len(a))))[:, None], d, n, bend=q['bend'] * mix(.45, 1.15, g), sweep=mix(-.02, .055, g), roll=-(7 + 7 * g + q['twh'] * .3) * D))
        # secondaries: stay nearly straight back while the forearm folds
        r, w = s.move(s.sr, R, O); u = np.linspace(0, 1, len(s.sa)); L_ = mix(li[0], li[1], sm(0, .6, u)); T_ = mix(tw[0], tw[1], u); ma = s.sa - ya[2] * .30 * u ** 2 * 0 - ya[1] * 0; d = np.stack([Rz(L_[k]) @ Rx(T_[k]) @ np.array([np.sin(ma[k]), -.045 - .05 * (1 - u[k]), -np.cos(ma[k])]) for k in range(len(u))]); n = np.stack([Rz(L_[k]) @ Rx(T_[k]) @ UP for k in range(len(u))]); out.append(s.Q.place(r - n * (.0010 * s.sc * np.arange(len(u)))[:, None] * .6, d, n, bend=-.035 + .35 * q['bend'], sweep=.01, roll=-8 * D))
        for k in (0, 1): out.append(s.move(s.skin[k], R, O)[0])
        r, w = s.move(s.cr, R, O); c = s.cv; m = s.ca - ya[2] * w[2] * .85; d0 = np.column_stack([np.sin(m), s.cs + c[4] * .008, -np.cos(m)]); n0 = unit(np.column_stack([np.zeros(len(m)), c[4], c[4] * -s.cs * -1 * c[4] * c[4] * 0 + s.cs * c[4]])); Rk = [Rz(li[k]) @ Rx(tw[k]) for k in range(3)]; d = sum(w[k][:, None] * (d0 @ Rk[k].T) for k in range(3)); n = sum(w[k][:, None] * (n0 @ Rk[k].T) for k in range(3)); out.append(s.C.place(r, d, n, bend=-.04 + (q['bend'] * .75 * s.C.L / (.5 * s.sc) + .04) * w[2] * c[4], roll=-3.5 * D * c[4]))
        A = Rz(li[0]) @ Rx(tw[0]); j = s.K['J'][0] * [.8, 1, 1]; w_ = s.Sw[:, None]; tu = lambda v: unit(v * (1 - w_) + (v @ A.T) * w_); out.append(s.Sc.place(s.Sr * (1 - w_) + ((s.Sr - j) @ A.T + j) * w_, tu(s.Sd), tu(s.Sn), bend=-.03)); return np.concatenate(out)
    def shape(s, q):
        rt = s.wing({**q, **q.get('R', {})}); lf = s.wing({**q, **q.get('L', {})}) * [-1, 1, 1]; K = s.K; m = s.tm; fan = K['fan'] * D * q.get('fan', 1) * 1.0; a = m * fan; tz = np.array([0, K['tailY'], K['tailZ']]); d = np.column_stack([np.sin(a), -.03 - .02 * m * m, -np.cos(a)]); r = np.column_stack([m * K['tailW'] * .42, .0035 * s.sc * (1 - np.abs(m) * 1.2), -.012 * s.sc * np.abs(m) * 0]); T = s.T.place(r, d, np.tile(UP, (len(m), 1)), bend=-.02, sweep=.03 * m, roll=6 * D * np.sign(m) * (np.abs(m) > .1)); Rt = Rz(q.get('troll', 0) * D) @ Rx(q.get('tpitch', 0) * D); T = T @ Rt.T + tz
        b = s.body['p'].copy(); hw = s.body['w'][:, None]; c = s.body['neck']; Rh = Ry(q.get('hyaw', 0) * D) @ Rx(q.get('hpitch', 0) * D) @ Rz(q.get('hroll', 0) * D); h = (b - c) @ Rh.T + c; b = b * (1 - hw) + h * hw; tb = s.body['tw'][:, None]; b = b * (1 - tb) + ((b - tz) @ Rt.T + tz) * tb
        o = np.concatenate([rt, lf, T, b]); o[:, 1] += q.get('bob', 0); return o
    def build(s):
        i, c, k = [], [], 0; w = []
        for bl, nm in ((s.P, 'pri'), (s.Q, 'sec')): i.append(bl.idx + k); w.append(s.colour(nm, *bl.tx(), s)); k += bl.n * bl.nt * bl.nw
        for z in (0, 1): i.append(s.sidx[z] + k); w.append(s.colour('skin', s.skin[z][:, 0], np.zeros(len(s.skin[z])), np.zeros(len(s.skin[z]), int), s)); k += len(s.skin[z])
        i.append(s.C.idx + k); w.append(s.colour('cov', *s.C.tx(), s)); k += s.C.n * s.C.nt * s.C.nw; i.append(s.Sc.idx + k); w.append(s.colour('scap', *s.Sc.tx(), s)); k += s.Sc.n * s.Sc.nt * s.Sc.nw; I = np.concatenate(i); C = np.concatenate(w); n = k; s.idx = [I, I[:, ::-1] + n]; s.col = [C, C]; k = 2 * n; s.idx.append(s.T.idx + k); s.col.append(s.colour('tail', *s.T.tx(), s)); k += s.T.n * s.T.nt * s.T.nw; s.idx.append(s.body['i'] + k); s.col.append(s.body['c']); s.idx = np.concatenate(s.idx); s.col = np.concatenate(s.col)
def ring(keys, n, m):
    """body from rings z, half width, half height, centre height"""
    from scipy.interpolate import PchipInterpolator
    K = np.array(keys)[::-1]; z = K[:, 0]; u = np.linspace(0, 1, n); u = u - .10 * np.sin(2 * np.pi * u) / 1.6; Z = mix(z[0], z[-1], u); f = PchipInterpolator(z, K[:, 1:]); a = np.arange(m) / m * 2 * np.pi; q = f(Z); p = np.stack([np.sin(a)[None] * q[:, :1], np.cos(a)[None] * q[:, 1:2] + q[:, 2:3], np.repeat(Z[:, None], m, 1)], -1); return p.reshape(-1, 3), grid(n, m, True), f
def ball(c, r, n=8, m=10):
    th = np.linspace(0, np.pi, n); ph = np.arange(m) / m * 2 * np.pi; p = np.stack([np.sin(th)[:, None] * np.cos(ph), np.cos(th)[:, None] + 0 * ph, np.sin(th)[:, None] * np.sin(ph)], -1).reshape(-1, 3); return np.array(c) + p * r, grid(n, m, True)
def plumes(f, z0, z1, n, L, W, rng, skip=None, lift=.10):
    """small feathers that lie on the body like tiles, tips to the tail"""
    z = z0 + (z1 - z0) * (np.arange(n) + .5) / n; a = np.arange(n) * 2.399963 + rng.normal(0, .15, n); q = f(z); e = .004; qa = f(z - e); p = np.column_stack([np.sin(a) * q[:, 0], np.cos(a) * q[:, 1] + q[:, 2], z]); p2 = np.column_stack([np.sin(a) * qa[:, 0], np.cos(a) * qa[:, 1] + qa[:, 2], z - e]); nr = unit(np.column_stack([np.sin(a) / np.maximum(q[:, 0], 1e-4), np.cos(a) / np.maximum(q[:, 1], 1e-4), 0 * z])); d = unit(p2 - p); nr = unit(nr - d * (nr * d).sum(1)[:, None]); l = L(z) * rng.uniform(.85, 1.15, n); w = W(z) * rng.uniform(.9, 1.1, n); B = Blades(n, 4, 3, l, w, lambda t, x, i: (.7 + .3 * sm(0, .4, t)) * tipround(t, .45), .16); return B, B.place(p + nr * (l * .012)[:, None], unit(d + nr * lift), nr, bend=-.05), p, nr, a
# ---------------------------------------------------------------- the eagle's looks
def eagle_colour(kind, t, x, i, s):
    R = np.random.default_rng(7); j = R.random(4096)[(i * 7 + {'pri': 1, 'sec': 2, 'cov': 3, 'tail': 4, 'skin': 5, 'scap': 6}[kind]) % 4096]; n = vn(np.column_stack([t * 26, x * 1.3 + i * 3.1, i * 5.7]), 3); ed = np.abs(x)
    if kind == 'skin': c = np.tile([84., 63, 46], (len(t), 1))
    elif kind == 'scap': c = np.array([80., 62, 48]) * (.80 + .45 * j)[:, None] * mix(.72, 1.14, t)[:, None]; c = mix(c, np.array([122, 98, 74.]), (sm(.6, 1, ed) * sm(.4, .8, t) * .5)[:, None])
    elif kind == 'pri': bar = sm(.45, .60, np.sin(t * 52 + ed * 1.5 + i) * .5 + .5) * sm(.62, .40, t); c = mix(np.array([58, 46, 38.]), np.array([112, 98, 84.]), (sm(.55, .25, t) * .55 * (.35 + .65 * bar))[:, None]); c = mix(c, np.array([40, 32, 28.]), sm(.45, .75, t)[:, None]); c = c + (n - .5)[:, None] * 12
    elif kind == 'sec': bar = sm(.45, .62, np.sin(t * 40 + ed * 1.2 + i * 1.7) * .5 + .5) * sm(.86, .70, t); c = mix(np.array([72, 56, 44.]), np.array([116, 98, 80.]), (bar * .55)[:, None]) * (.88 + .24 * j)[:, None]; c = mix(c, np.array([50, 38, 31.]), sm(.78, .92, t)[:, None])
    elif kind == 'tail': bar = sm(.4, .62, np.sin(t * 34 + ed * 1.5 + i * .9) * .5 + .5); c = mix(np.array([80, 65, 53.]), np.array([128, 112, 95.]), (bar * .7)[:, None]); c = mix(c, np.array([44, 34, 28.]), sm(.70, .80, t)[:, None]); c = mix(c, np.array([120, 104, 86.]), sm(.975, 1, t)[:, None] * .4)
    else: # coverts: a tawny panel on the arm above, rusty brown below
        up, f, r = s.cv[4][i], s.cv[5][i], s.cv[6][i]; X = s.cv[0][i] / s.K['J'][2, 0]; tawny = sm(.10, .35, f) * sm(.98, .55, f) * sm(1.05, .7, X) * sm(.02, .3, X); c = np.where(up[:, None] > 0, mix(np.array([78, 61, 47.]), np.array([142, 116, 88.]), (tawny * (.35 + .65 * r))[:, None]), mix(np.array([72, 56, 45.]), np.array([102, 78, 59.]), (r * sm(.1, .4, f))[:, None])); c = c * (.84 + .3 * r)[:, None] * mix(.72, 1.10, t)[:, None]; c = mix(c, c * 1.22, (sm(.6, 1, ed) * sm(.4, .8, t) * .6)[:, None])
    shaft = sm(.16, .02, ed)[:, None]; return np.column_stack([c * mix(1, .80 if kind not in ('cov', 'scap') else .95, shaft) * mix(1.0, .93, (x < -.5) * 1.)[:, None], np.full(len(t), 6.)])
def join(P, neck, headz, tailz, f):
    k, p, i, c, w, tw = 0, [], [], [], [], []
    for q, j, col, m, h, t in P: q = np.asarray(q); p.append(q); i.append(j + k); col = np.broadcast_to(np.asarray(col, float), (len(q), 3)); c.append(np.column_stack([col, np.full(len(q), m)])); w.append(sm(*headz, q[:, 2]) if h is None else np.full(len(q), h)); tw.append(sm(*tailz, q[:, 2]) if t is None else np.full(len(q), t)); k += len(q)
    return dict(f=f, p=np.concatenate(p), i=np.concatenate(i), c=np.concatenate(c), w=np.concatenate(w), tw=np.concatenate(tw), neck=np.array(neck))
def foot(P, x, y, z, L, r, col, claw, h=0., t=0.):
    for a, l in ((-24, 1), (0, 1.12), (24, .95), (180, .55)):
        d = np.array([np.sin(a * D), 0, -np.cos(a * D)]) if a != 180 else np.array([0, 0, 1.]); u = np.linspace(0, 1, 6)[:, None]; pts = np.array([x, y, z]) + d * L * l * u - UP * (L * .45 * u ** 2.2) + UP * .12 * L * np.sin(u * np.pi); q, i = tube(pts[:5], r * np.array([1, 1, 1.05, .95, .75]), 7); P.append((q, i, np.array(col) * (.9 + .16 * np.cos(q[:, 1] * 2000))[:, None], 6, h, t)); e = pts[4]; v = np.linspace(0, 1, 5)[:, None]; g = unit(pts[4] - pts[3]); q, i = tube(e + g * L * .42 * v - UP * L * .30 * v ** 2 , r * .62 * np.array([1, .9, .7, .4, .06]), 6); P.append((q, i, claw, 4, h, t))
def eagle_body(K):
    R = np.random.default_rng(11); keys = [(.330, .010, .012, .036), (.318, .020, .023, .037), (.300, .0275, .031, .037), (.275, .0320, .0345, .036), (.250, .0355, .0365, .032), (.220, .0430, .0420, .025), (.180, .0590, .0540, .013), (.130, .0770, .0680, .003), (.070, .0850, .0760, -.004), (0, .0820, .0750, -.006), (-.070, .0700, .0640, -.002), (-.140, .0530, .0480, .004), (-.200, .0390, .0320, .008), (-.250, .0280, .0180, .010), (-.300, .0160, .0080, .009)]
    p, i, f = ring(keys, 46, 26); P = []
    def coat(q, n, side=0.): # golden crown and nape, dark brown body
        z = q[:, 2]; y = q[:, 1]; g = sm(.13, .235, z + .10 * (y - .02)) * sm(-.35, .35, n[:, 1] + .9 * sm(.20, .29, z) - .25); c = mix(np.array([71, 54, 42.]), np.array([160, 128, 90.]), (g * .92)[:, None]); face = sm(.285, .305, z) * sm(.045, .025, y); c = mix(c, np.array([104, 76, 50.]), face[:, None] * .7); under = sm(-.16, -.24, z) * sm(.1, -.5, n[:, 1]); return mix(c, np.array([150, 126, 98.]), under[:, None] * .7)
    n = unit(np.column_stack([p[:, 0], p[:, 1] - f(p[:, 2])[:, 2], 0 * p[:, 2]])); P.append((p, i, coat(p, n) * .72, 6, None, None))
    L = lambda z: np.interp(z, [-.28, -.12, .1, .22, .30], [.070, .058, .048, .036, .0145]); W = lambda z: np.interp(z, [-.28, -.12, .1, .22, .30], [.030, .032, .028, .0135, .0085])
    for z0, z1, m in ((-.24, .16, 640), (.15, .268, 380), (.262, .318, 230)):
        B, q, b, nn, a = plumes(f, z0, z1, m, L, W, R, lift=.085); t, x, k = B.tx(); r = R.random(m)[k]; c = coat(b[k], nn[k]) * (.80 + .36 * r)[:, None] * mix(.70, 1.12, t)[:, None]; c = c * mix(1.12, .9, sm(.0, .5, np.abs(x)))[:, None]; keep = np.ones(m, bool)
        if z0 > .25: keep = ~((np.abs(b[:, 1] - .044) < .0085) & (np.abs(b[:, 2] - .2965) < .0085) & (np.abs(b[:, 0]) > .012)) # not over the eyes
        km = keep[k]; new = np.cumsum(km) - 1; tri = B.idx[km[B.idx].all(1)]; P.append((q[km], new[tri], c[km], 6, sm(.17, .235, b[k[km], 2]) if z0 > .14 else None, None if z0 < 0 else 0.))
    P = [(q, i, c, m, (h if not isinstance(h, np.ndarray) else h), t) for q, i, c, m, h, t in P]
    # bill: yellow cere, dark hook
    B = np.array([[.312, .0120, .0165, .0360], [.322, .0112, .0168, .0368], [.334, .0098, .0160, .0368], [.346, .0084, .0142, .0352], [.356, .0068, .0118, .0318], [.364, .0050, .0092, .0268], [.3685, .0033, .0066, .0205], [.3690, .0018, .0040, .0140], [.3672, .0005, .0012, .0095]]); m = 12; a = np.arange(m) / m * 2 * np.pi; q = np.stack([np.sin(a)[None] * B[:, 1:2], np.cos(a)[None] * B[:, 2:3] * np.where(np.cos(a) < 0, .85, 1)[None] + B[:, 3:4], np.repeat(B[:, :1], m, 1)], -1).reshape(-1, 3); z = q[:, 2]; c = mix(np.array([214, 172, 48.]), np.array([92, 96, 102.]), sm(.331, .336, z)[:, None]); c = mix(c, np.array([38, 38, 42.]), sm(.340, .362, z)[:, None]); q = (q - [0, .036, .312]) * [.94, .92, .90] + [0, .036, .311]; P.append((q, grid(len(B), m, True), c, 4, 1., 0.))
    q, i = tube(np.array([[0, .0225, .305], [0, .0215, .325], [0, .0195, .340], [0, .0195, .3505]]), np.array([.0100, .0082, .0058, .0012]), 8); q[:, 1] = .0238 + (q[:, 1] - .0205) * .60; P.append((q, i, mix(np.array([200, 160, 50.]), np.array([60, 60, 64.]), sm(.322, .334, q[:, 2])[:, None]), 4, 1., 0.))
    for sg in (1, -1):
        g = np.array([[sg * .0110, .0225, .3225], [sg * .0165, .0235, .3110], [sg * .0210, .0255, .3000]]); q, i = tube(g, [.0016, .0021, .0016], 6); P.append((q, i, [205, 160, 50], 4, 1., 0.)) # yellow corner of the mouth
        e = np.array([sg * .0245, .0432, .2975]); q, i = ball(e, .0066, 9, 12); ax = unit(np.array([sg * .90, .02, .42])); k = (q - e) @ ax / .0066; c = np.where((k > .90)[:, None], np.array([6, 6, 8.]), np.where((k > .62)[:, None], np.array([176, 112, 36.]), np.array([20, 16, 14.]))); P.append((q, i, c, 4, 1., 0.))
        q, i = tube(np.array([[sg * .0265, .0497, .2850], [sg * .0290, .0510, .2935], [sg * .0275, .0495, .3030], [sg * .0205, .0465, .3120]]), [.0022, .0034, .0032, .0016], 6); P.append((q, i, [116, 82, 50], 6, 1., 0.)) # brow
        # feathered legs folded back, yellow feet against the tail
        q, i = tube(np.array([[sg * .040, -.052, -.020], [sg * .042, -.066, -.070], [sg * .040, -.062, -.125], [sg * .036, -.043, -.170]]), [.026, .030, .020, .0105], 12); P.append((q, i, [92, 66, 46], 6, 0., 0.)); foot(P, sg * .036, -.040, -.168, .048, .0078, [212, 172, 52], [30, 28, 28])
    return join(P, [0, .012, .195], (.165, .245), (-.17, -.25), f)
# ---------------------------------------------------------------- the chough's looks
def chough_colour(kind, t, x, i, s):
    R = np.random.default_rng(9); j = R.random(4096)[(i * 7 + len(kind)) % 4096]; c = np.tile([31., 31, 35], (len(t), 1)) * (.82 + .36 * j)[:, None]
    if kind in ('pri', 'sec', 'tail'): c = mix(c, np.array([24, 23, 25.]), sm(.4, .9, t)[:, None]) * mix(1.12, .92, np.abs(x))[:, None]
    if kind in ('cov', 'scap'): c = c * mix(.80, 1.18, t)[:, None]
    return np.column_stack([c * mix(1, .8, sm(.16, .02, np.abs(x)))[:, None], np.full(len(t), 6.)])
def chough_body(K):
    R = np.random.default_rng(12); keys = [(.134, .0050, .0060, .0165), (.128, .0105, .0115, .0170), (.118, .0142, .0155, .0172), (.104, .0165, .0175, .0165), (.088, .0180, .0185, .0140), (.070, .0225, .0215, .0085), (.045, .0300, .0280, .0010), (.010, .0335, .0315, -.0030), (-.025, .0305, .0285, -.0030), (-.060, .0225, .0205, 0), (-.090, .0145, .0125, .0020), (-.120, .0070, .0050, .0030)]
    p, i, f = ring(keys, 34, 20); P = [(p, i, [20, 20, 22], 6, None, None)]; L = lambda z: np.interp(z, [-.11, -.05, .04, .09, .125], [.034, .028, .022, .013, .0058]); W = lambda z: np.interp(z, [-.11, -.05, .04, .09, .125], [.0140, .0140, .0125, .0070, .0042])
    for z0, z1, m in ((-.095, .068, 460), (.064, .129, 330)): B, q, b, nn, a = plumes(f, z0, z1, m, L, W, R, lift=.085); t, x, k = B.tx(); r = R.random(m)[k]; c = np.array([31, 31, 36.]) * (.78 + .4 * r)[:, None] * mix(.72, 1.18, t)[:, None]; keep = ~((np.abs(b[:, 1] - .0212) < .0036) & (np.abs(b[:, 2] - .1165) < .0040)); km = keep[k]; new = np.cumsum(km) - 1; tri = B.idx[km[B.idx].all(1)]; P.append((q[km], new[tri], c[km], 6, sm(.060, .090, b[k[km], 2]) if z0 > 0 else None, None if z0 < 0 else 0.))
    B = np.array([[.126, .0052, .0058, .0160], [.134, .0046, .0054, .0162], [.142, .0036, .0046, .0158], [.150, .0025, .0035, .0142], [.156, .0014, .0022, .0118], [.1585, .0004, .0006, .0098]]); m = 10; a = np.arange(m) / m * 2 * np.pi; q = np.stack([np.sin(a)[None] * B[:, 1:2], np.cos(a)[None] * B[:, 2:3] + B[:, 3:4], np.repeat(B[:, :1], m, 1)], -1).reshape(-1, 3); P.append((q, grid(len(B), m, True), [232, 190, 52], 4, 1., 0.))
    for sg in (1, -1):
        e = np.array([sg * .0128, .0212, .1168]); q, i = ball(e, .0030, 7, 9); P.append((q, i, [14, 10, 9], 4, 1., 0.)); q, i = tube(np.array([[sg * .014, -.022, -.030], [sg * .015, -.029, -.055], [sg * .014, -.026, -.074]]), [.0085, .0078, .0030], 8); P.append((q, i, [26, 26, 29], 6, 0., 0.)); q, i = tube(np.array([[sg * .014, -.026, -.072], [sg * .013, -.021, -.090], [sg * .012, -.016, -.106]]), [.0021, .0019, .0021], 6); P.append((q, i, [206, 62, 36], 6, 0., 0.)); foot(P, sg * .012, -.0155, -.105, .019, .0019, [206, 62, 36], [40, 26, 24])
    return join(P, [0, .008, .062], (.055, .088), (-.07, -.11), f)
# ---------------------------------------------------------------- motion
def glide(K, t, T): # slow steering, all waves close after T
    w = 2 * np.pi * t / T; s = np.sin; big = K['name'] == 'eagle'; A = 1. if big else 1.7; r = .6 * s(w) + .4 * s(2 * w + 1) - .4 * np.sin(1); da, dh = K['dih']; gust = .5 * s(3 * w) + .3 * s(5 * w + 2) - .3 * np.sin(2)
    return dict(arm=da + A * .9 * gust, hand=dh + A * .8 * s(2 * w), fold=.10 + (.04 if big else .10) * s(w + .5) * A, tw=2., twh=1.5, bend=.135 + .02 * A * gust, spread=.06, fan=1 + .14 * A * s(2 * w), troll=12 * A * r, tpitch=2 + 2 * s(2 * w), hyaw=(16 if big else 12) * s(w - .3), hpitch=3 * s(2 * w) + 4, hroll=-4 * A * r, bob=0., R=dict(arm=da + A * (.9 * gust + 1.2 * r), twh=1.5 + 3 * A * r), L=dict(arm=da + A * (.9 * gust - 1.2 * r), twh=1.5 - 3 * A * r))
def flap(K, t, T, n):
    g = glide(K, 0, 1); g = {**g, 'R': {}, 'L': {}, 'arm': g['arm'], 'twh': 1.5}; ph = 2 * np.pi * n * t / T; e = float(sm(0, .75 / n, t / T) * sm(1, 1 - .75 / n, t / T)); big = K['name'] == 'eagle'
    warp = ph - .30 * np.sin(ph); up = np.sin(warp + .0) # the way down takes a little longer than the way up
    amp = 33. if big else 42.; lag = .85; vel = np.cos(warp); vh = np.cos(warp - .55); rise = max(0., np.cos(warp - .25)); q = dict(g); q['arm'] = g['arm'] + e * (amp * up + (4 if big else 3)); q['hand'] = g['hand'] + e * (17 * np.sin(warp - lag) - 14 * rise + 3); q['fold'] = g['fold'] + e * ((.62 if big else .70) * rise ** 1.2 - .10); q['tw'] = g['tw'] + e * -6 * vel; q['twh'] = g['twh'] + e * (-20 * vh); q['bend'] = g['bend'] + e * (-.15 * vh - .02); q['spread'] = g['spread'] + e * (-.10 * rise + .04 * max(0., -vel)); q['fan'] = g['fan'] - e * .30; q['tpitch'] = g['tpitch'] + e * 4 * vel; q['bob'] = -e * (.020 if big else .009) * np.sin(warp - .35); q['hpitch'] = g['hpitch'] * (1 - e) - e * 1.5 * np.sin(warp - .35); q['hyaw'] = g['hyaw']; return q
def main(which, what):
    K = EAGLE if which == 'eagle' else CHOUGH; b = Bird(K, eagle_body if which == 'eagle' else chough_body, eagle_colour if which == 'eagle' else chough_colour)
    if what == 'glide': T, n = 6., 61; ts = np.linspace(0, T, n); keys = [b.shape(glide(K, t, T)) for t in ts]
    else: T, beats = (2., 4) if which == 'eagle' else (1., 4); n = 73; ts = np.linspace(0, T, n); keys = [b.shape(flap(K, t, T, beats)) for t in ts]
    keys = np.array(keys, 'f4'); print('span', np.ptp(keys[0, :, 0]).round(3), 'length', np.ptp(keys[0, :, 2]).round(3), 'closes', np.abs(keys[0] - keys[-1]).max(), 'largest step', np.linalg.norm(np.diff(keys, axis=0), axis=2).max().round(3)); save_anm(f'{which}_{what}.anm', ts, keys, b.col, b.idx, T); return keys
if __name__ == '__main__':
    a = sys.argv[1:]
    for w in ([a[0]] if a else ['eagle', 'chough']):
        k = [main(w, m) for m in ([a[1]] if len(a) > 1 else ['glide', 'flap'])]
        if len(k) == 2: print('glide and flap join within', np.abs(k[0][0] - k[1][0]).max())
