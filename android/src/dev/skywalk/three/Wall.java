package dev.skywalk.three;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.opengl.GLES20;
import android.opengl.GLUtils;
import java.io.InputStream;

/** The pictures of the hall: one large one with all scenes, and a small one with the three moments of the scene that he looks at. Painted by a thread of its own, handed to the graphics chip by the drawing thread. */
class Wall implements Runnable {
    static final int R = 1000, LW = 480, LH = 270; // pixels of the wall to a radian; one moment of the scene he looks at
    private final Context c;
    private final Hall h;
    private final String[] title, length;
    private final int[] tex = new int[2];
    private volatile Bitmap wall, live;
    private volatile int liveOf = -1;
    private int want = -1, up = -1;
    private boolean on, end;

    Wall(Context c, Films f, Hall h) {
        this.c = c; this.h = h; title = new String[h.n]; length = new String[h.n];
        for (int i = 0; i < h.n; i++) { int s = f.length(h.scene[i]); title[i] = f.title(h.scene[i]); length[i] = s > 0 ? s / 60 + ":" + (s % 60 < 10 ? "0" : "") + s % 60 : ""; }
        new Thread(this).start();
    }

    // ---- the painting thread
    @Override
    public void run() {
        try { wall = paint(); } catch (Throwable e) { wall = Bitmap.createBitmap(4, 4, Bitmap.Config.ARGB_8888); }
        for (int k = -1; ; ) {
            synchronized (this) { while (!end && (want < 0 || want == k)) try { wait(); } catch (InterruptedException e) { return; } if (end) return; k = want; }
            try { Bitmap b = moments(k); synchronized (this) { live = b; liveOf = k; } } catch (Throwable e) { }
        }
    }
    synchronized void close() { end = true; notifyAll(); }

    private Bitmap pic(int i, int m) { try (InputStream s = c.getAssets().open("pre/" + h.scene[i] + "-" + m + ".jpg")) { return BitmapFactory.decodeStream(s); } catch (Exception e) { return null; } }

    Bitmap paint() {
        Bitmap b = Bitmap.createBitmap(Math.round(h.half * 2 * R), Math.round((h.top - h.bottom) * R), Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(b); Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        String[] word = { "Ocean", "Mountain", "Space" };
        for (int q = 0; q < 3; q++) {
            if (Float.isNaN(h.left[q])) continue;
            float x = (h.left[q] + h.half) * R, y = (h.top - Hall.MID - Hall.PY - Hall.H / 2) * R - 34;
            p.setColor(0xffffffff); Signs.draw(g, p, Show.OCEAN + q, x + 26, y - 14, 22, true);
            p.setStyle(Paint.Style.FILL); p.setTextSize(44); p.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); p.setShadowLayer(8, 0, 0, 0xff000000); g.drawText(word[q], x + 64, y, p); p.clearShadowLayer();
        }
        for (int i = 0; i < h.n; i++) {
            float x = (h.a[i] + h.half) * R, y = (h.top - h.t[i]) * R, w = Hall.W * R / 2, v = Hall.H * R / 2; RectF r = new RectF(x - w, y - v, x + w, y + v);
            g.save(); Path q = new Path(); q.addRoundRect(r, 20, 20, Path.Direction.CW); g.clipPath(q); g.drawColor(0xff14233a);
            Bitmap m = pic(i, 0); p.setColor(0xffffffff); if (m != null) { g.drawBitmap(m, null, r, p); m.recycle(); }
            over(g, p, i, r); g.restore();
        }
        return b;
    }
    /** the title over the lower edge */
    private void over(Canvas g, Paint p, int i, RectF r) {
        float u = r.height() / 270; p.setStyle(Paint.Style.FILL); p.setColor(0xff000000);
        p.setShader(new LinearGradient(0, r.top + r.height() * .5f, 0, r.bottom, 0x00000000, 0xd0000000, Shader.TileMode.CLAMP)); g.drawRect(r, p); p.setShader(null);
        p.setColor(0xffffffff); p.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); p.setTextSize(44 * u); float w = p.measureText(title[i]), most = r.width() - 130 * u; if (w > most) p.setTextSize(44 * u * most / w);
        p.setShadowLayer(5 * u, 0, u, 0xc0000000); g.drawText(title[i], r.left + 20 * u, r.bottom - 22 * u, p);
        p.setColor(0xffd5deee); p.setTextSize(31 * u); p.setTextAlign(Paint.Align.RIGHT); g.drawText(length[i], r.right - 20 * u, r.bottom - 22 * u, p); p.setTextAlign(Paint.Align.LEFT); p.clearShadowLayer();
    }
    /** three moments below each other, then the title on nothing */
    Bitmap moments(int i) {
        Bitmap b = Bitmap.createBitmap(LW, LH * 4, Bitmap.Config.ARGB_8888); Canvas g = new Canvas(b); Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG); Bitmap first = null;
        for (int m = 0; m < 3; m++) { Bitmap k = pic(i, m); if (k == null) k = first; if (first == null) first = k; Rect r = new Rect(0, m * LH, LW, (m + 1) * LH); if (k != null) g.drawBitmap(k, null, r, p); else { p.setColor(0xff14233a); g.drawRect(r, p); } }
        over(g, p, i, new RectF(0, 3 * LH, LW, 4 * LH)); return b;
    }

    // ---- the drawing thread
    /** after the graphics have begun (again) */
    void begin() {
        GLES20.glGenTextures(2, tex, 0); on = false; up = -1;
        for (int i = 0; i < 2; i++) {
            GLES20.glActiveTexture(GLES20.GL_TEXTURE2 + i); GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, tex[i]);
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR); GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE); GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
        }
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
    }
    /** the wall is there */
    boolean ready() {
        if (on || wall == null) return on;
        GLES20.glActiveTexture(GLES20.GL_TEXTURE2); GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, wall, 0);
        String v = GLES20.glGetString(GLES20.GL_VERSION), x = GLES20.glGetString(GLES20.GL_EXTENSIONS);
        if (v != null && v.contains("ES 3") || x != null && x.contains("texture_npot")) { GLES20.glGenerateMipmap(GLES20.GL_TEXTURE_2D); GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR_MIPMAP_LINEAR); }
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0); return on = true;
    }
    /** the moments of scene i are there; asks for them otherwise */
    boolean live(int i) {
        if (up == i) return true;
        Bitmap b; synchronized (this) { if (want != i) { want = i; notifyAll(); } if (liveOf != i) return false; b = live; }
        GLES20.glActiveTexture(GLES20.GL_TEXTURE3); GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, b, 0); GLES20.glActiveTexture(GLES20.GL_TEXTURE0); up = i; return true;
    }
}
