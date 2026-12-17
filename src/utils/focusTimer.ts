import {
  CompletedFocusPhaseInfo,
  FocusTimerMode,
  FocusTimerSettings,
  FocusTimerState,
} from '../types/study';
import { createStableId } from './storage';

export const DEFAULT_FOCUS_SETTINGS: FocusTimerSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
};

export function clampDuration(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  const rounded = Math.round(value);
  if (rounded < min || rounded > max) return fallback;
  return rounded;
}

export function getModeDurationMinutes(
  mode: FocusTimerMode,
  settings: FocusTimerSettings
): number {
  switch (mode) {
    case 'focus':
      return settings.focusMinutes;
    case 'shortBreak':
      return settings.shortBreakMinutes;
    case 'longBreak':
      return settings.longBreakMinutes;
  }
}

export function getModeDurationMs(
  mode: FocusTimerMode,
  settings: FocusTimerSettings
): number {
  return getModeDurationMinutes(mode, settings) * 60 * 1000;
}

export function getModeLabel(mode: FocusTimerMode): string {
  switch (mode) {
    case 'focus':
      return 'Focus Session';
    case 'shortBreak':
      return 'Short Break';
    case 'longBreak':
      return 'Long Break';
  }
}

export function getNextRecommendedMode(
  completedFocusCount: number,
  sessionsBeforeLongBreak = DEFAULT_FOCUS_SETTINGS.sessionsBeforeLongBreak
): FocusTimerMode {
  const cadence = Math.max(1, Math.round(sessionsBeforeLongBreak));
  if (completedFocusCount > 0 && completedFocusCount % cadence === 0) {
    return 'longBreak';
  }
  return 'shortBreak';
}

export function createInitialFocusTimerState(
  settings: FocusTimerSettings = DEFAULT_FOCUS_SETTINGS,
  subject = ''
): FocusTimerState {
  const durationMs = getModeDurationMs('focus', settings);
  return {
    mode: 'focus',
    status: 'idle',
    subject,
    runId: null,
    startedAtMs: null,
    endTimeMs: null,
    remainingMs: durationMs,
    totalDurationMs: durationMs,
    completedFocusCount: 0,
    completedRunIds: [],
    lastCompleted: null,
  };
}

/**
 * Pure time-based remaining calculation — never drifts across throttled tabs or page refreshes.
 */
export function computeRemainingMs(state: FocusTimerState, nowMs: number): number {
  if (state.status === 'running' && state.endTimeMs !== null) {
    return Math.max(0, state.endTimeMs - nowMs);
  }
  if (state.status === 'completed') {
    return 0;
  }
  return Math.max(0, state.remainingMs);
}

/**
 * Computes circular progress percentage (0..100) cleanly from remainingMs and totalDurationMs.
 */
export function computeTimerProgressPercent(state: FocusTimerState, nowMs: number): number {
  if (state.totalDurationMs <= 0) return 0;
  const remaining = computeRemainingMs(state, nowMs);
  const elapsed = Math.max(0, state.totalDurationMs - remaining);
  return Math.max(0, Math.min(100, Math.round((elapsed / state.totalDurationMs) * 100)));
}

export function formatTimerClock(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function startFocusTimer(
  state: FocusTimerState,
  settings: FocusTimerSettings,
  nowMs: number,
  explicitRunId?: string
): FocusTimerState {
  const durationMs = getModeDurationMs(state.mode, settings);
  const activeRunId = explicitRunId ?? createStableId('focus');
  return {
    ...state,
    status: 'running',
    runId: activeRunId,
    startedAtMs: nowMs,
    endTimeMs: nowMs + durationMs,
    remainingMs: durationMs,
    totalDurationMs: durationMs,
    lastCompleted: null,
  };
}

export function pauseFocusTimer(state: FocusTimerState, nowMs: number): FocusTimerState {
  if (state.status !== 'running') return state;
  const remainingMs = computeRemainingMs(state, nowMs);
  return {
    ...state,
    status: 'paused',
    endTimeMs: null,
    remainingMs,
  };
}

export function resumeFocusTimer(state: FocusTimerState, nowMs: number): FocusTimerState {
  if (state.status !== 'paused') return state;
  const remainingMs = Math.max(1000, state.remainingMs);
  return {
    ...state,
    status: 'running',
    endTimeMs: nowMs + remainingMs,
    remainingMs,
  };
}

/**
 * Resets the active timer cleanly without ever recording an incomplete session.
 */
export function resetFocusTimer(
  state: FocusTimerState,
  settings: FocusTimerSettings
): FocusTimerState {
  const durationMs = getModeDurationMs(state.mode, settings);
  return {
    ...state,
    status: 'idle',
    runId: null,
    startedAtMs: null,
    endTimeMs: null,
    remainingMs: durationMs,
    totalDurationMs: durationMs,
    lastCompleted: null,
  };
}

/**
 * Switches mode cleanly without recording any incomplete session.
 */
export function switchFocusMode(
  state: FocusTimerState,
  nextMode: FocusTimerMode,
  settings: FocusTimerSettings
): FocusTimerState {
  const durationMs = getModeDurationMs(nextMode, settings);
  return {
    ...state,
    mode: nextMode,
    status: 'idle',
    runId: null,
    startedAtMs: null,
    endTimeMs: null,
    remainingMs: durationMs,
    totalDurationMs: durationMs,
    lastCompleted: null,
  };
}

/**
 * Updates timer duration settings; immediately updates idle countdown without disrupting running sessions.
 */
export function applySettingsToTimerState(
  state: FocusTimerState,
  nextSettings: FocusTimerSettings
): FocusTimerState {
  if (state.status !== 'idle') return state;
  const durationMs = getModeDurationMs(state.mode, nextSettings);
  return {
    ...state,
    remainingMs: durationMs,
    totalDurationMs: durationMs,
  };
}

export interface CompletedFocusSessionRecord {
  runId: string;
  subject: string;
  durationMinutes: number;
  completedAtIso: string;
}

/**
 * Completes a running timer phase when remainingMs reaches 0.
 * Strictly guards against duplicate records using `completedRunIds` and ONLY emits
 * a study record when a full `focus` session finishes (never for breaks or incomplete runs).
 */
export function completeFocusTimerPhase(
  state: FocusTimerState,
  settings: FocusTimerSettings,
  nowMs: number
): {
  nextState: FocusTimerState;
  completedFocusRecord: CompletedFocusSessionRecord | null;
} {
  if (state.status !== 'running') {
    return { nextState: state, completedFocusRecord: null };
  }

  const remaining = computeRemainingMs(state, nowMs);
  if (remaining > 0) {
    return { nextState: state, completedFocusRecord: null };
  }

  const runId = state.runId ?? createStableId('focus');
  const alreadyRecorded = state.completedRunIds.includes(runId);
  const completedAtIso = new Date(nowMs).toISOString();
  const actualDurationMinutes = Math.max(1, Math.round(state.totalDurationMs / 60000));

  if (state.mode === 'focus') {
    const nextCompletedCount = alreadyRecorded
      ? state.completedFocusCount
      : state.completedFocusCount + 1;
    const recommendedNextMode = getNextRecommendedMode(
      nextCompletedCount,
      settings.sessionsBeforeLongBreak
    );
    const trimmedSubject = state.subject.trim() || 'General Focus';
    const nextRunIds = alreadyRecorded
      ? state.completedRunIds
      : [...state.completedRunIds.slice(-99), runId];

    const lastCompleted: CompletedFocusPhaseInfo = {
      runId,
      mode: 'focus',
      subject: trimmedSubject,
      durationMinutes: actualDurationMinutes,
      completedAtIso,
      recommendedNextMode,
    };

    const nextState: FocusTimerState = {
      ...state,
      status: 'completed',
      endTimeMs: null,
      remainingMs: 0,
      completedFocusCount: nextCompletedCount,
      completedRunIds: nextRunIds,
      lastCompleted,
    };

    return {
      nextState,
      completedFocusRecord: alreadyRecorded
        ? null
        : {
            runId,
            subject: trimmedSubject,
            durationMinutes: actualDurationMinutes,
            completedAtIso,
          },
    };
  }

  // Break phase completed — never logs a study record; recommends returning to focus
  const lastCompleted: CompletedFocusPhaseInfo = {
    runId,
    mode: state.mode,
    subject: state.subject.trim() || 'Focus',
    durationMinutes: actualDurationMinutes,
    completedAtIso,
    recommendedNextMode: 'focus',
  };

  return {
    nextState: {
      ...state,
      status: 'completed',
      endTimeMs: null,
      remainingMs: 0,
      lastCompleted,
    },
    completedFocusRecord: null,
  };
}
