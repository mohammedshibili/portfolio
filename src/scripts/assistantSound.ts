/**
 * Web Audio API synthesizer for the Ask Shibili! digital glass droplet chime.
 * Completely independent of the website's <audio> ambient music player.
 * Lazily creates one shared AudioContext after user interaction and disposes nodes cleanly.
 */

export const SOUND_STORAGE_KEY = 'ask-shibili-notifications-enabled';

export interface AssistantSoundController {
  isEnabled: () => boolean;
  setEnabled: (enabled: boolean, options?: { playPreview?: boolean }) => void;
  unlock: () => void;
  playGlassChime: () => boolean;
  getChimesPlayedCount: () => number;
}

export function createAssistantSoundController(): AssistantSoundController {
  let ctx: AudioContext | null = null;
  let enabled = true;
  let chimesPlayed = 0;

  try {
    const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (saved === 'false') enabled = false;
    else if (saved === 'true') enabled = true;
  } catch {
    // Graceful fallback when localStorage is unavailable or blocked.
  }

  const ensureContext = (): AudioContext | null => {
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      if (!ctx) {
        ctx = new AudioCtor();
      }
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  };

  const scheduleTone = (
    audioCtx: AudioContext,
    freqHz: number,
    startOffsetSec: number,
    durationSec: number,
    peakGain: number
  ) => {
    const startAt = audioCtx.currentTime + startOffsetSec;
    const stopAt = startAt + durationSec;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqHz, startAt);

    // Smooth micro-attack to avoid clicks, warm exponential glass fade
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(peakGain, startAt + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Already torn down.
      }
    };

    osc.start(startAt);
    osc.stop(stopAt + 0.015);
  };

  const playGlassChime = (): boolean => {
    if (!enabled) return false;
    const audioCtx = ensureContext();
    if (!audioCtx) return false;

    try {
      // Original two-note E5 -> B5 glass droplet resonance + delicate glass overtone
      scheduleTone(audioCtx, 659.25, 0.01, 0.19, 0.072);
      scheduleTone(audioCtx, 987.77, 0.092, 0.28, 0.054);
      scheduleTone(audioCtx, 1975.53, 0.092, 0.15, 0.011);
      chimesPlayed += 1;
      return true;
    } catch {
      return false;
    }
  };

  return {
    isEnabled: () => enabled,
    setEnabled: (nextEnabled: boolean, opts) => {
      enabled = Boolean(nextEnabled);
      try {
        window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
      } catch {
        // Ignore storage restrictions.
      }
      if (enabled) {
        ensureContext();
        if (opts?.playPreview) {
          playGlassChime();
        }
      }
    },
    unlock: () => {
      ensureContext();
    },
    playGlassChime,
    getChimesPlayedCount: () => chimesPlayed,
  };
}
