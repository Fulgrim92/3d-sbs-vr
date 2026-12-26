#!/usr/bin/env python3
"""One of several machines that film together: python3 film/worker.py K N [recorders, 4] [minutes, 110]
   Reads film-job/jobs.json from the branch film-job (list of pieces, each with its page), films every Nth piece starting with the Kth, then helps with what is left of the others.
   K >= N: only helps, from the end of the list; up to HELP helpers (K = N .. N + HELP - 1) stay out of each other's way.
   Every finished piece is pushed at once to the branch film-wK, so nothing is lost when the machine stops: the same command goes on where it was. Ends after the given minutes, or with ALL_DONE.
   Uses only this repository, the browser and ffmpeg of the machine."""
import json, os, shutil, subprocess, sys, threading, time
K, N = int(sys.argv[1]), int(sys.argv[2]); WORK = int(sys.argv[3]) if len(sys.argv) > 3 else 4; END = time.time() + 60 * (float(sys.argv[4]) if len(sys.argv) > 4 else 110)
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W = os.environ.get('FILMDIR') or os.path.join(os.path.dirname(R), 'film-out'); ME = 'film-w%d' % K; HELP = 5; lock = threading.RLock(); busy = set(); fails = {}
def sh(*a, cwd=R, ok=True, t=900):
    r = subprocess.run(a, cwd=cwd, capture_output=True, text=True, timeout=t)
    if ok and r.returncode: raise RuntimeError(' '.join(a)[:200] + ': ' + (r.stdout + r.stderr)[-500:])
    return r.stdout
def log(*a):
    with lock: print(time.strftime('%H:%M:%S'), *a, flush=True)
os.makedirs(W + '/tmp', exist_ok=True); [os.remove(W + '/tmp/' + f) for f in os.listdir(W + '/tmp')]; G = W + '/git'
if not os.path.exists(G + '/.git'): # a small repository of its own for the finished pieces; it borrows the address and access of the checkout
    os.makedirs(G, exist_ok=True); sh('git', 'init', '-q', '-b', ME, cwd=G); sh('git', 'remote', 'add', 'origin', sh('git', 'remote', 'get-url', 'origin').strip(), cwd=G)
    for k, v in (('user.name', 'Claude'), ('user.email', 'noreply@anthropic.com'), ('gc.auto', '0'), ('core.compression', '0')): sh('git', 'config', k, v, cwd=G)
    sh('git', 'config', 'remote.origin.promisor', 'true', cwd=G); sh('git', 'config', 'remote.origin.partialclonefilter', 'blob:none', cwd=G)
if sh('git', 'ls-remote', 'origin', 'refs/heads/' + ME): # after a restart: go on from what is there (names only, the films stay where they are)
    sh('git', 'fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', ME, cwd=G); sh('git', 'update-ref', 'refs/heads/' + ME, 'FETCH_HEAD', cwd=G); sh('git', 'read-tree', ME, cwd=G)
mine = set()
def news(): # the newest list, and which pieces exist on any machine
    sh('git', 'fetch', '-q', '--depth=1', 'origin', 'film-job'); J = json.loads(sh('git', 'show', 'FETCH_HEAD:film-job/jobs.json')); done = set()
    for p in {j['page'] for j in J['jobs']}:
        f = f'{W}/{p}'
        if not os.path.exists(f): open(f + '.new', 'w').write(sh('git', 'show', 'FETCH_HEAD:film-job/' + p)); os.replace(f + '.new', f)
    for l in sh('git', 'ls-remote', 'origin', 'refs/heads/film-w*').splitlines():
        b = l.split('refs/heads/')[1]; sh('git', 'fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', b); done |= set(sh('git', 'ls-tree', '--name-only', 'FETCH_HEAD').split())
    return J, done
def frames(f): return int(sh('ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', f).strip().strip(',') or 0)
def codec(j): m = str(j.get('max', 40)) + '000'; return ['-c:v', 'libx265', '-preset', j.get('preset', 'medium'), '-crf', str(j['crf']), '-x265-params', f'log-level=error:pools=2:frame-threads=1:rc-lookahead=15:keyint=60:min-keyint=60:scenecut=0:open-gop=0:aq-mode=3:vbv-maxrate={m}:vbv-bufsize={m}:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited', '-tag:v', 'hvc1', '-video_track_timescale', '15360']
def push(name, f):
    with lock:
        h = sh('git', 'hash-object', '-w', f, cwd=G).strip(); sh('git', 'update-index', '--add', '--cacheinfo', '100644,' + h + ',' + name, cwd=G); t = sh('git', 'write-tree', '--missing-ok', cwd=G).strip()
        o = subprocess.run(['git', 'rev-parse', '-q', '--verify', ME], cwd=G, capture_output=True, text=True).stdout.strip(); c = sh('git', 'commit-tree', t, *(['-p', o] if o else []), '-m', name, cwd=G).strip(); sh('git', 'update-ref', 'refs/heads/' + ME, c, cwd=G); mine.add(name)
        for i in range(8):
            try: sh('git', 'push', '-q', 'origin', ME + ':refs/heads/' + ME, cwd=G); break
            except Exception as e: log('push failed, again', str(e)[-200:]); time.sleep(15 * (i + 1))
        else: raise RuntimeError('push does not work; the next piece takes this one along')
        os.remove(f)
def film(j):
    t = f"{W}/tmp/{j['id']}.mp4"; t0 = time.time(); e = dict(os.environ, VCODEC=json.dumps(codec(j)))
    p = subprocess.Popen(['node', '--expose-gc', R + '/film/shoot.cjs', f"{W}/{j['page']}", t, str(j['stop']), str(j['from']), str(j['n']), '30'], env=e, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try: o = p.communicate(timeout=1200 + 90 * j['n'])[0]
    except subprocess.TimeoutExpired: p.terminate(); o = 'too slow'
    n = frames(t) if p.returncode == 0 and os.path.exists(t) else 0
    if n != j['n'] or '[e]' in o: fails[j['id']] = fails.get(j['id'], 0) + 1; log('FAILED', j['id'], n, o[-400:].replace('\n', ' ')); return
    z = os.path.getsize(t); push(j['id'] + '.mp4', t); log('piece', j['id'], round((time.time() - t0) / n, 1), 's a picture', round(z * 8 / (n / 30) / 1e6, 1), 'Mbit/s')
state = {}
def look():
    for i in range(6):
        try: J, d = news(); break
        except Exception as e:
            if i == 5: raise
            log('list not read, again', str(e)[-160:].replace('\n', ' ')); time.sleep(5 + 10 * i)
    state.update(J=J, d=d, t=time.time()); return J, d
def nextjob():
    with lock:
        if time.time() > END: return None
        J, d = look() if time.time() - state.get('t', 0) > 240 else (state['J'], state['d']); L = J['jobs']
        free = lambda j: j['id'] + '.mp4' not in d and j['id'] not in busy and fails.get(j['id'], 0) < 3 and j['id'] + '.mp4' not in mine
        q = [j for i, j in enumerate(L) if i % N == K and free(j)] or [j for i, j in reversed(list(enumerate(L))) if (len(L) - 1 - i) % HELP == K % HELP and free(j)] or [j for j in reversed(L) if free(j)]
        if q: busy.add(q[0]['id']); return q[0]
        return 'end' if J.get('final') else 'wait'
def worker():
    while True:
        try: j = nextjob()
        except Exception as e: log('trouble', str(e)[-300:]); time.sleep(60); continue
        if j is None or j == 'end': return
        if j == 'wait': time.sleep(120); continue
        try: film(j)
        except Exception as e: fails[j['id']] = fails.get(j['id'], 0) + 1; log('trouble', j['id'], str(e)[-300:])
        finally: busy.discard(j['id'])
J, d = look(); log('START machine', K, 'of', N, '|', len(J['jobs']), 'pieces,', len([j for j in J['jobs'] if j['id'] + '.mp4' in d]), 'there already')
T = [threading.Thread(target=worker) for _ in range(WORK)]; [t.start() for t in T]; [t.join() for t in T]
J, d = look(); left = [j['id'] for j in J['jobs'] if j['id'] + '.mp4' not in d]; log('ALL_DONE' if not left and J.get('final') else 'PAUSE, start the same command again', '|', len(left), 'pieces left, failed here:', [f for f in fails if fails[f] > 2] or 'none')
