"""python men_make.py me|mates|stand|jump|hang|canopy ...: makes the .anm files"""
import sys; from men_person import *; import men_pose as mp
def times(*seg):  # (from, to, keys a second)
    r = []
    for a, b, f in seg: n = max(1, int(round((b - a) * f))); r += list(a + (b - a) * np.arange(n) / n)
    return np.array(r + [seg[-1][1]])
def smooth(ts, X, tk, T=0):  # values at the keys: averages over the neighbourhood of the key, so that slow lines between keys fit
    d = np.gradient(tk); out = []
    for t, h in zip(tk, d): s = max(.30 * h, 1e-3); w = np.exp(-.5 * ((ts - t) / s) ** 2) * (np.abs(ts - t) < 2.5 * s + 1e-9); j = np.flatnonzero(w > 1e-4); 
    return None
def at_keys(ts, X, tk):
    d = np.gradient(tk)
    for t, h in zip(tk, d):
        j = np.searchsorted(ts, t); j = np.clip(j, 1, len(ts) - 1); u = np.clip((t - ts[j - 1]) / (ts[j] - ts[j - 1]), 0, 1); a = X[j - 1] * (1 - u) + X[j] * u; s = .28 * h; w = np.exp(-.5 * ((ts - t) / s) ** 2); i = np.flatnonzero((w > .05) & (np.abs(ts - t) <= 2 * s))
        yield a if len(i) < 3 else np.tensordot((w[i] / w[i].sum()).astype('f4'), X[i], 1)
def loop_track(p, pose, env, T, nk, fps=20, rel=1e9, X=1.0):
    n = int(T * fps); ts = np.arange(2 * n + 1) / fps; x = p.run(ts, lambda t: pose(t % T), lambda t: env(t % T), release=rel); y = x[n:2 * n].copy(); m = int(X * fps)
    for j in range(m): u = ss(0, 1, (j + 1) / m); y[n - m + j] = y[n - m + j] * (1 - u) + x[n - m + j] * u
    tk = np.arange(nk + 1) * T / nk; z = np.concatenate([y[-10:], y, y[:11]]); tz = np.arange(-10, n + 11) / fps; return tk, [np.array(p.look(a.astype('f8'), pose(t % T)), 'f4') for t, a in zip(tk, at_keys(tz, z, tk))]
MATE = dict(me=False, dx=.0160, dleg=.021, nu=30, nc=22, lnu=30, lnc=24, hs=.0055, fs=.0095, stitches=False)
def mates(which):
    for who, C in ((1, BLUE), (2, YELLOW)):
        if not any(w in which for w in ('mates', 'stand', 'jump')): return
        p = Person(C, **MATE)
        if 'mates' in which: tk, K = loop_track(p, lambda t: mp.mate_fly(t, who * 1.7), mp.mate_env, 4., 32); write('mate%d.anm' % who, tk, K, p.col, p.tri, 4.)
        if 'stand' in which: tk, K = loop_track(p, lambda t: mp.mate_stand(t, who), mp.stand_env, 6., 30); write('mate%d_stand.anm' % who, tk, K, p.col, p.tri, 6.)
        if 'jump' in which and who == 1: ts = np.arange(0, 3.001, 1 / 30); x = p.run(ts, mp.mate_jump, mp.jump_env, steps=4); tk = np.linspace(0, 3, 37); K = [p.look(a.astype('f8'), mp.mate_jump(t)).astype('f4') for t, a in zip(tk, at_keys(ts, x, tk))]; write('mate_jump.anm', tk, K, p.col, p.tri)
ME = dict(me=True, dx=.0117, dleg=.0200, hs=.0043, fs=.0100, lnu=30, lnc=24)
def my_keys(): return times((0, 11, 1.0), (11, 12, 6), (12, 13.6, 10), (13.6, 88, 1.05), (88, 89.4, 15), (89.4, 90.6, 10), (90.6, 92.5, 6), (92.5, 146, .32), (146, 149, 4), (149, 150, 2))
def me(a=0., b=150., tk=None, name='me.anm'):
    p = Person(ORANGE, **ME); ts = np.arange(a, b + 1e-6, .05); x = np.load(TMP + 'me_sim.npy', mmap_mode='r') if 'cached' in sys.argv else p.run(ts, mp.me, mp.me_env, release=90.9); np.save(TMP + 'me_sim.npy', x) if a == 0 and b == 150 and 'cached' not in sys.argv else 0; tk = my_keys() if tk is None else tk; K = np.zeros((len(tk), p.nv, 3), 'f4')
    for j, (t, c) in enumerate(zip(tk, at_keys(ts, x, tk))): K[j] = p.look(c.astype('f8'), mp.me(t), mp.me_state(t))
    write(name, tk, K, p.col, p.tri)
def flutter():  # quick trembling of the cloth in flight as a loop of offsets to me.anm (same corners)
    p = Person(ORANGE, **ME); q = {**mp.fly_q(50.)[0]}; q['R'] = RX_(mp.PITCH); T, fps, nk = 1.5, 40, 15; env = lambda t: (58, 1, 11 + 3 * np.sin(2 * np.pi * t / T), 0, 0, -4., 2.5)
    n = int(T * fps); ts = np.arange(2 * n + 1) / fps; x = p.run(ts, lambda t: q, env, steps=12); y = x[n:2 * n].copy(); m = n // 3
    for j in range(m): u = ss(0, 1, (j + 1) / m); y[n - m + j] = y[n - m + j] * (1 - u) + x[n - m + j] * u
    K = np.array([p.look(y[(k * n // nk) % n].astype('f8'), q, mp.me_state(50.)) for k in range(nk + 1)], 'f4'); K = 1.8 * (K - K[:-1].mean(0)); print('flutter mm: mean %.2f, 99%% %.1f, max %.1f' % (np.abs(K).mean() * 1e3, np.quantile(np.linalg.norm(K, axis=2), .99) * 1e3, np.linalg.norm(K, axis=2).max() * 1e3)); write('me_flutter.anm', np.arange(nk + 1) * T / nk, K, p.col, p.tri, T)
RX_ = mp.RX
if __name__ == '__main__':
    w = sys.argv[1:]; mates(w)
    if 'me' in w: me()
    if 'flutter' in w: flutter()
    if 'hang' in w or 'canopy' in w: import men_canopy as mc; mc.main(w)
