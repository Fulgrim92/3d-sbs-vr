package dev.skywalk.three;

/** Where the head points, worked out from the phone's sensors. No Android in here, so it can be tested anywhere. */
class Eye {
    /** columns = the picture's right, up and forward for the way the phone is held, in the film's own right, up, forward; ready for a mat3 */
    final float[] h = { 1, 0, 0, 0, 1, 0, 0, 0, 1 };
    float yaw, pitch; // of the view in the film, radians, right and up
    float turn; // the way he looks, not counted from the middle of the film
    private float north = Float.NaN;

    void centre() { north = Float.NaN; }
    /** moves the middle to the right by this much */
    void shift(float d) { north += d; yaw -= d; }

    /** r = turn from phone to world (z up) by rows, g = turning speed (rad/s) round the phone's axes, lead = seconds ahead, flip = held the other way round */
    void set(float[] r, float[] g, float lead, boolean flip) {
        float s = flip ? -1 : 1;
        // the phone lies on its side: its right edge is up and its top is left (or the opposite)
        float[] x = { 0, -s, 0 }, y = { s, 0, 0 }, z = { 0, 0, -1 };
        ahead(x, g, lead); ahead(y, g, lead); ahead(z, g, lead);
        float[] wx = to(r, x), wy = to(r, y), wz = to(r, z);
        float level = (float) Math.hypot(wz[0], wz[1]);
        if (Float.isNaN(north)) {
            // looking almost straight up or down, the top of the picture says where forward is
            float a = level > .3f ? wz[0] : wz[2] > 0 ? -wy[0] : wy[0], b = level > .3f ? wz[1] : wz[2] > 0 ? -wy[1] : wy[1];
            north = (float) Math.atan2(a, b);
        }
        float c = (float) Math.cos(north), n = (float) Math.sin(north);
        put(0, wx, c, n); put(3, wy, c, n); put(6, wz, c, n);
        yaw = (float) Math.atan2(h[6], h[8]); turn = yaw + north;
        pitch = (float) Math.asin(Math.max(-1, Math.min(1, h[7])));
    }
    private void put(int o, float[] w, float c, float n) { h[o] = w[0] * c - w[1] * n; h[o + 1] = w[2]; h[o + 2] = w[0] * n + w[1] * c; }
    private static float[] to(float[] r, float[] v) { return new float[] { r[0] * v[0] + r[1] * v[1] + r[2] * v[2], r[3] * v[0] + r[4] * v[1] + r[5] * v[2], r[6] * v[0] + r[7] * v[1] + r[8] * v[2] }; }
    /** v + g x v * t, brought back to length 1 */
    private static void ahead(float[] v, float[] g, float t) {
        float x = v[0] + (g[1] * v[2] - g[2] * v[1]) * t, y = v[1] + (g[2] * v[0] - g[0] * v[2]) * t, z = v[2] + (g[0] * v[1] - g[1] * v[0]) * t, l = (float) Math.sqrt(x * x + y * y + z * z);
        v[0] = x / l; v[1] = y / l; v[2] = z / l;
    }
}
