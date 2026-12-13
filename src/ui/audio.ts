/**
 * Soft sounds made with the Web Audio API (no sound files): footsteps and a quiet tune.
 * Off by default; it can only start after the player clicks, as browsers require.
 */
export interface Audio {
  setEnabled(on: boolean): void;
  step(): void;
}

/** A pentatonic scale sounds calm whatever order the notes come in. */
const NOTES = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3];

export function createAudio(): Audio {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let enabled = false;
  let tuneTimer = 0;
  let noise: AudioBuffer | null = null;

  function ensure(): AudioContext | null {
    if (ctx) return ctx;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    // A short burst of noise, reused for every footstep
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.08), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    return ctx;
  }

  function playNote(frequency: number, at: number, length: number, volume: number) {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  function playPhrase() {
    if (!ctx || !enabled || document.hidden) return;
    const start = ctx.currentTime + 0.05;
    for (let i = 0; i < 4; i++) {
      const note = NOTES[Math.floor(Math.random() * NOTES.length)] ?? 392;
      playNote(note, start + i * 0.6, 1.4, 0.035);
    }
    playNote(NOTES[0]! / 2, start, 2.4, 0.03); // a low root note under the phrase
  }

  return {
    setEnabled(on) {
      enabled = on;
      clearInterval(tuneTimer);
      if (!on) {
        void ctx?.suspend();
        return;
      }
      const audio = ensure();
      if (!audio) return;
      void audio.resume();
      playPhrase();
      tuneTimer = window.setInterval(playPhrase, 2600);
    },
    step() {
      if (!enabled || !ctx || !master || !noise) return;
      const source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 500 + Math.random() * 300;
      const gain = ctx.createGain();
      gain.gain.value = 0.12;
      source.connect(filter).connect(gain).connect(master);
      source.start();
    },
  };
}
