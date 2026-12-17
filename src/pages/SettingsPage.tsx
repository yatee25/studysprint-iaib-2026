import React, { useRef, useState } from 'react';
import { Database, Download, Trash2, Upload } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { validateWeeklyGoal } from '../utils/validation';
import { sanitizeJournalEntries, sanitizeSessions, sanitizeSettings } from '../utils/storage';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function SettingsPage() {
  const {
    settings,
    sessions,
    journalEntries,
    hasDemoData,
    updateSettings,
    loadDemoDataset,
    clearDemoDataset,
    clearAllData,
    importBackup,
  } = useStudy();

  const [goalInput, setGoalInput] = useState(String(settings.weeklyGoalHours));
  const [nameInput, setNameInput] = useState(settings.studentName);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateWeeklyGoal(goalInput);
    if (!res.valid || res.value === undefined) {
      setGoalError(res.error ?? 'Invalid weekly goal.');
      return;
    }
    setGoalError(null);
    updateSettings({
      weeklyGoalHours: res.value,
      studentName: nameInput.trim(),
    });
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'StudySprint',
      version: 1,
      settings,
      sessions,
      journalEntries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studysprint-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const nextSessions = sanitizeSessions(parsed.sessions);
      const nextSettings = parsed.settings ? sanitizeSettings(parsed.settings) : undefined;
      const nextJournal = sanitizeJournalEntries(parsed.journalEntries);
      importBackup({
        sessions: nextSessions,
        settings: nextSettings,
        journalEntries: nextJournal,
      });
      if (nextSettings) {
        setGoalInput(String(nextSettings.weeklyGoalHours));
        setNameInput(nextSettings.studentName);
      }
      setImportFeedback(
        `Imported ${nextSessions.length} sessions and ${nextJournal.length} journal entries.`
      );
    } catch {
      setImportFeedback('Could not import file — please select a valid StudySprint JSON backup.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-9 max-w-4xl">
      <div className="border-b border-white/10 pb-7">
        <p className="font-mono text-[11px] tracking-[0.14em] text-[#FF7A3D] uppercase">
          Workspace Calibration · Local Storage
        </p>
        <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
          Settings
        </h1>
        <p className="mt-3 text-sm text-[#F5F1E8]/72">
          Configure your weekly study target, reduced-motion preference, optional streaks
          display, demo records, and local JSON backups.
        </p>
      </div>

      {/* Study Target & Profile */}
      <form
        onSubmit={handleSavePreferences}
        noValidate
        className="liquid-glass-strong rounded-[28px] p-6 sm:p-8 space-y-6"
      >
        <h2 className="font-display text-2xl font-extrabold text-[#F5F1E8]">
          Weekly Goal &amp; Profile
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label
              htmlFor="settings-goal"
              className="block font-mono text-[11px] uppercase tracking-[0.12em] text-[#F5F1E8]"
            >
              Weekly Study Goal (hours)
            </label>
            <p className="mt-1 text-xs text-[#F5F1E8]/55">
              Measured across the rolling 7 calendar days ending today
            </p>
            <input
              id="settings-goal"
              type="number"
              step="0.5"
              min="0.5"
              max="100"
              value={goalInput}
              onChange={(e) => {
                setGoalInput(e.target.value);
                setGoalError(null);
              }}
              className="mt-2 w-full min-h-[44px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3.5 py-2 font-mono text-sm tabular-nums text-[#F5F1E8] focus:outline-none focus:ring-2 focus:ring-[#FF7A3D]"
            />
            {goalError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#FF5470]">
                {goalError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="settings-name"
              className="block font-mono text-[11px] uppercase tracking-[0.12em] text-[#F5F1E8]"
            >
              Display Name{' '}
              <span className="font-normal text-[#F5F1E8]/45 normal-case">(Optional)</span>
            </label>
            <p className="mt-1 text-xs text-[#F5F1E8]/55">
              Used only for your local dashboard greeting
            </p>
            <input
              id="settings-name"
              type="text"
              maxLength={60}
              placeholder="e.g. Maya"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="mt-2 w-full min-h-[44px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3.5 py-2 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 focus:outline-none focus:ring-2 focus:ring-[#FF7A3D]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="liquid-btn min-h-[44px] rounded-full px-7 py-2 font-display text-sm font-extrabold"
          >
            Save Goal &amp; Profile
          </button>
        </div>
      </form>

      {/* Motion & Optional Modules */}
      <section className="liquid-glass rounded-[28px] p-6 sm:p-8 space-y-6">
        <h2 className="font-display text-2xl font-extrabold text-[#F5F1E8]">
          Motion &amp; Optional Modules
        </h2>

        <div>
          <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-[#F5F1E8]">
            Animation &amp; Reduced Motion
          </span>
          <p className="mt-1 text-xs text-[#F5F1E8]/60">
            Automatically respects your OS prefers-reduced-motion setting, or override below.
            Static mode disables scroll parallax, ambient morphing, and transitions.
          </p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Motion preference">
            {(
              [
                { value: 'system', label: 'Match System' },
                { value: 'reduce', label: 'Reduce Motion (Static)' },
                { value: 'allow', label: 'Allow Motion' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={settings.reducedMotionOverride === opt.value}
                onClick={() => updateSettings({ reducedMotionOverride: opt.value })}
                className={`min-h-[40px] rounded-full px-4 py-2 font-mono text-xs font-semibold transition-all ${
                  settings.reducedMotionOverride === opt.value
                    ? 'liquid-btn-violet'
                    : 'border border-white/16 bg-[#0B0A12]/65 text-[#F5F1E8]/80 hover:text-[#F5F1E8]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-5">
          <div>
            <p className="text-sm font-semibold text-[#F5F1E8]">Show Streaks on Dashboard</p>
            <p className="text-xs text-[#F5F1E8]/60">
              Keep streaks optional if you prefer zero streak pressure.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showQuestsAndStreaks}
            onClick={() =>
              updateSettings({ showQuestsAndStreaks: !settings.showQuestsAndStreaks })
            }
            className={`min-h-[38px] rounded-full px-5 py-1.5 font-mono text-xs font-bold uppercase transition-colors whitespace-nowrap ${
              settings.showQuestsAndStreaks
                ? 'bg-[#D8F078] text-[#0B0A12]'
                : 'border border-white/18 bg-[#0B0A12]/65 text-[#F5F1E8]/70'
            }`}
          >
            {settings.showQuestsAndStreaks ? 'Enabled' : 'Hidden'}
          </button>
        </div>
      </section>

      {/* Data Management & Demo Dataset */}
      <section className="liquid-glass rounded-[28px] p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#F5F1E8]">
            Local Data &amp; Demo Dataset
          </h2>
          <p className="mt-1 text-xs text-[#C8B6FF] font-mono tabular-nums">
            Currently stored in browser: {sessions.length} study{' '}
            {sessions.length === 1 ? 'session' : 'sessions'} · {journalEntries.length}{' '}
            journal {journalEntries.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={hasDemoData ? clearDemoDataset : loadDemoDataset}
            className="liquid-btn-violet inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 font-mono text-xs font-semibold"
          >
            <Database className="h-4 w-4" />
            <span>{hasDemoData ? 'Remove Demo Dataset' : 'Load Labelled Demo Dataset'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/18 px-5 py-2 font-mono text-xs font-semibold text-[#F5F1E8] hover:border-[#D8F078] hover:text-[#D8F078] transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/18 px-5 py-2 font-mono text-xs font-semibold text-[#F5F1E8] hover:border-[#D8F078] hover:text-[#D8F078] transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span>Import JSON Backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
            aria-label="Import StudySprint JSON backup"
          />

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#FF5470]/45 px-5 py-2 font-mono text-xs font-semibold text-[#FF5470] hover:bg-[#FF5470]/12 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear All Data</span>
          </button>
        </div>

        {importFeedback && (
          <p role="status" className="text-xs font-mono text-[#D8F078]">
            {importFeedback}
          </p>
        )}
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all local study data?"
        description="This will remove all saved study sessions, journal entries, and reset your weekly goal to defaults. Export a JSON backup first if you want to keep your records."
        confirmLabel="Clear Everything"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearAllData();
          setGoalInput('12');
          setNameInput('');
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
