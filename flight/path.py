"""The way of the flight: place of the eyes in every picture, and everything that moves beside them -> stage.bin, stage.txt (read by fly.cpp).
Horizontal way through given points, at a speed that follows the slope; the height is a smooth line that never comes nearer to ground or trees than wanted."""
import numpy as np, os, sys, tifffile
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import maximum_filter, gaussian_filter1d
S = '/tmp/claude-0/s/584410812072/scratchpad'; O = os.environ.get('FLY', S + '/flight/out'); FPS, N = 30, 4500; LAKE = 418.66
R, U, F = np.array([-.995, 0, .1]), np.array([0, 1., 0]), np.array([-.1, 0, -.995])
c = O + '/../top1.npy' # highest point (trees included) of every metre
if not os.path.exists(c):
    a = np.zeros((7000, 4000), 'f4')
    for e in range(4):
        for n in range(7):
            t = tifffile.imread(f'{S}/swiss/fine/s-{2739 + e}-{1219 + n}.tif'); t = np.where((t < 300) | (t > 3000), 300, t); a[(6 - n) * 1000:(7 - n) * 1000, e * 1000:e * 1000 + 1000] = t.reshape(1000, 2, 1000, 2).max((1, 3))
    np.save(c, a)
top = np.load(c); wide = maximum_filter(top, 13) # 6 m to every side: arms and turns
def rd(m, x, z): i = np.clip((np.asarray(x) + 1000).astype(int), 0, 3999); j = np.clip((6000 - np.asarray(z)).astype(int), 0, 6999); return np.maximum(m[j, i], LAKE)
h05 = np.zeros((1400, 1400), 'f4') # the summit in half metres: x 1100..1800, z 3700..4400, trees do not grow there
for e in (0, 1):
    for n in (3, 4):
        a = tifffile.imread(f'{S}/swiss/fine/h-{2740 + e}-{1220 + n}.tif'); X0, Z1 = e * 1000, n * 1000 + 1000
        for j in range(2000):
            z = Z1 - .5 * j - .25
            if 3700 <= z < 4400:
                k = int((4400 - z) * 2); x = np.arange(2000) * .5 + X0; m = (x >= 1100) & (x < 1800); h05[k, ((x[m] - 1100) * 2).astype(int)] = a[j, m]
def near(x, z): return h05[np.clip(((4400 - np.asarray(z)) * 2).astype(int), 0, 1399), np.clip(((np.asarray(x) - 1100) * 2).astype(int), 0, 1399)]
# ---- the jump, t seconds after pushing off: free fall, the air takes hold more and more, the suit carries him forward
def jump(T=6.):
    d, v, p, V, out = 1 / 240, np.array([6.8, 2.0]), np.zeros(2), [], []
    for i in range(int(T / d) + 1): # p = (forward, up)
        t = i * d; w = np.clip((t - .3) / 2.0, 0, 1); w = w * w * (3 - 2 * w); s = np.hypot(*v); D = -.0032 * (1 + 1.2 * (1 - w)) * s * v; L = w * .0072 * s * np.array([-v[1], v[0]]); out.append((t, *p, *v)); v = v + d * (np.array([0, -9.81]) + D + L); p = p + d * v
    return np.array(out)
J = jump(); DIR = np.array([-.35, -.937])
def room(x, z, d=DIR): r = J[::12]; return (near(x, z) + 1.68 + r[:, 2] - near(x + d[0] * r[:, 1], z + d[1] * r[:, 1]))[10:]
if 'edge' in sys.argv:
    x, z = (a.ravel() for a in np.meshgrid(np.arange(1360, 1640, 1.), np.arange(4000, 4200, 1.))); B = []; g = near(x, z)
    for a in range(-80, 11, 10):
        D = np.array([np.sin(np.radians(a)), -np.cos(np.radians(a))]); ok = (g > 2225) & (abs(near(x - 4 * D[0], z - 4 * D[1]) - g) < 2) & (abs(near(x + 2 * D[1], z - 2 * D[0]) - near(x - 2 * D[1], z + 2 * D[0])) < 1.8); xx, zz, gg = x[ok], z[ok], g[ok]
        r = np.min([gg + 1.68 + q[2] - near(xx + D[0] * q[1], zz + D[1] * q[1]) for q in J[96::12]], 0); B += [(float(m), float(u), float(v), float(w), a) for m, u, v, w in zip(r, xx, zz, gg) if m > -6]
    B.sort(reverse=True); C = []
    for b in B:
        if all(np.hypot(b[1] - c[1], b[2] - c[2]) > 6 for c in C): C.append(b)
        if len(C) > 13: break
    print(*[tuple(round(v, 1) for v in c) for c in C], sep='\n'); sys.exit()
# ---- the flight. A = where he pushes off; G = the way after the jump
from scipy.optimize import linprog
A = np.array([1517., 4077.]); DIR = np.array([np.sin(np.radians(-20)), -np.cos(np.radians(-20))]); T0, TJ, T1 = 11.9, 5.4, 88. # pushes off; the jump is over so many seconds later; the parachute
ya = float(near(*A)) + 1.68; jt = J[:, 0]; ji = int(TJ * 240); E = A + DIR * J[ji, 1]
G = np.array([A + DIR * J[ji - 480, 1], A + DIR * J[ji - 240, 1], E, E + DIR * 45, (1462, 3920), (1440, 3820), (1424, 3700), (1410, 3500), (1408, 3380), (1428, 3240), (1482, 3100), (1580, 2985), (1700, 2875), (1812, 2775), (1882, 2690), (1898, 2600), (1872, 2500), (1836, 2380), (1812, 2240), (1796, 2080), (1768, 1920), (1722, 1770), (1650, 1630), (1590, 1530)], float)
q = np.r_[0, np.cumsum(np.hypot(*np.diff(G, axis=0).T))]; q -= q[2]; s = np.arange(0, q[-1], 1.); C = [CubicSpline(q, G[:, k]) for k in (0, 1)]; X, Z = (np.where(s < 40, c(s), gaussian_filter1d(c(s), 22, mode='nearest') * sm + c(s) * (1 - sm)) for c in C for sm in [np.clip((s - 30) / 120, 0, 1)])
wide = maximum_filter(top, 21)
clear = PchipInterpolator([0, 60, 160, 400, 650, 800, 1000, 1150, 1350, 1550, 1750, 1950, 2150, 2350, 2550, 2700, 3000], [5, 20, 40, 24, 9, 7, 7, 8, 18, 16, 10, 7, 6, 6, 10, 30, 110])(s)
low = rd(wide, X, Z) + clear; h = 5.; n = int(s[-1] // h) + 1; l5 = np.array([low[max(0, int(i * h - h)):int(i * h + h) + 1].max() for i in range(n)]); y0 = ya + J[ji, 2]; s0 = J[ji, 4] / J[ji, 3]
# the lowest smooth line over all that: bends limited by the forces he can bear, slopes by what a wingsuit can do
D1 = (np.eye(n, k=1) - np.eye(n))[:-1] / h; D2 = (np.eye(n, k=1) - 2 * np.eye(n) + np.eye(n, k=-1))[1:-1] / h ** 2; up = np.interp(np.arange(1, n - 1) * h, [0, 80, 250], [.0075, .005, .0032]); dn = .0034
lo = np.interp(np.arange(n - 1) * h, [0, 150, 400], [min(-1.9, s0 - .05), -1.2, -1.02]); hi = np.interp(np.arange(n - 1) * h, [0, s[-1] - 420, s[-1] - 220, s[-1]], [-.13, -.13, .30, .22]); up = np.where(np.arange(1, n - 1) * h > s[-1] - 500, .0055, up)
A1 = np.r_[-D1, D1, -D2, D2]; b1 = np.r_[-lo, hi, np.full(n - 2, dn), up]
A1 = np.c_[A1, np.zeros((len(A1), n))]; A2 = np.c_[-np.eye(n), -np.eye(n)]; c0 = np.r_[np.ones(n), np.full(n, 25.)]; bd = [(y0, y0), (y0 + s0 * h, y0 + s0 * h)] + [(None, None)] * (n - 3) + [(607, None)] + [(0, None)] * n
r = linprog(c0, np.r_[A1, A2], np.r_[b1, -l5], bounds=bd, method='highs'); assert r.success, r.message
y = PchipInterpolator(np.arange(n) * h, r.x[:n], extrapolate=True)(s); w = np.clip(s / 60, 0, 1); y = y * (1 - w) + gaussian_filter1d(y, 14, mode='nearest') * w; print('must give way by', r.x[n:].max(), 'at', r.x[n:].argmax() * h)
sl = np.gradient(y, s); L = np.r_[0, np.cumsum(np.hypot(1, .5 * (sl[1:] + sl[:-1])))]; dur = T1 - T0 - TJ; v0 = np.hypot(J[ji, 3], J[ji, 4]); tt = np.linspace(0, 1, 4000)
prof = lambda v: PchipInterpolator([0, 6, 14, dur * .45, dur * .88, dur], [v0, v * 1.02, v * 1.06, v * .98, v * 1.04, v * .62])(tt * dur); a, b = 20., 90.
for _ in range(50): m = (a + b) / 2; (a, b) = (m, b) if prof(m).mean() * dur < L[-1] - 1 else (a, m)
print('speed', a, 'm/s over', L[-1], 'm; at the end', y[-1])
way = np.r_[0, np.cumsum(prof(a)[1:] * dur / 3999)]
FINE = 240; t = np.arange(150 * FINE + 1) / FINE; p = np.zeros((len(t), 3)); k = t < T0 # everything at 240 a second first, then made round and thinned out
run = np.clip((t[k] - (T0 - 1.5)) / 1.5, 0, 1); back = 3.3 * (1 - run ** 2.2); p[k, 0] = A[0] - DIR[0] * back; p[k, 2] = A[1] - DIR[1] * back; p[k, 1] = near(p[k, 0], p[k, 2]) + 1.68 + .035 * np.sin(run * 6.2832 * 1.5) ** 2; p[k, 1] = gaussian_filter1d(p[k, 1], 40, mode='nearest')
k = (t >= T0) & (t < T0 + TJ); i = ((t[k] - T0) * 240).round().astype(int); p[k, 0] = A[0] + DIR[0] * J[i, 1]; p[k, 2] = A[1] + DIR[1] * J[i, 1]; p[k, 1] = ya + J[i, 2]
k = (t >= T0 + TJ) & (t < T1); f = np.interp(np.interp(t[k] - T0 - TJ, tt * dur, way), L, s); p[k] = np.c_[np.interp(f, s, X), np.interp(f, s, y), np.interp(f, s, Z)]
# under the canopy: the opening takes the speed away within three seconds, then a wide calm turn down to the shore
B0 = p[int(T1 * FINE) - 1]; vb = (p[int(T1 * FINE) - 1] - p[int(T1 * FINE) - 25]) * 10; td = t[t >= T1] - T1
bedh = np.memmap(O + '/h05.f32', '<f4', 'r', shape=(14000, 8000)); bd = lambda x, z: float(bedh[int((6000 - z) * 2), int((x + 1000) * 2)])
LAND = min(((abs(LAKE - .40 - bd(x, z)), x, z) for z in np.arange(748, 756, .5) for x in np.arange(1190, 1260, .5)))[1:]; LAND = np.array([LAND[0], LAKE + 1.28, LAND[1]]); print('lands at', LAND, 'in water of', round(LAKE - bd(LAND[0], LAND[2]), 2), 'm')
hd0 = vb[[0, 2]] / np.hypot(vb[0], vb[2]); v0 = np.hypot(vb[0], vb[2]); a0 = B0[[0, 2]]; W = np.array([a0, a0 + hd0 * 30, a0 + hd0 * 75, (1425, 1335), (1330, 1210), (1272, 1090), (1246, 980), (1243, 890), (1240, 815), tuple(LAND[[0, 2]])]); qs = np.r_[0, np.cumsum(np.hypot(*np.diff(W, axis=0).T))]; ss = np.arange(0, qs[-1] + .01, .5); tx, tz = (gaussian_filter1d(CubicSpline(qs, W[:, k])(ss), 30, mode='nearest') for k in (0, 1)); e1 = np.clip(ss / 60, 0, 1) * np.clip((ss[-1] - ss) / 40, 0, 1); tx = tx * e1 + CubicSpline(qs, W[:, 0])(ss) * (1 - e1); tz = tz * e1 + CubicSpline(qs, W[:, 1])(ss) * (1 - e1); al = np.r_[0, np.cumsum(np.hypot(np.diff(tx), np.diff(tz)))]
sp = lambda v: PchipInterpolator([0, .7, 3.4, 8, 50, 57.6, 60.4, 62], [v0, v0 * .93, 11, v, v, v * .92, 0, 0])(td); lo_, hi_ = 5., 30.
for _ in range(40): m = (lo_ + hi_) / 2; (lo_, hi_) = (m, hi_) if sp(m).sum() / FINE < al[-1] else (lo_, m)
print('under the canopy', round(lo_, 1), 'm/s over', round(al[-1]), 'm'); f = np.interp(np.cumsum(sp(lo_)) / FINE, al, np.arange(len(al))); p[t >= T1, 0] = np.interp(f, np.arange(len(al)), tx); p[t >= T1, 2] = np.interp(f, np.arange(len(al)), tz)
rise0 = vb[1] * 1.6 * (1 - np.exp(-td / 1.6)); e = B0[1] + vb[1] * 1.6; yy = B0[1] + rise0 + (LAND[1] - e) * np.interp(td, [0, 1.5, 4, 56.8, 60.3, 62], [0, .004, .04, .955, 1, 1]); p[t >= T1, 1] = gaussian_filter1d(yy, 100, mode='nearest')
for c in range(3): p[:, c] = gaussian_filter1d(p[:, c], 22, mode='nearest')
def around(a, sec): return gaussian_filter1d(a, sec * FINE, axis=0, mode='nearest')
v = np.gradient(p, 1 / FINE, axis=0); a3 = np.gradient(around(v, .25), 1 / FINE, axis=0)
q = np.arange(N) * (FINE // FPS); eye = p[q]; vv = v[q]; acc = a3[q]; tm = q / FINE
np.save(O + '/../eye.npy', eye)
if 'show' in sys.argv:
    ov = eye[:, 1] - rd(top, eye[:, 0], eye[:, 2])
    for i in range(0, N, 75): print(f'{tm[i]:5.1f} s  {eye[i][0]:7.1f} {eye[i][1]:7.1f} {eye[i][2]:7.1f}  over top {ov[i]:6.1f}  {np.linalg.norm(vv[i]):5.1f} m/s  slope {vv[i][1] / max(.1, np.hypot(vv[i][0], vv[i][2])):5.2f}  force {np.linalg.norm(acc[i] + [0, 9.81, 0]) / 9.81:4.2f} g')
# ---- where the film looks: it follows the way only half and very slowly, so that nobody gets dizzy; the body turns the rest
def unwrap(v): return np.unwrap(np.arctan2(v[:, 0], -v[:, 2]))
g3 = lambda a, sec: gaussian_filter1d(a, sec * FPS, axis=0, mode='nearest')
hv = vv.copy(); hv[tm < T0 + 1.] = [DIR[0], 0, DIR[1]]; hv[tm > 147] = hv[int(146.5 * FPS)]; trk = unwrap(hv); head = np.radians(-6) + .62 * (g3(trk, 2.6) - np.radians(-6)); head = g3(head, 1.2); rate = np.degrees(np.abs(np.gradient(head)) * FPS)
def frame(a): f = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1); return np.stack([f[:, 2], 0 * a, -f[:, 0]], -1), np.stack([0 * a, 0 * a + 1, 0 * a], -1), f
RR, UU, FF = frame(head); slope = np.arctan2(vv[:, 1], np.maximum(np.hypot(vv[:, 0], vv[:, 2]), 3)); fly = np.clip((tm - T0 - 1.5) / 4, 0, 1) * np.clip((T1 + .5 - tm) / 1.5, 0, 1)
def orient(yaw, pitch, roll): # model x right, y up, z ahead; pitch up and roll to the right positive
    r, u, f = frame(yaw); cp, sp = np.cos(pitch)[:, None], np.sin(pitch)[:, None]; f2 = f * cp + u * sp; u2 = u * cp - f * sp; cr, sr = np.cos(roll)[:, None], np.sin(roll)[:, None]; return np.stack([r * cr - u2 * sr, u2 * cr + r * sr, f2], 1) # rows: images of x, y, z
def bank(a, r, k=.75, top=.7): return np.clip(np.arctan2((a * r).sum(1), 9.81 + a[:, 1] * .5) * k, -top, top)
acc5 = g3(acc, .35); tr, _, tf = frame(trk); roll = bank(acc5, tr) * fly
ST, NAMES = [], []
def put(name, pos, axes, when=None, shape=None):
    a = np.zeros((N, 14), 'f4'); a[:, 0] = 1 if when is None else when; a[:, 1] = tm if shape is None else shape; a[:, 2:11] = np.broadcast_to(axes, (N, 3, 3)).reshape(N, 9); a[:, 11:14] = pos; ST.append(a); NAMES.append(name)
# the wearer: in heading space, the renderer draws him by himself
rest = g3(trk - head, .5) * fly; put('me', eye, orient(rest * .8, np.clip(g3(slope, .6) + .19, -.5, .35) * .55 * fly, roll * .8), tm < 150.1, np.interp(tm, [0, 10, 11.95, 15, 200], [0, 10, 12.75, 15, 200])) # he leaves the rock when the way does
can = (tm - T1 >= 0); sw = np.clip(tm - T1 - 2, 0, 1); put('canopy_me', eye, orient(np.zeros(N), .03 * np.sin(tm * .9) * sw, .035 * np.sin(tm * .63 + 1) * sw), can & (tm < 150.1), tm - T1)
# ---- the friends: the first jumps before him, the second after him; both close up and fly ahead of him left and right
def ground(x, z): return near(x, z)
def friend(k, side, t0, stand, look, form, far):
    me = 'mate%d' % k; gy = float(ground(*stand)); d = np.array([np.sin(np.radians(look)), -np.cos(np.radians(look))]); face = np.radians(look)
    put(me + '_stand', np.array([stand[0], gy, stand[1]]), orient(np.full(N, face), np.zeros(N), np.zeros(N)), tm < t0, tm)
    u = np.clip(tm - t0, 0, None); i = np.minimum((u * 240).astype(int), len(J) - 1); own = np.stack([stand[0] + d[0] * J[i, 1], gy + 1.35 + J[i, 2], stand[1] + d[1] * J[i, 1]], -1)
    o = np.zeros((N, 3)); f = [PchipInterpolator(form[0], form[1][c])(np.clip(tm, form[0][0], form[0][-1])) for c in range(3)]; wob = [.35 * np.sin(tm * .7 + k * 2), .25 * np.sin(tm * .9 + k), .5 * np.sin(tm * .43 + k * 1.3)]
    lag = eye; rx, _, fx = frame(g3(trk, .8)); o = lag + rx * (f[0] + wob[0])[:, None] + fx * (f[2] + wob[2])[:, None]; o[:, 1] += f[1] + wob[1]
    lo = rd(maximum_filter(top, 7), o[:, 0], o[:, 2]) + 4.5; o[:, 1] = np.maximum(o[:, 1], g3(maximum_filter(lo, 41), .5) * (tm > t0 + 9) + (tm <= t0 + 9) * -1e9)
    w = np.clip((tm - t0 - 2.6) / 6.5, 0, 1); w = w * w * (3 - 2 * w); q = own * (1 - w)[:, None] + o * w[:, None]
    # at the end they fly on while he brakes, and open their own canopies ahead
    i1 = int((T1 + .3) * FPS); v1 = (q[i1] - q[i1 - 6]) * FPS / 6; td = np.clip(tm - T1 - .3, 0, None); k1 = 1 - np.exp(-np.clip(td, 0, None) / 2.2); tgt = np.array([LAND[0] + far[0], LAKE + far[1], LAND[2] + far[2]]); b = np.array([q[i1, 0] + v1[0] * 2.2, q[i1, 1] + 14, q[i1, 2] + v1[2] * 2.2]); g = np.clip(td / (150 - T1 - .3), 0, 1); after = q[i1] + (b - q[i1]) * k1[:, None] + (tgt - b) * (g ** 1.15)[:, None] + np.stack([18 * np.sin(g * 6.28 + k) * g * (1 - g) * 4, 0 * g, 14 * np.cos(g * 5 + k) * g * (1 - g) * 4], -1)
    q = np.where((tm > T1 + .3)[:, None], after, q); q = g3(q, .06); v = np.gradient(q, 1 / FPS, axis=0); a = g3(np.gradient(g3(v, .2), 1 / FPS, axis=0), .3); y = unwrap(np.where((tm < t0 + 1.2)[:, None], [d[0], 0, d[1]], v)); y = g3(y, .4); r, _, _ = frame(y); s = g3(np.arctan2(v[:, 1], np.maximum(np.hypot(v[:, 0], v[:, 2]), 4)), .3); ax = lambda up: orient(y, (np.clip(s + .1, -.75, .4) * .62) * up, bank(a, r, .9, .8) * up)
    fl = np.clip((tm - t0 - 2.) / 3, 0, 1); put(me + '_jump', q, orient(y, np.zeros(N), np.zeros(N)), (tm >= t0) & (tm < t0 + 3), tm - t0); put(me, q, ax(fl), (tm >= t0 + 3) & (tm < T1 + 2.2), tm); w = np.clip((tm - T1 - 2.2) / 2, 0, 1); lean = ax(1 - .5 * w * w * (3 - 2 * w)); put(me + '_open', q, lean, (tm >= T1 + 2.2) & (tm < T1 + 6.2), tm - T1 - 2.2); put(me + '_canopy', q, lean, tm >= T1 + 6.2, tm); return q # _open: men_open.py
RS = np.array([-np.cos(np.radians(-20)), -np.sin(np.radians(-20))]) # right hand of the one who stands and looks along DIR
spot = lambda r, f: (A[0] - DIR[0] * 3.3 + RS[0] * r + DIR[0] * f, A[1] - DIR[1] * 3.3 + RS[1] * r + DIR[1] * f)
KEY = [0, 20, 27, 34, 41, 48, 56, 64, 72, 79, 84, 89]
m1 = friend(1, -1, 8.4, spot(-2.6, 2.2), -26, (KEY, [[-9, -9, -7, -6, -7, -8, -7, -5.5, -6, -5, -7, -8], [-14, -9, -4, -1.5, -.6, -1.2, -2.2, -2, -1, .3, 1, 2], [40, 30, 17, 11, 9, 11, 13, 10, 8.5, 10, 13, 16]]), (-190, 34, -120))
m2 = friend(2, 1, 13.6, spot(2.8, 1.2), -14, (KEY, [[7, 7, 8, 9, 6.5, 5.5, 9, 10, 7, 7.5, 9, 9], [12, 9, 3, 0, -1.8, -1, -3, -3.5, -1.5, -.5, 0, 1], [-18, -12, 3, 12, 15, 14, 12, 16, 14, 15, 17, 21]]), (-75, 40, -60))
# ---- the eagle comes from behind on the left, stays beside him over the gorge and turns away
E0, E1 = 45.5, 63.; ek = [E0, 48.5, 51, 54, 57, 59.5, E1]; e = [PchipInterpolator(ek, k)(np.clip(tm, E0, E1)) for k in ([-16, -9, -5.6, -4.6, -5.2, -9, -48], [9, 4, 1.2, .5, .9, 4, 26], [-34, -9, 2, 5.5, 7, 9, 4])]
rx, _, fx = frame(g3(trk, .8)); eg = eye + rx * (e[0] + .2 * np.sin(tm * .8))[:, None] + fx * (e[2] + .3 * np.sin(tm * .5))[:, None]; eg[:, 1] += e[1] + .15 * np.sin(tm * 1.1); eg = g3(eg, .1); v = np.gradient(eg, 1 / FPS, axis=0); a = g3(np.gradient(g3(v, .2), 1 / FPS, axis=0), .3); y = g3(unwrap(v), .3); r, _, _ = frame(y); s = np.arctan2(v[:, 1], np.hypot(v[:, 0], v[:, 2])); ax = orient(y, np.clip(s + .12, -.7, .4) * .7, bank(a, r, .9, .9)); on = (tm >= E0) & (tm < E1); FL = (E0 + 2, 59.); flap = ((tm >= FL[0]) & (tm < FL[0] + 2)) | ((tm >= FL[1]) & (tm < FL[1] + 4))
put('eagle_glide', eg, ax, on & ~flap, np.where(tm > FL[1], tm - FL[1] - 4, np.where(tm > FL[0], tm - FL[0] - 2, tm - E0 + 4))); put('eagle_flap', eg, ax, on & flap, np.where(tm > FL[1], tm - FL[1], tm - FL[0]))
# ---- choughs play in the wind at the edge and later round the canopy
rng = np.random.default_rng(5); base = np.array([A[0], ya, A[1]])
for k in range(9):
    late = k >= 6; c = base + np.array([DIR[0] * rng.uniform(6, 20) + RS[0] * rng.uniform(-14, 14), rng.uniform(-3, 5), DIR[1] * rng.uniform(6, 20) + RS[1] * rng.uniform(-14, 14)]) if not late else 0; R0 = rng.uniform(5, 11); om = rng.choice([-1, 1]) * rng.uniform(.75, 1.05); ph = rng.uniform(0, 6.28)
    if late: c = eye + RR * rng.uniform(-9, 9) + FF * rng.uniform(8, 16) + [0, rng.uniform(-6, 1), 0]; c = g3(c, 1.)
    b = c + np.stack([R0 * np.sin(om * tm + ph), 1.8 * np.sin(tm * .9 + k) + .8 * np.sin(tm * 1.7 + 2 * k), R0 * np.cos(om * tm + ph) * .8], -1); lo = ground(b[:, 0], b[:, 2]) + 1.2 if not late else b[:, 1] * 0; b[:, 1] = np.maximum(b[:, 1], g3(lo, .3)); v = np.gradient(b, 1 / FPS, axis=0); a = g3(np.gradient(v, 1 / FPS, axis=0), .15); y = unwrap(v); r, _, _ = frame(y); ax = orient(y, np.arctan2(v[:, 1], np.hypot(v[:, 0], v[:, 2])) * .7, bank(a, r, 1, 1.)); on = (tm < 24) if not late else (tm > 96) & (tm < 121); w = (np.sin(tm * .8 + k * 1.9) > .35); put('chough_flap', b, ax, on & w, tm + k * .37); put('chough_glide', b, ax, on & ~w, tm + k * .37)
def still(name, x, z, deg, y=None, ph=0., on=None): put(name, np.array([x, float(rd(top, x, z)) if y is None else y, z]), orient(np.full(N, np.radians(deg)), np.zeros(N), np.zeros(N)), on, tm + ph)
soon = tm < 30; still('ibex1', *spot(-11.5, 1.5), 60, float(ground(*spot(-11.5, 1.5))), 0, soon); still('ibex2', *spot(-14.5, -1.5), 130, float(ground(*spot(-14.5, -1.5))), 3, soon); still('ibex2', *spot(13., -4), -120, float(ground(*spot(13., -4))), 6, soon)
# cows on the pastures below the way (only on open ground)
h1 = lambda x, z: rd(top, x, z); cows = 0
for (x0, z0, sp, n) in ((1405, 3400, 45, 9), (1425, 3230, 40, 7), (1800, 2090, 40, 9), (1765, 1905, 45, 10), (1722, 1760, 40, 8)):
    k = 0
    for _ in range(400):
        x, z = x0 + rng.normal(0, sp * .6), z0 + rng.normal(0, sp); a = [float(h1(x + i, z + j)) for i in (-3, 0, 3) for j in (-3, 0, 3)]
        if max(a) - min(a) < 2.2 and np.hypot(eye[:, 0] - x, eye[:, 2] - z).min() < 90: still('cow', x, z, rng.uniform(0, 360), None, rng.uniform(0, 8), (tm > 24) & (tm < 100)); k += 1
        if k >= n: break
    cows += k
# ---- the lake: sails, a jetty with a boat, swans where he lands
def swim(name, x, z, deg, v, turn=0., ph=0., bob=.03, on=None):
    a = np.radians(deg + turn * (tm - 100)); d = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1) * v; o = np.cumsum(d, 0) / FPS; o -= o[-1]; o += [x, LAKE, z]; o[:, 1] += bob * np.sin(tm * 1.1 + ph); put(name, o, orient(a, .4 * bob * np.sin(tm * .9 + ph), .6 * bob * np.sin(tm * .7 + ph * 2)), on, tm + ph)
low_ = tm > 60; LX, LZ = LAND[0], LAND[2]
for a in (('sail1', 1112, 1010, 200, 1.6, .3, 0), ('sail2', 1040, 1130, 160, 1.9, -.3, 2), ('sail2', 1215, 1262, 190, 1.4, .2, 4), ('sail1', 900, 860, 230, 1.7, .2, 1), ('sail2', 760, 1050, 175, 1.8, .1, 3), ('sail1', 560, 760, 150, 1.6, .2, 5), ('sail2', 330, 980, 200, 1.7, -.2, 6), ('rowboat', LX - 40, LZ - 30, 215, .25, 0, 2)): swim(*a, on=low_)
for a in ((LX - 9, LZ - 9, 60, .16, 1.2, 0), (LX - 11.5, LZ - 7, 75, .15, 1., 3), (LX - 15, LZ - 15, 20, .12, -1, 5), (LX - 13, LZ - 1, 100, .10, 1, 7)): swim('swan', *a, bob=.01, on=tm > 118)
js = min(((abs(LAKE - .05 - bd(x, LZ - 24)), x) for x in np.arange(LX - 45, LX + 5, .5)))[1]; still('jetty', js, LZ - 24, 246, LAKE, 0, low_); print('jetty at', js, LZ - 24)
np.save(O + '/../stage.npy', np.stack(ST, 1)); mind = lambda a, on: np.linalg.norm((a - eye)[on], axis=1).min()
with open(O + '/stage.bin', 'wb') as f: np.array([N, len(ST)], '<u4').tofile(f); np.concatenate([eye, head[:, None]], 1).astype('<f8').tofile(f); np.stack(ST, 1).astype('<f4').tofile(f)
open(O + '/stage.txt', 'w').write('\n'.join(NAMES) + '\n')
print('looks turn at most', round(rate.max(), 2), 'degrees a second, from', np.degrees(head.min()).round(1), 'to', np.degrees(head.max()).round(1), '| body turned aside at most', np.degrees(np.abs(rest)).max().round(1), '|', cows, 'cows,', len(ST), 'things')
for n, a in (('first friend', m1), ('second friend', m2)): print(n, 'nearest', mind(a, tm > 14).round(1), 'm; fastest', np.linalg.norm(np.gradient(a, 1 / FPS, axis=0), axis=1).max().round(1), 'm/s; lowest over the tops', (a[:, 1] - rd(top, a[:, 0], a[:, 2]))[tm > 20].min().round(1))
print('eagle nearest', mind(eg, (tm > E0) & (tm < E1)).round(1), 'sharpest', np.linalg.norm(np.gradient(np.gradient(eg, 1 / FPS, axis=0), 1 / FPS, axis=0), axis=1)[(tm > E0 + .5) & (tm < E1 - .5)].max().round(1), 'm/s2')
# ---- what the ear needs, ten times a second: speed, height over the tops, pull to the side
q = np.arange(0, N, 3); row = lambda a: '[' + ','.join('%g' % v for v in a) + ']'
open(os.path.dirname(os.path.abspath(__file__)) + '/../src/flight-data.js', 'w').write('// made by flight/path.py: ten times a second how fast he is (m/s), how high over ground and tree tops (m), how strong the pull to the right (m/s2)\nexport const SPEED = ' + row(np.linalg.norm(vv[q], axis=1).round(1)) + ',\n  OVER = ' + row(np.clip(eye[q, 1] - rd(top, eye[q, 0], eye[q, 2]), 0, 400).round(0)) + ',\n  SIDE = ' + row((acc5 * tr).sum(1)[q].round(1)) + ';\n')
