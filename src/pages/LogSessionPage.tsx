import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { ValidationErrors } from '../types/study';
import { validateSessionInput } from '../utils/validation';

const CONFIDENCE_LEVELS = [
  { value: 1, label: '1 · Lost', hint: 'Major gaps to revisit' },
  { value: 2, label: '2 · Shaky', hint: 'Needs worked examples' },
  { value: 3, label: '3 · Steady', hint: 'Core concepts clear' },
  { value: 4, label: '4 · Solid', hint: 'Ready for timed drills' },
  { value: 5, label: '5 · Mastered', hint: 'Could teach this topic' },
] as const;

const DURATION_PRESETS = [25, 45, 60, 90, 120];

export function LogSessionPage() {
  const {
    todayStr,
    sessions,
    knownSubjects,
    prefillSubject,
    clearPrefillSubject,
    editingSessionId,
    setEditingSessionId,
    addSession,
    updateSession,
    navigate,
  } = useStudy();

  const editingSession = editingSessionId
    ? sessions.find((s) => s.id === editingSessionId) ?? null
    : null;

  const [date, setDate] = useState<string>(todayStr);
  const [subject, setSubject] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<string>('45');
  const [confidence, setConfidence] = useState<string>('3');
  const [notes, setNotes] = useState<string>('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (editingSession) {
      setDate(editingSession.date);
      setSubject(editingSession.subject);
      setDurationMinutes(String(editingSession.durationMinutes));
      setConfidence(String(editingSession.confidence));
      setNotes(editingSession.notes ?? '');
      setErrors({});
      setSavedFeedback(null);
    } else if (prefillSubject) {
      setSubject(prefillSubject);
      clearPrefillSubject();
    }
  }, [editingSession, prefillSubject, clearPrefillSubject]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedFeedback(null);

    const result = validateSessionInput({
      date,
      subject,
      durationMinutes,
      confidence,
      notes,
    });

    if (!result.valid || !result.data) {
      setErrors(result.errors);
      return;
    }

    setErrors({});

    if (editingSession) {
      updateSession(editingSession.id, result.data);
      setEditingSessionId(null);
      setSavedFeedback(
        `Updated ${result.data.subject} (${result.data.durationMinutes} min · confidence ${result.data.confidence}/5).`
      );
      navigate('history');
      return;
    }

    addSession(result.data);
    setSavedFeedback(
      `Recorded ${result.data.durationMinutes} min of ${result.data.subject} on ${result.data.date} (confidence ${result.data.confidence}/5).`
    );
    setSubject('');
    setNotes('');
  };

  const handleCancelEdit = () => {
    setEditingSessionId(null);
    setDate(todayStr);
    setSubject('');
    setDurationMinutes('45');
    setConfidence('3');
    setNotes('');
    setErrors({});
    navigate('history');
  };

  return (
    <div className="space-y-10">
      {/* Liquid Editorial Masthead */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end border-b border-white/10 pb-7">
        <div className="lg:col-span-9">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#FF7A3D] uppercase">
            {editingSession ? 'Modify Saved Record' : 'Session Capture · Strict Validation'}
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
            {editingSession ? 'Edit Study Session' : 'Log a Study Session'}
          </h1>
          <p className="mt-3 text-sm text-[#F5F1E8]/72 max-w-xl">
            Every saved record recalculates your rolling 7-day volume, per-subject allocation,
            weakest subject average, and dynamic alerts immediately.
          </p>
        </div>

        <div className="lg:col-span-3 flex lg:justify-end">
          <button
            type="button"
            onClick={() => (editingSession ? handleCancelEdit() : navigate('dashboard'))}
            className="liquid-glass inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 font-mono text-xs text-[#F5F1E8]/85 hover:border-[#FF7A3D]/60 hover:text-[#FF7A3D] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{editingSession ? 'Back to History' : 'Back to Overview'}</span>
          </button>
        </div>
      </div>

      {/* Asymmetric 8/4 Capture Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-8 liquid-glass-strong rounded-[30px] p-6 sm:p-8 space-y-6"
        >
          {savedFeedback && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8F078]/45 bg-[#D8F078]/10 px-4 py-3 text-sm text-[#F5F1E8]"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#D8F078] shrink-0" />
                <span>{savedFeedback}</span>
              </div>
              <div className="flex items-center gap-4 font-mono text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="text-[#D8F078] underline underline-offset-4 hover:opacity-80"
                >
                  View Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => navigate('history')}
                  className="text-[#F5F1E8] underline underline-offset-4 hover:opacity-80"
                >
                  View History
                </button>
              </div>
            </div>
          )}

          {/* Row 1: Date & Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label
                htmlFor="session-date"
                className="block font-mono text-[11px] tracking-[0.12em] uppercase text-[#F5F1E8]"
              >
                Study Date <span className="text-[#FF7A3D]">*</span>
              </label>
              <p className="mt-1 text-xs text-[#F5F1E8]/55">
                Format YYYY-MM-DD (local calendar date)
              </p>
              <input
                id="session-date"
                name="date"
                type="text"
                inputMode="numeric"
                placeholder="YYYY-MM-DD"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                }}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? 'session-date-error' : 'session-date-help'}
                className={`mt-2 block w-full min-h-[44px] rounded-xl border bg-[#0B0A12]/75 px-3.5 py-2.5 font-mono text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 focus:outline-none focus:ring-2 focus:ring-[#FF7A3D] ${
                  errors.date ? 'border-[#FF5470]' : 'border-white/16'
                }`}
              />
              <div id="session-date-help" className="mt-2 flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setDate(todayStr);
                    setErrors((prev) => ({ ...prev, date: undefined }));
                  }}
                  className="font-mono text-[#C8B6FF] hover:underline"
                >
                  Set to today ({todayStr})
                </button>
              </div>
              {errors.date && (
                <p
                  id="session-date-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[#FF5470]"
                >
                  {errors.date}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="session-duration"
                className="block font-mono text-[11px] tracking-[0.12em] uppercase text-[#F5F1E8]"
              >
                Duration (minutes) <span className="text-[#FF7A3D]">*</span>
              </label>
              <p className="mt-1 text-xs text-[#F5F1E8]/55">
                Positive number of focused minutes
              </p>
              <div className="relative mt-2">
                <input
                  id="session-duration"
                  name="durationMinutes"
                  type="number"
                  min={1}
                  max={960}
                  step={1}
                  placeholder="e.g. 60"
                  value={durationMinutes}
                  onChange={(e) => {
                    setDurationMinutes(e.target.value);
                    if (errors.durationMinutes) {
                      setErrors((prev) => ({ ...prev, durationMinutes: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(errors.durationMinutes)}
                  aria-describedby={errors.durationMinutes ? 'session-duration-error' : undefined}
                  className={`block w-full min-h-[44px] rounded-xl border bg-[#0B0A12]/75 px-3.5 py-2.5 pr-12 font-mono text-sm tabular-nums text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 focus:outline-none focus:ring-2 focus:ring-[#FF7A3D] ${
                    errors.durationMinutes ? 'border-[#FF5470]' : 'border-white/16'
                  }`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-[#F5F1E8]/45">
                  min
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Quick duration presets">
                {DURATION_PRESETS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setDurationMinutes(String(mins));
                      setErrors((prev) => ({ ...prev, durationMinutes: undefined }));
                    }}
                    className={`rounded-full px-3 py-1 font-mono text-xs transition-all ${
                      durationMinutes === String(mins)
                        ? 'liquid-btn font-bold'
                        : 'bg-[#0B0A12]/70 text-[#F5F1E8]/75 hover:text-[#F5F1E8] border border-white/14'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>

              {errors.durationMinutes && (
                <p
                  id="session-duration-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[#FF5470]"
                >
                  {errors.durationMinutes}
                </p>
              )}
            </div>
          </div>

          {/* Row 2: Subject */}
          <div>
            <label
              htmlFor="session-subject"
              className="block font-mono text-[11px] tracking-[0.12em] uppercase text-[#F5F1E8]"
            >
              Subject <span className="text-[#FF7A3D]">*</span>
            </label>
            <input
              id="session-subject"
              name="subject"
              type="text"
              placeholder="e.g. Physics, Linear Algebra, Organic Chemistry"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
              }}
              aria-invalid={Boolean(errors.subject)}
              aria-describedby={errors.subject ? 'session-subject-error' : undefined}
              className={`mt-2 block w-full min-h-[44px] rounded-xl border bg-[#0B0A12]/75 px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 focus:outline-none focus:ring-2 focus:ring-[#FF7A3D] ${
                errors.subject ? 'border-[#FF5470]' : 'border-white/16'
              }`}
            />

            {knownSubjects.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] text-[#F5F1E8]/50 mr-1">Recent:</span>
                {knownSubjects.slice(0, 6).map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => {
                      setSubject(subj);
                      setErrors((prev) => ({ ...prev, subject: undefined }));
                    }}
                    className={`rounded-full px-3 py-1 font-mono text-xs transition-all ${
                      subject.trim().toLowerCase() === subj.toLowerCase()
                        ? 'liquid-btn-violet font-semibold'
                        : 'border border-white/14 bg-[#0B0A12]/70 text-[#F5F1E8]/75 hover:border-[#C8B6FF]/60 hover:text-[#F5F1E8]'
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            )}

            {errors.subject && (
              <p
                id="session-subject-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-[#FF5470]"
              >
                {errors.subject}
              </p>
            )}
          </div>

          {/* Row 3: Confidence Rating 1 to 5 */}
          <div>
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="session-confidence-input"
                className="block font-mono text-[11px] tracking-[0.12em] uppercase text-[#F5F1E8]"
              >
                Confidence Rating (1 to 5) <span className="text-[#FF7A3D]">*</span>
              </label>
              <input
                id="session-confidence-input"
                name="confidence"
                type="number"
                min={1}
                max={5}
                step={1}
                value={confidence}
                onChange={(e) => {
                  setConfidence(e.target.value);
                  if (errors.confidence) {
                    setErrors((prev) => ({ ...prev, confidence: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.confidence)}
                aria-describedby={errors.confidence ? 'session-confidence-error' : undefined}
                className="w-20 min-h-[36px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-2.5 py-1 text-center font-mono text-sm tabular-nums text-[#F5F1E8] focus:outline-none focus:ring-2 focus:ring-[#FF7A3D]"
              />
            </div>

            <div
              className="mt-3 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
              role="radiogroup"
              aria-label="Confidence rating selector"
            >
              {CONFIDENCE_LEVELS.map((lvl) => {
                const selected = confidence === String(lvl.value);
                return (
                  <button
                    key={lvl.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setConfidence(String(lvl.value));
                      setErrors((prev) => ({ ...prev, confidence: undefined }));
                    }}
                    className={`flex flex-col items-start rounded-2xl border p-3 text-left transition-all min-h-[62px] ${
                      selected
                        ? 'border-[#D8F078]/70 bg-[#D8F078]/15 text-[#F5F1E8] shadow-[0_8px_22px_rgba(216,240,120,0.12)]'
                        : 'border-white/12 bg-[#0B0A12]/65 text-[#F5F1E8]/72 hover:border-[#C8B6FF]/40 hover:text-[#F5F1E8]'
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {lvl.label}
                    </span>
                    <span className="mt-1 text-[11px] text-[#F5F1E8]/58 leading-snug">
                      {lvl.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {errors.confidence && (
              <p
                id="session-confidence-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-[#FF5470]"
              >
                {errors.confidence}
              </p>
            )}
          </div>

          {/* Optional notes */}
          <div>
            <label
              htmlFor="session-notes"
              className="block font-mono text-[11px] tracking-[0.12em] uppercase text-[#F5F1E8]"
            >
              Key Takeaway or Focus Topic{' '}
              <span className="font-normal text-[#F5F1E8]/45 normal-case">(Optional)</span>
            </label>
            <textarea
              id="session-notes"
              name="notes"
              rows={3}
              placeholder="What clicked today, or what problem set needs another pass?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-2 block w-full rounded-2xl border border-white/16 bg-[#0B0A12]/75 px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 focus:outline-none focus:ring-2 focus:ring-[#FF7A3D]"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-5">
            {editingSession && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="min-h-[44px] rounded-full border border-white/18 px-5 py-2.5 font-mono text-xs text-[#F5F1E8] hover:bg-white/8 transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="liquid-btn min-h-[48px] rounded-full px-8 py-2.5 font-display text-sm font-extrabold tracking-wide whitespace-nowrap"
            >
              {editingSession ? 'Save Changes' : 'Save Study Session'}
            </button>
          </div>
        </form>

        {/* Liquid Guidance Panel */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="liquid-glass rounded-[26px] p-6">
            <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-[#C8B6FF] uppercase">
              <Clock className="h-4 w-4" />
              <span>Calculation Rules</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-extrabold text-[#F5F1E8]">
              Live observatory impact
            </h2>
            <ul className="mt-4 space-y-3.5 text-sm text-[#F5F1E8]/72 leading-relaxed">
              <li>
                <strong className="text-[#F5F1E8]">Rolling 7-Day Window:</strong> Sessions
                from today plus the 6 preceding calendar days count toward your weekly target.
              </li>
              <li>
                <strong className="text-[#F5F1E8]">Weakest Subject:</strong> Derived strictly
                from lowest average confidence across subjects with recorded sessions.
              </li>
              <li>
                <strong className="text-[#F5F1E8]">Local Persistence:</strong> Saved instantly
                to browser storage with a unique stable ID.
              </li>
            </ul>
          </div>

          <div className="liquid-glass-lime rounded-[26px] p-6">
            <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-[#D8F078] uppercase">
              <Sparkles className="h-4 w-4" />
              <span>Honest Calibration</span>
            </div>
            <p className="mt-2.5 text-sm text-[#F5F1E8]/75 leading-relaxed">
              Rate confidence based on how well you could recall and solve problems tomorrow
              without notes — not how long you sat at your desk.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
