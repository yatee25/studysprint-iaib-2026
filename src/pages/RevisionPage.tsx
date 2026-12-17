import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Database,
  Layers,
  Library,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Timer,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { LibraryMaterial, RevisionStatus } from '../types/study';
import { formatHours } from '../utils/analytics';
import { formatDisplayDate } from '../utils/dates';
import { getAllLibraryMaterials } from '../utils/libraryDb';

type FilterTab = 'all' | RevisionStatus;

export function RevisionPage() {
  const {
    todayStr,
    sessions,
    revisionReminders,
    completeRevision,
    snoozeRevision,
    loadDemoDataset,
    navigate,
  } = useStudy();

  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [libraryMaterials, setLibraryMaterials] = useState<LibraryMaterial[]>([]);

  useEffect(() => {
    let mounted = true;
    void getAllLibraryMaterials().then((items) => {
      if (mounted) setLibraryMaterials(items);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const counts = useMemo(() => {
    let overdue = 0;
    let due = 0;
    let upcoming = 0;
    for (const r of revisionReminders) {
      if (r.status === 'overdue') overdue += 1;
      else if (r.status === 'due') due += 1;
      else upcoming += 1;
    }
    return { overdue, due, upcoming, total: revisionReminders.length };
  }, [revisionReminders]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return revisionReminders.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q && !r.subject.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [revisionReminders, statusFilter, searchQuery]);

  return (
    <div className="space-y-9">
      {/* Liquid Editorial Masthead */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end border-b border-white/10 pb-7">
        <div className="lg:col-span-8">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#C8B6FF] uppercase">
            Spaced Retrieval · 1, 3 &amp; 7-Day Review Cadence
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
            Revision Reminders
          </h1>
          <p className="mt-3 text-sm text-[#F5F1E8]/72 max-w-2xl leading-relaxed">
            Automatically scheduled from each subject&apos;s most recent study session using local
            calendar dates ({todayStr}). Mark a revision complete to advance cleanly to the next
            interval, or snooze when your week is packed.
          </p>
        </div>

        <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2.5">
          <button
            type="button"
            onClick={() => navigate('focus')}
            className="liquid-glass inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 font-mono text-xs text-[#F5F1E8]/85 hover:border-[#FF7A3D]/60 hover:text-[#FF7A3D] transition-colors whitespace-nowrap"
          >
            <Timer className="h-3.5 w-3.5 text-[#FF7A3D]" />
            <span>Focus Space</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('log')}
            className="liquid-btn inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 font-display text-xs font-extrabold whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Log Session</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {sessions.length === 0 || revisionReminders.length === 0 ? (
        <section
          aria-label="Empty Revision Schedule"
          data-testid="revision-empty-state"
          className="liquid-glass rounded-[30px] p-8 sm:p-10 text-center max-w-2xl mx-auto"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C8B6FF]/35 bg-[#8B5CF6]/15 text-[#C8B6FF]">
            <RefreshCw className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-extrabold text-[#F5F1E8]">
            No revision cycles scheduled yet
          </h2>
          <p className="mt-2 text-sm text-[#F5F1E8]/70 leading-relaxed">
            Record your first study session to generate personalised 1-day, 3-day, and 7-day
            spaced revision reminders connected to your Study Journal and Analytics.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('log')}
              className="liquid-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-2.5 font-display text-sm font-extrabold whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Log First Session</span>
            </button>
            <button
              type="button"
              onClick={loadDemoDataset}
              className="liquid-btn-violet inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider whitespace-nowrap"
            >
              <Database className="h-4 w-4" />
              <span>Load Demo Data</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Summary KPI Row */}
          <section
            aria-label="Revision Summary"
            className="grid grid-cols-1 sm:grid-cols-3 gap-5"
          >
            <div className="liquid-glass-coral rounded-[26px] p-5 sm:p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FF5470]">
                Overdue Reviews
              </p>
              <p
                data-testid="revision-count-overdue"
                className="mt-2 font-display text-4xl font-extrabold tabular-nums text-[#F5F1E8]"
              >
                {counts.overdue}
              </p>
              <p className="mt-1.5 text-xs text-[#F5F1E8]/62">
                Past their suggested recall date
              </p>
            </div>

            <div className="liquid-glass rounded-[26px] p-5 sm:p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FF7A3D]">
                Due Today
              </p>
              <p
                data-testid="revision-count-due"
                className="mt-2 font-display text-4xl font-extrabold tabular-nums text-[#FF7A3D]"
              >
                {counts.due}
              </p>
              <p className="mt-1.5 text-xs text-[#F5F1E8]/62">
                Optimal memory consolidation window
              </p>
            </div>

            <div className="liquid-glass-lime rounded-[26px] p-5 sm:p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D8F078]">
                Upcoming
              </p>
              <p
                data-testid="revision-count-upcoming"
                className="mt-2 font-display text-4xl font-extrabold tabular-nums text-[#D8F078]"
              >
                {counts.upcoming}
              </p>
              <p className="mt-1.5 text-xs text-[#F5F1E8]/62">
                Scheduled ahead across your subjects
              </p>
            </div>
          </section>

          {/* Filter Tabs & Subject Search */}
          <section
            aria-label="Filter Revision Reminders"
            className="liquid-glass rounded-[24px] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div
              role="tablist"
              aria-label="Filter by revision status"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  { id: 'all', label: `All (${counts.total})` },
                  { id: 'overdue', label: `Overdue (${counts.overdue})` },
                  { id: 'due', label: `Due Today (${counts.due})` },
                  { id: 'upcoming', label: `Upcoming (${counts.upcoming})` },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`min-h-[38px] rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'liquid-btn'
                        : 'border border-white/12 bg-[#0B0A12]/60 text-[#F5F1E8]/75 hover:text-[#F5F1E8]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C8B6FF]/65" />
              <input
                type="search"
                aria-label="Search revision subjects"
                placeholder="Filter subject..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[40px] rounded-full border border-white/14 bg-[#0B0A12]/70 pl-10 pr-4 py-1.5 text-xs text-[#F5F1E8] placeholder:text-[#F5F1E8]/40 focus:outline-none focus:ring-2 focus:ring-[#C8B6FF]"
              />
            </div>
          </section>

          {/* Reminder Cards */}
          {filtered.length === 0 ? (
            <div className="liquid-glass rounded-[28px] p-8 text-center">
              <p className="font-display text-lg font-bold text-[#F5F1E8]">
                No reminders match this filter
              </p>
              <p className="mt-1 text-xs text-[#F5F1E8]/65">
                Switch back to All to inspect every scheduled subject cycle.
              </p>
            </div>
          ) : (
            <div data-testid="revision-list" className="space-y-4">
              {filtered.map((reminder) => {
                const isOverdue = reminder.status === 'overdue';
                const isDue = reminder.status === 'due';
                const accent = isOverdue ? '#FF5470' : isDue ? '#FF7A3D' : '#D8F078';
                const statusLabel = isOverdue
                  ? `Overdue · ${reminder.daysDelta}d late`
                  : isDue
                    ? 'Due Today'
                    : `Upcoming · in ${Math.abs(reminder.daysDelta)}d`;

                return (
                  <article
                    key={reminder.id}
                    data-testid="revision-card"
                    data-revision-subject={reminder.subject}
                    data-revision-status={reminder.status}
                    className={`rounded-[26px] border p-5 sm:p-6 transition-colors ${
                      isOverdue
                        ? 'liquid-glass-coral border-[#FF5470]/35'
                        : isDue
                          ? 'liquid-glass border-[#FF7A3D]/35'
                          : 'liquid-glass border-white/12'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                      {/* Left: Subject Metadata & Analytics Snapshot */}
                      <div className="min-w-0 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em]">
                          <span style={{ color: accent }} className="font-semibold">
                            {statusLabel}
                          </span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="text-[#C8B6FF]">
                            {reminder.intervalDays}-Day Spaced Review
                          </span>
                          {reminder.isSnoozed && (
                            <>
                              <span aria-hidden="true" className="text-white/25">
                                ·
                              </span>
                              <span className="text-[#F5F1E8]/65">Snoozed</span>
                            </>
                          )}
                        </div>

                        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#F5F1E8]">
                          {reminder.subject}
                        </h2>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[#F5F1E8]/68 tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarClock className="h-3.5 w-3.5 text-[#C8B6FF]" />
                            Suggested: <strong className="text-[#F5F1E8]">{reminder.dueDate}</strong>{' '}
                            ({formatDisplayDate(reminder.dueDate)})
                          </span>
                          <span>Last studied: {reminder.lastStudiedDate}</span>
                          <span>Avg confidence: {reminder.averageConfidence.toFixed(1)}/5</span>
                          <span>
                            {formatHours(reminder.totalHours)} across {reminder.sessionCount}{' '}
                            {reminder.sessionCount === 1 ? 'session' : 'sessions'}
                          </span>
                          <span>
                            {reminder.journalNotesCount}{' '}
                            {reminder.journalNotesCount === 1 ? 'journal note' : 'journal notes'}
                          </span>
                        </div>
                      </div>

                      {/* Right: Action Controls */}
                      <div className="flex flex-wrap items-center gap-2 lg:justify-end shrink-0">
                        <button
                          type="button"
                          onClick={() => completeRevision(reminder.subject)}
                          aria-label={`Mark ${reminder.subject} revision completed`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#D8F078] px-4 py-2 font-mono text-xs font-bold text-[#0B0A12] hover:opacity-90 transition-opacity whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Mark Revised</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => snoozeRevision(reminder.subject, 1)}
                          aria-label={`Snooze ${reminder.subject} revision by 1 day`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/16 bg-white/[0.04] px-3.5 py-2 font-mono text-xs text-[#F5F1E8]/85 hover:border-[#C8B6FF]/60 hover:text-[#F5F1E8] transition-colors whitespace-nowrap"
                        >
                          <Clock className="h-3.5 w-3.5 text-[#C8B6FF]" />
                          <span>Snooze +1d</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => snoozeRevision(reminder.subject, 3)}
                          aria-label={`Snooze ${reminder.subject} revision by 3 days`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/16 bg-white/[0.04] px-3.5 py-2 font-mono text-xs text-[#F5F1E8]/75 hover:border-[#C8B6FF]/60 hover:text-[#F5F1E8] transition-colors whitespace-nowrap"
                        >
                          <span>+3d</span>
                        </button>
                      </div>
                    </div>

                    {/* Connected Workspace Links */}
                    <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-[11px] text-[#F5F1E8]/52">
                        Completing this review advances {reminder.subject} to its{' '}
                        {reminder.nextIntervalDays}-day spaced cycle.
                      </span>

                      <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            navigate('focus', { prefillSubject: reminder.subject })
                          }
                          className="inline-flex items-center gap-1.5 text-[#FF7A3D] hover:underline whitespace-nowrap"
                        >
                          <Timer className="h-3.5 w-3.5" />
                          <span>Focus Sprint</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            navigate('journal', { prefillSubject: reminder.subject })
                          }
                          className="inline-flex items-center gap-1.5 text-[#C8B6FF] hover:underline whitespace-nowrap"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>Study Journal</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            navigate('analytics', { prefillSubject: reminder.subject })
                          }
                          className="inline-flex items-center gap-1.5 text-[#D8F078] hover:underline whitespace-nowrap"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                          <span>Subject Analytics</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('library')}
                          className="inline-flex items-center gap-1.5 text-[#FF5470] hover:underline whitespace-nowrap"
                        >
                          <Library className="h-3.5 w-3.5" />
                          <span>AI Library</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Connected AI Study Library Notes & Flashcards for Active Revision */}
          {libraryMaterials.some((m) => m.summaries.length > 0 || m.flashcards.length > 0) && (
            <section
              aria-label="AI Library Revision Notes"
              className="rounded-[28px] liquid-glass p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8B6FF]">
                    <Sparkles className="h-3.5 w-3.5 text-[#FF7A3D]" />
                    <span>Generated Revision Notes &amp; Flashcards</span>
                  </p>
                  <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                    From Your AI Study Library
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('library')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C8B6FF]/30 px-4 py-1.5 font-mono text-xs text-[#C8B6FF] hover:bg-white/8"
                >
                  <Library className="h-3.5 w-3.5" />
                  <span>Open AI Study Library</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {libraryMaterials
                  .filter((m) => m.summaries.length > 0 || m.flashcards.length > 0)
                  .slice(0, 4)
                  .map((mat) => (
                    <div
                      key={mat.id}
                      className="rounded-2xl border border-[#C8B6FF]/16 bg-[#0B0A12]/60 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md border border-[#FF7A3D]/30 bg-[#FF7A3D]/10 px-2 py-0.5 font-mono text-[10px] text-[#FF7A3D]">
                          {mat.subject}
                        </span>
                        <span className="font-mono text-[10px] text-[#C8B6FF]/70 inline-flex items-center gap-2">
                          <span>{mat.summaries.length} notes</span>
                          <span className="inline-flex items-center gap-1">
                            <Layers className="h-3 w-3 text-[#D8F078]" />
                            {mat.flashcards.length} cards
                          </span>
                        </span>
                      </div>
                      <p className="font-display text-sm font-bold text-[#F5F1E8] line-clamp-1">
                        {mat.title}
                      </p>
                      {mat.summaries[0] && (
                        <p className="text-xs text-[#F5F1E8]/70 line-clamp-2">
                          {mat.summaries[0].content.replace(/[#*_`]/g, '').slice(0, 160)}…
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
