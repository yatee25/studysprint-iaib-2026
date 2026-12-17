import {
  AchievementItem,
  DailyActivityPoint,
  GamificationSummary,
  JournalEntry,
  QuestItem,
  RevisionReminder,
  SessionFilter,
  SmartAlert,
  StudyAssistantProvider,
  StudySession,
  StudySettings,
  SubjectSummary,
  WeakestSubjectResult,
  WeeklyGoalProgress,
} from '../types/study';
import {
  addCalendarDays,
  diffCalendarDays,
  getRollingSevenDayDates,
  getShortWeekday,
  isValidCalendarDate,
  isWithinLastSevenDays,
  isWithinPreviousSevenDays,
} from './dates';
import {
  computeDeduplicatedStreakMilestoneXp,
  STREAK_MILESTONE_DEFINITIONS,
} from './streaks';

export const HEALTHY_DAILY_XP_CAP_MINUTES = 240; // 4h/day healthy cap to avoid rewarding cramming

export function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

export function minutesToHours(minutes: number): number {
  return roundToTwoDecimals(minutes / 60);
}

export function formatHours(hours: number): string {
  const rounded = roundToOneDecimal(hours);
  return `${rounded.toFixed(1)}h`;
}

export function formatMinutesVerbose(minutes: number): string {
  const whole = Math.round(minutes);
  const h = Math.floor(whole / 60);
  const m = whole % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatDurationNatural(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes));
  const h = Math.floor(whole / 60);
  const m = whole % 60;
  if (h === 0) return `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  if (m === 0) return `${h} ${h === 1 ? 'hour' : 'hours'}`;
  return `${h}h ${m}m`;
}

/**
 * Sorts study sessions newest-first by calendar date, breaking ties by createdAt descending.
 */
export function sortSessionsNewestFirst(sessions: StudySession[]): StudySession[] {
  return [...sessions].sort((a, b) => {
    const dateCompare = b.date.localeCompare(a.date);
    if (dateCompare !== 0) return dateCompare;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

/**
 * Applies subject search and inclusive date-range filtering to sessions, returning newest-first.
 */
export function filterSessions(
  sessions: StudySession[],
  filter: SessionFilter
): StudySession[] {
  const query = filter.searchSubject.trim().toLowerCase();
  const start = isValidCalendarDate(filter.startDate) ? filter.startDate.trim() : '';
  const end = isValidCalendarDate(filter.endDate) ? filter.endDate.trim() : '';

  return sortSessionsNewestFirst(sessions).filter((session) => {
    if (query && !session.subject.toLowerCase().includes(query)) {
      return false;
    }
    if (start && session.date < start) {
      return false;
    }
    if (end && session.date > end) {
      return false;
    }
    return true;
  });
}

/**
 * Returns sessions within the rolling last-7-calendar-days window:
 * today and the preceding 6 calendar days (inclusive), strictly excluding future dates.
 */
export function getLast7DaysSessions(
  sessions: StudySession[],
  todayStr: string
): StudySession[] {
  return sessions.filter((s) => isWithinLastSevenDays(s.date, todayStr));
}

/**
 * Returns all non-future sessions (date <= todayStr).
 */
export function getNonFutureSessions(
  sessions: StudySession[],
  todayStr: string
): StudySession[] {
  return sessions.filter((s) => isValidCalendarDate(s.date) && s.date <= todayStr);
}

/**
 * Computes weekly study hours and goal progress from rolling last-7-calendar-days sessions.
 */
export function getWeeklyGoalProgress(
  sessions: StudySession[],
  weeklyGoalHours: number,
  todayStr: string
): WeeklyGoalProgress {
  const recent = getLast7DaysSessions(sessions, todayStr);
  const completedMinutes = recent.reduce((sum, s) => sum + s.durationMinutes, 0);
  const completedHours = minutesToHours(completedMinutes);
  const safeTarget = weeklyGoalHours > 0 ? weeklyGoalHours : 10;
  const targetMinutes = Math.round(safeTarget * 60);
  const rawPercent = targetMinutes > 0 ? Math.round((completedMinutes / targetMinutes) * 100) : 0;
  const percent = Math.max(0, Math.min(100, rawPercent));
  const remainingMinutes = Math.max(0, targetMinutes - completedMinutes);
  const remainingHours = roundToOneDecimal(remainingMinutes / 60);

  return {
    completedHours,
    completedMinutes,
    targetHours: safeTarget,
    targetMinutes,
    percent,
    rawPercent,
    remainingHours,
    remainingMinutes,
    achieved: completedMinutes >= targetMinutes,
  };
}

/**
 * Aggregates recorded sessions by subject (case-insensitive grouping, preserving first canonical label).
 */
export function getSubjectSummaries(
  sessions: StudySession[],
  todayStr: string
): SubjectSummary[] {
  if (sessions.length === 0) return [];

  const totalMinutesAll = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const groups = new Map<
    string,
    {
      canonicalName: string;
      items: StudySession[];
    }
  >();

  // Sort newest-first so latestConfidence and canonical display name prefer most recent entry
  const ordered = sortSessionsNewestFirst(sessions);

  for (const session of ordered) {
    const key = session.subject.trim().toLowerCase();
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(session);
    } else {
      groups.set(key, {
        canonicalName: session.subject.trim(),
        items: [session],
      });
    }
  }

  const summaries: SubjectSummary[] = [];
  for (const { canonicalName, items } of groups.values()) {
    const totalMinutes = items.reduce((sum, s) => sum + s.durationMinutes, 0);
    const last7DaysMinutes = items
      .filter((s) => isWithinLastSevenDays(s.date, todayStr))
      .reduce((sum, s) => sum + s.durationMinutes, 0);
    const confidenceSum = items.reduce((sum, s) => sum + s.confidence, 0);
    const averageConfidence = roundToTwoDecimals(confidenceSum / items.length);

    // Most recent non-future session for daysSinceLastStudied
    const pastOrTodayItems = items.filter((s) => s.date <= todayStr);
    const lastStudiedDate =
      pastOrTodayItems.length > 0 ? pastOrTodayItems[0].date : items[0].date;
    const daysSinceLastStudied =
      pastOrTodayItems.length > 0
        ? diffCalendarDays(pastOrTodayItems[0].date, todayStr)
        : null;

    summaries.push({
      subject: canonicalName,
      totalMinutes,
      totalHours: minutesToHours(totalMinutes),
      last7DaysMinutes,
      last7DaysHours: minutesToHours(last7DaysMinutes),
      sessionCount: items.length,
      averageConfidence,
      latestConfidence: items[0].confidence,
      lastStudiedDate,
      daysSinceLastStudied,
      sharePercent:
        totalMinutesAll > 0 ? Math.round((totalMinutes / totalMinutesAll) * 100) : 0,
    });
  }

  return summaries.sort((a, b) => b.totalMinutes - a.totalMinutes || a.subject.localeCompare(b.subject));
}

/**
 * Finds the weakest subject based strictly on the lowest average recorded confidence
 * among subjects with recorded sessions. Handles ties transparently.
 */
export function getWeakestSubject(
  sessions: StudySession[],
  todayStr: string
): WeakestSubjectResult | null {
  const summaries = getSubjectSummaries(sessions, todayStr);
  if (summaries.length === 0) return null;

  const lowest = Math.min(...summaries.map((s) => s.averageConfidence));
  const tied = summaries
    .filter((s) => Math.abs(s.averageConfidence - lowest) < 0.001)
    .sort((a, b) => {
      // Tie-breaker: most neglected first, then alphabetical
      const daysA = a.daysSinceLastStudied ?? -1;
      const daysB = b.daysSinceLastStudied ?? -1;
      if (daysB !== daysA) return daysB - daysA;
      return a.subject.localeCompare(b.subject);
    });

  return {
    subjects: tied,
    lowestAverageConfidence: lowest,
    primary: tied[0],
    isTie: tied.length > 1,
  };
}

/**
 * Builds the rolling 7-calendar-day daily activity dataset for charts.
 */
export function getDailyActivityLast7Days(
  sessions: StudySession[],
  todayStr: string
): DailyActivityPoint[] {
  const dates = getRollingSevenDayDates(todayStr);

  return dates.map((date) => {
    const daySessions = sessions.filter((s) => s.date === date);
    const minutes = daySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    const avgConfidence =
      daySessions.length > 0
        ? roundToTwoDecimals(
            daySessions.reduce((sum, s) => sum + s.confidence, 0) / daySessions.length
          )
        : null;
    const shortDay = getShortWeekday(date);
    const dayNum = date.slice(8, 10);

    return {
      date,
      label: `${shortDay} ${dayNum}`,
      shortDay,
      minutes,
      hours: minutesToHours(minutes),
      sessionCount: daySessions.length,
      avgConfidence,
    };
  });
}

/**
 * Computes active days in the last 7 calendar days (0..7) and percentage.
 */
export function getWeeklyConsistency(
  sessions: StudySession[],
  todayStr: string
): { activeDays: number; totalDays: number; percent: number } {
  const recent = getLast7DaysSessions(sessions, todayStr);
  const uniqueDates = new Set(recent.map((s) => s.date));
  const activeDays = uniqueDates.size;
  return {
    activeDays,
    totalDays: 7,
    percent: Math.round((activeDays / 7) * 100),
  };
}

/**
 * Computes consecutive calendar-day study streaks up to `todayStr` (ignoring future dates).
 * Current streak stays alive if the user studied today OR yesterday (so morning users aren't reset prematurely).
 */
export function getStudyStreaks(
  sessions: StudySession[],
  todayStr: string
): { currentStreak: number; longestStreak: number } {
  const validPastDates = Array.from(
    new Set(
      sessions
        .filter((s) => isValidCalendarDate(s.date) && s.date <= todayStr)
        .map((s) => s.date)
    )
  ).sort();

  if (validPastDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // Longest streak across all history
  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < validPastDates.length; i += 1) {
    const gap = diffCalendarDays(validPastDates[i - 1], validPastDates[i]);
    if (gap === 1) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 1;
    }
  }

  // Current streak anchored at today or yesterday
  const dateSet = new Set(validPastDates);
  const yesterdayStr = addCalendarDays(todayStr, -1);
  let anchor: string | null = null;
  if (dateSet.has(todayStr)) {
    anchor = todayStr;
  } else if (dateSet.has(yesterdayStr)) {
    anchor = yesterdayStr;
  }

  let currentStreak = 0;
  if (anchor) {
    let cursor = anchor;
    while (dateSet.has(cursor)) {
      currentStreak += 1;
      cursor = addCalendarDays(cursor, -1);
    }
  }

  return { currentStreak, longestStreak };
}

export interface WeeklyConfidenceComparison {
  hasSufficientData: boolean;
  thisWeekAvg: number | null;
  prevWeekAvg: number | null;
  delta: number | null;
  thisWeekCount: number;
  prevWeekCount: number;
}

/**
 * Compares average confidence in the rolling current 7 days ([today-6..today])
 * against the preceding 7 calendar days ([today-13..today-7]).
 * Requires at least 2 sessions in BOTH windows before claiming a trend.
 */
export function getWeeklyConfidenceComparison(
  sessions: StudySession[],
  todayStr: string
): WeeklyConfidenceComparison {
  const thisWeek = sessions.filter((s) => isWithinLastSevenDays(s.date, todayStr));
  const prevWeek = sessions.filter((s) => isWithinPreviousSevenDays(s.date, todayStr));

  const thisWeekAvg =
    thisWeek.length > 0
      ? roundToTwoDecimals(thisWeek.reduce((sum, s) => sum + s.confidence, 0) / thisWeek.length)
      : null;
  const prevWeekAvg =
    prevWeek.length > 0
      ? roundToTwoDecimals(prevWeek.reduce((sum, s) => sum + s.confidence, 0) / prevWeek.length)
      : null;

  const hasSufficientData = thisWeek.length >= 2 && prevWeek.length >= 2;
  const delta =
    hasSufficientData && thisWeekAvg !== null && prevWeekAvg !== null
      ? roundToTwoDecimals(thisWeekAvg - prevWeekAvg)
      : null;

  return {
    hasSufficientData,
    thisWeekAvg,
    prevWeekAvg,
    delta,
    thisWeekCount: thisWeek.length,
    prevWeekCount: prevWeek.length,
  };
}

/**
 * Generates genuinely dynamic, data-backed Smart Alerts from saved sessions, settings,
 * local calendar dates, and optional journal entries.
 * - Alert 1 (Date-based): Tracks 3+ day subject inactivity, handles never-studied subjects separately,
 *   and provides a live cadence/recency signal when all subjects are recently studied.
 * - Alert 2 (Weekly Goal): Exact minute-based remaining time over today + previous 6 calendar days,
 *   switching to a positive completion message when achieved.
 * - Alert 3 (Confidence): Surfaces consistently low-confidence subjects and week-over-week trends
 *   strictly when sufficient historical data exists (>= 2 sessions in both weeks).
 * Deduplicates by ID and orders deterministically by priority.
 */
export function generateSmartAlerts(
  sessions: StudySession[],
  settings: StudySettings,
  todayStr: string,
  journalEntries: JournalEntry[] = [],
  revisionReminders: RevisionReminder[] = []
): SmartAlert[] {
  const rawAlerts: SmartAlert[] = [];
  const subjects = getSubjectSummaries(sessions, todayStr);
  const studiedSubjectKeys = new Set(subjects.map((s) => s.subject.trim().toLowerCase()));

  // Track subjects noted in the Study Journal that have never had a study session logged
  const neverStudiedJournalSubjects: string[] = [];
  const seenJournalKeys = new Set<string>();
  for (const entry of journalEntries) {
    const clean = entry.subject.trim();
    const key = clean.toLowerCase();
    if (!clean || key === 'general' || studiedSubjectKeys.has(key) || seenJournalKeys.has(key)) {
      continue;
    }
    seenJournalKeys.add(key);
    neverStudiedJournalSubjects.push(clean);
  }

  // If no study sessions exist AND no unstudied journal subjects exist, return empty (no misleading alerts)
  if (sessions.length === 0 && neverStudiedJournalSubjects.length === 0) {
    return [];
  }

  // 1. DATE-BASED ALERTS: Subject Inactivity (3+ days) & Never-Studied Handling
  const subjectsWithPast = subjects
    .filter((s) => s.daysSinceLastStudied !== null)
    .sort(
      (a, b) =>
        (b.daysSinceLastStudied ?? 0) - (a.daysSinceLastStudied ?? 0) ||
        a.subject.localeCompare(b.subject)
    );

  const inactiveSubjects = subjectsWithPast.filter(
    (s) => s.daysSinceLastStudied !== null && s.daysSinceLastStudied >= 3
  );

  // Emit per-subject inactivity alerts (up to top 3 longest gaps to keep dashboard crisp)
  for (const subj of inactiveSubjects.slice(0, 3)) {
    const gapDays = subj.daysSinceLastStudied ?? 3;
    const key = subj.subject.trim().toLowerCase();
    rawAlerts.push({
      id: `date-neglected-${key}`,
      category: 'date',
      severity: 'attention',
      priority: gapDays >= 5 ? 'high' : 'medium',
      title: `${subj.subject} hasn't been studied in ${gapDays} days`,
      message: `You haven't studied ${subj.subject} in ${gapDays} days (last session on ${subj.lastStudiedDate}). Consider revising it today.`,
      metricLabel: `${gapDays}d gap`,
      relatedSubject: subj.subject,
      action: {
        label: `Log ${subj.subject}`,
        page: 'log',
        prefillSubject: subj.subject,
      },
      secondaryAction: {
        label: 'Journal',
        page: 'journal',
      },
    });
  }

  // Handle subjects that have NEVER been studied separately:
  // (a) Subjects with only future-dated sessions
  const futureOnlySubjects = subjects.filter((s) => s.daysSinceLastStudied === null);
  for (const subj of futureOnlySubjects.slice(0, 2)) {
    const key = subj.subject.trim().toLowerCase();
    rawAlerts.push({
      id: `date-never-studied-${key}`,
      category: 'date',
      severity: 'info',
      priority: 'low',
      title: `${subj.subject} hasn't been studied yet`,
      message: `${subj.subject} only has a future-dated entry (${subj.lastStudiedDate}) and hasn't been completed yet. It will count toward your 7-day total once studied.`,
      metricLabel: 'Not yet studied',
      relatedSubject: subj.subject,
      action: {
        label: `Log ${subj.subject}`,
        page: 'log',
        prefillSubject: subj.subject,
      },
    });
  }

  // (b) Subjects written about in the Study Journal with zero recorded study sessions
  for (const subjName of neverStudiedJournalSubjects.slice(0, 2)) {
    const key = subjName.toLowerCase();
    rawAlerts.push({
      id: `date-never-studied-journal-${key}`,
      category: 'date',
      severity: 'info',
      priority: 'medium',
      title: `${subjName} has never been studied`,
      message: `You created journal notes for ${subjName}, but haven't logged a study session for it yet. Record your first block to start tracking progress.`,
      metricLabel: 'Never studied',
      relatedSubject: subjName,
      action: {
        label: `Start ${subjName}`,
        page: 'log',
        prefillSubject: subjName,
      },
      secondaryAction: {
        label: 'View Journal',
        page: 'journal',
      },
    });
  }

  // If sessions exist and no inactivity/never-studied alert fired, surface a genuine date-based recency alert
  if (sessions.length > 0 && inactiveSubjects.length === 0 && futureOnlySubjects.length === 0) {
    const consistency = getWeeklyConsistency(sessions, todayStr);
    const mostRecentPast = [...subjectsWithPast].sort(
      (a, b) => (a.daysSinceLastStudied ?? 999) - (b.daysSinceLastStudied ?? 999)
    )[0];
    const mostNeglected = subjectsWithPast[0];
    const daysSinceAny = mostRecentPast?.daysSinceLastStudied ?? 0;

    if (daysSinceAny >= 1 && mostRecentPast) {
      rawAlerts.push({
        id: 'date-daily-nudge',
        category: 'date',
        severity: 'info',
        priority: 'medium',
        title: `No session logged today yet`,
        message: `Your most recent session was ${daysSinceAny} ${daysSinceAny === 1 ? 'day' : 'days'} ago (${mostRecentPast.subject}). Logging a short block today protects your 7-day cadence.`,
        metricLabel: `${daysSinceAny}d since last`,
        relatedSubject: mostRecentPast.subject,
        action: {
          label: `Log ${mostRecentPast.subject}`,
          page: 'log',
          prefillSubject: mostRecentPast.subject,
        },
      });
    } else if (mostNeglected) {
      const oldestGap = mostNeglected.daysSinceLastStudied ?? 0;
      rawAlerts.push({
        id: 'date-cadence-active',
        category: 'date',
        severity: 'positive',
        priority: 'low',
        title: `Active cadence across ${consistency.activeDays} of 7 days`,
        message:
          oldestGap > 0
            ? `You logged study time today and stayed active on ${consistency.activeDays} of the last 7 calendar days. All subjects are current (${mostNeglected.subject} was ${oldestGap} ${oldestGap === 1 ? 'day' : 'days'} ago).`
            : `You logged study time today and stayed active on ${consistency.activeDays} of the last 7 calendar days with all tracked subjects up to date.`,
        metricLabel: `${consistency.activeDays}/7 days`,
        relatedSubject: mostNeglected.subject,
        action: {
          label: 'View Analytics',
          page: 'analytics',
        },
      });
    }
  }

  // 2. WEEKLY GOAL PROGRESS ALERT (only when at least one session exists)
  if (sessions.length > 0) {
    const weekly = getWeeklyGoalProgress(sessions, settings.weeklyGoalHours, todayStr);
    if (weekly.achieved) {
      const surplusMinutes = Math.max(0, weekly.completedMinutes - weekly.targetMinutes);
      rawAlerts.push({
        id: 'goal-achieved',
        category: 'goal',
        severity: 'positive',
        priority: 'low',
        title: `Weekly goal achieved`,
        message:
          surplusMinutes > 0
            ? `You've achieved this week's target of ${formatDurationNatural(weekly.targetMinutes)} with ${formatDurationNatural(weekly.completedMinutes)} logged over the last 7 days (${formatDurationNatural(surplusMinutes)} ahead).`
            : `You've achieved this week's target of ${formatDurationNatural(weekly.targetMinutes)} across today and the previous 6 calendar days.`,
        metricLabel: `${weekly.rawPercent}% of goal`,
        action: {
          label: 'Goals & Quests',
          page: 'quests',
        },
      });
    } else {
      rawAlerts.push({
        id: 'goal-remaining',
        category: 'goal',
        severity: weekly.percent < 50 ? 'attention' : 'info',
        priority: weekly.percent < 50 ? 'high' : 'medium',
        title: `${formatDurationNatural(weekly.remainingMinutes)} short of weekly target`,
        message: `You're ${formatDurationNatural(weekly.remainingMinutes)} short of this week's target (${formatDurationNatural(weekly.completedMinutes)} of ${formatDurationNatural(weekly.targetMinutes)} completed across the last 7 days).`,
        metricLabel: `${formatMinutesVerbose(weekly.remainingMinutes)} left`,
        action: {
          label: 'Goals & Quests',
          page: 'quests',
        },
        secondaryAction: {
          label: 'Log Session',
          page: 'log',
        },
      });
    }
  }

  // 3. CONFIDENCE INSIGHTS (Low-confidence subjects + Week-over-week comparison)
  if (sessions.length > 0) {
    const weakest = getWeakestSubject(sessions, todayStr);
    if (weakest) {
      const highest = Math.max(...subjects.map((s) => s.averageConfidence));
      const spread = roundToTwoDecimals(highest - weakest.lowestAverageConfidence);
      const names = weakest.subjects.map((s) => s.subject).join(' & ');
      const primaryKey = weakest.primary.subject.trim().toLowerCase();

      if (subjects.length >= 2 && spread >= 0.75) {
        rawAlerts.push({
          id: `confidence-gap-${primaryKey}`,
          category: 'confidence',
          severity: 'attention',
          priority: weakest.lowestAverageConfidence <= 2.5 ? 'high' : 'medium',
          title: `Lower confidence in ${names}`,
          message: `${names} averages ${weakest.lowestAverageConfidence.toFixed(1)}/5 confidence — ${spread.toFixed(1)} points below your strongest subject (${highest.toFixed(1)}/5). Prioritise active recall and note sticking points.`,
          metricLabel: `${weakest.lowestAverageConfidence.toFixed(1)}/5 avg`,
          relatedSubject: weakest.primary.subject,
          action: {
            label: `Revise ${weakest.primary.subject}`,
            page: 'log',
            prefillSubject: weakest.primary.subject,
          },
          secondaryAction: {
            label: 'Study Journal',
            page: 'journal',
          },
        });
      } else if (weakest.lowestAverageConfidence <= 2.5) {
        rawAlerts.push({
          id: `confidence-low-${primaryKey}`,
          category: 'confidence',
          severity: 'attention',
          priority: 'high',
          title: `${names} needs consolidation`,
          message: `Your recorded confidence in ${names} averages ${weakest.lowestAverageConfidence.toFixed(1)}/5 across ${weakest.primary.sessionCount} ${weakest.primary.sessionCount === 1 ? 'session' : 'sessions'}. Schedule a focused revision session with worked examples.`,
          metricLabel: `${weakest.lowestAverageConfidence.toFixed(1)}/5 avg`,
          relatedSubject: weakest.primary.subject,
          action: {
            label: `Revise ${weakest.primary.subject}`,
            page: 'log',
            prefillSubject: weakest.primary.subject,
          },
          secondaryAction: {
            label: 'Study Journal',
            page: 'journal',
          },
        });
      }
    }

    // Week-over-week confidence comparison (ONLY when sufficient data exists in both weeks)
    const comparison = getWeeklyConfidenceComparison(sessions, todayStr);
    if (
      comparison.hasSufficientData &&
      comparison.thisWeekAvg !== null &&
      comparison.prevWeekAvg !== null &&
      comparison.delta !== null
    ) {
      if (comparison.delta >= 0.35) {
        rawAlerts.push({
          id: 'confidence-trend-up',
          category: 'confidence',
          severity: 'positive',
          priority: 'low',
          title: `Confidence up +${comparison.delta.toFixed(1)} this week`,
          message: `Your average confidence rose from ${comparison.prevWeekAvg.toFixed(1)}/5 last week to ${comparison.thisWeekAvg.toFixed(1)}/5 this week (${comparison.thisWeekCount} sessions). Keep using the study habits driving this momentum.`,
          metricLabel: `+${comparison.delta.toFixed(1)} WoW`,
          action: {
            label: 'View Analytics',
            page: 'analytics',
          },
          secondaryAction: {
            label: 'Journal',
            page: 'journal',
          },
        });
      } else if (comparison.delta <= -0.35) {
        rawAlerts.push({
          id: 'confidence-trend-down',
          category: 'confidence',
          severity: 'attention',
          priority: 'high',
          title: `Confidence dipped ${comparison.delta.toFixed(1)} this week`,
          message: `Your weekly average confidence shifted from ${comparison.prevWeekAvg.toFixed(1)}/5 last week down to ${comparison.thisWeekAvg.toFixed(1)}/5 this week. Consider slowing down for targeted revision and journaling difficult concepts.`,
          metricLabel: `${comparison.delta.toFixed(1)} WoW`,
          action: {
            label: 'Study Journal',
            page: 'journal',
          },
          secondaryAction: {
            label: 'Analytics',
            page: 'analytics',
          },
        });
      }
    }

    // 4. REVISION REMINDERS (Due / Overdue spaced-repetition cycles integrated into Smart Insights)
    const actionableRevisions = revisionReminders.filter(
      (r) => r.status === 'overdue' || r.status === 'due'
    );
    for (const rev of actionableRevisions.slice(0, 2)) {
      const isOverdue = rev.status === 'overdue';
      rawAlerts.push({
        id: `revision-${rev.id}`,
        category: 'revision',
        severity: isOverdue ? 'attention' : 'info',
        priority: isOverdue ? 'high' : 'medium',
        title: isOverdue
          ? `${rev.subject} revision overdue (${rev.intervalDays}-day review)`
          : `${rev.subject} revision due today (${rev.intervalDays}-day review)`,
        message: isOverdue
          ? `Your ${rev.intervalDays}-day spaced revision for ${rev.subject} was due on ${rev.dueDate} (${rev.daysDelta} ${rev.daysDelta === 1 ? 'day' : 'days'} overdue). Review it to advance to the ${rev.nextIntervalDays}-day cycle.`
          : `Based on your session on ${rev.lastStudiedDate}, ${rev.subject} is ready for its ${rev.intervalDays}-day recall check today.`,
        metricLabel: isOverdue ? `${rev.daysDelta}d overdue` : 'Due today',
        relatedSubject: rev.subject,
        action: {
          label: 'Open Revision',
          page: 'revision',
        },
        secondaryAction: {
          label: 'Study Journal',
          page: 'journal',
          prefillSubject: rev.subject,
        },
      });
    }
  }

  // Deduplicate by alert ID and order deterministically by priority (high -> medium -> low), then category
  const deduped = Array.from(new Map(rawAlerts.map((a) => [a.id, a])).values());
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const categoryOrder = { date: 0, revision: 1, goal: 2, confidence: 3, balance: 4 };

  return deduped.sort(
    (a, b) =>
      priorityOrder[a.priority] - priorityOrder[b.priority] ||
      categoryOrder[a.category] - categoryOrder[b.category]
  );
}

/**
 * Computes optional XP, levels, quests, and achievements with a healthy daily credit cap
 * so excessive cramming is not incentivised.
 */
export function computeGamification(
  sessions: StudySession[],
  settings: StudySettings,
  todayStr: string,
  claimedStreakMilestoneDays: number[] = []
): GamificationSummary {
  const nonFuture = getNonFutureSessions(sessions, todayStr);
  const last7 = getLast7DaysSessions(sessions, todayStr);
  const weekly = getWeeklyGoalProgress(sessions, settings.weeklyGoalHours, todayStr);
  const consistency = getWeeklyConsistency(sessions, todayStr);
  const streaks = getStudyStreaks(sessions, todayStr);
  const subjects = getSubjectSummaries(sessions, todayStr);

  // Group minutes per calendar day and cap credited minutes to HEALTHY_DAILY_XP_CAP_MINUTES
  const minutesByDay = new Map<string, number>();
  for (const s of nonFuture) {
    minutesByDay.set(s.date, (minutesByDay.get(s.date) ?? 0) + s.durationMinutes);
  }

  let sessionXp = 0;
  for (const dayMinutes of minutesByDay.values()) {
    const credited = Math.min(dayMinutes, HEALTHY_DAILY_XP_CAP_MINUTES);
    // 1 XP per 2 credited minutes + 25 XP daily consistency bonus
    sessionXp += Math.round(credited / 2) + 25;
  }

  // Build weekly quests
  const distinctSubjects7d = new Set(last7.map((s) => s.subject.trim().toLowerCase())).size;
  const highConfidenceSessions7d = last7.filter((s) => s.confidence >= 4).length;

  const quests: QuestItem[] = [
    {
      id: 'quest-cadence',
      title: 'Steady Cadence',
      description: 'Record study sessions on 4 separate calendar days in the last 7 days.',
      progress: Math.min(consistency.activeDays, 4),
      target: 4,
      unit: 'days',
      xpReward: 120,
      completed: consistency.activeDays >= 4,
    },
    {
      id: 'quest-weekly-target',
      title: 'Target Architect',
      description: `Reach your ${formatHours(settings.weeklyGoalHours)} rolling 7-day study target.`,
      progress: roundToOneDecimal(Math.min(weekly.completedHours, weekly.targetHours)),
      target: weekly.targetHours,
      unit: 'hrs',
      xpReward: 180,
      completed: weekly.achieved,
    },
    {
      id: 'quest-breadth',
      title: 'Balanced Portfolio',
      description: 'Study at least 3 distinct subjects within the rolling 7-day window.',
      progress: Math.min(distinctSubjects7d, 3),
      target: 3,
      unit: 'subjects',
      xpReward: 100,
      completed: distinctSubjects7d >= 3,
    },
    {
      id: 'quest-clarity',
      title: 'Clarity Check',
      description: 'Complete 2 sessions rated 4/5 or 5/5 confidence in the last 7 days.',
      progress: Math.min(highConfidenceSessions7d, 2),
      target: 2,
      unit: 'sessions',
      xpReward: 90,
      completed: highConfidenceSessions7d >= 2,
    },
  ];

  const questXp = quests.reduce((sum, q) => sum + (q.completed ? q.xpReward : 0), 0);
  const { totalMilestoneXp: streakMilestoneXp } = computeDeduplicatedStreakMilestoneXp(
    streaks.longestStreak,
    claimedStreakMilestoneDays
  );
  const totalXp = sessionXp + questXp + streakMilestoneXp;

  // Level progression: 300 XP per level
  const XP_PER_LEVEL = 300;
  const level = Math.floor(totalXp / XP_PER_LEVEL) + 1;
  const xpIntoLevel = totalXp % XP_PER_LEVEL;
  const levelProgressPercent = Math.round((xpIntoLevel / XP_PER_LEVEL) * 100);

  const titles = [
    'Draftsman',
    'Cartographer',
    'Systems Builder',
    'Lead Architect',
    'Observatory Fellow',
    'Master Strategist',
  ];
  const levelTitle = titles[Math.min(level - 1, titles.length - 1)];

  const streakAchievements: AchievementItem[] = STREAK_MILESTONE_DEFINITIONS.map((m) => ({
    id: m.id,
    title: m.title,
    description: `Studied on ${m.days} consecutive calendar days (+${m.xpReward} XP once).`,
    unlocked: streaks.longestStreak >= m.days,
    requirement: `${m.days}-day streak`,
    xpReward: m.xpReward,
  }));

  const achievements: AchievementItem[] = [
    {
      id: 'ach-first-log',
      title: 'First Blueprint',
      description: 'Logged your very first study session.',
      unlocked: sessions.length >= 1,
      requirement: 'Log 1 session',
    },
    ...streakAchievements,
    {
      id: 'ach-goal-hit',
      title: 'Benchmark Cleared',
      description: 'Met your weekly study hours goal.',
      unlocked: weekly.achieved && sessions.length > 0,
      requirement: 'Hit 100% weekly goal',
    },
    {
      id: 'ach-multi-subject',
      title: 'Polymath Grid',
      description: 'Tracked 4 or more distinct subjects.',
      unlocked: subjects.length >= 4,
      requirement: 'Track 4 subjects',
    },
    {
      id: 'ach-ten-hours',
      title: 'Deep Focus Ledger',
      description: 'Accumulated 10 total study hours across all saved sessions.',
      unlocked: sessions.reduce((s, x) => s + x.durationMinutes, 0) >= 600,
      requirement: '10 total hours',
    },
  ];

  return {
    totalXp,
    level,
    levelTitle,
    xpIntoLevel,
    xpForNextLevel: XP_PER_LEVEL,
    levelProgressPercent,
    currentStreak: streaks.currentStreak,
    longestStreak: streaks.longestStreak,
    healthyDailyCapMinutes: HEALTHY_DAILY_XP_CAP_MINUTES,
    quests,
    achievements,
  };
}

/**
 * Transparent local rule-based assistant provider for SPRINT AI.
 * Structured via StudyAssistantProvider so a real LLM API can be swapped in later without client secrets.
 */
export const localRuleAssistantProvider: StudyAssistantProvider = {
  id: 'local-rules-v1',
  label: 'Local Rule Engine (No external API)',
  isLocalRuleBased: true,
  respond(prompt, sessions, settings, todayStr) {
    const q = prompt.trim().toLowerCase();
    const weekly = getWeeklyGoalProgress(sessions, settings.weeklyGoalHours, todayStr);
    const subjects = getSubjectSummaries(sessions, todayStr);
    const weakest = getWeakestSubject(sessions, todayStr);
    const consistency = getWeeklyConsistency(sessions, todayStr);
    const streaks = getStudyStreaks(sessions, todayStr);

    if (sessions.length === 0) {
      return {
        source: 'rule-engine',
        content:
          'There are no saved study sessions in your workspace yet, so I cannot analyse patterns or trends. Log your first session with subject, duration, and confidence (1–5) and I will immediately generate a grounded study plan from your records.',
        highlights: [
          'Local rule engine active — analyses browser records directly',
          `Current weekly goal: ${formatHours(settings.weeklyGoalHours)}`,
        ],
        recommendedAction: {
          label: 'Log your first session',
          page: 'log',
        },
      };
    }

    const neglected = subjects
      .filter((s) => s.daysSinceLastStudied !== null && s.daysSinceLastStudied >= 3)
      .sort((a, b) => (b.daysSinceLastStudied ?? 0) - (a.daysSinceLastStudied ?? 0));

    // Intent: neglected / overdue / gaps
    if (q.includes('neglect') || q.includes('overdue') || q.includes('miss') || q.includes('gap')) {
      if (neglected.length === 0) {
        return {
          source: 'rule-engine',
          content: `Good coverage: none of your ${subjects.length} tracked subjects have been idle for 3 or more days. Your active cadence is ${consistency.activeDays} of the last 7 days.`,
          highlights: subjects.slice(0, 3).map(
            (s) =>
              `${s.subject}: last studied ${
                s.daysSinceLastStudied === 0
                  ? 'today'
                  : s.daysSinceLastStudied === 1
                    ? 'yesterday'
                    : `${s.daysSinceLastStudied}d ago`
              }`
          ),
          recommendedAction: {
            label: 'Inspect analytics',
            page: 'analytics',
          },
        };
      }

      const top = neglected[0];
      return {
        source: 'rule-engine',
        content: `${neglected.length} ${neglected.length === 1 ? 'subject has' : 'subjects have'} gone 3+ days without review. ${top.subject} is your longest gap at ${top.daysSinceLastStudied} days (last logged ${top.lastStudiedDate}, average confidence ${top.averageConfidence.toFixed(1)}/5). Schedule a 35–45 minute refresher before starting new material.`,
        highlights: neglected.slice(0, 3).map(
          (s) => `${s.subject}: ${s.daysSinceLastStudied}d idle · avg confidence ${s.averageConfidence.toFixed(1)}/5`
        ),
        recommendedAction: {
          label: `Log ${top.subject} session`,
          page: 'log',
          prefillSubject: top.subject,
        },
      };
    }

    // Intent: weakest / confidence / struggle
    if (q.includes('weak') || q.includes('confiden') || q.includes('hard') || q.includes('struggl')) {
      if (!weakest) {
        return {
          source: 'rule-engine',
          content: 'Log at least one session to evaluate subject confidence.',
          sourceDetails: undefined,
        } as Omit<import('../types/study').AssistantMessage, 'id' | 'role' | 'timestamp'>;
      }
      const tiedNames = weakest.subjects.map((s) => s.subject).join(', ');
      return {
        source: 'rule-engine',
        content: weakest.isTie
          ? `Your lowest average confidence (${weakest.lowestAverageConfidence.toFixed(1)}/5) is tied between ${tiedNames}. Start with ${weakest.primary.subject} using short active-recall blocks and note specific friction points in your Study Journal.`
          : `${weakest.primary.subject} currently has your lowest average confidence at ${weakest.lowestAverageConfidence.toFixed(1)}/5 across ${weakest.primary.sessionCount} ${weakest.primary.sessionCount === 1 ? 'session' : 'sessions'} (${formatHours(weakest.primary.totalHours)} logged). Break the next session into 25 minutes of worked examples plus 15 minutes of self-testing.`,
        highlights: [
          `Lowest average confidence: ${weakest.lowestAverageConfidence.toFixed(1)}/5`,
          `Total time in ${weakest.primary.subject}: ${formatHours(weakest.primary.totalHours)}`,
        ],
        recommendedAction: {
          label: `Focus on ${weakest.primary.subject}`,
          page: 'log',
          prefillSubject: weakest.primary.subject,
        },
      };
    }

    // Intent: summary / week / trend / progress
    if (q.includes('summar') || q.includes('week') || q.includes('trend') || q.includes('report')) {
      const topSubject = subjects[0];
      return {
        source: 'rule-engine',
        content: `Over the rolling 7 calendar days ending ${todayStr}, you completed ${formatHours(weekly.completedHours)} across ${consistency.activeDays} active days (${weekly.percent}% of your ${formatHours(weekly.targetHours)} goal). ${topSubject ? `${topSubject.subject} leads your time allocation at ${formatHours(topSubject.totalHours)} total.` : ''} ${weakest ? `${weakest.primary.subject} holds your lowest confidence (${weakest.lowestAverageConfidence.toFixed(1)}/5).` : ''}`,
        highlights: [
          `7-day hours: ${formatHours(weekly.completedHours)} / ${formatHours(weekly.targetHours)}`,
          `Active days: ${consistency.activeDays}/7 · Current streak: ${streaks.currentStreak}d`,
          weakest ? `Weakest confidence: ${weakest.primary.subject} (${weakest.lowestAverageConfidence.toFixed(1)}/5)` : '',
        ].filter(Boolean),
        recommendedAction: {
          label: 'View Analytics',
          page: 'analytics',
        },
      };
    }

    // Default / next study priority recommendation
    const prioritySubject =
      neglected.find((n) => weakest && n.subject === weakest.primary.subject) ??
      weakest?.primary ??
      neglected[0] ??
      subjects[subjects.length - 1];

    const reasonParts: string[] = [];
    if (weakest && prioritySubject.subject === weakest.primary.subject) {
      reasonParts.push(`it holds your lowest average confidence (${prioritySubject.averageConfidence.toFixed(1)}/5)`);
    }
    if (prioritySubject.daysSinceLastStudied !== null && prioritySubject.daysSinceLastStudied >= 2) {
      reasonParts.push(`it has been ${prioritySubject.daysSinceLastStudied} days since your last session`);
    }
    if (reasonParts.length === 0) {
      reasonParts.push(`it keeps your subject balance healthy while advancing your weekly target`);
    }

    const suggestedDuration = weekly.remainingHours > 0 ? Math.min(60, Math.max(30, Math.round((weekly.remainingHours * 60) / 3))) : 45;

    return {
      source: 'rule-engine',
      content: `Recommended next priority: ${prioritySubject.subject} for ~${suggestedDuration} minutes. Based on your saved records, ${reasonParts.join(' and ')}. ${
        weekly.achieved
          ? `You have already met your ${formatHours(weekly.targetHours)} weekly target, so focus on calm consolidation rather than extra hours.`
          : `This will trim your remaining ${formatHours(weekly.remainingHours)} weekly gap cleanly.`
      }`,
      highlights: [
        `Priority: ${prioritySubject.subject} (${suggestedDuration}m suggested)`,
        `Weekly progress: ${formatHours(weekly.completedHours)} / ${formatHours(weekly.targetHours)} (${weekly.percent}%)`,
        `Engine: Deterministic local rules over ${sessions.length} saved ${sessions.length === 1 ? 'session' : 'sessions'}`,
      ],
      recommendedAction: {
        label: `Log ${prioritySubject.subject}`,
        page: 'log',
        prefillSubject: prioritySubject.subject,
      },
    };
  },
};
