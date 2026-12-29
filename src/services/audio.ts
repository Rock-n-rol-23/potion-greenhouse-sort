/**
 * Procedural sound. No audio files: everything is synthesised with WebAudio after the first tap.
 * Music and effects pause when the page loses focus or an ad is on screen.
 */

type Wave = OscillatorType;

export class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicOn = true;
  private soundOn = true;
  private started = false;
  private paused = false;
  private musicTimer = 0;
  private step = 0;

  get ready(): boolean {
    return this.started;
  }

  /** Must be called from a user gesture. Safe to call more than once. */
  unlock(): void {
    if (this.started) {
      void this.ctx?.resume();
      return;
    }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.25;
    this.sfxGain.gain.value = 0.9;
    this.musicGain.connect(this.master);
    this.sfxGain.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.started = true;
    this.applyMute();
    if (this.musicOn) this.startMusic();
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    this.applyMute();
    if (on && this.started && !this.paused) this.startMusic();
    if (!on) this.stopMusic();
  }

  setSound(on: boolean): void {
    this.soundOn = on;
    this.applyMute();
  }

  /** Platform mute, ads and a hidden tab all land here. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx) return;
    if (paused) {
      void this.ctx.suspend();
      this.stopMusic();
    } else {
      void this.ctx.resume();
      if (this.musicOn) this.startMusic();
    }
  }

  private applyMute(): void {
    if (!this.master || !this.musicGain || !this.sfxGain) return;
    this.musicGain.gain.value = this.musicOn ? 0.25 : 0;
    this.sfxGain.gain.value = this.soundOn ? 0.9 : 0;
  }

  private tone(freq: number, dur: number, type: Wave, gain: number, dest: GainNode, slide = 0): void {
    if (!this.ctx || this.paused) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, freq: number, gain: number): void {
    if (!this.ctx || !this.sfxGain || this.paused || !this.soundOn) return;
    const t = this.ctx.currentTime;
    const buffer = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
  }

  select(): void {
    if (!this.sfxGain || !this.soundOn) return;
    this.tone(620, 0.08, 'sine', 0.08, this.sfxGain, 80);
  }

  invalid(): void {
    if (!this.sfxGain || !this.soundOn) return;
    this.tone(180, 0.12, 'triangle', 0.1, this.sfxGain, -40);
  }

  pour(): void {
    this.noise(0.24, 240, 0.18);
  }

  /** Combo climbs a pentatonic scale, up to five steps. */
  complete(combo: number): void {
    if (!this.sfxGain || !this.soundOn) return;
    const scale = [523, 587, 659, 784, 880];
    const freq = scale[Math.min(4, Math.max(0, combo - 1))]!;
    this.tone(freq, 0.28, 'sine', 0.16, this.sfxGain);
    this.tone(freq * 2, 0.18, 'triangle', 0.05, this.sfxGain);
  }

  bloom(): void {
    if (!this.sfxGain || !this.soundOn) return;
    this.tone(392, 0.35, 'sine', 0.08, this.sfxGain);
    this.tone(494, 0.4, 'sine', 0.07, this.sfxGain);
    this.tone(587, 0.45, 'triangle', 0.05, this.sfxGain);
  }

  win(): void {
    if (!this.sfxGain || !this.soundOn) return;
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.sfxGain && this.tone(f, 0.28, 'sine', 0.12, this.sfxGain), i * 140);
    });
  }

  click(): void {
    if (!this.sfxGain || !this.soundOn) return;
    this.tone(440, 0.06, 'square', 0.04, this.sfxGain);
  }

  private startMusic(): void {
    if (this.musicTimer || !this.musicOn) return;
    const tick = (): void => {
      if (!this.musicGain || !this.musicOn || this.paused) return;
      const melody = [392, 440, 523, 440, 392, 330, 349, 392];
      const bass = [196, 196, 165, 175];
      const note = melody[this.step % melody.length]!;
      this.tone(note, 0.42, 'sine', 0.045, this.musicGain);
      if (this.step % 2 === 0) this.tone(bass[(this.step / 2) % bass.length]!, 0.7, 'triangle', 0.03, this.musicGain);
      this.step++;
      this.musicTimer = window.setTimeout(tick, 480);
    };
    tick();
  }

  private stopMusic(): void {
    if (this.musicTimer) window.clearTimeout(this.musicTimer);
    this.musicTimer = 0;
  }
}

export const audio = new AudioBus();
