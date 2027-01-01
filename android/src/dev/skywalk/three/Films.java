package dev.skywalk.three;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.media.MediaPlayer;
import android.net.Uri;
import android.provider.OpenableColumns;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import org.json.JSONArray;
import org.json.JSONObject;

/** The scenes: what is said in them, and where their films are. Films lie in the app itself or stay where they were downloaded; none is copied. */
class Films {
    static final int N = 40; // room for more; 0 .. 13 as numbered from the start, 14 = the wave, 15 = the descent on skis, 16 = the salmon run, 17 = the flight, 18 = one earth
    final JSONObject[] info = new JSONObject[N];
    private final int[] order = new int[N]; // the order in which they are shown: that of films.json
    private final boolean[] in = new boolean[N];
    private final String[] out = new String[N];
    private final java.io.File[] got = new java.io.File[N]; // fetched by the app itself
    private final boolean net; // what is not on the phone may come from the net while it is watched
    private Flow flow;
    private final Flow.Reel[] reel = new Flow.Reel[N];
    private boolean dead; // the server does not give them
    private final Context c;
    private final SharedPreferences p;

    Films(Context c, boolean net) {
        this.c = c; this.net = net;
        p = c.getSharedPreferences("films", 0);
        int m = 0;
        java.io.File list = list(c), dir = dir(c);
        try (InputStream i = list.exists() ? new java.io.FileInputStream(list) : c.getAssets().open("films.json")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
            String s = o.toString("UTF-8");
            JSONArray a = s.startsWith("{") ? new JSONObject(s).getJSONArray("films") : new JSONArray(s);
            for (int k = 0; k < a.length(); k++) info[order[m++] = a.getJSONObject(k).getInt("stop")] = a.getJSONObject(k);
        } catch (Exception e) { }
        for (int k = 0; k < N && m < N; k++) if (info[k] == null) order[m++] = k;
        java.io.File[] all = dir.listFiles(); // an older version will do until the new one is there
        if (all != null) for (java.io.File f : all) for (int k = 0; k < N; k++) if (got[k] == null && f.getName().endsWith(".mp4") && f.getName().startsWith(Fetch.start(k))) got[k] = f;
        for (int k = 0; k < N; k++) {
            try (AssetFileDescriptor f = c.getAssets().openFd(name(k))) { in[k] = true; } catch (IOException e) { }
            out[k] = p.getString("f" + k, null);
            if (info[k] != null && info[k].has("v")) { java.io.File f = Fetch.file(dir, info[k]); if (f.exists()) got[k] = f; }
        }
    }

    static java.io.File dir(Context c) { java.io.File f = c.getExternalFilesDir("films"); return f != null ? f : new java.io.File(c.getFilesDir(), "films"); }
    static java.io.File list(Context c) { return new java.io.File(c.getFilesDir(), "index.json"); }
    private static String name(int k) { return "films/skywalk-" + (k < 9 ? "0" : "") + (k + 1) + ".mp4"; }
    boolean has(int k) { return here(k) || far(k); }
    private boolean here(int k) { return got[k] != null || in[k] || out[k] != null; }
    /** it can come from the net */
    private boolean far(int k) { return net && !dead && info[k] != null && info[k].has("parts"); }
    /** the newest edition lies on the phone */
    private boolean kept(int k) { return got[k] != null && info[k] != null && info[k].has("v") && got[k].equals(Fetch.file(dir(c), info[k])); }
    int count() { int n = 0; for (int k = 0; k < N; k++) if (has(k)) n++; return n; }
    /** scenes on the list that are not on the phone in their newest edition */
    int missing() { int n = 0; for (int k = 0; k < N; k++) if (info[k] != null && info[k].has("parts") && !kept(k)) n++; return n; }
    long bytes() { long s = 0; for (int k = 0; k < N; k++) if (info[k] != null) s += info[k].optLong("size"); return s; }
    /** what the films that the app has fetched take up */
    static long space(Context c) { long s = 0; java.io.File[] a = dir(c).listFiles(); if (a != null) for (java.io.File f : a) if (f.getName().startsWith("skywalk-")) s += f.length(); return s; }
    static void clear(Context c) { java.io.File[] a = dir(c).listFiles(); if (a != null) for (java.io.File f : a) if (f.getName().startsWith("skywalk-")) f.delete(); }

    // ---- from the net
    private static class Source extends android.media.MediaDataSource {
        private final Flow.Reel r;
        Source(Flow.Reel r) { this.r = r; }
        @Override public int readAt(long at, byte[] b, int off, int n) throws IOException { return r.read(at, b, off, n); }
        @Override public long getSize() { return r.size; }
        @Override public void close() { }
    }
    private Flow.Reel reel(int k) throws Exception {
        if (flow == null) {
            java.io.File d = c.getExternalCacheDir(); if (d == null) d = c.getCacheDir();
            java.io.File f = new java.io.File(d, "flow.bin");
            flow = new Flow(Fetch.HOME, f, (int) Math.max(24, Math.min(150, (d.getUsableSpace() + f.length() - 200000000L) / Flow.B)));
        }
        if (reel[k] == null) reel[k] = new Flow.Reel(flow, info[k]);
        return reel[k];
    }
    /** how much of a film that is being fetched while it is watched is there; null = it lies on the phone */
    Stock stock(int k) { return kept(k) || !far(k) ? null : reel[k]; }
    /** this one comes next */
    void then(int k) { try { if (flow != null && k >= 0) flow.then(kept(k) || !far(k) ? null : reel(k)); } catch (Exception e) { } }
    /** why nothing can come from the net any more; null = all is well */
    String why() { if (flow != null && (flow.refused || flow.full)) dead = true; return !dead ? null : flow != null && flow.full ? "There is not enough free space on the phone to load the films" : "The films cannot be loaded: the server does not give them"; }
    boolean trouble() { return flow != null && flow.trouble > 3; }
    /** the player may be waiting for bytes; it is let go before it is closed */
    void rest() { if (flow != null) flow.rest(); }
    void close() { if (flow != null) flow.close(); flow = null; }
    String title(int k) { return info[k] == null ? "Scene " + (k + 1) : info[k].optString("title"); }
    /** the next scene with a film, going d = 1 or -1; -1 when there is none */
    int next(int k, int d) { int at = 0; while (at < N - 1 && order[at] != k) at++; for (int i = 1; i <= N; i++) { int n = order[((at + d * i) % N + N) % N]; if (has(n)) return n; } return -1; }
    /** all scenes there are, in the order in which they are shown */
    int[] all() { int[] a = new int[N]; int n = 0; for (int i = 0; i < N; i++) if (info[order[i]] != null || has(order[i])) a[n++] = order[i]; return java.util.Arrays.copyOf(a, n); }
    int length(int k) { return info[k] == null ? 0 : info[k].optInt("sec"); }
    static int kind(int k) { return k == 14 || k == 16 || k >= 2 && k < 6 ? 0 : k == 6 || k == 15 || k == 17 ? 1 : 2; }
    /** the next scene of a kind (0 ocean, 1 mountain, 2 space); coming from another kind, the first one after the last of the ocean or mountain */
    int of(int kind, int k) {
        if (kind(k) != kind) { int first = -1; for (int i = kind == 2 ? 3 : 0; i < N; i++) if (kind(order[i]) == kind && has(order[i])) { first = order[i]; break; } if (first >= 0 || kind != 2) return first; }
        int n = k; for (int i = 0; i < N; i++) { n = next(n, 1); if (n < 0 || kind(n) == kind) return n; }
        return -1;
    }

    void open(int k, MediaPlayer m) throws Exception {
        if (!kept(k) && far(k)) { Flow.Reel r = reel(k); flow.play(r); m.setDataSource(new Source(r)); }
        else if (got[k] != null) try (java.io.FileInputStream f = new java.io.FileInputStream(got[k])) { m.setDataSource(f.getFD()); }
        else if (in[k]) try (AssetFileDescriptor f = c.getAssets().openFd(name(k))) { m.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength()); }
        else m.setDataSource(c, Uri.parse(out[k]));
    }

    /** a film the user has chosen: the number in its name says which scene it is. false = not one of ours */
    boolean add(Uri u) {
        ContentResolver r = c.getContentResolver();
        String n = null;
        try (Cursor q = r.query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) { if (q != null && q.moveToFirst()) n = q.getString(0); } catch (Exception e) { }
        if (n == null) n = u.getLastPathSegment();
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("skywalk-(\\d\\d)").matcher(n == null ? "" : n.toLowerCase(java.util.Locale.ROOT));
        if (!m.find()) return false;
        int k = Integer.parseInt(m.group(1)) - 1;
        if (k < 0 || k >= N) return false;
        try { r.takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception e) { }
        out[k] = u.toString();
        p.edit().putString("f" + k, out[k]).apply();
        return true;
    }

    /** a chosen film that was deleted or moved */
    void lost(int k) { if (got[k] != null) return; if (!in[k]) { out[k] = null; p.edit().remove("f" + k).apply(); } }
}
