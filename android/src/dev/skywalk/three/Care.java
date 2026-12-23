package dev.skywalk.three;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.List;

/**
 * Remembers how the 3D view is doing. A failing graphics driver takes the whole process with it, so the view notes what it is about to do in a
 * small file ("mark"), and whoever finds that note after a crash knows what went wrong: leave that part out, or start lighter.
 * Everything stays on the phone.
 */
class Care {
    static final int CLASSIC = 3; // 0 = everything, 1 = careful, 2 = light and without the dives, 3 = the older space-only version
    private final Context c;
    private final File dir;

    Care(Context c) { this.c = c; dir = c.getFilesDir(); }

    synchronized String get(String name, String or) {
        try (FileInputStream f = new FileInputStream(new File(dir, name))) { return new String(all(f), "UTF-8"); } catch (Exception e) { return or; }
    }
    synchronized void put(String name, String v) {
        File t = new File(dir, name + ".new");
        try (FileOutputStream f = new FileOutputStream(t)) { f.write(v.getBytes("UTF-8")); } catch (Exception e) { return; }
        t.renameTo(new File(dir, name));
    }
    void drop(String name) { new File(dir, name).delete(); }
    boolean has(String name) { return new File(dir, name).exists(); }
    boolean marked() { return has("mark"); }
    int level() { try { return Integer.parseInt(get("level", "1")); } catch (Exception e) { return 1; } }

    void reset(int level) { put("level", "" + level); drop("skip"); drop("mark"); drop("log"); }

    /** Marks: "c:name" compiling, "d:name" first drawing, "b:name" baking a texture, "s:k" preparing dive k, "r:i" running at stop i. */
    void learn(String why) {
        String m = get("mark", "?"), skip = get("skip", ""), p = m.length() > 2 && m.charAt(1) == ':' ? m.substring(0, 1) : "";
        int l = level(), was = l;
        boolean part = p.equals("c") || p.equals("d") || p.equals("s") || (p.equals("b") && l >= 2);
        if (l >= CLASSIC) l = CLASSIC + 1;
        else if (part) {
            String n = (p.equals("s") ? "s" : "") + m.substring(2);
            if (n.equals("final") || skip.split(",").length > 6 || ("," + skip + ",").contains("," + n + ",")) l++;
            else put("skip", skip.isEmpty() ? n : skip + "," + n);
        } else l++;
        put("level", "" + l);
        put("log", get("log", "") + "[" + was + "] " + m + " \u2013 " + why + "\n");
        drop("mark");
    }

    /** The system's own record of how the view's process ended (Android 11 and later); null = no crash on record since the last note. */
    String exit() {
        if (Build.VERSION.SDK_INT < 30) return "closed unexpectedly";
        try {
            long since = new File(dir, "mark").lastModified() - 2000;
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            List<ApplicationExitInfo> list = am.getHistoricalProcessExitReasons(null, 0, 8);
            for (ApplicationExitInfo e : list) {
                if (e.getTimestamp() < since || !e.getProcessName().endsWith(":view")) continue;
                int r = e.getReason();
                if (r == ApplicationExitInfo.REASON_USER_REQUESTED || r == ApplicationExitInfo.REASON_USER_STOPPED) return null;
                String[] names = { "unknown", "closed itself", "killed by signal", "out of memory", "app error", "graphics or system library crash", "not responding", "start failure" };
                String s = (r < names.length ? names[r] : "reason " + r) + " " + e.getStatus() + ", " + e.getRss() / 1024 + " MB";
                if (r != ApplicationExitInfo.REASON_CRASH_NATIVE && e.getDescription() != null) s += ", " + e.getDescription();
                return s;
            }
        } catch (Exception e) { return "closed unexpectedly (" + e + ")"; }
        return null;
    }

    /** Where the last crashes inside system libraries happened (Android 12 and later). The record takes a few seconds to appear, so this is asked for late. */
    String traces() {
        StringBuilder o = new StringBuilder();
        if (Build.VERSION.SDK_INT >= 31) try {
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            int n = 0;
            for (ApplicationExitInfo e : am.getHistoricalProcessExitReasons(null, 0, 8)) {
                if (e.getReason() != ApplicationExitInfo.REASON_CRASH_NATIVE || n > 2) continue;
                try (InputStream i = e.getTraceInputStream()) { if (i != null) { o.append(++n).append(") ").append(new Tomb(all(i)).text()).append("\n"); } } catch (Exception x) { }
            }
        } catch (Exception e) { }
        return o.toString();
    }

    static String engine() {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        return (p == null ? "no WebView" : p.packageName + " " + p.versionName) + ", Android " + Build.VERSION.RELEASE + ", " + Build.MODEL;
    }

    static byte[] all(InputStream i) throws java.io.IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    /** Reads the few fields of a crash record (protobuf, system/core/debuggerd/proto/tombstone.proto) that say which library failed. */
    private static class Tomb {
        final byte[] b;
        int at;
        long val;
        Tomb(byte[] b) { this.b = b; }

        long num() { long v = 0; for (int s = 0; s < 64; s += 7) { byte x = b[at++]; v |= (long) (x & 127) << s; if (x >= 0) break; } return v; }
        /** Steps to the next field before end; returns its number. For nested ones val is the length and at the start. */
        int next(int end) {
            if (at >= end) return 0;
            int t = (int) num();
            val = 0;
            if ((t & 7) == 0) val = num(); else if ((t & 7) == 2) val = num(); else if ((t & 7) == 1) at += 8; else if ((t & 7) == 5) at += 4; else return 0;
            return (t & 7) == 2 ? (t >> 3) : -(t >> 3) - 1000;
        }
        String str() { return new String(b, at, (int) val); }

        String text() {
            StringBuilder o = new StringBuilder();
            long tid = 0;
            for (int f; (f = next(b.length)) != 0; ) { if (f == -1006) tid = val; if (f > 0) at += val; }
            at = 0;
            for (int f; (f = next(b.length)) != 0; ) {
                int e = at + (f > 0 ? (int) val : 0);
                if (f == 14) o.append(str()).append("; ");
                if (f == 16) thread(e, tid, o);
                if (f > 0) at = e;
            }
            return o.length() > 420 ? o.substring(0, 420) : o.toString();
        }
        void thread(int end, long tid, StringBuilder o) { // a map entry: 1 = thread id, 2 = thread
            long id = 0;
            for (int f; (f = next(end)) != 0; ) {
                int e = at + (f > 0 ? (int) val : 0);
                if (f == -1001) id = val;
                if (f == 2 && id == tid) {
                    int n = 0;
                    for (int g; (g = next(e)) != 0; ) {
                        int h = at + (g > 0 ? (int) val : 0);
                        if (g == 2) o.append("thread ").append(str()).append(": ");
                        if (g == 4 && n++ < 7) frame(h, o);
                        if (g > 0) at = h;
                    }
                }
                if (f > 0) at = e;
            }
        }
        void frame(int end, StringBuilder o) { // 4 = function, 6 = file
            String fn = "", file = "";
            for (int f; (f = next(end)) != 0; ) { if (f == 4) fn = str(); if (f == 6) file = str(); if (f > 0) at += val; }
            o.append(file.substring(file.lastIndexOf('/') + 1));
            if (!fn.isEmpty()) o.append(" ").append(fn.length() > 34 ? fn.substring(0, 34) : fn);
            o.append(" < ");
        }
    }
}
