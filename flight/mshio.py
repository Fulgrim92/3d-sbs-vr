"""Reads and writes the model files of FLIGHT.md. col = (nv, 4) bytes: sRGB and material."""
import numpy as np
def normals(p, i):
    n = np.zeros_like(p, dtype='f8'); f = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]])
    for k in range(3): np.add.at(n, i[:, k], f)
    return (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-20)).astype('f4')
def save(name, pos, col, idx, nrm=None):
    pos = np.asarray(pos, '<f4'); idx = np.asarray(idx, '<u4'); col = np.asarray(col, 'u1'); nrm = normals(pos, idx) if nrm is None else np.asarray(nrm, '<f4'); assert pos.shape == nrm.shape and col.shape == (len(pos), 4) and idx.max() < len(pos) and np.isfinite(pos).all()
    with open(name, 'wb') as f: f.write(b'MSH1'); np.array([len(pos), len(idx)], '<u4').tofile(f); pos.tofile(f); nrm.tofile(f); col.tofile(f); idx.tofile(f)
def save_anm(name, times, keys, col, idx, loop=0.):
    keys = np.asarray(keys, '<f4'); idx = np.asarray(idx, '<u4'); col = np.asarray(col, 'u1'); assert keys.ndim == 3 and len(times) == len(keys) and col.shape == (keys.shape[1], 4) and idx.max() < keys.shape[1] and np.isfinite(keys).all()
    with open(name, 'wb') as f: f.write(b'ANM1'); np.array([keys.shape[1], len(idx), len(keys)], '<u4').tofile(f); np.array([loop, *times], '<f4').tofile(f); col.tofile(f); idx.tofile(f); keys.tofile(f)
def load(name):
    b = open(name, 'rb').read(); nv, nt = np.frombuffer(b, '<u4', 2, 4); assert b[:4] == b'MSH1'; o = 12; p = np.frombuffer(b, '<f4', nv * 3, o).reshape(-1, 3); o += nv * 12; n = np.frombuffer(b, '<f4', nv * 3, o).reshape(-1, 3); o += nv * 12; c = np.frombuffer(b, 'u1', nv * 4, o).reshape(-1, 4); o += nv * 4; return p, n, c, np.frombuffer(b, '<u4', nt * 3, o).reshape(-1, 3)
