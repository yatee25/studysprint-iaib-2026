import React, { useMemo, useState } from 'react';
import { Pencil, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { StudySession, ValidationErrors } from '../types/study';
import { filterSessions, formatMinutesVerbose } from '../utils/analytics';
import { formatDisplayDate } from '../utils/dates';
import { validateSessionInput } from '../utils/validation';
import { ConfirmDialog } from '../components/ConfirmDialog';

function confidenceLabel(val: number): string {
  if (val <= 1) return '1/5 · Lost';
  if (val === 2) return '2/5 · Shaky';
  if (val === 3) return '3/5 · Steady';
  if (val === 4) return '4/5 · Solid';
  return '5/5 · Mastered';
}

export function HistoryPage() {
  const { sessions, navigate, updateSession, deleteSession } = useStudy();

  const [searchSubject, setSearchSubject] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [pendingDelete, setPendingDelete] = useState<StudySession | null>(null);

  const [editing, setEditing] = useState<StudySession | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editConfidence, setEditConfidence] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editErrors, setEditErrors] = useState<ValidationErrors>({});

  const hasActiveFilters = Boolean(searchSubject.trim() || startDate || endDate);

  const filtered = useMemo(
    () =>
      filterSessions(sessions, {
        searchSubject,
        startDate,
        endDate,
      }),
    [sessions, searchSubject, startDate, endDate]
  );

  const clearFilters = () => {
    setSearchSubject('');
    setStartDate('');
    setEndDate('');
  };

  const openEditModal = (session: StudySession) => {
    setEditing(session);
    setEditDate(session.date);
    setEditSubject(session.subject);
    setEditDuration(String(session.durationMinutes));
    setEditConfidence(String(session.confidence));
    setEditNotes(session.notes ?? '');
    setEditErrors({});
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = validateSessionInput({
      date: editDate,
      subject: editSubject,
      durationMinutes: editDuration,
      confidence: editConfidence,
      notes: editNotes,
    });
    if (!res.valid || !res.data) {
      setEditErrors(res.errors);
      return;
    }
    updateSession(editing.id, res.data);
    setEditing(null);
    setEditErrors({});
  };

  const filteredTotalMinutes = filtered.reduce((sum, s) => sum + s.durationMinutes, 0);

  return (
    <div className="space-y-8">
      {/* Liquid Editorial Masthead */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end border-b border-white/10 pb-7">
        <div className="lg:col-span-9">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#FF7A3D] uppercase">
            Central Study Ledger · Newest First
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
            Session History
          </h1>
          <p className="mt-3 text-sm text-[#F5F1E8]/72">
            Search by subject, filter by calendar range, edit, or delete any saved record.
            Every dashboard metric and smart alert recalculates immediately.
          </p>
        </div>

        <div className="lg:col-span-3 flex lg:justify-end">
          <button
            type="button"
            onClick={() => navigate('log')}
            className="liquid-btn inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 py-2.5 font-display text-sm font-extrabold whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Log Session</span>
          </button>
        </div>
      </div>

      {/* Translucent Liquid Filter Bar */}
      <section aria-label="Filter Sessions" className="liquid-glass rounded-[26px] p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="filter-subject"
              className="block font-mono text-[10px] tracking-[0.14em] text-[#F5F1E8]/65 uppercase"
            >
              Search Subject
            </label>
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C8B6FF]/65" />
              <input
                id="filter-subject"
                type="search"
                placeholder="Filter by subject name..."
                value={searchSubject}
                onChange={(e) => setSearchSubject(e.target.value)}
                className="block w-full min-h-[42px] rounded-xl border border-white/14 bg-[#0B0A12]/70 pl-10 pr-3 py-2 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/40 focus:outline-none focus:ring-2 focus:ring-[#FF7A3D]"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="filter-start-date"
              className="block font-mono text-[10px] tracking-[0.14em] text-[#F5F1E8]/65 uppercase"
            >
              From Date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-2 block w-full min-h-[42px] rounded-xl border border-white/14 bg-[#0B0A12]/70 px-3 py-2 font-mono text-sm text-[#F5F1E8] focus:outline-none focus:ring-2 focus:ring-[#FF7A3D]"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="filter-end-date"
              className="block font-mono text-[10px] tracking-[0.14em] text-[#F5F1E8]/65 uppercase"
            >
              To Date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-2 block w-full min-h-[42px] rounded-xl border border-white/14 bg-[#0B0A12]/70 px-3 py-2 font-mono text-sm text-[#F5F1E8] focus:outline-none focus:ring-2 focus:ring-[#FF7A3D]"
            />
          </div>

          <div className="md:col-span-1 flex md:justify-end">
            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
              className="inline-flex min-h-[42px] w-full md:w-auto items-center justify-center gap-1.5 rounded-xl border border-white/16 px-3.5 py-2 font-mono text-xs font-semibold text-[#F5F1E8] transition-colors hover:border-[#FF7A3D] hover:text-[#FF7A3D] disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 font-mono text-xs text-[#F5F1E8]/60 tabular-nums">
          <span>
            Showing {filtered.length} of {sessions.length}{' '}
            {sessions.length === 1 ? 'session' : 'sessions'}
          </span>
          <span className="text-[#C8B6FF]">
            Filtered total: {formatMinutesVerbose(filteredTotalMinutes)}
          </span>
        </div>
      </section>

      {/* States */}
      {sessions.length === 0 ? (
        <div className="liquid-glass rounded-[28px] p-10 text-center">
          <h2 className="font-display text-2xl font-extrabold text-[#F5F1E8]">
            No study sessions recorded yet
          </h2>
          <p className="mt-2 text-sm text-[#F5F1E8]/68 max-w-md mx-auto">
            Log your first session and it will be saved permanently in your browser.
          </p>
          <button
            type="button"
            onClick={() => navigate('log')}
            className="liquid-btn mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 py-2.5 font-display text-sm font-extrabold"
          >
            <Plus className="h-4 w-4" />
            <span>Log First Session</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="liquid-glass rounded-[28px] p-10 text-center">
          <h2 className="font-display text-2xl font-extrabold text-[#F5F1E8]">
            No sessions match your current filters
          </h2>
          <p className="mt-2 text-sm text-[#F5F1E8]/68">
            Try clearing your subject query or widening the date range.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/20 px-5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#F5F1E8] hover:border-[#FF7A3D] hover:text-[#FF7A3D]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Clear All Filters</span>
          </button>
        </div>
      ) : (
        <div className="liquid-glass rounded-[28px] overflow-hidden">
          {/* Desktop Crisp Ledger Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/12 bg-[#0B0A12]/55 font-mono text-[10px] tracking-[0.14em] text-[#F5F1E8]/60 uppercase">
                  <th className="py-4 px-5 font-medium">Date</th>
                  <th className="py-4 px-5 font-medium">Subject &amp; Notes</th>
                  <th className="py-4 px-5 font-medium text-right">Duration</th>
                  <th className="py-4 px-5 font-medium">Confidence</th>
                  <th className="py-4 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm">
                {filtered.map((session) => (
                  <tr
                    key={session.id}
                    data-testid="history-row"
                    className="hover:bg-white/[0.035] transition-colors"
                  >
                    <td className="py-4 px-5 font-mono text-xs text-[#F5F1E8]/90 whitespace-nowrap tabular-nums">
                      <div>{session.date}</div>
                      <div className="text-[11px] text-[#F5F1E8]/50">
                        {formatDisplayDate(session.date)}
                      </div>
                    </td>
                    <td className="py-4 px-5 max-w-md">
                      <div className="font-display text-base font-bold text-[#F5F1E8]">
                        {session.subject}
                        {session.isDemo && (
                          <span className="ml-2 font-mono text-[10px] font-normal uppercase tracking-wider text-[#C8B6FF]">
                            · Demo
                          </span>
                        )}
                      </div>
                      {session.notes && (
                        <p className="mt-0.5 text-xs text-[#F5F1E8]/62 line-clamp-2">
                          {session.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right font-mono text-sm tabular-nums text-[#F5F1E8] whitespace-nowrap">
                      <span className="font-semibold">{session.durationMinutes} min</span>
                      <span className="block text-[11px] text-[#F5F1E8]/50">
                        {formatMinutesVerbose(session.durationMinutes)}
                      </span>
                    </td>
                    <td className="py-4 px-5 font-mono text-xs tabular-nums whitespace-nowrap">
                      <span
                        className={
                          session.confidence <= 2
                            ? 'text-[#FF5470] font-semibold'
                            : session.confidence >= 4
                              ? 'text-[#D8F078] font-semibold'
                              : 'text-[#C8B6FF]'
                        }
                      >
                        {confidenceLabel(session.confidence)}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(session)}
                          aria-label={`Edit ${session.subject} on ${session.date}`}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/16 px-3.5 py-1.5 font-mono text-xs text-[#F5F1E8] hover:border-[#C8B6FF] hover:text-[#C8B6FF] transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(session)}
                          aria-label={`Delete ${session.subject} on ${session.date}`}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/16 px-3.5 py-1.5 font-mono text-xs text-[#F5F1E8]/85 hover:border-[#FF5470] hover:text-[#FF5470] transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List View */}
          <div className="md:hidden divide-y divide-white/10">
            {filtered.map((session) => (
              <article key={session.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base text-[#F5F1E8] truncate">
                      {session.subject}
                    </h3>
                    <p className="font-mono text-xs text-[#F5F1E8]/55">
                      {session.date} · {formatDisplayDate(session.date)}
                      {session.isDemo ? ' · Demo' : ''}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#F5F1E8] shrink-0">
                    {session.durationMinutes}m
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span
                    className={
                      session.confidence <= 2
                        ? 'text-[#FF5470]'
                        : session.confidence >= 4
                          ? 'text-[#D8F078]'
                          : 'text-[#C8B6FF]'
                    }
                  >
                    Confidence: {confidenceLabel(session.confidence)}
                  </span>
                </div>

                {session.notes && (
                  <p className="text-xs leading-relaxed text-[#F5F1E8]/68">{session.notes}</p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(session)}
                    aria-label={`Edit ${session.subject} on ${session.date}`}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full border border-white/18 px-3 py-2 font-mono text-xs font-semibold text-[#F5F1E8]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(session)}
                    aria-label={`Delete ${session.subject} on ${session.date}`}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#FF5470]/45 px-3 py-2 font-mono text-xs font-semibold text-[#FF5470]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Inline Edit Session Dialog */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07060D]/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-session-title"
        >
          <div className="w-full max-w-lg rounded-[28px] liquid-glass-strong p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 border-b border-white/12 pb-4">
              <h2
                id="edit-session-title"
                className="font-display text-xl font-extrabold text-[#F5F1E8]"
              >
                Edit Session
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close edit dialog"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#F5F1E8]/65 hover:bg-white/10 hover:text-[#F5F1E8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} noValidate className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="edit-date"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#F5F1E8]/80"
                  >
                    Date (YYYY-MM-DD)
                  </label>
                  <input
                    id="edit-date"
                    type="text"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="mt-1.5 w-full min-h-[42px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3 py-2 font-mono text-sm text-[#F5F1E8]"
                  />
                  {editErrors.date && (
                    <p role="alert" className="mt-1 text-xs text-[#FF5470]">
                      {editErrors.date}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="edit-duration"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#F5F1E8]/80"
                  >
                    Duration (minutes)
                  </label>
                  <input
                    id="edit-duration"
                    type="number"
                    min={1}
                    max={960}
                    value={editDuration}
                    onChange={(e) => setEditDuration(e.target.value)}
                    className="mt-1.5 w-full min-h-[42px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3 py-2 font-mono text-sm tabular-nums text-[#F5F1E8]"
                  />
                  {editErrors.durationMinutes && (
                    <p role="alert" className="mt-1 text-xs text-[#FF5470]">
                      {editErrors.durationMinutes}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-subject"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#F5F1E8]/80"
                >
                  Subject
                </label>
                <input
                  id="edit-subject"
                  type="text"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="mt-1.5 w-full min-h-[42px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3 py-2 text-sm text-[#F5F1E8]"
                />
                {editErrors.subject && (
                  <p role="alert" className="mt-1 text-xs text-[#FF5470]">
                    {editErrors.subject}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="edit-confidence"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#F5F1E8]/80"
                >
                  Confidence (1 to 5)
                </label>
                <input
                  id="edit-confidence"
                  type="number"
                  min={1}
                  max={5}
                  step={1}
                  value={editConfidence}
                  onChange={(e) => setEditConfidence(e.target.value)}
                  className="mt-1.5 w-full min-h-[42px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3 py-2 font-mono text-sm tabular-nums text-[#F5F1E8]"
                />
                {editErrors.confidence && (
                  <p role="alert" className="mt-1 text-xs text-[#FF5470]">
                    {editErrors.confidence}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="edit-notes"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#F5F1E8]/80"
                >
                  Notes (Optional)
                </label>
                <textarea
                  id="edit-notes"
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3 py-2 text-sm text-[#F5F1E8]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/12">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="min-h-[40px] rounded-full border border-white/18 px-5 py-2 font-mono text-xs text-[#F5F1E8] hover:bg-white/8"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="liquid-btn min-h-[40px] rounded-full px-6 py-2 font-display text-sm font-extrabold"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete study session?"
        description={
          pendingDelete
            ? `Remove ${pendingDelete.subject} (${pendingDelete.durationMinutes} min on ${pendingDelete.date})? All dashboard totals, charts, weakest subject, and smart alerts will recalculate immediately.`
            : ''
        }
        confirmLabel="Delete Session"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteSession(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
