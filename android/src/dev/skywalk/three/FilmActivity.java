package dev.skywalk.three;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioManager;
import android.opengl.GLSurfaceView;
import android.os.Build;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.View;
import android.view.WindowManager;
import android.speech.tts.TextToSpeech;
import java.util.Locale;

/** Shows the films in the headset. */
public class FilmActivity extends Activity implements SensorEventListener, TextToSpeech.OnInitListener, Runnable {
    private GLSurfaceView view;
    private Show show;
    private Films films;
    private SensorManager sm;
    private final float[] q = new float[9], g = new float[3];
    private final Eye eye = new Eye();
    private boolean flip, know;
    private long seen, touched;
    private TextToSpeech voice;
    private boolean talks;
    private volatile String word = "";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setBackgroundColor(Color.BLACK);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        WindowManager.LayoutParams w = getWindow().getAttributes();
        w.preferredRefreshRate = 60f; // every picture of the film is shown exactly twice
        w.screenBrightness = .8f;
        if (Build.VERSION.SDK_INT >= 28) w.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        getWindow().setAttributes(w);
        sm = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        show = new Show(this, films = new Films(this, getIntent().getBooleanExtra("net", false)), getSharedPreferences("film", 0), screenMm(), getIntent().getBooleanExtra("hall", false));
        view = new GLSurfaceView(this);
        view.setEGLContextClientVersion(2);
        view.setEGLConfigChooser(8, 8, 8, 0, 0, 0);
        view.setPreserveEGLContextOnPause(false);
        view.setRenderer(show);
        setContentView(view);
        // the phone's own voice reads the fitting aloud; without one the words are only shown
        try {
            voice = new TextToSpeech(this, this);
        } catch (RuntimeException e) { voice = null; }
    }

    /** the phone's voice is ready, or there is none */
    @Override
    public void onInit(int s) {
        if (s != TextToSpeech.SUCCESS || voice == null) return;
        try { talks = voice.setLanguage(Locale.US) >= TextToSpeech.LANG_AVAILABLE; voice.setSpeechRate(.92f); } catch (RuntimeException e) { talks = false; }
        if (!word.isEmpty()) run();
    }

    /** reads aloud, whatever was being said before stops; "" = silence */
    void speak(String s) { word = s; runOnUiThread(this); }
    @Override
    public void run() {
        String s = word;
        if (voice == null || !talks) return;
        try { if (s.isEmpty()) voice.stop(); else voice.speak(s, TextToSpeech.QUEUE_FLUSH, null, "fit"); } catch (RuntimeException e) { talks = false; }
    }

    @Override
    protected void onDestroy() {
        if (voice != null) { try { voice.shutdown(); } catch (RuntimeException e) { } voice = null; }
        show.close();
        films.close();
        super.onDestroy();
    }

    /** Long side of the screen in millimetres; the Poco X3's when the phone reports nonsense. */
    private float screenMm() {
        DisplayMetrics m = new DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(m);
        float d = (m.xdpi + m.ydpi) / 2f;
        return d < 150 || d > 700 ? 155 : Math.max(m.widthPixels, m.heightPixels) / d * 25.4f;
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (e.sensor.getType() == Sensor.TYPE_GYROSCOPE) { synchronized (eye) { g[0] = e.values[0]; g[1] = e.values[1]; g[2] = e.values[2]; } return; }
        synchronized (eye) { SensorManager.getRotationMatrixFromVector(q, e.values); know = true; }
    }
    @Override
    public void onAccuracyChanged(Sensor s, int a) { }

    /** Called for every picture: the newest view, a little ahead of time because the picture takes that long to reach the screen. */
    void look(Eye to) {
        long t = System.nanoTime();
        if (t - seen > 500000000L) { seen = t; flip = getWindowManager().getDefaultDisplay().getRotation() == Surface.ROTATION_270; }
        synchronized (eye) { if (know) to.set(q, g, .035f, flip); }
    }

    @Override
    public boolean onKeyDown(int k, KeyEvent e) {
        int a = k == KeyEvent.KEYCODE_DPAD_LEFT || k == KeyEvent.KEYCODE_MEDIA_PREVIOUS || k == KeyEvent.KEYCODE_BUTTON_X ? Show.BACK
                : k == KeyEvent.KEYCODE_DPAD_RIGHT || k == KeyEvent.KEYCODE_MEDIA_NEXT || k == KeyEvent.KEYCODE_BUTTON_B ? Show.NEXT
                : k == KeyEvent.KEYCODE_BUTTON_A || k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_ENTER || k == KeyEvent.KEYCODE_SPACE || k == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || k == KeyEvent.KEYCODE_HEADSETHOOK ? Show.HOLD
                : k == KeyEvent.KEYCODE_BUTTON_Y || k == KeyEvent.KEYCODE_DPAD_UP ? Show.CENTRE : k == KeyEvent.KEYCODE_BUTTON_L1 ? Show.CLOSER : k == KeyEvent.KEYCODE_BUTTON_R1 ? Show.APART : -1;
        if (a < 0) return super.onKeyDown(k, e);
        if (e.getRepeatCount() == 0) show.ask(a);
        return true;
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (show.hall) { // one touch may happen while the phone is put into the headset; two in a row are meant: back to the first page
            if (e.getAction() == MotionEvent.ACTION_UP) { if (e.getEventTime() - touched < 450) finish(); touched = e.getEventTime(); }
            return true;
        }
        if (e.getAction() == MotionEvent.ACTION_UP) { int w = view.getWidth(); show.ask(e.getX() < w * .25f ? Show.BACK : e.getX() > w * .75f ? Show.NEXT : Show.HOLD); }
        return true;
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    protected void onResume() {
        super.onResume();
        Sensor r = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR), y = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        if (r != null) sm.registerListener(this, r, 5000);
        if (y != null) sm.registerListener(this, y, 5000);
        view.onResume();
    }

    @Override
    protected void onPause() {
        if (sm != null) sm.unregisterListener(this);
        speak("");
        view.onPause(); // the drawing thread has stopped after this
        show.rest();
        super.onPause();
    }
}
