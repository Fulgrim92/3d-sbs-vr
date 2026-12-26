#!/usr/bin/env python3
"""jobs.py LIST TAG PAGE STOP[:PIECE[:CRF]] ...   adds the pieces of these stops of the film camera to the list of film/worker.py (LIST = film-job/jobs.json). TAG names the page: a new page gets a new tag, and its pieces new names. --final as last word: nothing more will come."""
import json, os, sys
R = os.path.dirname(os.path.abspath(__file__)); f, tag, page = sys.argv[1:4]; a = sys.argv[4:]; J = json.load(open(f)) if os.path.exists(f) else {'jobs': []}
sec = {i['src']: i['sec'] for i in json.load(open(R + '/films.json'))}; J['final'] = '--final' in a; new = []
for w in a:
    if w[0] == '-': continue
    s, n, crf = (w.split(':') + ['240', '22'][len(w.split(':')) - 1:])[:3]; s, n = int(s), int(n)
    J['jobs'] = [j for j in J['jobs'] if j['stop'] != s]; T = sec[s] * 30; new += [dict(id='%s-%02d-%04d' % (tag, s, k), page=page, stop=s, **{'from': k}, n=min(n, T - k), crf=float(crf)) for k in range(0, T, n)]
J['jobs'] += new; json.dump(J, open(f, 'w'), separators=(',', ':')); print(len(new), 'new,', len(J['jobs']), 'pieces,', sum(j['n'] for j in J['jobs']), 'pictures')
