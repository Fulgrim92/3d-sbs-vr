// makes the three pages that the phone app carries: view.html (the scene, for the computer), pc.html (its frame) and phone.html (the receiver)
import fs from 'node:fs'; import path from 'node:path'; import { minify } from 'terser';
const R = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), out = process.argv[2] || R + '/android/assets', rd = (f) => fs.readFileSync(path.join(R, f), 'utf8'), wr = (f, s) => fs.writeFileSync(path.join(out, f), s), min = async (s) => (await minify(s, { ecma: 2020, toplevel: false })).code;
fs.mkdirSync(out, { recursive: true }); for (const f of fs.readdirSync(out)) if (/\.(html|png|webmanifest)$/.test(f)) fs.unlinkSync(path.join(out, f));
const page = rd(process.env.PAGE || 'app/index.html').replace(/<link rel="?manifest[^>]*>/, ''), i = page.indexOf('<script>'); if (i < 0) throw new Error('no script in the page');
wr('view.html', page.slice(0, i) + '<script>' + await min(rd('link/shim.js')) + '</script>' + page.slice(i));
wr('pc.html', rd('link/pc.html'));
const css = /<style>([\s\S]*?)<\/style>/.exec(rd('src/shell.html'))[1];
wr('phone.html', `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Skywalk 3D</title><style>${css}
#v{position:fixed;inset:0;width:100%;height:100%;object-fit:fill;background:#000}
#i{position:fixed;inset:0;background:#05070d;display:block;text-align:center;padding:4vh 8vw;font-size:15px;line-height:1.5;z-index:9}
#i h1{font-size:1.5em;font-weight:600;margin:.2em 0}#i ol{text-align:left;display:inline-block;margin:.3em 0;padding-left:1.4em}#a{font-size:1.7em;color:#8fd0ff;margin:.2em 0}#x{color:#ffb9a0}
</style><video id="v" playsinline autoplay></video><div id="o"></div><div id="i"><h1>Your computer draws, this phone shows it</h1><ol><li>Connect both to the same Wi-Fi (5 GHz is best).</li><li>On the computer, open Chrome and type this address:</li></ol><div id="a"></div><div>Press Start there, then put the phone into the headset.</div><div id="x"></div></div><script>${await min(rd('link/phone.js'))}</script></html>`);
console.log('pages', fs.readdirSync(out).map((f) => f + ' ' + fs.statSync(path.join(out, f)).size).join(', '));
