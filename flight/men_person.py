"""Puts a flier together, runs the cloth (men_sim) through a pose track and gives the corners of every key."""
from men_parts import *
import subprocess, mshio
class Part:
    def __init__(s, col, tri): s.col, s.tri = col, np.asarray(tri, np.int64)
class Person:
    def __init__(s, C, me=True, dx=.0125, dleg=.0165, nu=36, nc=30, lnu=36, lnc=32, hs=.0040, fs=.0072, tag=None, stitches=True):
        tag = tag or ('me' if me else 'mate'); s.C, s.me = C, me; P, W, mode, hi, rt, fl, ph, inf, E, TR = [], [], [], [], [], [], [], [], [], []; s.parts = []; s.n = 0; s.free = []
        # suit
        v, t, k = cached('suit_%s_%g' % (tag, dx), lambda: suit_mesh(dx, dleg)); k = polish(t, k)
        if (vnormals(v, t) * grad(body, v)).sum() < 0: t = t[:, ::-1].copy()
        s.suit = (v, t, k); s.cling = []; st = cached('straps', straps); s.st = st; tree = cKDTree(np.concatenate([a[0] for a in st.values()])); d = tree.query(v)[0]; near = np.where(v[:, 1] > 1.29, ss(.046, .078, d), ss(.018, .055, d)); wv = weights(v); loose = .6 + .5 * fbm(v * 5, 2, 11); H = .022 * near * np.clip(loose, .35, 1.1); H = np.where(np.abs(v[:, 0]) > .70, .003, H); H = np.where(v[:, 1] > 1.495, .004, H); H = np.where(v[:, 1] < .20, .006, H); H = H * np.where((np.abs(v[:, 0]) < .14) & (v[:, 2] < 0) & (v[:, 1] > 1.02) & (v[:, 1] < 1.42), .15, 1); s.fold = np.concatenate([fold_field(v)])
        e, L, K = cloth_edges(v, t, .9, .16); dirv = nrm(v[e[:, 1]] - v[e[:, 0]]); alo = np.abs(v[e].mean(1)[:, 0]) > .22; L = L * np.where(alo, 1.03 + .045 * np.abs(dirv[:, 0]), 1.03 + .04 * np.abs(dirv[:, 1]) + .035 * (v[e].mean(1)[:, 1] > 1.34)); E.append((e, L, K)); s.add(P, W, mode, hi, rt, fl, ph, inf, v, 2, H, .006 + .7 * H, 0, v[:, 0] * 3 + v[:, 1] * 4, .22); TR.append(t)
        i, c, T = split(t, k); base = np.stack([C.main, C.dark, C.light, C.dark * 1.2 + 15])[c]; seam = np.zeros(len(v)); seam[np.unique(border(t, k))] = 1; col = shade(base, v[i], .06) * (1 - .10 * seam[i])[:, None]; s.cloth = [(i, rgbm(col, 3), T)]; s.tubes = []
        for p in chains(border(t, k)):
            if len(p) > 12: s.tubes.append((np.array(p), .0021, C.light))
        # wings
        rel = [np.full(len(v), 1e9)]; F = flight_pose(); arm_w = cached('wing_%s_%d_%d' % (tag, nu, nc), lambda: wing(nu, nc)); leg_w = cached('lwing_%s_%d_%d' % (tag, lnu, lnc), lambda: legwing(lnu, lnc)); s.wingidx = []
        for sd in (0, 1, 2):
            uv, t, k = (arm_w if sd < 2 else leg_w)[:3]; sk = (arm_w if sd < 2 else leg_w)[3]; u, c = uv[:, 0], uv[:, 1]; m = M if sd == 1 else np.ones(3); n = len(uv); o = s.n
            a = np.concatenate([sk[0][0], sk[1][0]]) * m; r = np.concatenate([sk[0][1], sk[1][1]]) * m; U, Cc = np.r_[u, u], np.r_[c, c]; seamv = np.zeros(n); seamv[np.unique(border(t, k))] = 1
            pin = (Cc < 1e-9) | ((U < 1e-9)) | ((U > 1 - 1e-9) if sd == 2 else False); md = np.where(pin, 1, 0)
            if sd < 2: tp = (U > 1 - 1e-9) & (Cc > 1 - 1e-9); md[tp] = 1; r[tp] = arm_w[4] * m
            tt = [t.copy(), t.copy()]
            for h in (0, 1):
                nz = np.cross(a[h * n + tt[h][:, 1]] - a[h * n + tt[h][:, 0]], a[h * n + tt[h][:, 2]] - a[h * n + tt[h][:, 0]])[:, 2].sum()
                if (nz > 0) == (h == 0): tt[h] = tt[h][:, ::-1].copy()
            # weld the trailing edge: both skins share those corners through stiff zero links
            nc_ = CELLS if sd < 2 else LCELLS; rib = np.abs(u * nc_ - np.round(u * nc_)) < 1e-6; te = np.flatnonzero(c > 1 - 1e-9); dz = np.linalg.norm(a[:n] - a[n:], axis=1); rb = np.flatnonzero(rib & (c < 1 - 1e-9)); tipw = np.flatnonzero((u > 1 - 1e-9) & (c > .12)) if sd < 2 else np.zeros(0, int); cd = dict(((round(u[j], 6), round(c[j], 6)), j) for j in rb); dia = []
            cs = np.round(np.linspace(0, 1, (nc if sd < 2 else lnc) + 1), 6)
            for j in rb:
                g = np.searchsorted(cs, c[j] - 1e-6)
                if g < len(cs) and abs(cs[g] - c[j]) < 1e-5 and g + 2 < len(cs):
                    z = cd.get((round(u[j], 6), cs[g + 2]))
                    if z is not None: dia += [(j, z + n), (j + n, z)]
            dia = np.array(dia, int).reshape(-1, 2); ln = lambda p: np.linalg.norm(a[p[:, 0]] - a[p[:, 1]], axis=1); lk = np.stack([te, te + n], 1); rk = np.stack([rb, rb + n], 1); tk = np.stack([tipw, tipw + n], 1)
            for h in (0, 1):
                e, L, K = cloth_edges(a[h * n:h * n + n], tt[h], .8, .10); g = np.abs(uv[e[:, 1]] - uv[e[:, 0]]); um = u[e].mean(1) * nc_; puff = np.sin(np.pi * (um % 1)); span = g[:, 0] / np.maximum(g.sum(1), 1e-9); ch = c[e].mean(1); f = 1 + span * (.075 if sd < 2 else .07) * (1 - .8 * ss(.8, 1, ch)) + (1 - span) * (-.012 + .032 * puff); E.append((e + o + h * n, L * f, K))
            for p, L, K in ((lk, np.zeros(len(lk)), 1.), (rk, np.maximum(dz[rb], .004), .9), (dia, ln(dia) if len(dia) else np.zeros(0), .6), (tk, np.full(len(tk), .004), 1.)): E.append((p + o, L, np.full(len(p), K)))
            flut = (.12 + .88 * ss(.45, 1, Cc)) * (.35 + .65 * np.sin(np.pi * ((U * nc_) % 1))); s.add(P, W, md_ := mode, hi, rt, fl, ph, inf, a, md, 0, 0, flut, Cc * 2.2 + U * 1.3 + sd * .37, 1., rest=r); TR += [tt[0] + o, tt[1] + o + n]; rr = np.full(2 * n, 1e9)
            if sd < 2: rr[(Cc < 1e-9) & (U > .16)] = -1; rr[tp] = -1; rr[(Cc < 1e-9) & (U <= .16)] = 1e9
            rel.append(rr); s.wingidx.append((o, n, uv, tt[0], k))
            for h in (0, 1):
                i, cl, T = split(tt[h], k); q = a[h * n:h * n + n][i]; col = shade(np.stack([C.main, C.dark, C.light])[cl], q + sd, .06) * (1 - .12 * seamv[i] - .10 * rib[i])[:, None]; s.cloth.append((i + o + h * n, rgbm(col, 3), T))
                for p in chains(border(t, k)): 
                    if len(p) > 10: j = np.array(p); j = j[np.r_[0:len(j) - 1:2, len(j) - 1]] if h == 1 or sd == 2 else j; s.tubes.append((j + o + h * n, .0018, C.light))
                if stitches and h == 0:
                    for g in range(1, nc_): j = np.flatnonzero(np.abs(u - g / nc_) < 1e-6); j = j[np.argsort(c[j])][::1]; s.tubes.append((j[np.r_[0:len(j) - 1:2, len(j) - 1]] + o + h * n, .0012, C.main * .55 + C.dark * .3))
            j = te[np.argsort(u[te])]; s.tubes.append((j + o, .0034, C.light))
            for h in (0, 1): j = np.flatnonzero(c < 1e-9); j = j[np.argsort(u[j])]; s.tubes.append((j + o + h * n, .0040, C.dark))
            if sd < 2: j = np.flatnonzero(u > 1 - 1e-9); j = j[np.argsort(c[j])]; s.tubes.append((j + o, .0036, C.dark))
        s.P = np.concatenate(P); s.mode = np.concatenate(mode).astype('u1'); s.sim = [np.concatenate(x).astype('<f4') for x in (hi, rt, fl, ph)]; s.inf = np.concatenate(inf).astype('<f4'); s.rel = np.concatenate(rel).astype('<f4'); s.rest = np.concatenate(s.free); s.W = weights(s.rest); s.E = [np.concatenate([x[j] for x in E]) for j in range(3)]; s.TR = np.concatenate(TR); s.pt = s.TR
        s.solids(C, hs, fs); s.capsules(); s.finish()
    def add(s, P, W, mode, hi, rt, fl, ph, inf, v, md, h, r, f, p, i, rest=None): n = len(v); o = np.ones(n); P.append(v); mode.append(md * o); hi.append(h * o); rt.append(r * o); fl.append(f * o); ph.append(p * o); inf.append(i * o); s.free.append(v if rest is None else rest); s.n += n
    def capsules(s):
        k = [([.07, .93, 0], [.065, 1.10, 0], .100, .088), ([.065, 1.10, 0], [.07, 1.34, 0], .088, .102), ([0, .93, 0], [0, 1.36, 0], .102, .11)]; k = [(np.array(a) * m, np.array(b) * m, r, q) for a, b, r, q in k for m in (np.ones(3), M)]
        for m in (np.ones(3), M): k += [((HP + D0 * a) * m, (HP + D0 * b) * m, r, q) for a, b, r, q in ((.06, .25, .088, .076), (.25, .42, .076, .061), (.44, .58, .060, .060), (.58, .82, .060, .045))] + [(np.array([a, 1.42, -.01]) * m, np.array([b, 1.42, -.01]) * m, r, q) for a, b, r, q in ((.24, .455, .050, .042), (.485, .60, .043, .042), (.60, .74, .042, .034))]
        s.cap = k; s.ca, s.cb = np.array([c[0] for c in k]), np.array([c[1] for c in k]); s.cw = (weights(s.ca), weights(s.cb)); s.cr = np.array([c[2:] for c in k])
    def rigid(s, P, col, tri, W=None, fing=False, off=None):  # off: name of a fold-away rule
        W = weights(P) if W is None else W; W = finger_weights(W, P) if fing else W; s.sol.append(dict(P=np.asarray(P, float), W=W, col=col, tri=np.asarray(tri, np.int64), off=off))
    def band(s, P, N, prof, col, mat, ring=False, W=None, name=None):  # a strap along a run in rest shape
        P, N = np.asarray(P, float), nrm(np.asarray(N, float)); Q = P + N * .02; m = len(prof) if np.ndim(prof) == 2 else np.shape(prof)[1]; tri = sweep_tri(len(P), m, True, ring); c = np.asarray(col, float); c = np.broadcast_to(c, (len(P), m, 3)) if c.ndim < 3 else c; s.bands.append(dict(P=P, Q=Q, W=weights(P) if W is None else W, W2=weights(P) if W is None else W, prof=np.asarray(prof), ring=ring, col=rgbm(c.reshape(-1, 3), mat), tri=tri, name=name))
    def solids(s, C, hs, fs):
        s.sol, s.bands = [], []; two = ((np.ones(3), 0), (M, 1))
        # gloves
        v, t, lab = cached('hand4%g' % hs, lambda: solid(hand, (ar(.655, .93, hs), ar(1.34, 1.53, hs), ar(-.062, .066, hs)), [lambda p: p[:, 2] - .0035 - .10 * (p[:, 1] - 1.42), lambda p: ell(p, [.812, 1.42, -.030], [.019, .042, .022]), lambda p: p[:, 0] - .722, lambda p: np.minimum(p[:, 0] - .868 + .25 * (p[:, 1] - 1.42), .60), lambda p: smax(np.abs(p[:, 0] - .772) - .030, np.abs(p[:, 1] - 1.418) - .022, .015)], hs * .55)); c_ = v[t].mean(1); back = ~lab[:, 0]; k = np.where(~lab[:, 2], 0, np.where(~back, 1, np.where(~lab[:, 1], 2, np.where(~lab[:, 4], 3, 0)))); tip = lab[:, 3] & (c_[:, 1] < 1.475); k = np.where(tip & back, 0, k); i, c, T = split(t, k); g = vnormals(v, t); wn = .0011 * fbm(v * [150, 60, 60], 2, 31) + .0008 * fbm(v * 95, 2, 32); q = v + g * wn[:, None]
        for j, (b, d, L, r) in enumerate(FI):
            al = (v - b) @ d; di = np.linalg.norm(v - b - al[:, None] * d, axis=1)
            for z in (L[0], L[0] + L[1]): q -= g * (np.where(di < r * 1.35, 1, 0) * (.0013 * np.exp(-((al - z) / .0035) ** 2) - .0007 * np.cos((al - z) / .0085 * 2 * np.pi) * np.exp(-((al - z) / .011) ** 2)))[:, None]
        q -= g * (.0018 * np.exp(-((v[:, 0] - .752) / .006) ** 2))[:, None]; X = q[i] + g[i] * np.array([0, .0007, .0017, .0011])[c][:, None]; cc = shade(np.stack([C.glove, C.glove * 1.7 + 8, C.main * .92, C.glove * .75])[c], v[i], .12, 5, 60) * (1 - .10 * np.isin(i, border(t, k)))[:, None]
        fine = []
        for p in chains(border(t, k)):
            if len(p) > 8: p = np.array(p)[::1]; Y = q[p].copy(); Y[1:-1] = .5 * Y[1:-1] + .25 * (Y[2:] + Y[:-2]); fine.append((Y, g[p], .0010, C.light * .55))
        if s.me:
            for j, (b, d, L, r) in enumerate(FI):
                sd_ = np.cross([0, 0, 1.], d) if j < 4 else np.cross(CA, d); l = sum(L); P_ = np.concatenate([b + sd_ * r * 1.1 + np.outer(np.linspace(.012, l - .012, 16), d), [b + d * (l + .004)], b - sd_ * r * 1.1 + np.outer(np.linspace(l - .012, .012, 16), d)]) - np.array([0, 0, .002]); P_ = project(resample(P_, .0055), hand, 5); fine.append((P_, nrm(grad(hand, P_)), .0008, C.glove * 2.2 + 12))
        FX = [(sweep(a, n, np.array([[-1.1, -.2], [0, 1.0], [1.1, -.2]]) * r), sweep_tri(len(a), 3, False), np.tile(k_, (len(a) * 3, 1))) for a, n, r, k_ in fine]; n_ = np.cumsum([0] + [len(a[0]) for a in FX]); FP, FT_, FC = np.concatenate([a[0] for a in FX]), np.concatenate([a[1] + o for a, o in zip(FX, n_)]), np.concatenate([a[2] for a in FX])
        for m, sd in two: s.rigid(X * m, rgbm(cc, 0), T, fing=True); s.rigid(FP * m, rgbm(FC, 3), FT_, fing=True)
        for m, sd in two:
            a = np.linspace(0, 2 * np.pi, 41)[:-1]; r = .0432; R = np.stack([0 * a + .704, 1.42 + r * np.cos(a), -.01 + r * .96 * np.sin(a)], 1) * m; s.band(R, np.stack([0 * a, np.cos(a), np.sin(a)], 1), flat(.022, .0028), C.dark * .9 + 14, 3, True)
            r = .0475; R = np.stack([0 * a + .6575, 1.42 + r * np.cos(a), -.01 + r * .95 * np.sin(a)], 1) * m; s.band(R, np.stack([0 * a, np.cos(a), np.sin(a)], 1), circ(.0028, 6), C.main, 3, True)
        # boots
        v, t, lab = cached('foot3%g' % fs, lambda: solid(foot, (ar(.17, .345, fs), ar(-.01, .275, fs), ar(-.115, .24, fs)), [lambda p: p[:, 1] - .0275, lambda p: smax(p[:, 1] - .062 - .25 * p[:, 2], -.5 - p[:, 2], .01), lambda p: (p - AN) @ -D0 - .128], fs * .55)); k = np.where(~lab[:, 0], 0, np.where(lab[:, 2], 2, np.where(~lab[:, 1], 1, 3))); i, c, T = split(t, k); cc = shade(np.stack([C.dark * .5 + 8, C.dark * .8 + 22, C.main * .8, C.dark * .9 + 6])[c], v[i], .08, 6, 30); W = weights(v[i]); W['hip'] = W['hip'] * 0 + 1; W['kn'] = W['hip']; W['an'] = 1 - ss(.02, .12, (v[i] - AN) @ -D0)
        for m, sd in two: Wm = dict(W); Wm['side'] = W['side'] * 0 + sd; Wm['P'] = v[i] * m; s.rigid(v[i] * m, rgbm(cc, 0), T, Wm)
        zz = []; f = lambda p: foot(p); ctr = lambda y, z: np.array([AN[0], y, z]); hts = [(.085, .118), (.099, .098), (.114, .079), (.131, .064), (.152, .054), (.178, .050), (.205, .049)]
        for j in range(6): (y0, z0), (y1, z1) = hts[j], hts[j + 1]; sg = 1 if j % 2 else -1; zz += [ctr(y0, z0) + [-.021 * sg, 0, 0], ctr((y0 + y1) / 2, (z0 + z1) / 2 + .004), ctr(y1, z1) + [.021 * sg, 0, 0]]
        for sg in (1, -1): L = project(resample(np.array(zz) * [1, 1, 1] if sg > 0 else np.array([2 * AN[0], 0, 0]) + np.array(zz) * M, .008), f, 6); N = nrm(grad(f, L)); wl = weights(L); wl['hip'] = wl['hip'] * 0 + 1; wl['kn'] = wl['hip']; wl['an'] = 1 - ss(.02, .12, (L - AN) @ -D0); [s.band(L * m, N * m, circ(.0023, 5, .0012), C.light * .85, 8, W={**wl, 'side': wl['side'] * 0 + sd, 'P': L * m}) for m, sd in two]
        # rig on the back
        v, t, lab = cached('rig5', lambda: solid(rigbox, (ar(-.17, .17, .0115), ar(.99, 1.47, .0115), ar(-.225, -.05, .0095)), [lambda p: np.abs(p[:, 0]) - .062 - .10 * (p[:, 1] - 1.2), lambda p: p[:, 1] - 1.32 + .5 * np.abs(p[:, 0]), lambda p: p[:, 1] - 1.066, lambda p: np.maximum(np.abs(p[:, 0]) - .028, np.abs(p[:, 1] - 1.235) - .045), lambda p: 1.405 - p[:, 1] + .9 * np.maximum(.075 - np.abs(p[:, 0]), 0)], .0066)); c_ = v[t].mean(1); k = np.where(~lab[:, 2], 2, np.where(~lab[:, 3], 3, np.where(lab[:, 0], 0, np.where(lab[:, 1], 1, 0)))); k = np.where(~lab[:, 4] & lab[:, 2], 4, k); g_ = vnormals(v, t); sm_ = np.isin(np.arange(len(v)), border(t, k)); fd = (1 - np.abs(noise(v * [9, 26, 9], 51)) * 2.4).clip(0, 1) ** 1.6 * .0032 + .0012 * noise(v * 55, 52); v = v + g_ * np.where(sm_, -.0018, fd)[:, None]; i, c, T = split(t, k); pr = v[i].copy(); pr[:, 0] = 0; pr[:, 1] = np.clip(pr[:, 1], 1.05, 1.40); pr[:, 2] = -.1; W = weights(pr); W['head'] *= 0; W['head2'] *= 0; W['clav'] *= 0; W['sh'] *= 0; W['hip'] *= 0; cc = shade(np.stack([C.rig, C.main * .9, C.rig * 1.25 + 6, C.dark * .8, C.dark * 1.35 + 22])[c], v[i], .07, 8, 25); s.rigid(v[i], rgbm(cc, 3), T, W, off='rig'); s.rigv = v
        for p in chains(border(t, k)):
            if len(p) > 8: q = v[np.array(p)]; w = {n: (x[:1].repeat(len(q)) if False else None) for n, x in {}.items()}; z = q.copy(); z[:, 0] = 0; z[:, 1] = np.clip(z[:, 1], 1.05, 1.40); z[:, 2] = -.1; wz = weights(z); wz['head'] *= 0; s.band(q, vnormals(v, t)[np.array(p)], circ(.0016, 4, .0005), C.light * .9, 3, W=wz, name='rig')
        # pilot chute handle at the lower right corner of the rig
        a = icos(2); H = a * [.017, .017, .017] + [.118, 1.035, -.146]; z = np.tile([[0, 1.05, -.1]], (len(H), 1)); s.rigid(H, rgbm(shade(C.accent, H, .05), 3), ico_tri(2), weights(z), off='handle')
        # collar and what is left of the neck
        a = np.linspace(0, 2 * np.pi, 57)[:-1]; ring = np.stack([.070 * np.sin(a), 1.512 - .020 * np.cos(a), .047 * np.cos(a) - .020 + .0 * a], 1); ring = on_body(ring)
        for _ in range(8): ring = .5 * ring + .25 * (np.roll(ring, 1, 0) + np.roll(ring, -1, 0))
        N = nrm(ring * [1, 0, 1] - [0, 0, -.02]); wv_ = 1 + .10 * np.sin(np.arange(56) / 56 * 2 * np.pi * 5) + .06 * np.sin(np.arange(56) / 56 * 2 * np.pi * 9 + 1); pr = np.array([[-.024, .0005], [-.014, .0055], [-.004, .0080], [.005, .0082], [.011, .0060], [.0125, .0020], [.010, -.0020], [.002, -.0035]]); s.band(ring, N, pr[None] * np.stack([np.ones(56), wv_], 1)[:, None], C.dark * 1.05, 3, True)
        s.band(ring + [0, -.0135, 0], N, circ(.0017, 5, .0066), C.main, 3, True)
        if s.me:  # a soft neck gaiter closes the collar
            nr = 20; u = np.linspace(0, 1, nr); cn = ring.mean(0); a2 = np.arange(56) / 56 * 2 * np.pi; rho = np.cos(u * np.pi / 2 * .985) ** .72 * .985; hh = -.012 + .056 * np.sin(u * np.pi / 2) ** .85; X = (cn + (ring - cn)[None] * np.stack([rho, .55 * (1 - u), rho], 1)[:, None]) + np.stack([0 * u, hh, .010 * u], 1)[:, None]; cy = np.stack([np.cos(a2), np.sin(a2)], 1); q = np.stack([np.broadcast_to(cy[None, :, 0] * 1.1, (nr, 56)), np.broadcast_to(cy[None, :, 1] * 1.1, (nr, 56)), np.broadcast_to(u[:, None] * 6.5, (nr, 56))], -1); n_ = noise(q + [0, 0, .7] * q[..., :1], 61); w_ = (1 - np.abs(n_) * 2.4).clip(0, 1) ** 1.5; od = nrm(X - (cn + [0, -.02, 0])); X = X + od * (.0065 * w_ * (np.sin(np.pi * np.clip(u * .93 + .05, 0, 1)) ** .6)[:, None] + .0016 * noise(q * 3, 62))[..., None]; X = X.transpose(1, 0, 2).reshape(-1, 3); s.rigid(X, rgbm(shade(C.dark * .95, X, .10, 9, 30) * (1 - .22 * (1 - w_.T.reshape(-1, 1)) * .8), 3), sweep_tri(56, nr, False, True))
        else: s.head(C)
        # harness
        s.yoke(C)
        for n, (P, w, h, lift) in s.st.items():
            lift = lift + (.0088 * ss(1.27, 1.33, P[:, 1]) if n[:3] == 'web' else 0 * P[:, 1])
            N = nrm(grad(body, P)); prof = np.repeat(flat(w, h, 7)[None], len(P), 0); prof[:, :, 1] += lift[:, None]; m = prof.shape[1]; edge = np.array([.72, 1.3, .92, 1.0, .92, 1.3, .72, .6, .6]); cc = np.broadcast_to(C.rig * 1.15 + 8, (len(P), m, 3)) * edge[None, :, None]; cc = cc * (1 + .10 * (np.arange(len(P)) % 2))[:, None, None]; s.band(P, N, prof, cc, 3)
        P, w, h, lift = s.st['chest']; s.buckle(P[7], [1, 0, 0], P[7] * 0 + nrm(grad(body, P[7:8]))[0], .046, .036, .0125); s.buckle(P[17], [1, 0, 0], nrm(grad(body, P[17:18]))[0], .010, .034, .0125, solidb=True)
        for sg in (1, -1):
            P = s.st['web%d' % sg][0]; N = nrm(grad(body, P)); j = len(P) - 4; s.buckle(P[j], nrm(P[j] - P[j - 2]), N[j], .040, .058, .0085); j = int(len(P) * .34); s.buckle(P[j], nrm(P[j] - P[j - 2]), N[j], .030, .056, .0085 + .0088 * ss(1.27, 1.33, P[j, 1])); L = s.st['leg%d' % sg][0]; NL = nrm(grad(body, L)); s.buckle(L[5], nrm(L[6] - L[4]), NL[5], .042, .058, .009)
            j = int(len(P) * .60); T = nrm(P[j + 1] - P[j - 1]); a = icos(2); F = np.stack([np.cross(T, N[j]), T, N[j]], 1); X = np.sign(a) * np.abs(a) ** .55 * [.018, .042, .0095]; X = X @ F.T + P[j] + N[j] * .016; s.rigid(X, rgbm(shade([176, 22, 20] if sg > 0 else [226, 178, 20], X, .05), 3), ico_tri(2), weights(np.tile(P[j:j + 1], (len(X), 1))))
        # zip down the front, zips along the arms
        s.badges(C) if s.me else 0
        Z = on_body(spline([(.012, 1.50, .06), (.010, 1.40, .12), (.004, 1.25, .14), (-.008, 1.08, .12), (-.022, .93, .12)], .0085)); s.zip(Z, C)
        x = np.arange(.215, .705, .0120)
        for m, sd in two: r = rfore(x); Z = on_body(np.stack([x, 1.42 - r * .55, -.01 - r * .84], 1)); s.zip(Z * m, C, .7)
        # altimeter on the left wrist, back of the hand side
        s.altimeter(C)
    def yoke(s, C):  # shoulder pads: quilted, piped, with bar tacks
        for sg in (1, -1):
            P = s.st['web%d' % sg][0]; P = P[(P[:, 1] > 1.285) | (np.arange(len(P)) < 6)]; P = resample(P, .0095); N = nrm(grad(body, P * [1, 1, 1])); n = len(P); q = np.arange(n); wd = np.interp(q / (n - 1), [0, .12, .5, .9, 1], [.066, .086, .092, .074, .050]); th = .0088 * (1 - .45 * (q % 4 == 0)) * np.interp(q, [0, 2, n - 3, n - 1], [.4, 1, 1, .3]); x = np.array([-1, -.93, -.72, -.45, 0, .45, .72, .93, 1]); hp = np.array([0, .62, .96, 1.0, .96, 1.0, .96, .62, 0]); prof = np.stack([x[None] * wd[:, None] / 2, hp[None] * th[:, None] + np.where(hp > 0, .0030, -.002)[None]], -1); cc = np.broadcast_to(np.asarray(C.dark * 1.1 + 14), (n, 9, 3)) * np.where(q % 4 == 0, .72, 1.0)[:, None, None]; cc = cc * (1 + .05 * noise(np.stack([P[:, 0] * 90, P[:, 1] * 90, P[:, 2] * 90], 1), 71))[:, None, None]; cc = cc.copy(); cc[:, [2, 6]] *= .8; s.band(P, N, prof, cc, 3)
            T = nrm(np.gradient(P, axis=0)); sd = nrm(np.cross(N, T))
            for e in (1, -1): Q_ = P + sd * (wd / 2 * .97)[:, None] * e + N * .0060; s.band(Q_, N, circ(.0023, 5), C.main, 3)
    def on(s, P, prof, col, mat=3, ring=False):  # a strip that clings to the moving cloth of the suit
        P = np.asarray(P, float); prof = np.asarray(prof, float); T, B = bind(s.suit[0], s.suit[1], P); c = np.broadcast_to(np.asarray(col, float), (len(P), len(prof), 3)).reshape(-1, 3); s.cling.append((T, B, prof, ring, rgbm(c, mat), sweep_tri(len(P), len(prof), False, ring)))
    def zip(s, Z, C, w=1.):  # covered coil zip: tape, two lips, the coil between them
        n = len(Z); prof = np.array([[-.0100, .0002], [-.0092, .0016], [-.0030, .0022], [-.0022, .0008], [0, .0022], [.0022, .0008], [.0030, .0022], [.0092, .0016], [.0100, .0002]]) * [w, 1] + [0, .0016]; k = C.dark * .62; m = np.stack([k, k, k * 1.25, k * .5, [128, 130, 134], k * .5, k * 1.25, k, k]); s.on(Z, prof, m[None], 4 if False else 3)
    def badges(s, C):  # wings on the chest, bars on the arms, fine double seams
        f = lambda q, w, c, st=.007: s.on(on_body(resample(q, st)), np.array([[-w, 0.0002], [-w * .8, .0011], [w * .8, .0011], [w, .0002]]), c)
        for j, (y, l) in enumerate(((1.352, .030), (1.341, .023), (1.330, .016))): f([(-.052 - l, y + .010, .16), (-.052, y, .16), (-.052 + l, y + .010, .16)], .0023, C.light if j else C.main)
        for m in (np.ones(3), M):
            for x, w in ((.335, .0016), (.343, .0016), (.352, .0032)): a = np.linspace(-1.9, 1.9, 40); f(np.stack([x + .02 * np.cos(a), 1.42 + .07 * np.cos(a), -.01 - .07 * np.sin(a) * 1.0], 1) * m, w, C.light if w > .002 else C.dark, .010)
            sm = lambda q, st=.012: s.on(on_body(resample(q, st)) , np.array([[-.0011, .0004], [0, .0022], [.0011, .0004]]), C.dark * .55)
            for o in (.0, .006): sm(np.array([(.055 + o, 1.475, .04), (.075 + o, 1.43, .12), (.085 + o, 1.37, .15)]) * m)
            for o in (.0, .006): sm(np.array([(.03, 1.00 + o, .15), (.08, .985 + o, .14), (.125, .95 + o, .11)]) * m)
    def buckle(s, c, along, n, l, w, lift, solidb=False):  # metal frame with a cross bar
        along = nrm(np.asarray(along, float)); n = nrm(np.asarray(n) - along * (n @ along)); sd = np.cross(along, n); W = lambda k: weights(np.tile(np.asarray(c)[None], (k, 1))); f = lambda x, y, z: c + sd * x + along * y + n * z; a = np.linspace(0, 2 * np.pi, 25)[:-1]; sq = lambda v: np.sign(v) * np.abs(v) ** .45
        if solidb: X = icos(2); X = np.sign(X) * np.abs(X) ** .5; X = np.stack([f(x * w / 2, y * l / 2, lift + z * .004) for x, y, z in X]); s.rigid(X, rgbm(np.full((len(X), 3), 26.), 4), ico_tri(2), W(len(X))); return
        R = np.stack([f(w / 2 * sq(np.cos(q)), l / 2 * sq(np.sin(q)), lift) for q in a]); s.band(R, np.tile(n, (24, 1)), circ(.0030, 6), [150, 152, 156], 7, True, W=W(24)); B = np.stack([f(x, 0, lift + .003) for x in np.linspace(-w / 2, w / 2, 7)]); s.band(B, np.tile(n, (7, 1)), circ(.0036, 6), [165, 167, 170], 7, W=W(7))
    def altimeter(s, C):
        c = np.array([-.632, 1.42, -.01]); n = np.array([0, .10, -1.]); n = nrm(n); r0 = rfore(.632) + .010; c = c + n * r0; X = np.array([1., 0, 0]); Y = np.cross(n, X); A = 60; a = np.arange(A) / A * 2 * np.pi; pr = [(0, .0098), (.006, .0098), (.012, .0098), (.0165, .0098), (.0185, .0098), (.0225, .0098), (.0238, .0098), (.0240, .0125), (.0262, .0135), (.0285, .0120), (.0290, .0060), (.0290, -.006)]; P, K, Mt = [], [], []
        for j, (r, h) in enumerate(pr):
            P.append(c + r * (np.cos(a)[:, None] * X + np.sin(a)[:, None] * Y) + n * h); k = np.zeros((A, 3)) + (232 if j < 7 else 24)
            if j in (4, 5): k[::5] = 20; 
            if j in (4, 5): k[np.arange(5, 14)] = [235, 190, 20]; k[:5] = [200, 30, 24]
            if j == 3: k[::5] = 90
            K.append(k); Mt.append(np.full(A, 5 if False else 4))
        P = np.stack(P, 1).reshape(-1, 3); K = np.stack(K, 1).reshape(-1, 3); W = weights(np.tile([[-.632, 1.42, -.01]], (len(P), 1))); s.rigid(P, rgbm(K, 4), sweep_tri(A, len(pr), False, True), W); q = 2.35; nd = np.cos(q) * X + np.sin(q) * Y; ns = np.cross(n, nd); X_ = np.stack([c + n * .0106 + ns * .0014 - nd * .006, c + n * .0106 - ns * .0014 - nd * .006, c + n * .0106 + nd * .0205]); s.rigid(X_, rgbm(np.tile([[205., 20, 16]], (3, 1)), 4), [[0, 1, 2]], weights(np.tile([[-.632, 1.42, -.01]], (3, 1))))
        a = np.linspace(0, 2 * np.pi, 37)[:-1]; r = rfore(.632) + .008; R = np.stack([0 * a - .632, 1.42 + r * np.cos(a), -.01 + r * np.sin(a)], 1); s.band(R, np.stack([0 * a, np.cos(a), np.sin(a)], 1), flat(.024, .0028), [22, 22, 24], 3, True, W=weights(np.tile([[-.632, 1.42, -.01]], (36, 1))))
    def head(s, C):
        h = .0088; v, t, lab = cached('helmet3', lambda: solid(helmet, (ar(-.14, .14, h), ar(1.53, 1.88, h), ar(-.18, .18, h)), [visor, lambda p: visor(p) + .010, lambda p: np.abs(p[:, 0]) - .022 - .05 * (p[:, 1] - 1.7), lambda p: p[:, 1] - 1.655 + .35 * p[:, 2]], h * .55)); k = np.where(~lab[:, 1], 2, np.where(~lab[:, 0], 3, np.where(~lab[:, 2] & (v[t].mean(1)[:, 1] > 1.7), 1, np.where(lab[:, 3], 0, 4)))); i, c, T = split(t, k); X = v[i].copy(); g = nrm(grad(helmet, X)); X += g * np.where(c == 3, -.004, np.where(c == 2, .001, .003))[:, None]; cc = np.stack([C.main, C.light, [14, 16, 20], [16, 16, 18], C.dark])[c]; wt = weights(np.tile([[0, 1.7, 0]], (len(X), 1))); s.rigid(X, rgbm(cc, np.where(c == 2, 5, np.where(c == 3, 0, 4))), T, wt)
        y = np.linspace(1.50, 1.60, 7); a = np.linspace(0, 2 * np.pi, 33)[:-1]; Y, A = np.meshgrid(y, a); r = np.interp(Y, [1.50, 1.53, 1.60], [.066, .060, .070]); X = np.stack([r * np.sin(A), Y, r * np.cos(A) - .022 + .2 * (Y - 1.5)], -1).reshape(-1, 3); s.rigid(X, rgbm(shade(C.dark * .7, X), 3), sweep_tri(32, 7, False, True))
        Q = icos(2); Q = np.sign(Q) * np.abs(Q) ** .4 * [.020, .015, .013] + [0, 1.839, .045]; s.rigid(Q, rgbm(np.full((len(Q), 3), 30.), 4), ico_tri(2), weights(np.tile([[0, 1.7, 0]], (len(Q), 1))))
    def finish(s):
        col, tri, n = [], [], 0; i, c, t = zip(*s.cloth); s.ci = np.concatenate(i)
        for a, b, T in s.cloth: col.append(b); tri.append(T + n); n += len(a)
        for p, r, k in s.tubes: col.append(rgbm(np.tile(np.clip(k, 0, 255), (len(p) * 3, 1)), 3)); tri.append(sweep_tri(len(p), 3, False) + n); n += len(p) * 3
        for T, B, pr, rg, c, t in s.cling: col.append(c); tri.append(t + n); n += len(c)
        for b in s.bands: col.append(b['col']); tri.append(b['tri'] + n); n += len(b['col'])
        for b in s.sol: col.append(b['col']); tri.append(b['tri'] + n); n += len(b['col'])
        s.col, s.tri, s.nv = np.concatenate(col), np.concatenate(tri), n
        print('corners', n, 'cloth', len(s.ci), 'tubes', sum(len(p) for p, _, _ in s.tubes) * 3, 'cling', sum(len(c[4]) for c in s.cling), 'straps', sum(len(b['col']) for b in s.bands), 'solids', sum(len(b['col']) for b in s.sol), 'sim', s.n)
        s.bP = np.concatenate([b['P'] for b in s.bands]); s.bQ = np.concatenate([b['Q'] for b in s.bands]); s.bW = {k: np.concatenate([b['W'][k] for b in s.bands]) for k in s.bands[0]['W'] if k not in ('fi', 'P')}; s.bW['fi'] = None
    def look(s, x, q, o={}):  # all corners for cloth x and pose q; o: rig 0..1 full, handle 0/1
        N = vnormals(x, s.TR); m = len(s.fold); x = np.concatenate([x[:m] + N[:m] * s.fold[:, None], x[m:]]); out = [x[s.ci]]; N = vnormals(x, s.TR)
        for p, r, k in s.tubes:
            X = x[p]; Y = X.copy(); Y[1:-1] = .5 * X[1:-1] + .25 * (X[:-2] + X[2:]); n = N[p]; out.append(sweep(Y, n, np.array([[-1.15, -.15], [0, 1.15], [1.15, -.15]]) * r))
        for T, B, pr, rg, c, t in s.cling: X = (x[T] * B[..., None]).sum(1); n = nrm((N[T] * B[..., None]).sum(1)); X[1:-1] = .5 * X[1:-1] + .25 * (X[:-2] + X[2:]) if not rg else X[1:-1]; out.append(sweep(X, n, pr, rg))
        P, Q = skin(s.bP, s.bW, q), skin(s.bQ, s.bW, q); j = 0; g = o.get('rig', 1.)
        def shrink(X, rest): z = skin(rest * [1, 1, 0] + [0, 0, -.095], {**weights(rest * [0, 1, 0] + [0, 0, -.1]), 'head': 0 * rest[:, 0], 'head2': 0 * rest[:, 0]}, q); return z + (X - z) * g
        for b in s.bands:
            m = len(b['P']); X, Y = P[j:j + m], Q[j:j + m]; j += m
            if b['name'] == 'rig' and g < 1: d = Y - X; X = shrink(X, b['P']); Y = X + d
            out.append(sweep(X, nrm(Y - X), b['prof'], b['ring']))
        for b in s.sol:
            X = skin(b['P'], b['W'], q)
            if b['off'] == 'rig' and g < 1: X = shrink(X, b['P'])
            if b['off'] == 'handle' and o.get('handle', 1) < 1: X = X[:1] + (X - X[:1]) * 1e-3 + (skin(np.array([[0, 1.1, -.08]]), weights(np.array([[0, 1.1, -.08]])), q)[0] - X[0])
            out.append(X)
        return np.concatenate(out)
    def run(s, ts, pose, env, release=1e9, pre=None, steps=6, it=6, out=None, every=1, dtype='f4'):
        """cloth through times ts; pose(t), env(t) -> (press, gravity share, flutter, wind xyz, damping); returns the cloth at all ts"""
        ne = len(s.E[0]); rel = np.where(s.rel == -1, release, s.rel).astype('<f4'); f = open(TMP + 'static_%d.bin' % os.getpid(), 'wb'); np.array([s.n, ne, len(s.TR), len(s.cr), it], '<u4').tofile(f); s.P.astype('<f4').tofile(f); s.mode.tofile(f); [a.tofile(f) for a in s.sim]; rel.tofile(f); s.inf.tofile(f); e = np.zeros(ne, dtype=[('a', '<u4', 2), ('l', '<f4', 2)]); e['a'] = s.E[0]; e['l'] = np.stack([s.E[1], s.E[2]], 1); e.tofile(f); s.TR.astype('<u4').tofile(f); f.close()
        p = subprocess.Popen([TMP + 'men_sim', f.name], stdin=subprocess.PIPE, stdout=subprocess.PIPE); q0 = pre or flight_pose(); R = np.zeros((len(ts), s.n, 3), 'f4')
        def frame(q, t, dt, en, w=1.):
            T = skin(s.rest, s.W, q).astype('<f4'); a, b = skin(s.ca, s.cw[0], q), skin(s.cb, s.cw[1], q); cp = np.concatenate([a, b, s.cr], 1).astype('<f4'); pr, gr, fl, wx, wy, wz, da = en; p.stdin.write(np.array([dt, t, pr, gr, fl, wx, wy, wz, da], '<f4').tobytes() + np.uint32(max(1, int(round(dt * 20 * steps)))).tobytes() + T.tobytes() + cp.tobytes()); p.stdin.flush(); return np.frombuffer(p.stdout.read(s.n * 12), '<f4').reshape(-1, 3)
        qs = pose(ts[0]); q0 = dict(q0); q0.update(R=qs['R'], pos=qs['pos'], eye=qs.get('eye', 1), org=qs.get('org', np.zeros(3)), ext=qs['ext']); n0 = 50
        for k in range(n0): u = ss(4, 32, k); frame(mixpose(q0, qs, u), ts[0] - (n0 - k) * .05, .05, env(ts[0]))
        for k, t in enumerate(ts): R[k] = frame(pose(t), t, .05 if k == 0 else t - ts[k - 1], env(t))
        p.stdin.close(); p.wait(); os.remove(f.name); return R
def mixpose(a, b, u):
    if u <= 0: return a
    if u >= 1: return b
    q = dict(b); q['arm'] = [blend(x, y, u) for x, y in zip(a['arm'], b['arm'])]; q['leg'] = [blend(x, y, u) for x, y in zip(a['leg'], b['leg'])]
    for k in ('waist', 'chest', 'head'): q[k] = np.asarray(a.get(k, np.zeros(3))) * (1 - u) + np.asarray(b.get(k, np.zeros(3))) * u
    return q
def _ico(n):
    g = (1 + 5 ** .5) / 2; v = [(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)]; t = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]; v = [np.array(x) / np.linalg.norm(x) for x in v]
    for _ in range(n):
        d, T = {}, []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in d: d[k] = len(v); m = v[a] + v[b]; v.append(m / np.linalg.norm(m))
            return d[k]
        for a, b, c in t: x, y, z = mid(a, b), mid(b, c), mid(c, a); T += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        t = T
    return np.array(v), np.array(t)
_I = {n: _ico(n) for n in range(4)}
def icos(n): return _I[n][0].copy()
def ico_tri(n): return _I[n][1]
ORANGE = Colors((214, 78, 14), (50, 52, 57), (232, 232, 226), (240, 120, 20)); BLUE = Colors((14, 62, 170), (28, 32, 46), (236, 238, 240), (240, 240, 240)); YELLOW = Colors((246, 176, 10), (20, 20, 22), (238, 236, 226), (250, 190, 20))
