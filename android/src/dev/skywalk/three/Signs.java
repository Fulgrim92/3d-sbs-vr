package dev.skywalk.three;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;

/** The menu's signs: lines and shapes instead of words. */
class Signs {
    private static final Path p = new Path();

    /** one at a time: the wall of the hall is painted by a thread of its own; sign k round x, y; r = half its size; on = the thing is switched on (sound, words) or stands still (pause) */
    static synchronized void draw(Canvas c, Paint i, int k, float x, float y, float r, boolean on) {
        i.setStrokeWidth(r * .2f);
        p.reset();
        switch (k) {
            case Show.BACK: case Show.NEXT: { float s = k == Show.NEXT ? 1 : -1; line(x + s * r * .72f, y - r * .7f, x + s * r * .72f, y + r * .7f); stroke(c, i); p.reset(); area(x - s * r * .7f, y - r * .75f, x + s * r * .5f, y, x - s * r * .7f, y + r * .75f); fill(c, i); break; }
            case Show.HOLD:
                if (on) { area(x - r * .5f, y - r * .85f, x + r * .85f, y, x - r * .5f, y + r * .85f); fill(c, i); }
                else { i.setStrokeWidth(r * .38f); line(x - r * .38f, y - r * .7f, x - r * .38f, y + r * .7f); line(x + r * .38f, y - r * .7f, x + r * .38f, y + r * .7f); stroke(c, i); }
                break;
            case Show.HOME: for (int j = 0; j < 6; j++) { float u = x + (j % 3 - 1) * r * .72f, v = y + (j / 3 - .5f) * r * .8f; area(u - r * .29f, v - r * .3f, u + r * .29f, v - r * .3f, u + r * .29f, v + r * .3f, u - r * .29f, v + r * .3f); } fill(c, i); break;
            case Show.ON: area(x - r * .5f, y - r * .85f, x + r * .85f, y, x - r * .5f, y + r * .85f); fill(c, i); break;
            case Show.CENTRE: ring(x, y, r * .55f); for (int s = -1; s < 2; s += 2) { line(x + s * r * .55f, y, x + s * r, y); line(x, y + s * r * .55f, x, y + s * r); } stroke(c, i); p.reset(); ring(x, y, r * .14f); fill(c, i); break;
            case Show.ADJUST: for (int j = -1; j < 2; j++) line(x - r * .9f, y + j * r * .62f, x + r * .9f, y + j * r * .62f); stroke(c, i); p.reset(); ring(x - r * .4f, y - r * .62f, r * .24f); ring(x + r * .42f, y, r * .24f); ring(x - r * .1f, y + r * .62f, r * .24f); fill(c, i); break;
            case Show.OCEAN: for (int j = 0; j < 2; j++) { float b = y - r * .3f + j * r * .62f; p.moveTo(x - r, b); for (int n = 0; n < 2; n++) { float a = x - r + n * r; p.cubicTo(a + r * .3f, b - r * .55f, a + r * .6f, b - r * .3f, a + r * .5f, b); p.cubicTo(a + r * .6f, b + r * .2f, a + r * .85f, b + r * .15f, a + r, b); } } stroke(c, i); break;
            case Show.PEAK: area(x - r, y + r * .7f, x - r * .15f, y - r * .85f, x + r * .28f, y - r * .02f, x + r * .5f, y - r * .35f, x + r, y + r * .7f); stroke(c, i); p.reset(); area(x - r * .15f, y - r * .85f, x + r * .15f, y - r * .25f, x - r * .1f, y - r * .1f, x - r * .28f, y - r * .3f, x - r * .48f, y - r * .25f); fill(c, i); break;
            case Show.SPACE: ring(x, y, r * .5f); fill(c, i); p.reset(); for (int j = 0; j < 25; j++) { double a = 2.35 + j / 24. * 4.7; float u = (float) Math.cos(a) * r * 1.05f, v = (float) Math.sin(a) * r * .3f, q = x + u * .92f + v * .39f, w = y - u * .39f + v * .92f; if (j == 0) p.moveTo(q, w); else p.lineTo(q, w); } stroke(c, i); break;
            case Show.SOUND:
                area(x - r * .95f, y - r * .3f, x - r * .55f, y - r * .3f, x - r * .05f, y - r * .75f, x - r * .05f, y + r * .75f, x - r * .55f, y + r * .3f, x - r * .95f, y + r * .3f); fill(c, i); p.reset();
                if (on) for (int j = 1; j < 3; j++) arc(x - r * .1f, y, r * (.16f + .38f * j), -.75f, .75f); else { line(x + r * .3f, y - r * .32f, x + r * .92f, y + r * .32f); line(x + r * .92f, y - r * .32f, x + r * .3f, y + r * .32f); }
                stroke(c, i); break;
            case Show.WORDS: // a speech bubble, with lines in it when words are shown
                p.moveTo(x - r * .3f, y + r * .5f); p.lineTo(x - r * .9f, y + r * .5f); p.lineTo(x - r * .9f, y - r * .75f); p.lineTo(x + r * .9f, y - r * .75f); p.lineTo(x + r * .9f, y + r * .5f); p.lineTo(x + r * .15f, y + r * .5f); p.lineTo(x - r * .3f, y + r * .95f); p.close();
                if (on) { line(x - r * .5f, y - r * .32f, x + r * .5f, y - r * .32f); line(x - r * .5f, y + r * .08f, x + r * .2f, y + r * .08f); } else { line(x - r * .32f, y - r * .42f, x + r * .32f, y + r * .18f); line(x + r * .32f, y - r * .42f, x - r * .32f, y + r * .18f); }
                stroke(c, i); break;
            case Show.SWAP: for (int s = -1; s < 2; s += 2) { float b = y + s * r * .4f; line(x - r * .85f, b, x + r * .85f, b); p.moveTo(x + s * r * .45f, b - r * .34f); p.lineTo(x + s * r * .88f, b); p.lineTo(x + s * r * .45f, b + r * .34f); } stroke(c, i); break;
            case Show.ALL: p.moveTo(x - r, y); p.quadTo(x, y - r * 1.25f, x + r, y); p.quadTo(x, y + r * 1.25f, x - r, y); p.close(); stroke(c, i); p.reset(); ring(x, y, r * .3f); fill(c, i); break;
            case Show.DONE: case Show.KEEP: p.moveTo(x - r * .75f, y + r * .05f); p.lineTo(x - r * .2f, y + r * .6f); p.lineTo(x + r * .8f, y - r * .6f); i.setStrokeWidth(r * .27f); stroke(c, i); break;
            case Show.AGAIN: arc(x, y, r * .75f, -.5f, 4.6f); stroke(c, i); p.reset(); area(x + r * .95f, y - r * .95f, x + r * .95f, y - r * .1f, x + r * .2f, y - r * .35f); fill(c, i); break;
            case Show.UNDO: arc(x + r * .1f, y + r * .1f, r * .6f, -1.57f, 1.57f); line(x + r * .1f, y - r * .5f, x - r * .5f, y - r * .5f); line(x + r * .1f, y + r * .7f, x - r * .6f, y + r * .7f); stroke(c, i); p.reset(); area(x - r * .4f, y - r * .98f, x - r * .98f, y - r * .5f, x - r * .4f, y - r * .02f); fill(c, i); break;
            case Show.STEP + 1: line(x, y - r * .9f, x, y - r * .1f); line(x + r * .0f, y + r * .1f, x + r * .0f, y + r * .9f); line(x - r * .9f, y, x - r * .35f, y); line(x + r * .35f, y, x + r * .9f, y); stroke(c, i); break;
            case Show.STEP + 2: line(x - r * .9f, y - r * .28f, x - r * .12f, y - r * .28f); line(x + r * .12f, y + r * .28f, x + r * .9f, y + r * .28f); stroke(c, i); break;
            case Show.STEP + 3: ring(x, y, r * .85f); ring(x, y, r * .38f); stroke(c, i); break;
            case Show.STEP + 4: for (int j = -1; j < 2; j++) { line(x + j * r * .7f, y - r * .85f, x + j * r * .7f, y + r * .85f); line(x - r * .85f, y + j * r * .7f, x + r * .85f, y + j * r * .7f); } i.setStrokeWidth(r * .13f); stroke(c, i); break;
            case Show.STEP + 5: for (int s = -1; s < 2; s += 2) { line(x + s * r * .15f, y - s * r * .15f, x + s * r * .8f, y - s * r * .8f); p.moveTo(x + s * r * .25f, y - s * r * .85f); p.lineTo(x + s * r * .85f, y - s * r * .85f); p.lineTo(x + s * r * .85f, y - s * r * .25f); } stroke(c, i); break;
            default:
        }
    }
    private static void fill(Canvas c, Paint i) { i.setStyle(Paint.Style.FILL); c.drawPath(p, i); }
    private static void stroke(Canvas c, Paint i) { i.setStyle(Paint.Style.STROKE); c.drawPath(p, i); i.setStyle(Paint.Style.FILL); }
    private static void line(float a, float b, float x, float y) { p.moveTo(a, b); p.lineTo(x, y); }
    private static void ring(float x, float y, float r) { p.addOval(new RectF(x - r, y - r, x + r, y + r), Path.Direction.CW); }
    private static void area(float... q) { p.moveTo(q[0], q[1]); for (int j = 2; j < q.length; j += 2) p.lineTo(q[j], q[j + 1]); p.close(); }
    /** from angle a to b, clockwise on the screen, 0 = to the right */
    private static void arc(float x, float y, float r, float a, float b) { for (int j = 0; j < 25; j++) { double t = a + (b - a) * j / 24; float u = x + r * (float) Math.cos(t), v = y + r * (float) Math.sin(t); if (j == 0) p.moveTo(u, v); else p.lineTo(u, v); } }
}
