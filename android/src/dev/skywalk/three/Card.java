package dev.skywalk.three;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewOutlineProvider;
import java.io.InputStream;

/** A large button for one scene: three pictures from its film fade into each other while they slowly come closer, with the title over them. */
class Card extends View {
    static final int PICS = 3;
    private static final int STAY = 4200, FADE = 1100; // milliseconds a picture stays, and of that the fading into the next one
    final int scene;
    private final String title, length;
    private final Bitmap[] pic = new Bitmap[PICS]; // filled by the loading thread
    private final Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG), dark = new Paint(), word = new Paint(Paint.ANTI_ALIAS_FLAG), small = new Paint(Paint.ANTI_ALIAS_FLAG), rim = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Matrix m = new Matrix();
    private final float d;
    private boolean moves;

    Card(Context c, int scene, String title, int sec) {
        super(c);
        this.scene = scene; this.title = title;
        length = sec > 0 ? sec / 60 + ":" + (sec % 60 < 10 ? "0" : "") + sec % 60 : "";
        d = c.getResources().getDisplayMetrics().density;
        word.setColor(0xffffffff); word.setTextSize(19 * d); word.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); word.setShadowLayer(4 * d, 0, d, 0xc0000000);
        small.setColor(0xffd5deee); small.setTextSize(13 * d); small.setTextAlign(Paint.Align.RIGHT); small.setShadowLayer(4 * d, 0, d, 0xc0000000);
        rim.setStyle(Paint.Style.STROKE); rim.setStrokeWidth(8 * d); rim.setColor(0xffffffff);
        setFocusable(true); setClickable(true); setContentDescription(title);
        setOutlineProvider(new Round(14 * d)); setClipToOutline(true);
    }

    private static class Round extends ViewOutlineProvider {
        private final float r;
        Round(float r) { this.r = r; }
        @Override public void getOutline(View v, Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), r); }
    }

    /** from a thread of its own; a scene that came later than the app has no pictures yet */
    void load() {
        for (int i = 0; i < PICS; i++) {
            if (pic[i] != null) continue;
            try (InputStream s = getContext().getAssets().open("pre/" + scene + "-" + i + ".jpg")) { pic[i] = BitmapFactory.decodeStream(s); } catch (Exception e) { }
        }
        postInvalidate();
    }

    /** the pictures only move while the page is in front */
    void move(boolean on) { moves = on; if (on) invalidate(); }

    /** as wide as there is room, in the shape of a cinema picture */
    @Override
    protected void onMeasure(int w, int h) { int n = MeasureSpec.getSize(w); setMeasuredDimension(n, n * 9 / 16); }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) { dark.setShader(new LinearGradient(0, h * .52f, 0, h, 0x00000000, 0xd0000000, Shader.TileMode.CLAMP)); }

    /** t = 0 .. 1 over the time a picture is seen, fading included */
    private void draw(Canvas c, Bitmap b, float t, int i, float alpha) {
        if (b == null) return;
        float w = getWidth(), h = getHeight(), s = Math.max(w / b.getWidth(), h / b.getHeight()) * (1.04f + .10f * t), side = (i % 2 == 0 ? 1 : -1) * (t - .5f) * .03f * w;
        m.setScale(s, s); m.postTranslate((w - b.getWidth() * s) / 2 + side, (h - b.getHeight() * s) / 2);
        p.setAlpha((int) (255 * alpha)); c.drawBitmap(b, m, p);
    }

    @Override
    protected void onDraw(Canvas c) {
        int n = 0; while (n < PICS && pic[n] != null) n++;
        float w = getWidth(), h = getHeight();
        c.drawColor(0xff14233a);
        if (n > 0) {
            long t = SystemClock.uptimeMillis() + scene * 1370L; // not all of them at once
            int i = (int) (t / STAY % n), u = (int) (t % STAY); float all = STAY + FADE;
            if (n > 1 && u < FADE) draw(c, pic[(i + n - 1) % n], (STAY + u) / all, (i + n - 1) % n, 1);
            draw(c, pic[i], u / all, i, n > 1 && u < FADE ? u / (float) FADE : 1);
        }
        c.drawRect(0, 0, w, h, dark);
        c.drawText(title, 14 * d, h - 14 * d, word);
        c.drawText(length, w - 14 * d, h - 14 * d, small);
        if (!isEnabled()) c.drawColor(0xa0000000);
        if (isPressed()) c.drawColor(0x40ffffff);
        if (isFocused()) c.drawRoundRect(0, 0, w, h, 14 * d, 14 * d, rim);
        if (moves && n > 0 && isEnabled()) postInvalidateOnAnimation();
    }

    @Override
    protected void drawableStateChanged() { super.drawableStateChanged(); invalidate(); }
}
