// runs inside the scene before anything else: head, screen and controller of the phone in place of the computer's own
(() => {
  const F = window.Far = parent.Far, I = F.info, get = (o, k, f) => Object.defineProperty(o, k, { configurable: true, get: f });
  window.Sky = { q: () => F.pose };
  get(window, 'devicePixelRatio', () => I.dpr); get(screen, 'orientation', () => ({ angle: F.angle, lock: () => Promise.resolve() }));
  navigator.getGamepads = () => F.pads;
  // sound goes to the phone, not to the speakers here
  const AC = window.AudioContext;
  if (AC) window.AudioContext = class extends AC {
    constructor(o) { super(o); const d = this.createMediaStreamDestination(); this.far = d; F.sound(d.stream.getAudioTracks()[0]); }
    get destination() { return this.far || super.destination; }
  };
})();
