// All sound is synthesised, except one recorded voice that is bundled with the game.
import streakerMp3 from '../assets/sounds/streaker.mp3';

export class Sound {
  constructor() { this.on = localStorage.getItem('migri-sound') !== '0'; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.out = c.createGain(); this.out.gain.value = this.on ? 0.9 : 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; this.out.connect(comp); comp.connect(c.destination);
    const n = this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    c.decodeAudioData(streakerMp3.slice().buffer).then((b) => { this.voice = b; }, () => {});
    // small room reverb
    const ir = c.createBuffer(2, c.sampleRate * 0.7, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.5); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.22; this.rev.connect(rg); rg.connect(this.out);
    // ventilation hum
    const v = c.createBufferSource(); v.buffer = n; v.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 210; const g = c.createGain(); g.gain.value = 0.05; v.connect(f); f.connect(g); g.connect(this.out); v.start();
  }

  toggle() { this.on = !this.on; localStorage.setItem('migri-sound', this.on ? '1' : '0'); if (this.out) this.out.gain.setTargetAtTime(this.on ? 0.9 : 0, this.ctx.currentTime, 0.02); return this.on; }

  noise({ t = 0, dur = 0.1, type = 'lowpass', f0 = 800, f1 = f0, q = 0.7, gain = 0.3, attack = 0.002, wet = 1 }) {
    const c = this.ctx; if (!c) return; const s = c.createBufferSource(); s.buffer = this.noiseBuf; const at = c.currentTime + t;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f); f.connect(g); g.connect(this.out); if (wet) g.connect(this.rev); s.start(at, Math.random()); s.stop(at + dur + 0.02);
  }

  tone({ t = 0, dur = 0.2, f0 = 200, f1 = f0, type = 'sine', gain = 0.3, wet = 1, attack = 0.002 }) {
    const c = this.ctx; if (!c) return; const o = c.createOscillator(); o.type = type; const at = c.currentTime + t; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(g); g.connect(this.out); if (wet) g.connect(this.rev); o.start(at); o.stop(at + dur + 0.02);
  }

  stamp(q = 1) {
    this.tone({ f0: 150, f1: 42, dur: 0.24, gain: 0.95 }); this.tone({ f0: 330, f1: 140, dur: 0.07, gain: 0.4, type: 'triangle' });
    this.noise({ f0: 2600, f1: 300, dur: 0.075, gain: 0.75 }); this.noise({ t: 0.004, f0: 500, f1: 120, dur: 0.18, gain: 0.5 });
    this.noise({ t: 0.09, type: 'bandpass', f0: 1900, f1: 3000, dur: 0.05, gain: 0.09 * q }); // sticky release
  }

  pad() { this.noise({ f0: 700, f1: 200, dur: 0.07, gain: 0.16 }); this.tone({ f0: 120, f1: 70, dur: 0.08, gain: 0.14 }); }

  sip() { this.noise({ type: 'bandpass', f0: 900, f1: 2300, q: 3.5, dur: 0.24, gain: 0.1, attack: 0.08, wet: 0 }); this.noise({ t: 0.05, type: 'bandpass', f0: 2600, f1: 3900, q: 5, dur: 0.17, gain: 0.05, attack: 0.05, wet: 0 }); }

  spill() { for (let i = 0; i < 4; i++) this.noise({ t: 0.03 + i * 0.045 + Math.random() * 0.03, type: 'bandpass', f0: 1100 + Math.random() * 900, f1: 500, q: 4, dur: 0.06, gain: 0.09 }); this.tone({ t: 0.02, f0: 520, f1: 900, dur: 0.06, gain: 0.03 }); }

  clunk() { this.tone({ f0: 620, f1: 410, dur: 0.07, gain: 0.09, type: 'triangle' }); this.noise({ f0: 900, f1: 260, dur: 0.06, gain: 0.14 }); }

  whoosh() { this.noise({ type: 'bandpass', f0: 350, f1: 900, q: 1.2, dur: 0.22, gain: 0.07, attack: 0.08, wet: 0 }); }

  paper(speed = 1) { this.noise({ type: 'bandpass', f0: 2400, f1: 5200, q: 0.6, dur: 0.24 / speed, gain: 0.11, attack: 0.05 }); this.noise({ t: 0.02, type: 'highpass', f0: 5500, f1: 3500, dur: 0.14, gain: 0.035, attack: 0.03 }); }

  settle() { this.noise({ type: 'bandpass', f0: 1500, f1: 700, q: 0.7, dur: 0.09, gain: 0.10, attack: 0.01 }); }

  slam() { this.tone({ f0: 90, f1: 30, dur: 0.4, gain: 1 }); this.noise({ f0: 1500, f1: 120, dur: 0.3, gain: 0.85 }); this.noise({ t: 0.05, type: 'highpass', f0: 3000, f1: 1600, dur: 0.35, gain: 0.08, attack: 0.05 }); for (let i = 0; i < 4; i++) this.tone({ t: 0.04 + i * 0.06, f0: 1700 + i * 230, f1: 1500, dur: 0.05, gain: 0.02 }); }

  fall() { this.tone({ f0: 900, f1: 260, dur: 0.5, gain: 0.05, attack: 0.2 }); this.noise({ type: 'bandpass', f0: 300, f1: 1300, dur: 0.5, gain: 0.1, attack: 0.4 }); }

  perfect(n) { const k = Math.pow(2, Math.min(n, 12) / 12); this.tone({ t: 0.05, f0: 880 * k, dur: 0.35, gain: 0.09 }); this.tone({ t: 0.11, f0: 1318 * k, dur: 0.45, gain: 0.08 }); }

  granted() { this.tone({ f0: 311, dur: 0.16, type: 'square', gain: 0.05 }); this.tone({ t: 0.16, f0: 233, dur: 0.34, type: 'square', gain: 0.055 }); }

  key() { this.noise({ type: 'bandpass', f0: 1800 + Math.random() * 1500, q: 1.5, dur: 0.03, gain: 0.012 + Math.random() * 0.012 }); }

  ring() { for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) this.tone({ t: k * 0.75 + i * 0.055, f0: i % 2 ? 1180 : 940, dur: 0.055, gain: 0.018, type: 'triangle' }); }

  slap() { this.noise({ type: 'bandpass', f0: 1500, f1: 700, q: 1.2, dur: 0.05, gain: 0.07 }); }

  // a recorded voice, heard from across the room
  streaker() {
    const c = this.ctx; if (!c || !this.voice) return; const s = c.createBufferSource(); s.buffer = this.voice; const g = c.createGain(); g.gain.value = 1; s.connect(g); g.connect(this.out); g.connect(this.rev); s.start();
  }

  stomp() { this.tone({ f0: 62, f1: 30, dur: 0.24, gain: 0.5 }); this.noise({ f0: 240, f1: 70, dur: 0.14, gain: 0.22 }); }

  trumpet() { for (const [d, g] of [[1, 0.07], [1.012, 0.05], [1.5, 0.04], [2.02, 0.03]]) { this.tone({ f0: 330 * d, f1: 610 * d, dur: 0.32, gain: g, type: 'sawtooth', attack: 0.06 }); this.tone({ t: 0.25, f0: 640 * d, f1: 470 * d, dur: 0.75, gain: g, type: 'sawtooth', attack: 0.04 }); } }

  crash() {
    this.tone({ f0: 130, f1: 34, dur: 0.35, gain: 1 }); this.noise({ f0: 3800, f1: 300, dur: 0.16, gain: 0.9 }); this.noise({ type: 'highpass', f0: 3200, f1: 5200, dur: 0.5, gain: 0.35 });
    for (let i = 0; i < 16; i++) { const t = 0.03 + Math.random() * 0.75; this.tone({ t, f0: 2300 + Math.random() * 4200, f1: 2100, dur: 0.05 + Math.random() * 0.09, gain: 0.05 * (1 - t), type: 'triangle' }); }
    for (let i = 0; i < 5; i++) this.tone({ t: 0.12 + i * 0.11 + Math.random() * 0.06, f0: 110, f1: 95, dur: 0.05, gain: 0.05, type: 'sawtooth' });
  }

  bell() { for (let i = 0; i < 3; i++) for (const [f, g] of [[660, 0.2], [1322, 0.1], [1985, 0.05]]) this.tone({ t: i * 0.28, f0: f, dur: 1.1, gain: g }); }
}
