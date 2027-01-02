import { hostAudio } from '../platform/adapter'

// D major pentatonic. Each partial has its own attack and natural decay.
const scale = [293.665, 329.628, 369.994, 440, 493.883]

function note(bus: AudioNode, time: number, hz: number, volume: number, length: number,
              attack = 0.009, pitchEnd = hz) {
  const ctx = bus.context
  const tone = ctx.createOscillator()
  const envelope = ctx.createGain()
  tone.frequency.setValueAtTime(hz, time)
  if (pitchEnd !== hz) tone.frequency.exponentialRampToValueAtTime(pitchEnd, time + length)
  envelope.gain.setValueAtTime(0, time)
  envelope.gain.linearRampToValueAtTime(volume, time + attack)
  envelope.gain.exponentialRampToValueAtTime(0.00005, time + length)
  envelope.gain.linearRampToValueAtTime(0, time + length + 0.01)
  tone.connect(envelope).connect(bus)
  tone.start(time)
  tone.stop(time + length + 0.015)
}

// Render the original loop once. No timer or frame-by-frame music scheduling.
async function moonLoop() {
  const rate = 24000
  const bar = 4
  const roots = [0, 4, 1, 3, 4, 2, 1, 3]
  const ctx = new OfflineAudioContext(1, rate * bar * roots.length, rate)
  const sink = ctx.destination
  roots.forEach((root, i) => {
    const t = i * bar
    const low = scale[root] / 2
    const high = scale[(root + 2) % scale.length]
    note(sink, t, low, 0.16, 3.92, 0.46)
    note(sink, t + 0.08, high, 0.079, 3.83, 0.65)
    note(sink, t + 0.09, high * 1.003, 0.064, 3.82, 0.78)
    // Sparse high notes drift in and out over the sustained chord.
    const steps = i % 3 === 1 ? [1, 5] : [0, 3, 4]
    for (const step of steps) {
      const hz = scale[(root + step + i) % scale.length] * (step === 3 ? 2 : 1)
      const when = t + step * 0.5 + 0.04
      note(sink, when, hz, 0.082, 3.92 - (when - t), 0.055)
      note(sink, when, hz * 2.004, 0.017, 0.7)
    }
  })
  return ctx.startRendering()
}

export class AudioEngine {
  private ctx?: AudioContext
  private musicBus?: GainNode
  private sfx?: GainNode
  private music = true
  private sounds = true
  private paused = false
  private blurred = false
  private loopStarted = false

  private get musicOn() { return this.music && !hostAudio.music }
  private get soundsOn() { return this.sounds && !hostAudio.sfx }

  private get silent() {
    return this.paused || this.blurred || document.hidden || hostAudio.muted
  }

  // This is the sole entry point for context creation. Call on a trusted gesture.
  unlock() {
    if (!this.ctx) {
      try {
        const ctx = this.ctx = new AudioContext()
        this.musicBus = ctx.createGain()
        this.sfx = ctx.createGain()
        this.musicBus.connect(ctx.destination)
        this.sfx.connect(ctx.destination)
        this.musicBus.gain.value = this.musicOn ? 0.25 : 0
        this.sfx.gain.value = this.soundsOn ? 1 : 0
        if (import.meta.env.VITE_PLATFORM !== 'gamepix') {
          window.addEventListener('blur', () => { this.blurred = true; this.sync() })
          window.addEventListener('focus', () => { this.blurred = false; this.sync() })
        }
        document.addEventListener('visibilitychange', () => this.sync())
        window.addEventListener('pgs-audio-policy', () => this.levels())
      } catch { return }
    }
    this.sync()
  }

  private sync() {
    const ctx = this.ctx
    if (!ctx || ctx.state === 'closed') return
    if (this.silent || (!this.musicOn && !this.soundsOn)) {
      void ctx.suspend().catch(() => {})
      return
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    if (!this.loopStarted && this.musicOn) {
      this.loopStarted = true
      void moonLoop().then(buffer => {
        if (!this.musicBus || ctx.state === 'closed') return
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.loop = true
        source.connect(this.musicBus)
        source.start()
      }).catch(() => { /* Offline rendering unavailable. Keep live effects. */ })
    }
  }

  settings(music: boolean, sounds: boolean) {
    this.music = music
    this.sounds = sounds
    this.levels()
  }

  private levels() {
    const now = this.ctx?.currentTime ?? 0
    this.musicBus?.gain.setTargetAtTime(this.musicOn ? 0.25 : 0, now, 0.025)
    this.sfx?.gain.setTargetAtTime(this.soundsOn ? 1 : 0, now, 0.008)
    this.sync()
  }

  pause(paused: boolean) {
    this.paused = paused
    this.sync()
  }

  private get bus() { return this.sfx && this.soundsOn && !this.silent ? this.sfx : undefined }

  tap() {
    const bus = this.bus
    if (bus) note(bus, bus.context.currentTime, 560, 0.065, 0.095, 0.004, 420)
  }

  pour() {
    const bus = this.bus
    if (!bus) return
    const ctx = bus.context
    const t = ctx.currentTime
    const noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.25), ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const stream = ctx.createBufferSource()
    stream.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.8
    filter.frequency.setValueAtTime(820, t)
    filter.frequency.linearRampToValueAtTime(1800, t + 0.15)
    filter.frequency.linearRampToValueAtTime(650, t + 0.25)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.19, t + 0.042)
    gain.gain.linearRampToValueAtTime(0, t + 0.25)
    stream.connect(filter).connect(gain).connect(bus)
    stream.start(t)
    for (const delay of [0, 0.066, 0.113, 0.194]) {
      const hz = 290 + Math.random() * 230
      note(bus, t + delay, hz, 0.053, 0.081, 0.006, hz * 1.7)
    }
  }

  complete(combo = 1) {
    const bus = this.bus
    if (!bus) return
    const hz = 2 * scale[Math.max(0, Math.floor(combo) - 1) % scale.length]
    const t = bus.context.currentTime
    note(bus, t, hz, 0.135, 0.74)
    note(bus, t, hz * 2.009, 0.04, 0.39)
    note(bus, t, hz * 2.81, 0.015, 0.17)
  }

  chime() {
    const bus = this.bus
    if (!bus) return
    const t = bus.context.currentTime
    ;[0, 2, 3].forEach((degree, i) => note(bus, t + i * 0.037, scale[degree], 0.061, 0.95, 0.12))
  }

  phase() {
    const bus = this.bus
    if (!bus) return
    const t = bus.context.currentTime
    note(bus, t, scale[1] * 2, 0.055, 0.81, 0.016)
    note(bus, t, scale[1] * 4.01, 0.014, 0.4, 0.009)
  }

  constellation() {
    const bus = this.bus
    if (!bus) return
    const t = bus.context.currentTime
    ;[0, 2, 3].forEach((degree, i) => {
      note(bus, t + i * 0.105, scale[degree] * 2, 0.061, 0.76, 0.025)
    })
  }

  win() {
    const bus = this.bus
    if (!bus) return
    const t = bus.context.currentTime
    for (const [start, hz] of [[0, scale[2]], [0.14, scale[4]], [0.33, scale[3]],
      [0.52, scale[1] * 2], [0.71, scale[0] * 2]]) {
      note(bus, t + start, hz, 0.097, 1.19 - start)
      note(bus, t + start, hz * 2, 0.023, 0.32)
    }
  }
}
