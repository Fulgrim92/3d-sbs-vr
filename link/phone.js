// the phone's side: shows the picture that the computer draws and tells it where the head is. No 3D here at all.
const L = window.Link, v = document.querySelector('#v'), box = document.querySelector('#o'), info = document.querySelector('#i'), D = document.documentElement;
let pc = null, ui = null, head = null, els = [], pads = '', seen = 0, busy = false, ang = -1;
const angle = () => (screen.orientation ? screen.orientation.angle : 90);
const tell = () => L.info(JSON.stringify({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, mm: L.mm(), angle: angle(), prefs: localStorage.sky3d3 || '' }));
const send = (o) => { if (ui && ui.readyState == 'open') ui.send(JSON.stringify(o)); };
function off() { if (pc) pc.close(); pc = ui = head = null; els = []; box.innerHTML = ''; D.className = document.body.className = ''; document.body.style.cssText = D.style.cssText = ''; v.srcObject = null; info.style.display = ''; L.on(false); }
async function answer(sdp) {
  off(); const p = pc = new RTCPeerConnection(), s = new MediaStream();
  p.ontrack = (e) => { const r = e.receiver; try { r.jitterBufferTarget = 0; } catch (x) {} try { r.playoutDelayHint = 0; } catch (x) {} s.addTrack(e.track); v.srcObject = s; v.play().catch(() => {}); };
  p.ondatachannel = (e) => { const c = e.channel; if (c.label == 'head') head = c; else { ui = c; c.onmessage = (m) => show(JSON.parse(m.data)); c.onopen = () => { ang = -1; pads = ''; }; } };
  p.onconnectionstatechange = () => { if (p != pc) return; if (p.connectionState == 'connected') { info.style.display = 'none'; L.on(true); } else if (/failed|closed|disconnected/.test(p.connectionState)) off(); };
  await p.setRemoteDescription({ type: 'offer', sdp }); await p.setLocalDescription();
  await new Promise((r) => { const f = () => { if (p.iceGatheringState == 'complete') r(); }; f(); p.onicegatheringstatechange = f; setTimeout(r, 2500); });
  L.answer(p.localDescription.sdp);
}
function show(m) {
  if (m.root) { D.className = m.root[0]; document.body.className = m.root[1]; document.body.style.cssText = m.root[2]; D.style.cssText = m.root[3]; }
  if (m.all) { box.innerHTML = m.all; els = [...box.querySelectorAll('.h,.h *')]; }
  if (m.set) for (const [i, c, s, t] of m.set) { const e = els[i]; if (!e) continue; e.setAttribute('class', c); e.style.cssText = s; if (t !== null && e.textContent != t) e.textContent = t; }
  if (m.prefs) { localStorage.sky3d3 = m.prefs; tell(); }
}
function beat() {
  requestAnimationFrame(beat);
  if (head && head.readyState == 'open' && head.bufferedAmount < 2000) { const q = L.q(); if (q) head.send(q); }
  if (ui && ui.readyState == 'open') {
    if (angle() != ang) send({ angle: ang = angle() });
    const g = [...navigator.getGamepads()].filter(Boolean).map((g) => ({ id: g.id, index: g.index, connected: true, mapping: g.mapping, axes: g.axes.map((a) => +a.toFixed(3)), buttons: g.buttons.map((b) => ({ pressed: b.pressed, value: b.value })) })), s = JSON.stringify(g); if (s != pads && (g.length || pads.length > 2)) { pads = s; send({ pads: g }); }
  }
}
for (const t of ['keydown', 'keyup']) addEventListener(t, (e) => send({ key: e.key, code: e.code, up: t == 'keyup' }));
addEventListener('click', (e) => send({ tap: els.indexOf(e.target) }));
addEventListener('resize', tell);
setInterval(() => {
  const a = L.address(); if (a != seen) { seen = a; document.querySelector('#a').innerHTML = a ? a.split(' ').map((x) => `<b>http://${x}</b>`).join('<br>') : 'No Wi-Fi yet. Connect the phone to the same network as the computer.'; }
  if (!busy) { const o = L.take(); if (o) { busy = true; answer(o).catch((e) => { document.querySelector('#x').textContent = e.message; off(); }).finally(() => { busy = false; }); } }
}, 250);
tell(); beat();
