#!/usr/bin/env python3
"""slots.py LIST: turns the list made by film/tracks.sh (numbered in the order of showing) into film/films.json.
   "src" = stop of the film camera; "stop" = fixed place in the app: old films keep the number they always had, new scenes come after them. The order of the list is the order of showing."""
import json, os, sys
SLOT = [0, 1, 14, 2, 3, 4, 5, 16, 6, 15, 7, 8, 9, 10, 11, 12, 13]
R = os.path.dirname(os.path.abspath(__file__)); a = sorted(json.load(open(sys.argv[1])), key=lambda f: f['stop'])
if len(a) != len(SLOT): sys.exit('%d scenes in the list, %d expected' % (len(a), len(SLOT)))
json.dump([{**f, 'stop': SLOT[f['stop']], 'src': f['stop'], 'view': 360} for f in a], open(R + '/films.json', 'w'), ensure_ascii=False, separators=(',', ':'))
