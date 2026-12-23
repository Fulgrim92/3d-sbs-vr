package dev.skywalk.three;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.util.DisplayMetrics;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;

/** Fullscreen, always-on shell around the bundled Skywalk 3D page. Runs in a process of its own (see MainActivity). */
public class ViewActivity extends Activity {
    // The page is served from the APK under an https origin so the browser engine treats it as a secure context.
    private static final String HOST = "skywalk.app";
    private Care care;
    private volatile boolean live;
    private volatile String mark = "?:start";
    private WebView web;
    private Head head;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        care = new Care(this);
        live = true;
        care.drop("closed");
        note(mark);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        WindowManager.LayoutParams w = getWindow().getAttributes();
        boolean calm = care.level() > 0;
        // an even 60 Hz: smoother than an uneven 120 and cooler inside a closed headset
        w.preferredRefreshRate = 60f;
        // bright enough for the lenses, dim enough that space stays black on an LCD
        w.screenBrightness = .8f;
        getWindow().setAttributes(w);
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (!calm && pm != null && pm.isSustainedPerformanceModeSupported()) getWindow().setSustainedPerformanceMode(true);
        head = new Head((SensorManager) getSystemService(Context.SENSOR_SERVICE));
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        if (head.available()) web.addJavascriptInterface(head, "Sky");
        web.addJavascriptInterface(new App(this), "App");
        web.setWebViewClient(new Client(this));
        setContentView(web);
        web.requestFocus();
        load();
    }

    /** Opens the page from the app's side: unlike a reload by the page itself, this lifts the browser's block on WebGL after a graphics reset. */
    private void load() {
        if (web == null) return;
        int l = care.level();
        String at = care.get("stop", ""), log = care.get("log", "");
        String u = "https://" + HOST + (l >= Care.CLASSIC ? "/classic.html" : "/index.html") + "?mm=" + screenWidthMm() + "&lost=" + (l == 2 ? 3 : l) + "&skip=" + Uri.encode(care.get("skip", ""));
        if (!log.isEmpty() && getIntent().getBooleanExtra("again", false)) u += "&again=1&at=" + Uri.encode(at);
        web.loadUrl(u);
    }

    /** What the view is about to do, kept in a file so that it outlives a crash of this process. */
    private void note(String m) {
        mark = m;
        if (live) care.put("mark", m);
        if (m.startsWith("r:")) care.put("stop", m.substring(2));
    }

    /** What the page may ask of the app. */
    private static class App implements Runnable {
        final ViewActivity a;
        App(ViewActivity a) { this.a = a; }
        /** The graphics were reset but the app is still alive: learn from it and load the page afresh. */
        @JavascriptInterface
        public void again(String why) {
            if (!a.live) { a.runOnUiThread(this); return; } // it happened behind another app or with the screen off: nobody's fault
            a.care.put("mark", a.mark); a.care.learn(why); a.note("?:start"); a.runOnUiThread(this);
        }
        /** Opens the page anew without holding anything against it. */
        @JavascriptInterface
        public void reload() { a.runOnUiThread(this); }
        @JavascriptInterface
        public void mark(String m) { a.note(m); }
        @JavascriptInterface
        public String view() { return Care.engine(); }
        @Override
        public void run() { a.getIntent().putExtra("again", true); if (a.care.level() > Care.CLASSIC) a.finish(); else a.load(); }
    }

    /** Long side of the screen in millimetres, or 0 if the phone reports nonsense. */
    private int screenWidthMm() {
        DisplayMetrics m = new DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(m);
        float dpi = (m.xdpi + m.ydpi) / 2f;
        if (dpi < 150 || dpi > 700) return 0;
        return Math.round(Math.max(m.widthPixels, m.heightPixels) / dpi * 25.4f);
    }

    /** Fused gyroscope + gravity orientation at full precision; the page reads the newest value once per frame. */
    private static class Head implements SensorEventListener {
        private final SensorManager sm;
        private final Sensor s;
        private volatile String pose = "";
        private final float[] q = new float[4];
        Head(SensorManager sm) {
            this.sm = sm;
            this.s = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
        }
        boolean available() { return s != null; }
        void start() { if (s != null) sm.registerListener(this, s, SensorManager.SENSOR_DELAY_GAME); }
        void stop() { if (s != null) sm.unregisterListener(this); }

        @JavascriptInterface
        public String q() { return pose; }

        @Override
        public void onSensorChanged(SensorEvent e) {
            SensorManager.getQuaternionFromVector(q, e.values); // w, x, y, z
            pose = q[1] + "," + q[2] + "," + q[3] + "," + q[0];
        }

        @Override
        public void onAccuracyChanged(Sensor x, int a) { }
    }

    // Static nested classes with an explicit activity reference (the SDK's dex compiler rejects inner classes built by newer javac).
    private static class Client extends WebViewClient {
        final ViewActivity a;
        Client(ViewActivity a) { this.a = a; }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getPath() == null || u.getPath().length() < 2 ? "index.html" : u.getPath().substring(1);
            String mime = p.endsWith(".html") ? "text/html" : p.endsWith(".png") ? "image/png"
                    : p.endsWith(".js") ? "text/javascript" : "application/json";
            try {
                return new WebResourceResponse(mime, p.endsWith(".png") ? null : "utf-8", a.getAssets().open(p));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null);
            }
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (a.web != v) return true;
            a.web = null;
            a.care.put("mark", a.mark);
            a.care.learn(d.didCrash() ? "page crashed" : "page out of memory");
            a.getIntent().putExtra("again", true);
            ((ViewGroup) v.getParent()).removeView(v);
            v.destroy();
            if (a.care.level() > Care.CLASSIC) a.finish(); else a.recreate();
            return true;
        }
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }

    @Override
    protected void onResume() {
        super.onResume();
        live = true;
        note(mark);
        if (web != null) web.onResume();
        head.start();
        immersive();
    }

    @Override
    protected void onPause() {
        live = false;
        care.drop("mark"); // left on purpose: whatever happens from here on is no crash
        if (isFinishing()) care.put("closed", "1");
        head.stop();
        if (web != null) web.onPause();
        super.onPause();
    }
}
