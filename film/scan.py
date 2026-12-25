"""Looks at every picture of a finished film: python3 film/scan.py FILM...   Prints pictures that jump (much more change than their neighbours), stand still or are black, and the mean light along the film."""
import subprocess, sys
import numpy as np
for f in sys.argv[1:]:
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '2', '-i', f, '-vf', 'scale=480:270:flags=area,format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE); a = None; d = []; m = []
    while True:
        b = p.stdout.read(480 * 270)
        if len(b) < 480 * 270: break
        c = np.frombuffer(b, np.uint8).astype(np.int16); m.append(c.mean())
        if a is not None: d.append(np.abs(c - a).mean())
        a = c
    p.wait(); d = np.array(d); m = np.array(m); k = np.array([np.median(np.r_[d[max(0, i - 8):i], d[i + 1:i + 9]]) for i in range(len(d))]); r = (d + .05) / (k + .05)
    jump = [(i + 1, round(float(r[i]), 1), round(float(d[i]), 2)) for i in np.argsort(-r)[:5] if r[i] > 1.8 and d[i] > .4]; still = np.where((d < .004) & (k > .05))[0]
    print(f.split('/')[-1], len(m), 'pictures | jumps (picture, times the usual, change):', jump or 'none', '| standing still:', (still[:8] + 1).tolist() or 'none', '| black:', int((m < .5).sum()), '| light', m[::max(1, len(m) // 10)].round(0).astype(int).tolist(), flush=True)
