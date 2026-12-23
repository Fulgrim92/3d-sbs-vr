package dev.skywalk.three;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Stands behind the 3D view, which runs in its own process. When that process dies this one comes back to the front, finds out why, and starts it again.
 * The view is a separate task as well: Android closes whatever lies below a crashed activity in the same task.
 */
public class MainActivity extends Activity implements Runnable, View.OnClickListener {
    private Care care;
    private boolean started, front;
    private final Handler later = new Handler();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setBackgroundColor(Color.BLACK);
        care = new Care(this);
        started = state != null && state.getBoolean("started");
        if (!care.get("version", "").equals(VERSION)) { care.reset(1); care.put("version", VERSION); } // a new version gets a new chance
    }
    private static final String VERSION = "8";

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); out.putBoolean("started", started); }

    @Override
    protected void onResume() {
        super.onResume();
        front = true;
        // the system writes its record of a crash a moment after the crash itself
        if (care.marked()) later.postDelayed(this, 1500);
        else if (!started || !care.has("closed")) open(false); // the view may still be there, behind another app: this brings it back
        else if (care.get("log", "").equals(care.get("seen", ""))) finish();
        else report();
    }

    @Override
    protected void onPause() { front = false; later.removeCallbacks(this); super.onPause(); }

    @Override
    public void run() {
        String why = care.exit();
        if (why != null || started) care.learn(why == null ? "closed without a record" : why); else care.drop("mark");
        if (care.level() > Care.CLASSIC) report(); else if (front) open(why != null || started);
    }

    private void open(boolean again) {
        started = true;
        startActivity(new Intent(this, ViewActivity.class).putExtra("again", again).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION));
    }

    private void report() {
        String[] l = { "full", "careful", "light, no dives", "space-only version", "nothing worked" };
        LinearLayout v = new LinearLayout(this);
        v.setOrientation(LinearLayout.VERTICAL);
        v.setPadding(48, 24, 48, 24);
        TextView t = new TextView(this);
        t.setTextColor(0xffd8e4ff);
        t.setTextSize(13);
        t.setTextIsSelectable(true);
        t.setText("Skywalk had to restart its graphics. A screenshot of this page shows what went wrong.\n\nNow: " + l[Math.max(0, Math.min(4, care.level()))]
                + "   Left out: " + care.get("skip", "nothing") + "\n" + Care.engine() + "\n\n" + care.get("log", "") + "\n" + care.traces());
        LinearLayout b = new LinearLayout(this);
        String[] n = { "Continue", "Start over", "Space-only version", "Close" };
        for (int i = 0; i < n.length; i++) {
            Button k = new Button(this);
            k.setText(n[i]);
            k.setId(i + 1);
            k.setOnClickListener(this);
            b.addView(k);
        }
        b.setGravity(Gravity.CENTER);
        v.addView(b);
        v.addView(t);
        ScrollView s = new ScrollView(this);
        s.addView(v);
        setContentView(s);
    }

    @Override
    public void onClick(View v) {
        int i = v.getId();
        care.put("seen", care.get("log", "")); // shown once for every new crash
        if (i == 4) { finish(); return; }
        if (i == 2 || (i == 1 && care.level() > Care.CLASSIC)) { care.reset(1); care.drop("seen"); }
        if (i == 3) care.put("level", "" + Care.CLASSIC);
        open(false);
    }
}
