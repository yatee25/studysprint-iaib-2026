import React, { useEffect, useState } from 'react';
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { JournalEntry } from '../types/study';
import { formatDisplayDate, isValidCalendarDate } from '../utils/dates';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ViewportReveal } from '../components/ScrollReveal';

export function JournalPage() {
  const {
    todayStr,
    journalEntries,
    knownSubjects,
    prefillSubject,
    clearPrefillSubject,
    addJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
  } = useStudy();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayStr);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(prefillSubject || '');
  const [reflection, setReflection] = useState('');
  const [understoodTopics, setUnderstoodTopics] = useState('');
  const [difficultTopics, setDifficultTopics] = useState('');
  const [revisionNotes, setRevisionNotes] = useState('');

  useEffect(() => {
    if (prefillSubject) {
      setSubject(prefillSubject);
      clearPrefillSubject();
    }
  }, [prefillSubject, clearPrefillSubject]);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<JournalEntry | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setDate(todayStr);
    setTitle('');
    setSubject('');
    setReflection('');
    setUnderstoodTopics('');
    setDifficultTopics('');
    setRevisionNotes('');
    setFormError(null);
  };

  const startEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setTitle(entry.title);
    setSubject(entry.subject);
    setReflection(entry.reflection);
    setUnderstoodTopics(entry.understoodTopics);
    setDifficultTopics(entry.difficultTopics);
    setRevisionNotes(entry.revisionNotes);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidCalendarDate(date)) {
      setFormError('Enter a valid calendar date in YYYY-MM-DD format.');
      return;
    }
    if (!title.trim()) {
      setFormError('Give your journal entry a clear heading.');
      return;
    }
    if (
      !reflection.trim() &&
      !understoodTopics.trim() &&
      !difficultTopics.trim() &&
      !revisionNotes.trim()
    ) {
      setFormError('Add at least one reflection, topic note, or revision item.');
      return;
    }

    setFormError(null);
    const payload = {
      date: date.trim(),
      title: title.trim(),
      subject: subject.trim() || 'General',
      reflection: reflection.trim(),
      understoodTopics: understoodTopics.trim(),
      difficultTopics: difficultTopics.trim(),
      revisionNotes: revisionNotes.trim(),
    };

    if (editingId) {
      updateJournalEntry(editingId, payload);
    } else {
      addJournalEntry(payload);
    }
    resetForm();
  };

  const sortedEntries = [...journalEntries].sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  return (
    <div className="space-y-10">
      {/* Liquid Editorial Masthead */}
      <div className="border-b border-white/10 pb-7">
        <p className="font-mono text-[11px] tracking-[0.14em] text-[#D8F078] uppercase">
          Reflective Studio · Warm Ivory Tactile Surface
        </p>
        <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
          Study Journal
        </h1>
        <p className="mt-3 text-sm text-[#F5F1E8]/72 max-w-2xl leading-relaxed">
          Capture conceptual breakthroughs, isolate friction points, and draft crisp revision
          notes on tactile Warm Ivory sheets floating within your liquid studio. Every entry
          persists locally in your browser.
        </p>
      </div>

      {/* Asymmetric 7/5 Spread */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 rounded-[28px] border border-white/30 ivory-notebook p-6 sm:p-8 shadow-2xl space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#14121D]/14 pb-3">
            <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] uppercase text-[#14121D]/72">
              <BookOpen className="h-4 w-4 text-[#D94E28]" />
              <span>{editingId ? 'Editing Folio' : 'New Editorial Folio'}</span>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="font-mono text-xs font-semibold text-[#14121D]/75 underline hover:text-[#14121D]"
              >
                Cancel edit
              </button>
            )}
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-2xl border border-[#D94E28]/45 bg-[#D94E28]/10 px-4 py-2.5 text-xs font-semibold text-[#9A3412]"
            >
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="journal-date"
                className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#14121D]/72"
              >
                Date
              </label>
              <input
                id="journal-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="ivory-date-input mt-1.5 w-full min-h-[42px] rounded-xl border border-[#14121D]/20 bg-white/80 px-3 py-2 font-mono text-sm text-[#14121D] focus:outline-none focus:ring-2 focus:ring-[#FF5470]"
              />
            </div>

            <div>
              <label
                htmlFor="journal-subject"
                className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#14121D]/72"
              >
                Subject
              </label>
              <input
                id="journal-subject"
                type="text"
                list="journal-subjects-list"
                placeholder="e.g. Organic Chemistry"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1.5 w-full min-h-[42px] rounded-xl border border-[#14121D]/20 bg-white/80 px-3 py-2 text-sm text-[#14121D] placeholder:text-[#14121D]/40 focus:outline-none focus:ring-2 focus:ring-[#FF5470]"
              />
              <datalist id="journal-subjects-list">
                {knownSubjects.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label
              htmlFor="journal-title"
              className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#14121D]/72"
            >
              Page Heading *
            </label>
            <input
              id="journal-title"
              type="text"
              placeholder="e.g. Eigenvalue decomposition intuition"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#14121D]/20 bg-white/80 px-3.5 py-2 font-display text-lg font-bold text-[#14121D] placeholder:font-sans placeholder:font-normal placeholder:text-[#14121D]/40 focus:outline-none focus:ring-2 focus:ring-[#FF5470]"
            />
          </div>

          <div>
            <label
              htmlFor="journal-reflection"
              className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#14121D]/72"
            >
              Reflection
            </label>
            <textarea
              id="journal-reflection"
              rows={3}
              placeholder="How did this study block go? What changed in your mental model?"
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#14121D]/20 bg-white/80 px-3.5 py-2.5 text-sm text-[#14121D] placeholder:text-[#14121D]/40 focus:outline-none focus:ring-2 focus:ring-[#FF5470]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="journal-understood"
                className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#14121D]/72"
              >
                Topics Understood
              </label>
              <textarea
                id="journal-understood"
                rows={2}
                placeholder="Concepts you can explain cleanly..."
                value={understoodTopics}
                onChange={(e) => setUnderstoodTopics(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#14121D]/20 bg-white/80 px-3 py-2 text-sm text-[#14121D] placeholder:text-[#14121D]/40 focus:outline-none focus:ring-2 focus:ring-[#FF5470]"
              />
            </div>

            <div>
              <label
                htmlFor="journal-difficult"
                className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#14121D]/72"
              >
                Difficult Topics
              </label>
              <textarea
                id="journal-difficult"
                rows={2}
                placeholder="Sticking points to re-drill..."
                value={difficultTopics}
                onChange={(e) => setDifficultTopics(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#14121D]/20 bg-white/80 px-3 py-2 text-sm text-[#14121D] placeholder:text-[#14121D]/40 focus:outline-none focus:ring-2 focus:ring-[#FF5470]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="journal-revision"
              className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#14121D]/72"
            >
              Revision Notes
            </label>
            <textarea
              id="journal-revision"
              rows={2}
              placeholder="Key formulas, next flashcards, or practice problems to revisit..."
              value={revisionNotes}
              onChange={(e) => setRevisionNotes(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#14121D]/20 bg-white/80 px-3 py-2 text-sm text-[#14121D] placeholder:text-[#14121D]/40 focus:outline-none focus:ring-2 focus:ring-[#FF5470]"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#14121D] px-6 py-2.5 font-display text-sm font-extrabold text-[#F5F1E8] hover:bg-[#231F35] transition-colors"
            >
              <Plus className="h-4 w-4 text-[#FF7A3D]" />
              <span>{editingId ? 'Save Page Changes' : 'Save Journal Entry'}</span>
            </button>
          </div>
        </form>

        {/* Saved Notebook Archive (5 cols) */}
        <section aria-label="Saved Journal Entries" className="lg:col-span-5 space-y-4">
          <div className="flex items-baseline justify-between border-b border-white/12 pb-3">
            <h2 className="font-display text-xl font-extrabold text-[#F5F1E8]">
              Saved Reflections
            </h2>
            <span className="font-mono text-xs text-[#C8B6FF] tabular-nums">
              {sortedEntries.length} {sortedEntries.length === 1 ? 'folio' : 'folios'}
            </span>
          </div>

          {sortedEntries.length === 0 ? (
            <div className="liquid-glass rounded-[26px] p-8">
              <p className="font-display text-lg font-bold text-[#F5F1E8]">
                Your notebook is open
              </p>
              <p className="mt-2 text-sm text-[#F5F1E8]/68 leading-relaxed">
                Write your first study reflection on the ivory sheet to build an archive of
                breakthroughs and revision cues.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {sortedEntries.map((entry) => (
                <ViewportReveal key={entry.id} direction="up">
                  <article className="rounded-[24px] border border-white/30 bg-[#F5F1E8] p-6 text-[#14121D] shadow-xl">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-[#14121D]/62 uppercase tracking-wider">
                          {formatDisplayDate(entry.date)} · {entry.subject}
                          {entry.isDemo ? ' · Demo' : ''}
                        </p>
                        <h3 className="mt-1.5 font-display text-xl font-extrabold text-[#14121D] leading-tight">
                          {entry.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          aria-label={`Edit journal entry ${entry.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#14121D]/18 text-[#14121D]/75 hover:bg-[#14121D]/8"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(entry)}
                          aria-label={`Delete journal entry ${entry.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#14121D]/18 text-[#B91C1C] hover:bg-[#B91C1C]/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {entry.reflection && (
                      <p className="mt-3 text-sm leading-relaxed text-[#14121D]/85">
                        {entry.reflection}
                      </p>
                    )}

                    {(entry.understoodTopics || entry.difficultTopics) && (
                      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[#14121D]/12 pt-3.5 text-xs">
                        {entry.understoodTopics && (
                          <div>
                            <span className="font-mono uppercase tracking-wider text-[#2F5219] font-semibold">
                              Understood
                            </span>
                            <p className="mt-1 text-[#14121D]/80 leading-relaxed">
                              {entry.understoodTopics}
                            </p>
                          </div>
                        )}
                        {entry.difficultTopics && (
                          <div>
                            <span className="font-mono uppercase tracking-wider text-[#9A3412] font-semibold">
                              Difficult
                            </span>
                            <p className="mt-1 text-[#14121D]/80 leading-relaxed">
                              {entry.difficultTopics}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {entry.revisionNotes && (
                      <div className="mt-3 border-t border-[#14121D]/12 pt-3 text-xs">
                        <span className="font-mono uppercase tracking-wider text-[#5B21B6] font-semibold">
                          Revision Cue
                        </span>
                        <p className="mt-1 text-[#14121D]/85 leading-relaxed">
                          {entry.revisionNotes}
                        </p>
                      </div>
                    )}
                  </article>
                </ViewportReveal>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete journal entry?"
        description={
          pendingDelete
            ? `Permanently delete "${pendingDelete.title}" from your local Study Journal?`
            : ''
        }
        confirmLabel="Delete Entry"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteJournalEntry(pendingDelete.id);
            if (editingId === pendingDelete.id) resetForm();
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
