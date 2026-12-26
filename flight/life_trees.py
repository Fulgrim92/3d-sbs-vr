"""Spruce, broadleaf tree and shrub, height 1, in three finenesses that share one skeleton: every bough (spruce) or spray (leaf) keeps its place, its colour and its area.
python life_trees.py [spruce|leaf|shrub] [number]"""
import sys
from life_lib import *
BARK_S, BARK_B, DEAD = np.array([104, 90, 78.]), np.array([128, 124, 114.]), np.array([122, 114, 104.])
CAL = {} # (name, fineness) -> (area, red, green, blue): found by measuring pictures, see calibrate()
def cal(n, l): return CAL.get(f'{n}{"abc"[l]}', (1, 1, 1, 1))
def trunk(M, P, r, sides, col, seed, groove=.10):
    p, i = tube(P, r, sides, False); c = np.repeat(P, sides, 0); d = p - c; k = vn(p * [160, 26, 160], seed) if sides > 5 else np.full(len(p), .5); p = c + d * (1 + groove * (k[:, None] - .5) * 2); M.add(p, i, col * (.62 + .7 * k[:, None]), 2)
# ---------------------------------------------------------------- spruce. All lengths as parts of the height (1 = about 25 m)
SPRUCE = [dict(t0=.05, bare=0, dead=8, wh=43, nb=7, pw=.90, lean=.004), dict(t0=.20, bare=.10, dead=26, wh=38, nb=7, pw=.80, lean=.012), dict(t0=.08, bare=.02, dead=14, wh=46, nb=6, pw=.72, lean=.006), dict(t0=.13, bare=.06, dead=20, wh=40, nb=7, pw=1.0, lean=.016)]
def spruce(v):
    K = SPRUCE[v]; R = np.random.default_rng(100 + v); t0 = K['t0']; bend = R.random() * 6.3
    ax = lambda y: np.stack([np.cos(bend) * K['lean'] * np.sin(np.asarray(y) * 2.6) , np.asarray(y, float), np.sin(bend) * K['lean'] * np.sin(np.asarray(y) * 2.6)], -1); rad = lambda y: .0105 * (1 - np.asarray(y)) ** .85 + .0007 + .006 * np.exp(-np.asarray(y) * 45)
    u = np.arange(K['wh']) / K['wh']; yw = t0 + (.985 - t0) * (1 - (1 - u) ** 1.18); B = []
    for k, y in enumerate(yw):
        t = (y - t0) / (1 - t0); a0 = R.random() * 6.28; n = K['nb'] if t < .75 else 5
        for j in range(n + (R.random() < .5)): B.append((min(.988, y + (R.random() - .5) * .016 * (1 - t)), a0 + (j + (R.random() - .5) * .5) / n * 6.283, 1.))
        if t < .9 and t > .02: # small boughs between the whorls
            for j in range(2): B.append((y + .010, R.random() * 6.28, .55 + .2 * R.random()))
    y, a, q = np.array(B).T; t = np.clip((y - t0) / (1 - t0), 0, 1); prof = (1 - t) ** K['pw'] * (.86 + .14 * sm(0, .10, t)) * (1 + .05 * np.sin(t * 31 + v) + .04 * np.sin(t * 13)) # outline
    side = 1 + .06 * np.sin(a * 2 + v * 2) + .05 * np.sin(a * 3 + t * 9); L = .192 * prof * side * q * (.84 + .22 * R.random(len(y))) * np.where(R.random(len(y)) < .05, .55, 1) + .008; nB = len(y); cap = .150 * (1 - t) ** (K['pw'] * .5); L = np.where(L > cap * .85, cap * (.85 + .15 * np.tanh((L / cap - .85) / .15)), L)
    if v == 3: L *= 1 - .45 * sm(.9, .2, np.abs(np.angle(np.exp(1j * (a - 2.)))) ) * sm(.06, .02, np.abs(t - .34)) # a gap where a bough broke
    rise = mix(-.10, .95, t ** 1.6) + R.normal(0, .07, nB); droop = mix(.62, .20, t) * R.uniform(.8, 1.25, nB); up = mix(.34, .15, t) # old boughs hang and lift their tips
    O = ax(y); H = np.stack([np.cos(a), 0 * a, np.sin(a)], 1); X = np.stack([-np.sin(a), 0 * a, np.cos(a)], 1); curl = R.normal(0, .10, nB)
    def bough(b, s): s = np.asarray(s)[..., None]; l = L[b][..., None]; return O[b] + l * (H[b] * s * (1 - .06 * s) + X[b] * curl[b][..., None] * s * s + UP * (rise[b][..., None] * s - droop[b][..., None] * s ** 1.6 + up[b][..., None] * s ** 4))
    Rt = .165 * np.maximum((1 - np.clip((np.linspace(0, 1, 99) - t0) / (1 - t0), 0, 1)) ** K['pw'], .02)
    def shade(p, own): # daylight inside the crown: less towards the trunk and under the boughs
        d = np.hypot(p[:, 0] - ax(p[:, 1])[:, 0], p[:, 2] - ax(p[:, 1])[:, 2]) / (np.interp(p[:, 1], np.linspace(0, 1, 99), Rt) + .006); return (.36 + .64 * sm(.12, .88, d)) * own
    def nor(p, extra): c = ax(p[:, 1]); d = p - c; d[:, 1] = 0; return unit(unit(d) * .75 + UP * .42 + extra)
    # second order: twigs along both sides of a bough, hanging the more the older it is
    b, s = [], []
    for k in range(nB): n = max(4, int(L[k] / .0062)); b.append(np.repeat(k, 2 * n)); s.append(np.tile((np.arange(n) + .5) / n * .93 + .07, 2))
    b = np.concatenate(b); s = np.concatenate(s); n2 = len(b); sg = np.concatenate([np.repeat([1., -1], len(x) // 2) for x in np.split(b, np.unique(b, return_index=True)[1][1:])]); s = np.clip(s + R.normal(0, .006, n2), .05, 1)
    A = bough(b, s); T = unit(bough(b, s + .02) - bough(b, s - .02)); l2 = L[b] * .40 * (1 - s) ** .62 * sm(-.12, .30, s) * R.uniform(.65, 1.2, n2) + .0065; l2 = np.minimum(l2, .046)
    old = mix(.95, .15, t[b]) * R.uniform(.5, 1.3, n2); an = mix(1.0, .62, s) + R.normal(0, .12, n2); D = unit(T * np.cos(an)[:, None] + X[b] * (sg * np.sin(an))[:, None]) # first way of the twig, then it hangs
    def twig(k, e): e = np.asarray(e)[:, None]; l = l2[k][:, None]; o = old[k][:, None]; return A[k] + l * (D[k] * e * (1 - .28 * o * e) - UP * o * e ** 1.5 * .80)
    tone = R.normal(0, 1, nB); young = sm(.55, 1, s) # colour: bluish or yellowish boughs, fresh tips
    def paint(k, e, own, g): o = b[k]; f = np.clip(sm(.55, 1.05, e) * .75 + young[k] * .25, 0, 1); c = 122 + 7 * tone[o][:, None] * [1.2, .8, -.6] + f[:, None] * np.array([44, 40, 6]) + g[:, None] * [15, 14, 11]; return c * shade(twig(k, e), own)[:, None] ** .75
    cone_b = np.flatnonzero((t > .70) & (t < .95) & (q > .9)); out = []
    for lod in range(3):
        M = Mesh(); ys = np.concatenate([[-.004, 0, .01, .03], np.linspace(.07, .995, [22, 9, 3][lod])]) if lod < 2 else np.array([-.004, .35, .97]); trunk(M, ax(ys), rad(np.maximum(ys, 0)) * (1 if lod < 2 else 1.2), [12, 6, 3][lod], BARK_S * (.8 if lod else 1), v)
        G = np.random.default_rng(v * 7 + lod)
        if lod < 2: # wood of the boughs and dry ones below
            ns = [6, 2][lod]; e = np.linspace(0, .96 if lod == 0 else .8, ns)
            for k in (range(nB) if lod == 0 else np.flatnonzero((t < .5) & (q > .9))): P = bough(np.full(ns, k), e); p, i = tube(P, np.linspace(.0016, .0003, ns) * (.35 + 8 * L[k]) * (1 if lod == 0 else 1.3), 4 - lod, False); M.add(p, i, BARK_S * .72 * np.repeat(mix(.65, 1, e), 4 - lod)[:, None], 2)
            GD = np.random.default_rng(v + 50)
            for k in range(K['dead']):
                yy = GD.uniform(max(.02, K['bare'] * .5), t0 + .06); aa = GD.random() * 6.28; ll = GD.uniform(.02, .075); h = np.array([np.cos(aa), 0, np.sin(aa)]); xx = np.array([-np.sin(aa), 0, np.cos(aa)]); e = np.linspace(0, 1, 5); P = ax(yy) + ll * (h * e[:, None] - UP * (.35 * e ** 1.5)[:, None] + xx * (GD.normal(0, .12) * e ** 2)[:, None]); p, i = tube(P if lod == 0 else P[::2], np.linspace(.0011, .0002, 5)[::1 if lod == 0 else 2] * (1 if lod == 0 else 1.3), 4 - lod, False); M.add(p, i, DEAD, 2)
                if lod == 0:
                    e = GD.uniform(.25, 1, 16); base = np.stack([np.interp(e, np.linspace(0, 1, 5), P[:, c]) for c in range(3)], 1); d = unit(h * .8 + xx * GD.choice([-1, 1], 16)[:, None] - UP * GD.uniform(.1, .7, 16)[:, None]); p, i = tris(base, d, perp(d, GD), GD.uniform(.006, .02, 16), .0006); M.add(p, i, DEAD * .95, 2)
        if lod == 0:
            m = np.maximum(3, (l2 / .0038).astype(int)); k = np.repeat(np.arange(n2), m); e = np.concatenate([(np.arange(x) + .6) / x for x in m]); w = np.tile([1., -1], len(k) // 2 + 1)[:len(k)]; q0 = twig(k, e); f = unit(twig(k, e + .03) - twig(k, e - .03)); sd = unit(np.cross(f, UP + X[b[k]] * .01))
            z = G.uniform(.35, .95, len(k)); d = unit(f * np.cos(z)[:, None] + sd * (w * np.sin(z))[:, None] - UP * (.30 * old[k] * G.uniform(.2, 1.8, len(k)))[:, None] + G.normal(0, .10, (len(k), 3))); ll = .0102 * G.uniform(.7, 1.35, len(k)) * mix(1.05, .8, e)
            W = unit(np.cross(d, unit(UP + G.normal(0, .55, (len(k), 3))))); p, i = tris(q0, d, W, ll, ll * .29); own = np.clip(.78 + .3 * e, 0, 1.05); g = G.normal(0, 1, len(k)); c0 = paint(k, e, own, g); c1 = c0 * 1.13 + 3; n = nor(q0, sd * w[:, None] * .22 + G.normal(0, .20, (len(k), 3))); M.add(p, i, np.stack([c0 * .9, c0 * .9, c1], 1).reshape(-1, 3), 1, np.repeat(n, 3, 0)); area0 = np.bincount(b[k], ll * ll * .29 / 2, nB)
            nt = 26 # the leader
            e = G.random(nt); d = unit(G.normal(0, 1, (nt, 3)) * [1, .3, 1] + UP * .9); p, i = tris(ax(.955 + .043 * e), d, perp(d, G), .012 * (1.1 - e), .0024); M.add(p, i, 140, 1, np.repeat(unit(d + UP * .3), 3, 0)); d = UP[None]; p, i = tris(ax(np.array([.975])), d, X[:1], .025, .0022); M.add(p, i, 135, 1, np.repeat(d, 3, 0))
            for j in range(64): # cones hang from the ends of high boughs
                o = G.choice(cone_b); P = bough(np.array([o]), np.array([G.uniform(.55, .98)]))[0] - UP * .0008; l = G.uniform(.0042, .0062); w = l * .125; P = P + G.normal(0, .0016, 3) * [1, 0, 1]; p, i = tube(P - UP * np.array([0, .18, .62, 1])[:, None] * l, np.array([.35, 1, .95, .2]) * w, 6); M.add(p, i, mix(np.array([122, 82, 48.]), [150, 112, 70], G.random()) * (.85 + .3 * G.random((len(p), 1))), 2)
        elif lod == 1: # one blade for every second twig, broad enough to cover the same
            k = np.arange(n2); k = k[(k + b) % 2 == 0]; e = np.full(len(k), .5); q0 = A[k] - D[k] * l2[k][:, None] * .05; d = twig(k, e * 0 + 1.12) - q0; ll = np.linalg.norm(d, axis=1); d = d / ll[:, None]; W = unit(np.cross(d, unit(UP + X[b[k]] * sg[k][:, None] * .9 + G.normal(0, .5, (len(k), 3))))); ar = np.bincount(b[k], ll * .5, nB); wd = (area0 / np.maximum(ar, 1e-9))[b[k]]; wd = np.clip(wd * cal(f'spruce{v}', 1)[0], .002, .014) * G.uniform(.75, 1.25, len(k))
            p, i = tris(q0 , d, W, ll, wd); c0 = paint(k, e, .93, G.normal(0, .6, len(k))) * cal(f'spruce{v}', 1)[1:]; c0, c1 = c0 * .90, c0 * 1.14; n = nor(twig(k, e), X[b[k]] * sg[k][:, None] * .22 + G.normal(0, .16, (len(k), 3))); M.add(p, i, np.stack([c0, c0, c1], 1).reshape(-1, 3), 1, np.repeat(n, 3, 0)); d = UP[None]; p, i = tris(ax(np.array([.945])), d, X[:1], .055, .006); M.add(p, i, 135, 1, np.repeat(d, 3, 0))
        else: # a hanging roof of two blades for every bough
            k = np.flatnonzero(L > .012); P0 = bough(k, np.full(len(k), .10)); P1 = bough(k, np.full(len(k), 1.03)); w = np.minimum(L[k] * .36, .040) * np.sqrt(area0[k] / np.maximum(L[k] ** 2 * .36, 1e-9)).clip(.75, 1.35) * cal(f'spruce{v}', 2)[0]; mid = bough(k, np.full(len(k), .50)); sag = old_b = mix(.95, .15, t[k]) * .62
            p, idx, c, n = [], [], [], []
            for sgn in (1, -1): # triangle: root, tip, hanging side
                E = mid + X[k] * (w * sgn)[:, None] - UP * (w * sag)[:, None] - H[k] * (L[k] * .08 * sgn)[:, None]; q3 = np.stack([P0, P1, E], 1); p.append(q3.reshape(-1, 3)); cc = (122 + 7 * tone[k][:, None] * [1.2, .8, -.6]) * cal(f'spruce{v}', 2)[1:]; c.append(np.stack([cc * .62, cc * 1.0 + [38, 34, 5], cc * .80 + [10, 9, 2]], 1).reshape(-1, 3)); n.append(np.repeat(nor(mid, X[k] * sgn * .25), 3, 0))
            p = np.concatenate(p); M.add(p, np.arange(len(p)).reshape(-1, 3), np.concatenate(c), 1, np.concatenate(n)); d = UP[None]; p, i = tris(ax(np.array([.93])), d, X[:1], .07, .010); M.add(p, i, 125, 1, np.repeat(d, 3, 0))
        out.append(M)
    p = out[0].get()[0]; r = np.hypot(p[:, 0], p[:, 2]).max(); top = p[:, 1].max()
    for M, l in zip(out, 'abc'): q = M.get()[0]; tp = q[:, 1].max(); sc = np.array([.16 / r, 1 / tp, .16 / r]); M.save(f'spruce{v}_{l}.msh', lambda p: p * sc)
# ---------------------------------------------------------------- broad leaves
LEAF = [dict(y0=.12, tr=.26, n=520, sh=(.30, .44, .56), lump=.15, bark=BARK_B, leaf=.0100, multi=1, lobes=22), dict(y0=.24, tr=.40, n=520, sh=(.30, .38, .62), lump=.22, bark=BARK_B * [.82, .80, .78], leaf=.0106, multi=1, lobes=22), dict(y0=.08, tr=.20, n=540, sh=(.30, .46, .54), lump=.10, bark=BARK_B * [.95, .97, 1], leaf=.0098, multi=1, lobes=22), dict(y0=.20, tr=.34, n=520, sh=(.30, .40, .60), lump=.28, bark=BARK_B * [.75, .73, .70], leaf=.0106, multi=1, lobes=22)]
SHRUB = [dict(y0=.02, tr=.0, n=260, sh=(.55, .42, .58), lump=.26, bark=np.array([112, 98, 82.]), leaf=.027, multi=7, lobes=13), dict(y0=.02, tr=.0, n=230, sh=(.55, .36, .64), lump=.34, bark=np.array([122, 112, 100.]), leaf=.030, multi=9, lobes=11)]
def broad(v, K, name, RAD):
    R = np.random.default_rng(300 + v + (50 if RAD > .4 else 0)); rx, dn, uph = K['sh']; cy = K['y0'] + (1 - K['y0']) * dn / (dn + uph); hd, hu = cy - K['y0'], 1 - cy; sh = R.random(3) * 40
    c0 = np.array([0, cy, 0]); el = np.array([rx, 1, rx]); nL = K['lobes']; g = np.arange(nL) + .5; ph = np.arccos(1 - 2 * g / nL); th = g * 2.39996 + v; LD = np.stack([np.sin(ph) * np.cos(th), np.cos(ph), np.sin(ph) * np.sin(th)], 1); LD = unit(LD + R.normal(0, .16, LD.shape))
    LR = rx * R.uniform(.30, .46, nL) * (1.25 - .25 * np.abs(LD[:, 1])); half = np.stack([np.full(nL, rx), np.where(LD[:, 1] > 0, hu, hd), np.full(nL, rx)], 1); LC = c0 + LD * (half - LR[:, None]) * R.uniform(1 - K['lump'], 1.02, (nL, 1)); LC = np.vstack([LC, c0 + [0, hu * .25, 0], c0 - [0, hd * .2, 0]]); LR = np.append(LR, [rx * .5, rx * .45]) # billows of leaves round a dim middle
    def lobe(p): e = np.linalg.norm(p[:, None] - LC[None], axis=2) / LR; j = e.argmin(1); return e[np.arange(len(p)), j], j
    N = 30000; j = R.choice(len(LR), N, p=LR ** 2 / (LR ** 2).sum()); f = R.random(N) ** .26; Q = LC[j] + unit(R.normal(size=(N, 3))) * (LR[j] * f)[:, None]; dep = lobe(Q)[0]; ok = (Q[:, 1] > K['y0']) & (dep > .5) & ((dep > .74) | (R.random(N) > .8)); Q, dep = Q[ok], dep[ok]
    ds = (RAD * RAD * 1. / K['n']) ** .5 * 1.7
    for tries in range(9): # spacing that gives the wanted number
        keep = []; W_ = np.array([1, 1.3, 1])
        for k in range(len(Q)):
            if not keep or ((Q[keep] - Q[k]) ** 2 @ W_).min() > (ds * mix(1.3, .95, min(1, dep[k]))) ** 2: keep.append(k)
        if abs(len(keep) / K['n'] - 1) < .05: break
        ds *= (len(keep) / K['n']) ** .45
    Q = Q[keep]; dep = dep[keep]; nS = len(Q)
    # skeleton: every spray joins the nearest wood that leads down to the trunk
    if K['multi'] == 1: ty = np.linspace(-.005, K['tr'] + .30, 16); tw = R.normal(0, .006, (16, 2)).cumsum(0) * np.linspace(0, 1, 16)[:, None]; nodes = [np.array([a, y, b_]) for y, (a, b_) in zip(ty, tw)]; par = [-1] + list(range(15)); cost = list(ty * .2); lo = K['tr'] * .75
    else:
        nodes, par, cost = [np.array([0, -.01, 0])], [-1], [0.]; lo = 0
        for j in range(K['multi']): a = R.random() * 6.28; q = R.uniform(.05, .22); nodes += [np.array([np.cos(a) * .03, 0, np.sin(a) * .03]), np.array([np.cos(a) * q * .6, .16, np.sin(a) * q * .6]), np.array([np.cos(a) * q, .30, np.sin(a) * q])]; m = len(nodes); par += [0, m - 3, m - 2]; cost += [.02, .1, .2]
    ends = []
    for k in np.argsort(np.linalg.norm((Q - [0, K['tr'] if K['multi'] == 1 else 0, 0]) * [1, .8, 1], axis=1)):
        nn = np.array(nodes); dv = Q[k] - nn; dd = np.linalg.norm(dv, axis=1); steep = dv[:, 1] / (dd + 1e-9); bad = (nn[:, 1] < lo) * 9 + np.where(steep < -.25, 1.2 * -steep, 0); j = int(np.argmin(dd * (1 + bad) + .42 * np.array(cost))); a = nn[j]; g = a - nn[par[j]] if par[j] >= 0 else UP; g = unit(g[None])[0]; m = max(1, int(dd[j] / (.055 if RAD < .4 else .10))); last = j
        for e in np.arange(1, m + 1) / m: # leaves its parent along it, then bends up to the light
            p = a + dv[j] * e + (g * .35 + UP * .22) * dd[j] * e * (1 - e) + (R.normal(0, .035, 3) * dd[j] if e < 1 else 0); nodes.append(p); par.append(last); cost.append(cost[last] + dd[j] / m); last = len(nodes) - 1
        ends.append((k, last))
    X_ = np.array(nodes); par = np.array(par); load = np.zeros(len(X_)); 
    for k, e in ends: load[e] += 1
    for k in range(len(X_) - 1, 0, -1): load[par[k]] += load[k]
    r = (.00105 if RAD < .4 else .0032) * np.maximum(load, .5) ** (.46 if RAD < .4 else .38)
    if K['multi'] == 1: r *= .85; r[0] *= 1.45; r[1] *= 1.12
    end = np.empty(nS, int); 
    for k, e in ends: end[k] = e
    # sprays: flat layers of twigs, leaves on them; the whole crown carries lumps of light and shade
    size = ds * mix(.95, 1.30, R.random(nS)); tone = R.normal(0, 1, nS)
    def light(p): # open to the sky: far from the middle, not under neighbours
        f, j = lobe(p); e = np.linalg.norm((p - c0) / [rx, max(hu, hd), rx], axis=1); return np.clip((.30 + .70 * sm(.45, 1.12, f)) * (.45 + .55 * sm(.30, .95, e)) * (1 + .10 * out(p)[:, 1]), .2, 1.1)
    def out(p): j = lobe(p)[1]; return unit(unit(p - LC[j]) * .85 + unit((p - c0) / [rx, max(hu, hd), rx]) * .8)
    S_n = unit(out(Q) * .85 + UP * .38)
    outs = []; LF = K['leaf']; nl = int(round((50000 if RAD < .4 else 34000) / nS)); G = np.random.default_rng(v + 900); k = np.repeat(np.arange(nS), nl); ntw = 13
    # twigs of a spray
    ta = G.random((nS, ntw)) * 6.283; tl = size[:, None] * G.uniform(.55, 1.12, (nS, ntw)); tu = G.normal(.10, .34, (nS, ntw)); e1 = unit(np.cross(S_n, UP + [.01, 0, 0])); e2 = np.cross(S_n, e1); pl = unit(UP * 1.0 + S_n * .55) # layers lie nearly level
    f1 = unit(np.cross(pl, [.3, .1, 1.])); f2 = np.cross(pl, f1); TD = unit(f1[:, None] * np.cos(ta)[..., None] + f2[:, None] * np.sin(ta)[..., None] + S_n[:, None] * .45 + pl[:, None] * tu[..., None])
    j = G.integers(0, ntw, len(k)); e = G.random(len(k)) ** .62; base = Q[k] + TD[k, j] * (tl[k, j] * e)[:, None] - UP * (tl[k, j] * e * e * .30)[:, None] + G.normal(0, .0035 if RAD < .4 else .012, (len(k), 3)) * [1, .6, 1]
    d = unit(TD[k, j] * .7 + G.normal(0, .55, (len(k), 3)) - UP * .35 + S_n[k] * .15); L = LF * G.uniform(.72, 1.3, len(k)); nf = unit(UP * .85 + S_n[k] * .55 + G.normal(0, .42, (len(k), 3))); W = unit(np.cross(d, nf)); fold = np.cross(W, d) * (L * .09)[:, None]
    lum = light(base); wob = G.normal(0, 1, len(k)); lc = (126 + 6 * tone[k][:, None] * [1.3, .8, -.3] + wob[:, None] * [11, 10, 9]) * lum[:, None] ** .8 + (sm(.6, 1, e) * lum * 20)[:, None] * [1, 1, .2]; ln = unit(out(base) * .80 + UP * .26 + nf * .22 + G.normal(0, .16, (len(k), 3))); ar0 = np.bincount(k, L * L * .80 / 2, nS)
    for lod in range(3):
        M = Mesh(); G = np.random.default_rng(v + 31 * lod); mn = [0, .0022, .0062][lod] * (1 if RAD < .4 else 2.4); sides = [10, 5, 3][lod]
        ch = [[] for _ in X_]
        for a in range(1, len(X_)): ch[par[a]].append(a)
        start = [0] if K['multi'] == 1 else list(ch[0]); st = [(par[a] if a else -1, a) for a in start]
        while st: # chains: follow the thickest child
            p0, a = st.pop(); chain = [p0] if p0 >= 0 else []
            while True:
                chain.append(a); c = sorted(ch[a], key=lambda q: -r[q]); st += [(a, q) for q in c[1:]]
                if not c: break
                a = c[0]
            ra = r[chain].copy(); 
            if p0 >= 0: ra[0] = min(ra[0], ra[1] * 1.25)
            good = ra > mn; 
            if good.sum() < 2: continue
            m = int(np.flatnonzero(good)[-1]) + 1; m = max(m, 2); Pc, ra = X_[chain][:m], ra[:m]; st_ = [1, 2, 4][lod]
            if m > 3 and lod: s_ = np.unique(np.r_[np.arange(0, m, st_), m - 1]); Pc, ra = Pc[s_], ra[s_]
            if lod == 0 and m > 2: tt = np.arange(m); uu = np.linspace(0, m - 1, 2 * m - 1); from scipy.interpolate import CubicSpline; Pc = CubicSpline(tt, Pc)(uu); ra = np.interp(uu, tt, ra)
            sd = max(3, min(sides, int(3 + ra.max() / (.0016 if RAD < .4 else .005)))); lm = np.repeat(light(Pc) * .55 + .45, sd)[:, None]
            p, i = tube(Pc, ra, sd, False); kn = vn(p * [70, 30, 70], v); M.add(p, i, K['bark'] * (.78 + .4 * kn[:, None]) * np.clip(lm, 0, 1), 2)
        if lod == 0:
            q0 = np.repeat(Q[:, None], ntw, 1).reshape(-1, 3); td = TD.reshape(-1, 3); ll = tl.reshape(-1); sd = perp(td, G); p, i = tris(q0, unit(td - UP * .2), sd, ll * .95, .0011 if RAD < .4 else .0036); M.add(p, i, K['bark'] * .75, 2)
            p, i = kites(base, d, W, L, L * .80, .45, fold); c = np.stack([lc * .90, lc, lc * 1.05, lc], 1).reshape(-1, 3); M.add(p, i, c, 1, np.repeat(ln, 4, 0))
        else: # fewer, larger leaves with the same area for every spray
            m = [int(7400 / nS), 1][lod - 1]; kk = np.repeat(np.arange(nS), m); G2 = np.random.default_rng(v + 5); pick = np.concatenate([G2.permutation(nl)[:m] + a * nl for a in range(nS)]); q0 = base[pick]
            if lod == 2: q0 = Q[kk] + (q0 - Q[kk]) * .3
            a_ = (ar0 / m)[kk] * cal(f'{name}{v}', lod)[0]; L2 = np.sqrt(a_ * 2 / (.85 if lod == 1 else 1.0)) * G.uniform(.8, 1.2, len(kk)); nn = unit(ln[pick] * 1.0 + UP * .35 + G.normal(0, [.45, .35][lod - 1], (len(kk), 3))); dd = unit(np.cross(nn, unit(G.normal(size=(len(kk), 3))))); W2 = np.cross(nn, dd); q0 = q0 - dd * L2[:, None] * .40; p, i = tris(q0, dd, W2, L2, L2 * (.85 if lod == 1 else 1.0)); 
            cc = np.array([lc[a * nl:(a + 1) * nl].mean(0) for a in range(nS)])[kk]; cc = mix(cc, lc[pick], [.75, .35][lod - 1]) * cal(f'{name}{v}', lod)[1:]; q3 = p; l3 = light(q3)[:, None]; l0 = np.repeat(lum[pick], 3)[:, None]; c = np.repeat(cc, 3, 0) * np.clip(l3 / l0, .6, 1.4) ** .5; n3 = unit(out(q3) * .85 + UP * .26 + np.repeat(nn, 3, 0) * .22); M.add(p, i, c, 1, n3)
        outs.append(M)
    p = outs[0].get()[0]; rr = np.hypot(p[:, 0], p[:, 2]).max()
    for M, l in zip(outs, 'abc'): q = M.get()[0]; tp = q[:, 1].max(); sc = np.array([RAD / rr, 1 / tp, RAD / rr]); M.save(f'{name}{v}_{l}.msh', lambda p: p * sc)
def measure(name, H):
    def look(l, sun): a = [x for y, p, d in ((30, 8, 6), (150, -8, 6), (200, 50, 6), (290, 15, 6)) for x in (f'{OUT}/{name}_{l}.msh', y, p, d * H, H, 0, 6, 0, H / 2, 0)]; o = subprocess.run([TMP + '/look', TMP + '/cal.ppm', '110', '110', *map(str, a)], capture_output=True, text=True).stdout.split('\n'); return np.array([[float(z) for z in q.split() if z[0].isdigit()] for q in o if ' area ' in q])
    return {l: look(l, 0) for l in 'abc'}
def calibrate(name, make, H, rounds=4):
    for k in range(rounds):
        make(); m = measure(name, H); A = m['a']
        for l, g in (('b', 1.), ('c', .8)): q = CAL.get(name + l, (1, 1, 1, 1)); ra = (A[:, 0] / m[l][:, 0]).mean(); rl = (A[:, 1:] / m[l][:, 1:]).mean(0); CAL[name + l] = (float(np.clip(q[0] * ra ** (g * 1.6), .3, 4)), *[float(x) for x in np.clip(np.array(q[1:]) * rl ** (1 / 2.2), .4, 2)]); print(name, l, 'area', round(ra, 3), 'light', rl.round(3))
if __name__ == '__main__':
    k = sys.argv[1] if len(sys.argv) > 1 else 'all'; v = [int(sys.argv[2])] if len(sys.argv) > 2 else range(4)
    for i in v:
        if k in ('spruce', 'all'): calibrate(f'spruce{i}', lambda: spruce(i), 25)
        if k in ('leaf', 'all'): calibrate(f'leaf{i}', lambda: broad(i, LEAF[i], 'leaf', .30), 22)
        if k in ('shrub', 'all') and i < 2: calibrate(f'shrub{i}', lambda: broad(i, SHRUB[i], 'shrub', .55), 3)
