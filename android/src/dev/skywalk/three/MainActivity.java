package dev.skywalk.three;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The first page: play the film, add films, or let a computer draw. */
public class MainActivity extends Activity implements View.OnClickListener {
    private TextView note;
    private Films films;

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
        LinearLayout b = new LinearLayout(this);
        b.setGravity(Gravity.CENTER);
        String[] n = { "Start the film", "Fit to my eyes", "Add films", "Draw on a computer" };
        int[] id = { 1, 4, 2, 3 };
        for (int i = 0; i < n.length; i++) {
            Button k = new Button(this);
            k.setText(n[i]);
            k.setAllCaps(false);
            k.setTextSize(i == 0 ? 20 : 15);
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
        films = new Films(this);
        int n = films.count();
        String err = getSharedPreferences("film", 0).getString("error", "");
        note.setText((n == 0 ? "No films yet. Download the scenes, then press Add films." : n + " of " + Films.N + " scenes ready. Press Start, then put the phone into the headset. Inside, look down for the menu; Adjust fits the picture to your eyes.") + (err.isEmpty() ? "" : "\nLast time: " + err));
        findViewById(1).setEnabled(n > 0);
        findViewById(4).setEnabled(n > 0);
    }

    @Override
    public void onClick(View v) {
        if (v.getId() == 1 || v.getId() == 4) { android.content.SharedPreferences.Editor e = getSharedPreferences("film", 0).edit().remove("error"); if (v.getId() == 4) e.remove("fitted"); e.apply(); startActivity(new Intent(this, FilmActivity.class)); }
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
