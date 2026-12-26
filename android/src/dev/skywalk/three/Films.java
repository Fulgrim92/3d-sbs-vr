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
    static final int N = 40; // room for more; 0 .. 13 as numbered from the start, 14 = the wave, 15 = the descent on skis, 16 = the salmon run
    final JSONObject[] info = new JSONObject[N];
    private final int[] order = new int[N]; // the order in which they are shown: that of films.json
    private final boolean[] in = new boolean[N];
    private final String[] out = new String[N];
    private final java.io.File[] got = new java.io.File[N]; // fetched by the app itself
    boolean older; // the last list is from the time before the films that show everything around
    private final Context c;
    private final SharedPreferences p;

    Films(Context c) {
        this.c = c;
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
        older = !list.exists() || m == 0 || info[order[0]].optInt("view") != 360;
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
    boolean has(int k) { return got[k] != null || in[k] || out[k] != null; }
    int count() { int n = 0; for (int k = 0; k < N; k++) if (has(k)) n++; return n; }
    String title(int k) { return info[k] == null ? "Scene " + (k + 1) : info[k].optString("title"); }
    /** the next scene with a film, going d = 1 or -1; -1 when there is none */
    int next(int k, int d) { int at = 0; while (at < N - 1 && order[at] != k) at++; for (int i = 1; i <= N; i++) { int n = order[((at + d * i) % N + N) % N]; if (has(n)) return n; } return -1; }
    private static int kind(int k) { return k == 14 || k == 16 || k >= 2 && k < 6 ? 0 : k == 6 || k == 15 ? 1 : 2; }
    /** the next scene of a kind (0 ocean, 1 mountain, 2 space); coming from another kind, the first one after the last of the ocean or mountain */
    int of(int kind, int k) {
        if (kind(k) != kind) { int first = -1; for (int i = kind == 2 ? 2 : 0; i < N; i++) if (kind(order[i]) == kind && has(order[i])) { first = order[i]; break; } if (first >= 0 || kind != 2) return first; }
        int n = k; for (int i = 0; i < N; i++) { n = next(n, 1); if (n < 0 || kind(n) == kind) return n; }
        return -1;
    }

    void open(int k, MediaPlayer m) throws IOException {
        if (got[k] != null) try (java.io.FileInputStream f = new java.io.FileInputStream(got[k])) { m.setDataSource(f.getFD()); }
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
