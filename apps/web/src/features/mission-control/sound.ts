/** Tiny synthesized cues; no audio files, no dependency, and silent unless asked. */
let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  return context;
}

function tone(at: number, frequency: number, duration: number, gain: number): void {
  const ctx = audio();
  if (!ctx) return;
  const oscillator = ctx.createOscillator();
  const volume = ctx.createGain();
  oscillator.type = "square";
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0.0001, ctx.currentTime + at);
  volume.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + at + 0.01);
  volume.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + duration);
  oscillator.connect(volume).connect(ctx.destination);
  oscillator.start(ctx.currentTime + at);
  oscillator.stop(ctx.currentTime + at + duration + 0.02);
}

export const sounds = {
  approve(): void {
    tone(0, 660, 0.09, 0.05);
    tone(0.07, 880, 0.12, 0.04);
  },
  milestone(): void {
    [523, 659, 784, 1046].forEach((frequency, index) => tone(index * 0.09, frequency, 0.14, 0.045));
  },
  cleared(): void {
    [523, 659, 784, 1046, 1318].forEach((frequency, index) => tone(index * 0.1, frequency, 0.2, 0.05));
  },
};

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}
