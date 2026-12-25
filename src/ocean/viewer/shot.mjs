// Dev only: view any ocean module alone, in any dive's water, exactly as the app draws it.
//   node src/ocean/viewer/shot.mjs --module src/ocean/fish.js --dive 0 --cam 0,0,0 --look 0,0,5 --time 3 --out /tmp/a.png --port 8801
// options (defaults):
//   --module a.js[,b.js]  modules exporting create(ctx); "none" shows the bare water (none)     --dive 0..3 the sea, 4 the mountain (0)
//   --cam x,y,z (0,0,0)   --look x,y,z point to look at (0,0,5)   --follow dx,dy,dz  camera at the module's focus plus this offset, looking at it
//   --time s (2) moment to show; the behaviour is played from 0 up to it at --hz steps a second (60)   --t0 s (0) clock at the start
//   --walk yaw,pitch      the viewer goes his real way through the dive (src/ocean/path.js), looking in this direction in degrees round from +z; --time = seconds since arrival
//   --chase r,u,f         like --follow but in the animal's own frame: metres to its right, up and ahead (0.5,0.05,0.1 = side view)
//   --size WxH (900x600)  --tan t (.75) half the picture height as a tangent; smaller = longer lens (try .2 for close-ups from afar)
//   --sheet n,dt          contact sheet of n moments dt seconds apart (size is then per picture, default 450x300)
//   --stereo              both eyes side by side (size is per eye)   --round  the headset's round view
//   --clear               no water haze, for judging the model itself   --only  hide the water's own objects
//   --min                 squeeze the shaders the way the shipping build does   --parts  triangles per object
//   --elev n  mountain: hold the sun at n degrees instead of letting it rise
//   --seed n (1)  --q 0..1 quality (1)  --aa 0|2|4 (4)  --exposure (1)  --port p (8801, tries the next ones if taken)  --out file.png
// Prints: triangles and draw calls per eye (whole dive, water included), points, update() ms, heap growth per frame, slowest job, shader messages.
import { build } from 'esbuild';
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(here, '../../..');
let pw; for (const p of [import.meta.url, '/opt/node-tools/node_modules/x.js', '/usr/local/lib/node_modules/x.js', '/usr/lib/node_modules/x.js']) try { pw = createRequire(p)('playwright'); break; } catch (e) {}
const a = {}; { const v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] == null || (v[i + 1].startsWith('--')) ? true : v[++i]; }
const nums = (s, d) => (s == null ? d : String(s).split(/[,x]/).map(Number)), num = (s, d) => (s == null ? d : +s);
const files = !a.module || a.module == 'none' ? [] : a.module.split(',').map((f) => path.resolve(f));
const O = { dive: num(a.dive, 0), cam: nums(a.cam, [0, 0, 0]), look: nums(a.look, [0, 0, 5]), follow: a.follow ? nums(a.follow) : null, chase: a.chase ? nums(a.chase) : null, walk: a.walk == null ? null : a.walk === true ? [0, 0] : nums(a.walk), time: num(a.time, 2), t0: num(a.t0, 0), hz: num(a.hz, 60), size: nums(a.size, a.sheet ? [450, 300] : [900, 600]), tan: num(a.tan, .75),
  sheet: a.sheet ? nums(a.sheet) : null, stereo: !!a.stereo, round: !!a.round, clear: !!a.clear, only: !!a.only, seed: num(a.seed, 1), q: num(a.q, 1), aa: num(a.aa, 4), exposure: num(a.exposure, 1), elev: a.elev == null ? null : +a.elev };
// the shader squeezer of build.mjs: --min checks that your GLSL survives it (use // comments only, no /* */ inside shaders)
const glsl = (c) => c.replace(/\/\/[^\n]*/g, '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => (l[0] == '#' ? '\n' + l + '\n' : l + ' ')).join('').replace(/\n+/g, '\n').split('\n').map((l) => (l[0] == '#' ? l : l.replace(/\s+/g, ' ').replace(/ ?([{}()\[\];,=+\-*/<>:&|!^%?]) ?/g, '$1'))).join('\n');
// the same cuts of three.js as build.mjs, so nothing that is missing in the app can be used by accident
const stubs = [[/shaders[\\/]ShaderChunk[\\/].*\.js$/, "export default ''"], [/shaders[\\/]ShaderLib[\\/].*\.js$/, "export const vertex='',fragment=''"]];
const r = await build({ entryPoints: [path.join(here, 'page.js')], bundle: true, format: 'iife', target: 'es2022', write: false, logLevel: 'warning', nodePaths: [path.join(root, 'node_modules')], plugins: [{ name: 'ocean', setup(b) {
  b.onResolve({ filter: /^ocean-modules$/ }, () => ({ path: 'm', namespace: 'om' }));
  b.onLoad({ filter: /.*/, namespace: 'om' }, () => ({ resolveDir: root, contents: files.map((f, i) => `import * as m${i} from ${JSON.stringify(f)};`).join('') + `export default [${files.map((_, i) => 'm' + i)}];` }));
  b.onLoad({ filter: /three[\\/]src[\\/]/ }, (x) => { for (const [k, c] of stubs) if (k.test(x.path)) return { contents: c, loader: 'js' }; });
  if (a.min) b.onLoad({ filter: /src[\\/](ocean|peak|ski|surf|salmon)[\\/].*\.js$/ }, (x) => ({ loader: 'js', contents: fs.readFileSync(x.path, 'utf8').replace(/\/\*glsl\*\/`([^`]*)`/g, (_, c) => '`' + glsl(c) + '`') }));
  b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(root, 'node_modules/three/src/Three.js'), sideEffects: false }));
} }] }).catch(() => process.exit(1));
const js = r.outputFiles[0].text, srv = http.createServer((q, s) => { s.setHeader('content-type', q.url == '/p.js' ? 'text/javascript' : 'text/html'); s.end(q.url == '/p.js' ? js : '<!doctype html><meta charset=utf-8><title>ocean</title><link rel=icon href=data:,><script src=/p.js></script>'); });
let port = num(a.port, 8801); for (let k = 0; ; k++) { const ok = await new Promise((y) => { srv.once('error', () => y(false)); srv.listen(port, '127.0.0.1', () => y(true)); }); if (ok) break; if (k > 40) { console.error('no free port'); process.exit(1); } port += 100; }
const br = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
let code = 0; const kill = setTimeout(() => { console.error('gave up after 170 s'); br.close(); process.exit(1); }, 170000);
try {
  const pg = await br.newPage(); pg.setDefaultTimeout(165000); const msg = []; pg.on('console', (m) => { if (['warning', 'error'].includes(m.type()) && !/GPU stall|GL Driver Message/.test(m.text())) msg.push(m.type() + ': ' + m.text().slice(0, 3000)); else if (m.type() == 'log') console.log(m.text()); }); pg.on('pageerror', (e) => { msg.push('page error: ' + (e.stack || e)); });
  await pg.goto(`http://localhost:${port}/`); const t0 = Date.now(), { png, st } = await pg.evaluate((o) => window.run(o), O);
  if (a.out) { fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true }); fs.writeFileSync(a.out, Buffer.from(png.split(',')[1], 'base64')); }
  console.log(`${a.out || ''}  tris/eye ${st.tris}  draws/eye ${st.calls}  points ${st.points}  (light maps once a frame: ${st.preTris} tris, ${st.preCalls} draws)  update ${st.updateMs.toFixed(3)} ms  heap ${st.heapPerFrame.toFixed(0)} B/frame  jobs ${st.jobs}, slowest ${st.jobMax.toFixed(0)} ms  camera ${st.pos}  glError ${st.gl}  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (a.parts) console.log('triangles per object', st.parts.join(' '));
  const all = [...new Set([...st.logs, ...msg])]; console.log(all.length ? 'MESSAGES\n' + all.join('\n') : 'no shader or console messages'); if (all.some((x) => /error/i.test(x))) code = 1;
} catch (e) { console.error(String(e.stack || e).slice(0, 3000)); code = 1; }
clearTimeout(kill); await br.close(); srv.close(); process.exit(code);
