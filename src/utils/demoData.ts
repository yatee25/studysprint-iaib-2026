import { JournalEntry, StudySession } from '../types/study';
import { addCalendarDays } from './dates';

/**
 * Generates an explicitly labelled optional Demo Dataset anchored to today's local date.
 * Never loaded automatically on first visit so empty-state onboarding works authentically.
 */
export function createDemoSessions(todayStr: string): StudySession[] {
  const raw: Array<Omit<StudySession, 'createdAt' | 'updatedAt' | 'isDemo'>> = [
    {
      id: 'demo_ses_01',
      date: todayStr,
      subject: 'Algorithms',
      durationMinutes: 95,
      confidence: 4,
      notes: 'Dynamic programming state transitions and memoization proofs.',
    },
    {
      id: 'demo_ses_02',
      date: addCalendarDays(todayStr, -1),
      subject: 'Linear Algebra',
      durationMinutes: 80,
      confidence: 5,
      notes: 'Eigenvalues, spectral theorem, and orthogonal diagonalization.',
    },
    {
      id: 'demo_ses_03',
      date: addCalendarDays(todayStr, -2),
      subject: 'Organic Chemistry',
      durationMinutes: 65,
      confidence: 2,
      notes: 'SN1 vs SN2 stereochemistry still needs extra mechanism drills.',
    },
    {
      id: 'demo_ses_04',
      date: addCalendarDays(todayStr, -2),
      subject: 'Algorithms',
      durationMinutes: 70,
      confidence: 4,
      notes: 'Shortest path relaxations and Bellman-Ford edge cases.',
    },
    {
      id: 'demo_ses_05',
      date: addCalendarDays(todayStr, -4),
      subject: 'Physics',
      durationMinutes: 60,
      confidence: 3,
      notes: 'Electromagnetic induction and Faraday law flux exercises.',
    },
    {
      id: 'demo_ses_06',
      date: addCalendarDays(todayStr, -5),
      subject: 'Linear Algebra',
      durationMinutes: 90,
      confidence: 4,
      notes: 'Singular value decomposition intuition and low-rank approximations.',
    },
    {
      id: 'demo_ses_07',
      date: addCalendarDays(todayStr, -6),
      subject: 'Organic Chemistry',
      durationMinutes: 50,
      confidence: 2,
      notes: 'Reviewed elimination reactions; E2 anti-periplanar geometry tricky.',
    },
    {
      id: 'demo_ses_08',
      date: addCalendarDays(todayStr, -9),
      subject: 'Macroeconomics',
      durationMinutes: 75,
      confidence: 4,
      notes: 'IS-LM equilibrium shifts under monetary policy changes.',
    },
  ];

  return raw.map((item, idx) => {
    const stamp = new Date(Date.now() - idx * 3600_000).toISOString();
    return {
      ...item,
      createdAt: stamp,
      updatedAt: stamp,
      isDemo: true,
    };
  });
}

export function createDemoJournalEntries(todayStr: string): JournalEntry[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'demo_jrn_01',
      date: todayStr,
      title: 'Breaking down DP recurrence intuition',
      subject: 'Algorithms',
      reflection:
        'Drawing the dependency DAG before writing code immediately clarified which subproblems could be compressed to O(n) space.',
      understoodTopics: 'Top-down vs bottom-up equivalence, base-case invariants, interval DP.',
      difficultTopics: 'Bitmask DP transition ordering under tight memory bounds.',
      revisionNotes: 'Re-solve two interval DP problems without consulting notes on Friday.',
      createdAt: nowIso,
      updatedAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_jrn_02',
      date: addCalendarDays(todayStr, -2),
      title: 'Substitution vs Elimination decision matrix',
      subject: 'Organic Chemistry',
      reflection:
        'My confidence dropped during timed drills because I mixed up protic vs aprotic solvent effects on nucleophile strength.',
      understoodTopics: 'Carbocation stability order (3° > 2° > 1°), leaving group trends.',
      difficultTopics: 'Predicting E2 Zaitsev vs Hofmann major products with bulky bases.',
      revisionNotes: 'Create a 1-page solvent & substrate flowchart and quiz myself tomorrow.',
      createdAt: nowIso,
      updatedAt: nowIso,
      isDemo: true,
    },
  ];
}
