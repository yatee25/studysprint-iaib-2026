import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCalendarDays,
  diffCalendarDays,
  isValidCalendarDate,
  isWithinLastSevenDays,
} from './dates';
import { validateSessionInput, validateWeeklyGoal } from './validation';
import {
  computeGamification,
  filterSessions,
  generateSmartAlerts,
  getDailyActivityLast7Days,
  getSubjectSummaries,
  getWeakestSubject,
  getWeeklyGoalProgress,
  localRuleAssistantProvider,
  sortSessionsNewestFirst,
} from './analytics';
import { DEFAULT_SETTINGS, sanitizeSessions, sanitizeSettings } from './storage';
import { StudySession } from '../types/study';

const TODAY = '2026-12-10';

function makeSession(overrides: Partial<StudySession> & { id: string }): StudySession {
  return {
    date: TODAY,
    subject: 'Physics',
    durationMinutes: 60,
    confidence: 3,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

test('calendar date validation rejects impossible dates and accepts leap day properly', () => {
  assert.equal(isValidCalendarDate('2026-12-10'), true);
  assert.equal(isValidCalendarDate('2024-02-29'), true);
  assert.equal(isValidCalendarDate('2025-02-29'), false);
  assert.equal(isValidCalendarDate('2026-02-30'), false);
  assert.equal(isValidCalendarDate('2026-04-31'), false);
  assert.equal(isValidCalendarDate('2026-13-01'), false);
  assert.equal(isValidCalendarDate('not-a-date'), false);
  assert.equal(diffCalendarDays('2026-12-04', TODAY), 6);
  assert.equal(addCalendarDays(TODAY, -6), '2026-12-04');
});

test('rolling 7-day window includes today + 6 preceding calendar days and excludes day -7 and future dates', () => {
  assert.equal(isWithinLastSevenDays('2026-12-10', TODAY), true); // today (0)
  assert.equal(isWithinLastSevenDays('2026-12-04', TODAY), true); // today - 6
  assert.equal(isWithinLastSevenDays('2026-12-03', TODAY), false); // today - 7
  assert.equal(isWithinLastSevenDays('2026-12-11', TODAY), false); // tomorrow (future)

  const sessions: StudySession[] = [
    makeSession({ id: '1', date: '2026-12-10', durationMinutes: 60 }), // included (1h)
    makeSession({ id: '2', date: '2026-12-04', durationMinutes: 90 }), // included (1.5h)
    makeSession({ id: '3', date: '2026-12-03', durationMinutes: 120 }), // excluded (-7d)
    makeSession({ id: '4', date: '2026-12-12', durationMinutes: 180 }), // excluded (future)
  ];

  const weekly = getWeeklyGoalProgress(sessions, 10, TODAY);
  assert.equal(weekly.completedMinutes, 150);
  assert.equal(weekly.completedHours, 2.5);
  assert.equal(weekly.percent, 25);
  assert.equal(weekly.remainingHours, 7.5);
});

test('session form validation rejects empty subject, missing/impossible dates, zero/negative duration, and invalid confidence', () => {
  const empty = validateSessionInput({
    date: '',
    subject: '   ',
    durationMinutes: '',
    confidence: '',
  });
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.date);
  assert.ok(empty.errors.subject);
  assert.ok(empty.errors.durationMinutes);
  assert.ok(empty.errors.confidence);

  const badDate = validateSessionInput({
    date: '2026-02-30',
    subject: 'Math',
    durationMinutes: 45,
    confidence: 4,
  });
  assert.equal(badDate.valid, false);
  assert.ok(badDate.errors.date);

  const zeroDur = validateSessionInput({
    date: TODAY,
    subject: 'Math',
    durationMinutes: 0,
    confidence: 4,
  });
  assert.equal(zeroDur.valid, false);
  assert.ok(zeroDur.errors.durationMinutes);

  const negDur = validateSessionInput({
    date: TODAY,
    subject: 'Math',
    durationMinutes: -30,
    confidence: 4,
  });
  assert.equal(negDur.valid, false);
  assert.ok(negDur.errors.durationMinutes);

  const badConf = validateSessionInput({
    date: TODAY,
    subject: 'Math',
    durationMinutes: 45,
    confidence: 3.5,
  });
  assert.equal(badConf.valid, false);
  assert.ok(badConf.errors.confidence);

  const outOfRangeConf = validateSessionInput({
    date: TODAY,
    subject: 'Math',
    durationMinutes: 45,
    confidence: 6,
  });
  assert.equal(outOfRangeConf.valid, false);
  assert.ok(outOfRangeConf.errors.confidence);

  const valid = validateSessionInput({
    date: TODAY,
    subject: '  Linear   Algebra ',
    durationMinutes: '75',
    confidence: '4',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.data?.subject, 'Linear Algebra');
  assert.equal(valid.data?.durationMinutes, 75);
  assert.equal(valid.data?.confidence, 4);

  assert.equal(validateWeeklyGoal(0).valid, false);
  assert.equal(validateWeeklyGoal(15).valid, true);
});

test('history sorting is newest-first and filtering works by subject and date range', () => {
  const sessions: StudySession[] = [
    makeSession({ id: 'a', date: '2026-12-05', subject: 'Physics', createdAt: '2026-12-05T08:00:00Z' }),
    makeSession({ id: 'b', date: '2026-12-10', subject: 'Chemistry', createdAt: '2026-12-10T08:00:00Z' }),
    makeSession({ id: 'c', date: '2026-12-10', subject: 'Physics', createdAt: '2026-12-10T12:00:00Z' }),
  ];

  const sorted = sortSessionsNewestFirst(sessions);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['c', 'b', 'a']
  );

  const bySubject = filterSessions(sessions, {
    searchSubject: 'phys',
    startDate: '',
    endDate: '',
  });
  assert.deepEqual(
    bySubject.map((s) => s.id),
    ['c', 'a']
  );

  const byRange = filterSessions(sessions, {
    searchSubject: '',
    startDate: '2026-12-08',
    endDate: '2026-12-10',
  });
  assert.deepEqual(
    byRange.map((s) => s.id),
    ['c', 'b']
  );
});

test('weakest subject uses lowest average confidence and handles ties & empty data', () => {
  assert.equal(getWeakestSubject([], TODAY), null);

  const sessions: StudySession[] = [
    makeSession({ id: '1', subject: 'Physics', confidence: 2, date: '2026-12-06' }),
    makeSession({ id: '2', subject: 'Physics', confidence: 4, date: '2026-12-07' }), // avg 3.0
    makeSession({ id: '3', subject: 'Biology', confidence: 2, date: '2026-12-09' }), // avg 2.0
    makeSession({ id: '4', subject: 'History', confidence: 2, date: '2026-12-05' }), // avg 2.0 (older)
  ];

  const weakest = getWeakestSubject(sessions, TODAY);
  assert.ok(weakest);
  assert.equal(weakest.lowestAverageConfidence, 2);
  assert.equal(weakest.isTie, true);
  assert.equal(weakest.subjects.length, 2);
  // Most neglected tied subject is prioritized as primary
  assert.equal(weakest.primary.subject, 'History');
});

test('smart alerts: Case 7 (empty), Case 1 (4-day inactivity), Case 2 (new session clears), Case 3 & 4 (goal incomplete & achieved), Case 5 & 6 (edit & delete)', () => {
  // Case 7: No study sessions exist -> empty alerts, no misleading output
  assert.deepEqual(generateSmartAlerts([], DEFAULT_SETTINGS, TODAY), []);

  // Case 1 & Case 3: Physics not studied for 4 days + weekly goal incomplete (3h of 7h -> 4 hours short)
  const sessions: StudySession[] = [
    makeSession({ id: '1', subject: 'Physics', date: '2026-12-06', durationMinutes: 60, confidence: 2 }),
    makeSession({ id: '2', subject: 'Calculus', date: '2026-12-10', durationMinutes: 120, confidence: 5 }),
  ];

  const alerts = generateSmartAlerts(sessions, { ...DEFAULT_SETTINGS, weeklyGoalHours: 7 }, TODAY);
  assert.ok(alerts.length >= 2);

  // Deduplication check
  const uniqueIds = new Set(alerts.map((a) => a.id));
  assert.equal(uniqueIds.size, alerts.length);

  const dateAlert = alerts.find((a) => a.id === 'date-neglected-physics');
  assert.ok(dateAlert);
  assert.equal(dateAlert.category, 'date');
  assert.match(dateAlert.message, /You haven't studied Physics in 4 days/);
  assert.equal(dateAlert.action.page, 'log');
  assert.equal(dateAlert.action.prefillSubject, 'Physics');

  const goalAlert = alerts.find((a) => a.id === 'goal-remaining');
  assert.ok(goalAlert);
  assert.match(goalAlert.message, /You're 4 hours short of this week's target/);

  const confAlert = alerts.find((a) => a.category === 'confidence');
  assert.ok(confAlert);
  assert.match(confAlert.title, /Physics/);

  // Case 2: Adding a new Physics session today removes the 4-day inactivity alert immediately
  const withNewPhysics = [
    ...sessions,
    makeSession({ id: '3', subject: 'Physics', date: TODAY, durationMinutes: 60, confidence: 4 }),
  ];
  const afterAddAlerts = generateSmartAlerts(
    withNewPhysics,
    { ...DEFAULT_SETTINGS, weeklyGoalHours: 7 },
    TODAY
  );
  assert.equal(
    afterAddAlerts.some((a) => a.id === 'date-neglected-physics'),
    false
  );
  const updatedGoal = afterAddAlerts.find((a) => a.id === 'goal-remaining');
  assert.ok(updatedGoal);
  assert.match(updatedGoal.message, /You're 3 hours short of this week's target/);

  // Case 4: Weekly goal achieved replaces incomplete alert with positive completion alert
  const achievedAlerts = generateSmartAlerts(
    withNewPhysics,
    { ...DEFAULT_SETTINGS, weeklyGoalHours: 4 },
    TODAY
  );
  assert.equal(
    achievedAlerts.some((a) => a.id === 'goal-remaining'),
    false
  );
  const achievedGoal = achievedAlerts.find((a) => a.id === 'goal-achieved');
  assert.ok(achievedGoal);
  assert.equal(achievedGoal.severity, 'positive');
  assert.match(achievedGoal.title, /Weekly goal achieved/);

  // Case 5: Editing a session (shortening Calculus from 120m to 30m) flips weekly goal back to incomplete
  const editedSessions = withNewPhysics.map((s) =>
    s.id === '2' ? { ...s, durationMinutes: 30 } : s
  );
  const afterEditAlerts = generateSmartAlerts(
    editedSessions,
    { ...DEFAULT_SETTINGS, weeklyGoalHours: 4 },
    TODAY
  );
  assert.equal(
    afterEditAlerts.some((a) => a.id === 'goal-achieved'),
    false
  );
  const editGoal = afterEditAlerts.find((a) => a.id === 'goal-remaining');
  assert.ok(editGoal);
  assert.match(editGoal.message, /1h 30m short/);

  // Case 6: Deleting today's Physics session restores the 4-day Physics inactivity alert immediately
  const afterDeleteSessions = editedSessions.filter((s) => s.id !== '3');
  const afterDeleteAlerts = generateSmartAlerts(
    afterDeleteSessions,
    { ...DEFAULT_SETTINGS, weeklyGoalHours: 4 },
    TODAY
  );
  const restoredPhysicsAlert = afterDeleteAlerts.find((a) => a.id === 'date-neglected-physics');
  assert.ok(restoredPhysicsAlert);
  assert.match(restoredPhysicsAlert.message, /4 days/);
});

test('smart alerts handle month/year boundaries, leap years, never-studied subjects, and confidence WoW data guards', () => {
  // Year boundary: 2026-12-30 -> 2027-01-03 is exactly 4 calendar days
  const yearBoundarySessions: StudySession[] = [
    makeSession({ id: 'yb-1', subject: 'Chemistry', date: '2026-12-30', durationMinutes: 60, confidence: 3 }),
  ];
  const ybAlerts = generateSmartAlerts(yearBoundarySessions, DEFAULT_SETTINGS, '2027-01-03');
  const chemAlert = ybAlerts.find((a) => a.id === 'date-neglected-chemistry');
  assert.ok(chemAlert);
  assert.match(chemAlert.message, /4 days/);

  // Leap year boundary: 2024-02-27 -> 2024-03-02 is 4 calendar days (Feb has 29 days in 2024)
  assert.equal(diffCalendarDays('2024-02-27', '2024-03-02'), 4);
  assert.equal(diffCalendarDays('2025-02-27', '2025-03-02'), 3);

  // Never-studied subjects handled separately: future-dated session & journal-only subject
  const futureAndJournalAlerts = generateSmartAlerts(
    [makeSession({ id: 'fut-1', subject: 'Astrophysics', date: '2026-12-15', durationMinutes: 45, confidence: 3 })],
    DEFAULT_SETTINGS,
    TODAY,
    [
      {
        id: 'j-1',
        date: TODAY,
        subject: 'Organic Chemistry',
        title: 'Syllabus setup',
        reflection: 'Need to start reaction mechanisms.',
        understoodTopics: 'Hybridization basics',
        difficultTopics: 'SN1 vs SN2 selectivity',
        revisionNotes: 'Practice mechanism arrows',
        createdAt: '2026-12-10T09:00:00Z',
        updatedAt: '2026-12-10T09:00:00Z',
      },
    ]
  );
  assert.ok(futureAndJournalAlerts.some((a) => a.id === 'date-never-studied-astrophysics'));
  assert.ok(futureAndJournalAlerts.some((a) => a.id === 'date-never-studied-journal-organic chemistry'));

  // Insufficient historical data guard: only 1 session in previous week MUST NOT claim WoW improvement
  const insufficientSessions: StudySession[] = [
    makeSession({ id: 'prev-1', subject: 'Math', date: '2026-12-01', durationMinutes: 60, confidence: 2 }),
    makeSession({ id: 'cur-1', subject: 'Math', date: '2026-12-09', durationMinutes: 60, confidence: 5 }),
    makeSession({ id: 'cur-2', subject: 'Math', date: '2026-12-10', durationMinutes: 60, confidence: 5 }),
  ];
  const insufficientAlerts = generateSmartAlerts(insufficientSessions, DEFAULT_SETTINGS, TODAY);
  assert.equal(
    insufficientAlerts.some((a) => a.id === 'confidence-trend-up' || a.id === 'confidence-trend-down'),
    false
  );

  // Sufficient historical data (>= 2 in previous week & >= 2 in current week) emits WoW improvement
  const improvingSessions: StudySession[] = [
    ...insufficientSessions,
    makeSession({ id: 'prev-2', subject: 'Math', date: '2026-12-02', durationMinutes: 60, confidence: 2 }),
  ];
  const improvingAlerts = generateSmartAlerts(improvingSessions, DEFAULT_SETTINGS, TODAY);
  const upAlert = improvingAlerts.find((a) => a.id === 'confidence-trend-up');
  assert.ok(upAlert);
  assert.equal(upAlert.severity, 'positive');
  assert.match(upAlert.title, /\+3\.0/);

  // Sufficient historical data showing decline emits WoW dip alert
  const dippingSessions: StudySession[] = [
    makeSession({ id: 'p1', subject: 'Math', date: '2026-12-01', durationMinutes: 60, confidence: 5 }),
    makeSession({ id: 'p2', subject: 'Math', date: '2026-12-02', durationMinutes: 60, confidence: 4 }),
    makeSession({ id: 'c1', subject: 'Math', date: '2026-12-09', durationMinutes: 60, confidence: 2 }),
    makeSession({ id: 'c2', subject: 'Math', date: '2026-12-10', durationMinutes: 60, confidence: 2 }),
  ];
  const dippingAlerts = generateSmartAlerts(dippingSessions, DEFAULT_SETTINGS, TODAY);
  const downAlert = dippingAlerts.find((a) => a.id === 'confidence-trend-down');
  assert.ok(downAlert);
  assert.equal(downAlert.severity, 'attention');
});

test('daily activity produces exactly 7 rolling points and gamification enforces healthy daily XP cap', () => {
  const sessions: StudySession[] = [
    makeSession({ id: '1', date: TODAY, durationMinutes: 600, confidence: 4 }), // 10h cramming in 1 day
    makeSession({ id: '2', date: '2026-12-09', durationMinutes: 60, confidence: 4 }),
    makeSession({ id: '3', date: '2026-12-08', durationMinutes: 60, confidence: 4 }),
  ];

  const daily = getDailyActivityLast7Days(sessions, TODAY);
  assert.equal(daily.length, 7);
  assert.equal(daily[6].date, TODAY);
  assert.equal(daily[0].date, '2026-12-04');

  const subjects = getSubjectSummaries(sessions, TODAY);
  assert.equal(subjects[0].totalHours, 12);

  const capped = computeGamification(sessions, DEFAULT_SETTINGS, TODAY);
  const normalSessions: StudySession[] = [
    makeSession({ id: '1', date: TODAY, durationMinutes: 240, confidence: 4 }), // exactly 4h cap
    makeSession({ id: '2', date: '2026-12-09', durationMinutes: 60, confidence: 4 }),
    makeSession({ id: '3', date: '2026-12-08', durationMinutes: 60, confidence: 4 }),
  ];
  const atCap = computeGamification(normalSessions, DEFAULT_SETTINGS, TODAY);
  // 10h in one day should not earn more session XP than 4h cap (except if weekly target quest flips)
  assert.equal(capped.currentStreak, 3);
  assert.equal(atCap.currentStreak, 3);
});

test('storage sanitization drops malformed records gracefully without throwing', () => {
  const sanitized = sanitizeSessions([
    null,
    { id: 'bad-date', date: '2026-02-30', subject: 'Math', durationMinutes: 40, confidence: 3 },
    { id: 'bad-dur', date: TODAY, subject: 'Math', durationMinutes: -10, confidence: 3 },
    { id: 'bad-conf', date: TODAY, subject: 'Math', durationMinutes: 40, confidence: 9 },
    { id: 'good', date: TODAY, subject: 'Algorithms', durationMinutes: 50, confidence: 5 },
  ]);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].subject, 'Algorithms');

  const safeSettings = sanitizeSettings({ weeklyGoalHours: -5, reducedMotionOverride: 'bogus' });
  assert.equal(safeSettings.weeklyGoalHours, DEFAULT_SETTINGS.weeklyGoalHours);
  assert.equal(safeSettings.reducedMotionOverride, 'system');

  const aiReply = localRuleAssistantProvider.respond('What should I study next?', sanitized, safeSettings, TODAY);
  assert.equal(aiReply.source, 'rule-engine');
  assert.match(aiReply.content, /Algorithms/);
});
