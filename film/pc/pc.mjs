// Measures how fast this computer can film Skywalk 3D. Uses only Node and the browser that is already installed (Edge or Chrome); opens a small window with a profile of its own, installs nothing.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, 'result'), E = process.env, LIST = E.LIST ? JSON.parse(E.LIST) : [[2, 2100, 6], [3, 900, 6], [7, 2900, 6], [9, 2700, 6], [10, 600, 6]], EYE = +E.EYE || 1920;
const W = EYE * 2, H = EYE * 9 / 8, names = { 2: 'The Wave', 3: 'Coral Garden', 7: 'The Salmon Run', 9: 'The Descent', 10: 'The Moon' }; fs.mkdirSync(out, { recursive: true });
const exe = E.BROWSER || ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].flatMap((p) => [E['ProgramFiles'], E['ProgramFiles(x86)'], E.LOCALAPPDATA].filter(Boolean).map((d) => path.join(d, p))).find((f) => fs.existsSync(f));
if (!exe) { console.log('Neither Edge nor Chrome was found.'); process.exit(1); }
const lines = [], say = (t) => { console.log(t); lines.push(t); fs.writeFileSync(path.join(out, 'result.txt'), lines.join('\r\n') + '\r\n'); };
say('Skywalk 3D, computer test 1'); say((os.cpus()[0]?.model || '?').trim() + ', ' + os.cpus().length + ' threads, ' + Math.round(os.totalmem() / 2 ** 30) + ' GB'); say('Browser: ' + path.basename(exe)); 
const crc = (() => { const T = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; }); return (b) => { let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }; })();
// a quarter-size picture of what was drawn, to see whether this graphics card draws it properly
function png(raw, f) { const w = W / 2, h = H / 2, b = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * (w * 3 + 1) + 1 + x * 3, j = ((H - 1 - y * 2) * W + x * 2) * 4; b[i] = raw[j]; b[i + 1] = raw[j + 1]; b[i + 2] = raw[j + 2]; }
  const part = (t, d) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), q = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(q)); return Buffer.concat([l, q, c]); }, hd = Buffer.alloc(13); hd.writeUInt32BE(w); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  fs.writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', hd), part('IDAT', zlib.deflateSync(b, { level: 6 })), part('IEND', Buffer.alloc(0))])); }
const go = `<script>(async () => { const say = (k, t) => fetch('/' + k, { method: 'POST', body: t }); addEventListener('error', (e) => say('bad', String(e.message))); addEventListener('unhandledrejection', (e) => say('bad', String(e.reason && e.reason.stack || e.reason)));
  for (const k of ['error', 'warn']) { const o = console[k]; console[k] = (...a) => { o(...a); const t = a.join(' '); if (!/GPU stall|parallel/.test(t)) say('bad', t.slice(0, 1500)); }; }
  const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info'); await say('gpu', g ? (x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : 'no WebGL 2');
  while (!window.__ready) await new Promise((r) => setTimeout(r, 200)); await say('ready', '');
  for (const [s, f, m] of ${JSON.stringify(LIST)}) try { await say('begin', s + ''); const t = await __film(s, f, m, 30, ${EYE}, ${JSON.stringify({ fmt: '360', size: EYE * 2 / 3, sharp: 1, yaw: 0 })}); await say('scene', s + ' ' + t); } catch (e) { await say('bad', 'scene ' + s + ': ' + String(e.stack || e)); }
  await say('done', ''); })();</script>`;
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skywalk-')); let br, cur = -1, times = [], begun = 0, last = Date.now(), over = false, bad = 0;
const end = (t) => { if (over) return; over = true; say(t); try { process.platform == 'win32' ? execFileSync('taskkill', ['/pid', String(br.pid), '/t', '/f'], { stdio: 'ignore' }) : br.kill(); } catch (e) {} setTimeout(() => { try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 }); } catch (e) {} process.exit(0); }, 1500); };
const srv = http.createServer((q, r) => { last = Date.now(); const u = q.url;
  if (q.method == 'POST' && u.startsWith('/frame')) { const c = []; q.on('data', (d) => c.push(d)); q.on('end', () => { r.end('ok'); times.push(Date.now()); if (times.length == 1) try { png(Buffer.concat(c), path.join(out, 'scene-' + cur + '.png')); } catch (e) { say('picture: ' + e.message); } }); }
  else if (q.method == 'POST') { let t = ''; q.on('data', (d) => (t += d)); q.on('end', () => { r.end('ok');
    if (u == '/gpu') say('Graphics: ' + t); if (u == '/ready') say('Page ready after ' + ((Date.now() - T0) / 1000).toFixed(0) + ' s');
    if (u == '/bad' && bad++ < 25) say('  note: ' + t.slice(0, 700).replace(/\s+/g, ' '));
    if (u == '/begin') { cur = +t; times = []; begun = Date.now(); console.log('filming a moment of ' + (names[cur] || cur) + ' ...'); }
    if (u == '/scene') { const n = times.length; say((names[cur] || 'scene ' + cur) + ': ' + (n > 2 ? ((times[n - 1] - times[1]) / (n - 2) / 1000).toFixed(2) + ' s per picture' : n + ' pictures') + ', getting ready ' + ((times[0] - begun) / 1000).toFixed(0) + ' s'); }
    if (u == '/done') end('Finished.'); }); }
  else if (u.startsWith('/film')) { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(path.join(here, 'page.html')) + go); } else { r.statusCode = 404; r.end(); } });
const T0 = Date.now(); srv.listen(0, '127.0.0.1', () => {
  br = spawn(exe, ['--user-data-dir=' + home, '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--window-size=500,300', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion', '--autoplay-policy=no-user-gesture-required', ...(E.ARGS ? E.ARGS.split(' ') : []), '--app=http://127.0.0.1:' + srv.address().port + '/film?cap&q=.2&mode=0&stop=0&mm=155'], { stdio: 'ignore' });
  br.on('error', (e) => end('The browser did not start: ' + e.message)); setInterval(() => { if (Date.now() - last > 600000) end('Nothing came for ten minutes, stopped at scene ' + cur + '.'); }, 5000).unref(); });
