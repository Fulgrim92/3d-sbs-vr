"""Boats and the jetty: python life_boats.py [sail1|sail2|jetty|rowboat]"""
import sys, numpy as np
from life_lib import *
D = np.pi / 180
def turn(p, i, n):
    """triangles wound so that their own normal agrees with n (mshio's sense)"""
    import mshio
    g = mshio.normals(p, i); a = p[i]; f = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); s = np.sign(np.nansum(f * g[i[:, 0]])) or 1; f = f * s; w = (f * n[i].sum(1)).sum(1) < 0; i = i.copy(); i[w] = i[w][:, ::-1]; return i
def put(M, p, i, c, m, out=None):
    """a smooth surface; out(p) or a point inside tells which side is the outside"""
    p = np.asarray(p, float)
    if out is not None: n = out(p) if callable(out) else p - np.asarray(out, float); i = turn(p, i, n)
    return M.add(p, i, c, m)
def beam(M, a, b, w, h, col, up=UP, mat=0, n=8, k=3, ch=.006, var=.13, seed=0, w2=None, h2=None, bow=None, grain=1.):
    """a squared timber from a to b, w wide, h high along up, edges broken by ch; the grain runs along it"""
    a, b, col = np.asarray(a, float), np.asarray(b, float), np.asarray(col, float); L = np.linalg.norm(b - a); t = (b - a) / L; s = unit(np.cross(up, t)); u = np.cross(t, s); w2, h2 = w2 or w, h2 or h; ch = min(ch, w * .3, h * .3); x = np.linspace(0, 1, n + 1); W = (w + (w2 - w) * x) / 2; H = (h + (h2 - h) * x) / 2; o = 0 if bow is None else np.asarray(bow(x)); mid = a + t * (x * L)[:, None] + u * np.broadcast_to(o, x.shape)[:, None]
    C = [(-1, 1, 1, 0), (1, 1, 1, 0), (1, 1, 0, 1), (1, -1, 0, 1), (1, -1, 1, 0), (-1, -1, 1, 0), (-1, -1, 0, 1), (-1, 1, 0, 1)]; pt = lambda c: (c[0] * (W - ch * c[2]), c[1] * (H - ch * c[3])); P, N, I, G = [], [], [], []; v = 0
    for e in range(8):
        c0, c1 = pt(C[e]), pt(C[(e + 1) % 8]); kk = k if e in (0, 4) else 1; f = np.linspace(0, 1, kk + 1); X = c0[0][:, None] * (1 - f) + c1[0][:, None] * f; Y = c0[1][:, None] * (1 - f) + c1[1][:, None] * f; q = mid[:, None] + X[..., None] * s + Y[..., None] * u; e2 = np.array([c1[0][0] - c0[0][0], c1[1][0] - c0[1][0]]); nn = unit(np.array([-e2[1], e2[0]])); P.append(q.reshape(-1, 3)); N.append(np.tile(nn[0] * s + nn[1] * u, (q.shape[0] * q.shape[1], 1))); I.append(grid(n + 1, kk + 1) + v); v += q.shape[0] * q.shape[1]; G.append(np.column_stack([np.repeat(x * L, kk + 1), X.ravel(), Y.ravel()]))
    p, nn, i, g = map(np.concatenate, (P, N, I, G)); c = col * (1 - var + 2 * var * (.65 * fbm(g * [2.2, 40 * grain, 40 * grain] + seed * 7.3, seed, 2) + .35 * fbm(g * [9, 90, 90] + seed * 3.1, seed + 9, 2)))[:, None]; M.add(p, turn(p, i, nn), c, mat, n=nn)
    for z, sg in ((0, -1), (-1, 1)):
        q = np.array([mid[z] + pt(c_)[0][z] * s + pt(c_)[1][z] * u for c_ in C]); i = np.array([[0, j, j + 1] for j in range(1, 7)]); nn = np.tile(t * sg, (8, 1)); M.add(q, turn(q, i, nn), col * .72, mat, n=nn)
def rope(M, P, r, col, mat=0, sides=6): p, i = tube(np.asarray(P, float), r, sides); M.add(p, i, col, mat)
def bez(a, b, sag, n=10): x = np.linspace(0, 1, n)[:, None]; return np.asarray(a, float) * (1 - x) + np.asarray(b, float) * x - UP * (4 * sag * x * (1 - x))
def elbow(a, b, l1, l2, hint):
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; r = min(np.linalg.norm(d), .995 * (l1 + l2)); t = unit(d); b = a + t * r; x = (l1 ** 2 - l2 ** 2 + r * r) / (2 * r); h = np.sqrt(max(l1 ** 2 - x * x, 0)); q = np.asarray(hint, float); q = unit(q - t * (q @ t)); return a + t * x + q * h, b
def person(M, at, yaw, hands, lean=(0, 0), top=(178, 44, 36), legs=(44, 50, 66), hat=(226, 222, 210), hair=(74, 54, 38), h=.0145, vest=None, feet=-.40, seed=0):
    """someone sitting at 'at' (the seat under the hips), looking along yaw; hands: two points in boat space"""
    Y = rot((0, 1, 0), yaw); at = np.asarray(at, float); inv = lambda q: (np.asarray(q, float) - at) @ Y; lx, lz = lean; T = lambda x, y, z: np.array([x + lx * y, y, z + lz * y]); G = []; skin = np.array([196, 148, 120.]); cl = [np.array(c, float) for c in (top, legs, hat, hair)]; shoe = np.array([228, 226, 220.])
    def a(k, p, r, q, s, flat=1.): G.append((k, np.asarray(p, float), r, np.asarray(q, float), s, flat))
    a(1, (0, .095, -.02), .128, T(0, .20, -.01), .128, .80); a(0, T(0, .20, -.01), .130, T(0, .44, .0), .138, .76); a(0, T(-.125, .505, -.01), .056, T(.125, .505, -.01), .056); a(2, T(0, .52, 0), .056, T(0, .63, .015), .052)
    a(2, T(0, .725, .020), .083, T(0, .690, .055), .062); a(4, T(0, .760, -.012), .088, T(0, .715, -.022), .080); a(2, T(0, .712, .108), .014, T(0, .694, .122), .013)
    for sg, hd in zip((-1, 1), hands):
        sh = T(sg * .180, .505, -.01); e, w = elbow(sh, inv(hd), .285, .265, (sg * .7, -.8, -.4)); a(0, sh, .049, e, .043); a(0, e, .045, e + (w - e) * .55, .038); a(2, e + (w - e) * .5, .034, w, .026); a(2, w, .033, w + unit(w - e) * .045, .028)
        kn = np.array([sg * .125, .115, .425 - .02 * sg]); an = np.array([sg * .120, feet + .10, .40 + .05 * sg]); a(1, (sg * .085, .085, .02), .090, kn, .062); a(1, kn, .062, an, .047); a(3, an + [0, -.045, -.02], .044, an + [sg * .015, -.060, .135], .036)
    def dist(p):
        out = []
        for k, u, r, v, s, f in G: x = p - u; w = v - u; t = np.clip(x @ w / max(w @ w, 1e-9), 0, 1); d = x - t[:, None] * w; d[:, 2] /= f if f < 1 else 1; out.append((np.linalg.norm(d, axis=1) - (r + (s - r) * t)) * (f if f < 1 else 1))
        return np.array(out)
    def field(p): d = dist(p); k = 75.; return -np.log(np.exp(-k * d).sum(0)) / k + .006 * (fbm(p * 13 + seed, seed, 2) - .5) * (p[:, 1] < .5)
    P = np.array([g[1] for g in G] + [g[3] for g in G]); p, i = flesh(field, (P.min(0) - .16, P.max(0) + .16), h); d = dist(p); kd = np.array([g[0] for g in G]); w = np.exp(-(d - d.min(0)) / .0016); C = np.array([cl[0], cl[1], skin, shoe, cl[3]]); c = (w.T @ C[kd]) / w.sum(0)[:, None]; c *= (.80 + .34 * fbm(p * 9, seed + 2, 2))[:, None]; m = np.where(np.isin(kd[d.argmin(0)], (0, 1)), 3, 0); face = np.linalg.norm(np.column_stack([np.abs(p[:, 0] - lx * .72) - .031, p[:, 1] - .728, p[:, 2] - .095 - lz * .72]), axis=1); c = mix(c, np.array([46, 34, 28.]), sm(.018, .009, face)[:, None])
    g = lambda q: q @ Y.T + at; n0 = field(p + 1e-3 * np.array([1., 0, 0])) - field(p - 1e-3 * np.array([1., 0, 0])); n1 = field(p + 1e-3 * UP) - field(p - 1e-3 * UP); n2 = field(p + [0, 0, 1e-3]) - field(p - [0, 0, 1e-3]); nn = unit(np.column_stack([n0, n1, n2])); M.add(g(p), turn(p, i, nn), c, m, n=nn @ Y.T)
    if vest is not None: # buoyancy vest: the trunk once more, a little thicker
        vf = lambda q: np.maximum(np.maximum(dist(q)[1:3].min(0) - .026, .20 - q[:, 1]), q[:, 1] - .555 + .4 * np.abs(q[:, 0] - lx * .5)); p, i = flesh(vf, (P.min(0) - .2, P.max(0) + .2), h * 1.2); c0 = T(0, .38, 0); nn = unit((p - c0) * [1, .3, 1]); M.add(g(p), turn(p, i, nn), np.array(vest) * (.85 + .25 * fbm(p * 14, 4, 2))[:, None] * np.where(np.abs(((p[:, 1] - .2) / .09) % 1 - .5) > .44, .7, 1)[:, None], 3)
    a_ = np.linspace(0, 2 * np.pi, 25)[:-1]; hc = T(0, .765, .006); rows = [hc + np.column_stack([np.sin(a_) * r, np.full(24, y), np.cos(a_) * r * 1.12]) for y, r in ((-.012, .1015), (.015, .1005), (.050, .090), (.078, .062), (.092, .024), (.094, .002))]; p = np.concatenate(rows); put(M, g(p), grid(6, 24, True), cl[2] * (.9 + .1 * np.repeat(np.arange(6) / 5, 24))[:, None], 3, g(hc))
    if vest is None: q = np.concatenate([hc + np.column_stack([np.sin(a_) * r, y - .02 * np.cos(2 * a_), np.cos(a_) * r * 1.1]) for r, y in ((.099, -.004), (.150, -.018), (.172, -.026))]); M.add(g(q), grid(3, 24, True), cl[2] * .97, 3)
    else: b_ = np.linspace(-1.1, 1.1, 13); q = np.concatenate([hc + np.column_stack([np.sin(b_) * .1, np.full(13, -.008) - e * .16, np.cos(b_) * (.112 + e)]) for e in (0, .035, .062)]); M.add(g(q), grid(3, 13), cl[2] * .85, 3)
class Hull:
    """stations t 0 stern .. 1 bow; girth v 0 sheer .. 1 keel"""
    def __init__(s, L, B, sheer, keel, tr, mid=.42, full=(.62, 1.15), bowfull=(1.15, 1.05), rake=.5, srake=0., pw=2.1): s.L, s.B, s.sh, s.ke, s.tr, s.mid, s.fu, s.bf, s.rk, s.sr, s.pw = L, B, sheer, keel, tr, mid, full, bowfull, rake, srake, pw
    def b(s, t): t = np.asarray(t, float); f = np.clip((t - s.mid) / (1 - s.mid), 0, 1); a = np.clip((s.mid - t) / s.mid, 0, 1); return s.B / 2 * np.where(t > s.mid, (1 - f ** s.pw) ** .92, 1 - (1 - s.tr) * a ** 2) + .012
    def y(s, t): return np.interp(t, np.linspace(0, 1, len(s.sh)), s.sh) if len(s.sh) != 3 else s.sh[1] + (np.asarray(t) < .4) * (s.sh[0] - s.sh[1]) * ((.4 - t) / .4) ** 2 + (np.asarray(t) >= .4) * (s.sh[2] - s.sh[1]) * ((t - .4) / .6) ** 2
    def k(s, t): from scipy.interpolate import PchipInterpolator as Q; return Q(np.linspace(0, 1, len(s.ke)), s.ke)(t)
    def z(s, t): return (np.asarray(t, float) - .5) * s.L
    def at(s, t, v, off=0.):
        """points of the starboard side"""
        t, v = np.broadcast_arrays(np.asarray(t, float), np.asarray(v, float)); w = sm(.45, 1, t); e1 = mix(s.fu[0], s.bf[0], w); e2 = mix(s.fu[1], s.bf[1], w); a = v * np.pi / 2; y0 = s.y(t); H = y0 - s.k(t); x = s.b(t) * np.maximum(np.cos(a), 0) ** e1; y = y0 - H * np.sin(a) ** e2; z = s.z(t) + (y - y0) * (s.rk * sm(.55, 1, t) + s.sr * sm(.3, 0, t)); p = np.stack([x, y, z], -1)
        if np.any(off): e = 1e-3; pv = s.at(t, np.clip(v + e, 0, 1)) - s.at(t, np.clip(v - e, 0, 1)); pt = s.at(np.clip(t + e, 0, 1), v) - s.at(np.clip(t - e, 0, 1), v); n = unit(np.cross(pv, pt)); n = n * np.where(n[..., :1] < 0, -1, 1); p = p + n * np.asarray(off)[..., None] if np.ndim(off) else p + n * off
        return p
    def vy(s, t, y): w = sm(.45, 1, t); e2 = mix(s.fu[1], s.bf[1], w); y0 = s.y(t); return np.arcsin(np.clip((y0 - y) / (y0 - s.k(t)), 0, 1) ** (1 / e2)) * 2 / np.pi
    def skin(s, M, col, mat, n=90, m=40, off=0.):
        t = np.linspace(0, 1, n) ** .92; v = np.linspace(0, 1, m); T, V = np.meshgrid(t, v, indexing='ij'); p = s.at(T, V, off).reshape(-1, 3); g = grid(n, m)
        for sg in (1, -1): q = p * [sg, 1, 1]; put(M, q, g, col(p, T.ravel(), V.ravel()), mat, lambda r: np.column_stack([r[:, 0] * 3 + sg * .05, r[:, 1] * .4 - .4, r[:, 2] * 0]) * (1 if off >= 0 else -1))
        if off < 0: return
        e = s.at(0, v); q = np.vstack([e, (e * [-1, 1, 1])[::-1], [[0, (s.y(0) + s.k(0)) / 2, e[:, 2].mean()]]]); j = np.arange(2 * m - 1); i = np.column_stack([j, j + 1, np.full(len(j), 2 * m)]); i = np.vstack([i, [2 * m - 1, 0, 2 * m]]); put(M, q, i, col(q, np.zeros(len(q)), np.full(len(q), .3)), mat, lambda r: np.tile([0, 0, -1.], (len(r), 1)))
    def band(s, M, y0, y1, col, mat, t0=0., t1=1., off=.003, n=90, wl=False):
        t = np.linspace(t0, t1, n); f = (lambda y: s.vy(t, y)) if wl else (lambda y: s.vy(t, s.y(t) - y))
        for sg in (1, -1): p = np.stack([s.at(t, f(y), off) for y in np.linspace(y0, y1, 4)], 1).reshape(-1, 3) * [sg, 1, 1]; put(M, p, grid(n, 4), col, mat, lambda r: np.column_stack([np.full(len(r), float(sg)), 0 * r[:, 1], 0 * r[:, 2]]))
    def rail(s, M, r, col, mat, dy=0., inn=0., t0=0., t1=1., n=60):
        t = np.linspace(t0, t1, n)
        for sg in (1, -1): p = s.at(t, 0.) * [sg, 1, 1] + [0, dy, 0]; p[:, 0] -= sg * inn; q, i = tube(p, r, 8); M.add(q, i, col, mat)
    def deck(s, M, col, mat, hole=None, camber=.05, dy=-.01, n=150, m=41):
        t = np.linspace(0, 1, n); u = np.linspace(-1, 1, m); T, Q = np.meshgrid(t, u, indexing='ij'); x = Q * (s.b(T) - .004); p = np.stack([x, s.y(T) + dy + camber * (1 - Q ** 2) * np.minimum(1, s.b(T) / s.B * 2), s.z(T)], -1).reshape(-1, 3); i = grid(n, m)
        if hole: c = p[i].mean(1); i = i[~((np.abs(c[:, 0]) < hole[0]) & (c[:, 2] > hole[1]) & (c[:, 2] < hole[2]))]
        put(M, p, i, col(p, T.ravel(), Q.ravel()), mat, lambda r: np.tile(UP, (len(r), 1)))
    def top(s, x, z, camber=.05, dy=-.01): t = np.asarray(z) / s.L + .5; b = s.b(t); return s.y(t) + dy + camber * (1 - np.clip(np.abs(x) / b, 0, 1) ** 2) * np.minimum(1, b / s.B * 2)
def cabin(M, H, z0, z1, w0, w1, h, col, roof, mat, win, slope=.16):
    """deck house: rounded outline, sloping sides, windows"""
    n = 72; a = np.arange(n) / n * 2 * np.pi; sx = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .42; sz = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .42; zc, hl = (z0 + z1) / 2, (z1 - z0) / 2
    def ring(f, y, inn): z = zc + sz * (hl - inn * np.where(sz > 0, 2.2, .3)); w = mix(w0, w1, (z - z0) / (z1 - z0)) - inn; x = sx * w; yb = H.top(x * f, z); return np.column_stack([x, yb * (1 - y) + y * (H.top(0, z) + h * (1 - .22 * sm(zc, z1, z))) , z])
    R_ = [ring(1, 0, 0) - UP * .03, ring(1, .5, slope * h * .5), ring(1, .86, slope * h), ring(1, .95, slope * h + .012), ring(1, .99, slope * h + .035)]; top = R_[-1]; cn = np.array([0, top[:, 1].mean(), zc])
    for f in (.8, .6, .4, .2, .01): q = cn + (top - cn) * f; q[:, 1] = top[:, 1] * f + (1 - f) * (H.top(0, q[:, 2]) + h * (1 - .22 * sm(zc, z1, q[:, 2]))) + .045 * (1 - f * f); R_.append(q)
    p = np.concatenate(R_); c = np.concatenate([np.tile(np.array(col, float), (n * 3, 1)), np.tile(np.array(roof, float), (n * (len(R_) - 3), 1))]) * (.94 + .1 * fbm(p * [3, 9, 3], 5, 2))[:, None]; put(M, p, grid(len(R_), n, True), c, mat, (0, H.top(0, zc), zc))
    side = [np.array(r) for r in R_[:3]]
    for sg in (1, -1):
        for za, zb in win:
            q = []
            for f in (.36, .46, .66, .76):
                z = np.linspace(za + .03 * (f in (.36, .76)), zb - .03 * (f in (.36, .76)), 12); r0 = side[1] if f < .5 else side[1]; r = mix(side[0], side[1], f / .5) if f < .5 else mix(side[1], side[2], (f - .5) / .36); k = (r[:, 0] * sg > 0) & (np.abs(sz) < .999); o = np.argsort(r[k][:, 2]); q.append(np.column_stack([np.interp(z, r[k][o][:, 2], r[k][o][:, 0]) + sg * .006, np.interp(z, r[k][o][:, 2], r[k][o][:, 1]), z]))
            put(M, np.concatenate(q), grid(4, 12), [20, 26, 32], 4, lambda r: np.tile([float(sg), .1, 0], (len(r), 1)))
def sail(M, tack, head, clew, cam, twist, col, roach=.0, lee=1, seams=8, nu=22, nv=48, battens=0, seed=0, hollow=0.):
    """a filled sail: luff tack->head, foot tack->clew, pushed to leeward (+x)"""
    tack, head, clew = (np.asarray(q, float) for q in (tack, head, clew)); foot = clew - tack; fd = unit(foot * [1, 0, 1]); dy = foot[1]
    def S(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); L = tack + (head - tack) * v[..., None]; c = np.linalg.norm(foot * [1, 0, 1]) * (1 - v) * (1 - .0) + roach * np.sin(np.pi * v ** .85) - hollow * np.sin(np.pi * v) + .05 * v; a = twist * v ** 1.2; d = np.stack([fd[0] * np.cos(a) - fd[2] * np.sin(a) * lee, 0 * a, fd[2] * np.cos(a) + fd[0] * np.sin(a) * lee], -1); nrm = np.stack([-d[..., 2], 0 * a, d[..., 0]], -1); nrm = nrm * np.sign(nrm[..., :1] * lee + 1e-9); f = u ** .72; b = 4 * f * (1 - f) * cam * c * (.35 + .65 * np.sin(np.pi * np.clip(v * .9 + .12, 0, 1)) ** .7); wr = .006 * c * np.sin(u * 9 + v * 40) * np.exp(-((u - .05) / .12) ** 2); return L + d * (u * c)[..., None] + nrm * (b + wr)[..., None] + UP * ((dy * (1 - v) * u))[..., None]
    U, V = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); p = S(U, V).reshape(-1, 3); c = np.array(col, float) * (.955 + .06 * fbm(np.column_stack([U.ravel() * 5, V.ravel() * 9, 0 * U.ravel()]), seed, 2))[:, None]; e = np.minimum(np.minimum(U, 1 - U), V).ravel(); c = c * mix(.93, 1, sm(0, .03, e))[:, None]; put(M, p, grid(nu, nv), c, 3, lambda r: np.tile([1., 0, 0], (len(r), 1)))
    def strip(us, vs, w, k, n=20): # seam or batten on both faces
        x = np.linspace(0, 1, n); u = mix(us[0], us[1], x); v = mix(vs[0], vs[1], x)
        for sg in (1, -1): a = S(u, np.clip(v - w, 0, 1)) + [sg * .004, 0, 0]; b = S(u, np.clip(v + w, 0, 1)) + [sg * .004, 0, 0]; put(M, np.stack([a, b], 1).reshape(-1, 3), grid(n, 2), np.array(col, float) * k, 3, lambda r: np.tile([float(sg), 0, 0], (len(r), 1)))
    ht = np.linalg.norm(head - tack)
    for j in range(1, seams): strip((.0, 1.), (j / seams, j / seams - .035), .012 / ht, .86)
    for j in range(battens): v = (j + 1) / (battens + 1); strip((1 - .42, 1.), (v, v + .012), .022 / ht, .80, 10)
    return S
def rig(M, H, mz, top, r, col, mat, stay, sh, spreader=.62):
    yb = H.top(0, mz); P = np.array([[0, yb - .1, mz], [0, (yb + top) / 2, mz - .02], [0, top, mz - .10]]); x = np.linspace(0, 1, 14); q = np.column_stack([0 * x, mix(P[0, 1], top, x), mz - .10 * x ** 2]); p, i = tube(q, r * (1 - .45 * x ** 2), 12); M.add(p, i, np.array(col, float) * (.92 + .14 * fbm(p * [20, 1.2, 20], 3, 2))[:, None], mat); steel = [150, 152, 156]; ys = yb + (top - yb) * spreader
    for sg in (1, -1): tip = np.array([sg * .52 * H.B / 2.6, ys + .06, mz - .14]); rope(M, [[0, ys, mz - .02], tip], [.022, .014], col, mat); ch = H.at((mz - .12) / H.L + .5, 0.) * [sg, 1, 1]; rope(M, [ch, tip], .0045, steel, 7, 5); rope(M, [tip, [0, top - .15, mz - .09]], .0045, steel, 7, 5); ch2 = H.at((mz - .45) / H.L + .5, 0.) * [sg, 1, 1]; rope(M, [ch2, [0, ys - .05, mz - .02]], .0045, steel, 7, 5)
    rope(M, [stay, sh], .005, steel, 7, 5); rope(M, [[0, H.y(0.) + .02, H.z(0.) + .05], [0, top, mz - .10]], .0045, steel, 7, 5); return q
def well(M, H, w, z0, z1, floor, col, sole, mat, seat):
    """open cockpit: floor, walls, benches"""
    yt = float(H.top(w, (z0 + z1) / 2)) + .02; wall = lambda a, b, n: M.add(np.array([[a[0], floor, a[1]], [b[0], floor, b[1]], [b[0], yt, b[1]], [a[0], yt, a[1]]]), turn(np.array([[a[0], floor, a[1]], [b[0], floor, b[1]], [b[0], yt, b[1]], [a[0], yt, a[1]]]), np.array([[0, 1, 2], [0, 2, 3]]), np.tile(np.array(n, float), (4, 1))), np.array(col)[None] * np.array([.62, .62, 1, 1])[:, None], mat, n=np.array(n, float))
    wall((w, z0), (w, z1), (-1, 0, 0)); wall((-w, z0), (-w, z1), (1, 0, 0)); wall((-w, z0), (w, z0), (0, 0, 1)); wall((-w, z1), (w, z1), (0, 0, -1)); n = 7
    for j in range(n): x = (-1 + (2 * j + 1) / n) * w; beam(M, (x, floor, z0), (x, floor, z1), 2 * w / n - .006, .03, sole, seed=j, n=6, k=2, ch=.003)
    for sg in (1, -1):
        for j in range(4): x = sg * (w - .05 - .095 * j); beam(M, (x, seat, z0), (x, seat, z1), .090, .028, sole, seed=20 + j + 5 * sg, n=6, k=2, ch=.004)
        x = sg * (w - .38); beam(M, (x, (seat + floor) / 2, z0), (x, (seat + floor) / 2, z1), .02, seat - floor - .02, np.array(col) * .8, mat=mat, n=3, k=1)
def heel(deg, trim=.6): R = rot((0, 0, 1), -deg * D) @ rot((1, 0, 0), -trim * D); return lambda p: p @ R.T
def out(M, name, R):
    f = R; M.n = [f(n) for n in M.n]; M.save(name, f)
WHITE, TEAK, MAHO, SPRU = [236, 236, 232], [168, 128, 86], [112, 62, 36], [186, 146, 96]
def sail1():
    M = Mesh(); H = Hull(8.2, 2.75, (.98, .90, 1.18), (.06, -.22, -.40, -.42, -.34, -.18, -.10), .74, rake=.42, srake=-.35); top = 11.4; mz = .75
    H.skin(M, lambda p, t, v: np.where((p[:, 1] < .05)[:, None], np.array([38, 52, 84.]), np.array(WHITE, float)) * (.96 + .05 * fbm(p * [2, 5, 1.5], 1, 2))[:, None], 4, 100, 64); H.band(M, .055, .125, [34, 58, 112], 4, wl=True); H.band(M, .10, .15, [34, 58, 112], 4, t0=.03, t1=.99); H.rail(M, .022, [188, 190, 192], 7, 0, 0)
    c = (.60, -3.35, -1.15); H.deck(M, lambda p, t, u: np.array([226, 226, 220.]) * (.95 + .07 * fbm(p * 7, 3, 2))[:, None], 0, (c[0] + .02, c[1], c[2])); H.rail(M, .020, TEAK, 0, .025, .05, .01, .985); cabin(M, H, -1.15, 2.05, .92, .50, .42, WHITE, [230, 230, 226], 4, [(-.95, -.25), (-.10, .55), (.70, 1.30)])
    well(M, H, c[0], c[1], c[2], .28, [228, 228, 222], TEAK, 0, .72); z = np.linspace(c[1], c[2], 9)
    for sg in (1, -1): beam(M, (sg * .66, H.top(.66, c[1]) + .06, c[1]), (sg * .70, H.top(.7, c[2]) + .10, c[2]), .10, .20, [232, 232, 228], mat=4, ch=.03, var=.03); [rope(M, [[sg * .78, H.top(.78, -2.) + .02, zz], [sg * .78, H.top(.78, -2.) + .09, zz], [sg * .78, H.top(.78, -2.) + .15, zz]], [.052, .040, .048], [176, 178, 182], 7, 14) for zz in (-2.0,)]
    beam(M, (-.66, H.top(0, c[1]) + .03, c[1]), (.66, H.top(0, c[1]) + .03, c[1]), .10, .10, [232, 232, 228], mat=4, ch=.03, var=.03); yc = H.top(0, -1.15) + .2; beam(M, (-.30, yc - .28, -1.165), (.30, yc - .28, -1.165), .03, .52, [104, 60, 34], n=6, k=2); beam(M, (-.34, yc + .235, -1.0), (-.34, yc + .235, -.2), .04, .03, TEAK); beam(M, (.34, yc + .235, -1.0), (.34, yc + .235, -.2), .04, .03, TEAK); beam(M, (0, yc + .245, -1.12), (0, yc + .245, -.45), .62, .035, [218, 220, 218], mat=4, ch=.012, var=.03)
    # hatch, windlass, pulpit, stanchions
    beam(M, (0, H.top(0, 2.5) + .02, 2.25), (0, H.top(0, 2.7) + .02, 2.72), .46, .05, [40, 48, 54], mat=4, ch=.015, var=.05); steel = [190, 192, 196]
    for sg in (1, -1):
        tt = [.03, .17, .31, .45, .59, .73, .86]; tops = []
        for t in tt: b = H.at(t, 0.) * [sg, 1, 1] - [sg * .06, 0, 0]; q = b + UP * .60; rope(M, [b, q], .0125, steel, 7, 8); tops.append(q)
        e = H.at(.985, 0.) * [sg, 1, 1] + [0, .62, 0]; tops.append(e)
        for f in (1., .52): rope(M, [mix(H.at(t, 0.) * [sg, 1, 1] - [sg * .06, 0, 0], q, f) for t, q in zip(tt + [.985], tops)], .0045, [214, 216, 218], 7, 5)
        rope(M, [tops[-2], mix(tops[-2], e, .5) + [sg * .05, .01, 0], e, [0, e[1] + .01, e[2] + .16]], .014, steel, 7, 8); rope(M, [H.at(.95, 0.) * [sg, 1, 1], e], .013, steel, 7, 8)
        a = H.at(.03, 0.) * [sg, 1, 1] - [sg * .06, 0, 0] + UP * .6; rope(M, [a, a * [.9, 1, 1] + [0, 0, -.10], a * [.35, 1, 1] + [0, 0, -.13]], .014, steel, 7, 8)
    rig(M, H, mz, top, .062, [206, 208, 210], 7, [0, H.y(.985) + .06, H.z(.985)], [0, top - .9, mz - .085]); by = H.top(0, mz) + 1.12; sheet = 15 * D; bl = 3.55; be = np.array([np.sin(sheet) * bl, by + .05, mz - .1 - np.cos(sheet) * bl]); rope(M, [[0, by, mz - .08], be], [.055, .045], [206, 208, 210], 7, 12)
    sail(M, (0, by + .12, mz - .10), (0, top - .12, mz - .17), be + [0, .10, .12], .115, 14 * D, [242, 241, 236], roach=.42, seams=9, battens=4, seed=1); fs = np.array([0, H.y(.985) + .22, H.z(.985) - .05]); hd = np.array([0, top - 1.25, mz + .10]); sail(M, fs, hd, (.98, H.y(.5) + .50, mz - .55), .13, 12 * D, [240, 240, 236], seams=9, seed=2, hollow=.10)
    rope(M, [be * [.92, 1, 1] + [0, -.05, .5], [.12, H.top(0, -2.1) + .02, -2.55]], .009, [60, 80, 150], 0, 6); rope(M, bez((.98, H.y(.5) + .50, mz - .55), (.80, H.top(.8, -2.) + .10, -2.0), .04), .008, [200, 60, 50], 0, 6); rope(M, [[0, by, mz - .9], [0, H.top(0, mz) + .5, mz - .1]], .010, [60, 80, 150], 0, 6)
    th = np.array([-.10, .98, -2.62]); beam(M, (0, .86, -3.72), th, .045, .04, SPRU, n=5, k=1, ch=.012); person(M, (-.52, .735, -2.45), 62 * D, (th + [-.02, .03, 0], (.02, 1.02, -2.0)), lean=(.05, -.05), top=(40, 72, 120), legs=(196, 184, 160), hat=(232, 230, 224), vest=(198, 40, 32), feet=-.42)
    for t in (.40, .52): b = H.at(t, 0.) * [-1, 1, 1]; rope(M, [b + [-.09, -.12, 0], b + [-.10, -.17, 0], b + [-.11, -.42, 0], b + [-.10, -.47, 0]], [.02, .085, .085, .02], [44, 60, 108], 0, 12); rope(M, [b + [.03, .3, 0], b + [-.09, -.12, 0]], .006, WHITE, 0, 5)
    out(M, 'sail1.msh', heel(9))
def sail2():
    M = Mesh(); H = Hull(7.6, 2.05, (.72, .58, .92), (.30, .02, -.24, -.36, -.32, -.10, .12), .46, mid=.45, full=(.80, 1.2), bowfull=(1.1, 1.1), rake=1.05, srake=-.9, pw=1.9); top = 9.6; mz = .85
    pl = lambda p, t, v: np.where((p[:, 1] < .03)[:, None], np.array([96, 34, 28.]), np.array([126, 70, 40.]) * (.72 + .5 * fbm(np.column_stack([np.floor(v * 16) * 3.1, p[:, 1] * 45, p[:, 2] * 1.6]), 4, 3))[:, None]) * np.where((v * 16 % 1 < .10) & (p[:, 1] > .03), .72, 1)[:, None]
    H.skin(M, pl, 4, 110, 100); H.band(M, .03, .075, [232, 226, 208], 4, wl=True); H.rail(M, .026, [104, 50, 24], 4, .01, 0)
    c = (.46, -2.25, -.55); H.deck(M, lambda p, t, u: np.array(TEAK, float) * (.80 + .36 * fbm(np.column_stack([np.floor(p[:, 0] / .09) * 5.3, 0 * t, p[:, 2] * 1.5]), 2, 2))[:, None] * np.where((p[:, 0] / .09) % 1 < .24, .62, 1)[:, None], 0, (c[0] + .02, c[1], c[2]), camber=.045, m=125); cabin(M, H, -.55, 1.25, .58, .36, .30, [108, 60, 36], [222, 214, 194], 4, [(-.35, .10), (.30, .75)], slope=.08)
    well(M, H, c[0], c[1], c[2], .20, [130, 66, 32], TEAK, 4, .47)
    for sg in (1, -1): beam(M, (sg * .53, H.top(.53, c[1]) + .05, c[1] - .05), (sg * .56, H.top(.56, c[2]) + .08, c[2]), .035, .17, [108, 60, 36], mat=4, ch=.008); rope(M, [[sg * .66, H.top(.66, -1.4), -1.4], [sg * .66, H.top(.66, -1.4) + .06, -1.4], [sg * .66, H.top(.66, -1.4) + .11, -1.4]], [.042, .030, .038], [186, 146, 72], 7, 12)
    beam(M, (-.55, H.top(0, c[1]) + .04, c[1] - .03), (.55, H.top(0, c[1]) + .04, c[1] - .03), .035, .13, [108, 60, 36], mat=4); yc = H.top(0, -.55); beam(M, (-.24, yc + .02, -.565), (.24, yc + .02, -.565), .025, .40, [88, 48, 28], mat=4, n=5); beam(M, (0, yc + .345, -.52), (0, yc + .345, -.05), .50, .03, [108, 60, 36], mat=4, ch=.008); beam(M, (0, H.top(0, 1.65) + .03, 1.48), (0, H.top(0, 1.65) + .03, 1.84), .36, .06, [108, 60, 36], mat=4)
    rig(M, H, mz, top, .058, SPRU, 4, [0, H.y(.96) + .03, H.z(.96)], [0, top - 1.6, mz - .07]); by = H.top(0, mz) + .82; sheet = 19 * D; bl = 3.35; be = np.array([np.sin(sheet) * bl, by + .02, mz - .08 - np.cos(sheet) * bl]); rope(M, [[0, by, mz - .08], mix(np.array([0, by, mz - .08]), be, .5), be], [.040, .048, .036], SPRU, 4, 12)
    cream = [238, 228, 204]; sail(M, (0, by + .07, mz - .09), (0, top - .12, mz - .16), be + [0, .06, .10], .125, 15 * D, cream, roach=.22, seams=13, battens=4, seed=5); sail(M, (0, H.y(.96) + .16, H.z(.96) - .05), (0, top - 1.95, mz + .08), (.74, H.y(.5) + .46, mz - .22), .135, 13 * D, cream, seams=11, seed=6, hollow=.08)
    rope(M, [be * [.95, 1, 1] + [0, -.04, .2], [.08, H.top(0, -2.55) + .1, -2.55]], .009, [214, 200, 170], 0, 6); rope(M, bez((.74, H.y(.5) + .46, mz - .22), (.66, H.top(.66, -1.4) + .08, -1.4), .03), .008, [214, 200, 170], 0, 6); q = np.linspace(0, 6 * np.pi, 60); rope(M, np.column_stack([.30 + np.cos(q) * (.07 + .012 * q / 3), np.full(60, H.top(.3, 2.1) + .012), 2.05 + np.sin(q) * (.07 + .012 * q / 3)]), .009, [214, 200, 170], 0, 5)
    th = np.array([-.06, .72, -1.95]); beam(M, (0, .66, -2.95), th, .040, .036, [176, 116, 62], mat=4, n=5, k=1, ch=.012); person(M, (-.40, .485, -1.62), 65 * D, (th + [0, .03, 0], (.06, .60, -1.25)), lean=(.05, -.03), top=(232, 230, 224), legs=(52, 60, 84), hat=(212, 186, 138), hair=(150, 140, 130), feet=-.285, seed=3); person(M, (-.40, .485, -.92), 80 * D, ((-.05, .65, -1.06), (-.02, .65, -.74)), lean=(-.02, -.08), top=(186, 74, 66), legs=(206, 198, 180), hat=(226, 214, 186), hair=(96, 58, 34), feet=-.285, seed=5)
    out(M, 'sail2.msh', heel(7))
def rowboat():
    M = Mesh(); H = Hull(4.3, 1.46, (.52, .40, .66), (-.02, -.08, -.11, -.12, -.11, -.09, -.06), .72, mid=.46, full=(.62, 1.12), bowfull=(1.0, 1.05), rake=.30, srake=-.18, pw=2.2); ns = 8; n = 60; t = np.linspace(0, 1, n); grn = [58, 92, 84]; wood = np.array([142, 106, 72.])
    ve = np.linspace(0, .97, ns + 1)
    for j in range(ns): # clinker planks, each lapping over the next lower one
        v = np.linspace(ve[j], min(ve[j + 1] + .018, 1), 5); o = np.linspace(.002, .016, 5); T, V = np.meshgrid(t, v, indexing='ij'); O = np.broadcast_to(o, T.shape); p = H.at(T, V, O); lo = H.at(t, np.full(n, v[-1]), .0)
        for sg in (1, -1): q = p.reshape(-1, 3) * [sg, 1, 1]; c = (np.array([228, 226, 214.]) if j else np.array(grn, float)) * (.84 + .24 * fbm(q * [30, 30, 2.4] + j * 5, j, 2))[:, None] * np.tile(np.linspace(1.0, .93, 5), n)[:, None]; put(M, q, grid(n, 5), c, 0, lambda r: np.column_stack([np.full(len(r), float(sg)), 0 * r[:, 1] - .4, 0 * r[:, 2]])); e = np.stack([p[:, -1], lo], 1).reshape(-1, 3) * [sg, 1, 1]; M.add(e, turn(e, grid(n, 2), np.tile(-UP, (len(e), 1))), [96, 92, 84], 0)
    H.skin(M, lambda p, tt, v: wood * (.62 + .5 * fbm(np.column_stack([np.floor(v * ns) * 4.7, p[:, 1] * 40, p[:, 2] * 2]), 8, 3))[:, None] * (1 - .25 * sm(.3, 1, v))[:, None], 0, 60, 26, off=-.012)
    v = np.linspace(0, 1, 26); e = H.at(0, v); q = np.vstack([e, (e * [-1, 1, 1])[::-1]]); f = lambda q, dz: np.vstack([q + [0, 0, dz], [[0, .2, q[:, 2].mean() + dz]]]); j = np.arange(52); i = np.column_stack([j, (j + 1) % 52, np.full(52, 52)])
    for dz, sg in ((.0, -1.), (.035, 1.)): p = f(q, dz); put(M, p, i, wood * .95 * (.8 + .4 * fbm(p * [2, 40, 1], 3, 2))[:, None], 0, lambda r: np.tile([0, 0, sg], (len(r), 1)))
    for tt in np.linspace(.07, .93, 17): # bent ribs
        for sg in (1, -1): rope(M, H.at(np.full(14, tt), np.linspace(.01, 1, 14), -.020) * [sg, 1, 1], .0125, wood * .82, 0, 6)
    H.rail(M, .024, [118, 78, 48], 4, .004, .006); H.rail(M, .015, [118, 78, 48], 4, -.004, .040, .02, .96); k = H.at(np.linspace(.0, 1, 40), np.ones(40)); rope(M, k + [0, -.012, 0], .022, wood * .7, 0, 6); st = H.at(np.ones(12), np.linspace(0, 1, 12)); rope(M, np.vstack([st[0] + [0, .07, .02], st + [0, 0, .012]]), .026, [120, 72, 38], 0, 8)
    for tt, y, w in ((.17, .25, .26), (.43, .24, .24), (.70, .28, .22)): b = min(float(np.interp(.03 - y, -H.at(np.full(60, q), np.linspace(0, 1, 60))[:, 1], H.at(np.full(60, q), np.linspace(0, 1, 60))[:, 0])) for q in (tt - .035, tt, tt + .035)) - .020; [beam(M, (-b, y, H.z(tt) + o * w / 2), (b, y, H.z(tt) + o * w / 2), w / 2 - .005, .026, [160, 122, 82], n=14, k=4, seed=int(tt * 100 + o)) for o in (-.5, .5)]
    for j in range(6): x = (j - 2.5) * .105; beam(M, (x, .005, H.z(.10)), (x * .8, .005, H.z(.82)), .092, .016, [150, 112, 74], n=12, k=2, seed=40 + j)
    for z in (H.z(.24), H.z(.55), H.z(.76)): beam(M, (-.28, -.008, z), (.28, -.008, z), .05, .02, [130, 94, 60], n=4)
    for sg in (1, -1):
        r = H.at(.54, 0.) * [sg, 1, 1] - [sg * .02, 0, 0]; rope(M, [r + [0, -.03, 0], r + [0, .05, 0]], .011, [120, 122, 124], 7, 8); a = np.linspace(-1.1 * np.pi, .1 * np.pi, 12); rope(M, r + np.column_stack([0 * a, .095 + .045 * np.sin(a), .045 * np.cos(a)]), .009, [120, 122, 124], 7, 6)
        a, b = np.array([sg * .16, .305, H.z(.08)]), np.array([sg * .30, .345, H.z(.72)]); d = unit(b - a); rope(M, [a, a + d * .10, a + d * .14, a + d * 1.4, b], [.017, .017, .023, .023, .018], [190, 146, 92], 0, 10); u = np.linspace(0, 1, 10); W = .068 * sm(-.35, .35, u) * (1 - .25 * sm(.85, 1, u)); C = b + d * (u * .62)[:, None]; sd = unit(np.cross(UP, d)); X = np.array([-1, -.5, 0, .5, 1])
        for f in (1, -1): p = (C[:, None] + (W[:, None] * X)[..., None] * sd + UP * (f * (.006 + .010 * (1 - np.abs(X)) * (1 - .7 * u[:, None])))[..., None]).reshape(-1, 3); put(M, p, grid(10, 5), np.where((np.repeat(u, 5) > .72)[:, None], np.array([228, 226, 214.]), np.array([190, 146, 92.])), 0, lambda r: np.tile(UP * f, (len(r), 1)))
    q = np.linspace(0, 8 * np.pi, 80); rope(M, np.column_stack([np.cos(q) * (.05 + .0035 * q), .025 + .006 * np.sin(q * .37), H.z(.80) + np.sin(q) * (.05 + .0035 * q)]), .008, [206, 194, 164], 0, 5); out(M, 'rowboat.msh', heel(0, 0.))
def jetty():
    M = Mesh(); R = np.random.default_rng(4); W, L, y = 1.75, 12., .62; z = .02; grey = np.array([142, 132, 118.]); j = 0; joist = .11
    while z < L - .10:
        w = R.uniform(.128, .150); g = grey * R.uniform(.80, 1.13) * mix(np.ones(3), np.array([1.05, .99, .90]), R.random()); e = R.normal(0, .010, 2); s = R.normal(0, .003, 3); top = y + R.normal(0, .0016); beam(M, (-W / 2 + e[0], top + s[0], z + w / 2 + s[1]), (W / 2 + e[1], top - s[0], z + w / 2 - s[1]), w, .042, g, n=16, k=5, ch=.005, var=.24, seed=j, bow=lambda x: .004 * R.normal() * np.sin(np.pi * x)); z += w + R.uniform(.008, .014); j += 1
    for x in (-.66, 0, .66): beam(M, (x, y - .021 - joist / 2, .0), (x, y - .021 - joist / 2, L - .06), .075, joist, grey * .66, n=60, k=2, seed=90 + int(x * 10))
    for a in np.linspace(.03, L - .06, 60): # nail heads, rust stained
        for x in (-.66, 0, .66): pass
    zs = [.9, 3.1, 5.3, 7.5, 9.7, 11.55]
    for k, zz in enumerate(zs):
        beam(M, (-.98, y - .021 - joist - .07, zz), (.98, y - .021 - joist - .07, zz), .10, .14, grey * .62, n=10, k=2, seed=120 + k)
        for sg in (1, -1):
            hi = 1.28 if k in (2, 5) else y - .14; Y = np.unique(np.concatenate([np.linspace(-2.6, -.3, 8), np.linspace(-.3, .45, 26), np.linspace(.45, hi, 14)])); x0 = sg * (W / 2 + .125) if k in (2, 5) else sg * .80; lean = R.normal(0, .010, 2); c = np.column_stack([x0 + lean[0] * Y, Y, zz + (.12 if k not in (2, 5) else 0) + lean[1] * Y]); r = .108 * (1 - .02 * Y); p, i = tube(c, r, 20, cap=False); d = p - np.repeat(c, 20, 0); p = p + d * (.10 * (fbm(np.column_stack([d[:, 0] * 22, p[:, 1] * 1.4, d[:, 2] * 22]) + k * 3 + sg, k, 3) - .5))[:, None]; f = fbm(np.column_stack([d[:, 0] * 60, p[:, 1] * 1.8, d[:, 2] * 60]) + k, k + 30, 3); col = grey * .92 * (.62 + .70 * f)[:, None]; h = p[:, 1] + .06 * (fbm(p * 9, 7, 2) - .5); col = mix(col, np.array([74, 66, 54.]) * (.7 + .5 * f)[:, None], sm(.36, .20, h)[:, None]); col = mix(col, np.array([54, 57, 38.]) * (.6 + .7 * f)[:, None], (sm(.17, .06, h))[:, None]); put(M, p, grid(len(Y), 20, True), col, 2, lambda q: q - np.column_stack([x0 + lean[0] * q[:, 1], q[:, 1], c[0, 2] + lean[1] * (q[:, 1] - Y[0])]))
            m = 20; a = np.arange(m) / m * 2 * np.pi; rr = np.array([1, .72, .45, .2, .01]); rt = r[-1] * .985; q = c[-1] + np.concatenate([np.column_stack([np.cos(a) * rt * e, np.full(m, .004 * (1 - e)), np.sin(a) * rt * e]) for e in rr]); M.add(q, turn(q, grid(5, m, True), np.tile(UP, (len(q), 1))), np.array([156, 140, 116.]) * np.repeat([.70, .95, .82, 1.0, .75], m)[:, None] * (.85 + .3 * fbm(q * 50, 3, 2))[:, None], 0, n=UP)
            if k in (2, 5): rope(M, c[[np.argmin(np.abs(Y - v)) for v in (.95, 1.0)]] * [1, 0, 1] + np.array([[0, .93, 0], [0, 1.02, 0]]), .121, [60, 56, 52], 7, 20) if k == 5 else None
    # rope round a post, hanging to the next; ladder at the end; an iron ring; a lantern-less, plain jetty
    px = W / 2 + .125; q = np.linspace(0, 6 * np.pi, 70); rope(M, np.column_stack([px + np.cos(q) * .122, .86 + .0045 * q, zs[2] + np.sin(q) * .122]), .012, [196, 182, 150], 0, 6); rope(M, bez((px + .12, .86, zs[2]), (px + .10, -.25, zs[2] + 1.9), .16, 24), .012, [196, 182, 150], 0, 6)
    for sg in (-.24, .24): rope(M, [[sg, -.9, L + .06], [sg, .60, L + .06], [sg, 1.18, L + .05], [sg, 1.30, L - .02], [sg, 1.30, L - .14], [sg, 1.20, L - .22], [sg, .64, L - .24]], .019, [168, 172, 174], 7, 10)
    for v in (-.70, -.42, -.14, .14, .42): beam(M, (-.24, v, L + .06), (.24, v, L + .06), .075, .025, grey * (.7 if v > .1 else .42), n=4, seed=int(v * 100) + 200)
    beam(M, (-W / 2, y - .09, L - .03), (W / 2, y - .09, L - .03), .045, .17, grey * .8, n=16, k=2, seed=300); out(M, 'jetty.msh', heel(0, 0.))
if __name__ == '__main__':
    for k in (sys.argv[1:] or ['sail1', 'sail2', 'jetty', 'rowboat']): globals()[k]()
