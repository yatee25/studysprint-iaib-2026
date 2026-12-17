import React, { useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BellOff,
  BookOpen,
  CheckCircle2,
  Coffee,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { SoundWaveIndicator } from '../components/SoundWaveIndicator';
import { AlarmSoundId, FocusTimerMode } from '../types/study';
import { ALARM_SOUND_OPTIONS } from '../utils/alarmAudio';
import {
  DEFAULT_FOCUS_SETTINGS,
  formatTimerClock,
  getModeLabel,
} from '../utils/focusTimer';

const MODES: Array<{ id: FocusTimerMode; label: string; accent: string }> = [
  { id: 'focus', label: 'Focus', accent: '#FF7A3D' },
  { id: 'shortBreak', label: 'Short Break', accent: '#C8B6FF' },
  { id: 'longBreak', label: 'Long Break', accent: '#D8F078' },
];

export function FocusSpacePage() {
  const {
    focusSettings,
    focusTimer,
    focusRemainingMs,
    focusProgressPercent,
    alarmSettings,
    activeAlarm,
    notificationPermission,
    knownSubjects,
    prefersReducedMotion,
    startFocus,
    pauseFocus,
    resumeFocus,
    resetFocus,
    switchFocusTimerMode,
    setFocusSubject,
    updateFocusSettings,
    updateAlarmSettings,
    previewAlarmSound,
    stopAlarm,
    toggleBrowserNotifications,
    dismissFocusCompletion,
    navigate,
  } = useStudy();

  const [focusDraft, setFocusDraft] = useState(String(focusSettings.focusMinutes));
  const [shortDraft, setShortDraft] = useState(String(focusSettings.shortBreakMinutes));
  const [longDraft, setLongDraft] = useState(String(focusSettings.longBreakMinutes));
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [subjectError, setSubjectError] = useState<string | null>(null);

  const activeAccent =
    focusTimer.mode === 'focus'
      ? '#FF7A3D'
      : focusTimer.mode === 'shortBreak'
        ? '#C8B6FF'
        : '#D8F078';

  const cycleSize = focusSettings.sessionsBeforeLongBreak;
  const completedInCycle = focusTimer.completedFocusCount % cycleSize;
  const displayCycleDots =
    focusTimer.completedFocusCount > 0 && completedInCycle === 0 ? cycleSize : completedInCycle;

  // SVG circular countdown geometry
  const ringSize = 276;
  const strokeWidth = 10;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (focusProgressPercent / 100) * circumference;

  const handleStart = () => {
    if (focusTimer.mode === 'focus' && !focusTimer.subject.trim()) {
      setSubjectError('Choose or enter a subject before starting your focus session.');
      return;
    }
    setSubjectError(null);
    startFocus();
  };

  const handleStartNextPhase = (nextMode: FocusTimerMode) => {
    setSubjectError(null);
    switchFocusTimerMode(nextMode);
    if (nextMode === 'focus' && !focusTimer.subject.trim()) {
      return;
    }
    // Let mode switch settle cleanly; user can immediately click Start or we trigger next tick
    window.setTimeout(() => {
      startFocus();
    }, 0);
  };

  const handleSaveDurations = (e: React.FormEvent) => {
    e.preventDefault();
    const f = Number(focusDraft);
    const s = Number(shortDraft);
    const l = Number(longDraft);

    if (!Number.isFinite(f) || f < 1 || f > 180) {
      setSettingsError('Focus duration must be between 1 and 180 minutes.');
      return;
    }
    if (!Number.isFinite(s) || s < 1 || s > 60) {
      setSettingsError('Short break must be between 1 and 60 minutes.');
      return;
    }
    if (!Number.isFinite(l) || l < 1 || l > 90) {
      setSettingsError('Long break must be between 1 and 90 minutes.');
      return;
    }

    setSettingsError(null);
    updateFocusSettings({
      focusMinutes: Math.round(f),
      shortBreakMinutes: Math.round(s),
      longBreakMinutes: Math.round(l),
    });
  };

  const handleRestoreDefaults = () => {
    setFocusDraft(String(DEFAULT_FOCUS_SETTINGS.focusMinutes));
    setShortDraft(String(DEFAULT_FOCUS_SETTINGS.shortBreakMinutes));
    setLongDraft(String(DEFAULT_FOCUS_SETTINGS.longBreakMinutes));
    setSettingsError(null);
    updateFocusSettings({ ...DEFAULT_FOCUS_SETTINGS });
  };

  const suggestedSubjects = Array.from(
    new Set([...knownSubjects, 'Physics', 'Calculus', 'Algorithms', 'Biology'])
  ).slice(0, 6);

  return (
    <div className="space-y-9">
      {/* Liquid Editorial Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end border-b border-white/10 pb-7">
        <div className="lg:col-span-8">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#FF7A3D] uppercase">
            Deep Work Chamber · Drift-Free Pomodoro Engine
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
            Focus Space
          </h1>
          <p className="mt-3 text-sm text-[#F5F1E8]/72 max-w-2xl leading-relaxed">
            Run timed study sprints with customisable breaks and a long break every{' '}
            {cycleSize} completed focus sessions. Completed focus sprints log automatically to
            your Study Journal and Study History—incomplete or reset sessions are never recorded.
          </p>
        </div>

        <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2.5">
          <button
            type="button"
            onClick={() => navigate('journal')}
            className="liquid-glass inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 font-mono text-xs text-[#F5F1E8]/85 hover:border-[#C8B6FF]/60 hover:text-[#F5F1E8] transition-colors whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#C8B6FF]" />
            <span>Study Journal</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="liquid-glass inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 font-mono text-xs text-[#F5F1E8]/85 hover:border-[#FF7A3D]/60 hover:text-[#FF7A3D] transition-colors whitespace-nowrap"
          >
            <span>Overview</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Prominent Animated Completion Notification Banner */}
      {focusTimer.lastCompleted && (
        <section
          role="status"
          aria-live="assertive"
          data-testid="focus-completion-banner"
          className={`animate-alarm-banner rounded-[28px] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border ${
            focusTimer.lastCompleted.mode === 'focus'
              ? 'liquid-glass-lime border-[#D8F078]/45'
              : 'liquid-glass-strong border-[#C8B6FF]/45'
          }`}
        >
          <div className="flex items-start gap-3.5">
            <span
              className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
                focusTimer.lastCompleted.mode === 'focus'
                  ? 'border-[#D8F078]/45 bg-[#D8F078]/15 text-[#D8F078]'
                  : 'border-[#C8B6FF]/45 bg-[#8B5CF6]/20 text-[#C8B6FF]'
              }`}
            >
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <p
                  className={`font-mono text-[11px] uppercase tracking-[0.14em] font-semibold ${
                    focusTimer.lastCompleted.mode === 'focus'
                      ? 'text-[#D8F078]'
                      : 'text-[#C8B6FF]'
                  }`}
                >
                  {focusTimer.lastCompleted.mode === 'focus'
                    ? `Logged ${focusTimer.lastCompleted.durationMinutes}m · ${focusTimer.lastCompleted.subject}`
                    : `${getModeLabel(focusTimer.lastCompleted.mode)} Complete`}
                </p>
                {activeAlarm.isRinging && (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#FF7A3D]/40 bg-[#FF7A3D]/12 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#FF7A3D]">
                    <SoundWaveIndicator active color="#FF7A3D" compact />
                    <span>
                      {activeAlarm.repeating ? 'Alarm Repeating' : 'Alarm Ringing'}
                    </span>
                  </span>
                )}
              </div>

              <h2
                data-testid="focus-completion-headline"
                className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-[#F5F1E8]"
              >
                {focusTimer.lastCompleted.mode === 'focus'
                  ? 'Focus session complete!'
                  : 'Break finished!'}
              </h2>

              <p className="mt-1 text-xs sm:text-sm text-[#F5F1E8]/78">
                {focusTimer.lastCompleted.mode === 'focus'
                  ? focusTimer.lastCompleted.recommendedNextMode === 'longBreak'
                    ? `You finished ${cycleSize} focus sessions in a row! Take a ${focusSettings.longBreakMinutes}-minute long break.`
                    : `Take a ${focusSettings.shortBreakMinutes}-minute short break or start another focus sprint.`
                  : `Your timer is ready for another ${focusSettings.focusMinutes}-minute focus block.`}
              </p>

              {activeAlarm.audioBlocked && (
                <p className="mt-1.5 font-mono text-[11px] text-[#FF7A3D]">
                  Browser muted auto-played audio before interaction — click any control to enable sound.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {activeAlarm.isRinging && (
              <button
                type="button"
                data-testid="stop-alarm-btn"
                onClick={stopAlarm}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#FF5470]/60 bg-[#FF5470]/20 px-4 py-2 font-mono text-xs font-bold text-[#F5F1E8] hover:bg-[#FF5470]/35 transition-colors whitespace-nowrap"
              >
                <VolumeX className="h-3.5 w-3.5 text-[#FF5470]" />
                <span>Stop Alarm</span>
              </button>
            )}

            {focusTimer.lastCompleted.mode === 'focus' ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    handleStartNextPhase(focusTimer.lastCompleted!.recommendedNextMode)
                  }
                  className="liquid-btn inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 font-display text-xs font-extrabold whitespace-nowrap"
                >
                  <Coffee className="h-3.5 w-3.5" />
                  <span>
                    Start{' '}
                    {focusTimer.lastCompleted.recommendedNextMode === 'longBreak'
                      ? `Long Break (${focusSettings.longBreakMinutes}m)`
                      : `Short Break (${focusSettings.shortBreakMinutes}m)`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartNextPhase('focus')}
                  className="liquid-glass inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 font-mono text-xs text-[#F5F1E8] hover:border-[#FF7A3D]/60 whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5 text-[#FF7A3D]" />
                  <span>Another Focus</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleStartNextPhase('focus')}
                className="liquid-btn inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 font-display text-xs font-extrabold whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Start Focus Session</span>
              </button>
            )}
            <button
              type="button"
              onClick={dismissFocusCompletion}
              className="px-3 py-2 font-mono text-xs text-[#F5F1E8]/60 hover:text-[#F5F1E8]"
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      {/* Main 7/5 Asymmetric Focus Chamber */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left: Circular Animated Timer Console */}
        <section
          aria-label="Pomodoro Focus Timer"
          data-testid="focus-timer-main"
          className="lg:col-span-7 liquid-glass-strong rounded-[32px] p-6 sm:p-8 lg:p-10 relative overflow-hidden"
        >
          {/* Ambient radial hue linked to active mode */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 right-0 h-72 w-72 rounded-full opacity-20 blur-3xl transition-colors duration-500"
            style={{
              background: `radial-gradient(circle, ${activeAccent} 0%, rgba(11,10,18,0) 72%)`,
            }}
          />

          {/* Mode Selector Tabs */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Timer mode"
              className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-[#0B0A12]/70 p-1"
            >
              {MODES.map((m) => {
                const active = focusTimer.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSubjectError(null);
                      switchFocusTimerMode(m.id);
                    }}
                    className={`min-h-[36px] rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'text-[#0B0A12] shadow-md'
                        : 'text-[#F5F1E8]/72 hover:text-[#F5F1E8]'
                    }`}
                    style={active ? { backgroundColor: m.accent } : undefined}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* 4-Session Cycle Tracker */}
            <div className="flex items-center gap-2 font-mono text-xs text-[#F5F1E8]/70">
              <span>Cycle</span>
              <div className="flex items-center gap-1.5" aria-label={`${displayCycleDots} of ${cycleSize} focus sessions completed in cycle`}>
                {Array.from({ length: cycleSize }).map((_, idx) => (
                  <span
                    key={idx}
                    className="h-2.5 w-2.5 rounded-full border transition-colors"
                    style={{
                      backgroundColor: idx < displayCycleDots ? '#D8F078' : 'transparent',
                      borderColor: idx < displayCycleDots ? '#D8F078' : 'rgba(255,255,255,0.25)',
                    }}
                  />
                ))}
              </div>
              <span className="tabular-nums text-[#D8F078]">
                {focusTimer.completedFocusCount} done
              </span>
            </div>
          </div>

          {/* Circular Animated Countdown */}
          <div className="relative z-10 mt-8 flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center" style={{ width: ringSize, height: ringSize }}>
              <svg
                width={ringSize}
                height={ringSize}
                viewBox={`0 0 ${ringSize} ${ringSize}`}
                className="-rotate-90"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="focusRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={activeAccent} />
                    <stop offset="55%" stopColor="#FF5470" />
                    <stop offset="100%" stopColor="#C8B6FF" />
                  </linearGradient>
                </defs>
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.09)"
                  strokeWidth={strokeWidth}
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke="url(#focusRingGrad)"
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{
                    transition: prefersReducedMotion ? 'none' : 'stroke-dashoffset 0.35s linear',
                  }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                <span
                  data-testid="focus-timer-mode"
                  className="font-mono text-[11px] uppercase tracking-[0.16em] font-semibold"
                  style={{ color: activeAccent }}
                >
                  {getModeLabel(focusTimer.mode)}
                </span>
                <p
                  data-testid="focus-timer-clock"
                  className="mt-2 font-mono text-6xl sm:text-[4.25rem] font-bold tracking-tight tabular-nums text-[#F5F1E8] leading-none"
                >
                  {formatTimerClock(focusRemainingMs)}
                </p>
                <p className="mt-3 font-mono text-xs text-[#F5F1E8]/62 truncate max-w-[190px]">
                  {focusTimer.mode === 'focus'
                    ? focusTimer.subject.trim() || 'Select a subject below'
                    : focusTimer.status === 'running'
                      ? 'Rest & recharge'
                      : 'Ready when you are'}
                </p>
                <span className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F5F1E8]/45">
                  {focusTimer.status === 'running'
                    ? 'Running'
                    : focusTimer.status === 'paused'
                      ? 'Paused'
                      : focusTimer.status === 'completed'
                        ? 'Finished'
                        : 'Ready'}
                </span>
              </div>
            </div>

            {/* Primary Controls: Start / Pause / Resume / Reset */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {focusTimer.status === 'running' ? (
                <button
                  type="button"
                  onClick={pauseFocus}
                  className="liquid-btn-violet inline-flex min-h-[48px] items-center gap-2 rounded-full px-7 py-3 font-display text-sm font-extrabold whitespace-nowrap"
                >
                  <Pause className="h-4 w-4" />
                  <span>Pause</span>
                </button>
              ) : focusTimer.status === 'paused' ? (
                <button
                  type="button"
                  onClick={resumeFocus}
                  className="liquid-btn inline-flex min-h-[48px] items-center gap-2 rounded-full px-7 py-3 font-display text-sm font-extrabold whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStart}
                  className="liquid-btn inline-flex min-h-[48px] items-center gap-2 rounded-full px-8 py-3 font-display text-sm font-extrabold whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    Start {focusTimer.mode === 'focus' ? 'Focus' : getModeLabel(focusTimer.mode)}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSubjectError(null);
                  resetFocus();
                }}
                className="liquid-glass inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 py-3 font-mono text-xs font-semibold text-[#F5F1E8]/85 hover:border-[#FF5470]/60 hover:text-[#FF5470] transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset</span>
              </button>
            </div>

            <p className="mt-4 text-center font-mono text-[11px] text-[#F5F1E8]/50">
              Time-based countdown stays accurate across tabs and page refreshes. Resetting never
              logs an incomplete session.
            </p>
          </div>
        </section>

        {/* Right: Subject Selection + Duration Customisation */}
        <div className="lg:col-span-5 space-y-6">
          {/* Subject Picker */}
          <section
            aria-label="Focus Subject Selection"
            className="liquid-glass rounded-[28px] p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <Timer className="h-4 w-4 text-[#FF7A3D]" />
              <h2 className="font-display text-lg font-extrabold text-[#F5F1E8]">
                Study Subject
              </h2>
            </div>

            <div>
              <label
                htmlFor="focus-subject-input"
                className="block font-mono text-[11px] uppercase tracking-[0.12em] text-[#F5F1E8]/75"
              >
                Subject to Log Upon Completion
              </label>
              <input
                id="focus-subject-input"
                type="text"
                value={focusTimer.subject}
                disabled={focusTimer.status === 'running'}
                onChange={(e) => {
                  setFocusSubject(e.target.value);
                  if (subjectError) setSubjectError(null);
                }}
                placeholder="e.g. Physics, Linear Algebra, Biology"
                className={`mt-2 block w-full min-h-[44px] rounded-xl border bg-[#0B0A12]/75 px-3.5 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/35 focus:outline-none focus:ring-2 focus:ring-[#FF7A3D] disabled:opacity-60 ${
                  subjectError ? 'border-[#FF5470]' : 'border-white/16'
                }`}
              />
              {subjectError && (
                <p role="alert" className="mt-1.5 font-mono text-xs text-[#FF5470]">
                  {subjectError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {suggestedSubjects.map((subj) => {
                const selected = focusTimer.subject.trim().toLowerCase() === subj.toLowerCase();
                return (
                  <button
                    key={subj}
                    type="button"
                    disabled={focusTimer.status === 'running'}
                    onClick={() => {
                      setFocusSubject(subj);
                      setSubjectError(null);
                    }}
                    className={`min-h-[32px] rounded-full px-3 py-1 font-mono text-xs transition-all disabled:opacity-50 ${
                      selected
                        ? 'liquid-btn font-bold'
                        : 'border border-white/14 bg-[#0B0A12]/65 text-[#F5F1E8]/78 hover:border-[#C8B6FF]/60 hover:text-[#F5F1E8]'
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Customisable Durations */}
          <section
            aria-label="Timer Duration Settings"
            className="liquid-glass rounded-[28px] p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <SlidersHorizontal className="h-4 w-4 text-[#C8B6FF]" />
                <h2 className="font-display text-lg font-extrabold text-[#F5F1E8]">
                  Timer Durations
                </h2>
              </div>
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="font-mono text-[11px] text-[#C8B6FF] hover:underline"
              >
                Defaults (25/5/15)
              </button>
            </div>

            <form onSubmit={handleSaveDurations} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="focus-minutes-input"
                    className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#FF7A3D]"
                  >
                    Focus (m)
                  </label>
                  <input
                    id="focus-minutes-input"
                    type="number"
                    min={1}
                    max={180}
                    value={focusDraft}
                    onChange={(e) => setFocusDraft(e.target.value)}
                    className="mt-1.5 w-full min-h-[42px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3 py-2 font-mono text-sm tabular-nums text-[#F5F1E8] focus:outline-none focus:ring-2 focus:ring-[#FF7A3D]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="short-break-input"
                    className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#C8B6FF]"
                  >
                    Short (m)
                  </label>
                  <input
                    id="short-break-input"
                    type="number"
                    min={1}
                    max={60}
                    value={shortDraft}
                    onChange={(e) => setShortDraft(e.target.value)}
                    className="mt-1.5 w-full min-h-[42px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3 py-2 font-mono text-sm tabular-nums text-[#F5F1E8] focus:outline-none focus:ring-2 focus:ring-[#C8B6FF]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="long-break-input"
                    className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#D8F078]"
                  >
                    Long (m)
                  </label>
                  <input
                    id="long-break-input"
                    type="number"
                    min={1}
                    max={90}
                    value={longDraft}
                    onChange={(e) => setLongDraft(e.target.value)}
                    className="mt-1.5 w-full min-h-[42px] rounded-xl border border-white/16 bg-[#0B0A12]/75 px-3 py-2 font-mono text-sm tabular-nums text-[#F5F1E8] focus:outline-none focus:ring-2 focus:ring-[#D8F078]"
                  />
                </div>
              </div>

              {settingsError && (
                <p role="alert" className="font-mono text-xs text-[#FF5470]">
                  {settingsError}
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="font-mono text-[11px] text-[#F5F1E8]/55">
                  Long break after {cycleSize} focus sessions
                </span>
                <button
                  type="submit"
                  className="liquid-btn-violet min-h-[38px] rounded-full px-4 py-1.5 font-mono text-xs font-semibold whitespace-nowrap"
                >
                  Save Durations
                </button>
              </div>
            </form>

            <div className="border-t border-white/10 pt-3.5 flex items-start gap-2 text-xs text-[#F5F1E8]/68">
              <Sparkles className="h-3.5 w-3.5 text-[#D8F078] shrink-0 mt-0.5" />
              <span>
                Each finished focus sprint logs one deduplicated entry in Study History and Study
                Journal with your chosen subject and actual duration.
              </span>
            </div>
          </section>

          {/* Audible Alarm & Browser Notification Controls */}
          <section
            aria-label="Alarm and Notification Controls"
            data-testid="focus-alarm-controls"
            className="liquid-glass rounded-[28px] p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {alarmSettings.enabled ? (
                  <Volume2 className="h-4 w-4 text-[#D8F078]" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#F5F1E8]/45" />
                )}
                <h2 className="font-display text-lg font-extrabold text-[#F5F1E8]">
                  Alarm &amp; Sound
                </h2>
                <SoundWaveIndicator active={activeAlarm.isRinging} color="#D8F078" compact />
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={alarmSettings.enabled}
                aria-label="Toggle alarm sound"
                data-testid="alarm-sound-toggle"
                onClick={() => updateAlarmSettings({ enabled: !alarmSettings.enabled })}
                className={`inline-flex min-h-[34px] items-center gap-2 rounded-full border px-3.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                  alarmSettings.enabled
                    ? 'border-[#D8F078]/50 bg-[#D8F078]/15 text-[#D8F078]'
                    : 'border-white/15 bg-[#0B0A12]/70 text-[#F5F1E8]/55'
                }`}
              >
                <span>{alarmSettings.enabled ? 'Sound On' : 'Muted'}</span>
              </button>
            </div>

            {/* Volume Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em]">
                <label htmlFor="alarm-volume-slider" className="text-[#F5F1E8]/72">
                  Alarm Volume
                </label>
                <span
                  data-testid="alarm-volume-value"
                  className="tabular-nums text-[#C8B6FF] font-semibold"
                >
                  {Math.round(alarmSettings.volume * 100)}%
                </span>
              </div>
              <input
                id="alarm-volume-slider"
                data-testid="alarm-volume-slider"
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(alarmSettings.volume * 100)}
                onChange={(e) =>
                  updateAlarmSettings({ volume: Number(e.target.value) / 100 })
                }
                aria-label="Alarm volume percentage"
                className="w-full accent-[#FF7A3D] cursor-pointer"
              />
            </div>

            {/* Distinct Focus & Break Alarm Sound Pickers with Preview */}
            <div className="space-y-3">
              <div className="min-w-0">
                <label
                  htmlFor="alarm-focus-sound-select"
                  className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#FF7A3D]"
                >
                  Focus Complete Sound
                </label>
                <div className="mt-1.5 flex min-w-0 items-center gap-2">
                  <select
                    id="alarm-focus-sound-select"
                    data-testid="alarm-focus-sound-select"
                    value={alarmSettings.focusSound}
                    onChange={(e) =>
                      updateAlarmSettings({ focusSound: e.target.value as AlarmSoundId })
                    }
                    className="min-w-0 flex-1 w-full min-h-[40px] rounded-xl border border-white/16 bg-[#0B0A12]/80 px-3 py-2 text-xs text-[#F5F1E8] truncate focus:outline-none focus:ring-2 focus:ring-[#FF7A3D]"
                  >
                    {ALARM_SOUND_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-testid="preview-focus-sound-btn"
                    onClick={() => void previewAlarmSound(alarmSettings.focusSound, 'focus')}
                    aria-label="Preview focus complete sound"
                    className="shrink-0 min-h-[40px] rounded-xl border border-[#FF7A3D]/40 bg-[#FF7A3D]/12 px-3 py-2 font-mono text-xs font-semibold text-[#FF7A3D] hover:bg-[#FF7A3D]/22 transition-colors whitespace-nowrap"
                  >
                    Preview
                  </button>
                </div>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="alarm-break-sound-select"
                  className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#C8B6FF]"
                >
                  Break Finished Sound
                </label>
                <div className="mt-1.5 flex min-w-0 items-center gap-2">
                  <select
                    id="alarm-break-sound-select"
                    data-testid="alarm-break-sound-select"
                    value={alarmSettings.breakSound}
                    onChange={(e) =>
                      updateAlarmSettings({ breakSound: e.target.value as AlarmSoundId })
                    }
                    className="min-w-0 flex-1 w-full min-h-[40px] rounded-xl border border-white/16 bg-[#0B0A12]/80 px-3 py-2 text-xs text-[#F5F1E8] truncate focus:outline-none focus:ring-2 focus:ring-[#C8B6FF]"
                  >
                    {ALARM_SOUND_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-testid="preview-break-sound-btn"
                    onClick={() => void previewAlarmSound(alarmSettings.breakSound, 'break')}
                    aria-label="Preview break finished sound"
                    className="shrink-0 min-h-[40px] rounded-xl border border-[#C8B6FF]/40 bg-[#C8B6FF]/12 px-3 py-2 font-mono text-xs font-semibold text-[#C8B6FF] hover:bg-[#C8B6FF]/22 transition-colors whitespace-nowrap"
                  >
                    Preview
                  </button>
                </div>
              </div>
            </div>

            {/* Repeat Alarm & Browser Notifications Toggles */}
            <div className="space-y-2.5 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F1E8]">
                    <Repeat className="h-3.5 w-3.5 text-[#FF7A3D]" />
                    <span>Repeat until stopped</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#F5F1E8]/58">
                    Replays the chime gently until you acknowledge it.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={alarmSettings.repeatUntilStopped}
                  aria-label="Repeat alarm until stopped"
                  data-testid="alarm-repeat-toggle"
                  onClick={() =>
                    updateAlarmSettings({
                      repeatUntilStopped: !alarmSettings.repeatUntilStopped,
                    })
                  }
                  className={`min-h-[34px] shrink-0 rounded-full border px-3.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                    alarmSettings.repeatUntilStopped
                      ? 'border-[#FF7A3D]/55 bg-[#FF7A3D]/18 text-[#FF7A3D]'
                      : 'border-white/15 bg-[#0B0A12]/70 text-[#F5F1E8]/55'
                  }`}
                >
                  {alarmSettings.repeatUntilStopped ? 'On' : 'Off'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F1E8]">
                    {alarmSettings.browserNotificationsEnabled &&
                    notificationPermission === 'granted' ? (
                      <Bell className="h-3.5 w-3.5 text-[#D8F078]" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5 text-[#C8B6FF]/70" />
                    )}
                    <span>Browser notifications</span>
                  </p>
                  <p
                    data-testid="notification-permission-status"
                    className="mt-0.5 text-[11px] text-[#F5F1E8]/58"
                  >
                    {notificationPermission === 'unsupported'
                      ? 'Not supported in this browser.'
                      : notificationPermission === 'denied'
                        ? 'Blocked in browser site settings.'
                        : alarmSettings.browserNotificationsEnabled &&
                            notificationPermission === 'granted'
                          ? 'Active when a timer completes in this browser.'
                          : 'Opt in to show desktop alerts when a phase finishes.'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={
                    alarmSettings.browserNotificationsEnabled &&
                    notificationPermission === 'granted'
                  }
                  aria-label="Enable browser notifications"
                  data-testid="alarm-notifications-toggle"
                  onClick={() =>
                    void toggleBrowserNotifications(
                      !(
                        alarmSettings.browserNotificationsEnabled &&
                        notificationPermission === 'granted'
                      )
                    )
                  }
                  className={`min-h-[34px] shrink-0 rounded-full border px-3.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                    alarmSettings.browserNotificationsEnabled &&
                    notificationPermission === 'granted'
                      ? 'border-[#D8F078]/50 bg-[#D8F078]/15 text-[#D8F078]'
                      : 'border-white/15 bg-[#0B0A12]/70 text-[#F5F1E8]/60 hover:border-[#C8B6FF]/50'
                  }`}
                >
                  {notificationPermission === 'denied'
                    ? 'Blocked'
                    : alarmSettings.browserNotificationsEnabled &&
                        notificationPermission === 'granted'
                      ? 'Enabled'
                      : 'Off'}
                </button>
              </div>
            </div>

            {activeAlarm.isRinging && (
              <button
                type="button"
                data-testid="controls-stop-alarm-btn"
                onClick={stopAlarm}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-full border border-[#FF5470]/60 bg-[#FF5470]/20 px-4 py-2 font-mono text-xs font-bold text-[#F5F1E8] hover:bg-[#FF5470]/32 transition-colors"
              >
                <VolumeX className="h-4 w-4 text-[#FF5470]" />
                <span>Stop Active Alarm</span>
              </button>
            )}

            <p className="font-mono text-[10px] leading-relaxed text-[#F5F1E8]/48 border-t border-white/10 pt-3">
              Alarms and browser alerts work while StudySprint stays open in a browser tab (they
              will not ring if the browser is completely closed).
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
