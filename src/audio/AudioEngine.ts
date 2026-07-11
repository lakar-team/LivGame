// Procedural audio via the Web Audio API — no asset files, so nothing to
// license, host, or sync through the Drive build mirror. If real audio is ever
// wanted, swap the SFX methods for AudioBufferSourceNodes loaded from public/.

type Ctor = typeof AudioContext;

// Note frequencies as semitone offsets from A4 (440 Hz).
const A4 = 440;
const nt = (semis: number) => A4 * Math.pow(2, semis / 12);
const A2 = nt(-24);
const F2 = nt(-28);
const D3 = nt(-19);
const E3 = nt(-17);
const F3 = nt(-16);
const A3 = nt(-12);
const C4 = nt(-9);
const D4 = nt(-7);
const E4 = nt(-5);
const F4 = nt(-4);
const Gs4 = nt(-1);
const A4n = nt(0);
const B4 = nt(2);
const C5 = nt(3);
const D5 = nt(5);
const E5 = nt(7);

// An 8-bar minor-key carnival waltz (3 beats/bar), looped.
const BASS = [A2, A2, D3, E3, A2, F2, E3, A2];
const CHORDS: number[][] = [
  [A3, C4, E4],
  [A3, C4, E4],
  [D4, F4, A4n],
  [E4, Gs4, B4],
  [A3, C4, E4],
  [F4, A4n, C5],
  [E4, Gs4, B4],
  [A3, C4, E4],
];
// Melody, one entry per beat (0 = rest).
const MELODY = [
  E5, C5, A4n,
  B4, C5, D5,
  A4n, D5, A4n,
  B4, E5, B4,
  E5, C5, A4n,
  C5, A4n, F4,
  B4, E5, D5,
  A4n, 0, 0,
];

const BEAT_DUR = 0.44; // ~136 BPM

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private muted = false;
  private musicPlaying = false;
  private beat = 0;
  private nextNoteTime = 0;
  private scheduler: number | null = null;

  /** Lazily create the context; must first run inside a user gesture. */
  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctx: Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: Ctor }).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.4;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  /** Call from the first user interaction to satisfy autoplay policy. */
  unlock(): void {
    this.ensure();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      const len = Math.floor(ctx.sampleRate * 2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;
    }
    return this.noise;
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    start: number,
    dur: number,
    peak: number,
    dest: AudioNode,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  // --- SFX ------------------------------------------------------------------

  click(): void {
    const ctx = this.ensure();
    this.playTone(760, "square", ctx.currentTime, 0.06, 0.22, this.sfxGain!);
  }

  select(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    this.playTone(520, "triangle", t, 0.06, 0.2, this.sfxGain!);
    this.playTone(780, "triangle", t + 0.05, 0.07, 0.2, this.sfxGain!);
  }

  /** Chirpy three-note blip for Caine "speaking". */
  caine(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    [C5, E5, nt(10)].forEach((f, i) =>
      this.playTone(f, "triangle", t + i * 0.09, 0.16, 0.14, this.sfxGain!),
    );
  }

  /** Portal whoosh for the fall. */
  whoosh(dur = 1.4): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoise(ctx);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(1800, t + dur * 0.6);
    bp.frequency.exponentialRampToValueAtTime(200, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.45, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain!);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** Bright pop for grabbing a gumball. */
  pickup(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    this.playTone(nt(15), "sine", t, 0.08, 0.26, this.sfxGain!);
    this.playTone(nt(19), "sine", t + 0.05, 0.1, 0.2, this.sfxGain!);
  }

  /** Low bonk when the taffy spinner clips a player. */
  bonk(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  /** Ascending victory arpeggio. */
  fanfare(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    [nt(0), nt(4), nt(7), nt(12)].forEach((f, i) =>
      this.playTone(f, "triangle", t + i * 0.13, 0.22, 0.22, this.sfxGain!),
    );
    // closing chord
    [nt(12), nt(16), nt(19)].forEach((f) =>
      this.playTone(f, "triangle", t + 0.55, 0.7, 0.14, this.sfxGain!),
    );
  }

  /** Comedic descending "wah-wah" for a loss. */
  fail(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    this.playTone(nt(-5), "triangle", t, 0.32, 0.24, this.sfxGain!);
    this.playTone(nt(-6), "triangle", t + 0.35, 0.34, 0.24, this.sfxGain!);
    this.playTone(nt(-8), "triangle", t + 0.72, 0.7, 0.24, this.sfxGain!);
  }

  /** Landing impact. */
  thud(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.6, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(t);
    osc.stop(t + 0.4);

    const src = ctx.createBufferSource();
    src.buffer = this.getNoise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 500;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.3, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxGain!);
    src.start(t);
    src.stop(t + 0.15);
  }

  // --- Music loop -----------------------------------------------------------

  startMusic(): void {
    const ctx = this.ensure();
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.beat = 0;
    this.nextNoteTime = ctx.currentTime + 0.15;
    this.scheduler = window.setInterval(() => this.schedule(), 40);
  }

  stopMusic(): void {
    this.musicPlaying = false;
    if (this.scheduler !== null) {
      window.clearInterval(this.scheduler);
      this.scheduler = null;
    }
  }

  private schedule(): void {
    if (!this.ctx) return;
    // Schedule any beats falling within the lookahead window.
    while (this.nextNoteTime < this.ctx.currentTime + 0.2) {
      this.scheduleBeat(this.beat, this.nextNoteTime);
      this.nextNoteTime += BEAT_DUR;
      this.beat = (this.beat + 1) % MELODY.length;
    }
  }

  private scheduleBeat(i: number, t: number): void {
    const music = this.musicGain!;
    // melody (music-box triangle)
    const mel = MELODY[i];
    if (mel > 0) this.playTone(mel, "triangle", t, BEAT_DUR * 0.9, 0.16, music);

    const bar = Math.floor(i / 3) % BASS.length;
    const beatInBar = i % 3;
    if (beatInBar === 0) {
      // downbeat bass ("oom")
      this.playTone(BASS[bar], "sine", t, BEAT_DUR * 1.1, 0.22, music);
    } else {
      // off-beat chord stabs ("pah-pah")
      for (const f of CHORDS[bar]) {
        this.playTone(f, "triangle", t, BEAT_DUR * 0.45, 0.05, music);
      }
    }
  }
}

export const audio = new AudioEngine();
