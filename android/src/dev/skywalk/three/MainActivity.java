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

/** The first page: play the film, watch from the net, keep or add films, or let a computer draw. */
public class MainActivity extends Activity implements View.OnClickListener, Runnable {
    private TextView note;
    private Films films;
    private ProgressBar bar;
    private boolean here, sure, net, wipe, linked;
    private String known;
    private static Fetch fetch, look; // goes on while a film is watched; look = only the list, once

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
        String[] n = { "Start", "Fit to my eyes", "Keep the films on the phone", "Free up space", "Add films", "Draw on a computer" };
        int[] id = { 1, 4, 5, 6, 2, 3 };
        for (int i = 0; i < n.length; i++) {
            Button k = new Button(this);
            k.setText(n[i]);
            k.setAllCaps(false);
            k.setTextSize(i == 0 ? 20 : 14);
            k.setId(id[i]);
            k.setOnClickListener(this);
            if (i == 2) { v.addView(b); b = new LinearLayout(this); b.setGravity(Gravity.CENTER); } // the rarer things stand below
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
        if (look == null || look.state == Fetch.STOPPED || look.state == Fetch.REFUSED) look();
        here = true; known = null; sure = wipe = false;
        run();
    }
    @Override
    protected void onPause() { super.onPause(); here = false; note.removeCallbacks(this); }

    private void look() { look = new Fetch(Fetch.HOME, Films.dir(this), Films.list(this)); look.only = true; look.state = Fetch.LOOKS; new Thread(look).start(); }

    /** twice a second: how far the films are */
    @Override
    public void run() {
        if (!here) return;
        android.net.NetworkInfo w0 = manager() == null ? null : manager().getActiveNetworkInfo(); net = w0 != null && w0.isConnected();
        if (net && look.state == Fetch.WAITS && !linked) { look.stop = true; look(); } // the Wi-Fi is back: not only at the next try
        linked = net;
        String now = fetch.state + " " + fetch.scene + " " + look.state + " " + net;
        if (!now.equals(known)) { known = now; films = new Films(this, net); if (fetch.busy()) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }
        int n = films.count(), miss = films.missing();
        String err = getSharedPreferences("film", 0).getString("error", ""), t;
        String mb = String.format(java.util.Locale.ROOT, "%.2f of %.2f GB", fetch.done / 1e9, fetch.total / 1e9);
        switch (fetch.state) {
            case Fetch.LOOKS: t = "Looking for the films \u2026"; break;
            case Fetch.LOADS: t = mb + " \u00B7 " + films.title(fetch.scene) + "\nKeep this page open. " + (n > 0 ? "Scenes that are ready can be watched already." : ""); break;
            case Fetch.WAITS: t = "The connection was lost. It goes on by itself \u2026 " + (fetch.total > 0 ? mb : ""); break;
            case Fetch.FULL: t = String.format(java.util.Locale.ROOT, "Not enough free space on the phone: %.1f GB are needed.", (fetch.total - fetch.done) / 1e9 + .1); break;
            case Fetch.REFUSED: t = "The films cannot be read: the GitHub repository must be public."; break;
            case Fetch.DONE: t = "All scenes are here."; break;
            default: t = n == 0 ? net ? look.state == Fetch.REFUSED ? "The films cannot be read: the GitHub repository must be public." : "Looking for the films \u2026" : "Connect the phone to Wi-Fi, then the films can be watched."
                    : miss == 0 ? "All " + n + " scenes are on the phone." : net ? n + " scenes ready. They are loaded while you watch and take up only 0.3 GB on the phone." : n + " scenes are on the phone. With Wi-Fi there are more.";
        }
        if (wipe) t = "Press again to remove the saved films from the phone. They can still be watched with Wi-Fi.";
        else if (n > 0 && !fetch.busy()) t += "\nPress Start, then put the phone into the headset. Menu: look down and hold still until the small bar is full.";
        if (!err.isEmpty()) t += "\nLast time: " + err;
        if (!t.contentEquals(note.getText())) note.setText(t);
        bar.setVisibility(fetch.busy() ? View.VISIBLE : View.INVISIBLE);
        bar.setProgress(fetch.total > 0 ? (int) (fetch.done * 1000 / fetch.total) : 0);
        String w = fetch.busy() ? "Stop saving" : miss == 0 && n > 0 ? "Look for new films" : "Keep the films on the phone"; Button g = (Button) findViewById(5);
        if (!w.contentEquals(g.getText())) g.setText(w);
        findViewById(1).setEnabled(n > 0);
        findViewById(4).setEnabled(n > 0);
        long room = Films.space(this); findViewById(6).setVisibility(room > 0 && !fetch.busy() ? View.VISIBLE : View.GONE);
        note.postDelayed(this, 500);
    }

    private android.net.ConnectivityManager manager() { return (android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE); }
    /** mobile data is only used after a second press */
    private boolean dear() {
        if (manager() == null || !manager().isActiveNetworkMetered() || sure) { sure = false; return false; }
        sure = true; android.widget.Toast.makeText(this, "This is mobile data, and the films are large. Press again to load anyway.", android.widget.Toast.LENGTH_LONG).show(); return true;
    }

    private void fetch() {
        if (fetch.busy()) { fetch.stop = true; return; }
        if (dear()) return;
        fetch.state = Fetch.LOOKS; new Thread(fetch).start();
    }

    @Override
    public void onClick(View v) {
        if (v.getId() != 6) wipe = false;
        if (v.getId() == 6) { if (wipe) { wipe = false; Films.clear(this); fetch = new Fetch(Fetch.HOME, Films.dir(this), Films.list(this)); } else wipe = true; known = null; }
        if ((v.getId() == 1 || v.getId() == 4) && !(net && films.missing() > 0 && dear())) { android.content.SharedPreferences.Editor e = getSharedPreferences("film", 0).edit().remove("error"); if (v.getId() == 4) e.remove("fitted"); e.apply(); startActivity(new Intent(this, FilmActivity.class).putExtra("net", net)); }
        if (v.getId() == 5) fetch();
        if (v.getId() == 2) startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), 1);
        if (v.getId() == 3) startActivity(new Intent(this, LinkActivity.class));
    }

    @Override
    protected void onActivityResult(int q, int r, Intent d) {
        super.onActivityResult(q, r, d);
        if (r != RESULT_OK || d == null) return;
        if (films == null) films = new Films(this, net);
        ClipData c = d.getClipData();
        if (c != null) for (int i = 0; i < c.getItemCount(); i++) films.add(c.getItemAt(i).getUri());
        else if (d.getData() != null) films.add(d.getData());
    }
}
