#!/usr/bin/env python3
"""Cuts films into checked pieces and writes the list that the app reads.
   publish.py OUT BRANCH film...   film = path of skywalk-NN.mp4 (NN = scene number + 1); extra facts per film come from film/films.json
   writes OUT/pieces/ (to be pushed as the branch BRANCH) and OUT/index.json (belongs on main as films/index.json). Films on the old list that are not given stay on it."""
import sys, os, json, hashlib, re
OUT, BR, F = sys.argv[1], sys.argv[2], sys.argv[3:]
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); PIECE = 40 << 20
info = json.load(open(R + '/film/films.json')); old = {}
if os.path.exists(R + '/films/index.json'): old = {f['stop']: f for f in json.load(open(R + '/films/index.json'))['films']}
os.makedirs(OUT + '/pieces', exist_ok=True); new = {}
for p in F:
    stop = int(re.search(r'skywalk-(\d\d)', os.path.basename(p)).group(1)) - 1; q = []; all_ = hashlib.sha256(); n = 0
    with open(p, 'rb') as f:
        while True:
            b = f.read(PIECE)
            if not b: break
            name = '%02d.%03d' % (stop + 1, len(q)); open(OUT + '/pieces/' + name, 'wb').write(b); all_.update(b); n += len(b); q.append([BR + '/' + name, len(b), hashlib.sha256(b).hexdigest()])
    new[stop] = {'v': all_.hexdigest()[:8], 'size': n, 'parts': q}
films = []
for i in info:
    k = i['stop']; o = new.get(k) or {a: old[k][a] for a in ('v', 'size', 'parts')} if k in new or k in old else None
    if o: films.append({**i, **o})
json.dump({'films': films}, open(OUT + '/index.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(films), 'films', sum(f['size'] for f in films), 'bytes,', len(os.listdir(OUT + '/pieces')), 'pieces')
