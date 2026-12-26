"""Grass tufts, alpine flowers and limestone blocks for the ground near the eye, true size and true colours. python life_ground.py [tuft|flower|stone] [number]"""
import sys
from life_lib import *
def ribbons(M, base, d, up, L, W, seg, droop, c0, c1, mat=1, curl=None, tip=1.25, keel=.0, nrm=.6, gam=1.5):
    """n grass blades or leaves: narrow ribbons that rise along d and bow down; the colour runs from c0 (base) to c1 (tip)"""
    n = len(base); s = np.linspace(0, 1, seg + 1); L = np.broadcast_to(L, (n,))[:, None, None]; W = np.broadcast_to(W, (n,))[:, None, None]; droop = np.broadcast_to(droop, (n,))[:, None, None]; e = s[None, :, None]; h = d * [1, 0, 1]; h = unit(h + 1e-6); curl = np.zeros((n, 3)) if curl is None else curl
    P = base[:, None] + L * (d[:, None] * e + h[:, None] * droop * .55 * e ** 2 - UP * droop * .62 * e ** 2.4 + curl[:, None] * e ** 2); t = unit(np.gradient(P, axis=1)); sd = unit(np.cross(t, up[:, None])); w = np.clip((1 - e ** tip) * (.55 + .45 * np.minimum(1, e * 4)), 0, 1) * W * .5; k = np.cross(sd, t) * w * keel; p = np.stack([P - sd * w + k, P, P + sd * w + k], 2) if keel else np.stack([P - sd * w, P + sd * w], 2); m = p.shape[2]; q = grid(seg + 1, m); i = (q[None] + (np.arange(n) * (seg + 1) * m)[:, None, None]).reshape(-1, 3)
    c = c0[:, None, None] + (c1 - c0)[:, None, None] * (e ** (1 / gam))[..., None]; c = np.broadcast_to(c, p.shape); nn = unit(np.cross(sd, t) * 1.0); nn = np.where(nn[..., 1:2] < 0, -nn, nn); nn = np.broadcast_to(unit(nn * (1 - nrm) + UP * nrm)[:, :, None], p.shape); M.add(p.reshape(-1, 3), i, c.reshape(-1, 3), mat, nn.reshape(-1, 3)); return P
def disc(R, n, r, k=.5): a = R.random(n) * 6.283; q = r * R.random(n) ** k; return np.column_stack([np.cos(a) * q, 0 * a, np.sin(a) * q]), a
def grass(M, R, n, r, L, W, lean, droop, cols, dry=.15, seg=5, y=-.006):
    b, a = disc(R, n, r, .6); b[:, 1] = y; q = np.hypot(b[:, 0], b[:, 2]) / r; o = unit(b * [1, 0, 1] + R.normal(0, .35 * r, (n, 3)) * [1, 0, 1]); z = lean * (.25 + .9 * q) * R.uniform(.5, 1.4, n); d = unit(o * np.sin(z)[:, None] + UP * np.cos(z)[:, None]); l = L * R.uniform(.45, 1.05, n) * mix(1.05, .75, q); g = np.array(cols, float)[R.integers(0, len(cols), n)] * R.uniform(.82, 1.15, (n, 1)); de = R.random(n) < dry; g[de] = np.array([176, 152, 104.]) * R.uniform(.75, 1.1, (de.sum(), 1)); tip = np.where((R.random(n) < .45)[:, None], g * .55 + np.array([172, 146, 92.]) * .45, g * 1.12); return ribbons(M, b, d, unit(o + R.normal(0, .5, (n, 3)) + UP * .4), l, W * R.uniform(.7, 1.25, n), seg, droop * R.uniform(.4, 1.6, n), g * np.array([.50, .52, .50]), tip, curl=R.normal(0, .05, (n, 3)), keel=.0)
def tuft(k):
    R = np.random.default_rng(40 + k); M = Mesh(); G1 = [[112, 128, 62], [98, 120, 56], [130, 138, 74]]; G2 = [[126, 134, 96], [138, 142, 84], [150, 144, 92]]
    if k == 0: grass(M, R, 620, .060, .21, .0024, .75, .55, G1, .12)
    if k == 1: grass(M, R, 560, .075, .17, .0021, .95, .95, [[128, 126, 62], [142, 134, 72], [112, 122, 60]], .38, 6)
    if k == 2:
        grass(M, R, 430, .065, .20, .0036, .85, .70, G2, .14); b, a = disc(R, 13, .035); d = unit(np.column_stack([np.cos(a) * .22, np.ones(13), np.sin(a) * .22])); L = R.uniform(.22, .30, 13)
        for j in range(13): # flowering stems with dense blue-grey heads
            e = np.linspace(0, 1, 6)[:, None]; P = b[j] + d[j] * L[j] * e + np.array([np.cos(a[j]), 0, np.sin(a[j])]) * L[j] * .10 * e ** 2; p, i = tube(P, np.linspace(.0008, .0005, 6), 4); M.add(p, i, [138, 138, 88], 1); n = 34; u = R.random(n); q = P[-1] + d[j] * (u * .020 - .012)[:, None]; dd = unit(R.normal(size=(n, 3)) + d[j] * 1.6); p, i = kites(q, dd, perp(dd, R), .0062, .0026); M.add(p, i, np.repeat(np.array([[128, 122, 128.]]) * R.uniform(.7, 1.3, (n, 1)), 4, 0), 1, np.repeat(dd, 4, 0))
    if k == 3: # short pasture: blades, broad leaves of lady's mantle and plantain, a few daisies
        grass(M, R, 520, .115, .085, .0026, .8, .5, G1, .12, 4); n = 42; b, a = disc(R, n, .11); h = R.uniform(.02, .05, n)
        for j in range(n):
            c = b[j] + UP * h[j]; tilt = unit(np.array([np.cos(a[j]) * .5, 1, np.sin(a[j]) * .5]) + R.normal(0, .15, 3)); u = unit(np.cross(tilt, [.3, .1, 1])); v = np.cross(tilt, u); r = R.uniform(.009, .017); m = 19; an = np.linspace(.35, 6.283 - .35, m); rr = r * (1 + .10 * np.cos(an * 8)) * (1 - .06 * np.cos(an)); rim = c + (np.cos(an)[:, None] * u + np.sin(an)[:, None] * v) * rr[:, None] + tilt * (.16 * r * (1 + np.cos(an * 8)))[:, None]; p = np.vstack([c, rim]); i = np.column_stack([np.zeros(m - 1, int), np.arange(1, m), np.arange(2, m + 1)]); g = np.array([104, 126, 66.]) * R.uniform(.8, 1.15); M.add(p, i, np.vstack([g * .72, np.repeat(g[None] * 1.08, m, 0)]), 1, np.repeat(unit(tilt * .8 + UP * .4)[None], m + 1, 0)); p, i = tube(np.array([b[j] - UP * .004, c]), .0007, 3); M.add(p, i, [120, 126, 70], 1)
        for j in range(3): daisy(M, R, b[j] * .8, .055 + .012 * j, .011, 22, [236, 236, 230], [226, 178, 40], .0042)
    M.save(f'tuft{k}.msh')
def head(M, R, c, ax, r, n, col, disc_c, rd, w=.32, cup=.15, rows=1, back=None):
    ax = unit(ax); u = unit(np.cross(ax, [.31, .2, 1])); v = np.cross(ax, u)
    for row in range(rows):
        a = (np.arange(n) + .5 * row) / n * 6.283 + R.normal(0, .05, n); d = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; L = r * R.uniform(.88, 1.06, n); cu = cup * R.uniform(.4, 1.6, n); s = np.linspace(0, 1, 6); sd = np.cross(ax, d); wd = np.array([.45, .85, 1, 1, .85, .25]) * r * w * .5; P = c + d[:, None] * (rd * .6 + (L[:, None] - rd * .6) * s)[..., None] + ax * (np.sin(s * 2.6) * cu[:, None] * r - .10 * r * s ** 3 - row * .002)[..., None]; p = np.stack([P - sd[:, None] * wd[None, :, None], P - ax * r * .03, P + sd[:, None] * wd[None, :, None]], 2); q = grid(6, 3); i = (q[None] + (np.arange(n) * 18)[:, None, None]).reshape(-1, 3); cc = np.array(col, float) * R.uniform(.9, 1.06, (n, 1)); f = np.array([.80, .95, 1, 1.03, 1.03, .98]); M.add(p.reshape(-1, 3), i, (cc[:, None, None] * f[None, :, None, None] * np.array([1.03, .94, 1.0])[None, None, :, None]).reshape(-1, 3), 1, np.repeat(unit(ax * .9 + d * .25), 18, 0))
    m = max(30, int(140 * (rd / .010))); a = np.arange(m) * 2.39996; q = rd * np.sqrt((np.arange(m) + .5) / m); b = c + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * q[:, None] + ax * (rd * .45 * (1 - (q / rd) ** 2))[:, None]; dd = unit(ax + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * .35); p, i = tris(b, dd, unit(np.cross(dd, u + v * .3)), rd * .34, rd * .22); M.add(p, i, np.repeat(np.array(disc_c, float) * R.uniform(.75, 1.15, (m, 1)), 3, 0), 1, np.repeat(dd, 3, 0)); e = np.linspace(0, 6.283, 15)[:-1]; p = np.vstack([c + ax * rd * .42, c + (np.cos(e)[:, None] * u + np.sin(e)[:, None] * v) * rd]); M.add(p, np.column_stack([np.zeros(14, int), 1 + np.arange(14), 1 + (np.arange(14) + 1) % 14]), np.array(disc_c) * .72, 1, np.repeat(ax[None], 15, 0))
def daisy(M, R, b, h, r, n, col, dc, rd): e = np.linspace(0, 1, 5)[:, None]; t = R.normal(0, .15, 3) * [1, 0, 1]; P = b + (UP * e + t * e ** 2) * h; p, i = tube(P, .0008, 5); M.add(p, i, [110, 124, 70], 1); head(M, R, P[-1], UP + t * 1.5, r, n, col, dc, rd, .20, .10)
def leaves(M, b, d, L, W, col, R, fold=.18, seg=5, droop=.3, up=None): n = len(b); g = np.array(col, float) * R.uniform(.82, 1.15, (n, 1)); ribbons(M, b, d, unit((UP if up is None else up) + R.normal(0, .15, (n, 3))), L, W, seg, droop, g * .72, g * 1.06, tip=2.6, keel=fold, nrm=.35)
def gentian():
    R = np.random.default_rng(60); M = Mesh(); c, a = disc(R, 9, .075, .5); c = np.vstack([[0, 0, 0], c])
    for j in range(len(c)):
        n = 9; a = np.arange(n) * 2.4 + R.random(); z = np.linspace(1.35, .75, n); d = np.column_stack([np.cos(a) * np.sin(z), np.cos(z), np.sin(a) * np.sin(z)]); leaves(M, np.repeat(c[j][None], n, 0) + UP * .003, d, R.uniform(.022, .036, n), .0125, [86, 116, 54], R, .16, 5, .25)
        if j % 10 in (8, 9): continue
        ax = unit(np.array([R.normal(0, .28), 1, R.normal(0, .28)])); b = c[j] + UP * .006; H = R.uniform(.044, .056); u = unit(np.cross(ax, [.3, .1, 1])); v = np.cross(ax, u); m = 40; an = np.arange(m) / m * 6.283
        rows, cols = [], []
        for t, r in ((0, .0030), (.12, .0045), (.30, .0066), (.55, .0090), (.78, .0112), (.88, .0128)): f = 1 + .05 * np.cos(an * 5); rows.append(b + ax * H * t + (np.cos(an)[:, None] * u + np.sin(an)[:, None] * v) * (r * f)[:, None]); k = .5 + .5 * np.cos(an * 5); cols.append(np.where((k > .93)[:, None] & (t < .8), np.array([86, 112, 96.]), mix(np.array([54, 66, 150.]), np.array([36, 44, 164.]), t)))
        k = np.abs(np.cos(an * 2.5)); small = np.abs(np.sin(an * 2.5)) > .955; ro = .0128 + .0150 * k ** .75 + .005 * small # five pointed lobes with a small tooth between
        for f, hh in ((.45, .055), (1, .045)): r = .0128 + (ro - .0128) * f; rows.append(b + ax * H * (.88 + hh * f * 1.6) + (np.cos(an)[:, None] * u + np.sin(an)[:, None] * v) * r[:, None] - ax * .003 * f * k[:, None]); cols.append(np.tile(np.array([34, 46, 172.]) if f < 1 else np.array([48, 62, 188.]), (m, 1)))
        p = np.concatenate(rows); M.add(p, grid(len(rows), m, True), np.concatenate(cols), 1)
        th = []; tc = [] # the inside of the throat, pale with green dots
        for t, r in ((.86, .0124), (.60, .0086), (.30, .005)): th.append(b + ax * H * t + (np.cos(an)[:, None] * u + np.sin(an)[:, None] * v) * r); tc.append(np.where(((np.sin(an * 5 + t * 40) > .3) & (R.random(m) < .7))[:, None], np.array([52, 74, 78.]), np.array([70, 82, 176.])) * (1 if t > .7 else .6))
        M.add(np.concatenate(th), grid(3, m, True), np.concatenate(tc), 1); p, i = tube(np.array([b + ax * H * .3, b + ax * H * .72]), [.0011, .0013], 6); M.add(p, i, [214, 214, 180], 1)
        for q in range(5): an_ = q / 5 * 6.283 + .6; dd = unit(ax + (np.cos(an_) * u + np.sin(an_) * v) * .35); ribbons(M, (b + (np.cos(an_) * u + np.sin(an_) * v) * .003)[None], dd[None], unit((np.cos(an_) * u + np.sin(an_) * v))[None], .017, .0042, 3, 0., np.array([[74, 98, 60.]]), np.array([[70, 70, 90.]]), keel=.2)
    grass(M, R, 60, .09, .07, .0018, .8, .5, [[112, 126, 62]], .2, 4); M.save('flower0.msh')
def alpenrose():
    R = np.random.default_rng(61); M = Mesh(); ns = 340; d = unit(R.normal(size=(ns * 3, 3)) * [1, .8, 1]); d = d[d[:, 1] > -.05][:ns]; ns = len(d); rad = np.array([.36, .46, .34]); T = d * rad * (R.uniform(.45, 1.12, ns) ** .7 * (1 + .16 * np.sin(d[:, 0] * 5 + 1) * np.cos(d[:, 2] * 4)))[:, None] + UP * .06
    for j in range(ns): # crooked stems from a few roots
        r0 = np.array([.05 * np.cos(j * 2.4), -.01, .05 * np.sin(j * 2.4)]) * R.uniform(.3, 1.2); e = np.linspace(0, 1, 7)[:, None]; P = r0 + (T[j] - r0) * e + (UP * -.10 * np.sin(e * np.pi)) * np.linalg.norm(T[j]) + np.vstack([[0, 0, 0], R.normal(0, .007, (5, 3)), [0, 0, 0]]); p, i = tube(P, np.linspace(.0044, .0014, 7), 5); M.add(p, i, np.array([112, 88, 68]) * R.uniform(.7, 1.1), 2)
    out = unit(T / rad); m = 17; k = np.repeat(np.arange(ns), m); s = np.tile(np.linspace(0, 1, m), ns); a = np.tile(np.arange(m) * 2.4, ns) + k; ax = unit(out + UP * .7); u = unit(np.cross(ax, [.31, .1, 1.])); v = np.cross(ax, u); rd = np.cos(a)[:, None] * u[k] + np.sin(a)[:, None] * v[k]; b = T[k] + ax[k] * (.040 * (s - .8))[:, None]; dd = unit(rd + ax[k] * (.15 + .75 * s)[:, None]); g = np.where((s < .22)[:, None], np.array([134, 112, 62.]), np.array([74, 98, 48.])) * R.uniform(.75, 1.2, (len(k), 1)); L = R.uniform(.024, .036, len(k)); depth = sm(.6, 1.0, np.linalg.norm((b - UP * .06) / rad, axis=1)) * .55 + .45; ribbons(M, b, dd, unit(ax[k] + rd * .3), L, L * .36, 3, .22, g * (.75 * depth)[:, None], g * (1.12 * depth)[:, None], tip=3.2, nrm=.15)
    fl = [j for j in range(ns) if out[j, 1] > .05 and R.random() < .30 and np.linalg.norm((T[j] - UP * .06) / rad) > .88]
    for j in fl: # clusters of bells
        n = R.integers(6, 11); c = T[j] + ax[j] * .012; a = np.arange(n) * 2.4 + R.random(); z = np.linspace(.15, 1.35, n); D = unit(ax[j] * np.cos(z)[:, None] + (np.cos(a)[:, None] * u[j] + np.sin(a)[:, None] * v[j]) * np.sin(z)[:, None]); col = np.array([212, 62, 104.]) * R.uniform(.85, 1.1)
        for q in range(n):
            w = D[q]; e1 = unit(np.cross(w, [.2, 1, .3])); e2 = np.cross(w, e1); an = np.arange(10) / 10 * 6.283; pr = [(0, .0014), (.006, .0032), (.012, .0046), (.0165, .0085)]; f = np.where(np.arange(10) % 2 == 0, 1.0, .80); p = np.concatenate([c + w * (.010 + h + (.0008 * (1 - f) * 10 * -1 if h > .015 else 0 * f)[:, None] if h > .015 else .010 + h) + (np.cos(an)[:, None] * e1 + np.sin(an)[:, None] * e2) * ((r * f) if h > .015 else np.full(10, r))[:, None] for h, r in pr]); cc = np.repeat(np.array([col * .8, col * .92, col * 1.05, col * 1.18 + 12]), 10, 0); M.add(p, grid(4, 10, True), cc, 1); p, i = tris(np.repeat((c + w * .016)[None], 4, 0), unit(w + R.normal(0, .22, (4, 3))), e1[None] * np.ones((4, 1)), .012, .0008); M.add(p, i, [226, 150, 160], 1)
        p, i = tris(np.repeat((c - ax[j] * .002)[None], n, 0), D, unit(np.cross(D, UP + .01)), .013, .0013); M.add(p, i, [150, 72, 70], 1)
    M.save('flower1.msh')
def arnica():
    R = np.random.default_rng(62); M = Mesh()
    for x, z, H in ((0, 0, .36), (.11, .05, .30), (-.07, .10, .25)):
        b = np.array([x, 0, z]); n = 6; a = np.arange(n) * 6.283 / n + R.random(); zt = R.uniform(1.15, 1.42, n); d = np.column_stack([np.cos(a) * np.sin(zt), np.cos(zt), np.sin(a) * np.sin(zt)]); leaves(M, np.repeat(b[None], n, 0) + UP * .004, d, R.uniform(.07, .11, n), .030, [112, 138, 66], R, .14, 8, .22)
        e = np.linspace(0, 1, 9)[:, None]; t = R.normal(0, .10, 3) * [1, 0, 1]; P = b + (UP * e + t * e ** 2) * H; p, i = tube(P, np.linspace(.0026, .0018, 9), 7); M.add(p, i, [128, 138, 82], 1); q = P[5]; a = R.random() * 6.28; d = np.array([[np.cos(a), .8, np.sin(a)], [-np.cos(a), .8, -np.sin(a)]]); leaves(M, q[None] * np.ones((2, 1)), unit(d), .045, .013, [118, 142, 70], R, .15, 6, .25); ax = unit(UP + t * 2.5 + R.normal(0, .18, 3)); c = P[-1] + ax * .010; head(M, R, c, ax, .033, 14, [242, 184, 26], [214, 138, 24], .0105, .26, .07); an = np.linspace(0, 6.283, 13); u = unit(np.cross(ax, [.31, .2, 1])); v = np.cross(ax, u); rg = np.cos(an[:-1])[:, None] * u + np.sin(an[:-1])[:, None] * v; p = np.concatenate([P[-1] + rg * .002, P[-1] + ax * .004 + rg * .0085, c + rg * .0100]); M.add(p, grid(3, 12, True), [104, 116, 62], 1)
        hr = 90; k = R.random(hr); q = b + (UP * k[:, None] + t * k[:, None] ** 2) * H; d = unit(R.normal(size=(hr, 3)) * [1, .2, 1]); p, i = tris(q, d, UP + 0 * d, .006, .0004); M.add(p, i, [190, 192, 150], 1)
    grass(M, R, 70, .12, .10, .0020, .7, .5, [[112, 126, 62]], .2, 4); M.save('flower2.msh')
def pasque():
    R = np.random.default_rng(63); M = Mesh()
    def fern(b, d, up, L): # leaf cut again and again
        d, up = unit(d), unit(up); s = unit(np.cross(d, up)); B, D, l = [], [], []
        for q in np.linspace(.25, 1, 7):
            for g in (1, -1):
                o = b + d * L * q - UP * L * .10 * q * q; w = unit(d * (.55 + .5 * q) + s * g * (1.15 - .7 * q)); m = L * .42 * (1.15 - q * .8); B.append(o); D.append(w); l.append(m)
                for q2 in (.35, .55, .75):
                    for g2 in (1, -1): B.append(o + w * m * q2); D.append(unit(w + np.cross(w, up) * g2 * .75)); l.append(m * .42)
        B, D, l = np.array(B), np.array(D), np.array(l); g = np.array([96, 124, 66.]) * R.uniform(.8, 1.15, (len(B), 1)); ribbons(M, B, D, np.repeat(up[None], len(B), 0), l, .0034, 3, .1, g * .85, g * 1.1, tip=2.4, nrm=.4); p, i = tube(np.array([b, b + d * L * .9 - UP * L * .08]), [.0011, .0005], 4); M.add(p, i, [120, 128, 76], 1)
    for j, (x, z, H, kind) in enumerate(((0, 0, .24, 0), (.10, -.05, .20, 0), (-.08, .07, .17, 0), (.04, .11, .27, 1))):
        b = np.array([x, -.003, z]); t = R.normal(0, .14, 3) * [1, 0, 1]; e = np.linspace(0, 1, 9)[:, None]; P = b + (UP * e + t * e ** 2) * H; p, i = tube(P, np.linspace(.0024, .0017, 9), 7); M.add(p, i, [136, 134, 92], 1); q = P[5]
        for k in range(3): a = k * 2.094 + j; fern(q, np.array([np.cos(a), .55, np.sin(a)]), np.array([-.4 * np.cos(a), 1, -.4 * np.sin(a)]), .055)
        for k in range(3): a = k * 2.094 + j + .8; fern(b, np.array([np.cos(a), .75, np.sin(a)]), np.array([-.6 * np.cos(a), 1, -.6 * np.sin(a)]), .085)
        ax = unit(UP + t * 2 + R.normal(0, .22, 3)); u = unit(np.cross(ax, [.31, .2, 1])); v = np.cross(ax, u); c = P[-1]
        if kind == 0:
            an = np.arange(6) * 1.0472 + R.random(); s = np.linspace(0, 1, 8); w = np.array([.30, .62, .88, 1, .98, .84, .55, .12]) * .0125
            for q, a in enumerate(an): d = np.cos(a) * u + np.sin(a) * v; sd = np.cross(ax, d); L = R.uniform(.028, .033); o = .0008 * (q % 2); PP = c + d * (L * np.sin(s * 1.25) * 1.02)[:, None] + ax * (L * (.62 * s ** 1.4) + o)[:, None]; p = np.stack([PP + sd * (w * f)[:, None] + ax * (abs(f) * w * .30)[:, None] for f in (-1, -.5, 0, .5, 1)], 1); cc = np.array([244, 243, 236.]) * (.90 + .10 * s[:, None, None]) * np.array([1, .985, .95, .985, 1])[None, :, None]; M.add(p.reshape(-1, 3), grid(8, 5), cc.reshape(-1, 3), 1)
            n = 130; a = np.arange(n) * 2.4; z_ = .15 + .75 * np.sqrt(np.arange(n) / n); d = unit(ax * np.cos(z_)[:, None] + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * np.sin(z_)[:, None]); L = np.where(z_ < .42, .0075, .0105); p, i = tris(np.repeat(c[None], n, 0), d, perp(d, R), L, .0007); M.add(p, i, [216, 196, 90], 1); dd = d; p, i = kites(c + d * L[:, None] * .82, dd, perp(dd, R), .0026, .0014); M.add(p, i, np.repeat(np.where((z_ < .42)[:, None], np.array([150, 160, 84.]), np.array([238, 186, 40.])), 4, 0), 1)
        else: # the seed head: a silvery mop
            n = 190; d = unit(R.normal(size=(n, 3)) + ax * .5); ribbons(M, c + d * .003, d, perp(d, R), R.uniform(.026, .042, n), .0011, 5, .75, np.tile([150., 130, 104], (n, 1)), np.tile([220., 216, 204], (n, 1)), curl=R.normal(0, .12, (n, 3)))
    grass(M, R, 60, .12, .08, .0018, .7, .5, [[112, 126, 62]], .2, 4); M.save('flower3.msh')
def crease(p, i, deg=32):
    """normals that stay apart where faces meet at more than so many degrees"""
    f = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]]); u = unit(f); v = i.ravel(); o = np.argsort(v, kind='stable'); st = np.searchsorted(v[o], np.arange(len(p) + 1)); cnt = np.diff(st); rep = cnt[v]; c = np.repeat(np.arange(len(v)), rep); off = np.arange(len(c)) - np.repeat(np.cumsum(rep) - rep, rep); other = o[st[v[c]] + off] // 3; ok = (u[c // 3] * u[other]).sum(1) > np.cos(np.radians(deg)); n = np.zeros((len(v), 3))
    for k in range(3): n[:, k] = np.bincount(c[ok], f[other[ok], k], len(v))
    n = unit(n); key = np.column_stack([v, np.round(n * 200).astype('i8')]); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return v[first], n[first], inv.reshape(-1, 3)
def stone(k):
    R = np.random.default_rng(80 + k); size = np.array([[.17, .10, .13], [.34, .19, .25], [.50, .30, .40], [.78, .48, .56]])[k]; s = size.max(); T = rot(R.normal(size=3), np.array(R.normal(0, .14))).T; bed = T[1] # beds of limestone, broken along joints, edges chipped, worn by rain
    N, D = [], []
    for ax in range(3):
        for sg in (1, -1): n = T[ax] * sg; N.append(unit(n + R.normal(0, .06 if ax == 1 else .18, 3))); D.append(size[ax] * R.uniform(.88, 1.0))
    for j in range(5): n = unit((R.normal(size=3) * [1, .7, 1]) @ T); N.append(n); D.append(np.abs((T @ n) * size).sum() * R.uniform(.66, .80))
    N, D = np.array(N), np.array(D); g0 = lambda p: (p @ N.T - D).max(1); q0, _ = flesh(g0, (-size * 1.4, size * 1.4), s / 14)
    M2 = unit(N[R.integers(0, len(N), 26)] * R.uniform(.4, 1, (26, 1)) + N[R.integers(0, len(N), 26)] + R.normal(0, .12, (26, 3))); D2 = (q0 @ M2.T).max(0) - s * R.uniform(.015, .085, 26); steps = []
    for j in range(4): J = unit(T[0] * R.choice([-1, 1]) * R.uniform(.3, 1) + T[2] * R.choice([-1, 1]) * R.uniform(.3, 1)); steps.append((J, (q0 @ J).max() * R.uniform(.50, .80), size[1] * R.uniform(-.1, .75), R.choice([1, 1, -1])))
    def f(p):
        w = np.column_stack([fbm(p * 4 / s + 9 * c, c + k, 2) for c in range(3)]) - .5; q = p + w * s * .07; d = np.maximum((q @ N.T - D).max(1), (q @ M2.T - D2).max(1)); y = q @ bed
        for J, h2, h1, sg in steps: d = np.maximum(d, np.minimum(y * sg - h1, q @ J - h2))
        v = np.column_stack([y * 15 / s, 0 * y + k, 0 * y]); d = d + sm(.62, .80, vn(v, 5)) * .016 * s * sm(.3, .6, vn(p * 5 / s, 6)) # seams between the beds
        a = fbm(p * 7 / s, 11 + k, 3); d = d + np.abs(a - .5) * -.050 * s + .012 * s + (fbm(p * 24 / s, 14 + k, 2) - .5) * .016 * s; return d + sm(.74, .86, vn(p * 20 / s, 21 + k)) * .010 * s
    h = (size[0] * size[1] * 8 + size[0] * size[2] * 8 + size[1] * size[2] * 8) ** .5 / [58, 76, 86, 92][k]; b = size * 1.3; p, i = flesh(f, (-b, b), h); fn = unit(mshio.normals(p, i).astype(float)); fn = fn * np.sign(((f(p + fn * h) - f(p - fn * h)))[:, None] + 1e-9); y0 = -p[:, 1].min() - .30 * size[1]
    ao = np.clip(f(p + fn * .07 * s) / (.07 * s), 0, 1); ao2 = np.clip(f(p + fn * .018 * s) / (.018 * s), 0, 1); w = fbm(p * 4 / s, 31 + k, 3); g = fbm(p * 40 / s, 41 + k, 2); upn = fn[:, 1]; sp = vn(p * 90 / s, 77)
    c = mix(np.array([146, 142, 133.]), np.array([178, 173, 162.]), sm(.3, .7, w)[:, None]) * (.82 + .36 * g)[:, None]; fresh = sm(.58, .66, fbm(p * 2.4 / s + 5, 51 + k, 2)) * sm(.5, -.2, upn); c = mix(c, np.array([190, 172, 142.]), fresh[:, None] * .6)
    li = fbm(p * 13 / s, 61 + k, 3) + (sp - .5) * .10; c = mix(c, np.array([74, 73, 69.]), (sm(.55, .62, li) * sm(-.3, .5, upn) * .72)[:, None]); c = mix(c, np.array([202, 200, 188.]), (sm(.62, .66, fbm(p * 18 / s + 3, 71, 2) + (sp - .5) * .08) * .55)[:, None]); c = mix(c, np.array([186, 126, 52.]), (sm(.76, .80, fbm(p * 20 / s + 8, 81, 2)) * sm(.1, .6, upn) * .8)[:, None]); streak = sm(.60, .72, vn(np.column_stack([p[:, 0] * 22 / s, p[:, 1] * 2.5 / s, p[:, 2] * 22 / s]), 91)) * sm(.45, .1, np.abs(upn)); c = mix(c, np.array([92, 92, 90.]), streak[:, None] * .5)
    c = mix(c, np.array([92, 94, 60.]), (sm(.10 * s, -.02 * s, p[:, 1] + y0 - .05 * s * w) * sm(.4, .6, w) * .6)[:, None]) * (.46 + .30 * ao + .26 * ao2)[:, None]; v, n, j = crease(p, i); M = Mesh(); M.add(p[v] + UP * y0, j, c[v], 0, n); M.save(f'stone{k}.msh')
if __name__ == '__main__':
    k = sys.argv[1] if len(sys.argv) > 1 else 'all'; v = [int(sys.argv[2])] if len(sys.argv) > 2 else range(4)
    for i in v:
        if k in ('tuft', 'all'): tuft(i)
        if k in ('flower', 'all'): [gentian, alpenrose, arnica, pasque][i]()
        if k in ('stone', 'all'): stone(i)
