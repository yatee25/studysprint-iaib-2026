import {
  ConfidenceRating,
  FocusAlarmSettings,
  FocusTimerMode,
  FocusTimerSettings,
  FocusTimerState,
  FocusTimerStatus,
  JournalEntry,
  RevisionStateMap,
  StudySession,
  StudySettings,
  SubjectRevisionRecord,
} from '../types/study';
import { DEFAULT_ALARM_SETTINGS, sanitizeAlarmSettings } from './alarmAudio';
import { isValidCalendarDate } from './dates';
import { MAX_SESSION_MINUTES, normalizeSubject } from './validation';

export const STORAGE_KEYS = {
  SESSIONS: 'studysprint_sessions_v1',
  SETTINGS: 'studysprint_settings_v1',
  JOURNAL: 'studysprint_journal_v1',
  FOCUS_SETTINGS: 'studysprint_focus_settings_v1',
  FOCUS_STATE: 'studysprint_focus_state_v1',
  ALARM_SETTINGS: 'studysprint_alarm_settings_v1',
  REVISIONS: 'studysprint_revisions_v1',
  STREAK_MILESTONES: 'studysprint_streak_milestones_v1',
} as const;

export const DEFAULT_SETTINGS: StudySettings = {
  weeklyGoalHours: 12,
  reducedMotionOverride: 'system',
  showQuestsAndStreaks: true,
  studentName: '',
};

export function createStableId(prefix = 'ss'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Sanitizes an unknown parsed JSON payload into valid StudySession records,
 * gracefully dropping malformed entries instead of crashing.
 */
export function sanitizeSessions(raw: unknown): StudySession[] {
  if (!Array.isArray(raw)) return [];
  const valid: StudySession[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;

    const date = typeof record.date === 'string' ? record.date.trim() : '';
    const subject = typeof record.subject === 'string' ? normalizeSubject(record.subject) : '';
    const duration = Number(record.durationMinutes);
    const confidence = Number(record.confidence);

    if (!isValidCalendarDate(date)) continue;
    if (!subject) continue;
    if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_SESSION_MINUTES) continue;
    if (!Number.isInteger(confidence) || confidence < 1 || confidence > 5) continue;

    let id = typeof record.id === 'string' && record.id.trim() ? record.id.trim() : createStableId('ses');
    if (seenIds.has(id)) {
      id = createStableId('ses');
    }
    seenIds.add(id);

    const nowIso = new Date().toISOString();
    const createdAt = typeof record.createdAt === 'string' && record.createdAt ? record.createdAt : nowIso;
    const updatedAt = typeof record.updatedAt === 'string' && record.updatedAt ? record.updatedAt : createdAt;

    valid.push({
      id,
      date,
      subject,
      durationMinutes: Math.round(duration),
      confidence: confidence as ConfidenceRating,
      notes: typeof record.notes === 'string' && record.notes.trim() ? record.notes.trim() : undefined,
      createdAt,
      updatedAt,
      isDemo: record.isDemo === true ? true : undefined,
    });
  }

  return valid;
}

export function sanitizeSettings(raw: unknown): StudySettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const record = raw as Record<string, unknown>;
  const goal = Number(record.weeklyGoalHours);
  const weeklyGoalHours =
    Number.isFinite(goal) && goal > 0 && goal <= 100
      ? Math.round(goal * 10) / 10
      : DEFAULT_SETTINGS.weeklyGoalHours;

  const reducedMotionOverride =
    record.reducedMotionOverride === 'reduce' ||
    record.reducedMotionOverride === 'allow' ||
    record.reducedMotionOverride === 'system'
      ? record.reducedMotionOverride
      : 'system';

  const showQuestsAndStreaks =
    typeof record.showQuestsAndStreaks === 'boolean'
      ? record.showQuestsAndStreaks
      : DEFAULT_SETTINGS.showQuestsAndStreaks;

  const studentName =
    typeof record.studentName === 'string' ? record.studentName.trim().slice(0, 60) : '';

  return {
    weeklyGoalHours,
    reducedMotionOverride,
    showQuestsAndStreaks,
    studentName,
  };
}

export function sanitizeJournalEntries(raw: unknown): JournalEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: JournalEntry[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const date = typeof record.date === 'string' ? record.date.trim() : '';
    const title = typeof record.title === 'string' ? record.title.trim() : '';
    if (!isValidCalendarDate(date) || !title) continue;

    let id = typeof record.id === 'string' && record.id.trim() ? record.id.trim() : createStableId('jrn');
    if (seenIds.has(id)) id = createStableId('jrn');
    seenIds.add(id);

    const nowIso = new Date().toISOString();
    const createdAt = typeof record.createdAt === 'string' && record.createdAt ? record.createdAt : nowIso;
    const updatedAt = typeof record.updatedAt === 'string' && record.updatedAt ? record.updatedAt : createdAt;

    valid.push({
      id,
      date,
      title,
      subject: typeof record.subject === 'string' ? record.subject.trim() : '',
      reflection: typeof record.reflection === 'string' ? record.reflection : '',
      understoodTopics: typeof record.understoodTopics === 'string' ? record.understoodTopics : '',
      difficultTopics: typeof record.difficultTopics === 'string' ? record.difficultTopics : '',
      revisionNotes: typeof record.revisionNotes === 'string' ? record.revisionNotes : '',
      createdAt,
      updatedAt,
      isDemo: record.isDemo === true ? true : undefined,
    });
  }

  return valid;
}

const FALLBACK_FOCUS_SETTINGS: FocusTimerSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
};

export function sanitizeFocusSettings(raw: unknown): FocusTimerSettings {
  if (!raw || typeof raw !== 'object') return { ...FALLBACK_FOCUS_SETTINGS };
  const record = raw as Record<string, unknown>;
  const clamp = (val: unknown, min: number, max: number, fallback: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    const r = Math.round(n);
    return r >= min && r <= max ? r : fallback;
  };
  return {
    focusMinutes: clamp(record.focusMinutes, 1, 180, FALLBACK_FOCUS_SETTINGS.focusMinutes),
    shortBreakMinutes: clamp(record.shortBreakMinutes, 1, 60, FALLBACK_FOCUS_SETTINGS.shortBreakMinutes),
    longBreakMinutes: clamp(record.longBreakMinutes, 1, 90, FALLBACK_FOCUS_SETTINGS.longBreakMinutes),
    sessionsBeforeLongBreak: clamp(
      record.sessionsBeforeLongBreak,
      2,
      8,
      FALLBACK_FOCUS_SETTINGS.sessionsBeforeLongBreak
    ),
  };
}

export function sanitizeFocusTimerState(
  raw: unknown,
  settings: FocusTimerSettings
): FocusTimerState {
  const defaultDurationMs = settings.focusMinutes * 60 * 1000;
  const fallback: FocusTimerState = {
    mode: 'focus',
    status: 'idle',
    subject: '',
    runId: null,
    startedAtMs: null,
    endTimeMs: null,
    remainingMs: defaultDurationMs,
    totalDurationMs: defaultDurationMs,
    completedFocusCount: 0,
    completedRunIds: [],
    lastCompleted: null,
  };

  if (!raw || typeof raw !== 'object') return fallback;
  const r = raw as Record<string, unknown>;

  const mode: FocusTimerMode =
    r.mode === 'focus' || r.mode === 'shortBreak' || r.mode === 'longBreak' ? r.mode : 'focus';
  const status: FocusTimerStatus =
    r.status === 'idle' || r.status === 'running' || r.status === 'paused' || r.status === 'completed'
      ? r.status
      : 'idle';

  const modeMs =
    (mode === 'focus'
      ? settings.focusMinutes
      : mode === 'shortBreak'
        ? settings.shortBreakMinutes
        : settings.longBreakMinutes) * 60000;

  const totalDurationMs =
    typeof r.totalDurationMs === 'number' && Number.isFinite(r.totalDurationMs) && r.totalDurationMs >= 60000
      ? Math.round(r.totalDurationMs)
      : modeMs;

  const remainingMs =
    typeof r.remainingMs === 'number' && Number.isFinite(r.remainingMs) && r.remainingMs >= 0
      ? Math.min(totalDurationMs, Math.round(r.remainingMs))
      : modeMs;

  const endTimeMs =
    status === 'running' && typeof r.endTimeMs === 'number' && Number.isFinite(r.endTimeMs)
      ? Math.round(r.endTimeMs)
      : null;

  const startedAtMs =
    typeof r.startedAtMs === 'number' && Number.isFinite(r.startedAtMs)
      ? Math.round(r.startedAtMs)
      : null;

  const completedFocusCount =
    typeof r.completedFocusCount === 'number' &&
    Number.isFinite(r.completedFocusCount) &&
    r.completedFocusCount >= 0
      ? Math.floor(r.completedFocusCount)
      : 0;

  const completedRunIds = Array.isArray(r.completedRunIds)
    ? Array.from(
        new Set(r.completedRunIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0))
      ).slice(-100)
    : [];

  const safeStatus: FocusTimerStatus = status === 'running' && endTimeMs === null ? 'idle' : status;

  return {
    mode,
    status: safeStatus,
    subject: typeof r.subject === 'string' ? r.subject.trim().slice(0, 80) : '',
    runId: typeof r.runId === 'string' && r.runId.trim() ? r.runId.trim() : null,
    startedAtMs,
    endTimeMs,
    remainingMs: safeStatus === 'idle' ? modeMs : remainingMs,
    totalDurationMs: safeStatus === 'idle' ? modeMs : totalDurationMs,
    completedFocusCount,
    completedRunIds,
    lastCompleted:
      r.lastCompleted && typeof r.lastCompleted === 'object'
        ? (r.lastCompleted as FocusTimerState['lastCompleted'])
        : null,
  };
}

export function sanitizeRevisionState(raw: unknown): RevisionStateMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: RevisionStateMap = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim().toLowerCase();
    if (!cleanKey || !value || typeof value !== 'object') continue;
    const rec = value as Record<string, unknown>;
    const anchorDate = typeof rec.anchorDate === 'string' ? rec.anchorDate.trim() : '';
    if (!isValidCalendarDate(anchorDate)) continue;

    const completedStages = Array.isArray(rec.completedStages)
      ? Array.from(
          new Set(
            rec.completedStages
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 0 && n <= 20)
          )
        ).sort((a, b) => a - b)
      : [];

    const completedCycleKeys = Array.isArray(rec.completedCycleKeys)
      ? Array.from(
          new Set(rec.completedCycleKeys.filter((k): k is string => typeof k === 'string' && k.length > 0))
        ).slice(-30)
      : [];

    const lastCompletedDate =
      typeof rec.lastCompletedDate === 'string' && isValidCalendarDate(rec.lastCompletedDate.trim())
        ? rec.lastCompletedDate.trim()
        : null;

    const snoozedUntil =
      typeof rec.snoozedUntil === 'string' && isValidCalendarDate(rec.snoozedUntil.trim())
        ? rec.snoozedUntil.trim()
        : null;

    const snoozedForStage =
      typeof rec.snoozedForStage === 'number' && Number.isInteger(rec.snoozedForStage) && rec.snoozedForStage >= 0
        ? rec.snoozedForStage
        : null;

    const cleanRecord: SubjectRevisionRecord = {
      anchorDate,
      completedStages,
      completedCycleKeys,
      lastCompletedDate,
      snoozedUntil,
      snoozedForStage,
    };
    result[cleanKey] = cleanRecord;
  }
  return result;
}

export function sanitizeClaimedStreakMilestones(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n > 0 && n <= 365)
    )
  ).sort((a, b) => a - b);
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSessions(): StudySession[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEYS.SESSIONS);
    if (!raw) return [];
    return sanitizeSessions(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveSessions(sessions: StudySession[]): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(): StudySettings {
  const storage = getSafeStorage();
  if (!storage) return { ...DEFAULT_SETTINGS };
  try {
    const raw = storage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: StudySettings): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function loadJournalEntries(): JournalEntry[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEYS.JOURNAL);
    if (!raw) return [];
    return sanitizeJournalEntries(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveJournalEntries(entries: JournalEntry[]): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.JOURNAL, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

export function loadFocusSettings(): FocusTimerSettings {
  const storage = getSafeStorage();
  if (!storage) return { ...FALLBACK_FOCUS_SETTINGS };
  try {
    const raw = storage.getItem(STORAGE_KEYS.FOCUS_SETTINGS);
    if (!raw) return { ...FALLBACK_FOCUS_SETTINGS };
    return sanitizeFocusSettings(JSON.parse(raw));
  } catch {
    return { ...FALLBACK_FOCUS_SETTINGS };
  }
}

export function saveFocusSettings(settings: FocusTimerSettings): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.FOCUS_SETTINGS, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function loadFocusTimerState(settings: FocusTimerSettings): FocusTimerState {
  const storage = getSafeStorage();
  if (!storage) return sanitizeFocusTimerState(null, settings);
  try {
    const raw = storage.getItem(STORAGE_KEYS.FOCUS_STATE);
    if (!raw) return sanitizeFocusTimerState(null, settings);
    return sanitizeFocusTimerState(JSON.parse(raw), settings);
  } catch {
    return sanitizeFocusTimerState(null, settings);
  }
}

export function saveFocusTimerState(state: FocusTimerState): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.FOCUS_STATE, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadRevisionState(): RevisionStateMap {
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(STORAGE_KEYS.REVISIONS);
    if (!raw) return {};
    return sanitizeRevisionState(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveRevisionState(map: RevisionStateMap): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.REVISIONS, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function loadClaimedStreakMilestones(): number[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEYS.STREAK_MILESTONES);
    if (!raw) return [];
    return sanitizeClaimedStreakMilestones(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveClaimedStreakMilestones(days: number[]): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.STREAK_MILESTONES, JSON.stringify(days));
    return true;
  } catch {
    return false;
  }
}

export function loadAlarmSettings(): FocusAlarmSettings {
  const storage = getSafeStorage();
  if (!storage) return { ...DEFAULT_ALARM_SETTINGS };
  try {
    const raw = storage.getItem(STORAGE_KEYS.ALARM_SETTINGS);
    if (!raw) return { ...DEFAULT_ALARM_SETTINGS };
    return sanitizeAlarmSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_ALARM_SETTINGS };
  }
}

export function saveAlarmSettings(settings: FocusAlarmSettings): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEYS.ALARM_SETTINGS, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
