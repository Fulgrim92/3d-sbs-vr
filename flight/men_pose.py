"""Pose tracks: me (film seconds), the mates in flight, standing, jumping, under the canopy."""
from men_lib import *
from scipy.interpolate import PchipInterpolator
def tr(t, *kv): k = np.array(kv, float).reshape(-1, 2); return float(np.interp(t, *_pc(tuple(map(tuple, k)))) if False else _p(tuple(map(tuple, k)))(np.clip(t, k[0, 0], k[-1, 0])))
from functools import lru_cache
@lru_cache(None)
def _p(k): k = np.array(k); return PchipInterpolator(k[:, 0], k[:, 1])
Z3 = np.zeros(3); RX = lambda d: rot([d * rad, 0, 0]); RY = lambda d: rot([0, d * rad, 0]); RZ = lambda d: rot([0, 0, d * rad])
def legd(flex=0, spread=0, kn=0, an=0, tw=0): return dict(hip=np.array([-flex, tw, spread]) * rad, kn=kn * rad, an=np.array([an * rad, 0, 0]))
def A_stand(k=0.): return arm(sh=[0, -.20 + k * .5, -57 * rad + k], ut=.80, el=.38, ft=.55, clav=[0, 0, -.14], wr=[0, .08, 0], curl=curls(.38, .3))
def A_fly(sw=19., dih=-3., k=0.): return arm(sh=[0, -dih * rad, -sw * rad], ut=.10, el=.17, ft=-.06, clav=[0, 0, 0], wr=[0, -.10, .16], curl=curls(.17 + k, .25))
def L_fly(sp=12.5, flex=-7., kn=4., an=58.): return legd(flex, sp, kn, an)
def wob(t, f, s): return np.sin(2 * np.pi * f * t + s) + .6 * np.sin(2 * np.pi * f * 1.71 * t + 2.3 * s + 1) + .4 * np.sin(2 * np.pi * f * 2.63 * t + 4.1 * s)
PITCH = 107.
def eye_bend(q): return q
def plant(q, ank, front=(0, 0, 1), foot=None):
    for s in (0, 1): m = M if s else np.ones(3); q['leg'][s] = ik_leg(q, s, np.array(ank[s]), np.eye(3) if foot is None else foot, front)
    return q
def Q(**k): q = dict(R=np.eye(3), pos=np.zeros(3), eye=1, org=np.zeros(3), ext=0., waist=Z3, chest=Z3, head=Z3, arm=[A_stand(), A_stand()], leg=[legd(0, -5), legd(0, -5)]); q.update(k); return q
def hands_up(q, pull, t, w=1.):  # pull: 0 = toggles up, 1 = at the hips; right and left
    for s in (0, 1):
        g = 1 if s == 0 else -1; p = pull[s]; y = np.interp(p, [0, .25, .5, .75, 1], [.285, .05, -.20, -.45, -.665]); x = np.interp(p, [0, .25, .5, .75, 1], [.250, .285, .315, .325, .330]); z = np.interp(p, [0, .25, .5, .75, 1], [.14, .19, .20, .13, .02]); a = np.interp(p, [0, .25, .5, .75, 1], [82, 62, 25, -12, -48]) * rad; h = np.array([-.10 * g, np.sin(a), np.cos(a)]); pa = np.array([-.45 * g * (1 - p), -np.cos(a), np.sin(a)]); pole = np.array([.8 * g, -.55, -.25 - .5 * p]); cl = np.interp(p, [0, .3, .6, 1], [.50, .25, 0, -.05])
        q['arm'][s] = ik_arm(q, s, [x * g, y, z], pole, h, pa, clav=(0, 0, cl)); q['arm'][s]['curl'] = curls(.86, .8)
    return q
FEET = np.array([[.118, -1.68 + .093, -.235], [-.118, -1.68 + .093, -.215]])
def toggles(t):  # how far the toggles are down (right, left)
    f = tr(t, 146, 0, 146.6, .07, 148.3, .85, 149, 1.0, 150, 1.0); e = tr(t, 92, 0, 93.5, 1, 144, 1, 146, 0); s = [max(0, .035 + .035 * wob(t, .06, 1.)) * e + .16 * tr(t, 100, 0, 101.2, 1, 104, 1, 106, 0) + .10 * tr(t, 131, 0, 132, 1, 134, 1, 135.5, 0), max(0, .035 + .035 * wob(t, .053, 3.)) * e + .18 * tr(t, 116, 0, 117.3, 1, 120.5, 1, 122.5, 0)]; return [min(1, f + (1 - f) * x) for x in s]
def fly_q(t, amp=1., seed=0.):  # limbs in flight, small steering
    q = Q(ext=1.); r, p = wob(t, .11, seed), wob(t, .083, seed + 2); fr, fl = wob(t, .19, seed + 1), wob(t, .17, seed + 4)
    q['arm'] = [A_fly(10.5 + amp * (2.0 * r + .8 * p + .35 * fr), -3 + amp * (1.5 * r + .5 * fr), .02 * fr), A_fly(10.5 + amp * (-2.0 * r + .8 * p + .35 * fl), -3 + amp * (-1.5 * r + .5 * fl), .02 * fl)]; q['leg'] = [L_fly(12.5 + amp * .7 * p, -7 + amp * (1.0 * r + .4 * fl), 5 + amp * (1.5 * p + 1)), L_fly(12.5 + amp * .7 * p, -7 + amp * (-1.0 * r + .4 * fr), 5 + amp * (1 - 1.5 * p))]; q['waist'] = np.array([.02 * p, .015 * r, -.012 * r]) * amp; q['chest'] = np.array([.012 * fr * .4, 0, .01 * r]) * amp; return q, r, p
def lerpq(a, b, u):
    if u <= 0: return a
    if u >= 1: return b
    q = dict(b); q['arm'] = [blend(x, y, u) for x, y in zip(a['arm'], b['arm'])]; q['leg'] = [blend(x, y, u) for x, y in zip(a['leg'], b['leg'])]
    for k in ('waist', 'chest', 'head', 'head2', 'pos', 'org', 'ext'):
        if k in a and k in b: q[k] = np.asarray(a[k]) * (1 - u) + np.asarray(b[k]) * u
    q['R'] = rot(unrot(b['R'] @ a['R'].T) * u) @ a['R']; return q
def stand_me(t, w=1.):
    b = np.sin(2 * np.pi * t / 4.1); q = Q(); q['chest'] = np.array([-.010 * b, .012 * wob(t, .07, 0), 0]); k = .010 * b; q['arm'] = [A_stand(k + .02 * wob(t, .16, 1)), A_stand(k + .02 * wob(t, .14, 2))]
    for a in q['arm']: a['clav'] = a['clav'] + [0, 0, .012 * b]
    return plant(q, FEET)
def jump_q(t, q0, q1):  # limbs of the jump: t = 0 lean .. 1 push off .. 1.5 flight; q0 standing, q1 flying
    q = lerpq(q0, q1, 0); q = dict(q0); arms = ss(-.9, .75, t); q['arm'] = [blend(x, y, arms) for x, y in zip(q0['arm'], q1['arm'])]; u = ss(.55, 1.5, t); b = ss(-.35, .40, t) * (1 - ss(.45, .85, t)); q['leg'] = [blend(blend(legd(0, -5), legd(42, -4, 74, -32), b), y, u) for y in q1['leg']]; q['ext'] = ss(-.2, 1.4, t); th = tr(t, -1, 0, -.4, 7, 0, 22, .5, 40, 1.0, 70, 1.5, PITCH); q['R'] = RX(th); q['waist'] = np.array([.25 * b, 0, 0]) + q1['waist'] * u; q['chest'] = np.array([.15 * b, 0, 0]) + q1['chest'] * u; return q
def me(t):
    if t < 11: return stand_me(t)
    if t < 13.5:
        f, r, p = fly_q(t); q = jump_q(t - 12, stand_me(t), f); w = ss(11, 11.7, t); s = stand_me(t); q['leg'] = [blend(a, b, w) for a, b in zip(s['leg'], q['leg'])]; q['R'] = RZ(1.0 * r * ss(12.8, 13.5, t)) @ q['R']; return q
    f, r, p = fly_q(t); f['R'] = RZ(1.0 * r) @ RX(PITCH + .6 * p)
    if t < 88: return f
    if t < 92.5:
        th = tr(t, 88, PITCH + .6 * p, 88.6, 106, 89.0, 103, 89.4, 84, 89.9, 38, 90.35, -4, 90.75, -20, 91.2, -4, 91.6, 5, 92.0, 0, 92.5, -3); q = f; q['R'] = RZ(1.0 * r * (1 - ss(88, 89.5, t)) + 5 * ss(89.5, 90.4, t) * (1 - ss(91.2, 92.2, t))) @ RX(th); q['ext'] = 1 - ss(89.1, 90.6, t)
        # right hand: to the handle of the pilot chute, out into the wind, in
        g = ss(87.95, 88.36, t); h = {**ik_arm(q, 0, q['R'] @ (upper(q, np.array([.170, 1.060, -.135])) - origin(q)), q['R'] @ np.array([.75, .1, -.65]), q['R'] @ np.array([-.5, -.62, -.3]), q['R'] @ np.array([-.55, .5, .35])), 'curl': curls(.55, .5)}; out = arm(sh=[0, .75, -34 * rad], ut=-.5, el=.12, ft=-.3, clav=[0, .1, 0], curl=curls(.12)); inn = arm(sh=[0, -.75, -38 * rad], ut=.5, el=1.35, ft=.3, clav=[0, 0, .05], curl=curls(.45)); a = blend(f['arm'][0], h, g); a = blend(a, out, ss(88.38, 88.68, t)); a = blend(a, inn, ss(88.75, 89.3, t)); l = blend(f['arm'][1], inn, ss(88.55, 89.25, t)); q['arm'] = [a, l]
        up = hands_up({**q, 'arm': [None, None]}, toggles(t), t)['arm']; mid = arm(sh=[0, -.9, 25 * rad], ut=.2, el=1.0, ft=.4, clav=[0, 0, .3], curl=curls(.5)); u1, u2 = ss(89.4, 90.5, t), ss(90.4, 91.7, t); q['arm'] = [blend(blend(x, mid, u1), y, u2) for x, y in zip(q['arm'], up)]
        L = hang_legs(t); s = tr(t, 88.6, 0, 89.3, .5, 90.1, 1.0, 92, 1.0); k = tr(t, 89.6, 0, 90.5, 1, 91.3, .3, 92, 0); q['leg'] = [blend(x, y, s) for x, y in zip(q['leg'], L)]
        for x in q['leg']: x['hip'] = x['hip'] + np.array([-22 * rad * k, 0, 0]); x['kn'] = x['kn'] + 14 * rad * k
        q['waist'] = q['waist'] * (1 - s); return q
    q = Q(R=RZ(.6 * wob(t, .07, 1) * tr(t, 92.5, 0, 95, 1, 144, 1, 147, 0)) @ RX(-3 + 1.0 * wob(t, .09, 2) * tr(t, 92.5, 0, 95, 1, 144, 1, 147, 0) - 7 * tr(t, 146.5, 0, 148, 1, 149, .3, 149.6, 0) + 3 * tr(t, 148, 0, 149.5, 1))); pl = toggles(t); q['arm'] = [None, None]; hands_up(q, pl, t); q['leg'] = hang_legs(t); q['chest'] = np.array([-.008 * np.sin(2 * np.pi * t / 4.1), 0, 0])
    if t > 146:
        w = ss(146.8, 149.0, t); d = tr(t, 146.8, .16, 148.2, .10, 149.0, .0); g = plant(dict(q, leg=[None, None]), FEET + [0, d, tr(t, 146.8, .30, 148.3, .16, 149, .02, 150, .02)], foot=RX(tr(t, 146.8, 10, 148.6, -8, 149.05, 0))); q['leg'] = [blend(x, y, w) for x, y in zip(q['leg'], g['leg'])]
    return q
def hang_legs(t): a, b = wob(t, .13, 1), wob(t, .11, 3); return [legd(17 + 2.0 * a, -1, 27 + 2.5 * b, 14), legd(12 + 2.0 * b, 0, 33 + 2.5 * a, 17)]
def me_state(t): return dict(rig=1 - .72 * ss(88.75, 89.5, t), handle=0. if t > 88.36 else 1.)
def me_env(t):  # (cell pressure, weight, flutter, wind x y z, damping)
    fly = tr(t, 0, 0, 12.6, 0, 13.6, 1, 88.8, 1, 90.2, .12, 92, 0); g = 1 + .5 * wob(t, .21, 5.); air = tr(t, 0, 0, 12.4, 0, 13.4, 1, 89, 1, 90.5, .35, 146, .3, 149, 0); br = 1 + .8 * wob(t, .23, 2.); q = -4.0 * air; return (58 * fly, 1, (.35 + (1.6 + 1.1 * g) * fly * 4 + 1.2 * air * (1 - fly)) * 1.0, .9 * br * (1 - fly), 0, -1.3 * br * (1 - air) + q, 3.)
# ---- the mates
CHEST = np.array([0, 1.35, 0.])
def mate_fly(t, seed, T=4.):
    w = 2 * np.pi * t / T; r, p, a, b = np.sin(w + seed), np.sin(w * 2 + 1.3 * seed + 1), np.sin(3 * w + seed * 2), np.sin(4 * w + seed); q = Q(eye=0, org=CHEST, ext=1); q['R'] = RZ(2.5 * r) @ RX(PITCH + 1.0 * p); q['head'] = np.array([-46 * rad, .0, .0]); q['head2'] = np.array([-36 * rad, .10 * r, .03 * p]); q['arm'] = [A_fly(12 + 1.8 * r + .5 * a, -4 + 1.4 * r + .6 * b, .02 * a), A_fly(12 - 1.8 * r + .5 * b, -4 - 1.4 * r + .6 * a, .02 * b)]; q['leg'] = [L_fly(12.5 + .5 * p, -6 + 1.0 * r + .3 * a, 6 + p), L_fly(12.5 + .5 * p, -6 - 1.0 * r + .3 * b, 6 - p)]; return q
def mate_env(t, T=4., k=1.): w = 2 * np.pi * t / T; return (58 * k, 1, 6.5 + 2.5 * np.sin(w + 1), 0, 0, -4.5, 3.)
def mate_stand(t, who, T=6.):
    w = 2 * np.pi * t / T; q = Q(eye=0, org=np.array([0, 0, 0.]), pos=np.array([.010 * np.sin(w), -.0005 + .001 * np.sin(2 * w), .004 * np.sin(2 * w)])); b = np.sin(w * 2 - .5); q['chest'] = np.array([-.010 * b, .05 * np.sin(w + who), 0]); q['arm'] = [A_stand(.012 * b), A_stand(.012 * b + .02 * np.sin(w))]
    if who == 1:
        q['head'] = np.array([.06, tr(t, 0, .25, 1.4, .55, 2.6, .5, 3.2, -.30, 5.0, -.25, 6, .25), 0]); u = tr(t, 2.7, 0, 3.4, 1, 4.6, 1, 5.5, 0); k = .02 * np.sin(2 * np.pi * (t - 3) * 1.6) * tr(t, 3.2, 0, 3.6, 1, 4.4, 1, 4.8, 0); g = ik_arm(q, 0, [.40 + k, 1.60, .20], [.7, -.7, .0], [.05 + 4 * k, 1, .10], [0, -.1, 1], clav=(0, 0, .18)); g['curl'] = curls(.95, .75); q['arm'][0] = blend(q['arm'][0], g, u)
    else: q['head'] = np.array([.10 + .10 * tr(t, 3.2, 0, 3.6, 1, 4.0, -.4, 4.4, .8, 5, 0), tr(t, 0, -.35, 1.5, -.5, 3.0, .35, 4.6, .40, 6, -.35), 0]); q['arm'][1]['el'] = .55
    return plant(q, np.array([[.13, .093, .01], [-.12, .093, -.02]]))
def stand_env(t, T=6.): w = 2 * np.pi * t / T; return (0, 1, .5, .8 * np.sin(w), 0, -1.4 - 1.0 * np.sin(2 * w), 3.)
def mate_jump(t):
    f = mate_fly(t, 1.); s = mate_stand(0., 1); s['arm'] = [A_stand(), A_stand()]; q = jump_q((t - 1.0) if t < 2.4 else 1.4 + (t - 2.4), s, f); sd = {**s}; w = ss(.05, .5, t); q['leg'] = [blend(a, b, w) for a, b in zip(s['leg'], q['leg'])]; q['eye'] = 0; q['org'] = CHEST; q['pos'] = np.zeros(3); q['head'] = f['head'] * ss(.6, 2.4, t); q['head2'] = f['head2'] * ss(.6, 2.4, t); q['ext'] = 1.
    if t > 2.5: q = lerpq(q, f, ss(2.5, 3, t))
    return q
def jump_env(t): u = ss(1.5, 2.5, t); return (58 * u, 1, .4 + 6 * u, 0, 0, -1.2 - 3.5 * u, 3.)
def mate_hang(t, who, T=5.):
    w = 2 * np.pi * t / T; q = Q(R=RZ(1.5 * np.sin(w + who)) @ RX(-3 + 1.0 * np.sin(w)), eye=1); q['arm'] = [None, None]; hands_up(q, [.07 + .05 * np.sin(w + who), .07 - .05 * np.sin(w + who)], t); a = np.sin(w + 1 + who); q['leg'] = [legd(18 + 2 * a, -1, 28 - 2 * a, 14), legd(11 - 2 * a, 1, 34 + 2 * a, 18)]; d = q['R'] @ (upper(q, CHEST) - origin(q)); q['pos'] = -d; q['head'] = np.array([.08, .35 * np.sin(w + who * 2), 0]); return q
def hang_env(t, T=5.): w = 2 * np.pi * t / T; return (0, 1, 1.4, .5 * np.sin(w), 0, -2.8 - .7 * np.sin(2 * w), 3.)
