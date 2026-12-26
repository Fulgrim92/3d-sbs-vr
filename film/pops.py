#!/usr/bin/env python3
"""pops.py FILM...   finds things that appear or vanish from one picture to the next: small fields of the picture that change far more than in the pictures just before and after. Prints time, how strongly, where (0..1 across and down) and how many fields."""
import subprocess, sys
import numpy as np
W, H, B = 960, 540, 12
for f in sys.argv[1:]:
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-nostdin', '-threads', '2', '-i', f, '-vf', f'scale={W}:{H}:flags=area,format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE); last = None; D = []; k = 0; out = []
    while True:
        b = p.stdout.read(W * H)
        if len(b) < W * H: break
        a = np.frombuffer(b, np.uint8).reshape(H, W).astype(np.float32)
        if last is not None:
            D.append(np.abs(a - last).reshape(H // B, B, W // B, B).mean((1, 3))); D = D[-5:]
            if len(D) == 5: # the middle one against its neighbours
                m = D[2]; n = np.maximum(np.maximum(D[0], D[1]), np.maximum(D[3], D[4])); q = (m > 6) & (m > 2.5 * n + 2); c = int(q.sum())
                if c >= 3: y, x = np.argwhere(q).mean(0); out.append((k - 2, c, round(float(m[q].max()), 1), round(x * B / W, 2), round(y * B / H, 2)))
        last = a; k += 1
    print(f.split('/')[-1], k, 'pictures;', len(out), 'pops', flush=True)
    for o in sorted(out, key=lambda o: -o[1])[:14]: print('   %.2f s (picture %d): %d fields, change %.0f, at %.2f %.2f' % (o[0] / 30, *o), flush=True)
