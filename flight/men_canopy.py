"""The parachutes: cells, ribs, lines, slider, risers, pilot chute, toggles. Shape by formula: state -> corners."""
from men_person import *; import men_pose as mp
NC = 9; SPAN, CHORD = 8.5, 2.8; RL = 6.1  # cells, metres, length of the lines (bow of the wing)
def foil(c):  # upper and lower side of the section, part of the chord
    c = np.clip(c, 0, 1); t = .145; y = 5 * t * (.2969 * np.sqrt(c) - .1260 * c - .3516 * c ** 2 + .2843 * c ** 3 - .1036 * c ** 4); cam = .045 * 4 * c * (1 - c) * (1.25 - .5 * c); return cam + y, cam - y * .72
class Canopy:
    def __init__(s, C, ns=14, ntop=26, nbot=18, kind='me', lw=.008, sub=2):
        s.C, s.kind, s.lw = C, kind, lw; s.parts = []; col, tri = [], []; s.n = 0
        def put(c, t, m): c = np.asarray(c, float); col.append(rgbm(c, m)); tri.append(np.asarray(t) + s.n); o = s.n; s.n += len(c); return o
        # skins in (span 0..1, chord 0..1), cut along the design lines
        nu = NC * ns; s.skins = []; A = lambda p: np.abs(p[:, 0] - .5)
        for side, nc in (('top', ntop), ('bot', nbot)):
            v, t = grid(nu, nc); lab = np.zeros((len(t), 0), bool); v[:, 1] = (v[:, 1] ** 1.45 if side == 'top' else .045 + .955 * v[:, 1] ** 1.1); D = lambda p: p[:, 1] - .30 - 1.05 * A(p) - .10 * np.sin(A(p) * 9)
            for f in (lambda p: A(p) - 3.5 / NC, lambda p: D(p), lambda p: D(p) - .10, lambda p: A(p) - .5 / NC): v, t, lab = cut(v, t, lab, f, 1)
            v[:, 2] = 0; k = np.where(lab[:, 0], 1, np.where(~lab[:, 3], 2, np.where(lab[:, 1] & ~lab[:, 2], 2, np.where(lab[:, 1], 0, 0)))); cm = v[t].mean(1); k = np.where(~lab[:, 0] & ~lab[:, 3] & (cm[:, 1] > 2) , 0, k); k = np.where(~lab[:, 0] & lab[:, 2] & lab[:, 3] & (np.abs(cm[:, 0] - .5) > 2.5 / NC), 1, k); i, c, T = split(t, k); uv = v[i]; cell = np.floor(np.clip(uv[:, 0], 0, .999999) * NC * 2); rib = np.abs(uv[:, 0] * NC * 2 - np.round(uv[:, 0] * NC * 2)) < 1e-6; main = rib & (np.round(uv[:, 0] * NC * 2) % 2 == 0); cc = np.stack([C.main, C.dark * 1.15, C.light])[c]; cc = shade(cc, np.concatenate([uv[:, :1] * 8, uv[:, 1:2] * 3, 0 * uv[:, :1]], 1), .045, 21, 3.); cc = cc * np.where(main, .74, np.where(rib, .86, 1))[:, None] * (1 - .16 * (uv[:, 1] > .985))[:, None]; put(cc, T, 3); s.skins.append((side, uv))
        # ribs with the big round holes left as darker cloth
        rv, rt = grid(1, 26); s.ribs = np.arange(2 * NC + 1) / (2 * NC)
        for u in s.ribs: put(np.tile(C.light * .80, (len(rv), 1)), rt, 3)
        s.rv = rv
        s.stab, st = grid(16, 6)
        for _ in (0, 1): put(shade(np.tile(C.dark * 1.1, (len(s.stab), 1)), s.stab * 3), st, 3)
        s.tails = [np.linspace(0, 1, nu + 1)]; put(np.tile(C.dark, ((nu + 1) * 3, 1)), sweep_tri(nu + 1, 3, False), 3); s.lips = np.linspace(0, 1, nu + 1); put(np.tile(C.light, ((nu + 1) * 3, 1)), sweep_tri(nu + 1, 3, False), 3)
        s.tp = np.linspace(.05, .985, 28 if kind == 'me' else 14); s.ts = np.linspace(0, 1, nu + 1); s.nt_ = NC + 1
        for _ in range(s.nt_): put(np.tile(C.dark * .9, (len(s.tp) * 3, 1)), sweep_tri(len(s.tp), 3, False), 3)
        if kind == 'me': [put(np.tile(C.light * .72, (len(s.ts) * 3, 1)), sweep_tri(len(s.ts), 3, False), 3) for _ in range(4)]
        # lines
        s.att = []; r = np.arange(NC + 1) / NC
        for j, u in enumerate(r):
            for a, (c0, c1) in enumerate(((.07, .31), (.56, .80))): s.att.append((u, c0, c1, a))
        s.brk = [(sg, .5 + sg * x) for sg in (1, -1) for x in (.16, .27, .37, .465)]; s.sub = sub; s.nseg = 3 * len(s.att) + len(s.brk) + 2 + 2; k = s.nseg * (sub + 1) * 4
        lt = np.concatenate([sweep_tri(sub + 1, 4) + j * (sub + 1) * 4 for j in range(s.nseg)]); lc = np.tile(np.array([208., 206, 198]), (k, 1)); lc[-4 * (sub + 1) * 4:-2 * (sub + 1) * 4] = [226, 190, 40]; put(lc, lt, 8)
        s.nr = 12; [put(np.tile(C.rig * 1.2 + 10, (s.nr * 7, 1)), sweep_tri(s.nr, 7), 3) for _ in range(4)]; [put(np.tile([150., 152, 156], (24 * 6, 1)), sweep_tri(24, 6, True, True), 7) for _ in range(4)]
        v, t = grid(20, 14); s.sl = v; put(shade(np.tile(C.main * .9, (len(v), 1)), v * 4) * np.where((np.abs(v[:, 0] - .5) > .42) | (np.abs(v[:, 1] - .5) > .42), .45, 1)[:, None], t, 3)
        s.tg = 22; [put(np.tile(C.accent, (s.tg * 7, 1)), sweep_tri(s.tg, 7, True, True), 3) for _ in (0, 1)]
        if kind == 'me':
            a, b = np.meshgrid(np.arange(48) / 48, np.linspace(0, 1, 15), indexing='ij'); s.pc = np.stack([a, b], -1).reshape(-1, 2); q = shade(np.where((np.floor(s.pc[:, :1] * 8 + 1e-6) % 2 == 0), C.dark, C.main), np.concatenate([s.pc, s.pc[:, :1]], 1) * 3); put(q, sweep_tri(48, 15, False, True), 3); put(np.tile(C.light * .8, (len(s.pc), 1)), sweep_tri(48, 15, False, True), 1 * 3); put(np.tile(C.dark * .6 + 20, (31 * 4, 1)), sweep_tri(31, 4), 8); put(np.tile(C.accent, (len(icos(2)), 1)), ico_tri(2), 3); put(shade(np.tile(C.dark * 1.2, (len(icos(3)), 1)), icos(3)), ico_tri(3), 3)
        s.col, s.tri = np.concatenate(col), np.concatenate(tri); print('canopy corners', s.n, 'triangles', len(s.tri))
    def shape(s, st):
        """st: up (3), front (3) of the canopy, hang = where the lines meet, len = line share 0..1, open 0..1 (span), fill 0..1 (air in the cells), tail (right, left) 0..1, t, slide 1 = slider at the wing .. 0 = on the risers, risers = 4 x 2 points, hands"""
        Fq = (lambda f: f) if s.kind == 'me' else (lambda f: max(.2, round(f * 5) / 5))  # whole waves in the 5 s of the friends' loop
        t = st['t']; up = nrm(np.array(st['up'], float)); fr = np.array(st['front'], float); fr = nrm(fr - up * (fr @ up)); rt = np.cross(up, fr); B = np.stack([rt, up, fr], 1); H = np.array(st['hang'], float); op, fi = max(st['open'], .012), st['fill']; Rl = RL * st['len']; tail = st['tail']; ch0 = CHORD * (.10 + .90 * st.get('chord', op)); sp = SPAN * op; half = min(sp / 2 / max(Rl, .5), 1.2); R_ = sp / 2 / half; crum = 1 - st.get('chord', op); pit = -.10
        def P(u, c, h, bulge=None):  # u span, c chord, h height over the chord line in chords -> world
            u, c, h = np.broadcast_arrays(np.asarray(u, float), np.asarray(c, float), np.asarray(h, float)); x = (u - .5) * 2; an = x * half; chd = ch0 * (1 - .13 * np.abs(x) ** 3); w = np.where(x > 0, 1, 0); tl = tail[0] * ss(-.15, .35, x) + tail[1] * ss(-.15, .35, -x); bend = tl * (.55 + .45 * np.exp(-((np.abs(x) - .62) / .33) ** 2)); d = np.maximum(c - .62, 0) / .38; dy = -bend * (.30 * d ** 1.6) * (1.0); dz = bend * .10 * d ** 2; wv = .006 * np.sin(2 * np.pi * (Fq(.35) * t - .8 * c + 1.1 * x)) * (.4 + c) + .004 * np.sin(2 * np.pi * (Fq(.62) * t + 2.1 * x + c)); cz = (.30 - c + dz) * chd; hy = (h + dy + wv * (.3 + .7 * c)) * chd
            if crum > .01: nz = .5 * crum * np.sin(23 * u + 7 * c + 9 * t) + .4 * crum * np.sin(41 * u - 11 * c + 14 * t); hy = hy + nz * .30 * (.3 + op); an = an + .04 * crum * np.sin(17 * c + 31 * u + 11 * t); cz = cz + .25 * crum * np.sin(29 * u + 5 * t) * (.2 + c)
            y0 = cz * np.sin(pit); z0 = cz * np.cos(pit) + st.get('fwd', .25) * Rl / RL; r = R_ + (y0 + hy); X = np.stack([r * np.sin(an), r * np.cos(an) - R_ + Rl, z0 - hy * 0], -1); return H + X @ B.T
        out = []; T, Bt = foil(np.linspace(0, 1, 400)); g = np.linspace(0, 1, 400); fup = lambda c: np.interp(c, g, T) * (.25 + .75 * fi); flo = lambda c: np.interp(c, g, Bt) * (.25 + .75 * fi); cellph = lambda u: np.abs(np.sin(np.pi * u * NC * 2))
        pul = lambda u: 1 + .10 * np.sin(2 * np.pi * (Fq(.3) * t + 1.7 * np.floor(np.clip(u, 0, .9999) * NC * 2) * .37))
        for side, uv in s.skins:
            u, c = uv[:, 0], uv[:, 1]; b = cellph(u) ** .75 * fi * pul(u); wr = .0016 * np.sin(2 * np.pi * (c * 17 + 3 * np.floor(u * NC * 2))) * np.exp(-((((u * NC * 2) % 1) - .5) / .5) ** 2 * 0) * (1 - cellph(u)) * fi
            bot = lambda u, c, b: flo(c) - (.018 * b * (1 - .7 * c ** 4)) - .012 * ((np.round(u * NC * 2, 3) % 2) == 0) * np.exp(-(((c - .07) % .245 - .0) / .05) ** 2) * fi * (c < .85)
            if side == 'top': h = fup(c) + (.026 * b * np.clip(c * 9, .55, 1) * (1 - .55 * c ** 4)) + wr; out.append(P(u, c, h))
            else: h = flo(c) - (.018 * b * (1 - .7 * c ** 4)) - .012 * ((np.round(u * NC * 2, 3) % 2) == 0) * np.exp(-(((c - .07) % .245 - .0) / .05) ** 2) * fi * (c < .85) + wr; out.append(P(u, c, h))
        for u in s.ribs: c = .012 + .988 * s.rv[:, 1]; out.append(P(u, c, fup(c) + (flo(np.maximum(c, .045)) - fup(c)) * s.rv[:, 0]))
        for sg in (1, -1): a, c = s.stab[:, 1], .06 + .76 * s.stab[:, 0]; X = P(np.full(len(a), .5 + .5 * sg), c, flo(c)); dr = nrm(H - X); out.append(X + (dr * .9 + np.outer(1 + .35 * np.sin(2 * np.pi * (Fq(.5) * t + c * 2)), B[:, 0] * sg * .22)) * (a * (.10 + .30 * np.sin(np.pi * np.clip(c * 1.1, 0, 1)) ** 1.0) * (.2 + .8 * op))[:, None])
        x = s.tails[0]; X = P(x, 1., .5 * (fup(1.) + flo(1.)) + .004 * cellph(x)); out.append(sweep(X, np.tile(up, (len(X), 1)), np.array([[-.012, -.004], [0, .009], [.012, -.004]]))); X = P(x, 0.002, fup(.002) + .026 * .55 * cellph(x) ** .75 * fi * pul(x)); out.append(sweep(X, np.tile(up, (len(X), 1)), np.array([[-.010, -.004], [0, .008], [.010, -.004]])))
        for j in range(s.nt_): u = np.full(len(s.tp), j / NC); X = P(u, s.tp, bot(u, s.tp, 0 * u)); out.append(sweep(X, np.tile(-up, (len(X), 1)), np.array([[-.011, .001], [0, .005], [.011, .001]])))
        if s.kind == 'me':
            for c0 in (.07, .31, .56, .80): c = np.full(len(s.ts), c0); X = P(s.ts, c, bot(s.ts, c, cellph(s.ts) ** .75 * fi * pul(s.ts))); out.append(sweep(X, np.tile(-up, (len(X), 1)), np.array([[-.009, .0008], [0, .004], [.009, .0008]])))
        # lines: riser ring -> slider -> fork -> two points of the wing
        rg = st['risers']; Rg = np.array([r[1] for r in rg]); L = []; mid = Rg.mean(0); sl = st['slide']; sag = .02 * (1 - op)
        CP = P(np.array([.25, .75, .75, .25]), np.array([.12, .12, .75, .75]), -.1); lo = Rg[[1, 0, 2, 3]]; gm = lo + (CP - lo) * np.array(sl * .93 + .0)
        width = .42 * op ** .5 + .06
        for u, c0, c1, a in s.att:
            sd = 0 if u > .5 else 1; R = Rg[(0 if sd == 0 else 1) + (0 if a == 0 else 2)]; X0, X1 = P(u, c0, flo(c0) - .010 * fi), P(u, c1, flo(c1) - .010 * fi); M_ = .5 * (X0 + X1); F = R + (M_ - R) * .70
            if sl > .03: k = sl * .93; G = H + (M_ - H) * k; cen = H + (P(.5, .4, -.1) - H) * k; G = cen + (G - cen) * min(1, (.16 + .30 * op)); F = G + (M_ - G) * np.clip((.70 - k) / (1 - k), .05, .7)
            L += [(R, F), (F, X0), (F, X1)]
        hd = st['hands']; ring = [Rg[2] + .06 * nrm(mid - Rg[2]) * 0, Rg[3]]; J = []
        for i in (0, 1): m = np.mean([P(u, .985, 0.) for sg, u in s.brk if (sg > 0) == (i == 0)], 0); J.append(ring[i] + (m - ring[i]) * .62)
        for sg, u in s.brk: L.append((J[0 if sg > 0 else 1], P(u, .985, 0.)))
        w = st.get('grip', 1.)
        L += [(ring[i], ring[i] * (1 - w) + (hd[i] - st['grips'][i][0] * .045) * w - np.array([0, .03 * (1 - w), 0])) for i in (0, 1)]; L += [(ring[i], J[i]) for i in (0, 1)]; f = np.linspace(0, 1, s.sub + 1)[:, None]; lw = s.lw / 2; sec = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]) * lw
        for a, b in L: X = a + (b - a) * f; d = np.linalg.norm(b - a); n = B[:, 2] + .01 * B[:, 0]; X = X + B[:, 0] * (np.sin(np.pi * f) * .004 * np.sin(2 * np.pi * (Fq(.55) * t + a.sum() * 3))) - B[:, 2] * np.sin(np.pi * f) * d * .004; w_ln = np.clip(.45 + .55 * np.linalg.norm(X - H, axis=1) / 1.6, .45, 1); out.append(sweep(X, np.tile(n, (len(X), 1)), sec[None] * w_ln[:, None, None]))
        for (a, b, n) in rg: X = a + (b - a) * np.linspace(0, 1, s.nr)[:, None]; pr = flat(.036, .004, 5); out.append(sweep(X, np.tile(n, (s.nr, 1)), pr))
        for (a, b, n) in rg: d = nrm(b - a); sd = np.cross(d, n); q = np.linspace(0, 2 * np.pi, 25)[:-1]; X = b + d * .012 + np.outer(np.cos(q), sd) * .017 + np.outer(np.sin(q), d) * .014; out.append(sweep(X, np.tile(nrm(n), (24, 1)), circ(.0028, 6), True))
        # slider: spread square on the way down, a gathered cloth behind the head later
        v = s.sl; k = sl * .93; cen = H + (P(.5, .4, -.1) - H) * k; a, b = (v[:, 0] - .5), (v[:, 1] - .5); w_ = .16 + .85 * op; big = cen + np.outer(a * w_ * 1.0, B[:, 0]) - np.outer(b * w_ * .8, B[:, 2]) + np.outer(.16 * w_ * (np.cos(np.pi * a) * np.cos(np.pi * b)) + .010 * np.sin(9 * a + 13 * b + 25 * t), B[:, 1]); br, bl = Rg[2], Rg[3]; fl_, fr_ = Rg[1], Rg[0]; W1 = np.clip(v[:, 0], 0, 1)[:, None]; base = bl + (br - bl) * W1; ang = b * 5.6 + 1.1 * np.sin(4 * a); rr = .022 + .012 * np.sin(a * 19 + 3 * b) + .010 * np.sin(b * 23 + a * 7); sg_ = .07 * np.sin(np.pi * v[:, 0]) * (1 + .06 * np.sin(2 * np.pi * Fq(.4) * t)); gat = base + np.outer(np.cos(ang) * rr - .02 - sg_ * .6, B[:, 2]) + np.outer(np.sin(ang) * rr * 1.5 - sg_ - .02, B[:, 1]); q = ss(.0, .16, sl); out.append(gat * (1 - q) + big * q)
        # toggles
        for i in (0, 1):
            if w <= 0: c = ring[i]; ax = -B[:, 1]; sd = B[:, 0]
            else: c = ring[i] * (1 - w) + hd[i] * w; ax, sd = st['grips'][i]
            q = np.arange(s.tg) / s.tg * 2 * np.pi; X = c + np.outer(np.sign(np.cos(q)) * np.abs(np.cos(q)) ** .7 * .046, sd) + np.outer(-np.sin(q) * (.030 + .014 * (np.sin(q) > 0)), ax) ; pr = flat(.018, .0045, 5); out.append(sweep(X, np.tile(nrm(np.cross(ax, sd)), (s.tg, 1)), pr, True))
        if st.get('packed', 1.) < 1: g_ = max(st['packed'], .0015); out = [st['bag'][0] + (X - st['bag'][0]) * g_ for X in out]
        if s.kind == 'me':
            pc = st['pc']; a, b = s.pc[:, 0] * 2 * np.pi, s.pc[:, 1]; ax = nrm(np.array(pc['axis'], float)); e1 = nrm(np.cross(ax, [.3, .2, .9])); e2 = np.cross(ax, e1); r = pc['r']; th = b * 1.75; lob = 1 + .05 * np.cos(8 * a) * b; wf = 1 + .05 * np.sin(2 * np.pi * ((3.1 if t < 92 else .6) * t) + 3 * a) * b; rad_ = r * np.sin(th) / 1.0 * lob * wf; hgt = r * .72 * np.cos(th)
            X = pc['c'] + np.outer(rad_ * np.cos(a), e1) + np.outer(rad_ * np.sin(a), e2) + np.outer(hgt, ax); out.append(X); th = 1.75; rad_ = r * (.05 + (np.sin(th) - .05) * b); hgt = r * .72 * np.cos(th) * b - r * .75 * (1 - b); X = pc['c'] + np.outer(rad_ * np.cos(a), e1) + np.outer(rad_ * np.sin(a), e2) + np.outer(hgt, ax); out.append(X)
            f = np.linspace(0, 1, 31)[:, None]; p0, p1 = pc['c'] - ax * r * .75, pc['to']; X = p0 + (p1 - p0) * f; d = np.linalg.norm(p1 - p0); X = X + np.outer(np.sin(np.pi * f[:, 0]) * pc.get('slack', .02) * d, [0, -.7, .3]) + np.outer(np.sin(2 * np.pi * (3 * f[:, 0] - (2.2 if t < 92 else .6) * t)) * np.sin(np.pi * f[:, 0]) * .015 * d, B[:, 0]); out.append(sweep(X, np.tile([.05, .3, 1.], (31, 1)), circ(.006 * min(1, r / .2 + .05), 4))); out.append(pc['c'] + ax * r * .75 + icos(2) * .02 * min(1, r / .1)); I = icos(3); I = I * (1 + .12 * np.sin(I @ [9, 5, 7])[:, None]); bg = st['bag']; out.append(bg[0] + I * np.array([.17, .10, .14]) * bg[1])
        return np.concatenate(out)
def hold(q, side):  # the hand: middle of the grip, down along the fist, across
    m = M if side else np.ones(3); P = np.array([[.835, 1.420, .020], [.835, 1.380, .020], [.875, 1.420, .020], [.835, 1.42, .06]]) * m; W = weights(P); p = skin(P, W, q); c = p[0]; return c, (nrm(p[3] - p[0]), nrm(p[1] - p[0]))
def risers(q, swing_up, front, L=.56, pts=None):
    out = []; n_ = 0; up = nrm(np.array(swing_up, float)); 
    for f in (1, 0):
        for sg in (1, -1): a = np.array([[.104 * sg, 1.495, -.005 if f else -.055]]); P = skin(a, weights(a), q)[0] if pts is None else pts[n_]; n_ += 1; rt = np.cross(up, front); b = P + up * L + rt * sg * .055 + np.array(front) * (.045 if f else -.045); out.append((P, b, np.array(front)))
    return out  # right front, left front, right back, left back
_K = []; _C = {}
def body_points(t):  # places on the body that the canopy hangs on, at a key of me.anm
    if t not in _C:
        q = mp.me(t); a = np.array([[.104, 1.495, -.005], [-.104, 1.495, -.005], [.104, 1.495, -.055], [-.104, 1.495, -.055]]); f = lambda X, W=None: skin(np.array(X), weights(np.array(W or X)), q); h = [hold(q, s) for s in (0, 1)]; _C[t] = np.concatenate([f(a.tolist()), f([[0, 1.24, -.13]], [[0, 1.24, -.1]]), f([[.10, 1.035, -.146]], [[0, 1.05, -.1]]), [h[0][0], h[0][1][0], h[0][1][1], h[1][0], h[1][1][0], h[1][1][1]]])
    return _C[t]
def body_at(t):  # as me.anm shows it: straight lines between its keys
    if not _K: import men_make as mm; _K.append(mm.my_keys())
    k = _K[0]; t = min(t, 150.); j = int(np.clip(np.searchsorted(k, t, side='right') - 1, 0, len(k) - 2)); u = (t - k[j]) / (k[j + 1] - k[j]); return body_points(float(k[j])) * (1 - u) + body_points(float(k[j + 1])) * u
def me_state(t):  # t = film second
    bp = body_at(t)
    k = mp.tr(t, 88.0, 0, 89.2, 0, 90.0, .55, 90.7, 1.06, 91.4, .97, 92.2, 1.0, 152, 1); up = nrm(np.array([.03 * mp.wob(t, .06, 2) * ss(92, 95, t), np.sin(k * 90 * rad) + .10 * (1 - k), -np.cos(k * 90 * rad)])); fr = np.array([.05 * mp.wob(t, .05, 1) * ss(92, 95, t), np.cos(k * 90 * rad), np.sin(k * 90 * rad) + .02])
    w = 1 - ss(88.55, 88.8, t); fr = nrm(fr - up * (fr @ up)); rs = risers(None, up, fr, .56 * ss(88.75, 89.25, t) + .004, bp[:4]); ln = mp.tr(t, 88.7, .0, 88.85, .03, 89.35, 1.0, 151, 1); op = mp.tr(t, 89.25, .0, 89.6, .10, 90.2, .30, 90.9, .78, 91.5, 1.03, 92.0, .985, 92.4, 1, 151, 1); chd = mp.tr(t, 89.25, 0, 89.7, .45, 90.4, .9, 91.0, 1, 151, 1); fi = mp.tr(t, 89.4, 0, 90.4, .5, 91.4, 1.05, 92, 1, 151, 1); sl = mp.tr(t, 89.6, 1, 90.3, .93, 91.2, .42, 91.8, .10, 92.2, 0, 152, 0); tg = mp.toggles(t); g = ss(90.9, 91.7, t); h = [(bp[6], (nrm(bp[7]), nrm(bp[8]))), (bp[9], (nrm(bp[10]), nrm(bp[11])))]; hang = np.mean([r[1] for r in rs], 0); bag0 = bp[4]
    st = dict(t=t, up=up, front=fr, hang=hang if ln > .02 else bag0, len=max(ln, .01), open=op, chord=chd, fill=fi, tail=[.10 + .9 * x if x > .5 else x * 1.1 for x in tg], slide=sl, risers=rs, hands=[a[0] for a in h], grips=[a[1] for a in h], grip=g, fwd=.25)
    st['tail'] = [.05 + .95 * x for x in tg]; hand = h[0][0]; pouch = bp[5]; back = nrm(np.array([.10, .10, -1])); u = ss(88.52, 89.0, t); top = (st['hang'] + up * (RL * max(ln, .01) + .35 * op) - fr * .5 * op); far = top + nrm(up + .22 * -fr * k) * 2.7
    c = pouch * (1 - ss(88.30, 88.38, t)) + hand * ss(88.30, 88.38, t) if t < 88.55 else hand * (1 - u) + (bag0 + back * 4.0) * u; c = c * (1 - ss(88.95, 89.35, t)) + far * ss(88.95, 89.35, t); r = .035 * ss(88.28, 88.40, t) + .002 + .46 * ss(88.60, 88.95, t); r = r * (1 - .35 * ss(92, 94, t)); to = (bag0 * (1 - ss(88.85, 89.3, t)) + (top) * ss(88.85, 89.3, t)); ax = nrm(c - to + 1e-4); st['pc'] = dict(c=c, axis=ax if t > 88.55 else np.array([0, 0, -1.]), r=r, to=to, slack=.10 * (1 - ss(88.6, 88.95, t)) + .015); st['bag'] = (top * ss(88.8, 89.3, t) + bag0 * (1 - ss(88.8, 89.3, t)), ss(88.75, 88.95, t) * (1 - .97 * ss(89.25, 89.6, t)) + .004)
    if t < 89.25: st['hang'] = bag0 * (1 - ss(88.75, 89.0, t)) + hang * ss(88.75, 89.0, t)
    st['packed'] = float(ss(88.72, 88.86, t))
    return st
def main(w):
    if 'canopy' in w:
        c = Canopy(ORANGE, 20, 34, 26, sub=3); import men_make as mm; mk = mm.my_keys(); tk = np.r_[mm.times((88, 91.6, 12), (91.6, 93, 8), (93, 146, 1.8), (146, 149.4, 5), (149.4, 150, 3)), 152.]; tk = np.array(sorted(set(np.round(np.r_[tk, mk[mk >= 88]], 5)))); tk = tk[np.r_[True, np.diff(tk) > 2e-3]]; print(len(tk), 'keys'); K = np.array([c.shape(me_state(t)) for t in tk], 'f4'); write('canopy_me.anm', tk - 88, K, c.col, c.tri)
    if 'hang' in w:
        import men_make as mm
        for who, C in ((1, BLUE), (2, YELLOW)):
            p = Person(C, **{**mm.MATE, **HANG}); T = 5.; pose = lambda t: mp.mate_hang(t, who); tk, A = mm.loop_track(p, pose, mp.hang_env, T, 20, rel=-1.); c = Canopy(C, 8, 16, 11, 'mate', .010, 1); K = []
            for t, a in zip(tk, A):
                z = t % T; w_ = 2 * np.pi * z / T; q = pose(z); up = nrm(np.array([.03 * np.sin(w_ + who), 1, .0])); fr = np.array([0, 0, 1.]); rs = risers(q, up, fr); h = [hold(q, s) for s in (0, 1)]; st = dict(t=z, up=up, front=fr, hang=np.mean([r[1] for r in rs], 0), len=1., open=1., chord=1., fill=1., tail=[.10 + .05 * np.sin(w_ + who), .10 - .05 * np.sin(w_ + who)], slide=0., risers=rs, hands=[x[0] for x in h], grips=[x[1] for x in h], grip=1.); K.append(np.concatenate([a, c.shape({**st, 't': z}) if True else 0]).astype('f4'))
            write('mate%d_canopy.anm' % who, tk, K, np.concatenate([p.col, c.col]), np.concatenate([p.tri, c.tri + p.nv]), T)
HANG = dict()
