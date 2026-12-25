// Sound (WebAudio synth), confetti and wake lock. Plain global `fx`, no dependencies.
// Nothing here may throw: every public function is wrapped, and does nothing when muted or unsupported.

const fx = (function () {
  const STORAGE_KEY = 'wheel-of-pour-tune.sound';
  let ctx = null;
  let role = null; // 'host' | 'guest' | null (home screen: muted until we know)
  let button = null;

  function saved() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return v === 'on' || v === 'off' ? v : null;
    } catch (e) { return null; }
  }

  function enabled() {
    const s = saved();
    if (s) return s === 'on';
    return role === 'host';
  }

  // Create or resume the AudioContext. Only effective inside a user gesture.
  function unlock() {
    try {
      if (!enabled()) return;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch (e) { /* ignore */ }
  }

  function ready() {
    return enabled() && ctx && ctx.state !== 'closed';
  }

  // One enveloped oscillator note starting `at` seconds from now.
  function note(freq, at, dur, type, vol, slideTo) {
    try {
      const t0 = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (e) { /* ignore */ }
  }

  function safe(fn) {
    return function () {
      try {
        if (!ready()) return;
        fn.apply(null, arguments);
      } catch (e) { /* ignore */ }
    };
  }

  // Wheel clicks that slow down like a real wheel.
  const spinTick = safe((ms) => {
    const total = Math.max(500, Math.min(Number(ms) || 4000, 10000)) / 1000;
    let t = 0;
    let gap = 0.05;
    while (t < total) {
      note(900, t, 0.03, 'square', 0.04);
      t += gap;
      gap *= 1.07;
    }
  });
  const land = safe(() => { note(330, 0, 0.18, 'triangle', 0.18); note(495, 0.08, 0.3, 'triangle', 0.16); });
  const tick = safe(() => { note(1200, 0, 0.05, 'square', 0.08); });
  const buzzer = safe(() => { note(140, 0, 0.9, 'sawtooth', 0.18); note(147, 0, 0.9, 'sawtooth', 0.14); });
  const curveball = safe(() => {
    note(300, 0, 0.12, 'square', 0.1);
    note(450, 0.12, 0.12, 'square', 0.1);
    note(300, 0.24, 0.12, 'square', 0.1);
    note(600, 0.36, 0.3, 'square', 0.1);
  });
  const drumroll = safe((ms) => {
    const total = Math.max(300, Math.min(Number(ms) || 1500, 8000)) / 1000;
    for (let t = 0; t < total; t += 0.06) note(110 + t * 20, t, 0.05, 'triangle', 0.05 + 0.08 * (t / total));
  });
  const score = safe(() => { note(660, 0, 0.12, 'sine', 0.15); note(880, 0.1, 0.2, 'sine', 0.15); });
  const fanfare = safe(() => {
    [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.14, 0.3, 'triangle', 0.18));
    note(1047, 0.6, 0.7, 'triangle', 0.18);
    note(784, 0.6, 0.7, 'triangle', 0.12);
  });

  // ---------- sound toggle ----------

  function renderToggle() {
    if (!button) return;
    const on = enabled();
    button.textContent = on ? '\u266a On' : '\u266a Off';
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    button.setAttribute('aria-label', on ? 'Sound is on. Tap to mute.' : 'Sound is off. Tap to turn on.');
  }

  function setRole(isHost) {
    role = isHost ? 'host' : 'guest';
    renderToggle();
  }

  function toggle() {
    try {
      localStorage.setItem(STORAGE_KEY, enabled() ? 'off' : 'on');
    } catch (e) { /* storage unavailable: the choice lasts only until reload via role */ }
    renderToggle();
    unlock();
    if (enabled()) tick();
  }

  function mountToggle() {
    if (button || !document.body) return;
    button = document.createElement('button');
    button.type = 'button';
    button.id = 'btn-sound';
    button.addEventListener('click', toggle);
    document.body.appendChild(button);
    renderToggle();
  }

  // ---------- confetti ----------

  function confetti() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'confetti-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      document.body.appendChild(canvas);
      const g = canvas.getContext('2d');
      if (!g) { canvas.remove(); return; }
      const colors = ['#f2b441', '#e0573c', '#3c4f7a', '#7a3c6e', '#2f7a6a', '#f5efe6'];
      const pieces = [];
      for (let i = 0; i < 120; i++) {
        pieces.push({
          x: Math.random() * canvas.width,
          y: -20 - Math.random() * canvas.height * 0.4,
          vx: (Math.random() - 0.5) * 3,
          vy: 2 + Math.random() * 4,
          size: 6 + Math.random() * 6,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.3,
          color: colors[i % colors.length],
        });
      }
      const start = performance.now();
      const DURATION = 2500;
      const frame = (now) => {
        const elapsed = now - start;
        if (elapsed >= DURATION) { canvas.remove(); return; }
        g.clearRect(0, 0, canvas.width, canvas.height);
        g.globalAlpha = elapsed > DURATION - 500 ? Math.max(0, (DURATION - elapsed) / 500) : 1;
        for (const p of pieces) {
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vr;
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.fillStyle = p.color;
          g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          g.restore();
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    } catch (e) { /* ignore */ }
  }

  // ---------- wake lock ----------

  let wantAwake = false;
  let lock = null;

  function requestLock() {
    try {
      if (!wantAwake || lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((l) => {
        lock = l;
        l.addEventListener('release', () => { if (lock === l) lock = null; });
        if (!wantAwake) { l.release().catch(() => {}); lock = null; }
      }, () => {});
    } catch (e) { /* ignore */ }
  }

  function keepAwake(on) {
    wantAwake = !!on;
    try {
      if (wantAwake) requestLock();
      else if (lock) { const l = lock; lock = null; l.release().catch(() => {}); }
    } catch (e) { /* ignore */ }
  }

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { requestLock(); unlock(); } });
  // First tap anywhere unlocks audio for the host (sound defaults on there).
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
  document.addEventListener('touchend', unlock, { capture: true, passive: true });
  document.addEventListener('click', unlock, { capture: true, passive: true });
  mountToggle();

  return { spinTick, land, tick, buzzer, curveball, drumroll, score, fanfare, confetti, keepAwake, setRole, unlock };
})();
