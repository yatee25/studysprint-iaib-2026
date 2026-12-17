import React from 'react';
import { ArrowUpRight, Check, Flame, Trophy } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { formatMinutesVerbose } from '../utils/analytics';

interface StudyStreaksCardProps {
  compact?: boolean;
}

export function StudyStreaksCard({ compact = false }: StudyStreaksCardProps) {
  const { streakSummary, navigate } = useStudy();

  return (
    <section
      aria-label="Study Streaks and 7-Day Activity Calendar"
      data-testid="study-streaks-card"
      className="liquid-glass-coral h-full rounded-[28px] p-6 flex flex-col justify-between gap-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-[#FF7A3D]" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#FF7A3D]">
            Study Streaks
          </span>
        </div>
        {compact && (
          <button
            type="button"
            onClick={() => navigate('quests')}
            className="inline-flex items-center gap-1 font-mono text-xs text-[#D8F078] hover:text-[#F5F1E8] transition-colors whitespace-nowrap"
          >
            <span>Milestones &amp; XP</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Three Key Streak Metrics */}
      <div className="grid grid-cols-3 gap-3 border-b border-white/10 pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F5F1E8]/55">
            Current
          </p>
          <p
            data-testid="streak-current-value"
            className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-[#F5F1E8]"
          >
            {streakSummary.currentStreak}
            <span className="ml-0.5 font-mono text-xs font-normal text-[#FF7A3D]">d</span>
          </p>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F5F1E8]/55">
            Longest
          </p>
          <p
            data-testid="streak-longest-value"
            className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-[#D8F078]"
          >
            {streakSummary.longestStreak}
            <span className="ml-0.5 font-mono text-xs font-normal text-[#D8F078]/75">d</span>
          </p>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F5F1E8]/55">
            This Week
          </p>
          <p
            data-testid="streak-week-days-value"
            className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-[#C8B6FF]"
          >
            {streakSummary.studyDaysLast7}
            <span className="font-mono text-xs font-normal text-[#F5F1E8]/45">/7</span>
          </p>
        </div>
      </div>

      {/* 7-Day Activity Calendar */}
      <div>
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#F5F1E8]/55 mb-2.5">
          <span>7-Day Activity Calendar</span>
          <span className="tabular-nums text-[#F5F1E8]/70">
            {streakSummary.studyDaysCalendarWeek} study{' '}
            {streakSummary.studyDaysCalendarWeek === 1 ? 'day' : 'days'} since Mon
          </span>
        </div>

        <div
          data-testid="streak-7day-calendar"
          className="grid grid-cols-7 gap-1.5 sm:gap-2"
          role="list"
          aria-label="Last 7 calendar days study activity"
        >
          {streakSummary.sevenDayCalendar.map((day) => (
            <div
              key={day.date}
              role="listitem"
              data-studied={day.studied ? 'true' : 'false'}
              title={
                day.studied
                  ? `${day.date}: ${formatMinutesVerbose(day.minutes)} (${day.sessionCount} ${day.sessionCount === 1 ? 'session' : 'sessions'})`
                  : `${day.date}: Rest day`
              }
              className={`flex flex-col items-center justify-center rounded-2xl border py-2 px-1 text-center transition-colors ${
                day.studied
                  ? 'border-[#D8F078]/45 bg-[#D8F078]/14 text-[#F5F1E8]'
                  : day.isToday
                    ? 'border-[#FF7A3D]/45 bg-[#FF7A3D]/10 text-[#F5F1E8]'
                    : 'border-white/10 bg-[#0B0A12]/55 text-[#F5F1E8]/55'
              }`}
            >
              <span className="font-mono text-[10px] uppercase">{day.shortDay.slice(0, 2)}</span>
              <span
                className={`mt-1.5 flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold tabular-nums ${
                  day.studied
                    ? 'bg-[#D8F078] text-[#0B0A12]'
                    : day.isToday
                      ? 'border border-[#FF7A3D]/60 text-[#FF7A3D]'
                      : 'text-[#F5F1E8]/55'
                }`}
              >
                {day.studied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : day.dayNumber}
              </span>
              <span className="mt-1 font-mono text-[9px] tabular-nums opacity-75">
                {day.studied ? `${day.minutes}m` : day.isToday ? 'Today' : 'Rest'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Encouraging Non-Punishing Message + Milestone Strip */}
      <div className="space-y-3 pt-2 border-t border-white/10">
        <p
          data-testid="streak-encouragement"
          className="text-xs sm:text-sm leading-relaxed text-[#F5F1E8]/78"
        >
          {streakSummary.encouragementMessage}
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.1em]">
          <span className="inline-flex items-center gap-1 text-[#F5F1E8]/55">
            <Trophy className="h-3 w-3 text-[#D8F078]" />
            Milestones:
          </span>
          {streakSummary.milestones.map((m) => (
            <span
              key={m.id}
              className={m.unlocked ? 'text-[#D8F078] font-semibold' : 'text-[#F5F1E8]/40'}
            >
              {m.days}d (+{m.xpReward} XP)
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
