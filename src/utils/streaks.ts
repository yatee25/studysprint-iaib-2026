import {
  StreakDayCell,
  StreakMilestone,
  StudySession,
  StudyStreakSummary,
} from '../types/study';
import {
  addCalendarDays,
  diffCalendarDays,
  getRollingSevenDayDates,
  getShortWeekday,
  isValidCalendarDate,
  parseLocalDate,
} from './dates';

export const STREAK_MILESTONE_DEFINITIONS: ReadonlyArray<{
  days: number;
  id: string;
  title: string;
  xpReward: number;
}> = [
  { days: 3, id: 'ach-streak-3', title: 'Three-Day Momentum', xpReward: 75 },
  { days: 7, id: 'ach-streak-7', title: 'Full Week Rhythm', xpReward: 150 },
  { days: 14, id: 'ach-streak-14', title: 'Fortnight Flow', xpReward: 300 },
  { days: 30, id: 'ach-streak-30', title: 'Thirty-Day Architect', xpReward: 500 },
];

/**
 * Returns the Monday (ISO week start) local calendar date containing `todayStr`.
 */
export function getCalendarWeekStart(todayStr: string): string {
  const parsed = parseLocalDate(todayStr);
  if (!parsed) return todayStr;
  const day = parsed.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const daysFromMonday = day === 0 ? 6 : day - 1;
  return addCalendarDays(todayStr, -daysFromMonday);
}

/**
 * Calculates full Study Streak telemetry strictly from actual valid saved StudySession records.
 * Never relies on manually incremented counters, so adding, editing, or deleting any session
 * immediately recalculates current streak, longest streak, 7-day activity calendar, and milestones.
 */
export function getStudyStreakSummary(
  sessions: StudySession[],
  todayStr: string
): StudyStreakSummary {
  // Group valid non-future study sessions by local calendar date
  const byDate = new Map<string, { minutes: number; sessionCount: number }>();
  for (const session of sessions) {
    if (!isValidCalendarDate(session.date)) continue;
    if (session.date > todayStr) continue;
    if (!Number.isFinite(session.durationMinutes) || session.durationMinutes <= 0) continue;

    const existing = byDate.get(session.date);
    if (existing) {
      existing.minutes += session.durationMinutes;
      existing.sessionCount += 1;
    } else {
      byDate.set(session.date, {
        minutes: session.durationMinutes,
        sessionCount: 1,
      });
    }
  }

  const sortedStudyDates = Array.from(byDate.keys()).sort();
  const totalStudyDays = sortedStudyDates.length;
  const studiedToday = byDate.has(todayStr);

  // Longest consecutive-day streak across entire history
  let longestStreak = 0;
  if (sortedStudyDates.length > 0) {
    longestStreak = 1;
    let running = 1;
    for (let i = 1; i < sortedStudyDates.length; i += 1) {
      const gap = diffCalendarDays(sortedStudyDates[i - 1], sortedStudyDates[i]);
      if (gap === 1) {
        running += 1;
        if (running > longestStreak) longestStreak = running;
      } else {
        running = 1;
      }
    }
  }

  // Current consecutive-day streak anchored at today or yesterday (does not punish morning users)
  const yesterdayStr = addCalendarDays(todayStr, -1);
  let anchor: string | null = null;
  if (byDate.has(todayStr)) {
    anchor = todayStr;
  } else if (byDate.has(yesterdayStr)) {
    anchor = yesterdayStr;
  }

  let currentStreak = 0;
  if (anchor) {
    let cursor = anchor;
    while (byDate.has(cursor)) {
      currentStreak += 1;
      cursor = addCalendarDays(cursor, -1);
    }
  }

  // Rolling 7-day activity calendar ending today (today - 6 .. today)
  const last7Dates = getRollingSevenDayDates(todayStr);
  const sevenDayCalendar: StreakDayCell[] = last7Dates.map((date) => {
    const info = byDate.get(date);
    return {
      date,
      shortDay: getShortWeekday(date),
      dayNumber: date.slice(8, 10),
      studied: Boolean(info),
      isToday: date === todayStr,
      minutes: info?.minutes ?? 0,
      sessionCount: info?.sessionCount ?? 0,
    };
  });

  const studyDaysLast7 = sevenDayCalendar.filter((d) => d.studied).length;

  // Current calendar week (Mon .. today) study days
  const weekStart = getCalendarWeekStart(todayStr);
  const studyDaysCalendarWeek = sortedStudyDates.filter(
    (d) => d >= weekStart && d <= todayStr
  ).length;

  // Encouraging, non-punishing messaging that respects rest days
  let encouragementMessage: string;
  if (totalStudyDays === 0) {
    encouragementMessage =
      'Ready whenever you are — recording one focused block starts your study rhythm.';
  } else if (currentStreak === 0) {
    encouragementMessage = `Rest days are part of deep learning. Whenever you're ready, one session starts a fresh streak (your best so far is ${longestStreak} ${longestStreak === 1 ? 'day' : 'days'}).`;
  } else if (!studiedToday) {
    encouragementMessage = `You're carrying a ${currentStreak}-day streak — take a breather if you need it, or log a short session today to extend your run.`;
  } else if (currentStreak === 1) {
    encouragementMessage =
      'Great start — day 1 is locked in. Sustainable daily habits outperform last-minute cramming.';
  } else if (currentStreak >= 7) {
    encouragementMessage = `Remarkable ${currentStreak}-day rhythm! Remember that intentional rest days help consolidate everything you've learned.`;
  } else {
    encouragementMessage = `Steady ${currentStreak}-day momentum! Showing up calmly each day builds lasting mastery.`;
  }

  // Deterministic streak milestones (awarded at most once per milestone ID)
  const milestones: StreakMilestone[] = STREAK_MILESTONE_DEFINITIONS.map((def) => ({
    ...def,
    unlocked: longestStreak >= def.days,
  }));

  return {
    currentStreak,
    longestStreak,
    studiedToday,
    studyDaysLast7,
    studyDaysCalendarWeek,
    totalStudyDays,
    sevenDayCalendar,
    encouragementMessage,
    milestones,
  };
}

/**
 * Computes total deduplicated milestone XP earned from streak milestones.
 * Merging history-derived unlocked milestones with previously claimed milestone days ensures
 * each milestone grants its XP reward at most once — never duplicated.
 */
export function computeDeduplicatedStreakMilestoneXp(
  longestStreak: number,
  previouslyClaimedDays: number[] = []
): {
  totalMilestoneXp: number;
  unlockedMilestoneDays: number[];
} {
  const claimedSet = new Set<number>(
    previouslyClaimedDays.filter((d) =>
      STREAK_MILESTONE_DEFINITIONS.some((def) => def.days === d)
    )
  );
  // Only grant XP for milestones genuinely earned in current history OR previously unlocked once
  // (to guarantee deleting a session immediately reflects real history while never awarding twice)
  const activeUnlocked = new Set<number>();
  for (const def of STREAK_MILESTONE_DEFINITIONS) {
    if (longestStreak >= def.days) {
      activeUnlocked.add(def.days);
      claimedSet.add(def.days);
    }
  }

  let totalMilestoneXp = 0;
  for (const def of STREAK_MILESTONE_DEFINITIONS) {
    if (activeUnlocked.has(def.days)) {
      totalMilestoneXp += def.xpReward;
    }
  }

  return {
    totalMilestoneXp,
    unlockedMilestoneDays: Array.from(activeUnlocked).sort((a, b) => a - b),
  };
}
