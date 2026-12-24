// node film/shoot.cjs page.html out.mp4 stop from frames fps [face] [eye]  films one piece as VR180 (HEVC); out.png = one picture
// node film/shoot.cjs page.html out.json stop                             works out sound (out.wav) and name track instead
const http = require('http'), fs = require('fs'), { spawn } = require('child_process'), { chromium } = require('playwright');
const [, , page, out, stop, from = 0, n = 1, fps = 30, face = 1280, eye = 1920] = process.argv, W = +eye, track = out.endsWith('.json'), png = out.endsWith('.png');
const x265 = `log-level=error:pools=${process.env.POOLS || 2}:keyint=60:min-keyint=60:open-gop=0:aq-mode=3:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited`;
const enc = track ? ['-f', 'f32le', '-ar', '32000', '-ac', '2', '-i', '-', out.replace('.json', '.wav')] : ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', W * 2 + 'x' + W, '-r', fps, '-i', '-',
  ...(png ? ['-vf', 'vflip', '-frames:v', '1'] : ['-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx265', '-preset', process.env.PRESET || 'medium', '-crf', process.env.CRF || '29', '-x265-params', x265, '-tag:v', 'hvc1', '-video_track_timescale', '15360']), out];
const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...enc], { stdio: ['pipe', 'inherit', 'inherit'] });
const srv = http.createServer((q, r) => { if (q.method == 'POST') { q.pipe(ff.stdin, { end: false }); q.on('end', () => r.end('ok')); } else if (q.url.startsWith('/film')) { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(page)); } else { r.statusCode = 404; r.end(); } });
ff.on('error', () => process.exit(3)); ff.stdin.on('error', () => process.exit(3));
srv.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 400, height: 200 } })).newPage(); p.setDefaultTimeout(0); let bad = 0;
  p.on('crash', () => { console.log('page crashed'); process.exit(4); });
  p.on('pageerror', (e) => { bad++; console.log('[e]', e.message.slice(0, 400)); }); p.on('console', (m) => { if (/error|warn/i.test(m.type() + m.text()) && !/404|GPU stall|parallel/.test(m.text())) { bad++; console.log('[c]', m.text().slice(0, 400)); } });
  await p.goto(`http://127.0.0.1:${srv.address().port}/film?cap&q=.2&mode=0&stop=0&mm=155`); await p.waitForFunction(() => window.__ready, null, { timeout: 0 }); const t0 = Date.now();
  if (track) { const j = await p.evaluate((a) => __track(...a), [+stop, 30]); fs.writeFileSync(out, JSON.stringify(j)); console.log(j.title, j.sec, 's, sound peak', j.peak.toFixed(2), ', name samples', j.names.length, ', named on average', (j.names.reduce((s, r) => s + r.length / 3, 0) / Math.max(1, j.names.length)).toFixed(1)); }
  else { const ms = await p.evaluate((a) => __film(...a), [+stop, +from, +n, +fps, +face, W, W]); console.log(out.split('/').pop(), 'ms per frame', ms | 0, 'all', ((Date.now() - t0) / 1000) | 0, 's'); }
  await b.close(); srv.close(); ff.stdin.end(); ff.on('close', (c) => process.exit(c || (bad ? 5 : 0)));
});
