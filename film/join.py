#!/usr/bin/env python3
"""Makes finished films out of the pieces that the filming machines pushed: python3 film/join.py DIR JOBS.json SOUNDS STOP...
   DIR     work folder: DIR/hub.git (only the pieces, fetched when missing), DIR/skywalk-NN.mp4 (NN = stop of the film camera + 1)
   JOBS    film-job/jobs.json of the branch film-job: which pieces belong to a stop;  SOUNDS  folder with NN.wav
   Every piece must be there and have all its pictures; the picture is copied as it is, the sound becomes AAC. The branches are film-w0 .. film-w8."""
import json, os, subprocess, sys
D, JOBS, SND, STOPS = sys.argv[1], sys.argv[2], sys.argv[3], [int(a) for a in sys.argv[4:]]
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); HUB = D + '/hub.git'; os.makedirs(D, exist_ok=True)
SEC = {i.get('src', i['stop']): i['sec'] for i in json.load(open(R + '/film/films.json'))}
def run(*a, **k): return subprocess.run(a, capture_output=True, **k)
def git(*a): return run('git', '-c', 'gc.auto=0', '-C', HUB, *a)
if not os.path.exists(HUB):
    run('git', 'init', '-q', '--bare', HUB); git('remote', 'add', 'origin', run('git', '-C', R, 'remote', 'get-url', 'origin', text=True).stdout.strip())
    git('config', 'remote.origin.promisor', 'true'); git('config', 'remote.origin.partialclonefilter', 'blob:none')
at = {}
for w in range(9):
    if git('fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', 'film-w%d' % w).returncode: continue
    for l in git('ls-tree', 'FETCH_HEAD').stdout.decode().splitlines(): at.setdefault(l.split('\t')[1], l.split()[2])
jobs = [j for j in json.load(open(JOBS))['jobs']]
def frames(f): return int(run('ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', f, text=True).stdout.strip().strip(',') or 0)
bad = 0
for s in STOPS:
    L = sorted((j for j in jobs if j['stop'] == s), key=lambda j: j['from']); T = SEC[s]; out = '%s/skywalk-%02d.mp4' % (D, s + 1); parts = D + '/parts-%02d' % s; os.makedirs(parts, exist_ok=True); names = []; n = 0; why = ''
    for j in L:
        f = '%s/%s.mp4' % (parts, j['id'])
        if j['from'] != n: why = 'a gap before %s' % j['id']; break
        if j['id'] + '.mp4' not in at: why = j['id'] + ' is missing'; break
        if not (os.path.exists(f) and frames(f) == j['n']): open(f, 'wb').write(git('cat-file', 'blob', at[j['id'] + '.mp4']).stdout)
        if frames(f) != j['n']: why = '%s has %d pictures instead of %d' % (j['id'], frames(f), j['n']); break
        names.append(f); n += j['n']
    if not why and n != T * 30: why = '%d pictures instead of %d' % (n, T * 30)
    if not why:
        open(parts + '/list.txt', 'w').write(''.join("file '%s'\n" % os.path.abspath(f) for f in names))
        r = run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', parts + '/list.txt', '-i', '%s/%02d.wav' % (SND, s + 1), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-tag:v', 'hvc1', '-af', 'afade=t=out:st=%d:d=2,aresample=48000' % (T - 2), '-c:a', 'aac', '-b:a', '160k', '-t', str(T), '-movflags', '+faststart', out + '.tmp.mp4', text=True)
        if r.returncode or frames(out + '.tmp.mp4') != T * 30: why = 'joining failed: ' + r.stderr[-300:]
        else:
            os.rename(out + '.tmp.mp4', out)
            for f in names + [parts + '/list.txt']: os.remove(f)
            os.rmdir(parts); print('%2d done: %d s, %.0f MB, %.1f Mbit/s, %d pieces' % (s, T, os.path.getsize(out) / 1e6, os.path.getsize(out) * 8 / T / 1e6, len(L)), flush=True)
    if why: bad = 1; print('%2d NOT done: %s' % (s, why), flush=True)
sys.exit(bad)
