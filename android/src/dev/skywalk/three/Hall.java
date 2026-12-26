package dev.skywalk.three;

/** Where the scenes hang on the round wall that he stands in when the app begins: ocean, mountain, space from left to right, three above each other. No Android in here, so it can be tested anywhere. */
class Hall {
    static final float W = .415f, H = W * 9 / 16, PX = .44f, PY = .262f, GAP = .07f, MID = .02f; // a picture's width as an angle, its height as a slope; the steps to the next one; between the groups; the middle row
    static final int ROWS = 3;
    static final float HOLD = 2.2f; // seconds of looking until a scene begins

    int n; // how many scenes
    final int[] scene;
    final float[] a, t; // middle of each picture: angle to the right, slope up
    final float[] left = new float[3]; // where the groups begin; NaN = there is none
    float half, top, bottom; // the wall itself

    /** all = the scenes that can be watched, in their order; kind = 0, 1, 2 for each */
    Hall(int[] all, int[] kind) {
        scene = new int[all.length]; a = new float[all.length]; t = new float[all.length];
        int[] cols = new int[3]; for (int k : kind) cols[k]++;
        float wide = -GAP; for (int q = 0; q < 3; q++) { cols[q] = (cols[q] + ROWS - 1) / ROWS; if (cols[q] > 0) wide += cols[q] * PX + GAP; }
        float x = -wide / 2;
        for (int q = 0; q < 3; q++) {
            left[q] = cols[q] == 0 ? Float.NaN : x + (PX - W) / 2;
            for (int i = 0, m = 0; i < all.length; i++) if (kind[i] == q) { scene[n] = all[i]; a[n] = x + (m % cols[q] + .5f) * PX; t[n++] = MID + (1 - m++ / cols[q]) * PY; }
            if (cols[q] > 0) x += cols[q] * PX + GAP;
        }
        half = wide / 2 + .03f; top = MID + PY + H / 2 + .12f; bottom = MID - PY - H / 2 - .02f;
    }

    /** the picture that he looks at, -1 = none; the one he was looking at (now) holds on a little beyond its edge, so that a trembling head does not lose it */
    int at(float yaw, float pitch, int now) {
        float s = (float) Math.tan(Math.max(-1.3f, Math.min(1.3f, pitch)));
        if (now >= 0 && now < n && in(now, yaw, s, .035f)) return now;
        for (int i = 0; i < n; i++) if (in(i, yaw, s, 0)) return i;
        return -1;
    }
    private boolean in(int i, float yaw, float s, float more) { return Math.abs(yaw - a[i]) < W / 2 + more && Math.abs(s - t[i]) < H / 2 + more; }
}
