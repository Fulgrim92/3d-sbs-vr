package dev.skywalk.three;

import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.RectF;
import android.graphics.SurfaceTexture;
import android.graphics.Typeface;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.opengl.GLUtils;
import android.opengl.Matrix;
import android.view.Surface;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.concurrent.ConcurrentLinkedQueue;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;
import org.json.JSONArray;
import org.json.JSONObject;

/** Plays one film after the other and draws view, captions and menu. Everything here happens on the drawing thread. */
class Show implements GLSurfaceView.Renderer, MediaPlayer.OnPreparedListener, MediaPlayer.OnCompletionListener, MediaPlayer.OnErrorListener {
    static final int BACK = 0, HOLD = 1, NEXT = 2, CENTRE = 3, ADJUST = 4, OCEAN = 5, PEAK = 6, SPACE = 7, SOUND = 8, CLOSER = 9, APART = 10, LESS = 11, MORE = 12, SWAP = 13, DONE = 14, ALL = 15, STEP = 15 /* + step of the fitting */, KEEP = 21, AGAIN = 22, UNDO = 23;
    private static final int[][] MAIN = { { BACK, HOLD, NEXT, CENTRE, ADJUST }, { OCEAN, PEAK, SPACE, SOUND } }, TUNE = { { ALL, SWAP, DONE }, { STEP + 1, STEP + 2, STEP + 3 }, { STEP + 4, STEP + 5 } }, ASK = { {}, { KEEP, AGAIN, UNDO } };
    private static final float LIFT = .6f; // the question at the end of the fitting stands almost straight ahead

    private final FilmActivity a;
    private final Films films;
    private final SharedPreferences p;
    private final Glass glass;
    private final Eye eye = new Eye();
    final Fit fit = new Fit();
    private final ConcurrentLinkedQueue<Integer> asked = new ConcurrentLinkedQueue<Integer>();
    private final Bitmap sheet = Bitmap.createBitmap(Glass.SIZE, Glass.SIZE, Bitmap.Config.ARGB_8888);
    private final Canvas pen = new Canvas(sheet);
    private final Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final ArrayList<RectF> spots = new ArrayList<RectF>();
    private final ArrayList<Integer> acts = new ArrayList<Integer>();
    private final float[] M = new float[16];

    private int prog, film, page, uH, uM, uL, uF, uT, uG;
    private FloatBuffer tri;
    private SurfaceTexture tex;
    private Surface surface;
    private MediaPlayer mp;
    private volatile boolean ready, over, broken;
    private boolean playing, hold, mute, swap, tune, menu, dirty, first;
    private int cur, want = -1, over1 = -1, told = -1;
    private float light, sheen, capA, menuYaw, wait, gone;
    private long last;
    private String title = "", text = "", small = "";
    private float capFor;
    private boolean worn; // the phone sits in the headset and the head is still: the film may begin
    private float still, yaw0, pitch0;
    private int said, nameId = -1;
    private float nameT;

    Show(FilmActivity a, Films f, SharedPreferences p, float mm) {
        this.a = a; films = f; this.p = p;
        glass = new Glass(mm);
        glass.spacing = p.getFloat("spacing", glass.spacing);
        glass.bend = p.getFloat("bend", glass.bend);
        glass.tilt = p.getFloat("tilt", 0); glass.middle = p.getFloat("middle", 0); glass.zoom = p.getFloat("zoom", 1);
        swap = p.getBoolean("swap", false);
        mute = p.getBoolean("mute", false);
        cur = p.getInt("scene", 0);
        if (!films.has(cur)) cur = Math.max(0, films.next(cur, 1));
    }

    void ask(int act) { asked.add(act); }

    // ---- the graphics
    @Override
    public void onSurfaceCreated(GL10 g, EGLConfig c) {
        prog = GLES20.glCreateProgram();
        attach(GLES20.GL_VERTEX_SHADER, Glass.VERT);
        attach(GLES20.GL_FRAGMENT_SHADER, Glass.frag(true));
        GLES20.glLinkProgram(prog);
        int[] ok = new int[1];
        GLES20.glGetProgramiv(prog, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) fail("graphics: " + GLES20.glGetProgramInfoLog(prog));
        GLES20.glUseProgram(prog);
        uH = at("H"); uM = at("M"); uL = at("L"); uF = at("F"); uT = at("T"); uG = at("G");
        GLES20.glUniform1i(at("v"), 0);
        GLES20.glUniform1i(at("p"), 1);
        tri = ByteBuffer.allocateDirect(24).order(ByteOrder.nativeOrder()).asFloatBuffer();
        tri.put(new float[] { -1, -1, 3, -1, -1, 3 }).position(0);
        int n = GLES20.glGetAttribLocation(prog, "a");
        GLES20.glEnableVertexAttribArray(n);
        GLES20.glVertexAttribPointer(n, 2, GLES20.GL_FLOAT, false, 0, tri);
        int[] t = new int[2];
        GLES20.glGenTextures(2, t, 0);
        film = t[0]; page = t[1];
        GLES20.glActiveTexture(GLES20.GL_TEXTURE1);
        smooth(GLES20.GL_TEXTURE_2D, page);
        GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, sheet, 0);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        smooth(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, film);
        Matrix.setIdentityM(M, 0);
        light = 0; dirty = true; last = 0; menu = false; worn = false; still = 0; fit.step = 0;
        load(cur, p.getInt("at", 0));
    }
    private int at(String n) { return GLES20.glGetUniformLocation(prog, n); }
    private void attach(int kind, String src) {
        int s = GLES20.glCreateShader(kind);
        GLES20.glShaderSource(s, src);
        GLES20.glCompileShader(s);
        int[] ok = new int[1];
        GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) fail("graphics: " + GLES20.glGetShaderInfoLog(s));
        GLES20.glAttachShader(prog, s);
    }
    private static void smooth(int kind, int t) {
        GLES20.glBindTexture(kind, t);
        GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
    }
    private void fail(String s) { p.edit().putString("error", s.length() > 300 ? s.substring(0, 300) : s).apply(); }

    @Override
    public void onSurfaceChanged(GL10 g, int w, int h) { GLES20.glViewport(0, 0, w, h); glass.screen(w, h); }

    // ---- the films
    private void load(int k, int ms) {
        drop();
        if (worn) eye.centre(); // the next scene begins wherever he is looking
        cur = k; ready = over = broken = false; playing = false; first = true; gone = 0; want = -1; said = 0; nameId = -1; nameT = 0;
        p.edit().putInt("scene", k).putInt("at", ms).apply();
        tex = new SurfaceTexture(film);
        surface = new Surface(tex);
        mp = new MediaPlayer();
        mp.setOnPreparedListener(this);
        mp.setOnCompletionListener(this);
        mp.setOnErrorListener(this);
        try {
            mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MOVIE).build());
            films.open(k, mp);
            mp.setSurface(surface);
            mp.setVolume(0, 0);
            mp.prepareAsync();
        } catch (Exception e) { broken = true; films.lost(k); fail("Scene " + (k + 1) + " could not be opened (" + e.getMessage() + ")"); }
    }
    private void drop() {
        if (mp != null) { try { mp.release(); } catch (Exception e) { } mp = null; }
        if (surface != null) { surface.release(); surface = null; }
        if (tex != null) { tex.release(); tex = null; }
    }
    /** the app goes to the background; the drawing thread stands still */
    void rest() {
        try { if (mp != null && ready) p.edit().putInt("scene", cur).putInt("at", over ? 0 : mp.getCurrentPosition()).apply(); } catch (Exception e) { }
        drop();
    }
    @Override public void onPrepared(MediaPlayer m) { if (m == mp) ready = true; }
    @Override public void onCompletion(MediaPlayer m) { if (m == mp) over = true; }
    @Override public boolean onError(MediaPlayer m, int w, int x) { if (m == mp) { fail("Scene " + (cur + 1) + " could not be played (" + w + ", " + x + ")"); broken = true; } return true; }

    private void act(int k) {
        int n = -1;
        if (fit.step > 0 && k < KEEP) { // a controller can shorten the fitting
            if (k == HOLD && fit.busy()) { fit.next(); step(); return; }
            if (k == HOLD) k = KEEP; else if (k < CLOSER || k > MORE) return;
        }
        if (k == BACK) n = films.next(cur, -1);
        else if (k == NEXT) n = films.next(cur, 1);
        else if (k == HOLD) { if (worn) hold = !hold; else { worn = true; eye.centre(); } }
        else if (k == CENTRE) { eye.centre(); menu = false; }
        else if (k == ADJUST || k == DONE) tune = k == ADJUST;
        else if (k == OCEAN) { n = cur >= 2 && cur < 5 && films.has(cur + 1) ? cur + 1 : films.next(1, 1); }
        else if (k == PEAK) n = films.has(6) ? 6 : -1;
        else if (k == SPACE) n = cur >= 7 ? films.next(cur, 1) : films.next(6, 1);
        else if (k == SOUND) mute = !mute;
        else if (k == CLOSER) glass.spacing = Math.min(.4f, glass.spacing + .006f);
        else if (k == APART) glass.spacing = Math.max(0, glass.spacing - .006f);
        else if (k == LESS) glass.bend = Math.max(0, glass.bend - .03f);
        else if (k == MORE) glass.bend = Math.min(.8f, glass.bend + .03f);
        else if (k == SWAP) swap = !swap;
        else if (k >= ALL && k <= STEP + 5) { fit.begin(Math.max(1, k - STEP), k == ALL, glass); step(); return; }
        else if (k == AGAIN) { fit.again(); step(); return; }
        else if (k == KEEP || k == UNDO) {
            if (k == UNDO) fit.undo(glass);
            fit.step = 0; menu = tune = false; sheen = 0; eye.centre(); a.speak("");
            p.edit().putBoolean("fitted", true).putFloat("tilt", glass.tilt).putFloat("middle", glass.middle).putFloat("zoom", glass.zoom).apply();
            say(k == UNDO ? "As before" : "Saved", "", "To fit it again: look down and rest your eyes on Adjust.", 7);
        }
        if (n >= 0) { want = n; hold = false; menu = false; }
        p.edit().putFloat("spacing", glass.spacing).putFloat("bend", glass.bend).putBoolean("swap", swap).putBoolean("mute", mute).apply();
        dirty = true;
    }

    /** a step of the fitting begins */
    private void step() {
        dirty = true; wait = 0; over1 = -1; tune = false;
        if (fit.step == Fit.CHECK) { eye.centre(); a.look(eye); menu = true; menuYaw = 0; }
        else menu = false;
        if (!mute) a.speak(Fit.TEXT[fit.step]);
    }

    // ---- one picture
    @Override
    public void onDrawFrame(GL10 g) {
        long t = System.nanoTime();
        float dt = last == 0 ? .016f : Math.min(.1f, (t - last) * 1e-9f);
        last = t;
        a.look(eye);
        for (Integer k; (k = asked.poll()) != null; ) act(k);
        if (!worn) {
            say("Put the phone into the headset", "", "Look straight ahead and hold still for a moment. The film starts by itself.", 1);
            float v = (Math.abs(eye.yaw - yaw0) + Math.abs(eye.pitch - pitch0)) / dt;
            still = Math.abs(eye.pitch) < .5f && v < .15f ? still + dt : 0;
            yaw0 = eye.yaw; pitch0 = eye.pitch;
            if (still > 2.5f) { worn = true; eye.centre(); }
        }
        if (fit.step == 0 && worn && playing && light >= 1 && want < 0 && !p.getBoolean("fitted", false)) act(ALL);
        if (fit.turn(eye.yaw, eye.pitch, dt, glass)) step();
        if (fit.step == Fit.CHECK && fit.t > 40) act(KEEP);
        boolean stop = hold || fit.busy();
        int ms = 0, len = 0;
        if (mp != null && ready && !broken && worn) try {
            if (first) { first = false; int to = p.getInt("at", 0); len = mp.getDuration(); if (to > 0 && to < len - 5000) mp.seekTo(to); mp.start(); playing = true; if (told != cur) { told = cur; say(films.title(cur), "", films.info[cur] == null ? "" : films.info[cur].optString("text"), 11); } else capFor = 0; }
            if (playing == stop && !over) { if (stop) mp.pause(); else mp.start(); playing = !stop; }
            ms = mp.getCurrentPosition(); len = mp.getDuration();
        } catch (IllegalStateException e) { broken = true; }
        if (broken && want < 0) { gone += dt; if (gone > 2) { int n = films.next(cur, 1); if (n >= 0 && n != cur) want = n; else { a.finish(); return; } } }
        if (want < 0 && (over || (len > 0 && ms > len - 1400 && !stop))) want = films.next(cur, 1);
        // through the dark from scene to scene
        boolean dark = want >= 0 || !ready || broken || first;
        light = dark ? Math.max(0, light - dt / 1.1f) : Math.min(1, light + dt / 1.6f);
        if (mp != null && ready && !broken) try { float v = mute || stop ? 0 : light * light; mp.setVolume(v, v); } catch (IllegalStateException e) { }
        if (want >= 0 && light <= 0) { int k = want; load(k, 0); }
        if (tex != null && ready) try { tex.updateTexImage(); tex.getTransformMatrix(M); } catch (RuntimeException e) { }

        captions(ms, dt);
        menu(dt);
        if (dirty) { dirty = false; paint(); GLES20.glActiveTexture(GLES20.GL_TEXTURE1); GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, page); GLUtils.texSubImage2D(GLES20.GL_TEXTURE_2D, 0, 0, 0, sheet); GLES20.glActiveTexture(GLES20.GL_TEXTURE0); }

        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
        GLES20.glUniformMatrix3fv(uH, 1, false, eye.h, 0);
        GLES20.glUniformMatrix4fv(uM, 1, false, M, 0);
        GLES20.glUniform4f(uL, glass.spacing, glass.wide, glass.high, glass.bend);
        GLES20.glUniform4f(uF, light * light * (3 - 2 * light) * (1 - .45f * sheen * (fit.step > 0 ? .2f : tune ? .4f : 1)), sheen, capA * (1 - sheen), Math.max(0, Math.min(1, fit.busy() ? fit.still / Fit.HOLD : wait / dwell())));
        GLES20.glUniform4f(uT, menuYaw, swap ? 1 : 0, fit.step == Fit.CHECK ? LIFT : 0, fit.busy() ? .85f : sheen);
        GLES20.glUniform4f(uG, glass.middle, glass.tilt, glass.zoom, fit.busy() ? fit.step : 0);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, 3);
    }

    // ---- words
    private void say(String t, String s, String x, float sec) { if (!t.equals(title) || !s.equals(small) || !x.equals(text)) { title = t; small = s; text = x; dirty = true; } capFor = sec; }

    private void captions(int ms, float dt) {
        capFor -= dt;
        if (fit.step > 0) { if (fit.busy()) say(Fit.TITLE[fit.step], "", Fit.TEXT[fit.step], 1); capA = Math.max(0, Math.min(1, capA + (fit.busy() ? dt : -dt) / .3f)); return; }
        JSONObject o = films.info[cur];
        if (o != null && ready && want < 0) {
            JSONArray s = o.optJSONArray("says");
            if (s != null && said < s.length() && ms >= s.optJSONArray(said).optDouble(0) * 1000) { JSONArray c = s.optJSONArray(said++); if (ms < c.optDouble(0) * 1000 + 3000) say(c.optString(1), "", c.optString(2), 10); }
            // the animal he has looked at for a moment tells its name
            JSONArray n = o.optJSONArray("names"), w = o.optJSONArray("who");
            int best = -1;
            if (n != null && w != null && n.length() > 0 && !menu) {
                JSONArray r = n.optJSONArray(Math.min(n.length() - 1, ms / 500));
                float most = .11f;
                for (int i = 0; r != null && i + 2 < r.length(); i += 3) {
                    float x = (float) Math.toRadians(r.optDouble(i + 1)), y = (float) Math.toRadians(r.optDouble(i + 2)), d = (float) Math.acos(Math.min(1, Math.cos(y) * Math.cos(eye.pitch) * Math.cos(x - eye.yaw) + Math.sin(y) * Math.sin(eye.pitch)));
                    if (d < most) { most = d; best = r.optInt(i); }
                }
            }
            if (best >= 0 && best == nameId) { nameT += dt; if (nameT > 1.1f && nameT < 90 && capFor < 0) { JSONArray c = w.optJSONArray(best); say(c.optString(0), c.optString(1), c.optString(2), 6); nameT = 100; } }
            else if (best != nameId) { nameId = best; nameT = 0; }
        }
        capA = Math.max(0, Math.min(1, capA + (capFor > 0 && want < 0 ? dt : -dt) / .7f));
    }

    private float dwell() { return over1 >= 0 && over1 < acts.size() && acts.get(over1) >= CLOSER && acts.get(over1) <= MORE ? .55f : 1.5f; }

    private void menu(float dt) {
        boolean ask = fit.step == Fit.CHECK, open = ask || !fit.busy() && (menu ? eye.pitch < -.27f : eye.pitch < -.47f);
        if (open != menu) { menu = open; wait = 0; over1 = -1; dirty = true; if (open) menuYaw = eye.yaw; else tune = false; }
        sheen = Math.max(0, Math.min(1, sheen + (menu ? dt : -dt) / .3f));
        if (!menu || !worn) return;
        float d = eye.yaw - menuYaw;
        d = (float) Math.atan2(Math.sin(d), Math.cos(d));
        float x = (d / (2 * Glass.LONG) + .5f) * Glass.SIZE, y = (Glass.HIGH - eye.pitch + (ask ? LIFT : 0)) / (Glass.HIGH - Glass.LOW) * Glass.MENU + Glass.CAP;
        int h = -1;
        for (int i = 0; i < spots.size(); i++) if (spots.get(i).contains(x, y)) h = i;
        if (h != over1) { over1 = h; wait = 0; dirty = true; }
        if (h < 0) return;
        wait += dt;
        if (wait > dwell()) { int k = acts.get(h); act(k); boolean again = k >= CLOSER && k <= MORE; wait = again ? 0 : -1e9f; } // the others only again after looking away
    }

    private String word(int k) {
        switch (k) {
            case BACK: return "\u25C0 Back"; case NEXT: return "Next \u25B6"; case HOLD: return hold ? "Play" : "Pause"; case CENTRE: return "Centre"; case ADJUST: return "Adjust";
            case OCEAN: return cur >= 2 && cur < 5 ? "Next dive" : "Ocean"; case PEAK: return "Mountain"; case SPACE: return "Space"; case SOUND: return mute ? "Sound off" : "Sound on";
            case CLOSER: return "Eyes closer"; case APART: return "Eyes apart"; case LESS: return "Less bend"; case MORE: return "More bend"; case SWAP: return "Swap eyes"; case ALL: return "Fit to my eyes"; case KEEP: return "Keep"; case AGAIN: return "Again"; case UNDO: return "Undo"; case DONE: return "Done"; default: return Fit.TITLE[k - STEP];
        }
    }

    private void paint() {
        sheet.eraseColor(0);
        // caption, with a soft dark edge so that it can be read over snow
        ink.setTextAlign(Paint.Align.CENTER);
        ink.setShadowLayer(9, 0, 0, 0xff000000);
        float y = 62, mid = Glass.SIZE / 2f;
        ink.setColor(0xffffffff); ink.setTypeface(Typeface.DEFAULT_BOLD); ink.setTextSize(50); fit(title, 960);
        for (int i = 0; i < 2; i++) pen.drawText(title, mid, y, ink);
        if (!small.isEmpty()) { y += 46; ink.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.ITALIC)); ink.setTextSize(36); ink.setColor(0xffbfe3ff); pen.drawText(small, mid, y, ink); }
        ink.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); ink.setTextSize(38); ink.setColor(0xfff2f4f8);
        StringBuilder l = new StringBuilder();
        for (String w : (text + " \n").split(" ")) {
            if (w.equals("\n") || ink.measureText(l + " " + w) > 900) { y += 48; for (int i = 0; i < 2; i++) pen.drawText(l.toString(), mid, y, ink); l.setLength(0); }
            l.append(l.length() > 0 ? " " : "").append(w);
        }
        ink.clearShadowLayer();
        // menu
        spots.clear(); acts.clear();
        ink.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); ink.setTextSize(33);
        int[][] rows = fit.step == Fit.CHECK ? ASK : tune ? TUNE : MAIN;
        boolean three = rows.length > 2;
        if (rows == ASK) { ink.setTextSize(46); ink.setColor(0xffffffff); ink.setShadowLayer(9, 0, 0, 0xff000000); for (int i = 0; i < 2; i++) pen.drawText(Fit.TITLE[Fit.CHECK], mid, Glass.CAP + 95, ink); ink.clearShadowLayer(); ink.setTextSize(33); }
        for (int r = 0; r < rows.length; r++) {
            float all = -18; for (int k : rows[r]) all += ink.measureText(word(k)) + 62;
            float x = mid - all / 2, top = Glass.CAP + (three ? 16 + r * 112 : 40 + r * 130);
            for (int k : rows[r]) {
                float w = ink.measureText(word(k)) + 44; RectF b = new RectF(x, top, x + w, top + 84); boolean on = over1 == acts.size();
                ink.setStyle(Paint.Style.FILL); ink.setColor(on ? 0xf02b4a86 : 0xe00d1322); pen.drawRoundRect(b, 42, 42, ink);
                ink.setStyle(Paint.Style.STROKE); ink.setStrokeWidth(2.5f); ink.setColor(on ? 0xffcfe0ff : 0xff4a5677); pen.drawRoundRect(b, 42, 42, ink);
                ink.setStyle(Paint.Style.FILL); ink.setColor(on ? 0xffffffff : 0xffdfe6f5); pen.drawText(word(k), b.centerX(), b.centerY() + 12, ink);
                RectF h = new RectF(b); h.inset(-8, three ? -12 : -20); spots.add(h); acts.add(k); x += w + 18;
            }
        }
    }
    private void fit(String s, float w) { float m = ink.measureText(s); if (m > w) ink.setTextSize(ink.getTextSize() * w / m); }
}
