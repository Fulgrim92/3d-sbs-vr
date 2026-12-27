"""python men_open.py OUT   makes mate1_open.anm and mate2_open.anm: how a friend's parachute opens, from the last moment of his flight to his calm glide. The clip lasts 4 s from film second 90.2;
its corners are those of mateN_canopy.anm. The body goes over from the loop of the flight to the loop of the glide while the pull of the canopy sets it upright."""
import sys; from men_canopy import *; import mshio, men_make as mm
A0, LONG = 90.2, 4.0
def anm(f):
    b = open(f, 'rb').read(); nv, nt, nk = np.frombuffer(b, '<u4', 3, 4); o = 16; t = np.frombuffer(b, '<f4', nk + 1, o); o += 4 * nk + 4; c = np.frombuffer(b, 'u1', nv * 4, o).reshape(-1, 4); o += nv * 4; i = np.frombuffer(b, '<u4', nt * 3, o).reshape(-1, 3); o += nt * 12; return t[0], t[1:], c, i, np.frombuffer(b, '<f4', nk * nv * 3, o).reshape(nk, nv, 3)
def at(m, t): # like Msh::at
    T, tk, _, _, K = m; t = t % T; k = int(np.clip(np.searchsorted(tk, t, side='right') - 1, 0, len(tk) - 2)); u = np.clip((t - tk[k]) / max(1e-6, tk[k + 1] - tk[k]), 0, 1); return (K[k] * (1 - u) + K[k + 1] * u).astype('f8')
def main(O):
    S_ = OUT; tk = np.r_[np.arange(0, 2.4, .05), np.arange(2.4, LONG + .01, .1)]
    for who, C in ((1, BLUE), (2, YELLOW)):
        G = anm(S_ + 'mate%d_canopy.anm' % who); p = Person(C, **mm.MATE); nb = p.nv; ft, fk = mm.loop_track(p, lambda t: mp.mate_fly(t, who * 1.7), mp.mate_env, 4., 32); F = (4., np.asarray(ft), None, None, np.asarray(fk)) # as in men_make.py, with the corners of today
        c = Canopy(C, 8, 16, 11, 'mate', .010, 1); assert nb + c.n == G[4].shape[1]; K = []; anchor = None
        for z in tk:
            t = A0 + z; f, g = at(F, t), at(G, t); w = float(ss(.35, 1.7, z)); k = mp.tr(z, 0, 0, .5, 0, 1.2, .55, 1.9, 1.05, 2.6, .98, 3.2, 1, 9, 1) # k: how far the body hangs upright
            q = mp.mate_hang(t % 5., who); up0 = nrm(np.array([.03 * np.sin(2 * np.pi * t / 5 + who), 1, 0])); r0 = risers(q, up0, np.array([0, 0, 1.]))
            if anchor is None: tree = cKDTree(g[:nb]); anchor = [tree.query(r[0])[1] for r in r0]; bag = tree.query([0, g[anchor, 1].mean() - .22, g[anchor, 2].mean() - .12])[1]
            R = mp.RX(mp.PITCH * (1 - k)); body = ((f @ mp.RX(-mp.PITCH).T) * (1 - w) + g[:nb] * w) @ R.T
            a = 90 * rad * k; up = nrm(np.array([.03 * np.sin(2 * np.pi * t / 5 + who), np.sin(a) + .10 * (1 - k), -np.cos(a)])); fr = np.array([0, np.cos(a), np.sin(a)]); fr = nrm(fr - up * (fr @ up))
            off = [r[0] - g[i] for r, i in zip(r0, anchor)]; pts = [body[i] + R @ o for i, o in zip(anchor, off)]; rs = risers(None, up, fr, .56 * ss(.25, .7, z) + .004, pts); h = [hold(q, s) for s in (0, 1)]; hang = np.mean([r[1] for r in rs], 0); b0 = body[bag]
            ln = mp.tr(z, 0, 0, .15, .03, .75, 1, 9, 1); op = mp.tr(z, 0, 0, .6, 0, .95, .10, 1.5, .30, 2.2, .78, 2.8, 1.03, 3.3, 1, 9, 1); st = dict(t=t % 5., up=up, front=fr, hang=b0 * (1 - ss(.15, .5, z)) + hang * ss(.15, .5, z), len=max(ln, .01), open=op, chord=mp.tr(z, 0, 0, .6, 0, 1.05, .45, 1.75, .9, 2.35, 1, 9, 1), fill=mp.tr(z, 0, 0, .75, 0, 1.75, .5, 2.75, 1.05, 3.3, 1, 9, 1), slide=mp.tr(z, 0, 1, .95, 1, 1.6, .93, 2.5, .42, 3.1, .10, 3.5, 0, 9, 0),
                tail=[.10 + .05 * np.sin(2 * np.pi * t / 5 + who), .10 - .05 * np.sin(2 * np.pi * t / 5 + who)], risers=rs, hands=[x[0] for x in h], grips=[x[1] for x in h], grip=float(ss(2.2, 3., z)), packed=float(ss(.05, .3, z)), bag=(b0, 1.))
            X = np.concatenate([body, c.shape(st)]); e = float(ss(3.0, 3.9, z)); K.append((X * (1 - e) + g * e).astype('f4'))
        K = np.array(K); d = np.linalg.norm(np.diff(K, axis=0), axis=2); print(who, 'fastest corner per key', d.max(1).round(2).tolist()); mshio.save_anm(O + '/mate%d_open.anm' % who, tk, K, G[2], G[3]); print(K.shape)
if __name__ == "__main__": main(sys.argv[1])
