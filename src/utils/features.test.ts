import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FOCUS_SETTINGS,
  applySettingsToTimerState,
  completeFocusTimerPhase,
  computeRemainingMs,
  computeTimerProgressPercent,
  createInitialFocusTimerState,
  formatTimerClock,
  getNextRecommendedMode,
  pauseFocusTimer,
  resetFocusTimer,
  resumeFocusTimer,
  startFocusTimer,
  switchFocusMode,
} from './focusTimer';
import {
  computeDeduplicatedStreakMilestoneXp,
  getCalendarWeekStart,
  getStudyStreakSummary,
} from './streaks';
import {
  computeRevisionReminders,
  markRevisionCycleCompleted,
  snoozeRevisionCycle,
} from './revisions';
import { computeGamification, generateSmartAlerts } from './analytics';
import {
  DEFAULT_ALARM_SETTINGS,
  getCompletionNotificationCopy,
  resolveAlarmSoundForMode,
  sanitizeAlarmSettings,
  shouldTriggerAlarmForRun,
} from './alarmAudio';
import { JournalEntry, RevisionStateMap, StudySession, StudySettings } from '../types/study';

const TEST_SETTINGS: StudySettings = {
  weeklyGoalHours: 5,
  reducedMotionOverride: 'system',
  showQuestsAndStreaks: true,
  studentName: '',
};

function makeSession(
  id: string,
  date: string,
  subject: string,
  durationMinutes: number,
  confidence: 1 | 2 | 3 | 4 | 5 = 3
): StudySession {
  return {
    id,
    date,
    subject,
    durationMinutes,
    confidence,
    notes: '',
    createdAt: `${date}T10:00:00.000Z`,
    updatedAt: `${date}T10:00:00.000Z`,
  };
}

// =========================================================================
// FEATURE 2: FOCUS TIMER TESTS
// =========================================================================

test('Focus Timer: default settings are 25m focus, 5m short break, 15m long break after 4 sessions', () => {
  assert.equal(DEFAULT_FOCUS_SETTINGS.focusMinutes, 25);
  assert.equal(DEFAULT_FOCUS_SETTINGS.shortBreakMinutes, 5);
  assert.equal(DEFAULT_FOCUS_SETTINGS.longBreakMinutes, 15);
  assert.equal(DEFAULT_FOCUS_SETTINGS.sessionsBeforeLongBreak, 4);

  const initial = createInitialFocusTimerState(DEFAULT_FOCUS_SETTINGS, 'Physics');
  assert.equal(initial.mode, 'focus');
  assert.equal(initial.status, 'idle');
  assert.equal(formatTimerClock(initial.remainingMs), '25:00');
  assert.equal(getNextRecommendedMode(1, 4), 'shortBreak');
  assert.equal(getNextRecommendedMode(3, 4), 'shortBreak');
  assert.equal(getNextRecommendedMode(4, 4), 'longBreak');
  assert.equal(getNextRecommendedMode(8, 4), 'longBreak');
});

test('Focus Timer: time-based calculation does not drift across jumps, pause/resume, or refresh', () => {
  const settings = { ...DEFAULT_FOCUS_SETTINGS, focusMinutes: 25 };
  const t0 = 1_700_000_000_000;
  let state = createInitialFocusTimerState(settings, 'Calculus');
  state = startFocusTimer(state, settings, t0, 'run-1');

  // Simulate 10 minutes passing without any intermediate ticks (e.g., background tab or page refresh)
  const t10m = t0 + 10 * 60 * 1000;
  assert.equal(computeRemainingMs(state, t10m), 15 * 60 * 1000);
  assert.equal(formatTimerClock(computeRemainingMs(state, t10m)), '15:00');
  assert.equal(computeTimerProgressPercent(state, t10m), 40);

  // Pause at 10 minutes, wait 30 minutes while paused, then resume
  state = pauseFocusTimer(state, t10m);
  assert.equal(state.status, 'paused');
  const t40m = t10m + 30 * 60 * 1000;
  assert.equal(computeRemainingMs(state, t40m), 15 * 60 * 1000);

  state = resumeFocusTimer(state, t40m);
  assert.equal(state.status, 'running');
  assert.equal(computeRemainingMs(state, t40m + 5 * 60 * 1000), 10 * 60 * 1000);
});

test('Focus Timer: reset & mode switch never log incomplete sessions, and completion deduplicates strictly', () => {
  const settings = {
    focusMinutes: 20,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
  };
  const t0 = 1_700_000_000_000;
  let state = createInitialFocusTimerState(settings, 'Chemistry');
  state = applySettingsToTimerState(state, settings);
  assert.equal(formatTimerClock(state.remainingMs), '20:00');

  // Start then reset mid-way -> never emits a record
  state = startFocusTimer(state, settings, t0, 'run-aborted');
  const midRes = completeFocusTimerPhase(state, settings, t0 + 5 * 60 * 1000);
  assert.equal(midRes.completedFocusRecord, null);
  state = resetFocusTimer(state, settings);
  assert.equal(state.status, 'idle');
  assert.equal(state.completedFocusCount, 0);

  // Complete a full 20-minute focus session
  state = startFocusTimer(state, settings, t0, 'run-complete-1');
  const tEnd = t0 + 20 * 60 * 1000 + 500;
  const done1 = completeFocusTimerPhase(state, settings, tEnd);
  assert.ok(done1.completedFocusRecord);
  assert.equal(done1.completedFocusRecord.subject, 'Chemistry');
  assert.equal(done1.completedFocusRecord.durationMinutes, 20);
  assert.equal(done1.nextState.completedFocusCount, 1);
  assert.equal(done1.nextState.lastCompleted?.recommendedNextMode, 'shortBreak');

  // Calling complete again on the already-completed state OR re-running with the same runId never duplicates
  const dupAttempt1 = completeFocusTimerPhase(done1.nextState, settings, tEnd + 1000);
  assert.equal(dupAttempt1.completedFocusRecord, null);

  const replayedRunning = {
    ...done1.nextState,
    status: 'running' as const,
    endTimeMs: tEnd,
    runId: 'run-complete-1',
  };
  const dupAttempt2 = completeFocusTimerPhase(replayedRunning, settings, tEnd + 2000);
  assert.equal(dupAttempt2.completedFocusRecord, null);
  assert.equal(dupAttempt2.nextState.completedFocusCount, 1);

  // Completing a short break never emits a study session record and recommends returning to focus
  let breakState = switchFocusMode(done1.nextState, 'shortBreak', settings);
  breakState = startFocusTimer(breakState, settings, tEnd, 'run-break-1');
  const breakDone = completeFocusTimerPhase(breakState, settings, tEnd + 5 * 60 * 1000);
  assert.equal(breakDone.completedFocusRecord, null);
  assert.equal(breakDone.nextState.lastCompleted?.recommendedNextMode, 'focus');
});

test('Focus Timer: 4th completed focus session recommends a Long Break', () => {
  const settings = { ...DEFAULT_FOCUS_SETTINGS, focusMinutes: 25 };
  const t0 = 1_700_000_000_000;
  let state = createInitialFocusTimerState(settings, 'Biology');
  state = { ...state, completedFocusCount: 3 };
  state = startFocusTimer(state, settings, t0, 'run-4th');

  const done = completeFocusTimerPhase(state, settings, t0 + 25 * 60 * 1000);
  assert.ok(done.completedFocusRecord);
  assert.equal(done.nextState.completedFocusCount, 4);
  assert.equal(done.nextState.lastCompleted?.recommendedNextMode, 'longBreak');
});

// =========================================================================
// FEATURE 3: STUDY STREAKS & DEDUPLICATED MILESTONES TESTS
// =========================================================================

test('Study Streaks: calculates consecutive days across month/leap boundaries and recalculates on delete', () => {
  // 2024 is a leap year: Feb 28, Feb 29, Mar 1, Mar 2 -> 4-day streak
  const sessions: StudySession[] = [
    makeSession('s1', '2024-02-28', 'Physics', 45),
    makeSession('s2', '2024-02-29', 'Physics', 30),
    makeSession('s3', '2024-03-01', 'Math', 60),
    makeSession('s4', '2024-03-02', 'Biology', 40),
    // Earlier 2-day run separated by gap
    makeSession('s0a', '2024-02-10', 'History', 30),
    makeSession('s0b', '2024-02-11', 'History', 30),
  ];

  const summary = getStudyStreakSummary(sessions, '2024-03-02');
  assert.equal(summary.currentStreak, 4);
  assert.equal(summary.longestStreak, 4);
  assert.equal(summary.studiedToday, true);
  assert.equal(summary.studyDaysLast7, 4);
  assert.equal(summary.sevenDayCalendar.length, 7);
  assert.equal(summary.sevenDayCalendar.filter((d) => d.studied).length, 4);
  // 2024-03-02 is Saturday; Monday of that week is 2024-02-26 -> all 4 sessions are in current week
  assert.equal(getCalendarWeekStart('2024-03-02'), '2024-02-26');
  assert.equal(summary.studyDaysCalendarWeek, 4);

  // Deleting Mar 1 breaks the current streak to 1 day (Mar 2) and drops longest to 2 days (Feb 28-29)
  const afterDelete = getStudyStreakSummary(
    sessions.filter((s) => s.id !== 's3'),
    '2024-03-02'
  );
  assert.equal(afterDelete.currentStreak, 1);
  assert.equal(afterDelete.longestStreak, 2);
  assert.equal(afterDelete.studyDaysLast7, 3);
});

test('Study Streaks: rest days show encouraging non-punishing copy and milestones never double-count XP', () => {
  const sessions: StudySession[] = [
    makeSession('s1', '2026-05-01', 'Math', 60),
    makeSession('s2', '2026-05-02', 'Math', 60),
    makeSession('s3', '2026-05-03', 'Math', 60),
  ];

  // 4 days later -> rest days taken, current streak is 0, longest is 3
  const summary = getStudyStreakSummary(sessions, '2026-05-07');
  assert.equal(summary.currentStreak, 0);
  assert.equal(summary.longestStreak, 3);
  assert.match(summary.encouragementMessage, /Rest days are part of deep learning/i);
  assert.equal(summary.milestones.find((m) => m.days === 3)?.unlocked, true);
  assert.equal(summary.milestones.find((m) => m.days === 7)?.unlocked, false);

  // Deduplicated milestone XP: passing already-claimed [3] yields the exact same 75 XP (never 150 XP)
  const xpFirst = computeDeduplicatedStreakMilestoneXp(3, []);
  const xpSecond = computeDeduplicatedStreakMilestoneXp(3, [3]);
  assert.equal(xpFirst.totalMilestoneXp, 75);
  assert.equal(xpSecond.totalMilestoneXp, 75);

  const g1 = computeGamification(sessions, TEST_SETTINGS, '2026-05-07', []);
  const g2 = computeGamification(sessions, TEST_SETTINGS, '2026-05-07', [3]);
  assert.equal(g1.totalXp, g2.totalXp);
  assert.equal(g1.achievements.find((a) => a.id === 'ach-streak-3')?.unlocked, true);
});

// =========================================================================
// FEATURE 4: REVISION REMINDERS TESTS
// =========================================================================

test('Revision Reminders: schedules 1, 3, and 7 day intervals, marks overdue/due/upcoming, and prevents duplicates', () => {
  const today = '2026-06-10';
  const sessions: StudySession[] = [
    makeSession('r1', '2026-06-05', 'Physics', 60, 2), // +1d due Jun 6 -> 4d overdue
    makeSession('r2', '2026-06-09', 'Chemistry', 45, 3), // +1d due Jun 10 -> due today
    makeSession('r3', '2026-06-10', 'Calculus', 50, 4), // +1d due Jun 11 -> upcoming
  ];
  const journal: JournalEntry[] = [
    {
      id: 'j1',
      date: '2026-06-05',
      title: 'Newton laws',
      subject: 'Physics',
      reflection: 'Reviewed Newton laws',
      understoodTopics: 'F = ma',
      difficultTopics: 'Friction planes',
      revisionNotes: 'Re-derive incline examples',
      createdAt: '2026-06-05T10:00:00.000Z',
      updatedAt: '2026-06-05T10:00:00.000Z',
    },
  ];

  let revState: RevisionStateMap = {};
  const list = computeRevisionReminders(sessions, revState, today, journal);
  assert.equal(list.length, 3);

  const physics = list.find((r) => r.subject === 'Physics')!;
  const chem = list.find((r) => r.subject === 'Chemistry')!;
  const calc = list.find((r) => r.subject === 'Calculus')!;

  assert.equal(physics.status, 'overdue');
  assert.equal(physics.intervalDays, 1);
  assert.equal(physics.dueDate, '2026-06-06');
  assert.equal(physics.daysDelta, 4);
  assert.equal(physics.journalNotesCount, 1);

  assert.equal(chem.status, 'due');
  assert.equal(chem.dueDate, '2026-06-10');

  assert.equal(calc.status, 'upcoming');
  assert.equal(calc.dueDate, '2026-06-11');

  // Marking overdue Physics revised advances to Stage 1 (+3 days from today => Jun 13, upcoming)
  revState = markRevisionCycleCompleted(revState, physics, today);
  // Repeating the same mark for the same reminder does not duplicate stages
  revState = markRevisionCycleCompleted(revState, physics, today);
  assert.deepEqual(revState.physics.completedStages, [0]);

  const afterMark = computeRevisionReminders(sessions, revState, today, journal);
  const physicsStage1 = afterMark.find((r) => r.subject === 'Physics')!;
  assert.equal(physicsStage1.stageIndex, 1);
  assert.equal(physicsStage1.intervalDays, 3);
  assert.equal(physicsStage1.dueDate, '2026-06-13');
  assert.equal(physicsStage1.status, 'upcoming');

  // Marking Stage 1 revised on Jun 13 advances to Stage 2 (+7 days => Jun 20)
  revState = markRevisionCycleCompleted(revState, physicsStage1, '2026-06-13');
  const afterStage1 = computeRevisionReminders(sessions, revState, '2026-06-13', journal);
  const physicsStage2 = afterStage1.find((r) => r.subject === 'Physics')!;
  assert.equal(physicsStage2.stageIndex, 2);
  assert.equal(physicsStage2.intervalDays, 7);
  assert.equal(physicsStage2.dueDate, '2026-06-20');

  // Snoozing due Chemistry by +2 days moves it to upcoming (Jun 12)
  revState = snoozeRevisionCycle(revState, chem, today, 2);
  const afterSnooze = computeRevisionReminders(sessions, revState, today, journal);
  const chemSnoozed = afterSnooze.find((r) => r.subject === 'Chemistry')!;
  assert.equal(chemSnoozed.status, 'upcoming');
  assert.equal(chemSnoozed.isSnoozed, true);
  assert.equal(chemSnoozed.dueDate, '2026-06-12');
});

test('Smart Insights integrates due/overdue Revision Reminders dynamically', () => {
  const today = '2026-06-10';
  const sessions: StudySession[] = [
    makeSession('s1', '2026-06-05', 'Physics', 60, 2),
    makeSession('s2', '2026-06-09', 'Biology', 45, 4),
  ];
  const reminders = computeRevisionReminders(sessions, {}, today, []);
  const alerts = generateSmartAlerts(sessions, TEST_SETTINGS, today, [], reminders);

  const revAlerts = alerts.filter((a) => a.category === 'revision');
  assert.ok(revAlerts.length >= 1, 'Expected at least one revision alert in Smart Insights');
  assert.ok(revAlerts.some((a) => a.title.includes('Physics')));
  assert.equal(revAlerts[0].action?.page, 'revision');
});

// =========================================================================
// FOCUS TIMER ALARM TESTS
// =========================================================================

test('Focus Timer Alarm: distinct default focus/break sounds and strict settings sanitization', () => {
  assert.notEqual(DEFAULT_ALARM_SETTINGS.focusSound, DEFAULT_ALARM_SETTINGS.breakSound);
  assert.equal(resolveAlarmSoundForMode('focus', DEFAULT_ALARM_SETTINGS), 'crystal-chime');
  assert.equal(resolveAlarmSoundForMode('shortBreak', DEFAULT_ALARM_SETTINGS), 'soft-marimba');
  assert.equal(resolveAlarmSoundForMode('longBreak', DEFAULT_ALARM_SETTINGS), 'soft-marimba');

  const sanitized = sanitizeAlarmSettings({
    enabled: false,
    volume: 2.5,
    focusSound: 'invalid-tone',
    breakSound: 'zen-bowl',
    repeatUntilStopped: true,
    browserNotificationsEnabled: true,
  });
  assert.equal(sanitized.enabled, false);
  assert.equal(sanitized.volume, 1);
  assert.equal(sanitized.focusSound, DEFAULT_ALARM_SETTINGS.focusSound);
  assert.equal(sanitized.breakSound, 'zen-bowl');
  assert.equal(sanitized.repeatUntilStopped, true);
  assert.equal(sanitized.browserNotificationsEnabled, true);
});

test('Focus Timer Alarm: prevents muted, zero-volume, and duplicate run alarms, and builds clear copy', () => {
  const triggered = new Set<string>(['run-done']);
  assert.equal(shouldTriggerAlarmForRun('run-new', triggered, DEFAULT_ALARM_SETTINGS), true);
  assert.equal(shouldTriggerAlarmForRun('run-done', triggered, DEFAULT_ALARM_SETTINGS), false);
  assert.equal(
    shouldTriggerAlarmForRun('run-new', triggered, { ...DEFAULT_ALARM_SETTINGS, enabled: false }),
    false
  );
  assert.equal(
    shouldTriggerAlarmForRun('run-new', triggered, { ...DEFAULT_ALARM_SETTINGS, volume: 0 }),
    false
  );
  assert.equal(shouldTriggerAlarmForRun(null, triggered, DEFAULT_ALARM_SETTINGS), false);

  const focusCopy = getCompletionNotificationCopy({
    runId: 'run-1',
    mode: 'focus',
    subject: 'Physics',
    durationMinutes: 25,
    completedAtIso: '2026-12-14T10:00:00.000Z',
    recommendedNextMode: 'shortBreak',
  });
  assert.equal(focusCopy.title, 'Focus session complete!');
  assert.match(focusCopy.body, /25m of Physics/);

  const breakCopy = getCompletionNotificationCopy({
    runId: 'run-2',
    mode: 'shortBreak',
    subject: 'Physics',
    durationMinutes: 5,
    completedAtIso: '2026-12-14T10:05:00.000Z',
    recommendedNextMode: 'focus',
  });
  assert.equal(breakCopy.title, 'Break finished!');
});
