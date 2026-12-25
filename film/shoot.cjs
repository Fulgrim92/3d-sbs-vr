// node film/shoot.cjs page.html out.mp4 stop from frames fps [face] [eye]  films one piece (H.264, nearly lossless; queue.py makes the small film from it); out.png = one picture
//   eye = width of one eye's half: 1920 (default) gives frames of 3840 x 2160, the whole sphere for both eyes (film/FORMAT.md). 960 or 480 for quick looks. film/look.cjs shows them as ordinary views
//   FMT=180: the format of the first films, half a sphere (face = size of its faces, 1280). FMT=cube: the six flat faces, for the seam test (film/seams.py). SHARP=.8: faces drawn smaller, for speed
// node film/shoot.cjs page.html out.json stop                             works out sound (out.wav) and name track instead
// The browser is started directly: a remote control such as Playwright keeps a copy of every picture sent, 29 MB each.
const http = require('http'), fs = require('fs'), os = require('os'), { spawn } = require('child_process'), exe = require('playwright').chromium.executablePath();
const [, , page, out, stop, from = 0, n = 1, fps = 30, face = 0, eye = 1920] = process.argv, FMT = process.env.FMT || '360', SHARP = +process.env.SHARP || 1, W = FMT == 'cube' ? Math.round(1152 * eye / 1920 * SHARP) * 3 : +eye, H = FMT == '180' ? W : FMT == 'cube' ? W / 3 * 2 : W * 9 / 8, opt = { fmt: FMT, size: +face || +eye * 2 / 3, sharp: SHARP, sync: !!process.env.SYNC }, track = out.endsWith('.json'), png = out.endsWith('.png');
const enc = track ? ['-f', 'f32le', '-ar', '32000', '-ac', '2', '-i', '-', out.replace('.json', '.wav')] : ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', W * 2 + 'x' + H, '-r', fps, '-thread_queue_size', '1', '-i', '-',
  ...(png ? ['-vf', 'vflip', '-frames:v', '1'] : ['-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', process.env.RAWCRF || '12', '-g', '30', '-threads', '2', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', '15360']), out];
const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...enc], { stdio: ['pipe', 'inherit', 'inherit'] }), home = fs.mkdtempSync(os.tmpdir() + '/film-');
let bad = 0, seen = 0, last = Date.now(), br, done = false; const t0 = last;
const end = (c) => { if (done) return; done = true; br.kill(); setTimeout(() => { try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 }); } catch (e) {} if (c) process.exit(c); ff.stdin.end(); }, 800); ff.on('close', (k) => process.exit(k || (bad ? 5 : 0))); };
const go = `<script>(async () => { const say = (k, t) => fetch('/' + k, { method: 'POST', body: t }); addEventListener('error', (e) => say('bad', String(e.message))); addEventListener('unhandledrejection', (e) => say('bad', String(e.reason && e.reason.stack || e.reason)));
  for (const k of ['error', 'warn']) { const o = console[k]; console[k] = (...a) => { o(...a); const t = a.join(' '); if (!/GPU stall|parallel/.test(t)) say('bad', t.slice(0, 400)); }; }
  while (!window.__ready) await new Promise((r) => setTimeout(r, 200)); await say('ready', '');
  try { ${track ? `await say('done', JSON.stringify(await __track(${+stop}, 30)))` : `await say('done', String(await __film(${+stop}, ${+from}, ${+n}, ${+fps}, ${+eye}, ${JSON.stringify(opt)})))`}; } catch (e) { await say('fail', String(e.stack || e)); } })();</script>`;
const srv = http.createServer((q, r) => { const u = q.url; last = Date.now();
  if (q.method == 'POST' && /^\/(frame|pcm)/.test(u)) { if (u[1] == 'f') seen++; q.pipe(ff.stdin, { end: false }); q.on('end', () => { r.end('ok'); if (global.gc) gc(); }); }
  else if (q.method == 'POST') { let t = ''; q.on('data', (d) => (t += d)); q.on('end', () => { r.end('ok'); if (u == '/bad') { bad++; console.log('[e]', t.slice(0, 400)); } if (u == '/fail') { console.log('[fail]', t.slice(0, 400)); end(6); }
    if (u == '/done') { if (track) { const j = JSON.parse(t); fs.writeFileSync(out, t); console.log(j.title, j.sec, 's, sound peak', j.peak.toFixed(2), ', name samples', j.names.length, ', named on average', (j.names.reduce((s, x) => s + x.length / 3, 0) / Math.max(1, j.names.length)).toFixed(1)); } else console.log(out.split('/').pop(), 'ms per frame', t | 0, 'all', ((Date.now() - t0) / 1000) | 0, 's'); end(0); } }); }
  else if (u.startsWith('/film')) { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(page) + go); } else { r.statusCode = 404; r.end(); } });
ff.on('error', () => process.exit(3)); ff.stdin.on('error', () => { if (!done) end(3); });
srv.listen(0, '127.0.0.1', () => {
  br = spawn(exe, ['--headless', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + home, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--window-size=400,200', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', `http://127.0.0.1:${srv.address().port}/film?cap&q=.2&mode=0&stop=0&mm=155`], { stdio: 'ignore' });
  br.on('exit', () => { if (!done) { console.log('browser ended'); end(4); } }); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { console.log('stopped'); end(7); });
  setInterval(() => { if (Date.now() - last > 480000) { console.log('nothing came for 8 minutes after picture', seen); end(8); } }, 5000).unref();
});
