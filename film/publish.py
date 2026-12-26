#!/usr/bin/env python3
"""Cuts films into checked pieces and writes the list that the app reads.
   publish.py OUT BRANCH film...   film = path of skywalk-NN.mp4 (NN = "src" + 1, the stop of the film camera; the pieces get the number of the place in the app); extra facts per film come from film/films.json
   writes OUT/pieces/ (to be pushed as the branch BRANCH) and OUT/index.json (belongs on main as films/list-2.json; films/index.json is the list of the app up to v15). Films on the old list that are not given stay on it."""
import sys, os, json, hashlib, re
OUT, BR, F = sys.argv[1], sys.argv[2], sys.argv[3:]
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); PIECE = 40 << 20
info = json.load(open(R + '/film/films.json')); old = {}; place = {i.get('src', i['stop']): i['stop'] for i in info}
if os.path.exists(R + '/films/list-2.json'): old = {f['stop']: f for f in json.load(open(R + '/films/list-2.json'))['films']}
os.makedirs(OUT + '/pieces', exist_ok=True); new = {}
for p in F:
    stop = place[int(re.search(r'skywalk-(\d\d)', os.path.basename(p)).group(1)) - 1]; q = []; all_ = hashlib.sha256(); n = 0
    with open(p, 'rb') as f:
        while True:
            b = f.read(PIECE)
            if not b: break
            name = '%02d.%03d' % (stop + 1, len(q)); open(OUT + '/pieces/' + name, 'wb').write(b); all_.update(b); n += len(b); q.append([BR + '/' + name, len(b), hashlib.sha256(b).hexdigest()])
    new[stop] = {'v': all_.hexdigest()[:8], 'size': n, 'parts': q}
films = []
for i in info:
    k = i['stop']
    if k in new: films.append({**{a: b for a, b in i.items() if a != 'src'}, **new[k]})
    elif k in old: films.append(old[k]) # not filmed again: everything about it stays, its length too
json.dump({'films': films}, open(OUT + '/index.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(films), 'films', sum(f['size'] for f in films), 'bytes,', len(os.listdir(OUT + '/pieces')), 'pieces')
