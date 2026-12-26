package dev.skywalk.three;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Plays films straight from the net. Only a window of them lies on the phone, in one file of fixed size that is written round and round: what comes next in the film being watched,
 * a little of what was just seen, and, once that film is complete, the beginning of the next. No Android in here, so it can be tested anywhere.
 */
class Flow implements Runnable {
    static final int B = 2 << 20; // one block; the pieces on the server are a whole number of them long, all but the last of a film
    static final int BACK = 6; // so many blocks behind the picture stay, for the player looks back a little

    /** one film on the server */
    static class Reel implements Stock {
        private final Flow w;
        final long size; final float sec; final int n;
        private final String[] url; private final long[] from; private final int[] slot; // where each block lies, -1 not there, -2 on its way
        private volatile int head; // the block that was read last
        private volatile boolean shut;
        private int no; // refusals in a row

        Reel(Flow flow, JSONObject f) throws Exception {
            w = flow;
            size = f.getLong("size"); sec = (float) f.getDouble("sec"); n = (int) ((size + B - 1) / B);
            JSONArray q = f.getJSONArray("parts"); url = new String[q.length()]; from = new long[q.length() + 1];
            for (int i = 0; i < q.length(); i++) { JSONArray p = q.getJSONArray(i); url[i] = flow.home + p.getString(0); from[i + 1] = from[i] + p.getLong(1); if (i < q.length() - 1 && from[i + 1] % B != 0) throw new IOException("pieces"); }
            if (from[q.length()] != size) throw new IOException("size");
            slot = new int[n]; java.util.Arrays.fill(slot, -1);
        }

        /** as the player asks for it: waits until the bytes are there. -1 at the end of the film */
        int read(long at, byte[] b, int off, int len) throws IOException {
            if (at >= size) return -1;
            if (len <= 0) return 0;
            int k = (int) (at / B), in = (int) (at % B), m = (int) Math.min(Math.min(len, B - in), size - at);
            synchronized (w) {
                if (k != 0 || n < 4) { if (k != head) { head = k; w.notifyAll(); } } // the table at the beginning is read now and then, whatever is being shown
                while (slot[k] < 0) { if (shut || w.closed) throw new IOException("closed"); if (w.refused || w.full) throw new IOException("refused"); w.wait0(1000); }
                if (shut || w.closed) throw new IOException("closed");
                w.file.seek((long) slot[k] * B + in); w.file.readFully(b, off, m);
            }
            return m;
        }

        /** bytes that can be shown from here on without waiting */
        long ahead() { synchronized (w) { int k = head; while (k < n && slot[k] >= 0) k++; return Math.max(0, Math.min((long) k * B, size) - (long) head * B); } }
        /** nothing more has to be fetched to see it to the end */
        boolean whole() { synchronized (w) { if (slot[0] < 0) return false; for (int k = head; k < n; k++) if (slot[k] < 0) return false; return true; } }
        /** so many bytes must be there before it may begin, that it does not stop on the way at the speed measured now; never more than the window holds */
        long need() { synchronized (w) {
            float r = size / Math.max(1, sec), v = w.speed() * .8f; long left = size - (long) head * B;
            float lead = r * 3 + (v <= 0 ? left * .5f : v >= r ? 0 : left * (1 - v / r));
            return (long) Math.min(Math.min(lead, left), (float) (w.slots - BACK - 6) * B);
        } }
        /** 0 .. 1: how much of what is needed is there */
        @Override public float share() { long z = need(); return whole() || z <= 0 ? 1 : Math.min(1, slot[0] < 0 ? 0 : ahead() / (float) z); }
        @Override public boolean low() { return !whole() && ahead() < Math.max(B, size / Math.max(1, sec) * .6f); }
        @Override public float secs() { float v = w.speed(); return share() >= 1 ? 0 : v <= 0 ? -1 : Math.max(0, need() - ahead()) / v; }
        /** the film goes on somewhere else */
        @Override public void go(float s) { synchronized (w) { head = (int) Math.max(0, Math.min(n - 1, (long) (size * (s / Math.max(1, sec))) / B - 1)); w.notifyAll(); } }
        void shut() { synchronized (w) { shut = true; w.notifyAll(); } }
    }

    private final String home;
    private final RandomAccessFile file; private final File path;
    private final int slots;
    private final Reel[] who; private final int[] what; // which block of which film lies in a slot
    private Reel now, next;
    private volatile boolean closed;
    volatile boolean refused; // the server will not give the film that is wanted now: not public, or not there
    volatile boolean full; // no room on the phone
    volatile int trouble; // tries in a row that failed
    private long got, busyNs, since; private int busy; private float fast; // speed, measured while anything is being fetched

    Flow(String home, File f, int slots) throws IOException {
        this.home = home; this.slots = slots; path = f; who = new Reel[slots]; what = new int[slots];
        file = new RandomAccessFile(f, "rw"); if (file.length() > (long) slots * B) file.setLength((long) slots * B);
        for (int i = 0; i < 3; i++) { Thread t = new Thread(this, "flow" + i); t.setDaemon(true); t.start(); }
    }

    /** the film to be shown now (it may be the one that was announced as the next: what is there of it stays) */
    synchronized void play(Reel r) { if (now != null && now != r) now.shut(); now = r; r.shut = false; if (next == r) next = null; refused = false; trouble = 0; notifyAll(); }
    synchronized void then(Reel r) { if (r == now) return; next = r; if (r != null) r.shut = false; notifyAll(); }
    /** nothing more is fetched until the next film is asked for; what is there stays */
    synchronized void rest() { if (now != null) now.shut(); if (next != null) next.shut(); now = next = null; }
    synchronized Reel next() { return next; }
    synchronized void close() { closed = true; notifyAll(); try { file.close(); } catch (IOException e) { } path.delete(); }
    /** bytes a second, 0 = not known yet */
    synchronized float speed() { return fast; }

    private void wait0(long ms) throws IOException { try { wait(ms); } catch (InterruptedException e) { throw new IOException("closed"); } }

    /** the next block worth fetching, as {film, block, slot}; null = nothing to do */
    private Object[] pick() {
        if (now == null) return null;
        for (Reel r : new Reel[] { now, next }) {
            if (r == null || r.shut) continue;
            int lim = r == now ? slots - BACK - 2 : Math.min(r.n, slots / 2), h = r == now ? r.head : 0;
            if (r.slot[0] == -1) { int s = room(r, 0); if (s >= 0) return new Object[] { r, 0, s }; }
            for (int k = h; k < r.n && k < h + lim; k++) if (r.slot[k] == -1) { int s = room(r, k); if (s >= 0) return new Object[] { r, k, s }; return null; }
            for (int k = h; k < r.n; k++) if (r.slot[k] != -1) continue; else return null; // the window is full: only when a film is there to its end comes the next
        }
        return null;
    }

    /** a slot for block k of r: an empty one, else the one that is needed least; -1 = everything is needed more */
    private int room(Reel r, int k) {
        int best = -1; long worst = r == now ? Math.max(1, k - now.head) : 1000000L + k;
        for (int i = 0; i < slots; i++) {
            Reel q = who[i]; if (q == null) return i;
            int b = what[i]; if (q.slot[b] == -2) continue; // on its way
            long w = q == now ? b == 0 ? 0 : b >= now.head - BACK ? Math.max(1, b - now.head) : 3000000L - b : q == next ? 1000000L + b : 5000000L;
            if (w > worst) { worst = w; best = i; }
        }
        if (best >= 0) who[best].slot[what[best]] = -1;
        return best;
    }

    /** three of these fetch side by side */
    @Override
    public void run() {
        byte[] buf = new byte[B];
        while (true) {
            Reel r; int k, s;
            synchronized (this) {
                Object[] j;
                while ((j = closed || refused || full ? null : pick()) == null) { if (closed) return; try { wait(1000); } catch (InterruptedException e) { return; } }
                r = (Reel) j[0]; k = (Integer) j[1]; s = (Integer) j[2]; who[s] = r; what[s] = k; r.slot[k] = -2;
                if (busy++ == 0) since = System.nanoTime();
            }
            boolean ok = false; int n = (int) Math.min(B, r.size - (long) k * B);
            boolean no = false, left = false, room = true;
            try { fetch(r, k, buf, n); ok = true; } catch (Fetch.Refused e) { no = true; } catch (Exception e) { }
            // written without holding the others up: the drawing thread asks for the state at every picture, and a slot that is on its way is touched by nobody else
            if (ok) try { ByteBuffer w = ByteBuffer.wrap(buf, 0, n); for (long at = (long) s * B; w.hasRemaining(); ) at += file.getChannel().write(w, at); } catch (IOException e) { ok = room = false; }
            int bad;
            synchronized (this) {
                if (closed) return;
                long t = System.nanoTime(); busyNs += t - since; since = t; busy--;
                if (ok) { r.slot[k] = s; r.no = trouble = 0; got += n; }
                else {
                    r.slot[k] = -1; who[s] = null; left = r.shut; // given up because the film was left: no trouble at all
                    if (!room) full = true;
                    else if (!left) { trouble++; if (!no) r.no = 0; else if (++r.no > 2) { if (r == now) refused = true; else if (r == next) next = null; } }
                }
                if (busyNs > 700000000L && got > 3L * B) { float v = got * 1e9f / busyNs; fast = fast == 0 ? v : fast * .7f + v * .3f; got = 0; busyNs = 0; }
                bad = trouble; notifyAll();
            }
            if (!ok && !left && !refused) try { Thread.sleep(Math.min(8000, 400L << Math.min(5, bad))); } catch (InterruptedException e) { return; }
        }
    }

    private void fetch(Reel r, int k, byte[] b, int n) throws IOException {
        long at = (long) k * B; int i = 0; while (r.from[i + 1] <= at) i++;
        HttpURLConnection c = (HttpURLConnection) new URL(r.url[i]).openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(10000); c.setUseCaches(false);
        c.setRequestProperty("Accept-Encoding", "identity");
        long f = at - r.from[i]; c.setRequestProperty("Range", "bytes=" + f + "-" + (f + n - 1));
        int a = c.getResponseCode();
        if (a == 401 || a == 403 || a == 404) { c.disconnect(); throw new Fetch.Refused(); }
        if (a != 206) { c.disconnect(); throw new IOException("answer " + a); }
        try (InputStream in = c.getInputStream()) { int d = 0; for (int m; d < n && (m = in.read(b, d, n - d)) > 0; ) { d += m; if (r.shut || closed) { c.disconnect(); throw new IOException("closed"); } } if (d < n) throw new IOException("cut off"); }
    }
}
