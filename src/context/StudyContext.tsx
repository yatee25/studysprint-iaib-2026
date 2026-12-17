import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActiveAlarmState,
  AlarmSoundId,
  CompletedFocusPhaseInfo,
  DailyActivityPoint,
  FocusAlarmSettings,
  FocusTimerMode,
  FocusTimerSettings,
  FocusTimerState,
  GamificationSummary,
  JournalEntry,
  PageId,
  RevisionReminder,
  RevisionStateMap,
  SmartAlert,
  StudySession,
  StudySettings,
  StudyStreakSummary,
  SubjectSummary,
  WeakestSubjectResult,
  WeeklyGoalProgress,
} from '../types/study';
import {
  BrowserNotificationPermissionState,
  DEFAULT_ALARM_SETTINGS,
  getBrowserNotificationPermission,
  playAlarmToneOnce,
  requestBrowserNotificationPermissionOnce,
  resolveAlarmSoundForMode,
  sanitizeAlarmSettings,
  shouldTriggerAlarmForRun,
  showCompletionBrowserNotification,
  stopAllAlarmAudio,
  unlockAlarmAudioContext,
} from '../utils/alarmAudio';
import {
  computeGamification,
  generateSmartAlerts,
  getDailyActivityLast7Days,
  getSubjectSummaries,
  getWeakestSubject,
  getWeeklyConsistency,
  getWeeklyGoalProgress,
  sortSessionsNewestFirst,
} from '../utils/analytics';
import { getTodayDateString } from '../utils/dates';
import { createDemoJournalEntries, createDemoSessions } from '../utils/demoData';
import {
  applySettingsToTimerState,
  completeFocusTimerPhase,
  computeRemainingMs,
  computeTimerProgressPercent,
  createInitialFocusTimerState,
  DEFAULT_FOCUS_SETTINGS,
  getModeLabel,
  pauseFocusTimer,
  resetFocusTimer,
  resumeFocusTimer,
  startFocusTimer,
  switchFocusMode,
} from '../utils/focusTimer';
import {
  computeRevisionReminders,
  markRevisionCycleCompleted,
  normalizeSubjectKey,
  snoozeRevisionCycle,
} from '../utils/revisions';
import {
  createStableId,
  DEFAULT_SETTINGS,
  loadAlarmSettings,
  loadClaimedStreakMilestones,
  loadFocusSettings,
  loadFocusTimerState,
  loadJournalEntries,
  loadRevisionState,
  loadSessions,
  loadSettings,
  saveAlarmSettings,
  saveClaimedStreakMilestones,
  saveFocusSettings,
  saveFocusTimerState,
  saveJournalEntries,
  saveRevisionState,
  saveSessions,
  saveSettings,
} from '../utils/storage';
import { getStudyStreakSummary } from '../utils/streaks';
import { ValidatedSessionPayload } from '../utils/validation';

interface StudyContextValue {
  // Navigation & UI
  currentPage: PageId;
  navigate: (page: PageId, options?: { prefillSubject?: string; editSessionId?: string | null }) => void;
  prefillSubject: string;
  clearPrefillSubject: () => void;
  editingSessionId: string | null;
  setEditingSessionId: (id: string | null) => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  prefersReducedMotion: boolean;
  toastMessage: { id: string; text: string; tone: 'lime' | 'signal' | 'lilac' } | null;
  dismissToast: () => void;

  // Source of truth state
  todayStr: string;
  sessions: StudySession[];
  sortedSessions: StudySession[];
  settings: StudySettings;
  journalEntries: JournalEntry[];
  hasDemoData: boolean;

  // Derived metrics (single source of truth)
  weeklyGoal: WeeklyGoalProgress;
  subjectSummaries: SubjectSummary[];
  weakestSubject: WeakestSubjectResult | null;
  dailyActivity7d: DailyActivityPoint[];
  consistency: { activeDays: number; totalDays: number; percent: number };
  streakSummary: StudyStreakSummary;
  revisionReminders: RevisionReminder[];
  smartAlerts: SmartAlert[];
  gamification: GamificationSummary;
  knownSubjects: string[];

  // Focus Timer (time-based, drift-free, globally shared & persisted)
  focusSettings: FocusTimerSettings;
  focusTimer: FocusTimerState;
  focusRemainingMs: number;
  focusProgressPercent: number;
  alarmSettings: FocusAlarmSettings;
  activeAlarm: ActiveAlarmState;
  notificationPermission: BrowserNotificationPermissionState;
  startFocus: () => boolean;
  pauseFocus: () => void;
  resumeFocus: () => void;
  resetFocus: () => void;
  switchFocusTimerMode: (mode: FocusTimerMode) => void;
  setFocusSubject: (subject: string) => void;
  updateFocusSettings: (partial: Partial<FocusTimerSettings>) => void;
  updateAlarmSettings: (partial: Partial<FocusAlarmSettings>) => void;
  previewAlarmSound: (soundId: AlarmSoundId, variant?: 'focus' | 'break') => Promise<void>;
  stopAlarm: () => void;
  toggleBrowserNotifications: (enable: boolean) => Promise<void>;
  dismissFocusCompletion: () => void;

  // Revision Reminders actions
  completeRevision: (subject: string) => void;
  snoozeRevision: (subject: string, days: number) => void;

  // Mutations
  addSession: (payload: ValidatedSessionPayload) => StudySession;
  updateSession: (id: string, payload: ValidatedSessionPayload) => boolean;
  deleteSession: (id: string) => void;
  updateSettings: (partial: Partial<StudySettings>) => void;
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => JournalEntry;
  updateJournalEntry: (
    id: string,
    patch: Partial<Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>>
  ) => void;
  deleteJournalEntry: (id: string) => void;
  loadDemoDataset: () => void;
  clearDemoDataset: () => void;
  clearAllData: () => void;
  importBackup: (payload: {
    sessions?: StudySession[];
    settings?: StudySettings;
    journalEntries?: JournalEntry[];
  }) => void;
}

const StudyContext = createContext<StudyContextValue | null>(null);

const VALID_PAGES: PageId[] = [
  'landing',
  'dashboard',
  'focus',
  'revision',
  'library',
  'log',
  'analytics',
  'journal',
  'quests',
  'assistant',
  'history',
  'settings',
];

function getInitialPage(): PageId {
  if (typeof window === 'undefined') return 'landing';
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 'dashboard';
  const pageParam = params.get('page') as PageId | null;
  if (pageParam && VALID_PAGES.includes(pageParam)) return pageParam;
  const hash = window.location.hash.replace(/^#\/?/, '') as PageId;
  if (hash && VALID_PAGES.includes(hash)) return hash;
  return 'landing';
}

const INITIAL_ACTIVE_ALARM: ActiveAlarmState = {
  isRinging: false,
  runId: null,
  phaseMode: null,
  soundId: null,
  repeating: false,
  playCount: 0,
  audioBlocked: false,
};

export function StudyProvider({ children }: { children: React.ReactNode }) {
  const [currentPage, setCurrentPage] = useState<PageId>(getInitialPage);
  const [prefillSubject, setPrefillSubject] = useState<string>('');
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{
    id: string;
    text: string;
    tone: 'lime' | 'signal' | 'lilac';
  } | null>(null);

  const [todayStr, setTodayStr] = useState<string>(() => getTodayDateString());
  const [sessions, setSessions] = useState<StudySession[]>(() => loadSessions());
  const [settings, setSettings] = useState<StudySettings>(() => loadSettings());
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() => loadJournalEntries());
  const [focusSettings, setFocusSettings] = useState<FocusTimerSettings>(() => loadFocusSettings());
  const [focusTimer, setFocusTimer] = useState<FocusTimerState>(() =>
    loadFocusTimerState(loadFocusSettings())
  );
  const [alarmSettings, setAlarmSettings] = useState<FocusAlarmSettings>(() => loadAlarmSettings());
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarmState>(INITIAL_ACTIVE_ALARM);
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermissionState>(() => getBrowserNotificationPermission());
  const [revisionState, setRevisionState] = useState<RevisionStateMap>(() => loadRevisionState());
  const [claimedStreakMilestones, setClaimedStreakMilestones] = useState<number[]>(() =>
    loadClaimedStreakMilestones()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Ref guards prevent duplicate study logs and duplicate alarms for the same completed runId
  const loggedFocusRunsRef = useRef<Set<string>>(new Set(focusTimer.completedRunIds));
  const alarmedRunsRef = useRef<Set<string>>(
    new Set(
      focusTimer.lastCompleted
        ? [...focusTimer.completedRunIds, focusTimer.lastCompleted.runId]
        : focusTimer.completedRunIds
    )
  );
  const alarmRepeatIntervalRef = useRef<number | null>(null);
  const alarmAutoSettleTimeoutRef = useRef<number | null>(null);
  const alarmSettingsRef = useRef<FocusAlarmSettings>(alarmSettings);
  alarmSettingsRef.current = alarmSettings;

  const [systemPrefersReducedMotion, setSystemPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  // Refresh todayStr automatically if midnight passes while tab is open
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getTodayDateString();
      setTodayStr((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Sync system reduced motion media query
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const prefersReducedMotion =
    settings.reducedMotionOverride === 'reduce'
      ? true
      : settings.reducedMotionOverride === 'allow'
        ? false
        : systemPrefersReducedMotion;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.reducedMotion = prefersReducedMotion ? 'true' : 'false';
    }
  }, [prefersReducedMotion]);

  // Persist to localStorage whenever source of truth changes
  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveJournalEntries(journalEntries);
  }, [journalEntries]);

  useEffect(() => {
    saveFocusSettings(focusSettings);
  }, [focusSettings]);

  useEffect(() => {
    saveFocusTimerState(focusTimer);
  }, [focusTimer]);

  useEffect(() => {
    saveAlarmSettings(alarmSettings);
  }, [alarmSettings]);

  useEffect(() => {
    saveRevisionState(revisionState);
  }, [revisionState]);

  useEffect(() => {
    saveClaimedStreakMilestones(claimedStreakMilestones);
  }, [claimedStreakMilestones]);

  // Clean up any active audio intervals/timers on unmount
  useEffect(() => {
    return () => {
      if (alarmRepeatIntervalRef.current !== null) {
        window.clearInterval(alarmRepeatIntervalRef.current);
      }
      if (alarmAutoSettleTimeoutRef.current !== null) {
        window.clearTimeout(alarmAutoSettleTimeoutRef.current);
      }
      stopAllAlarmAudio();
    };
  }, []);

  // Hash navigation sync
  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '') as PageId;
      if (hash && VALID_PAGES.includes(hash)) {
        setCurrentPage(hash);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = useCallback((text: string, tone: 'lime' | 'signal' | 'lilac' = 'lime') => {
    const id = createStableId('toast');
    setToastMessage({ id, text, tone });
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const navigate = useCallback(
    (page: PageId, options?: { prefillSubject?: string; editSessionId?: string | null }) => {
      if (options?.prefillSubject !== undefined) {
        setPrefillSubject(options.prefillSubject);
        if (page === 'focus' && options.prefillSubject.trim()) {
          setFocusTimer((prev) =>
            prev.status === 'running'
              ? prev
              : { ...prev, subject: options.prefillSubject!.trim() }
          );
        }
      }
      if (options?.editSessionId !== undefined) {
        setEditingSessionId(options.editSessionId);
      } else if (page !== 'log') {
        setEditingSessionId(null);
      }
      setCurrentPage(page);
      if (typeof window !== 'undefined') {
        const nextHash = `#/${page}`;
        if (window.location.hash !== nextHash) {
          window.history.replaceState(null, '', nextHash);
        }
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    },
    [prefersReducedMotion]
  );

  // Derived analytics (100% computed from single source of truth)
  const sortedSessions = useMemo(() => sortSessionsNewestFirst(sessions), [sessions]);
  const weeklyGoal = useMemo(
    () => getWeeklyGoalProgress(sessions, settings.weeklyGoalHours, todayStr),
    [sessions, settings.weeklyGoalHours, todayStr]
  );
  const subjectSummaries = useMemo(
    () => getSubjectSummaries(sessions, todayStr),
    [sessions, todayStr]
  );
  const weakestSubject = useMemo(
    () => getWeakestSubject(sessions, todayStr),
    [sessions, todayStr]
  );
  const dailyActivity7d = useMemo(
    () => getDailyActivityLast7Days(sessions, todayStr),
    [sessions, todayStr]
  );
  const consistency = useMemo(
    () => getWeeklyConsistency(sessions, todayStr),
    [sessions, todayStr]
  );
  const streakSummary = useMemo(
    () => getStudyStreakSummary(sessions, todayStr),
    [sessions, todayStr]
  );
  const revisionReminders = useMemo(
    () => computeRevisionReminders(sessions, revisionState, todayStr, journalEntries),
    [sessions, revisionState, todayStr, journalEntries]
  );
  const smartAlerts = useMemo(
    () => generateSmartAlerts(sessions, settings, todayStr, journalEntries, revisionReminders),
    [sessions, settings, todayStr, journalEntries, revisionReminders]
  );
  const gamification = useMemo(
    () => computeGamification(sessions, settings, todayStr, claimedStreakMilestones),
    [sessions, settings, todayStr, claimedStreakMilestones]
  );
  const knownSubjects = useMemo(
    () => subjectSummaries.map((s) => s.subject),
    [subjectSummaries]
  );
  const hasDemoData = useMemo(
    () => sessions.some((s) => s.isDemo) || journalEntries.some((j) => j.isDemo),
    [sessions, journalEntries]
  );

  // Record newly unlocked streak milestones once (prevents duplicate milestone notifications/rewards)
  useEffect(() => {
    const unlockedDays = streakSummary.milestones
      .filter((m) => m.unlocked)
      .map((m) => m.days);
    const missing = unlockedDays.filter((d) => !claimedStreakMilestones.includes(d));
    if (missing.length > 0) {
      setClaimedStreakMilestones((prev) =>
        Array.from(new Set([...prev, ...missing])).sort((a, b) => a - b)
      );
    }
  }, [streakSummary.milestones, claimedStreakMilestones]);

  const clearAlarmSchedulers = useCallback(() => {
    if (alarmRepeatIntervalRef.current !== null) {
      window.clearInterval(alarmRepeatIntervalRef.current);
      alarmRepeatIntervalRef.current = null;
    }
    if (alarmAutoSettleTimeoutRef.current !== null) {
      window.clearTimeout(alarmAutoSettleTimeoutRef.current);
      alarmAutoSettleTimeoutRef.current = null;
    }
  }, []);

  const stopAlarm = useCallback(() => {
    clearAlarmSchedulers();
    stopAllAlarmAudio();
    setActiveAlarm(INITIAL_ACTIVE_ALARM);
  }, [clearAlarmSchedulers]);

  const triggerPhaseCompletionAlarm = useCallback(
    (completed: CompletedFocusPhaseInfo) => {
      const cfg = alarmSettingsRef.current;

      // Prevent duplicate alarms or duplicate browser notifications for the same completed runId
      if (alarmedRunsRef.current.has(completed.runId)) {
        return;
      }
      alarmedRunsRef.current.add(completed.runId);

      // Fire native browser notification if user opted in and browser permission is granted
      showCompletionBrowserNotification(completed, cfg.browserNotificationsEnabled);

      if (!shouldTriggerAlarmForRun(completed.runId, new Set(), cfg)) {
        return;
      }

      clearAlarmSchedulers();
      const soundId = resolveAlarmSoundForMode(completed.mode, cfg);
      const variant: 'focus' | 'break' = completed.mode === 'focus' ? 'focus' : 'break';

      setActiveAlarm({
        isRinging: true,
        runId: completed.runId,
        phaseMode: completed.mode,
        soundId,
        repeating: cfg.repeatUntilStopped,
        playCount: 1,
        audioBlocked: false,
      });

      void playAlarmToneOnce(soundId, cfg.volume, variant).then(({ blocked }) => {
        if (blocked) {
          setActiveAlarm((prev) =>
            prev.runId === completed.runId ? { ...prev, audioBlocked: true } : prev
          );
        }
      });

      if (cfg.repeatUntilStopped) {
        alarmRepeatIntervalRef.current = window.setInterval(() => {
          const liveCfg = alarmSettingsRef.current;
          if (!liveCfg.enabled || liveCfg.volume <= 0) {
            stopAlarm();
            return;
          }
          const liveSound = resolveAlarmSoundForMode(completed.mode, liveCfg);
          void playAlarmToneOnce(liveSound, liveCfg.volume, variant).then(({ blocked }) => {
            setActiveAlarm((prev) =>
              prev.runId === completed.runId
                ? {
                    ...prev,
                    soundId: liveSound,
                    playCount: prev.playCount + 1,
                    audioBlocked: blocked,
                  }
                : prev
            );
          });
        }, 2800);
      } else {
        alarmAutoSettleTimeoutRef.current = window.setTimeout(() => {
          setActiveAlarm((prev) =>
            prev.runId === completed.runId ? { ...prev, isRinging: false } : prev
          );
          alarmAutoSettleTimeoutRef.current = null;
        }, 2400);
      }
    },
    [clearAlarmSchedulers, stopAlarm]
  );

  // Drift-free time-based Focus Timer tick & safe completion handler (survives refresh & background tabs)
  const handleTimerExpiry = useCallback(
    (currentNowMs: number) => {
      if (focusTimer.status !== 'running') return;
      const rem = computeRemainingMs(focusTimer, currentNowMs);
      if (rem > 0) return;

      const { nextState, completedFocusRecord } = completeFocusTimerPhase(
        focusTimer,
        focusSettings,
        currentNowMs
      );
      setFocusTimer(nextState);

      if (nextState.lastCompleted) {
        triggerPhaseCompletionAlarm(nextState.lastCompleted);
      }

      if (completedFocusRecord && !loggedFocusRunsRef.current.has(completedFocusRecord.runId)) {
        loggedFocusRunsRef.current.add(completedFocusRecord.runId);
        const nowIso = completedFocusRecord.completedAtIso;
        const logDate = getTodayDateString();

        // 1. Record completed study session so all metrics, streaks, goals, and reminders update immediately
        const createdSession: StudySession = {
          id: createStableId('ses'),
          date: logDate,
          subject: completedFocusRecord.subject,
          durationMinutes: completedFocusRecord.durationMinutes,
          confidence: 4,
          notes: `Completed ${completedFocusRecord.durationMinutes}m Focus Timer sprint`,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setSessions((prev) => [createdSession, ...prev]);

        // 2. Log completed focus session into the existing Study Journal with subject & actual duration
        const createdJournal: JournalEntry = {
          id: createStableId('jrn'),
          date: logDate,
          title: `Focus Sprint · ${completedFocusRecord.subject} (${completedFocusRecord.durationMinutes}m)`,
          subject: completedFocusRecord.subject,
          reflection: `Completed a ${completedFocusRecord.durationMinutes}-minute focused Pomodoro session on ${completedFocusRecord.subject}.`,
          understoodTopics: `Sustained uninterrupted focus for ${completedFocusRecord.durationMinutes} minutes.`,
          difficultTopics: '',
          revisionNotes: `Scheduled for spaced revision follow-up (1, 3, and 7 days).`,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setJournalEntries((prev) => [createdJournal, ...prev]);

        const nextBreakLabel =
          nextState.lastCompleted?.recommendedNextMode === 'longBreak'
            ? 'Long Break'
            : 'Short Break';
        showToast(
          `Focus session complete! (${completedFocusRecord.durationMinutes}m ${completedFocusRecord.subject}) — logged to Study Journal. Ready for ${nextBreakLabel}.`,
          'lime'
        );
      } else if (!completedFocusRecord) {
        showToast(
          `Break finished! (${getModeLabel(focusTimer.mode)}) — ready for your next Focus Session.`,
          'lilac'
        );
      }
    },
    [focusTimer, focusSettings, showToast, triggerPhaseCompletionAlarm]
  );

  useEffect(() => {
    if (focusTimer.status !== 'running') return;
    // Check immediately on mount/resume (handles browser refresh after endTimeMs already passed!)
    const immediateNow = Date.now();
    setNowMs(immediateNow);
    const immediateRemaining = computeRemainingMs(focusTimer, immediateNow);
    if (immediateRemaining <= 0) {
      handleTimerExpiry(immediateNow);
      return;
    }

    // Exact completion timeout improves prompt firing even when background tab intervals throttle
    const completionTimeout = window.setTimeout(() => {
      const doneNow = Date.now();
      setNowMs(doneNow);
      if (computeRemainingMs(focusTimer, doneNow) <= 0) {
        handleTimerExpiry(doneNow);
      }
    }, immediateRemaining + 40);

    const interval = window.setInterval(() => {
      const tickNow = Date.now();
      setNowMs(tickNow);
      if (computeRemainingMs(focusTimer, tickNow) <= 0) {
        handleTimerExpiry(tickNow);
      }
    }, 250);

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      const wakeNow = Date.now();
      setNowMs(wakeNow);
      if (computeRemainingMs(focusTimer, wakeNow) <= 0) {
        handleTimerExpiry(wakeNow);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Pausing, resetting, or switching modes cancels all pending completion alarms cleanly
    return () => {
      window.clearTimeout(completionTimeout);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [focusTimer, handleTimerExpiry]);

  const focusRemainingMs = useMemo(
    () => computeRemainingMs(focusTimer, nowMs),
    [focusTimer, nowMs]
  );
  const focusProgressPercent = useMemo(
    () => computeTimerProgressPercent(focusTimer, nowMs),
    [focusTimer, nowMs]
  );

  const startFocus = useCallback((): boolean => {
    if (focusTimer.mode === 'focus' && !focusTimer.subject.trim()) {
      showToast('Select or enter a subject before starting a Focus Session.', 'signal');
      return false;
    }
    unlockAlarmAudioContext();
    stopAlarm();
    const now = Date.now();
    setNowMs(now);
    setFocusTimer((prev) => startFocusTimer(prev, focusSettings, now));
    return true;
  }, [focusTimer.mode, focusTimer.subject, focusSettings, showToast, stopAlarm]);

  const pauseFocus = useCallback(() => {
    stopAlarm();
    const now = Date.now();
    setNowMs(now);
    setFocusTimer((prev) => pauseFocusTimer(prev, now));
  }, [stopAlarm]);

  const resumeFocus = useCallback(() => {
    unlockAlarmAudioContext();
    stopAlarm();
    const now = Date.now();
    setNowMs(now);
    setFocusTimer((prev) => resumeFocusTimer(prev, now));
  }, [stopAlarm]);

  const resetFocus = useCallback(() => {
    stopAlarm();
    setNowMs(Date.now());
    setFocusTimer((prev) => resetFocusTimer(prev, focusSettings));
  }, [focusSettings, stopAlarm]);

  const switchFocusTimerMode = useCallback(
    (mode: FocusTimerMode) => {
      stopAlarm();
      setNowMs(Date.now());
      setFocusTimer((prev) => switchFocusMode(prev, mode, focusSettings));
    },
    [focusSettings, stopAlarm]
  );

  const setFocusSubject = useCallback((subject: string) => {
    setFocusTimer((prev) => ({ ...prev, subject }));
  }, []);

  const updateFocusSettings = useCallback(
    (partial: Partial<FocusTimerSettings>) => {
      setFocusSettings((prev) => {
        const next: FocusTimerSettings = {
          focusMinutes: Math.max(1, Math.min(180, Math.round(partial.focusMinutes ?? prev.focusMinutes))),
          shortBreakMinutes: Math.max(
            1,
            Math.min(60, Math.round(partial.shortBreakMinutes ?? prev.shortBreakMinutes))
          ),
          longBreakMinutes: Math.max(
            1,
            Math.min(90, Math.round(partial.longBreakMinutes ?? prev.longBreakMinutes))
          ),
          sessionsBeforeLongBreak: Math.max(
            2,
            Math.min(8, Math.round(partial.sessionsBeforeLongBreak ?? prev.sessionsBeforeLongBreak))
          ),
        };
        setFocusTimer((t) => applySettingsToTimerState(t, next));
        return next;
      });
      showToast('Focus Timer durations saved', 'lilac');
    },
    [showToast]
  );

  const updateAlarmSettings = useCallback(
    (partial: Partial<FocusAlarmSettings>) => {
      unlockAlarmAudioContext();
      setAlarmSettings((prev) => {
        const next = sanitizeAlarmSettings({ ...prev, ...partial });
        if (!next.enabled || next.volume <= 0) {
          stopAlarm();
        }
        return next;
      });
    },
    [stopAlarm]
  );

  const previewAlarmSound = useCallback(
    async (soundId: AlarmSoundId, variant: 'focus' | 'break' = 'focus') => {
      unlockAlarmAudioContext();
      stopAllAlarmAudio();
      const vol = alarmSettingsRef.current.volume > 0 ? alarmSettingsRef.current.volume : 0.65;
      await playAlarmToneOnce(soundId, vol, variant);
    },
    []
  );

  const toggleBrowserNotifications = useCallback(
    async (enable: boolean) => {
      if (!enable) {
        setAlarmSettings((prev) => ({ ...prev, browserNotificationsEnabled: false }));
        return;
      }

      const currentPerm = getBrowserNotificationPermission();
      setNotificationPermission(currentPerm);

      if (currentPerm === 'unsupported') {
        showToast('Browser notifications are not supported in this browser.', 'signal');
        setAlarmSettings((prev) => ({ ...prev, browserNotificationsEnabled: false }));
        return;
      }

      if (currentPerm === 'denied') {
        showToast(
          'Browser notifications are blocked in your browser settings. Re-enable them in site permissions to turn this on.',
          'signal'
        );
        setAlarmSettings((prev) => ({ ...prev, browserNotificationsEnabled: false }));
        return;
      }

      if (currentPerm === 'granted') {
        setAlarmSettings((prev) => ({ ...prev, browserNotificationsEnabled: true }));
        showToast('Browser notifications enabled for completed focus timers.', 'lime');
        return;
      }

      // Permission is 'default' — request ONCE only in direct response to user enabling notifications
      const nextPerm = await requestBrowserNotificationPermissionOnce();
      setNotificationPermission(nextPerm);
      if (nextPerm === 'granted') {
        setAlarmSettings((prev) => ({ ...prev, browserNotificationsEnabled: true }));
        showToast('Browser notifications enabled for completed focus timers.', 'lime');
      } else {
        setAlarmSettings((prev) => ({ ...prev, browserNotificationsEnabled: false }));
        if (nextPerm === 'denied') {
          showToast('Notification permission was declined. Audible in-tab alarms still work.', 'lilac');
        }
      }
    },
    [showToast]
  );

  const dismissFocusCompletion = useCallback(() => {
    stopAlarm();
    setFocusTimer((prev) => ({ ...prev, lastCompleted: null }));
  }, [stopAlarm]);

  // Revision Reminder mutations
  const completeRevision = useCallback(
    (subject: string) => {
      const key = normalizeSubjectKey(subject);
      const reminder = revisionReminders.find((r) => r.subjectKey === key);
      if (!reminder) return;
      const nextMap = markRevisionCycleCompleted(revisionState, reminder, todayStr);
      setRevisionState(nextMap);
      const updated = computeRevisionReminders(sessions, nextMap, todayStr, journalEntries).find(
        (r) => r.subjectKey === key
      );
      showToast(
        updated
          ? `Marked ${reminder.subject} revised — next review scheduled for ${updated.dueDate}`
          : `Marked ${reminder.subject} revision complete`,
        'lime'
      );
    },
    [revisionReminders, revisionState, todayStr, sessions, journalEntries, showToast]
  );

  const snoozeRevision = useCallback(
    (subject: string, days: number) => {
      const key = normalizeSubjectKey(subject);
      const reminder = revisionReminders.find((r) => r.subjectKey === key);
      if (!reminder) return;
      const nextMap = snoozeRevisionCycle(revisionState, reminder, todayStr, days);
      setRevisionState(nextMap);
      const updated = computeRevisionReminders(sessions, nextMap, todayStr, journalEntries).find(
        (r) => r.subjectKey === key
      );
      showToast(
        updated
          ? `Snoozed ${reminder.subject} revision to ${updated.dueDate}`
          : `Snoozed ${reminder.subject} revision by ${days}d`,
        'lilac'
      );
    },
    [revisionReminders, revisionState, todayStr, sessions, journalEntries, showToast]
  );

  const addSession = useCallback(
    (payload: ValidatedSessionPayload): StudySession => {
      const nowIso = new Date().toISOString();
      const created: StudySession = {
        id: createStableId('ses'),
        date: payload.date,
        subject: payload.subject,
        durationMinutes: payload.durationMinutes,
        confidence: payload.confidence,
        notes: payload.notes,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setSessions((prev) => {
        const prevQuests = computeGamification(prev, settings, todayStr, claimedStreakMilestones).quests;
        const next = [created, ...prev];
        const nextQuests = computeGamification(next, settings, todayStr, claimedStreakMilestones).quests;
        const newlyCompleted = nextQuests.find(
          (q, idx) => q.completed && !prevQuests[idx]?.completed
        );
        if (newlyCompleted && settings.showQuestsAndStreaks) {
          showToast(
            `Session saved · Quest completed: ${newlyCompleted.title} (+${newlyCompleted.xpReward} XP)`,
            'lime'
          );
        } else {
          showToast(
            `Saved ${payload.durationMinutes}m of ${payload.subject} (confidence ${payload.confidence}/5)`,
            'lime'
          );
        }
        return next;
      });
      return created;
    },
    [settings, todayStr, claimedStreakMilestones, showToast]
  );

  const updateSession = useCallback(
    (id: string, payload: ValidatedSessionPayload): boolean => {
      let found = false;
      setSessions((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          found = true;
          return {
            ...item,
            date: payload.date,
            subject: payload.subject,
            durationMinutes: payload.durationMinutes,
            confidence: payload.confidence,
            notes: payload.notes,
            updatedAt: new Date().toISOString(),
            isDemo: undefined,
          };
        })
      );
      if (found) {
        showToast(`Updated ${payload.subject} session — metrics recalculated`, 'lilac');
      }
      return found;
    },
    [showToast]
  );

  const deleteSession = useCallback(
    (id: string) => {
      setSessions((prev) => prev.filter((item) => item.id !== id));
      setEditingSessionId((prev) => (prev === id ? null : prev));
      showToast('Session deleted — all metrics, streaks, and alerts recalculated', 'signal');
    },
    [showToast]
  );

  const updateSettings = useCallback(
    (partial: Partial<StudySettings>) => {
      setSettings((prev) => ({ ...prev, ...partial }));
      showToast('Workspace settings saved locally', 'lilac');
    },
    [showToast]
  );

  const addJournalEntry = useCallback(
    (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>): JournalEntry => {
      const nowIso = new Date().toISOString();
      const created: JournalEntry = {
        ...entry,
        id: createStableId('jrn'),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setJournalEntries((prev) => [created, ...prev]);
      showToast(`Saved journal note "${entry.title}"`, 'lime');
      return created;
    },
    [showToast]
  );

  const updateJournalEntry = useCallback(
    (
      id: string,
      patch: Partial<Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>>
    ) => {
      setJournalEntries((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, ...patch, updatedAt: new Date().toISOString(), isDemo: undefined }
            : item
        )
      );
      showToast('Journal note updated', 'lilac');
    },
    [showToast]
  );

  const deleteJournalEntry = useCallback(
    (id: string) => {
      setJournalEntries((prev) => prev.filter((item) => item.id !== id));
      showToast('Journal note deleted', 'signal');
    },
    [showToast]
  );

  const loadDemoDataset = useCallback(() => {
    const demoSessions = createDemoSessions(todayStr);
    const demoJournal = createDemoJournalEntries(todayStr);
    setSessions((prev) => {
      const userOnly = prev.filter((s) => !s.isDemo);
      return [...demoSessions, ...userOnly];
    });
    setJournalEntries((prev) => {
      const userOnly = prev.filter((j) => !j.isDemo);
      return [...demoJournal, ...userOnly];
    });
    showToast('Demo dataset loaded — clearly labelled as demo records', 'lilac');
  }, [todayStr, showToast]);

  const clearDemoDataset = useCallback(() => {
    setSessions((prev) => prev.filter((s) => !s.isDemo));
    setJournalEntries((prev) => prev.filter((j) => !j.isDemo));
    showToast('Removed demo records — your personal records remain', 'signal');
  }, [showToast]);

  const clearAllData = useCallback(() => {
    stopAlarm();
    setSessions([]);
    setJournalEntries([]);
    setSettings({ ...DEFAULT_SETTINGS });
    setFocusSettings({ ...DEFAULT_FOCUS_SETTINGS });
    setAlarmSettings({ ...DEFAULT_ALARM_SETTINGS });
    setFocusTimer(createInitialFocusTimerState(DEFAULT_FOCUS_SETTINGS, ''));
    setRevisionState({});
    setClaimedStreakMilestones([]);
    loggedFocusRunsRef.current = new Set();
    alarmedRunsRef.current = new Set();
    setEditingSessionId(null);
    showToast('All local study data cleared', 'signal');
  }, [showToast, stopAlarm]);

  const importBackup = useCallback(
    (payload: {
      sessions?: StudySession[];
      settings?: StudySettings;
      journalEntries?: JournalEntry[];
    }) => {
      if (payload.sessions) setSessions(payload.sessions);
      if (payload.settings) setSettings(payload.settings);
      if (payload.journalEntries) setJournalEntries(payload.journalEntries);
      showToast('Backup restored locally', 'lime');
    },
    [showToast]
  );

  const value: StudyContextValue = {
    currentPage,
    navigate,
    prefillSubject,
    clearPrefillSubject: () => setPrefillSubject(''),
    editingSessionId,
    setEditingSessionId,
    assistantOpen,
    setAssistantOpen,
    prefersReducedMotion,
    toastMessage,
    dismissToast: () => setToastMessage(null),
    todayStr,
    sessions,
    sortedSessions,
    settings,
    journalEntries,
    hasDemoData,
    weeklyGoal,
    subjectSummaries,
    weakestSubject,
    dailyActivity7d,
    consistency,
    streakSummary,
    revisionReminders,
    smartAlerts,
    gamification,
    knownSubjects,
    focusSettings,
    focusTimer,
    focusRemainingMs,
    focusProgressPercent,
    alarmSettings,
    activeAlarm,
    notificationPermission,
    startFocus,
    pauseFocus,
    resumeFocus,
    resetFocus,
    switchFocusTimerMode,
    setFocusSubject,
    updateFocusSettings,
    updateAlarmSettings,
    previewAlarmSound,
    stopAlarm,
    toggleBrowserNotifications,
    dismissFocusCompletion,
    completeRevision,
    snoozeRevision,
    addSession,
    updateSession,
    deleteSession,
    updateSettings,
    addJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
    loadDemoDataset,
    clearDemoDataset,
    clearAllData,
    importBackup,
  };

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy() {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within StudyProvider');
  return ctx;
}
