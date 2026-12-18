// Atmosphere: drifting embers, floating damage numbers, synthesized sound.
// No audio or image files — everything is generated in the browser.
export function startEmbers(canvas) {
  const ctx = canvas.getContext('2d');
  let w; let h;
  const resize = () => { w = canvas.width = innerWidth; h = canvas.height = innerHeight; };
  resize();
  addEventListener('resize', resize);
  const motes = Array.from({ length: 90 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.4,
    vy: 0.0004 + Math.random() * 0.0012, vx: (Math.random() - 0.5) * 0.0004,
    hue: 18 + Math.random() * 30, tw: Math.random() * Math.PI * 2,
  }));
  (function frame(t) {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      m.y -= m.vy; m.x += m.vx + Math.sin(t / 1600 + m.tw) * 0.0002;
      if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      const glow = 0.35 + 0.3 * Math.sin(t / 500 + m.tw);
      ctx.beginPath();
      ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${m.hue}, 95%, 65%, ${glow})`;
      ctx.shadowColor = `hsla(${m.hue}, 95%, 60%, .9)`;
      ctx.shadowBlur = 12;
      ctx.fill();
    }
    requestAnimationFrame(frame);
  })(0);
}

export function floater(text, x, y, color = '#ffd166') {
  const layer = document.getElementById('floaters');
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = color;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1050);
}

export function floaterOn(el, text, color) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  floater(text, r.left + r.width / 2, r.top + r.height / 2, color);
}

let audio = null;
let soundOn = true;
export function setSound(on) { soundOn = on; }
export function isSoundOn() { return soundOn; }

function tone(freq, dur = 0.12, type = 'triangle', gain = 0.06, slide = 0) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch { /* sound is decoration */ }
}

export const sfx = {
  play: () => { tone(392, 0.1); setTimeout(() => tone(587, 0.14), 60); },
  attack: () => tone(180, 0.16, 'sawtooth', 0.05, -110),
  hurt: () => tone(120, 0.2, 'square', 0.045, -60),
  death: () => tone(300, 0.3, 'triangle', 0.05, -220),
  draw: () => tone(660, 0.07, 'sine', 0.035),
  turn: () => tone(494, 0.12),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.28), i * 130)),
  loss: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3), i * 150)),
};
