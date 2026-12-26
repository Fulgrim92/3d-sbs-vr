"""People of the flight: skeleton, skinning, distance-field bodies, mesh cutting, ribbons and tubes. Rest shape: arms straight out to the sides (T), legs 10 degrees apart, x right, y up (0 = sole), z front."""
import numpy as np, os
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
S = '/tmp/claude-0/s/584410812072/scratchpad'; TMP = S + '/flight/men/'; OUT = S + '/flight/out/'
rad = np.pi / 180
def ss(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def lin(a, b, x): return np.clip((x - a) / (b - a), 0, 1)
def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def rot(w):  # rotation vector -> matrix
    a = np.linalg.norm(w); 
    if a < 1e-9: return np.eye(3)
    k = np.asarray(w) / a; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def unrot(R):
    c = np.clip((np.trace(R) - 1) / 2, -1, 1); a = np.arccos(c); v = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]); s = np.linalg.norm(v)
    return v / s * a if s > 1e-9 else np.zeros(3)
def turn(P, J, w, f):  # turns points about J by the share f of the rotation vector w
    a = np.linalg.norm(w)
    if a < 1e-7: return P
    k = np.asarray(w) / a; d = P - J; t = (a * f)[:, None]; c, s = np.cos(t), np.sin(t); return J + d * c + np.cross(k, d) * s + k * (d @ k)[:, None] * (1 - c)
# ---- skeleton (right side; the left one is its mirror image)
WA, CH, NK = np.array([0, 1.06, -.02]), np.array([0, 1.24, -.03]), np.array([0, 1.50, -.03])
CL, SH, EL, WR = np.array([.03, 1.44, 0]), np.array([.185, 1.42, -.01]), np.array([.47, 1.42, -.01]), np.array([.725, 1.42, -.01])
HP = np.array([.095, .92, 0]); D0 = np.array([np.sin(10 * rad), -np.cos(10 * rad), 0]); KN = HP + .43 * D0; AN = HP + .84 * D0; TH, SN = .43, .41; KA = np.array([-D0[1], D0[0], 0])
EYE0, EYE1 = np.array([0, 1.671, .235]), np.array([0, 1.605, -.25])  # eyes: upright, and with the head laid back in flight
M = np.array([-1., 1, 1]); Mw = np.array([1., -1, -1])
# fingers: base, direction, lengths, radii (right hand, palm to +z, thumb up)
def _d(y, z=0.): return nrm(np.array([1., y, z]))
FI = [(np.array([.818, 1.452, -.012]), _d(.10), (.036, .024, .022), .0112), (np.array([.823, 1.430, -.013]), _d(.02), (.040, .027, .023), .0115), (np.array([.819, 1.408, -.012]), _d(-.06), (.037, .025, .022), .0110), (np.array([.810, 1.387, -.008]), _d(-.15), (.029, .019, .020), .0100), (np.array([.752, 1.450, .006]), nrm(np.array([.72, .62, .30])), (.038, .032, .028), .0132)]
CA = nrm(np.array([.55, -.45, -.70]))  # axis about which the thumb closes
def weights(P):
    P = np.asarray(P, float); ax = np.abs(P[:, 0]); y, z = P[:, 1], P[:, 2]; W = dict(side=np.where(P[:, 0] >= 0, 0, 1)); Q = P * np.where(P[:, :1] >= 0, 1, -1) ** np.array([1, 0, 0])
    W['clav'] = ss(.03, .16, ax) * ss(1.2, 1.40, y + .3 * np.maximum(ax - .2, 0)); W['sh'] = ss(.12, .235, ax + .6 * np.minimum(0, y - 1.37)); W['ut'] = lin(.2, .44, ax) * (W['sh'] > 0); W['el'] = ss(.415, .525, ax); W['ft'] = lin(.5, .71, ax); W['wr'] = ss(.700, .750, ax)
    W['waist'] = ss(.98, 1.16, y); W['chest'] = ss(1.15, 1.33, y); W['head'] = ss(1.49, 1.56, y) * (ax < .16); W['head2'] = ss(1.545, 1.60, y) * (ax < .16)
    l = (Q - HP) @ D0; W['hip'] = ss(-.06, .07, .85 + .85 * np.minimum(ax, .2) - y) * ss(0, .035, ax); W['kn'] = ss(.355, .505, l) * W['hip']; W['an'] = ss(.80, .865, l) * W['hip']; W['fi'] = None; W['P'] = P; return W
def finger_weights(W, P, extra=0):
    Q = P * np.where(P[:, :1] >= 0, 1, -1) ** np.array([1, 0, 0]); D = []; A = []
    for b, d, L, r in FI: s = np.clip((Q - b) @ d, 0, sum(L)); D.append(np.linalg.norm(Q - b - s[:, None] * d, axis=1)); A.append((Q - b) @ d)
    D, A = np.array(D), np.array(A); k = D.argmin(0); W['fi'] = [(np.where(k == j, 1., 0) * (ss(-.012, .008, A[j]) if j < 4 else ss(-.006, .014, A[j])), np.where(k == j, ss(-.007, .007, A[j] - FI[j][2][0]), 0), np.where(k == j, ss(-.006, .006, A[j] - FI[j][2][0] - FI[j][2][1]), 0)) for j in range(5)]
    return W
def mir(P, w, s): return (P * M, np.asarray(w) * Mw) if s else (P, np.asarray(w))
def skin(P, W, q):
    """q: root R (3x3) and either eye=1 (origin between the eyes) or org (rest point that lies at pos); arms[2], legs[2] as dictionaries of joint turns"""
    P = np.array(P, float)
    for s in (0, 1):
        i = np.flatnonzero((W['side'] == s) & (W['clav'] + W['sh'] > 0))
        if len(i):
            a = q['arm'][s]; X = P[i]; g = lambda n: W[n][i]
            if W['fi'] is not None:
                for j, (b, d, L, r) in enumerate(FI):
                    f = W['fi'][j]; c = a['curl'][j]
                    for m in (2, 1, 0): J = b + d * sum(L[:m]); w = ((np.array([0, -1., 0]) * c[m]) if j < 4 else CA * -c[m]); J, w = mir(J, w, s); X = turn(X, J, w, f[m][i])
            for n, J, w in (('wr', WR, a['wr']), ('ft', EL, [a['ft'], 0, 0]), ('el', EL, [0, -a['el'], 0]), ('ut', SH, [a['ut'], 0, 0]), ('sh', SH, a['sh']), ('clav', CL, a['clav'])): J, w = mir(J, w, s); X = turn(X, J, w, g(n))
            P[i] = X
        i = np.flatnonzero((W['side'] == s) & (W['hip'] > 0))
        if len(i):
            a = q['leg'][s]; X = P[i]
            for n, J, w in (('an', AN, a['an']), ('kn', KN, KA * a['kn']), ('hip', HP, a['hip'])): J, w = mir(J, w, s); X = turn(X, J, w, W[n][i])
            P[i] = X
    P = turn(P, np.array([0, 1.655, -.02]), q.get('head2', [0, 0, 0]), W['head2']) if 'head2' in q else P; P = turn(P, NK, q.get('head', [0, 0, 0]), W['head']); P = turn(P, CH, q['chest'], W['chest']); P = turn(P, WA, q['waist'], W['waist']); return (P - origin(q)) @ q['R'].T + q['pos']
def upper(q, X):  # a point fixed to the chest
    X = CH + rot(q['chest']) @ (X - CH); return WA + rot(q['waist']) @ (X - WA)
def origin(q): return upper(q, EYE0 + (EYE1 - EYE0) * q['ext'] + np.array([0, .30, 0]) * q['ext'] * (1 - q['ext'])) if q.get('eye', 1) else (upper(q, q['org']) if q['org'][1] > 1.05 else np.array(q['org']))
def frame(a, b):  # columns: a, the part of b square to a, a x b
    a = nrm(np.asarray(a, float)); b = nrm(b - a * (a @ b)); return np.stack([a, b, np.cross(a, b)], 1)
def base(q): return q['R'] @ rot(q['waist']) @ rot(q['chest'])
def swing_twist(R):  # R = swing * turn about x
    d = R[:, 0]; ax = np.cross([1., 0, 0], d); s = np.linalg.norm(ax); an = np.arctan2(s, d[0]); w = ax / s * an if s > 1e-9 else np.zeros(3); return w, unrot(rot(w).T @ R)[0]
def ik_arm(q, s, wrist, pole, hdir=None, palm=None, clav=(0, 0, 0)):
    """joint turns so that the wrist lies at `wrist` (world), the elbow points to `pole` (direction), the hand to hdir with the palm to `palm`"""
    m = M if s else np.ones(3); B = base(q); o = lambda X: q['R'] @ (upper(q, X) - origin(q)) + q['pos']; loc = lambda v: (B.T @ np.asarray(v, float)) * m; Rc = rot(clav); shw = CL + Rc @ (SH - CL); tw = CH + loc(np.asarray(wrist) - o(CH)); d = tw - shw; A, L = EL[0] - SH[0], WR[0] - EL[0]
    r = np.clip(np.linalg.norm(d), .1, A + L - 1e-4); d = nrm(d); ca = (A * A + r * r - L * L) / (2 * A * r); p = loc(pole); p = nrm(p - d * (d @ p)); u = d * ca + p * np.sqrt(max(0, 1 - ca * ca)); el = np.pi - np.arccos(np.clip((A * A + L * L - r * r) / (2 * A * L), -1, 1)); fl = -p if el > 1e-3 else -p
    F = frame(u, fl); Ru = Rc.T @ np.stack([F[:, 0], np.cross(F[:, 1], F[:, 0]), F[:, 1]], 1); sw, tw_ = swing_twist(Ru); out = dict(clav=np.array(clav, float), sh=sw, ut=tw_, el=el, ft=0., wr=np.zeros(3))
    if hdir is not None:
        G = Rc @ Ru @ rot([0, -el, 0]); h, pa = nrm(loc(hdir)), loc(palm); F = frame(h, pa); H = np.stack([F[:, 0], np.cross(F[:, 1], F[:, 0]), F[:, 1]], 1); R = G.T @ H; w, t = swing_twist(R); a = np.linalg.norm(w); w = w * min(1, 1.2 / max(a, 1e-9)); out['ft'] = t; out['wr'] = rot([t, 0, 0]).T @ w
    return out
def ik_leg(q, s, ankle, foot, front):  # foot = 3x3 turn of the foot in the world (right foot, mirrored for the left), front = direction of the knee
    m = M if s else np.ones(3); MM = np.diag(m); R = MM @ q['R'].T @ MM; loc = lambda v: (q['R'].T @ np.asarray(v, float)) * m; h = HP; d = loc(np.asarray(ankle) - q['pos']) + origin(q) * m - h; r = np.clip(np.linalg.norm(d), .3, TH + SN - 1e-4); d = nrm(d); ca = (TH * TH + r * r - SN * SN) / (2 * TH * r); p = loc(front); p = nrm(p - d * (d @ p)); u = d * ca + p * np.sqrt(max(0, 1 - ca * ca)); kn = np.pi - np.arccos(np.clip((TH * TH + SN * SN - r * r) / (2 * TH * SN), -1, 1))
    R1 = frame(u, p) @ frame(D0, np.array([0, 0, 1.])).T; G = R1 @ rot(KA * kn); return dict(hip=unrot(R1), kn=kn, an=unrot(G.T @ (R @ (foot))))
def arm(sh=(0, 0, 0), ut=0, el=0, ft=0, wr=(0, 0, 0), clav=(0, 0, 0), curl=None): return dict(sh=np.array(sh, float), ut=float(ut), el=float(el), ft=float(ft), wr=np.array(wr, float), clav=np.array(clav, float), curl=curls(.25) if curl is None else curl)
def curls(a, thumb=None):  # 0 flat .. 1 fist
    t = a if thumb is None else thumb; return np.array([[1.25 * a, 1.5 * a, .9 * a]] * 4 + [[.75 * t, .75 * t, .95 * t]])
def blend(a, b, u):  # between two dictionaries of numbers
    return {k: a[k] + (b[k] - a[k]) * u for k in a}
# ---- noise
_G = np.random.default_rng(7).random((1 << 16,))
def noise(p, seed=0):
    p = np.asarray(p, float); i = np.floor(p).astype(np.int64); f = p - i; f = f * f * f * (f * (f * 6 - 15) + 10); r = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2]); j = i + o; h = (j[..., 0] * 73856093 ^ j[..., 1] * 19349663 ^ j[..., 2] * 83492791 ^ (seed * 2654435761)) ; h = (h ^ (h >> 13)) * 1274126177; h = (h ^ (h >> 16)) & 65535
        r = r + _G[h] * np.prod(np.where(o, f, 1 - f), axis=-1)
    return r * 2 - 1
def fbm(p, n=4, seed=0): return sum(noise(np.asarray(p) * 2 ** k, seed + k) * .5 ** k for k in range(n))
# ---- distance fields
def cone(p, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float); ab = b - a; w = np.clip((p - a) @ ab / (ab @ ab), 0, 1); return np.linalg.norm(p - a - w[..., None] * ab, axis=-1) - (ra + (rb - ra) * w)
def ell(p, c, r, R=None):
    d = p - np.asarray(c); d = d if R is None else d @ R; r = np.asarray(r, float); k = np.linalg.norm(d / r, axis=-1); return (k - 1) * np.minimum(k, 1) ** 0 * r.min() * .5 + .5 * k * (k - 1) / np.maximum(np.linalg.norm(d / r ** 2, axis=-1), 1e-9)
def box(p, c, h, r, R=None):
    d = p - np.asarray(c); d = d if R is None else d @ R; d = np.abs(d) - (np.asarray(h) - r); return np.linalg.norm(np.maximum(d, 0), axis=-1) + np.minimum(d.max(-1), 0) - r
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def mesh_sdf(f, axes):  # axes: three rising coordinate lists, need not be even
    g = np.stack(np.meshgrid(*axes, indexing='ij'), -1); d = f(g.reshape(-1, 3)).reshape(g.shape[:3]); v, t, _, _ = marching_cubes(d, 0., allow_degenerate=False); v = np.stack([np.interp(v[:, k], np.arange(len(axes[k])), axes[k]) for k in range(3)], 1); t = t[:, ::1].astype(np.int64); return v, t
def smooth_mesh(v, t, f=None, n=3, lam=.5):  # evens out the triangles, stays on the surface f = 0
    e = edges(t); cnt = np.bincount(e.ravel(), minlength=len(v)); bd = boundary(t, len(v))
    for _ in range(n):
        a = np.stack([np.bincount(e[:, 0], v[e[:, 1], k], len(v)) + np.bincount(e[:, 1], v[e[:, 0], k], len(v)) for k in range(3)], 1) / np.maximum(cnt, 1)[:, None]; w = v + (a - v) * lam; w[bd] = v[bd]; v = w
        if f is not None: v = project(v, f, 1, ~bd)
    return v
def grad(f, v, h=1e-3): return np.stack([(f(v + h * np.eye(3)[k]) - f(v - h * np.eye(3)[k])) / (2 * h) for k in range(3)], 1)
def project(v, f, n=3, mask=None):
    for _ in range(n): g = grad(f, v); s = f(v) / np.maximum((g * g).sum(1), .1); s = s if mask is None else s * mask; v = v - g * np.clip(s, -.02, .02)[:, None]
    return v
def edges(t): e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); return np.unique(e, axis=0)
def boundary(t, n): e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); b = np.zeros(n, bool); b[u[c == 1].ravel()] = True; return b
def collapse(v, t, size):  # removes slivers: joins edges shorter than size(v), one pass of independent joins at a time
    for _ in range(14):
        e = edges(t); L = np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1); s = size(v[e].mean(1)); bd = boundary(t, len(v)); ok = (L < s) & ~(bd[e[:, 0]] | bd[e[:, 1]]); e = e[ok][np.argsort((L / s)[ok])]
        if not len(e): break
        A = [[] for _ in range(len(v))]; 
        for a, b in edges(t): A[a].append(b); A[b].append(a)
        used = np.zeros(len(v), bool); m = np.arange(len(v)); k = 0
        for a, b in e:
            if used[a] or used[b]: continue
            na, nb = set(A[a]), set(A[b]); c = na & nb
            if len(c) != 2 or len(na) + len(nb) - 4 > 9: continue
            nb_ = na | nb; used[list(nb_)] = True; m[b] = a; v[a] = (v[a] + v[b]) / 2; k += 1
        t = m[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0])]; u, i = np.unique(t, return_inverse=True); v = v[u]; t = i.reshape(-1, 3)
        if k < 5: break
    return v, t
def cut(v, t, lab, f, only=None):
    """cuts the triangles along f(points) = 0; lab = (nt, k) signs so far; returns v, t, lab with one more column"""
    a = f(v); e = edges(t); L = np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1) + 1e-9; sg = np.abs(a[e[:, 0]] - a[e[:, 1]]) / L; g = np.zeros(len(v)); np.maximum.at(g, e[:, 0], sg); np.maximum.at(g, e[:, 1], sg); near = np.abs(a) < .18 * g * np.median(L)
    if only is not None: near &= (v[:, only] > 1e-6) & (v[:, only] < 1 - 1e-6)
    if near.any(): G = grad(f, v[near]); G = G if only is None else G * np.eye(3)[only]; near[near] = (G * G).sum(1) > .02
    if near.any(): G = G[(G * G).sum(1) > .02]; v = v.copy(); v[near] -= G * (a[near] / np.maximum((G * G).sum(1), 1e-6))[:, None]; a[near] = 0
    a = np.where(np.abs(a) < 1e-9, 0, a); s = np.sign(a); c = e[s[e[:, 0]] * s[e[:, 1]] < 0]; u = a[c[:, 0]] / (a[c[:, 0]] - a[c[:, 1]]); nv = v[c[:, 0]] + (v[c[:, 1]] - v[c[:, 0]]) * u[:, None]; idx = {(int(i), int(j)): len(v) + k for k, (i, j) in enumerate(c)}; T, B, Q = [], [], []
    st = s[t]; plain = ~((st.max(1) > 0) & (st.min(1) < 0)); T.append(t[plain]); Q.append(st[plain].sum(1) > 0); B.append(lab[plain]); nt, nq, nb = [], [], []
    for k in np.flatnonzero(~plain):
        r = t[k]; z = st[k]; poly = []
        for i in range(3):
            a_, b_ = int(r[i]), int(r[(i + 1) % 3]); poly.append((a_, z[i]))
            if z[i] * z[(i + 1) % 3] < 0: poly.append((idx[(min(a_, b_), max(a_, b_))], 0))
        for sg_ in (1, -1):
            p = [i for i, w in poly if w * sg_ >= 0]
            for i in range(1, len(p) - 1): nt.append([p[0], p[i], p[i + 1]]); nq.append(sg_ > 0); nb.append(lab[k])
    if nt: T.append(np.array(nt)); Q.append(np.array(nq)); B.append(np.array(nb).reshape(len(nt), -1))
    return np.concatenate([v, nv]), np.concatenate(T).astype(np.int64), np.concatenate([np.concatenate(B).astype(bool), np.concatenate(Q)[:, None].astype(bool)], 1)
def chains(e):  # joins edges to runs of corners
    A = {}; 
    for a, b in e: A.setdefault(int(a), []).append(int(b)); A.setdefault(int(b), []).append(int(a))
    left = {(min(int(a), int(b)), max(int(a), int(b))) for a, b in e}; out = []
    def walk(s):
        p = [s]
        while True:
            for n in A[p[-1]]:
                k = (min(p[-1], n), max(p[-1], n))
                if k in left: left.discard(k); p.append(n); break
            else: return p
    for s in [k for k in A if len(A[k]) != 2] + list(A):
        while any((min(s, n), max(s, n)) in left for n in A[s]): out.append(walk(s))
    return [p for p in out if len(p) > 3]
def vnormals(p, t):
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); n = np.zeros_like(p)
    for k in range(3):
        for j in range(3): n[:, j] += np.bincount(t[:, k], f[:, j], len(p))
    return nrm(n)
# ---- things swept along a run of points
def sweep_tri(n, m, closed=True, ring=False):  # n points along, m around
    i, j = np.meshgrid(np.arange(n - (0 if ring else 1)), np.arange(m if closed else m - 1), indexing='ij'); a, b = i.ravel(), j.ravel(); a1, b1 = (a + 1) % n, (b + 1) % m; q = lambda x, y: x * m + y; return np.concatenate([np.stack([q(a, b), q(a1, b), q(a1, b1)], 1), np.stack([q(a, b), q(a1, b1), q(a, b1)], 1)])
def sweep(P, N, prof, ring=False):  # prof (m, 2): sideways, up. P (..n, 3)
    if ring: T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    else: T = np.gradient(P, axis=0)
    T = nrm(T); s = nrm(np.cross(N, T)); u = np.cross(T, s); prof = np.asarray(prof, float); prof = prof if prof.ndim == 3 else prof[None]; return (P[:, None] + s[:, None] * prof[..., :1] + u[:, None] * prof[..., 1:]).reshape(-1, 3)
def circ(r, m=6, up=0., ph=0.): a = np.arange(m) / m * 2 * np.pi + ph; return np.stack([r * np.cos(a), r * np.sin(a) + up], 1)
def flat(w, h, m=5):  # section of a strap: rounded flat band, w wide, h thick, lying on 0
    x = np.linspace(-1, 1, m); top = np.stack([x * w / 2, h * (1 - .35 * x ** 4)], 1); return np.concatenate([top, [[w / 2, 0], [-w / 2, 0]]])
def resample(P, step):
    P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(2, int(round(d[-1] / step)) + 1); return np.stack([np.interp(np.linspace(0, d[-1], n), d, P[:, k]) for k in range(P.shape[1])], 1)
def spline(P, step):  # smooth run through points
    from scipy.interpolate import CubicSpline
    P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1) ** .7)]; return resample(CubicSpline(d, P)(np.linspace(0, d[-1], 400)), step)
def write(name, times, keys, col, idx, loop=0.):
    keys = np.asarray(keys, 'f4'); import mshio; mshio.save_anm(OUT + name + '.tmp', times, keys, col, idx, loop); os.replace(OUT + name + '.tmp', OUT + name); print(name, keys.shape[1], 'corners', len(idx), 'tri', len(keys), 'keys', round(os.path.getsize(OUT + name) / 1e6, 1), 'MB', flush=True)
