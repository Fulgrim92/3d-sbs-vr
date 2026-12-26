package dev.skywalk.three;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

/** The first page: play the film, fetch or add films, or let a computer draw. */
public class MainActivity extends Activity implements View.OnClickListener, Runnable {
    private TextView note;
    private Films films;
    private ProgressBar bar;
    private boolean here, sure;
    private String known;
    private static Fetch fetch; // goes on while a film is watched

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout v = new LinearLayout(this);
        v.setOrientation(LinearLayout.VERTICAL);
        v.setGravity(Gravity.CENTER);
        v.setBackgroundColor(Color.BLACK);
        v.setPadding(48, 16, 48, 16);
        TextView t = new TextView(this);
        t.setText("Skywalk 3D");
        t.setTextSize(28);
        t.setTextColor(0xffffffff);
        t.setGravity(Gravity.CENTER);
        v.addView(t);
        note = new TextView(this);
        note.setTextSize(14);
        note.setTextColor(0xffaebbd6);
        note.setGravity(Gravity.CENTER);
        note.setPadding(0, 12, 0, 20);
        v.addView(note);
        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(1000);
        v.addView(bar, new LinearLayout.LayoutParams(600, 24));
        LinearLayout b = new LinearLayout(this);
        b.setGravity(Gravity.CENTER);
        String[] n = { "Start", "Get the films", "Fit to my eyes", "Add films", "Draw on a computer" };
        int[] id = { 1, 5, 4, 2, 3 };
        for (int i = 0; i < n.length; i++) {
            Button k = new Button(this);
            k.setText(n[i]);
            k.setAllCaps(false);
            k.setTextSize(i == 0 ? 20 : 14);
            k.setId(id[i]);
            k.setOnClickListener(this);
            b.addView(k);
        }
        v.addView(b);
        setContentView(v);
        ((Button) findViewById(1)).requestFocus();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (fetch == null) fetch = new Fetch(Fetch.HOME, Films.dir(this), Films.list(this));
        here = true; known = null;
        run();
    }
    @Override
    protected void onPause() { super.onPause(); here = false; note.removeCallbacks(this); }

    /** twice a second: how far the films are */
    @Override
    public void run() {
        if (!here) return;
        String now = fetch.state + " " + fetch.scene;
        if (!now.equals(known)) { known = now; films = new Films(this); if (fetch.busy()) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }
        int n = films.count();
        String err = getSharedPreferences("film", 0).getString("error", ""), t;
        String mb = String.format(java.util.Locale.ROOT, "%.2f of %.2f GB", fetch.done / 1e9, fetch.total / 1e9);
        switch (fetch.state) {
            case Fetch.LOOKS: t = "Looking for the films \u2026"; break;
            case Fetch.LOADS: t = mb + " \u00B7 " + films.title(fetch.scene) + "\nKeep this page open. " + (n > 0 ? "Scenes that are ready can be watched already." : ""); break;
            case Fetch.WAITS: t = "The connection was lost. It goes on by itself \u2026 " + (fetch.total > 0 ? mb : ""); break;
            case Fetch.FULL: t = String.format(java.util.Locale.ROOT, "Not enough free space on the phone: %.1f GB are needed.", (fetch.total - fetch.done) / 1e9 + .1); break;
            case Fetch.REFUSED: t = "The films cannot be read: the GitHub repository must be public."; break;
            case Fetch.DONE: t = "All scenes are here."; break;
            default: t = n == 0 ? "Press \u201CGet the films\u201D once, best with Wi-Fi." : films.older ? "New films are waiting: every scene now goes all the way round you, and there are three new ones. The old films stay until then." : n + " scenes ready.";
        }
        if (n > 0 && !fetch.busy()) t += "\nPress Start, then put the phone into the headset. Menu: look down and hold still until the small bar is full.";
        if (!err.isEmpty()) t += "\nLast time: " + err;
        if (!t.contentEquals(note.getText())) note.setText(t);
        bar.setVisibility(fetch.busy() ? View.VISIBLE : View.INVISIBLE);
        bar.setProgress(fetch.total > 0 ? (int) (fetch.done * 1000 / fetch.total) : 0);
        String w = fetch.busy() ? "Stop" : n == 0 ? "Get the films" : films.older ? "Get the new films" : "Look for new films"; Button g = (Button) findViewById(5);
        if (!w.contentEquals(g.getText())) g.setText(w);
        findViewById(1).setEnabled(n > 0);
        findViewById(4).setEnabled(n > 0);
        note.postDelayed(this, 500);
    }

    private void fetch() {
        if (fetch.busy()) { fetch.stop = true; return; }
        android.net.ConnectivityManager c = (android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        if (c != null && c.isActiveNetworkMetered() && !sure) { sure = true; android.widget.Toast.makeText(this, "This is mobile data, and the films are large. Press again to load anyway.", android.widget.Toast.LENGTH_LONG).show(); return; }
        sure = false;
        fetch.state = Fetch.LOOKS; new Thread(fetch).start();
    }

    @Override
    public void onClick(View v) {
        if (v.getId() == 1 || v.getId() == 4) { android.content.SharedPreferences.Editor e = getSharedPreferences("film", 0).edit().remove("error"); if (v.getId() == 4) e.remove("fitted"); e.apply(); startActivity(new Intent(this, FilmActivity.class)); }
        if (v.getId() == 5) fetch();
        if (v.getId() == 2) startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), 1);
        if (v.getId() == 3) startActivity(new Intent(this, LinkActivity.class));
    }

    @Override
    protected void onActivityResult(int q, int r, Intent d) {
        super.onActivityResult(q, r, d);
        if (r != RESULT_OK || d == null) return;
        ClipData c = d.getClipData();
        if (c != null) for (int i = 0; i < c.getItemCount(); i++) films.add(c.getItemAt(i).getUri());
        else if (d.getData() != null) films.add(d.getData());
    }
}
