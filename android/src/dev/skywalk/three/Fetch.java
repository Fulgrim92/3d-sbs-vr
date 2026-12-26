package dev.skywalk.three;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

/** Fetches the films: first the list, then piece after piece, each checked, straight into one file per film. It goes on where it stopped, however often that happens. No Android in here, so it can be tested anywhere. */
class Fetch implements Runnable {
    static final String HOME = "https://raw.githubusercontent.com/Fulgrim92/3d-sbs-vr/";
    static final String LIST = "main/films/list-2.json";
    static final int IDLE = 0, LOOKS = 1, LOADS = 2, DONE = 3, WAITS = 4, FULL = 5, REFUSED = 6, STOPPED = 7;

    final File dir, list; // where the films go, and the last list
    private final String home;
    volatile int state = IDLE, scene = -1, tries;
    volatile long done, total; // bytes, of everything on the list
    volatile boolean stop;
    int pause = 3000; // before the first new try
    boolean only; // only the list

    Fetch(String home, File dir, File list) { this.home = home; this.dir = dir; this.list = list; }

    boolean busy() { return state == LOOKS || state == LOADS || state == WAITS; }

    @Override
    public void run() {
        state = LOOKS; stop = false; tries = 0; long was = -1;
        while (!stop) {
            try { all(); return; }
            catch (Refused e) { state = REFUSED; return; }
            catch (Exception e) {
                if (stop) break;
                if (state == FULL) return;
                if (done > was) tries = 0; // it did get on
                was = done; tries++; state = WAITS;
                long w = Math.min(60000, (long) pause << Math.min(5, tries - 1));
                for (long t = 0; t < w && !stop; t += 200) try { Thread.sleep(Math.min(200, w)); } catch (InterruptedException x) { stop = true; }
            }
        }
        state = STOPPED;
    }

    private void all() throws Exception {
        byte[] b = small(home + LIST);
        JSONArray a = new JSONObject(new String(b, "UTF-8")).getJSONArray("films");
        File t = new File(list.getPath() + ".new");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(b); }
        if (!t.renameTo(list)) throw new IOException("list");
        dir.mkdirs();
        if (only) { state = DONE; return; }
        long sum = 0, have = 0;
        for (int i = 0; i < a.length(); i++) { JSONObject f = a.getJSONObject(i); long s = f.optLong("size"); sum += s; File x = file(dir, f), p = part(x); have += x.exists() ? s : p.exists() ? Math.min(s, p.length()) : 0; }
        total = sum; done = have;
        if (dir.getUsableSpace() < sum - have + 100000000L) { state = FULL; throw new IOException("full"); }
        for (int i = 0; i < a.length() && !stop; i++) { JSONObject f = a.getJSONObject(i); if (f.has("parts") && !file(dir, f).exists()) one(f); }
        if (stop) throw new IOException("stopped");
        scene = -1; state = DONE;
    }

    /** name of a film's file: scene number and version, so a new version never mixes with an old one */
    static File file(File dir, JSONObject f) { return new File(dir, start(f.optInt("stop")) + f.optString("v") + ".mp4"); }
    static String start(int stop) { return "skywalk-" + (stop < 9 ? "0" : "") + (stop + 1) + "-"; }
    private static File part(File f) { return new File(f.getPath() + ".part"); }

    private void one(JSONObject f) throws Exception {
        File to = file(dir, f), p = part(to);
        scene = f.getInt("stop"); state = LOADS;
        JSONArray q = f.getJSONArray("parts");
        try (RandomAccessFile o = new RandomAccessFile(p, "rw")) {
            long from = 0;
            for (int i = 0; i < q.length(); i++) {
                JSONArray w = q.getJSONArray(i);
                long n = w.getLong(1);
                if (o.length() >= from + n && i < q.length() - 1 && o.length() > from + n) { from += n; continue; } // checked before the next piece was begun
                long at = Math.max(from, Math.min(o.length(), from + n));
                while (at < from + n) at = get(home + w.getString(0), o, from, at, n);
                if (!sum(p, from, n).equals(w.getString(2))) { done -= n; o.setLength(from); throw new IOException("damaged"); }
                from += n;
            }
            o.setLength(from);
        }
        if (!p.renameTo(to)) throw new IOException("rename");
        File[] old = dir.listFiles();
        if (old != null) for (File x : old) if (x.getName().startsWith(start(scene)) && !x.equals(to)) x.delete(); // earlier versions of this scene
    }

    /** loads a piece from where it stopped; returns how far the file is now */
    private long get(String url, RandomAccessFile o, long from, long at, long n) throws IOException {
        HttpURLConnection c = open(url);
        if (at > from) c.setRequestProperty("Range", "bytes=" + (at - from) + "-");
        try {
            int r = c.getResponseCode();
            if (r == 404 || r == 401 || r == 403) throw new Refused();
            if (r != 200 && r != 206) throw new IOException("answer " + r);
            if (r == 200 && at > from) { done -= at - from; at = from; }
            o.seek(at);
            byte[] b = new byte[65536];
            try (InputStream i = c.getInputStream()) {
                for (int k; at < from + n && (k = i.read(b, 0, (int) Math.min(b.length, from + n - at))) > 0; ) {
                    o.write(b, 0, k); at += k; done += k; state = LOADS;
                    if (stop) throw new IOException("stopped");
                }
            }
            if (at < from + n) throw new IOException("cut off");
            return at;
        } finally { c.disconnect(); }
    }

    private static byte[] small(String url) throws IOException {
        HttpURLConnection c = open(url);
        try {
            int r = c.getResponseCode();
            if (r == 404 || r == 401 || r == 403) throw new Refused();
            if (r != 200) throw new IOException("answer " + r);
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            try (InputStream i = c.getInputStream()) { for (int n; (n = i.read(b)) > 0 && o.size() < 20000000; ) o.write(b, 0, n); }
            return o.toByteArray();
        } finally { c.disconnect(); }
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(20000); c.setUseCaches(false);
        c.setRequestProperty("Accept-Encoding", "identity"); // sizes must be those of the files
        return c;
    }

    static String sum(File f, long from, long n) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        byte[] b = new byte[65536];
        try (FileInputStream i = new FileInputStream(f)) {
            long s = from; while (s > 0) { long k = i.skip(s); if (k <= 0) throw new IOException("short"); s -= k; }
            for (int k; n > 0 && (k = i.read(b, 0, (int) Math.min(b.length, n))) > 0; n -= k) d.update(b, 0, k);
        }
        StringBuilder t = new StringBuilder(); for (byte x : d.digest()) t.append(String.format("%02x", x)); return t.toString();
    }

    /** the list or a film may not be read by everyone, or is not there */
    static class Refused extends IOException { }
}
