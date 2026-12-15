/**
 * Pure WebAudio API sound effects engine for Ghost in the Shell / Cyberpunk HUD.
 * Zero external audio assets; starts muted (OFF) until toggled by user gesture.
 */

let audioCtx: AudioContext | null = null;
let audioEnabled = false;
let lastHoverMs = 0;
let lastKeyMs = 0;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function isAudioEnabled(): boolean {
  return audioEnabled;
}

export function setAudioEnabled(next: boolean): boolean {
  audioEnabled = next;
  if (next) {
    getCtx();
    playClickLatch(true);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('cyber-audio-change', { detail: { enabled: audioEnabled } }));
  }
  return audioEnabled;
}

export function toggleAudio(): boolean {
  return setAudioEnabled(!audioEnabled);
}

/** Subtle high-tech mechanical micro-tick on hover */
export function playHoverTick(force = false): void {
  if (!audioEnabled && !force) return;
  const now = performance.now();
  if (!force && now - lastHoverMs < 55) return;
  lastHoverMs = now;

  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1750, t);
  osc.frequency.exponentialRampToValueAtTime(920, t + 0.02);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.028, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.028);
}

/** Tactile mechanical click latch on button presses and toggles */
export function playClickLatch(force = false): void {
  if (!audioEnabled && !force) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const osc = ctx.createOscillator();
  const click = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'square';
  osc.frequency.setValueAtTime(480, t);
  osc.frequency.exponentialRampToValueAtTime(190, t + 0.032);

  click.type = 'sine';
  click.frequency.setValueAtTime(1320, t);
  click.frequency.exponentialRampToValueAtTime(640, t + 0.024);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.036, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);

  osc.connect(gain);
  click.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  click.start(t);
  osc.stop(t + 0.042);
  click.stop(t + 0.042);
}

/** Terminal keystroke tick during typing or animated CLI line output */
export function playKeystroke(): void {
  if (!audioEnabled) return;
  const now = performance.now();
  if (now - lastKeyMs < 28) return;
  lastKeyMs = now;

  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1180 + Math.random() * 240, t);
  osc.frequency.exponentialRampToValueAtTime(520, t + 0.014);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.022, t + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.02);
}

/** Resonant sonar ping for real Ping/Jitter probes & network topology scans */
export function playSonarPing(): void {
  if (!audioEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1240, t);
  osc.frequency.exponentialRampToValueAtTime(860, t + 0.24);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.055, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.3);
}

/** Pitch-scaling turbine hum during Speed & Bandwidth diagnostic */
export function playTurbineHum(progress = 0): void {
  if (!audioEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const clamped = Math.max(0, Math.min(1, progress));
  const freq = 115 + clamped * 260;

  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, t);
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq * 0.5, t);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(420 + clamped * 600, t);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.032, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

  osc.connect(filter);
  sub.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(t);
  sub.start(t);
  osc.stop(t + 0.1);
  sub.stop(t + 0.1);
}

/** Laser shield burst when neutralizing or inspecting packets accurately */
export function playLaserShield(): void {
  if (!audioEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const sweep = ctx.createOscillator();
  const chime = ctx.createOscillator();
  const gain = ctx.createGain();

  sweep.type = 'sawtooth';
  sweep.frequency.setValueAtTime(940, t);
  sweep.frequency.exponentialRampToValueAtTime(260, t + 0.14);

  chime.type = 'sine';
  chime.frequency.setValueAtTime(660, t);
  chime.frequency.exponentialRampToValueAtTime(990, t + 0.14);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2200, t);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.05, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

  sweep.connect(filter);
  chime.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  sweep.start(t);
  chime.start(t);
  sweep.stop(t + 0.17);
  chime.stop(t + 0.17);
}

/** Breach alarm & sub-bass pulse on security policy error or timeout */
export function playBreachAlarm(): void {
  if (!audioEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const siren = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  siren.type = 'sawtooth';
  siren.frequency.setValueAtTime(240, t);
  siren.frequency.setValueAtTime(165, t + 0.14);
  siren.frequency.exponentialRampToValueAtTime(95, t + 0.36);

  sub.type = 'sine';
  sub.frequency.setValueAtTime(92, t);
  sub.frequency.exponentialRampToValueAtTime(38, t + 0.36);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(640, t);
  filter.frequency.exponentialRampToValueAtTime(160, t + 0.38);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.095, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);

  siren.connect(filter);
  sub.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  siren.start(t);
  sub.start(t);
  siren.stop(t + 0.42);
  sub.stop(t + 0.42);
}

/** Futuristic completion chord */
export function playSuccessChime(): void {
  if (!audioEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    const start = t + idx * 0.055;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.045, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  });
}
