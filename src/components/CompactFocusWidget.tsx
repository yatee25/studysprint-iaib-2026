import React, { useState } from 'react';
import { ArrowUpRight, Pause, Play, RotateCcw, Timer, Volume2, VolumeX } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { SoundWaveIndicator } from './SoundWaveIndicator';
import { formatTimerClock, getModeLabel } from '../utils/focusTimer';

export function CompactFocusWidget() {
  const {
    focusSettings,
    focusTimer,
    focusRemainingMs,
    focusProgressPercent,
    alarmSettings,
    activeAlarm,
    knownSubjects,
    prefersReducedMotion,
    startFocus,
    pauseFocus,
    resumeFocus,
    resetFocus,
    stopAlarm,
    setFocusSubject,
    navigate,
  } = useStudy();

  const [inlineError, setInlineError] = useState<string | null>(null);

  const activeAccent =
    focusTimer.mode === 'focus'
      ? '#FF7A3D'
      : focusTimer.mode === 'shortBreak'
        ? '#C8B6FF'
        : '#D8F078';

  const size = 84;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (focusProgressPercent / 100) * circumference;

  const handleStart = () => {
    if (focusTimer.mode === 'focus' && !focusTimer.subject.trim()) {
      setInlineError('Pick a subject first');
      return;
    }
    setInlineError(null);
    startFocus();
  };

  return (
    <section
      aria-label="Compact Focus Timer"
      data-testid="dashboard-focus-widget"
      className="liquid-glass h-full rounded-[28px] p-6 flex flex-col justify-between gap-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-[#FF7A3D]" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#F5F1E8]/70">
            Focus Timer
          </span>
          {activeAlarm.isRinging ? (
            <SoundWaveIndicator active color="#D8F078" compact />
          ) : alarmSettings.enabled ? (
            <Volume2 className="h-3.5 w-3.5 text-[#D8F078]/70" aria-label="Alarm sound on" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-[#F5F1E8]/35" aria-label="Alarm muted" />
          )}
        </div>
        <button
          type="button"
          onClick={() => navigate('focus')}
          className="inline-flex items-center gap-1 font-mono text-xs text-[#C8B6FF] hover:text-[#F5F1E8] transition-colors whitespace-nowrap"
        >
          <span>Focus Space</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {(activeAlarm.isRinging || focusTimer.lastCompleted) && (
        <div
          data-testid="widget-alarm-banner"
          className="flex items-center justify-between gap-2 rounded-2xl border border-[#D8F078]/35 bg-[#D8F078]/10 px-3.5 py-2"
        >
          <span className="font-mono text-xs font-semibold text-[#D8F078] truncate">
            {focusTimer.lastCompleted?.mode === 'focus'
              ? 'Focus session complete!'
              : 'Break finished!'}
          </span>
          {activeAlarm.isRinging && (
            <button
              type="button"
              data-testid="widget-stop-alarm-btn"
              onClick={stopAlarm}
              className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-full border border-[#FF5470]/60 bg-[#FF5470]/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#F5F1E8] hover:bg-[#FF5470]/35"
            >
              <VolumeX className="h-3 w-3 text-[#FF5470]" />
              <span>Stop</span>
            </button>
          )}
        </div>
      )}

      <div className="flex items-center gap-5">
        {/* Mini Circular Animated Countdown */}
        <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={activeAccent}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{
                transition: prefersReducedMotion ? 'none' : 'stroke-dashoffset 0.35s linear',
              }}
            />
          </svg>
          <span
            data-testid="widget-focus-clock"
            className="absolute font-mono text-sm font-bold tabular-nums text-[#F5F1E8]"
          >
            {formatTimerClock(focusRemainingMs)}
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
            <span style={{ color: activeAccent }} className="font-semibold">
              {getModeLabel(focusTimer.mode)}
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span className="text-[#F5F1E8]/55 tabular-nums">
              {focusTimer.completedFocusCount} sprints
            </span>
          </div>

          <input
            aria-label="Focus timer subject"
            type="text"
            list="dashboard-focus-subjects"
            disabled={focusTimer.status === 'running'}
            value={focusTimer.subject}
            onChange={(e) => {
              setFocusSubject(e.target.value);
              if (inlineError) setInlineError(null);
            }}
            placeholder="Select subject..."
            className="w-full min-h-[36px] rounded-xl border border-white/14 bg-[#0B0A12]/70 px-3 py-1.5 text-xs text-[#F5F1E8] placeholder:text-[#F5F1E8]/40 focus:outline-none focus:ring-2 focus:ring-[#FF7A3D] disabled:opacity-60"
          />
          <datalist id="dashboard-focus-subjects">
            {knownSubjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          {inlineError && (
            <p role="alert" className="font-mono text-[11px] text-[#FF5470]">
              {inlineError}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
        <div className="flex items-center gap-2">
          {focusTimer.status === 'running' ? (
            <button
              type="button"
              onClick={pauseFocus}
              className="liquid-btn-violet inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 font-mono text-xs font-semibold whitespace-nowrap"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Pause</span>
            </button>
          ) : focusTimer.status === 'paused' ? (
            <button
              type="button"
              onClick={resumeFocus}
              className="liquid-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 font-display text-xs font-extrabold whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStart}
              className="liquid-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 font-display text-xs font-extrabold whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Start</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setInlineError(null);
              resetFocus();
            }}
            aria-label="Reset focus timer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/14 px-3.5 py-1.5 font-mono text-xs text-[#F5F1E8]/75 hover:border-[#FF5470]/60 hover:text-[#FF5470] transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <span className="font-mono text-[11px] text-[#F5F1E8]/48 tabular-nums">
          {focusTimer.status === 'running'
            ? 'Live'
            : focusTimer.status === 'paused'
              ? 'Paused'
              : `${focusSettings.focusMinutes}/${focusSettings.shortBreakMinutes}/${focusSettings.longBreakMinutes}`}
        </span>
      </div>
    </section>
  );
}
