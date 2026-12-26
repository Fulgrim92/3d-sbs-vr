"""Shared tools of the life_*.py model makers: a mesh basket, tubes, leaves, flesh from a distance field, writing with a rename."""
import os, sys, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mshio
S = '/tmp/claude-0/s/584410812072/scratchpad'; OUT = os.environ.get('FLY', S + '/flight/out'); TMP = S + '/flight/tmp/life'
UP = np.array([0., 1, 0])
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def mix(a, b, t): return a + (b - a) * t
def sm(a, b, x): x = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def lin(c): return (np.asarray(c, float) / 255) ** 2.2
def srgb(c): return np.clip(np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5, 0, 255)
_pt = np.random.default_rng(5).random(4096)
def vn(p, seed=0):
    """value noise 0..1 at points p (n,3)"""
    p = np.asarray(p, float); i = np.floor(p).astype('i8'); f = p - i; f = f * f * (3 - 2 * f); o = 0
    for c in range(8):
        d = np.array([c & 1, c >> 1 & 1, c >> 2]); q = i + d; h = (q[:, 0] * 73856093 ^ q[:, 1] * 19349663 ^ q[:, 2] * 83492791 ^ (seed * 7919 + 13)); h = (h ^ (h >> 9)) * 2654435761 >> 7
        o = o + _pt[h & 4095] * np.prod(np.where(d, f, 1 - f), axis=1)
    return o
def fbm(p, seed=0, n=3): return sum(vn(np.asarray(p) * 2 ** k, seed + k) * .5 ** k for k in range(n)) / sum(.5 ** k for k in range(n))
class Mesh:
    """parts with position, normal (or None), colour in sRGB 0..255, material; W = whatever each corner needs for moving"""
    def __init__(s): s.p, s.n, s.c, s.i, s.w, s.k = [], [], [], [], [], 0
    def add(s, p, i, c, m, n=None, w=None):
        p = np.asarray(p, float).reshape(-1, 3); i = np.asarray(i, 'i8').reshape(-1, 3); c = np.broadcast_to(np.asarray(c, float), (len(p), 3)); m = np.broadcast_to(np.asarray(m, float), (len(p),)); v = s.k
        s.p.append(p); s.n.append(mshio.normals(p, i) if n is None else np.broadcast_to(n, p.shape)); s.c.append(np.column_stack([c, m])); s.i.append(i + v); s.w.append(w); s.k += len(p); return slice(v, s.k)
    def get(s): return np.concatenate(s.p), np.concatenate(s.n), np.concatenate(s.c), np.concatenate(s.i)
    def nt(s): return sum(map(len, s.i))
    def save(s, name, f=None):
        p, n, c, i = s.get(); p = p if f is None else f(p); c = c.copy(); c[:, :3] = np.clip(c[:, :3] + .5, 0, 255); t = f'{OUT}/.{os.getpid()}.tmp'; mshio.save(t, p, c.astype('u1'), i, n); os.rename(t, f'{OUT}/{name}'); print(name, len(p), 'corners', len(i), 'triangles', os.path.getsize(f'{OUT}/{name}') // 1024, 'kB', flush=True)
def save_anm(name, times, keys, col, idx, loop):
    t = f'{OUT}/.{os.getpid()}.tmp'; mshio.save_anm(t, times, keys, np.clip(col + .5, 0, 255).astype('u1') if col.dtype != np.uint8 else col, idx, loop); os.rename(t, f'{OUT}/{name}'); print(name, keys.shape[1], 'corners', len(idx), 'triangles', len(keys), 'keys', os.path.getsize(f'{OUT}/{name}') // 1024, 'kB', flush=True)
def frames(P):
    """tangent, side, up along a line of points without twist"""
    P = np.asarray(P, float); t = unit(np.gradient(P, axis=0)); a = np.array([0, 1., 0]) if abs(t[0, 1]) < .9 else np.array([1., 0, 0]); u = unit(np.cross(t[0], a)); U = [u]
    for k in range(1, len(P)): u = unit(u - t[k] * (u @ t[k])); U.append(u)
    U = np.array(U); return t, U, np.cross(t, U)
def tube(P, r, sides=6, cap=True):
    """round tube through P with radii r: positions, triangles"""
    P = np.asarray(P, float); n = len(P); r = np.broadcast_to(np.asarray(r, float), (n,)); t, u, v = frames(P); a = np.arange(sides) / sides * 2 * np.pi
    p = (P[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * v[:, None])).reshape(-1, 3); q = grid(n, sides, True)
    if cap: p = np.vstack([p, P[0], P[-1]]); j = np.arange(sides); k = (j + 1) % sides; q = np.vstack([q, np.column_stack([j, np.full(sides, n * sides), k]), np.column_stack([j + (n - 1) * sides, k + (n - 1) * sides, np.full(sides, n * sides + 1)])])
    return p, q
def grid(n, m, wrap=False):
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m if wrap else m - 1), indexing='ij'); a = (i * m + j).ravel(); b = (i * m + (j + 1) % m).ravel(); c = a + m; d = b + m
    return np.vstack([np.column_stack([a, b, c]), np.column_stack([b, d, c])])
def tris(base, d, side, L, W, neck=.0):
    """many thin leaves of one triangle: base corners W apart, point at L. All arrays (n,...)"""
    n = len(base); L = np.broadcast_to(L, (n,))[:, None]; W = np.broadcast_to(W, (n,))[:, None]; p = np.stack([base - side * W / 2, base + side * W / 2, base + d * L], 1); return p.reshape(-1, 3), np.arange(3 * n).reshape(-1, 3)
def kites(base, d, side, L, W, at=.42, fold=None):
    """leaves of two triangles: stem, right, point, left"""
    n = len(base); L = np.broadcast_to(L, (n,))[:, None]; W = np.broadcast_to(W, (n,))[:, None]; m = base + d * L * at; f = 0 if fold is None else fold; p = np.stack([base, m + side * W / 2 + f, base + d * L, m - side * W / 2 + f], 1); k = np.arange(n)[:, None] * 4; return p.reshape(-1, 3), np.vstack([k + [0, 1, 2], k + [0, 2, 3]])
def perp(d, rng): r = unit(rng.normal(size=d.shape)); return unit(np.cross(d, r))
def flesh(prims, box, h, smooth=1):
    """skin of a field f(points)->distance by marching cubes"""
    from skimage.measure import marching_cubes
    lo, hi = np.array(box[0], float), np.array(box[1], float); N = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[k] + np.arange(N[k]) * h for k in range(3)]; F = np.empty(N, 'f4')
    for i, x in enumerate(ax[0]): Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij'); F[i] = prims(np.column_stack([np.full(Y.size, x), Y.ravel(), Z.ravel()])).reshape(Y.shape)
    p, f, _, _ = marching_cubes(F, 0, spacing=(h, h, h)); return p + lo, f
def rot(axis, a):
    """rotation matrices (…,3,3) about unit axis by angle a, column vectors"""
    axis = unit(np.asarray(axis, float)); a = np.asarray(a, float); x, y, z = axis; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); s, c = np.sin(a)[..., None, None], np.cos(a)[..., None, None]; return np.eye(3) + s * K + (1 - c) * (K @ K)
