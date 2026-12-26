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
import android.widget.ScrollView;
import android.widget.TextView;

/** Opens the hall in the headset by itself (FilmActivity). Behind it lies this page: choose a scene by its pictures, go on where it stopped, watch from the net, keep or add films, or let a computer draw. */
public class MainActivity extends Activity implements View.OnClickListener, Runnable {
    private TextView note;
    private Films films;
    private ProgressBar bar;
    private LinearLayout grid;
    private final java.util.ArrayList<Card> cards = new java.util.ArrayList<>();
    private String shown;
    private float d;
    private static final int ACROSS = 3; // scenes beside each other
    private boolean here, sure, net, wipe, linked;
    private boolean auto; // the app was just opened: on into the hall as soon as there are films
    private int waited;
    private String known;
    private static Fetch fetch, look; // goes on while a film is watched; look = only the list, once

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        auto = state == null;
        d = getResources().getDisplayMetrics().density;
        LinearLayout v = new LinearLayout(this);
        v.setOrientation(LinearLayout.VERTICAL);
        v.setPadding(px(20), px(12), px(20), px(20));
        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView t = new TextView(this);
        t.setText("Skywalk 3D");
        t.setTextSize(26);
        t.setTextColor(0xffffffff);
        t.setPadding(px(5), 0, 0, 0);
        top.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
        button(top, 4, "Fit to my eyes", 15, 0xff1b2740, 0xffffffff);
        button(top, 1, "Start", 19, 0xffffffff, 0xff0a1220);
        v.addView(top);
        note = new TextView(this);
        note.setTextSize(14);
        note.setTextColor(0xffaebbd6);
        note.setPadding(px(5), px(2), 0, 0);
        v.addView(note);
        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(1000);
        v.addView(bar, new LinearLayout.LayoutParams(-1, px(8)));
        grid = new LinearLayout(this); // the scenes themselves
        grid.setOrientation(LinearLayout.VERTICAL);
        v.addView(grid);
        LinearLayout b = new LinearLayout(this); // the rarer things stand below
        b.setGravity(Gravity.CENTER);
        b.setPadding(0, px(18), 0, 0);
        String[] n = { "Keep the films on the phone", "Free up space", "Add films", "Draw on a computer" };
        int[] id = { 5, 6, 2, 3 };
        for (int i = 0; i < n.length; i++) button(b, id[i], n[i], 13, 0xff1b2740, 0xffd5deee);
        v.addView(b);
        ScrollView s = new ScrollView(this);
        s.setBackgroundColor(Color.BLACK);
        s.setVerticalScrollBarEnabled(false);
        s.addView(v);
        setContentView(s);
        findViewById(1).requestFocus();
    }

    private int px(float dp) { return Math.round(dp * d); }

    private void button(LinearLayout to, int id, String s, int size, int back, int ink) {
        Button k = new Button(this);
        k.setText(s); k.setAllCaps(false); k.setTextSize(size); k.setTextColor(ink); k.setId(id); k.setSingleLine(true); k.setMinWidth(0); k.setMinimumWidth(0);
        android.graphics.drawable.StateListDrawable g = new android.graphics.drawable.StateListDrawable(); // round, with a rim while a controller points at it
        for (int i = 0; i < 2; i++) {
            android.graphics.drawable.GradientDrawable r = new android.graphics.drawable.GradientDrawable();
            r.setColor(back); r.setCornerRadius(px(26)); if (i == 0) r.setStroke(px(3), 0xff5fb4ff);
            g.addState(i == 0 ? new int[] { android.R.attr.state_focused } : new int[0], r);
        }
        k.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x60808080), g, null));
        k.setPadding(px(size * 1.2f), px(size * .5f), px(size * 1.2f), px(size * .5f)); k.setStateListAnimator(null); k.setOnClickListener(this);
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-2, -2); l.leftMargin = l.rightMargin = px(5);
        to.addView(k, l);
    }

    /** the scenes as large buttons, three beside each other; built anew only when the list has changed */
    private void show() {
        int[] a = films.all(); StringBuilder is = new StringBuilder(); for (int k : a) is.append(k).append(films.title(k)).append(films.length(k)).append(';');
        if (!is.toString().equals(shown)) {
            shown = is.toString(); grid.removeAllViews(); cards.clear();
            String[] head = { "Ocean", "Mountain", "Space" };
            for (int q = 0; q < 3; q++) {
                LinearLayout row = null; int n = 0;
                for (int k : a) {
                    if (Films.kind(k) != q) continue;
                    if (n == 0) { TextView h = new TextView(this); h.setText(head[q]); h.setTextSize(17); h.setTextColor(0xffffffff); h.setPadding(px(5), px(q == 0 ? 6 : 16), 0, px(2)); grid.addView(h); }
                    if (n++ % ACROSS == 0) { row = new LinearLayout(this); grid.addView(row); }
                    Card c = new Card(this, k, films.title(k), films.length(k)); c.setOnClickListener(this); cards.add(c); row.addView(c, room());
                }
                for (; n % ACROSS != 0; n++) row.addView(new View(this), room());
            }
            new Thread(new Loader(cards.toArray(new Card[0]))).start();
        }
        for (Card c : cards) { c.setEnabled(films.has(c.scene)); c.move(here); }
    }
    private LinearLayout.LayoutParams room() { LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(0, -2, 1); l.setMargins(px(5), px(5), px(5), px(5)); return l; }
    private static class Loader implements Runnable {
        private final Card[] c;
        Loader(Card[] c) { this.c = c; }
        @Override public void run() { for (Card k : c) k.load(); }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (fetch == null) fetch = new Fetch(Fetch.HOME, Films.dir(this), Films.list(this));
        if (look == null || look.state == Fetch.STOPPED || look.state == Fetch.REFUSED) look();
        here = true; known = null; sure = wipe = false; waited = 0;
        run();
    }
    @Override
    protected void onPause() { super.onPause(); here = false; note.removeCallbacks(this); for (Card c : cards) c.move(false); }

    /** the app's icon was touched again */
    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); auto = true; }

    /** into the hall, where the scenes are chosen by looking; the newest list gets a few seconds to arrive */
    private void enter() {
        if (!auto || look.state == Fetch.LOOKS && ++waited < 6) return;
        boolean dear = net && films.missing() > 0 && manager().isActiveNetworkMetered(); // mobile data only after a press
        if ((dear ? new Films(this, false) : films).count() == 0) { if (dear) auto = false; return; }
        auto = false; startActivity(new Intent(this, FilmActivity.class).putExtra("net", net && !dear).putExtra("hall", true));
    }

    private void look() { look = new Fetch(Fetch.HOME, Films.dir(this), Films.list(this)); look.only = true; look.state = Fetch.LOOKS; new Thread(look).start(); }

    /** twice a second: how far the films are */
    @Override
    public void run() {
        if (!here) return;
        android.net.NetworkInfo w0 = manager() == null ? null : manager().getActiveNetworkInfo(); net = w0 != null && w0.isConnected();
        if (net && look.state == Fetch.WAITS && !linked) { look.stop = true; look(); } // the Wi-Fi is back: not only at the next try
        linked = net;
        String now = fetch.state + " " + fetch.scene + " " + look.state + " " + net;
        if (!now.equals(known)) { known = now; films = new Films(this, net); show(); if (fetch.busy()) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }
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
                    : miss == 0 || net ? "" : "With Wi-Fi there are more scenes.";
        }
        if (wipe) t = "Press again to remove the saved films from the phone. They can still be watched with Wi-Fi.";
        else if (n > 0 && !fetch.busy()) t = "Start, then put the phone into the headset and choose a scene by looking at it. Or touch one here." + (t.isEmpty() ? "" : "\n" + t);
        if (!err.isEmpty()) t += "\nLast time: " + err;
        if (!t.contentEquals(note.getText())) note.setText(t);
        bar.setVisibility(fetch.busy() ? View.VISIBLE : View.GONE);
        bar.setProgress(fetch.total > 0 ? (int) (fetch.done * 1000 / fetch.total) : 0);
        String w = fetch.busy() ? "Stop saving" : miss == 0 && n > 0 ? "Look for new films" : "Keep the films on the phone"; Button g = (Button) findViewById(5);
        if (!w.contentEquals(g.getText())) g.setText(w);
        Button go = (Button) findViewById(1);
        go.setEnabled(n > 0);
        findViewById(4).setEnabled(n > 0);
        long room = Films.space(this); findViewById(6).setVisibility(room > 0 && !fetch.busy() ? View.VISIBLE : View.GONE);
        note.postDelayed(this, 500);
        enter();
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
        auto = false;
        if (v.getId() != 6) wipe = false;
        if (v.getId() == 6) { if (wipe) { wipe = false; Films.clear(this); fetch = new Fetch(Fetch.HOME, Films.dir(this), Films.list(this)); } else wipe = true; known = null; }
        Card c = v instanceof Card ? (Card) v : null;
        if ((c != null || v.getId() == 1 || v.getId() == 4) && !(net && films.missing() > 0 && dear())) {
            android.content.SharedPreferences.Editor e = getSharedPreferences("film", 0).edit().remove("error");
            if (v.getId() == 4) e.remove("fitted");
            if (c != null) e.putInt("scene", c.scene).putInt("at", 0); // this one, from its beginning; the others follow
            e.apply(); startActivity(new Intent(this, FilmActivity.class).putExtra("net", net).putExtra("hall", c == null));
        }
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
