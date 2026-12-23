// All sound is synthesised; there are no audio files.
let ac: AudioContext | null = null, out: GainNode, noiseBuf: AudioBuffer, amb: GainNode | null = null;
export const sound = {
  muted: false,
  unlock() {
    if (!ac) {
      try { ac = new AudioContext(); } catch { return; }
      const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = this.muted ? 0 : 0.8; out.connect(c).connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === "suspended") void ac.resume();
  },
  mute(m: boolean) { this.muted = m; if (ac) out.gain.value = m ? 0 : 0.8; },
  noise(dur: number, f0: number, f1: number, vol: number, type: BiquadFilterType = "lowpass", q = 0.8, delay = 0) {
    if (!ac) return; const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = "sine", delay = 0) {
    if (!ac) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  },
  shot(loud: boolean) { if (loud) { this.noise(0.09, 9000, 1500, 1.3, "lowpass"); this.noise(1.6, 1800, 90, 0.75); this.tone(150, 38, 0.34, 1.1); this.noise(2.2, 700, 120, 0.22, "lowpass", 0.8, 0.35); } else { this.noise(0.13, 5200, 500, 0.8); this.tone(125, 45, 0.18, 0.75); this.noise(0.6, 900, 120, 0.2); } },
  bolt() { this.noise(0.05, 3200, 1800, 0.28, "bandpass", 3); this.noise(0.06, 2300, 1300, 0.3, "bandpass", 3, 0.17); this.noise(0.05, 1900, 2600, 0.26, "bandpass", 3, 0.44); this.tone(900, 500, 0.04, 0.09, "square", 0.58); },
  dry() { this.tone(1500, 900, 0.03, 0.12, "square"); },
  reload() { this.noise(0.06, 1400, 900, 0.3, "bandpass", 3); this.noise(0.07, 1000, 1700, 0.35, "bandpass", 3, 0.75); this.bolt(); },
  flesh(head: boolean) { if (head) { this.tone(1250, 620, 0.09, 0.32, "triangle"); this.noise(0.12, 2600, 400, 0.6); } else this.noise(0.14, 900, 180, 0.7); },
  hit(kind: string) { if (kind === "metal") { this.tone(2300, 1500, 0.35, 0.14, "triangle"); this.noise(0.05, 5000, 2500, 0.2, "bandpass", 2); } else if (kind === "glass") { for (let i = 0; i < 6; i++) this.tone(2600 + Math.random() * 3800, 2200, 0.16, 0.07, "sine", i * 0.035); this.noise(0.2, 7000, 3500, 0.28, "highpass"); } else this.noise(0.1, 1800, 300, 0.35); },
  boom() { this.noise(2, 900, 45, 1.4); this.tone(85, 25, 0.9, 1.2); },
  crash() { this.noise(0.7, 1400, 90, 1.1); this.tone(110, 40, 0.5, 0.8); this.tone(420, 260, 0.9, 0.18, "square"); },
  bell() { for (const [f, v] of [[196, 0.5], [392, 0.26], [470, 0.18], [588, 0.12], [784, 0.08]]) this.tone(f, f * 0.996, 2.8, v); },
  whiz() { this.noise(0.22, 5200, 900, 0.4, "bandpass", 4); },
  hurt() { this.tone(170, 60, 0.3, 0.7, "sawtooth"); this.noise(0.25, 1200, 200, 0.7); },
  alarm() { for (let i = 0; i < 3; i++) this.tone(620, 880, 0.24, 0.1, "square", i * 0.3); },
  heart() { this.tone(62, 40, 0.12, 0.5); this.tone(56, 36, 0.12, 0.35, "sine", 0.2); },
  click() { this.tone(820, 700, 0.03, 0.09, "square"); },
  tick() { this.tone(1900, 1700, 0.018, 0.07, "square"); },
  win() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, f, 0.5, 0.14, "triangle", i * 0.12)); },
  lose() { [294, 247, 196].forEach((f, i) => this.tone(f, f * 0.98, 0.6, 0.16, "triangle", i * 0.2)); },
  ambience(kind: "wind" | "city" | "sea" | "party" | null) {
    if (!ac) return; if (amb) { const a = amb; a.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.6); setTimeout(() => a.disconnect(), 800); amb = null; } if (!kind) return;
    const g = amb = ac.createGain(); g.gain.value = 0.0001; g.gain.linearRampToValueAtTime(1, ac.currentTime + 2); g.connect(out);
    const layer = (f: number, q: number, v: number, rate: number, depth: number) => { const s = ac!.createBufferSource(), b = ac!.createBiquadFilter(), k = ac!.createGain(), l = ac!.createOscillator(), d = ac!.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; k.gain.value = v; l.frequency.value = rate; d.gain.value = v * depth; l.connect(d).connect(k.gain); s.connect(b).connect(k).connect(g); s.start(); l.start(); };
    if (kind === "wind") { layer(420, 1.2, 0.13, 0.11, 0.8); layer(900, 3, 0.035, 0.07, 0.9); } if (kind === "sea") { layer(380, 0.7, 0.13, 0.13, 0.9); layer(1500, 0.6, 0.02, 0.13, 0.9); } if (kind === "city" || kind === "party") layer(160, 0.6, 0.16, 0.05, 0.3);
    if (kind === "party") for (const [f, r] of [[55, 2.05], [82.5, 1.025]]) { const o = ac.createOscillator(), k = ac.createGain(), l = ac.createOscillator(), d = ac.createGain(); o.frequency.value = f; k.gain.value = 0.05; l.type = "sawtooth"; l.frequency.value = r; d.gain.value = -0.05; l.connect(d).connect(k.gain); o.connect(k).connect(g); o.start(); l.start(); }
  },
};
