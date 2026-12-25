// Builds app/index.html: one self-contained file with three.js tree-shaken in. KEEP=1 writes test.html with the test hooks left in.
import { build } from 'esbuild';
import { minify } from 'terser';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
const keep = !!process.env.KEEP, dir = path.dirname(new URL(import.meta.url).pathname), rd = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const glsl = (c) => c.replace(/\/\/[^\n]*/g, '').split('\n').map((l) => l.trim()).filter(Boolean)
  .map((l) => (l[0] == '#' ? '\n' + l + '\n' : l + ' ')).join('').replace(/\n+/g, '\n')
  .split('\n').map((l) => (l[0] == '#' ? l : l.replace(/\s+/g, ' ').replace(/ ?([{}()\[\];,=+\-*/<>:&|!^%?]) ?/g, '$1'))).join('\n');
const own = { name: 'own', setup(b) {
  b.onLoad({ filter: /\.js$/ }, (a) => {
    if (!a.path.startsWith(path.join(dir, 'src') + path.sep)) return;
    let s = fs.readFileSync(a.path, 'utf8');
    if (!keep) s = s.replace(/^\s*\/\/DBG\n[\s\S]*?^\s*\/\/DBG\n/gm, '');
    if (/(bake|shaders)\.js$|[\\/](ocean|peak|ski|surf|salmon)[\\/]/.test(a.path)) s = s.replace(/\/\*glsl\*\/`([^`]*)`/g, (_, c) => '`' + glsl(c) + '`');
    return { contents: s, loader: 'js' };
  });
} };
// Build from three's sources and leave out the parts this page can never reach: the built-in material shaders
// (every material here is raw GLSL), environment-map filtering, background blur, WebXR and shadow maps.
const stubs = [
  [/shaders[\\/]ShaderChunk[\\/].*\.js$/, "export default ''"],
  [/shaders[\\/]ShaderLib[\\/].*\.js$/, "export const vertex='',fragment=''"],
  [/DFGLUTData\.js$/, 'export const getDFGLUT=()=>null'],
  [/PMREMGenerator\.js$/, 'export class PMREMGenerator{dispose(){}}'],
  [/BackgroundBlurGenerator\.js$/, 'export class BackgroundBlurGenerator{dispose(){}}'],
  [/WebGLOutput\.js$/, 'export class WebGLOutput{}'],
  [/WebGLShadowMap\.js$/, 'export class WebGLShadowMap{constructor(){this.enabled=false;this.autoUpdate=true;this.needsUpdate=false;this.type=1}render(){}}'],
  [/WebXRManager\.js$/, 'export class WebXRManager{constructor(){this.enabled=this.isPresenting=false}addEventListener(){}removeEventListener(){}setAnimationLoop(){}dispose(){}getEnvironmentBlendMode(){return "opaque"}}']
];
const slim = { name: 'slim', setup(b) {
  b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(dir, 'node_modules/three/src/Three.js'), sideEffects: false }));
  b.onLoad({ filter: /three[\\/]src[\\/]/ }, (a) => { for (const [k, c] of stubs) if (k.test(a.path)) return { contents: c, loader: 'js' }; });
} };
const r = await build({ entryPoints: [path.join(dir, 'src/main.js')], bundle: true, format: 'iife', target: 'es2020', write: false, minify: !keep, legalComments: 'none', plugins: process.env.FULL ? [own] : [own, slim], logLevel: 'warning', metafile: true });
let js = r.outputFiles[0].text;
if (!keep) js = (await minify(js, { compress: { passes: 2 }, mangle: true, ecma: 2020, format: { comments: false } })).code;
let h = rd('src/shell.html');
if (!keep) h = h.replace(/<style>([\s\S]*?)<\/style>/, (_, c) => '<style>' + c.replace(/\s*([{};:,])\s*/g, '$1').trim() + '</style>').replace(/>\s*\n\s*</g, '><');
const lic = '<!-- three.js: MIT License, Copyright 2010-2026 three.js authors. Star, constellation and Messier data: d3-celestial, Copyright (c) 2015 Olaf Frohn, BSD 3-Clause License. -->\n';
const out = h.trimEnd() + '\n' + lic + '<script>' + js.trim().replace(/<\/script/g, '<\\/script') + '</script>\n</html>\n';
if (!keep && /__goto|__sea|__step|\/\/DBG/.test(out)) throw new Error('test hooks left in the release build');
const f = path.join(dir, keep ? 'test.html' : 'app/index.html');
fs.mkdirSync(path.dirname(f), { recursive: true });
fs.writeFileSync(f, out);
console.log(f, Buffer.byteLength(out), 'bytes, gzip', gzipSync(out, { level: 9 }).length);
if (process.env.META) fs.writeFileSync(process.env.META, JSON.stringify(r.metafile));
