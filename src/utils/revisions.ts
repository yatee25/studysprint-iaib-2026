import {
  JournalEntry,
  RevisionReminder,
  RevisionStateMap,
  RevisionStatus,
  StudySession,
  SubjectRevisionRecord,
} from '../types/study';
import { getSubjectSummaries } from './analytics';
import { addCalendarDays, diffCalendarDays, isValidCalendarDate } from './dates';

export const REVISION_INTERVALS_DAYS = [1, 3, 7] as const;

export function normalizeSubjectKey(subject: string): string {
  return subject.trim().toLowerCase();
}

export function buildRevisionCycleKey(
  subjectKey: string,
  anchorDate: string,
  stageIndex: number
): string {
  return `${subjectKey}::${anchorDate}::stage-${stageIndex}`;
}

/**
 * Returns the active stage index, base due date, and interval for a subject's current revision cycle.
 * Cycles follow 1 day -> 3 days -> 7 days from `lastStudiedDate`, and once the 7-day review
 * is completed, automatically advance to +7 days from completion so the next suggested revision
 * date always updates cleanly without duplicating any cycle.
 */
function resolveCycleSchedule(
  anchorDate: string,
  record: SubjectRevisionRecord | undefined
): {
  stageIndex: number;
  intervalDays: number;
  nextIntervalDays: number;
  baseDueDate: string;
  completedStagesCount: number;
} {
  const isSameAnchor = Boolean(record && record.anchorDate === anchorDate);
  const completedSet = new Set<number>(isSameAnchor ? record!.completedStages : []);

  // Stages 0 (1d), 1 (3d), 2 (7d)
  for (let i = 0; i < REVISION_INTERVALS_DAYS.length; i += 1) {
    if (!completedSet.has(i)) {
      const intervalDays = REVISION_INTERVALS_DAYS[i];
      const nextIntervalDays =
        i + 1 < REVISION_INTERVALS_DAYS.length ? REVISION_INTERVALS_DAYS[i + 1] : 7;
      let baseDueDate = addCalendarDays(anchorDate, intervalDays);
      if (
        isSameAnchor &&
        record?.lastCompletedDate &&
        isValidCalendarDate(record.lastCompletedDate) &&
        baseDueDate <= record.lastCompletedDate
      ) {
        baseDueDate = addCalendarDays(record.lastCompletedDate, intervalDays);
      }
      return {
        stageIndex: i,
        intervalDays,
        nextIntervalDays,
        baseDueDate,
        completedStagesCount: completedSet.size,
      };
    }
  }

  // All 1/3/7 stages completed for this study anchor -> maintenance 7-day spaced cycle
  const stageIndex = Math.max(3, completedSet.size);
  const maintenanceBase =
    isSameAnchor && record?.lastCompletedDate && isValidCalendarDate(record.lastCompletedDate)
      ? record.lastCompletedDate
      : addCalendarDays(anchorDate, 7);

  return {
    stageIndex,
    intervalDays: 7,
    nextIntervalDays: 7,
    baseDueDate: addCalendarDays(maintenanceBase, 7),
    completedStagesCount: completedSet.size,
  };
}

/**
 * Computes deduplicated, subject-specific Revision Reminders from actual saved study sessions,
 * revision completion/snooze state, journal entries, and timezone-safe local calendar dates.
 */
export function computeRevisionReminders(
  sessions: StudySession[],
  revisionState: RevisionStateMap,
  todayStr: string,
  journalEntries: JournalEntry[] = []
): RevisionReminder[] {
  const subjects = getSubjectSummaries(sessions, todayStr);
  if (subjects.length === 0) return [];

  // Count journal notes per normalized subject
  const journalCountBySubject = new Map<string, number>();
  for (const entry of journalEntries) {
    const key = normalizeSubjectKey(entry.subject);
    if (!key) continue;
    journalCountBySubject.set(key, (journalCountBySubject.get(key) ?? 0) + 1);
  }

  const reminders: RevisionReminder[] = [];
  const seenIds = new Set<string>();

  for (const subj of subjects) {
    // Only schedule reminders for subjects with at least one non-future study session
    if (subj.daysSinceLastStudied === null) continue;
    if (!isValidCalendarDate(subj.lastStudiedDate)) continue;

    const subjectKey = normalizeSubjectKey(subj.subject);
    const saved = revisionState[subjectKey];

    // If the user studied this subject more recently than the saved anchor, start a fresh 1/3/7 cycle
    const effectiveRecord =
      saved && saved.anchorDate === subj.lastStudiedDate ? saved : undefined;

    const { stageIndex, intervalDays, nextIntervalDays, baseDueDate, completedStagesCount } =
      resolveCycleSchedule(subj.lastStudiedDate, effectiveRecord);

    const cycleId = buildRevisionCycleKey(subjectKey, subj.lastStudiedDate, stageIndex);
    if (seenIds.has(cycleId)) continue;
    seenIds.add(cycleId);

    // Apply snooze if it matches this stage and pushes due date forward
    let dueDate = baseDueDate;
    let isSnoozed = false;
    if (
      effectiveRecord &&
      effectiveRecord.snoozedForStage === stageIndex &&
      effectiveRecord.snoozedUntil &&
      isValidCalendarDate(effectiveRecord.snoozedUntil) &&
      effectiveRecord.snoozedUntil > baseDueDate
    ) {
      dueDate = effectiveRecord.snoozedUntil;
      isSnoozed = true;
    }

    // Calendar diff: positive => overdue, 0 => due today, negative => upcoming
    const daysDelta = diffCalendarDays(dueDate, todayStr);
    const status: RevisionStatus =
      daysDelta > 0 ? 'overdue' : daysDelta === 0 ? 'due' : 'upcoming';

    reminders.push({
      id: cycleId,
      subject: subj.subject,
      subjectKey,
      lastStudiedDate: subj.lastStudiedDate,
      intervalDays,
      stageIndex,
      dueDate,
      baseDueDate,
      status,
      daysDelta,
      isSnoozed,
      nextIntervalDays,
      completedStagesCount,
      averageConfidence: subj.averageConfidence,
      totalHours: subj.totalHours,
      sessionCount: subj.sessionCount,
      journalNotesCount: journalCountBySubject.get(subjectKey) ?? 0,
    });
  }

  const statusOrder: Record<RevisionStatus, number> = {
    overdue: 0,
    due: 1,
    upcoming: 2,
  };

  return reminders.sort((a, b) => {
    if (statusOrder[a.status] !== statusOrder[b.status]) {
      return statusOrder[a.status] - statusOrder[b.status];
    }
    if (a.status === 'overdue') {
      // Most overdue first
      if (b.daysDelta !== a.daysDelta) return b.daysDelta - a.daysDelta;
    } else if (a.status === 'upcoming') {
      // Soonest upcoming first (daysDelta is negative, e.g. -1 before -3)
      if (b.daysDelta !== a.daysDelta) return b.daysDelta - a.daysDelta;
    }
    if (a.averageConfidence !== b.averageConfidence) {
      return a.averageConfidence - b.averageConfidence;
    }
    return a.subject.localeCompare(b.subject);
  });
}

/**
 * Pure state transition: marks the current revision cycle completed for a subject,
 * preventing duplicate cycle completion and advancing cleanly to the next revision interval.
 */
export function markRevisionCycleCompleted(
  revisionState: RevisionStateMap,
  reminder: RevisionReminder,
  todayStr: string
): RevisionStateMap {
  const existing = revisionState[reminder.subjectKey];
  const isSameAnchor = Boolean(existing && existing.anchorDate === reminder.lastStudiedDate);

  const prevStages = isSameAnchor ? existing!.completedStages : [];
  const prevCycleKeys = isSameAnchor ? existing!.completedCycleKeys : [];

  const nextStages = prevStages.includes(reminder.stageIndex)
    ? prevStages
    : [...prevStages, reminder.stageIndex].sort((a, b) => a - b);

  const nextCycleKeys = prevCycleKeys.includes(reminder.id)
    ? prevCycleKeys
    : [...prevCycleKeys.slice(-29), reminder.id];

  return {
    ...revisionState,
    [reminder.subjectKey]: {
      anchorDate: reminder.lastStudiedDate,
      completedStages: nextStages,
      completedCycleKeys: nextCycleKeys,
      lastCompletedDate: todayStr,
      snoozedUntil: null,
      snoozedForStage: null,
    },
  };
}

/**
 * Pure state transition: snoozes a reminder by `snoozeDays` calendar days from max(todayStr, dueDate),
 * pushing it into upcoming status cleanly without duplicating the cycle.
 */
export function snoozeRevisionCycle(
  revisionState: RevisionStateMap,
  reminder: RevisionReminder,
  todayStr: string,
  snoozeDays: number
): RevisionStateMap {
  const safeDays = Math.max(1, Math.min(14, Math.round(snoozeDays)));
  const baseStart = reminder.dueDate > todayStr ? reminder.dueDate : todayStr;
  const snoozedUntil = addCalendarDays(baseStart, safeDays);

  const existing = revisionState[reminder.subjectKey];
  const isSameAnchor = Boolean(existing && existing.anchorDate === reminder.lastStudiedDate);

  return {
    ...revisionState,
    [reminder.subjectKey]: {
      anchorDate: reminder.lastStudiedDate,
      completedStages: isSameAnchor ? existing!.completedStages : [],
      completedCycleKeys: isSameAnchor ? existing!.completedCycleKeys : [],
      lastCompletedDate: isSameAnchor ? existing!.lastCompletedDate : null,
      snoozedUntil,
      snoozedForStage: reminder.stageIndex,
    },
  };
}
