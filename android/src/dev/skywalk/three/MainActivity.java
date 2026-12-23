package dev.skywalk.three;

import android.app.Activity;
import android.app.AlertDialog;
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
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;

/** Fullscreen, always-on shell around the bundled Skywalk 3D page. */
public class MainActivity extends Activity {
    // The page is served from the APK under an https origin so the browser engine treats it as a secure context.
    private static final String HOST = "skywalk.app";
    private static boolean lost; // the page's process was killed for memory: start again, lighter
    private WebView web;
    private Head head;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        WindowManager.LayoutParams w = getWindow().getAttributes();
        // an even 60 Hz: smoother than an uneven 120 and cooler inside a closed headset
        w.preferredRefreshRate = 60f;
        // bright enough for the lenses, dim enough that space stays black on an LCD
        w.screenBrightness = .8f;
        getWindow().setAttributes(w);
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && pm.isSustainedPerformanceModeSupported()) getWindow().setSustainedPerformanceMode(true);
        head = new Head((SensorManager) getSystemService(Context.SENSOR_SERVICE));
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        if (head.available()) web.addJavascriptInterface(head, "Sky");
        web.setWebViewClient(new Client(this));
        setContentView(web);
        web.requestFocus();
        if (state == null || lost) web.loadUrl("https://" + HOST + "/index.html?mm=" + screenWidthMm() + (lost ? "&lost=1" : ""));
        else web.restoreState(state);
        lost = false;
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
        final MainActivity a;
        Client(MainActivity a) { this.a = a; }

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
            lost = true;
            ((ViewGroup) v.getParent()).removeView(v);
            v.destroy();
            a.recreate();
            return true;
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            if (url != null && url.contains("index.html"))
                v.evaluateJavascript("(function(){var g=document.createElement('canvas').getContext('webgl2');if(!g)return false;"
                        + "var k=!!g.getExtension('EXT_color_buffer_float'),x=g.getExtension('WEBGL_lose_context');if(x)x.loseContext();return k})()",
                        (ValueCallback<String>) new GpuCheck(a));
        }
    }

    @SuppressWarnings("rawtypes")
    private static class GpuCheck implements ValueCallback {
        final MainActivity a;
        GpuCheck(MainActivity a) { this.a = a; }

        @Override
        public void onReceiveValue(Object ok) {
            if ("true".equals(ok)) return;
            new AlertDialog.Builder(a)
                    .setTitle("WebGL 2 not available")
                    .setMessage("This phone's Android System WebView does not offer WebGL 2 with floating-point render targets. "
                            + "Update \"Android System WebView\" and Chrome in the Play Store, then reopen the app.")
                    .setPositiveButton("OK", null).show();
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
        if (web != null) web.onResume();
        head.start();
        immersive();
    }

    @Override
    protected void onPause() {
        head.stop();
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }
}
