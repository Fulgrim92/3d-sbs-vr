package dev.skywalk.three;

/** Fits the picture to the wearer's eyes while the phone is out of reach: the head is the slider, holding still keeps the value. No Android in here, so it can be tested anywhere. */
class Fit {
    static final int WIDTH = 1, HEIGHT = 2, MIDDLE = 3, EDGES = 4, SIZE = 5, CHECK = 6;
    static final float HOLD = 3, READ = 3, HEAR = 7; // seconds: to hold still, to read before the head counts, and to hear it all before holding still counts
    static final String[] TITLE = { "", "Yellow above blue", "Same height", "Rings in the middle", "Straight lines", "Size", "Is it one clear picture?" };
    static final String[] TEXT = { "",
        "Turn your head slowly left or right, until yellow stands exactly above blue. Then hold still.",
        "Nod slowly up or down, until yellow and blue are at the same height. Then hold still.",
        "Nod slowly up or down, until the rings sit in the middle of your view. Then hold still.",
        "Turn your head slowly left or right, until the lines near the edge look straight. Then hold still.",
        "Turn right for a bigger picture, left for a smaller one. Then hold still.",
        "Is it one clear picture? Look a little down and rest your eyes on Keep, Again or Undo." };
    static final String[] SHORT = { "", "Turn slowly left or right, then hold still", "Nod slowly, then hold still", "Nod slowly, then hold still", "Turn slowly left or right, then hold still", "Turn slowly left or right, then hold still", "" }; // on the picture; the voice says it in full
    private static final float[] LOW = { 0, 0, -.1f, -.18f, 0, .75f }, HIGH = { 0, .4f, .1f, .18f, .8f, 1.3f }, GAIN = { 0, .55f, .23f, .5f, 1.15f, .9f }; // gain per radian of the head

    int step; // 0 = no fitting
    float t, still;
    private boolean all, moved;
    private float from, zero, rest;
    private final float[] old = new float[6];

    boolean busy() { return step > 0 && step < CHECK; }

    void begin(int s, boolean all, Glass g) { for (int i = 1; i < 6; i++) old[i] = get(g, i); this.all = all; go(s); }
    void again() { go(all ? WIDTH : last); }
    void undo(Glass g) { for (int i = 1; i < 6; i++) set(g, i, old[i]); step = 0; }
    private int last;
    private void go(int s) { step = s; if (s < CHECK) last = s; t = still = 0; moved = false; }
    /** to the next step, or to the question at the end */
    void next() { go(all && step < SIZE ? step + 1 : CHECK); }

    /** One picture later; true when a step has just been finished. */
    boolean turn(float yaw, float pitch, float dt, Glass g) {
        if (step == 0) return false;
        t += dt;
        if (step == CHECK) return false;
        float now = step == HEIGHT || step == MIDDLE ? pitch : yaw;
        if (t < READ) { zero = rest = now; from = get(g, step); return false; }
        float d = wrap(now - zero), v = from + d * GAIN[step], c = Math.max(LOW[step], Math.min(HIGH[step], v));
        if (c != v) zero = now - (c - from) / GAIN[step]; // at the end of the range, turning back works at once
        float was = get(g, step);
        set(g, step, was + (c - was) * Math.min(1, dt * 14));
        if (Math.abs(d) > .035f) moved = true;
        if (Math.abs(wrap(now - rest)) > .014f) { rest = now; still = 0; }
        else if (t > (moved ? HEAR : 15)) still += dt;
        if (still < HOLD) return false;
        next();
        return true;
    }
    private static float wrap(float a) { return (float) Math.atan2(Math.sin(a), Math.cos(a)); }
    static float get(Glass g, int i) { return i == WIDTH ? g.spacing : i == HEIGHT ? g.tilt : i == MIDDLE ? g.middle : i == EDGES ? g.bend : g.zoom; }
    static void set(Glass g, int i, float v) { if (i == WIDTH) g.spacing = v; else if (i == HEIGHT) g.tilt = v; else if (i == MIDDLE) g.middle = v; else if (i == EDGES) g.bend = v; else g.zoom = v; }
}
