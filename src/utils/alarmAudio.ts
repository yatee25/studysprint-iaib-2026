import {
  AlarmSoundId,
  CompletedFocusPhaseInfo,
  FocusAlarmSettings,
  FocusTimerMode,
} from '../types/study';

export interface AlarmSoundOption {
  id: AlarmSoundId;
  label: string;
  description: string;
}

export const ALARM_SOUND_OPTIONS: ReadonlyArray<AlarmSoundOption> = [
  {
    id: 'crystal-chime',
    label: 'Crystal Chime',
    description: 'Clear ascending major triad bell',
  },
  {
    id: 'warm-bell',
    label: 'Warm Bell',
    description: 'Resonant studio chime harmonic',
  },
  {
    id: 'soft-marimba',
    label: 'Soft Marimba',
    description: 'Gentle acoustic double-note chime',
  },
  {
    id: 'zen-bowl',
    label: 'Zen Bowl',
    description: 'Calm airy fifth resonance',
  },
];

export const VALID_ALARM_SOUND_IDS: ReadonlySet<AlarmSoundId> = new Set(
  ALARM_SOUND_OPTIONS.map((o) => o.id)
);

export const DEFAULT_ALARM_SETTINGS: FocusAlarmSettings = {
  enabled: true,
  volume: 0.75,
  focusSound: 'crystal-chime',
  breakSound: 'soft-marimba',
  repeatUntilStopped: false,
  browserNotificationsEnabled: false,
};

export function sanitizeAlarmSettings(raw: unknown): FocusAlarmSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_ALARM_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_ALARM_SETTINGS.enabled;
  const rawVol = typeof obj.volume === 'number' && Number.isFinite(obj.volume)
    ? obj.volume
    : DEFAULT_ALARM_SETTINGS.volume;
  const volume = Math.max(0, Math.min(1, Math.round(rawVol * 100) / 100));

  const focusSound: AlarmSoundId =
    typeof obj.focusSound === 'string' && VALID_ALARM_SOUND_IDS.has(obj.focusSound as AlarmSoundId)
      ? (obj.focusSound as AlarmSoundId)
      : DEFAULT_ALARM_SETTINGS.focusSound;

  const breakSound: AlarmSoundId =
    typeof obj.breakSound === 'string' && VALID_ALARM_SOUND_IDS.has(obj.breakSound as AlarmSoundId)
      ? (obj.breakSound as AlarmSoundId)
      : DEFAULT_ALARM_SETTINGS.breakSound;

  const repeatUntilStopped =
    typeof obj.repeatUntilStopped === 'boolean'
      ? obj.repeatUntilStopped
      : DEFAULT_ALARM_SETTINGS.repeatUntilStopped;

  const browserNotificationsEnabled =
    typeof obj.browserNotificationsEnabled === 'boolean'
      ? obj.browserNotificationsEnabled
      : DEFAULT_ALARM_SETTINGS.browserNotificationsEnabled;

  return {
    enabled,
    volume,
    focusSound,
    breakSound,
    repeatUntilStopped,
    browserNotificationsEnabled,
  };
}

/**
 * Resolves which pleasant alarm sound plays for a completed timer mode.
 * Focus sessions and breaks each use their own configurable sound (distinct by default).
 */
export function resolveAlarmSoundForMode(
  mode: FocusTimerMode,
  settings: FocusAlarmSettings
): AlarmSoundId {
  return mode === 'focus' ? settings.focusSound : settings.breakSound;
}

/**
 * Pure deduplication check: determines whether an audible alarm should trigger for a runId.
 */
export function shouldTriggerAlarmForRun(
  runId: string | null,
  alreadyTriggeredRunIds: ReadonlySet<string>,
  settings: FocusAlarmSettings
): boolean {
  if (!runId) return false;
  if (!settings.enabled || settings.volume <= 0) return false;
  if (alreadyTriggeredRunIds.has(runId)) return false;
  return true;
}

/**
 * Builds consistent completion headlines and browser notification copy for Focus vs Break completion.
 */
export function getCompletionNotificationCopy(completed: CompletedFocusPhaseInfo): {
  title: string;
  body: string;
} {
  if (completed.mode === 'focus') {
    const breakLabel =
      completed.recommendedNextMode === 'longBreak' ? 'a long break' : 'a short break';
    return {
      title: 'Focus session complete!',
      body: `Logged ${completed.durationMinutes}m of ${completed.subject} to your Study Journal. Time for ${breakLabel}.`,
    };
  }
  return {
    title: 'Break finished!',
    body: `Your ${completed.durationMinutes}-minute break is over — ready to start your next focus sprint.`,
  };
}

export type BrowserNotificationPermissionState = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): BrowserNotificationPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * Requests notification permission ONLY when the user explicitly opts in and permission is still 'default'.
 * Never repeatedly prompts once granted or denied.
 */
export async function requestBrowserNotificationPermissionOnce(): Promise<BrowserNotificationPermissionState> {
  const current = getBrowserNotificationPermission();
  if (current !== 'default') {
    return current;
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return getBrowserNotificationPermission();
  }
}

export function showCompletionBrowserNotification(
  completed: CompletedFocusPhaseInfo,
  enabled: boolean
): boolean {
  if (!enabled) return false;
  if (getBrowserNotificationPermission() !== 'granted') return false;
  try {
    const { title, body } = getCompletionNotificationCopy(completed);
    new Notification(title, {
      body,
      tag: `studysprint-focus-${completed.runId}`,
      silent: false,
    });
    return true;
  } catch {
    return false;
  }
}

// =========================================================================
// Pleasant Web Audio Synthesizer (zero harsh buzzes, unlocked on gesture)
// =========================================================================

let sharedAudioCtx: AudioContext | null = null;
const activeNodes = new Set<AudioNode>();

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return ctor ?? null;
}

/**
 * Must be called inside a user interaction (Start, Resume, Preview, Toggle) so browsers allow
 * scheduled alarm playback when the timer finishes (even from a background tab).
 */
export function unlockAlarmAudioContext(): boolean {
  try {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return false;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Immediately silences any currently ringing oscillators or envelopes.
 */
export function stopAllAlarmAudio(): void {
  for (const node of activeNodes) {
    try {
      if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
        (node as OscillatorNode).stop();
      }
      node.disconnect();
    } catch {
      // Node may have already ended cleanly
    }
  }
  activeNodes.clear();
}

interface ToneStep {
  delaySec: number;
  freqHz: number;
  durationSec: number;
  type: OscillatorType;
  gainScale: number;
  overtoneMultiplier?: number;
}

function getPatternForSound(soundId: AlarmSoundId, variant: 'focus' | 'break'): ToneStep[] {
  const shift = variant === 'break' ? 0.89 : 1.0; // gentle lower cadence for break finish
  switch (soundId) {
    case 'crystal-chime':
      return variant === 'focus'
        ? [
            { delaySec: 0.0, freqHz: 523.25, durationSec: 0.55, type: 'sine', gainScale: 0.85, overtoneMultiplier: 2 },
            { delaySec: 0.16, freqHz: 659.25, durationSec: 0.6, type: 'sine', gainScale: 0.85, overtoneMultiplier: 2 },
            { delaySec: 0.32, freqHz: 783.99, durationSec: 0.7, type: 'sine', gainScale: 0.9, overtoneMultiplier: 2 },
            { delaySec: 0.5, freqHz: 1046.5, durationSec: 0.95, type: 'sine', gainScale: 0.75, overtoneMultiplier: 1.5 },
          ]
        : [
            { delaySec: 0.0, freqHz: 659.25, durationSec: 0.5, type: 'sine', gainScale: 0.8, overtoneMultiplier: 2 },
            { delaySec: 0.2, freqHz: 523.25, durationSec: 0.6, type: 'sine', gainScale: 0.8, overtoneMultiplier: 2 },
            { delaySec: 0.42, freqHz: 783.99, durationSec: 0.85, type: 'sine', gainScale: 0.75 },
          ];

    case 'warm-bell':
      return [
        { delaySec: 0.0, freqHz: 440 * shift, durationSec: 0.95, type: 'sine', gainScale: 0.85, overtoneMultiplier: 2 },
        { delaySec: 0.04, freqHz: 659.25 * shift, durationSec: 0.9, type: 'triangle', gainScale: 0.45 },
        { delaySec: 0.45, freqHz: 554.37 * shift, durationSec: 1.05, type: 'sine', gainScale: 0.8, overtoneMultiplier: 2 },
      ];

    case 'soft-marimba':
      return variant === 'focus'
        ? [
            { delaySec: 0.0, freqHz: 587.33, durationSec: 0.28, type: 'triangle', gainScale: 0.95 },
            { delaySec: 0.14, freqHz: 739.99, durationSec: 0.3, type: 'triangle', gainScale: 0.9 },
            { delaySec: 0.28, freqHz: 880.0, durationSec: 0.48, type: 'sine', gainScale: 0.9 },
          ]
        : [
            { delaySec: 0.0, freqHz: 493.88, durationSec: 0.3, type: 'triangle', gainScale: 0.9 },
            { delaySec: 0.18, freqHz: 587.33, durationSec: 0.36, type: 'triangle', gainScale: 0.85 },
            { delaySec: 0.38, freqHz: 440.0, durationSec: 0.55, type: 'sine', gainScale: 0.8 },
          ];

    case 'zen-bowl':
      return [
        { delaySec: 0.0, freqHz: 349.23 * shift, durationSec: 1.45, type: 'sine', gainScale: 0.8, overtoneMultiplier: 1.5 },
        { delaySec: 0.08, freqHz: 523.25 * shift, durationSec: 1.35, type: 'sine', gainScale: 0.55 },
        { delaySec: 0.65, freqHz: 698.46 * shift, durationSec: 1.15, type: 'sine', gainScale: 0.45 },
      ];
  }
}

/**
 * Plays a single pleasant notification chime using Web Audio API.
 * Returns { played, blocked } cleanly without throwing.
 */
export async function playAlarmToneOnce(
  soundId: AlarmSoundId,
  volume: number,
  variant: 'focus' | 'break' = 'focus'
): Promise<{ played: boolean; blocked: boolean }> {
  const safeVol = Math.max(0, Math.min(1, volume));
  if (safeVol <= 0) {
    return { played: false, blocked: false };
  }

  try {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) {
      return { played: false, blocked: false };
    }

    // Avoid triggering Chromium autoplay console warning when no user gesture has occurred yet
    const userActivation = (
      navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }
    ).userActivation;
    if (!sharedAudioCtx && userActivation && userActivation.hasBeenActive === false) {
      return { played: false, blocked: true };
    }

    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      try {
        await sharedAudioCtx.resume();
      } catch {
        return { played: false, blocked: true };
      }
    }
    if (sharedAudioCtx.state !== 'running') {
      return { played: false, blocked: true };
    }

    const ctx = sharedAudioCtx;
    const now = ctx.currentTime + 0.02;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(safeVol * 0.28, now);
    masterGain.connect(ctx.destination);
    activeNodes.add(masterGain);

    const steps = getPatternForSound(soundId, variant);
    let maxEndSec = 0;

    for (const step of steps) {
      const startTime = now + step.delaySec;
      const endTime = startTime + step.durationSec;
      maxEndSec = Math.max(maxEndSec, step.delaySec + step.durationSec);

      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = step.type;
      osc.frequency.setValueAtTime(step.freqHz, startTime);

      // Gentle click-free attack and warm exponential release
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(step.gainScale, startTime + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc.connect(env);
      env.connect(masterGain);
      activeNodes.add(osc);
      activeNodes.add(env);

      osc.start(startTime);
      osc.stop(endTime + 0.02);
      osc.onended = () => {
        activeNodes.delete(osc);
        activeNodes.delete(env);
      };

      if (step.overtoneMultiplier) {
        const overtone = ctx.createOscillator();
        const overtoneEnv = ctx.createGain();
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(step.freqHz * step.overtoneMultiplier, startTime);
        overtoneEnv.gain.setValueAtTime(0.0001, startTime);
        overtoneEnv.gain.linearRampToValueAtTime(step.gainScale * 0.22, startTime + 0.015);
        overtoneEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + step.durationSec * 0.65);

        overtone.connect(overtoneEnv);
        overtoneEnv.connect(masterGain);
        activeNodes.add(overtone);
        activeNodes.add(overtoneEnv);

        overtone.start(startTime);
        overtone.stop(startTime + step.durationSec * 0.68);
        overtone.onended = () => {
          activeNodes.delete(overtone);
          activeNodes.delete(overtoneEnv);
        };
      }
    }

    window.setTimeout(() => {
      activeNodes.delete(masterGain);
      try {
        masterGain.disconnect();
      } catch {
        // already disconnected
      }
    }, Math.ceil((maxEndSec + 0.25) * 1000));

    return { played: true, blocked: false };
  } catch {
    return { played: false, blocked: true };
  }
}
