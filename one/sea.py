"""Sea birds for One Earth from the feather-by-feather builder of The Flight: gull (Iceland, span 1.35 m) and white-tailed tropicbird (Hawaii, span .95 m, two long tail streamers)"""
import sys, os
sys.path.insert(0, sys.argv[1]); os.environ['FLY'] = sys.argv[2]; os.chdir(sys.argv[2])
import life_birds as B; from life_birds import *
def scaled(name, s, slim, **kw):
    K = {k: v for k, v in CHOUGH.items()}; K['name'] = name; K['J'] = CHOUGH['J'] * np.array([s, s, s * slim]); K['span'] = .40 * s
    K['le'] = [(x * s, z * s * (slim + .12)) for x, z in CHOUGH['le']]; K['arm'] = [(x * s, z * s * slim) for x, z in CHOUGH['arm']]; K['thick'] = CHOUGH['thick'] * s * .9
    for k in ('covL', 'covW', 'priW', 'secW', 'tailW', 'tailZ', 'tailY'): K[k] = CHOUGH[k] * s
    K['secL'] = tuple(v * s * slim for v in CHOUGH['secL']); K['tailL'] = tuple(v * s * .8 for v in CHOUGH['tailL']); K['priL'] = [v * s * (.80 + .30 * i / 9) for i, v in enumerate(CHOUGH['priL'])]; K['notch'] = [0] * 10; K.update(kw); return K
def colour(which):
    def f(kind, t, x, i, s):
        R = np.random.default_rng(9); j = R.random(4096)[(i * 7 + len(kind)) % 4096]; n = len(t); grey, white = np.array([150., 157, 166]), np.array([238., 238, 236])
        c = np.tile(grey if which == 'gull' and kind != 'tail' else white, (n, 1)) * (.94 + .10 * j)[:, None]; blk = np.array([22., 22, 24])
        if kind == 'pri': k = i % 10; a = sm(.35, .62, t) * sm(4., 6.5, k) if which == 'gull' else sm(.10, .30, t) * sm(4.5, 6, k) * (np.abs(x + .3) < .75); c = mix(c, blk, a[:, None]); c = mix(c, white, (sm(.93, .97, t) * (which == 'gull'))[:, None])
        if which == 'trop' and kind == 'sec': c = mix(c, blk, ((i % 11 > 5) * sm(.2, .4, t) * sm(.9, .75, t))[:, None])
        return np.column_stack([c * mix(1, .88, sm(.16, .02, np.abs(x)))[:, None], np.full(n, 6.)])
    return f
def body(which, s):
    def paint(P):
        new = []
        for q in P:
            q = list(q); c = np.array(q[2], float); q[0] = np.asarray(q[0], float) * s
            if c.ndim == 1: beak = c[0] > 200 and c[2] < 80 and c[1] > 150; leg = c[0] > 200 and not beak; dark = c.max() < 16; q[2] = [232, 190, 40] if beak and which == 'gull' else [226, 120, 40] if beak else [214, 160, 140] if leg else list(c) if dark else [236, 236, 234]
            else: q[2] = np.clip(np.tile([238., 238, 236], (len(c), 1)) * (.92 + .08 * (c.max(1) / c.max()))[:, None], 0, 255)
            new.append(tuple(q))
        if which == 'trop':
            for sg in (1, -1): p, i = tube(np.array([[sg * .008, .006, -.10], [sg * .014, .010, -.25], [sg * .020, .004, -.42], [sg * .030, -.010, -.60]]), [.006, .0055, .0045, .0012], 6); new.append((p * [1, .5, 1], i, [240, 240, 238], 6, 0., 0.))
        return new
    def g(K):
        J = B.join; B.join = lambda P, neck, hz, tz, f: J(paint(P), [v * s for v in neck], tuple(v * s for v in hz), tuple(v * s for v in tz), lambda z: f(np.asarray(z) / s) * s)
        try: return B.chough_body(K)
        finally: B.join = J
    return g
for which, s, slim in (('gull', 1.72, .74), ('trop', 1.18, .72)):
    K = scaled(which, s, slim); b = Bird(K, body(which, s), colour(which)); 
    for what, T, n, beats in (('glide', 6., 41, 0), ('flap', 1.9 if which == 'gull' else 1.2, 61, 4 if which == 'trop' else 5)):
        ts = np.linspace(0, T, n); keys = np.array([b.shape(glide(K, t, T) if what == 'glide' else flap(K, t, T, beats)) for t in ts], 'f4'); print(which, what, 'span', np.ptp(keys[0, :, 0]).round(2), 'length', np.ptp(keys[0, :, 2]).round(2), keys.shape, 'closes', np.abs(keys[0] - keys[-1]).max()); save_anm(f'{which}_{what}.anm', ts, keys, b.col, b.idx, T)
