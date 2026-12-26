"""The wingsuit flier in rest shape: suit, wings, gloves, boots, harness, rig, helmet. Each part = corners that follow the cloth or the skeleton, colours, triangles."""
from men_lib import *
from men_lib import _d
import pickle
TY = np.array([.80, .88, .96, 1.04, 1.12, 1.22, 1.32, 1.40, 1.455, 1.50, 1.60]); TW = np.array([.150, .168, .172, .155, .149, .160, .170, .165, .118, .070, .062]); TF = np.array([.09, .105, .108, .104, .107, .122, .130, .112, .070, .044, .040]); TB = np.array([.11, .125, .128, .108, .100, .113, .125, .124, .105, .080, .074])
from scipy.interpolate import PchipInterpolator as PC
_tw, _tf, _tb = PC(TY, TW), PC(TY, TF), PC(TY, TB)
def rfore(ax): return np.interp(ax, [.18, .25, .34, .42, .47, .53, .60, .72, .80], [.062, .056, .055, .049, .047, .051, .047, .037, .036])
def body(p):
    q = p.copy(); q[:, 0] = np.sqrt(q[:, 0] ** 2 + .025 ** 2) - .025 * np.exp(-np.abs(q[:, 0]) / .02); x, y, z = q.T; yc = np.clip(y, .82, 1.6); w, f, b = _tw(yc), _tf(yc), _tb(yc); d = np.where(z > 0, f, b); m = ((x / w) ** 2.5 + (np.abs(z) / d) ** 2.5) ** .4; t = (m - 1) * np.minimum(w, d) * .9; t = smax(t, .83 - y, .10)
    t = smin(t, ell(q, [.075, 1.315, .070], [.085, .065, .068]), .05); t = smin(t, ell(q, [.082, .895, -.055], [.092, .095, .085]), .05); t = smin(t, cone(q, [.03, 1.50, -.045], [.165, 1.45, -.02], .045, .045), .06)
    l = np.clip((q - HP) @ D0, 0, .86); r = np.interp(l, [0, .1, .25, .38, .43, .48, .56, .70, .80, .86], [.096, .095, .082, .067, .066, .063, .066, .053, .046, .047]); c = HP + l[:, None] * D0; c[:, 2] += np.interp(l, [0, .2, .43, .56, .8], [0, .012, .012, -.012, -.004]); leg = (np.linalg.norm((q - c) * [1.04, 1, 1], axis=1) - r) * .95
    a = np.clip(x, .16, .80); r = rfore(a); dy = y - 1.42; dz = z + .01; arm = np.sqrt((x - a) ** 2 + (dy * np.where(dy > 0, .97, .92)) ** 2 + (dz * 1.08) ** 2) - r; arm = smin(arm, ell(q, [.205, 1.428, -.01], [.075, .064, .064]), .03); return smin(smin(t, leg, .035), arm, .055)
def cloth_edges(P, t, k=.95, kb=.10, slack=1.0):
    e = edges(t); L = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1) * slack; h = np.concatenate([t[:, [0, 1, 2]], t[:, [1, 2, 0]], t[:, [2, 0, 1]]]); key = np.sort(h[:, :2], 1) @ np.array([1 << 32, 1]); o = np.argsort(key, kind='stable'); h, key = h[o], key[o]; s = np.flatnonzero(key[1:] == key[:-1]); b = np.stack([h[s, 2], h[s + 1, 2]], 1); Lb = np.linalg.norm(P[b[:, 0]] - P[b[:, 1]], axis=1); return np.concatenate([e, b]), np.concatenate([L, Lb * slack]), np.concatenate([np.full(len(e), k), np.full(len(b), kb)])
class Colors:
    def __init__(s, main, dark, light, accent, glove=(34, 35, 38), rig=(30, 31, 34)): s.main, s.dark, s.light, s.accent, s.glove, s.rig = [np.array(c, float) for c in (main, dark, light, accent, glove, rig)]
def shade(c, P, amp=.05, seed=3, f=9.): n = fbm(P * f, 3, seed); return np.clip(np.asarray(c, float) * (1 + amp * n)[:, None], 0, 255)
def rgbm(c, m): return np.concatenate([np.clip(np.round(c), 0, 255).astype('u1'), np.full((len(c), 1), m, 'u1')], 1) if np.ndim(m) == 0 else np.concatenate([np.clip(np.round(c), 0, 255).astype('u1'), np.asarray(m, 'u1')[:, None]], 1)
def split(t, k):  # own corners for every colour class: returns corner -> source, class, new triangles
    n = t.max() + 1; key = t.astype(np.int64) * 64 + k[:, None]; u, i = np.unique(key, return_inverse=True); return (u // 64).astype(np.int64), (u % 64).astype(int), i.reshape(-1, 3)
def border(t, k):  # edges between two colour classes
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); kk = np.concatenate([k, k, k]); key = e @ np.array([1 << 32, 1]); o = np.argsort(key, kind='stable'); e, kk, key = e[o], kk[o], key[o]; s = np.flatnonzero((key[1:] == key[:-1]) & (kk[1:] != kk[:-1])); return e[s]
def suit_mesh(dx=.0095, dleg=.013):
    fx = dx * .66; ya = np.concatenate([np.arange(.10, .92, dleg * .72), np.arange(.92, 1.545, fx)]); dx_, dx = dx, fx; xa = np.concatenate([-np.arange(.0, .735, dx)[:0:-1], np.arange(0, .735, dx)]); za = np.arange(-.17, .17, dx * .95); v, t = mesh_sdf(body, (xa, ya, za)); v = smooth_mesh(v, t, body, 4); dx = dx_; sz = lambda c: .78 * np.where(c[:, 1] < .90, dleg, np.where(np.abs(c[:, 0]) > .20, dx * .92, np.where((c[:, 2] < -.02) & (c[:, 1] < 1.35), dx * 1.7, dx * (.70 + .5 * ss(1.12, .95, c[:, 1])))));  v, t = collapse(v, t, sz); v = smooth_mesh(v, t, body, 5)
    lab = np.zeros((len(t), 0), bool); A = np.abs; bump = lambda p: .02 * np.sin(p[:, 1] * 9)
    F = [lambda p: A(p[:, 0]) - .545 - .55 * (p[:, 1] - 1.42),  # 0 lower arm
         lambda p: A(p[:, 0]) - .600 - .55 * (p[:, 1] - 1.42),  # 1 cuff
         lambda p: np.minimum(p[:, 1] - 1.375 - .28 * (.17 - A(p[:, 0])) + .25 * np.maximum(p[:, 2], 0), .285 - A(p[:, 0]) + .35 * (p[:, 1] - 1.42)),  # 2 yoke
         lambda p: A(p[:, 0]) - .098 - 1.3 * (p[:, 1] - 1.13) ** 2 - .12 * np.maximum(1.0 - p[:, 1], 0),  # 3 side
         lambda p: (A(p[:, 0]) * D0[0] - (p[:, 1] - HP[1]) * (-D0[1]) - HP[0] * D0[0]) - .565 + .9 * p[:, 2],  # 4 shin
         lambda p: (A(p[:, 0]) * D0[0] - (p[:, 1] - HP[1]) * (-D0[1]) - HP[0] * D0[0]) - .33 - 1.1 * np.abs(p[:, 2] - .02),  # 5 knee
         lambda p: A(p[:, 0]) - .092 - .62 * np.maximum(1.50 - p[:, 1], 0) - .25 * np.maximum(1.50 - p[:, 1], 0) * (p[:, 2] > 0),  # 6 raglan
         lambda p: np.maximum(np.maximum(A(p[:, 0]) - .030 - .55 * (1.50 - p[:, 1]), 1.405 - p[:, 1] + .3 * A(p[:, 0])), p[:, 2] + .030)]  # 7 panel at the nape
    for f in F: v, t, lab = cut(v, t, lab, f)
    k = np.zeros(len(t), int); c = v[t].mean(1); torso = (A(c[:, 0]) < .30) & (c[:, 1] > .60); k[lab[:, 3] & torso & (A(c[:, 0]) < .25)] = 1; k[lab[:, 2]] = 1; leg = c[:, 1] < .86; k[lab[:, 5] & leg & (c[:, 2] > -.0)] = 1; k[lab[:, 4] & leg] = 1; k[lab[:, 0] & (A(c[:, 0]) > .4)] = 1; k[lab[:, 1] & (A(c[:, 0]) > .4)] = 0
    k[(k == 1) & lab[:, 2] & lab[:, 6] & torso] = 3; k[~lab[:, 7] & torso & (c[:, 1] > 1.38)] = 0; return v, t, k
def polish(t, k):  # colour islands of a few triangles take their neighbours' colour
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); f = np.tile(np.arange(len(t)), 3); key = e @ np.array([1 << 32, 1]); o = np.argsort(key, kind='stable'); f, key = f[o], key[o]; s = np.flatnonzero(key[1:] == key[:-1]); a, b = f[s], f[s + 1]; same = k[a] == k[b]; n, c = connected_components(coo_matrix((np.ones(same.sum()), (a[same], b[same])), (len(t),) * 2), False); z = np.bincount(c); small = z[c] < 60; k = k.copy(); d = ~same & small[a] & ~small[b]; k[a[d]] = k[b[d]]; d = ~same & small[b] & ~small[a]; k[b[d]] = k[a[d]]; return k
def grid(nu, nc):  # triangles over (u, c) in 0..1 with alternating diagonals
    u, c = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nc + 1), indexing='ij'); i, j = np.meshgrid(np.arange(nu), np.arange(nc), indexing='ij'); i, j = i.ravel(), j.ravel(); q = lambda a, b: a * (nc + 1) + b; o = (i + j) % 2 == 0; A, B, C, D = q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1); return np.stack([u.ravel(), c.ravel(), 0 * u.ravel()], 1), np.concatenate([np.stack([A, B, C], 1)[o], np.stack([A, C, D], 1)[o], np.stack([A, B, D], 1)[~o], np.stack([B, C, D], 1)[~o]])
def on_body(P, off=0.): P = project(np.array(P, float), body, 8); g = nrm(grad(body, P)); return P + g * off
def surf(curve, n):  # points (n, 3) of a run on the body
    return on_body(resample(curve, .001)[np.linspace(0, len(resample(curve, .001)) - 1, n).round().astype(int)])
def lerp_line(L, u): x = np.linspace(0, 1, len(L)); return np.stack([np.interp(u, x, L[:, k]) for k in range(3)], 1)
def straps():  # runs on the body in rest shape: name -> (points, width, thickness, lift)
    r = {}
    for s in (1, -1):
        m = np.array([s, 1, 1]); r['web%d' % s] = (on_body(spline([(.092, 1.375, -.13), (.096, 1.435, -.11), (.105, 1.50, -.03), (.112, 1.455, .05), (.112, 1.37, .115), (.106, 1.27, .125), (.110, 1.14, .11), (.128, 1.03, .10), (.142, .965, .09)], .012)) * m, .044, .0035, .004)
        r['leg%d' % s] = (on_body(spline([(.142, .965, .09), (.118, .915, .11), (.075, .862, .095), (.040, .835, .04), (.036, .832, -.03), (.062, .835, -.10), (.115, .865, -.12), (.165, .92, -.07), (.176, .965, .01), (.150, .975, .08)], .014)) * m, .046, .0040, .004)
        r['back%d' % s] = (on_body(spline([(.142, .965, .09), (.172, 1.0, .02), (.160, 1.05, -.07), (.11, 1.09, -.11)], .014)) * m, .042, .0035, .003)
    r['chest'] = (on_body(np.stack([np.linspace(-.118, .118, 26), np.full(26, 1.275), np.full(26, .14)], 1)), .026, .0032, .0085); return r
def hand(p):
    d = box(p, [.776, 1.4185, -.011], [.050, .0445, .0165], .0155); d = smin(d, cone(p, [.72, 1.42, -.01], [.765, 1.42, -.011], .033, .024), .03); d = smin(d, ell(p, [.770, 1.442, .006], [.036, .018, .017]), .02); d = smin(d, ell(p, [.775, 1.392, .003], [.040, .014, .015]), .015)
    for j, (b, dr, L, r) in enumerate(FI):
        f = None; o = b - dr * .012
        for m in range(3): a = o if m == 0 else b + dr * sum(L[:m]); e = b + dr * (sum(L[:m + 1]) - (.006 if m == 2 else 0)); c = cone(p, a, e, r * (1 - .07 * m), r * (.95 - .08 * m)); f = c if f is None else smin(f, c, .004)
        f = smin(f, ell(p, b + dr * L[0] + [0, 0, -.002], [.009, r * 1.03, r * 1.05]), .006); f = np.minimum(f, 1) if j < 4 else f; d = smin(d, f, .010 if j < 4 else .018)
        if j < 4: d = smin(d, ell(p, b + np.array([-.006, 0, -.006]), [.013, .009, .0085]), .010)
    s = np.sqrt((p[:, 1] - 1.42) ** 2 + ((p[:, 2] + .01) * 1.06) ** 2) - np.interp(p[:, 0], [.62, .66, .70, .735, .75], [.0475, .0465, .0425, .0385, .03]); s = smax(s, p[:, 0] - .742, .01); return smin(d, s, .012)
FT = rot([0, 6 * rad, 0])
def foot(p):  # p in rest shape, right side
    q = (p - [AN[0], 0, 0]) @ FT; x, y, z = q.T; up = -D0
    d = ell(q, [0, .060, -.043], [.037, .055, .043]); d = smin(d, cone(q, [0, .070, -.01], [0, .052, .105], .046, .036), .03); d = smin(d, ell(q, [-.003, .042, .140], [.046, .034, .066]), .03); sh = cone(p, AN + [0, -.02, -.004], AN + up * .165 + [0, 0, -.006], .047, .060); sh = smax(sh, (p - AN) @ up - .150, .008); d = smin(d, sh, .035); d = smax(d, .016 - y, .006)
    g = np.stack([x, 0 * x, z], 1); s = smin(cone(g, [0, 0, -.050], [.001, 0, .02], .0385, .038), cone(g, [.001, 0, .02], [0, 0, .118], .038, .0505), .02); s = smin(s, cone(g, [0, 0, .118], [-.009, 0, .165], .0505, .040), .02)
    s = smax(s, np.abs(y - .0145) - .0145, .008); s = smax(s, .0062 - y - .0055 * np.clip(np.sin(z / .026 * 2 * np.pi) * 3, -1, 1), .003); return smin(d, s, .006)
def rigbox(p):
    q = p.copy(); y = q[:, 1]; th = np.interp(y, [1.0, 1.05, 1.15, 1.30, 1.40, 1.46], [.016, .024, .029, .029, .023, .012]); zc = np.interp(y, [1.0, 1.10, 1.22, 1.32, 1.40, 1.48], [-.118, -.112, -.121, -.133, -.133, -.118]) - th * .7; hw = np.interp(y, [1.0, 1.1, 1.3, 1.45], [.128, .134, .140, .120]); d = smax(np.abs(q[:, 0]) - hw, np.abs(q[:, 2] - zc - .25 * q[:, 0] ** 2 / .13) - th, .05); d = smax(d, np.abs(y - 1.235) - .212, .04)
    return smin(d * .9, cone(p, [-.10, 1.035, -.142], [.095, 1.035, -.142], .026, .027), .012)
def helmet(p):
    q = (p - [0, 1.70 - .024, -.004]) / .965 + [0, 1.70, -.004]; q[:, 0] = np.abs(q[:, 0]); d = ell(q, [0, 1.722, -.012], [.122, .138, .150]); d = smin(d, ell(q, [0, 1.640, .062], [.082, .062, .092]), .05); d = smin(d, ell(q, [0, 1.640, -.03], [.108, .085, .112]), .05); d = smin(d, box(q, [.0, 1.605, .118], [.040, .022, .030], .02), .035); return smax(d, 1.578 - .25 * q[:, 2] - q[:, 1], .02)
def visor(p):
    p = (p - [0, 1.70 - .024, -.004]) / .965 + [0, 1.70, -.004]; return smax(smax(1.654 + .30 * np.abs(p[:, 0]) - p[:, 1], p[:, 1] - 1.786 + .9 * np.abs(p[:, 0]) ** 2 * 3, .03), .028 - p[:, 2], .03)
def solid(f, axes, cuts=(), size=None, n=3):
    v, t = mesh_sdf(f, axes); v = smooth_mesh(v, t, f, n)
    if size: v, t = collapse(v, t, lambda c: np.full(len(c), size)); v = smooth_mesh(v, t, f, 3)
    g = vnormals(v, t); 
    if (g * grad(f, v)).sum() < 0: t = t[:, ::-1].copy()
    lab = np.zeros((len(t), 0), bool)
    for c in cuts: v, t, lab = cut(v, t, lab, c)
    return v, t, lab
def ar(a, b, h): return np.arange(a, b + h, h)
def cached(name, f):
    n = TMP + 'c_' + name + '.pkl'
    if os.path.exists(n): return pickle.load(open(n, 'rb'))
    r = f(); pickle.dump(r, open(n, 'wb')); return r
CELLS, LCELLS = 6, 6
def flight_pose(sweep=11, dih=-3, spread=13):
    a = arm(sh=[0, -dih * rad, -sweep * rad], el=.16, clav=[0, 0, 0]); l = dict(hip=np.array([7 * rad, 0, spread * rad]), kn=.06, an=np.array([.95, 0, 0])); return dict(R=np.eye(3), pos=np.zeros(3), eye=0, org=np.zeros(3), ext=1, waist=np.zeros(3), chest=np.zeros(3), arm=[a, a], leg=[l, l], head=np.zeros(3))
def sheet(kind, nu, nc, cuts, colour):  # the pattern of one wing skin in (u, c), cut along the design lines
    v, t = grid(nu, nc); lab = np.zeros((len(t), 0), bool)
    for f in cuts: v, t, lab = cut(v, t, lab, f, 1)
    v[:, 2] = 0; v[:, :2] = np.clip(v[:, :2], 0, 1); return v, t, colour(v[t].mean(1), lab)
def wing(nu=48, nc=36):
    """right arm wing: (uv, tri, class), rest shape points of the pinned rims (T shape), shape in flight for both skins"""
    q = flight_pose(); uv, t, k = sheet('arm', nu, nc, [lambda p: p[:, 1] - .13 - .10 * p[:, 0] ** 2, lambda p: p[:, 1] - .30 - .34 * p[:, 0] - .10 * np.sin(p[:, 0] * 3.0), lambda p: p[:, 1] - .36 - .36 * p[:, 0] - .10 * np.sin(p[:, 0] * 3.0), lambda p: p[:, 1] - .925], lambda c, l: np.where(~l[:, 0], 1, np.where(l[:, 1] & ~l[:, 2], 2, np.where(l[:, 3], 1, 0)))); u, c = uv[:, 0], uv[:, 1]; out = []
    for s in (-1, 1):  # -1 top (back of the body), 1 underside
        x = np.linspace(.205, .715, 60); r = rfore(x); A = on_body(np.stack([x, 1.42 - r * .72, -.01 + s * r * .72], 1)); y = np.linspace(A[0, 1] - .004, .70, 60); bx = np.interp(y, [.70, .80, .92, 1.05, 1.15, 1.30, 1.36], [.25, .24, .20, .17, .17, .185, .205]); B = np.stack([bx, y, s * np.interp(y, [.7, .9, 1.1, 1.36], [.045, .06, .055, .035])], 1); B[1:] = on_body(B[1:]); B[0] = A[0]; out.append((A, B))
    tip = np.array([[.755, 1.325, -.01]]); sk = lambda P: skin(P, weights(P), q); Tp = sk(tip)[0]; TE = .5 * (sk(out[0][1])[-1] + sk(out[1][1])[-1]); res = []
    for s, (A, B) in zip((-1, 1), out):
        a, b = sk(A), sk(B); Pa, Pb = lerp_line(a, u), lerp_line(b, c); E = TE + (Tp - TE) * u[:, None]; dr = nrm(a[0] - .5 * (TE + Tp)); E = E + dr * (.055 * np.sin(np.pi * u))[:, None]; a0, e0 = a[0], TE; P = Pa + (E - Pa) * c[:, None]; P0 = a0 + (e0 - a0) * c[:, None]; P = P + (Pb - P0) * ((1 - u) ** 2.2)[:, None]; P[:, 2] += s * .040 * np.sin(np.pi * np.clip(c, 0, 1) ** .62) * (1 - u ** 3 * .8) * ss(0, .12, u); rest = np.where((u < 1e-9)[:, None], lerp_line(B, c), lerp_line(A, u)); res.append((P, rest))
    return uv, t, k, res, tip[0]
def legwing(nu=48, nc=40):
    q = flight_pose(); uv, t, k = sheet('leg', nu, nc, [lambda p: np.abs(p[:, 0] - .5) - .10 - .16 * p[:, 1], lambda p: np.abs(p[:, 0] - .5) - .13 - .17 * p[:, 1], lambda p: p[:, 1] - .94, lambda p: p[:, 1] - .10 - .1 * np.abs(p[:, 0] - .5)], lambda c, l: np.where(l[:, 2] | ~l[:, 3], 1, np.where(~l[:, 0], 0, np.where(l[:, 1], 1, 2)))); u, c = uv[:, 0], uv[:, 1]; sk = lambda P: skin(P, weights(P), q); res = []
    for s in (-1, 1):
        l = np.linspace(.055, .785, 60); r = np.interp(l, [0, .1, .25, .43, .56, .70, .80], [.096, .095, .082, .066, .066, .053, .046]); R = HP + l[:, None] * D0; an = np.interp(l, [0, .2, .8], [40, 48, 60]) * rad; R = R + np.stack([-np.cos(an) * r, 0 * r, s * np.sin(an) * r], 1); R[:, 1] -= .0; R = on_body(R); L = R * M; n = 60; w = np.linspace(-1, 1, n)[:, None]; top = on_body(np.where(w > 0, R[0], L[0]) * np.abs(w) + (1 - np.abs(w)) * np.array([0, .832, s * .045])); res.append((L, R, top))
    E0, E1 = .5 * (sk(res[0][0])[-1] + sk(res[1][0])[-1]), .5 * (sk(res[0][1])[-1] + sk(res[1][1])[-1]); o = []
    for s, (L, R, top) in zip((-1, 1), res):
        a, b, T = sk(L), sk(R), sk(top); Pl, Pr, Pt = lerp_line(a, c), lerp_line(b, c), lerp_line(T, u); P = Pl + (Pr - Pl) * u[:, None]; P = P + (Pt - (T[0] + (T[-1] - T[0]) * u[:, None])) * ((1 - c) ** 2)[:, None]; P[:, 2] += s * .045 * np.sin(np.pi * np.clip(c, 0, 1) ** .6) * np.sin(np.pi * u) ** .5; g = c ** 3; P = P + np.array([0, 1., 0]) * (.07 * np.sin(np.pi * u) * g)[:, None]; mid = E0 + (E1 - E0) * u[:, None]; P[:, 2] += (mid[:, 2] - P[:, 2]) * c ** 4 * np.sin(np.pi * u) ** .3
        rest = np.where((c < 1e-9)[:, None], lerp_line(top, u), np.where((u < .5)[:, None], lerp_line(L, c), lerp_line(R, c))); o.append((P, rest))
    return uv, t, k, o

def bind(v, t, P):  # where points lie on a mesh: triangle, shares of its corners
    c = v[t]; _, k = cKDTree(c.mean(1)).query(P, 16); best = np.full(len(P), 1e9); T = np.zeros(len(P), int); B = np.zeros((len(P), 3))
    for j in range(k.shape[1]):
        a, b, d = c[k[:, j]].transpose(1, 0, 2); e0, e1, w = b - a, d - a, P - a; d00, d01, d11, d20, d21 = (e0 * e0).sum(1), (e0 * e1).sum(1), (e1 * e1).sum(1), (w * e0).sum(1), (w * e1).sum(1); de = np.maximum(d00 * d11 - d01 ** 2, 1e-18); y = (d11 * d20 - d01 * d21) / de; z = (d00 * d21 - d01 * d20) / de; u = np.clip(np.stack([1 - y - z, y, z], 1), 0, None); u /= u.sum(1, keepdims=True); q = (np.stack([a, b, d], 1) * u[..., None]).sum(1); r = np.linalg.norm(q - P, axis=1); m = r < best; best[m] = r[m]; T[m] = k[m, j]; B[m] = u[m]
    return t[T], B

def fold_field(v):  # standing folds of the shoulders and the upper back: run out from the armpits and the straps
    ax = np.abs(v[:, 0]); d = np.stack([ax - .175, v[:, 1] - 1.335], 1); r = np.linalg.norm(d, axis=1); a = np.arctan2(d[:, 1], d[:, 0]); sg = np.sign(v[:, 0]) * 3 + np.sign(v[:, 2]) * 7; n = noise(np.stack([a * 4.2 + 2.2 * r, r * 7 + sg, sg], 1), 41); f = np.exp(-(n / .16) ** 2); w = ss(.02, .06, r) * ss(.27, .12, r) * ss(1.24, 1.33, v[:, 1]); n2 = noise(np.stack([v[:, 1] * 30 + v[:, 0] * 12, v[:, 0] * 7, sg], 1), 43); g = np.exp(-(n2 / .16) ** 2) * ss(1.37, 1.42, v[:, 1]) * ss(1.50, 1.47, v[:, 1]) * ss(.16, .10, ax); return .0050 * f * w + .0034 * g
