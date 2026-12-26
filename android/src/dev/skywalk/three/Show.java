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
    static final int BACK = 0, HOLD = 1, NEXT = 2, CENTRE = 3, ADJUST = 4, OCEAN = 5, PEAK = 6, SPACE = 7, SOUND = 8, CLOSER = 9, APART = 10, LESS = 11, MORE = 12, SWAP = 13, DONE = 14, ALL = 15, STEP = 15 /* + step of the fitting */, KEEP = 21, AGAIN = 22, UNDO = 23, WORDS = 24, HOME = 25, ON = 26;
    private static final int[][] MAIN = { { HOME, BACK, HOLD, NEXT, CENTRE, ADJUST }, { OCEAN, PEAK, SPACE, SOUND, WORDS } }, TUNE = { { ALL, SWAP, DONE }, { STEP + 1, STEP + 2, STEP + 3, STEP + 4, STEP + 5 } }, ASK = { {}, { KEEP, AGAIN, UNDO } }, FIRST = { { ALL, SOUND } }, GOON = { { ON, ALL, SOUND } };
    static final float DOWN = -.5f, FILL = 3, LEAVE = 4; // looking down this far and holding the head calm fills the little bar in FILL seconds, only then the menu opens; without a choice it leaves again
    private static final float BELOW = .13f; // the signs under the round wall of the hall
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

    // the hall: all scenes on a round wall, chosen by looking and waiting
    volatile boolean hall;
    private final Hall rooms;
    private final Wall wall;
    private boolean home, side, stay; // on the way back to the hall; the film was chosen beside him and waits until he looks ahead again; what lies before him when the hall opens is not yet chosen
    private int gaze = -1, front = -1, pick = -1, pickAt; // the picture he looks at, the one that has come forward, the chosen scene and where it begins
    private float veil, grow, alive, sideT;

    private volatile boolean whole, fits; // the film shows the whole sphere; it is the one that the list means
    private final int[] prog = new int[2]; // the film, the hall
    private final int[][] at = new int[2][];
    private int film, page, uH, uM, uL, uF, uT, uG, uB, uA, uW, uQ, uK, uP;
    private FloatBuffer tri;
    private SurfaceTexture tex;
    private Surface surface;
    private MediaPlayer mp;
    private volatile boolean ready, over, broken;
    private boolean playing, hold, mute, words, swap, tune, menu, dirty, first, spent;
    private int cur, want = -1, over1 = -1, told = -1;
    private float light, sheen, capA, menuYaw, lift, arm, idle, swing, seenYaw, seenPitch, wait, gone;
    private long last;
    private String title = "", text = "", small = "";
    private float capFor;
    private boolean worn; // the phone sits in the headset and the head is still: the film may begin
    private float still, yaw0, pitch0;
    private Stock stock; // the film comes from the net: how much of it is there; null = it lies on the phone
    private boolean full; // enough of it is there
    private float lack, calm; // seconds it has been waited for; brightness of the waiting picture
    private boolean asked1; // the next film has been announced
    private int said, nameId = -1;
    private float nameT;

    Show(FilmActivity a, Films f, SharedPreferences p, float mm, boolean hall) {
        this.a = a; films = f; this.p = p;
        glass = new Glass(mm);
        glass.spacing = p.getFloat("spacing", glass.spacing);
        glass.bend = p.getFloat("bend", glass.bend);
        glass.tilt = p.getFloat("tilt", 0); glass.middle = p.getFloat("middle", 0); glass.zoom = p.getFloat("zoom", 1);
        swap = p.getBoolean("swap", false);
        mute = p.getBoolean("mute", false);
        words = p.getBoolean("words", false);
        cur = p.getInt("scene", 0);
        if (!films.has(cur)) cur = Math.max(0, films.next(cur, 1));
        int[] all = films.all(), s = new int[all.length]; int n = 0; for (int k : all) if (films.has(k)) s[n++] = k;
        s = java.util.Arrays.copyOf(s, n); int[] kind = new int[n]; for (int i = 0; i < n; i++) kind[i] = Films.kind(s[i]);
        rooms = new Hall(s, kind); wall = new Wall(a, f, rooms); this.hall = hall && n > 0;
    }

    void ask(int act) { asked.add(act); }

    // ---- the graphics
    @Override
    public void onSurfaceCreated(GL10 g, EGLConfig c) {
        String[] name = { "H", "M", "L", "F", "T", "G", "B", "A", "W", "Q", "K", "P" };
        for (int i = 0; i < 2; i++) {
            int o = prog[i] = GLES20.glCreateProgram();
            attach(o, GLES20.GL_VERTEX_SHADER, Glass.VERT);
            attach(o, GLES20.GL_FRAGMENT_SHADER, Glass.frag(true, i == 1));
            GLES20.glBindAttribLocation(o, 0, "a");
            GLES20.glLinkProgram(o);
            int[] ok = new int[1];
            GLES20.glGetProgramiv(o, GLES20.GL_LINK_STATUS, ok, 0);
            if (ok[0] == 0) fail("graphics: " + GLES20.glGetProgramInfoLog(o));
            GLES20.glUseProgram(o);
            at[i] = new int[name.length]; for (int k = 0; k < name.length; k++) at[i][k] = GLES20.glGetUniformLocation(o, name[k]);
            if (i == 0) GLES20.glUniform1i(GLES20.glGetUniformLocation(o, "v"), 0);
            else { GLES20.glUniform1i(GLES20.glGetUniformLocation(o, "wa"), 2); GLES20.glUniform1i(GLES20.glGetUniformLocation(o, "li"), 3); }
            GLES20.glUniform1i(GLES20.glGetUniformLocation(o, "p"), 1);
        }
        tri = ByteBuffer.allocateDirect(24).order(ByteOrder.nativeOrder()).asFloatBuffer();
        tri.put(new float[] { -1, -1, 3, -1, -1, 3 }).position(0);
        GLES20.glEnableVertexAttribArray(0);
        GLES20.glVertexAttribPointer(0, 2, GLES20.GL_FLOAT, false, 0, tri);
        int[] t = new int[2];
        GLES20.glGenTextures(2, t, 0);
        film = t[0]; page = t[1];
        GLES20.glActiveTexture(GLES20.GL_TEXTURE1);
        smooth(GLES20.GL_TEXTURE_2D, page);
        GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, sheet, 0);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        smooth(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, film);
        Matrix.setIdentityM(M, 0);
        wall.begin();
        light = 0; dirty = true; last = 0; menu = false; worn = false; still = 0; fit.step = 0; home = side = false;
        if (hall) enter(); else load(cur, p.getInt("at", 0));
    }
    /** the hall with all scenes, right where he looks */
    private void enter() {
        hall = true; home = side = hold = over = broken = ready = playing = tune = menu = false; first = true; stock = null; want = pick = front = gaze = over1 = -1; veil = grow = lack = calm = gone = capFor = 0; stay = true; dirty = true; eye.centre();
    }
    /** a scene of the hall is chosen: the wall fades, the evening stays until the film is there */
    private void pick(int k, int ms) { pick = k; pickAt = ms; menu = false; spent = true; }

    /** the round wall: what does he look at, and for how long already */
    private void hall(float dt) {
        boolean open = pick < 0 && worn && fit.step == 0;
        if (open && Math.abs(eye.pitch) > 1.05f) { worn = open = false; still = 0; } // the phone is being put into the headset, or lies on the table
        if (open) { float lim = rooms.half + .15f; if (Math.abs(eye.yaw) > lim) eye.shift(eye.yaw - Math.signum(eye.yaw) * lim); } // the wall never gets lost behind him
        float aim = !wall.ready() || pick >= 0 ? 0 : fit.step == 0 ? worn ? 1 : .6f : fit.step == Fit.SIZE ? 1 : fit.step == Fit.CHECK ? .35f : 0;
        veil += Math.max(-dt / .5f, Math.min(dt / .6f, aim - veil));
        int g = open && over1 < 0 && veil > .9f ? rooms.at(eye.yaw, eye.pitch, gaze) : -1;
        if (stay && veil > .9f && worn) { if (g < 0) stay = false; else if (gaze < 0) gaze = g; else if (g != gaze) stay = false; }
        if (g != gaze) { gaze = g; if (over1 < 0) wait = 0; }
        int show = stay || pick >= 0 ? pick >= 0 ? front : -1 : gaze;
        if (front != show) { grow = Math.max(0, grow - dt / .16f); if (grow <= 0) { front = show; alive = 0; } }
        else if (front >= 0) { if (wall.live(front)) { grow = Math.min(1, grow + dt / .3f); alive += dt; } }
        if (gaze >= 0 && !stay && open) { wait += dt; if (wait > Hall.HOLD) pick(rooms.scene[gaze], 0); }
        if (pick >= 0 && veil <= 0) { int k = pick; hall = false; pick = -1; side = true; sideT = 0; load(k, pickAt); }
    }
    private void attach(int prog, int kind, String src) {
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
        if (worn && !side) { menuYaw -= eye.yaw; eye.centre(); } // the next scene begins wherever he is looking; one from the hall where the middle of the hall was
        cur = k; ready = over = broken = false; playing = false; first = true; gone = 0; want = -1; said = 0; nameId = -1; nameT = 0; stock = null; full = asked1 = false; lack = 0;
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
            stock = films.stock(k);
            if (stock != null) stock.go(ms / 1000f); // it may have been seen to its end before
            mp.setSurface(surface);
            mp.setVolume(0, 0);
            mp.prepareAsync();
        } catch (Exception e) { broken = true; films.lost(k); fail("Scene " + (k + 1) + " could not be opened (" + e.getMessage() + ")"); }
    }
    private void drop() {
        films.rest();
        if (mp != null) { try { mp.release(); } catch (Exception e) { } mp = null; }
        if (surface != null) { surface.release(); surface = null; }
        if (tex != null) { tex.release(); tex = null; }
    }
    /** for good */
    void close() { wall.close(); }
    /** the app goes to the background; the drawing thread stands still */
    void rest() {
        try { if (mp != null && ready && !first) p.edit().putInt("scene", cur).putInt("at", over ? 0 : mp.getCurrentPosition()).apply(); } catch (Exception e) { }
        drop();
    }
    /** which kind of film this is, the film itself tells: 16:9 = the whole sphere (film/FORMAT.md), flatter = the front half, as in the first editions. The list may already be newer than the film */
    @Override public void onPrepared(MediaPlayer m) { if (m != mp) return; int w = m.getVideoWidth(), h = m.getVideoHeight(); JSONObject o = films.info[cur]; boolean s = o != null && o.optInt("view") == 360; whole = w > 0 && h > 0 ? h * 16 >= w * 9 : s; fits = whole == s; int at = p.getInt("at", 0);
        try { if (at > m.getDuration() - 5000) { at = 0; if (stock != null) stock.go(0); } if (at > 0) m.seekTo(at); } catch (IllegalStateException e) { } // now, not at the start: so the player itself asks for the right place
        ready = true; }
    @Override public void onCompletion(MediaPlayer m) { if (m == mp) over = true; }
    @Override public boolean onError(MediaPlayer m, int w, int x) { if (m == mp) { fail("Scene " + (cur + 1) + " could not be played (" + w + ", " + x + ")"); broken = true; } return true; }

    private void act(int k) {
        int n = -1;
        if (hall && fit.step == 0) { // with a controller
            if (k == HOLD && worn) { if (pick < 0) { if (gaze >= 0) pick(rooms.scene[gaze], 0); else if (goOn()) act(ON); } return; }
            if (k == BACK || k == NEXT || k >= OCEAN && k <= SPACE || k == HOME) return;
            if (k == ON) { pick(cur, p.getInt("at", 0)); return; }
        }
        if (k == HOME) { home = true; shut(); return; }
        if (fit.step > 0 && k < KEEP) { // a controller can shorten the fitting
            if (k == HOLD && fit.busy()) { fit.next(); step(); return; }
            if (k == HOLD) k = KEEP; else if (k < CLOSER || k > MORE) return;
        }
        if (k == BACK) n = films.next(cur, -1);
        else if (k == NEXT) n = films.next(cur, 1);
        else if (k == HOLD) { if (worn) hold = !hold; else { worn = true; eye.centre(); } }
        else if (k == CENTRE) { eye.centre(); shut(); }
        else if (k == ADJUST || k == DONE) tune = k == ADJUST;
        else if (k >= OCEAN && k <= SPACE) n = films.of(k - OCEAN, cur);
        else if (k == SOUND) mute = !mute;
        else if (k == WORDS) { words = !words; if (words) title(); else capFor = 0; }
        else if (k == CLOSER) glass.spacing = Math.min(.4f, glass.spacing + .006f);
        else if (k == APART) glass.spacing = Math.max(0, glass.spacing - .006f);
        else if (k == LESS) glass.bend = Math.max(0, glass.bend - .03f);
        else if (k == MORE) glass.bend = Math.min(.8f, glass.bend + .03f);
        else if (k == SWAP) swap = !swap;
        else if (k >= ALL && k <= STEP + 5) { fit.begin(Math.max(1, k - STEP), k == ALL, glass); step(); return; }
        else if (k == AGAIN) { fit.again(); step(); return; }
        else if (k == KEEP || k == UNDO) {
            if (k == UNDO) fit.undo(glass);
            fit.step = 0; menu = tune = false; sheen = 0; eye.centre(); stay = true; a.speak("");
            p.edit().putBoolean("fitted", true).putFloat("tilt", glass.tilt).putFloat("middle", glass.middle).putFloat("zoom", glass.zoom).apply();
            spent = true; arm = 0;
        }
        if (n >= 0) { want = n; hold = false; shut(); }
        p.edit().putFloat("spacing", glass.spacing).putFloat("bend", glass.bend).putBoolean("swap", swap).putBoolean("mute", mute).putBoolean("words", words).apply();
        dirty = true;
    }

    /** something was watched and can go on */
    private boolean goOn() { return p.getInt("at", 0) > 0 && films.has(cur); }

    /** a step of the fitting begins */
    private void step() {
        dirty = true; wait = 0; over1 = -1; tune = false;
        if (fit.step == Fit.CHECK) { eye.centre(); a.look(eye); menu = true; menuYaw = 0; lift = LIFT; }
        else shut();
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
            say("Look ahead and hold still", "", hall ? "Touch the screen twice for settings" : "", hall ? .2f : 1);
            float v = (Math.abs((float) Math.sin(eye.turn - yaw0)) + Math.abs(eye.pitch - pitch0)) / dt;
            still = Math.abs(eye.pitch) < .5f && v < .15f ? still + dt : 0;
            yaw0 = eye.turn; pitch0 = eye.pitch;
            if (hall) { eye.centre(); gaze = -1; stay = true; } // the wall stays before him until then
            if (still > (hall ? 1.3f : 2.5f)) { worn = true; eye.centre(); }
        }
        if (fit.step == 0 && worn && (playing && light >= 1 || lack > .6f || hall && veil >= .6f && pick < 0) && want < 0 && !home && !p.getBoolean("fitted", false)) act(ALL);
        load(dt);
        if (fit.turn(eye.yaw, eye.pitch, dt, glass)) step();
        if (fit.step == Fit.CHECK && fit.t > 40) act(KEEP);
        boolean stop = hold || fit.busy() && light >= 1 || stock != null && !full; // during the fitting the film still comes up, then stands
        int ms = 0, len = 0;
        if (mp != null && ready && !broken && worn) try {
            if (first && (stock == null || full) && ahead(dt)) { first = false; mp.start(); playing = true; if (told != cur) { told = cur; if (words) title(); else capFor = 0; } else capFor = 0; }
            if (!first && playing == stop && !over) { if (stop) mp.pause(); else mp.start(); playing = !stop; }
            ms = mp.getCurrentPosition(); len = mp.getDuration();
        } catch (IllegalStateException e) { broken = true; }
        if (broken && want < 0) { gone += dt; if (gone > 2) { int n = films.next(cur, 1); if (n >= 0 && n != cur) want = n; else { a.finish(); return; } } }
        if (want < 0 && !home && (over || (len > 0 && ms > len - 1400 && !stop))) want = films.next(cur, 1);
        // through the dark from scene to scene
        boolean dark = want >= 0 || home || !ready || broken || first;
        light = dark ? Math.max(0, light - dt / 1.1f) : Math.min(1, light + dt / 1.6f);
        if (mp != null && ready && !broken) try { float v = mute || stop || fit.busy() ? 0 : light * light; mp.setVolume(v, v); } catch (IllegalStateException e) { }
        if (home && light <= 0) { rest(); enter(); }
        if (want >= 0 && light <= 0) { int k = want; load(k, 0); }
        if (hall) hall(dt);
        if (tex != null && ready) try { tex.updateTexImage(); tex.getTransformMatrix(M); } catch (RuntimeException e) { }

        captions(ms, dt);
        menu(dt);
        if (dirty) { dirty = false; paint(); GLES20.glActiveTexture(GLES20.GL_TEXTURE1); GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, page); GLUtils.texSubImage2D(GLES20.GL_TEXTURE_2D, 0, 0, 0, sheet); GLES20.glActiveTexture(GLES20.GL_TEXTURE0); }

        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
        int[] u = at[hall ? 1 : 0]; GLES20.glUseProgram(prog[hall ? 1 : 0]);
        uH = u[0]; uM = u[1]; uL = u[2]; uF = u[3]; uT = u[4]; uG = u[5]; uB = u[6]; uA = u[7]; uW = u[8]; uQ = u[9]; uK = u[10]; uP = u[11];
        GLES20.glUniformMatrix3fv(uH, 1, false, eye.h, 0);
        GLES20.glUniformMatrix4fv(uM, 1, false, M, 0);
        GLES20.glUniform4f(uL, glass.spacing, glass.wide, glass.high, glass.bend);
        GLES20.glUniform4f(uF, light * light * (3 - 2 * light) * (1 - .15f * sheen), sheen, capA * (1 - sheen), Math.max(0, Math.min(1, fit.busy() ? fit.still / Fit.HOLD : wait / dwell())));
        GLES20.glUniform4f(uT, menuYaw, swap ? 1 : 0, Glass.MIDST + lift, fit.busy() ? .85f : hall && worn && fit.step == 0 ? veil : sheen);
        GLES20.glUniform4f(uG, glass.middle, glass.tilt, glass.zoom, fit.busy() ? fit.step : 0);
        GLES20.glUniform1f(uA, whole ? 1 : 0);
        GLES20.glUniform1f(uW, calm);
        if (hall) {
            float stays = 1.5f, fade = .5f; int m = (int) (alive / stays); float s = alive - m * stays; // the moments of the scene that he looks at
            GLES20.glUniform4f(uQ, rooms.half, rooms.top, rooms.bottom, veil);
            GLES20.glUniform4f(uK, front < 0 ? 0 : rooms.a[front], front < 0 ? 0 : rooms.t[front], front < 0 ? 0 : grow, 0);
            GLES20.glUniform4f(uP, m == 0 ? 0 : (m + 2) % 3, m % 3, m == 0 ? 1 : Math.min(1, s / fade), s / stays);
        }
        if (arm <= .12f && !menu && !fit.busy() && lack > .6f) GLES20.glUniform2f(uB, share, Math.min(1, (lack - .6f) * 2)); // the same little bar shows how the loading gets on
        else GLES20.glUniform2f(uB, arm > .12f && !menu ? Math.min(1, (arm - .12f) / .83f) : 0, Math.min(1, Math.max(0, arm - .12f) * 9));
        GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, 3);
    }

    /** a film chosen beside him begins when he looks ahead again; who stays turned gets it there */
    private boolean ahead(float dt) {
        if (!side) return true;
        if (Math.abs(eye.yaw) > .5f) { sideT += dt; if (sideT < 5) return false; eye.centre(); }
        side = false; return true;
    }

    private float share;
    /** a film from the net: is enough of it there? */
    private void load(float dt) {
        if (stock != null && !broken) {
            float s = stock.share();
            if (!full) { if (s >= 1) { full = true; share = 1; } else share = lack == 0 ? s : Math.max(share, s); }
            else if (playing && !over && stock.low()) { full = false; share = 0; }
            String no = films.why(); if (no != null) { broken = true; fail(no); }
            if (full && playing && !asked1) { asked1 = true; films.then(films.next(cur, 1)); }
        }
        lack = stock != null && !full && !broken && want < 0 ? lack + dt : 0;
        boolean dusk = hall ? !home : first && !broken && want < 0 && (lack > .6f || calm > 0 && (lack > 0 || side || !ready)); // from the hall into the film the evening stays
        calm = Math.max(0, Math.min(1, calm + (dusk ? dt / 1.2f : -dt / .8f)));
        if (side && worn && Math.abs(eye.yaw) > .5f && fit.step == 0) say("Look ahead again", "", "", .3f);
        else if (lack > .6f && worn && fit.step == 0) {
            if (films.trouble()) say("No connection", "", "It goes on by itself", 1);
            else if (first && lack < 9 && stock.secs() > 8) say("Loading", "", "Look down to fit the picture to your eyes", 1);
        }
    }

    // ---- words
    private void say(String t, String s, String x, float sec) { if (!t.equals(title) || !s.equals(small) || !x.equals(text)) { title = t; small = s; text = x; dirty = true; } capFor = sec; }

    private void title() { say(films.title(cur), "", films.info[cur] == null ? "" : films.info[cur].optString("text"), 9); }

    private void captions(int ms, float dt) {
        capFor -= dt;
        if (fit.step > 0) { if (fit.busy()) say(Fit.TITLE[fit.step], "", Fit.SHORT[fit.step], 1); capA = Math.max(0, Math.min(1, capA + (fit.busy() ? dt : -dt) / .3f)); return; }
        JSONObject o = films.info[cur];
        if (o != null && ready && fits && want < 0 && words) { // words of another edition would come at the wrong moment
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

    private float dwell() { return hall && gaze >= 0 && over1 < 0 && !stay ? Hall.HOLD : over1 >= 0 && over1 < acts.size() && acts.get(over1) >= CLOSER && acts.get(over1) <= MORE ? .55f : 1.5f; }

    /** closes the menu; it can only come back after he has looked up */
    private void shut() { menu = tune = false; spent = true; arm = 0; }

    private void menu(float dt) {
        boolean ask = fit.step == Fit.CHECK;
        float turn = (Math.abs(eye.pitch - seenPitch) + Math.abs((float) Math.sin(eye.yaw - seenYaw))) / Math.max(dt, .001f);
        seenPitch = eye.pitch; seenYaw = eye.yaw; swing += (turn - swing) * Math.min(1, dt * 6);
        if (eye.pitch > DOWN + .2f) spent = false;
        if (!menu && !fit.busy()) { // who only looks round down there is left alone: the bar fills while the head is calm
            boolean low = worn && !hall && !home && !spent && want < 0 && eye.pitch < DOWN;
            arm = Math.max(0, arm + (low && swing < .22f ? dt / FILL : low ? -dt : -dt * 4));
            if (arm >= 1) { menu = true; arm = 0; menuYaw = eye.yaw; lift = Math.max(-.3f, Math.min(.23f, eye.pitch - Glass.MIDST)); wait = idle = 0; over1 = -1; dirty = true; }
        } else arm = 0;
        if (hall && !ask) { boolean m = worn && pick < 0 && fit.step == 0 && veil > .5f; if (m && !menu) { over1 = -1; wait = 0; dirty = true; } menu = m; menuYaw = 0; lift = BELOW; tune = false; }
        else if (menu && !ask) { idle = over1 >= 0 ? 0 : idle + dt; if (idle > LEAVE) shut(); else if (eye.pitch > Glass.MIDST + lift + .3f) { shut(); spent = false; } }
        sheen = Math.max(0, Math.min(1, sheen + (menu ? dt : -dt) / .3f));
        if (!menu || !worn) return;
        double d = eye.yaw - menuYaw, c = Glass.MIDST + lift, fx = Math.sin(d) * Math.cos(eye.pitch), fy = Math.sin(eye.pitch), fz = Math.cos(d) * Math.cos(eye.pitch), z = Math.max(.01, fy * Math.sin(c) + fz * Math.cos(c));
        float x = (float) (fx / z / (2 * Glass.LONG) + .5) * Glass.SIZE, y = (float) (.5 - (fy * Math.cos(c) - fz * Math.sin(c)) / z / (2 * Glass.TALL)) * Glass.MENU + Glass.CAP;
        int h = -1;
        for (int i = 0; i < spots.size(); i++) if (spots.get(i).contains(x, y)) h = i;
        if (h != over1) { over1 = h; wait = 0; dirty = true; }
        if (h < 0) return;
        wait += dt;
        if (wait > dwell()) { int k = acts.get(h); act(k); boolean again = k >= CLOSER && k <= MORE; wait = again ? 0 : -1e9f; } // the others only again after looking away
    }

    private String word(int k) {
        switch (k) {
            case HOME: return "All scenes"; case ON: return "Go on: " + films.title(cur);
            case BACK: return "Back"; case NEXT: return "Next"; case HOLD: return hold ? "Play" : "Pause"; case CENTRE: return "Centre"; case ADJUST: return "Adjust";
            case OCEAN: return "Ocean"; case PEAK: return "Mountain"; case SPACE: return "Space"; case SOUND: return mute ? "Sound on" : "Sound off"; case WORDS: return words ? "Words off" : "Words on";
            case SWAP: return "Swap eyes"; case ALL: return "Fit to my eyes"; case KEEP: return "Keep"; case AGAIN: return "Again"; case UNDO: return "Undo"; case DONE: return "Done"; default: return k > STEP && k < STEP + 6 ? Fit.TITLE[k - STEP] : "";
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
        // menu: signs; only the one he looks at says its name
        spots.clear(); acts.clear();
        int[][] rows = fit.step == Fit.CHECK ? ASK : hall ? goOn() ? GOON : FIRST : tune ? TUNE : MAIN;
        float half = Glass.CAP + Glass.MENU / 2f, r = 39;
        ink.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        if (rows == ASK) { ink.setTextSize(42); ink.setColor(0xffffffff); ink.setShadowLayer(9, 0, 0, 0xff000000); for (int i = 0; i < 2; i++) pen.drawText(Fit.TITLE[Fit.CHECK], mid, half - 50, ink); ink.clearShadowLayer(); }
        for (int j = 0; j < rows.length; j++) for (int i = 0; i < rows[j].length; i++) {
            int k = rows[j][i]; boolean on = over1 == acts.size();
            float x = mid + (i - (rows[j].length - 1) / 2f) * 100, cy = half + (j == 0 ? -66 : 66);
            RectF b = new RectF(x - r, cy - r, x + r, cy + r);
            ink.setStyle(Paint.Style.FILL); ink.setColor(on ? 0xe82b4a86 : 0xa80b1020); pen.drawRoundRect(b, r, r, ink);
            if (on) { ink.setStyle(Paint.Style.STROKE); ink.setStrokeWidth(3); ink.setColor(0xffcfe0ff); pen.drawRoundRect(b, r, r, ink); }
            ink.setColor(on ? 0xffffffff : 0xffdfe6f5); Signs.draw(pen, ink, k, x, cy, 19, k == HOLD ? hold : k == SOUND ? !mute : words);
            if (on) { ink.setTextSize(27); ink.setShadowLayer(6, 0, 0, 0xff000000); for (int q = 0; q < 2; q++) pen.drawText(word(k), x, cy + r + 28, ink); ink.clearShadowLayer(); }
            RectF h = new RectF(b); h.inset(-7, -8); spots.add(h); acts.add(k);
        }
    }
    private void fit(String s, float w) { float m = ink.measureText(s); if (m > w) ink.setTextSize(ink.getTextSize() * w / m); }
}
