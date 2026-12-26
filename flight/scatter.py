"""Grass, flowers and stones where the eye comes close to the ground: at the edge he jumps from. -> scatter.txt; needs path.py's numbers and kind05.u8 if it is there"""
import numpy as np, sys, os
sys.argv = ['x']; import path as P
O = P.O; rng = np.random.default_rng(3); c = np.array([P.eye[0, 0], P.eye[0, 2]]); k = np.memmap(O + '/kind05.u8', 'u1', 'r', shape=(14000, 8000)) if os.path.exists(O + '/kind05.u8') else None; a = np.memmap(O + '/h05.f32', '<f4', 'r', shape=(14000, 8000))
def h(x, z): u, v = (x + 1000) * 2 - .5, (6000 - z) * 2 - .5; i, j = int(u), int(v); u -= i; v -= j; return float((a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v)
kind = lambda x, z: 0 if k is None else int(k[int((6000 - z) * 2), int((x + 1000) * 2)]); L = []; n = lambda p: os.path.exists(f'{O}/{p}.msh')
def lots(names, count, rad, lo, hi, okay, power=.5, slope=1.0, keep=.55):
    m = 0
    for _ in range(count):
        r, w = rad * rng.random() ** power, rng.random() * 6.2832; x, z = c[0] + r * np.cos(w), c[1] + r * np.sin(w); y = h(x, z); g = np.hypot(h(x + .5, z) - h(x - .5, z), h(x, z + .5) - h(x, z - .5))
        if g > slope or r < keep or kind(x, z) not in okay: continue
        L.append(f'{names[rng.integers(len(names))]} {x:.3f} {y - .02:.3f} {z:.3f} {rng.random() * 6.2832:.2f} {rng.uniform(lo, hi):.2f}'); m += 1
    return m
T = [f'tuft{i}' for i in range(4) if n(f'tuft{i}')]; Fl = [f'flower{i}' for i in range(4) if n(f'flower{i}')]; St = [f'stone{i}' for i in range(4) if n(f'stone{i}')]
print('tufts', lots(T, 9000, 26, .6, 1.25, (0, 3), .75), 'flowers', lots(Fl, 900, 14, .8, 1.2, (0, 3), .7), 'stones', lots(St, 260, 24, .18, .75, (0, 1, 2, 3), .6, 1.3, 1.6), lots(St, 26, 40, .8, 1.5, (0, 1, 2, 3), .7, 1.3, 6)); open(O + '/scatter.txt', 'w').write('\n'.join(L) + '\n')
