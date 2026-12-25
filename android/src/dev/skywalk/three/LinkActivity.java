package dev.skywalk.three;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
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
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;

/** The computer draws and sends the picture; this phone shows it and sends back where the head is. Nothing is drawn in 3D here. */
public class LinkActivity extends Activity implements Server.Pages {
    private static final String HOST = "app.skywalk3d.local";
    private WebView web;
    private Server server;
    private Link link;
    private WifiManager.WifiLock wifi;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setBackgroundColor(Color.BLACK);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams w = getWindow().getAttributes();
            w.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(w);
        }
        WifiManager m = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        // keeps the radio awake between pictures: less delay
        if (m != null) wifi = m.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "skywalk");
        link = new Link(this, (SensorManager) getSystemService(Context.SENSOR_SERVICE));
        show();
    }

    private void show() {
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(link, "Link");
        web.setWebViewClient(new Client(this));
        setContentView(web);
        web.requestFocus();
    }

    private void load() { web.loadUrl("https://" + HOST + "/phone.html"); }

    @Override
    public InputStream open(String name) throws IOException { return getAssets().open(name); }

    private void bright(boolean on) {
        WindowManager.LayoutParams w = getWindow().getAttributes();
        w.preferredRefreshRate = on ? 60f : 0f; // as many as the computer sends
        w.screenBrightness = on ? .8f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
        getWindow().setAttributes(w);
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) immersive(); }

    @Override
    protected void onResume() {
        super.onResume();
        for (int p = 8080; server == null && p < 8090; p++) try { server = new Server(this, p); } catch (IOException e) { }
        link.server = server;
        if (web != null) { web.onResume(); load(); }
        link.start();
        if (wifi != null) wifi.acquire();
        immersive();
    }

    @Override
    protected void onPause() {
        link.stop();
        if (wifi != null && wifi.isHeld()) wifi.release();
        if (server != null) server.close();
        link.server = server = null;
        if (web != null) { web.loadUrl("about:blank"); web.onPause(); }
        super.onPause();
    }

    /** Long side of the screen in millimetres, or 0 if the phone reports nonsense. */
    private int screenWidthMm() {
        DisplayMetrics m = new DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(m);
        float dpi = (m.xdpi + m.ydpi) / 2f;
        if (dpi < 150 || dpi > 700) return 0;
        return Math.round(Math.max(m.widthPixels, m.heightPixels) / dpi * 25.4f);
    }

    /** What the page may ask of the app, and the fused gyroscope + gravity orientation at full precision. */
    private static class Link implements SensorEventListener, Runnable {
        final LinkActivity a;
        final SensorManager sm;
        final Sensor s;
        final float[] q = new float[4];
        volatile Server server;
        volatile String pose = "";
        volatile boolean lit;

        Link(LinkActivity a, SensorManager sm) { this.a = a; this.sm = sm; s = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR); }
        void start() { if (s != null) sm.registerListener(this, s, 5000); }
        void stop() { if (s != null) sm.unregisterListener(this); }

        @JavascriptInterface
        public String q() { return pose; }
        @JavascriptInterface
        public int mm() { return a.screenWidthMm(); }
        @JavascriptInterface
        public void info(String i) { Server v = server; if (v != null) v.info(i); }
        @JavascriptInterface
        public String take() { Server v = server; return v == null ? "" : v.take(); }
        @JavascriptInterface
        public void answer(String t) { Server v = server; if (v != null) v.answer(t); }
        @JavascriptInterface
        public void on(boolean b) { lit = b; a.runOnUiThread(this); }
        @Override
        public void run() { a.bright(lit); }

        /** Where the computer finds this phone: Wi-Fi, its own hotspot, or a USB cable with tethering switched on. */
        @JavascriptInterface
        public String address() {
            Server v = server;
            StringBuilder o = new StringBuilder();
            if (v != null) try {
                for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                    String k = n.getName();
                    if (!n.isUp() || n.isLoopback() || k.startsWith("rmnet") || k.startsWith("tun") || k.startsWith("ccmni") || k.startsWith("dummy")) continue;
                    for (InetAddress i : Collections.list(n.getInetAddresses())) if (i instanceof Inet4Address && i.isSiteLocalAddress()) o.append(o.length() > 0 ? " " : "").append(i.getHostAddress()).append(":").append(v.port());
                }
            } catch (Exception e) { }
            return o.toString();
        }

        @Override
        public void onSensorChanged(SensorEvent e) {
            SensorManager.getQuaternionFromVector(q, e.values); // w, x, y, z
            pose = q[1] + "," + q[2] + "," + q[3] + "," + q[0];
        }
        @Override
        public void onAccuracyChanged(Sensor x, int n) { }
    }

    // Static nested classes with an explicit activity reference (the SDK's dex compiler rejects inner classes built by newer javac).
    private static class Client extends WebViewClient {
        final LinkActivity a;
        Client(LinkActivity a) { this.a = a; }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            try {
                if ("/phone.html".equals(u.getPath())) return new WebResourceResponse("text/html", "utf-8", a.getAssets().open("phone.html"));
            } catch (IOException e) { }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null);
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (a.web != v) return true;
            ((ViewGroup) v.getParent()).removeView(v);
            v.destroy();
            a.show();
            a.load();
            return true;
        }
    }
}
