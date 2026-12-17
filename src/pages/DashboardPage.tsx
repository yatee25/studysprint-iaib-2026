import React, { useState } from 'react';
import {
  ArrowUpRight,
  Database,
  Flame,
  Plus,
  Target,
  TrendingDown,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStudy } from '../context/StudyContext';
import { LiquidProgressRing, LiquidSculpture } from '../components/LiquidSculpture';
import { ParallaxFloat, ViewportReveal } from '../components/ScrollReveal';
import { SmartInsightsPanel } from '../components/SmartInsightsPanel';
import { CompactFocusWidget } from '../components/CompactFocusWidget';
import { StudyStreaksCard } from '../components/StudyStreaksCard';
import { formatDisplayDate, formatEditorialDate } from '../utils/dates';
import { formatHours, formatMinutesVerbose } from '../utils/analytics';
import { validateWeeklyGoal } from '../utils/validation';

// Liquid Motion spectrum: Electric Violet, Hot Coral, Liquid Orange, Iridescent Lavender, Acid Lime
const SUBJECT_DATA_COLORS = ['#C8B6FF', '#FF5470', '#FF7A3D', '#8B5CF6', '#D8F078', '#A78BFA'];

const LIQUID_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(15, 13, 28, 0.94)',
  border: '1px solid rgba(200, 182, 255, 0.28)',
  borderRadius: '14px',
  color: '#F5F1E8',
  fontSize: '12px',
  fontFamily: 'JetBrains Mono',
  boxShadow: '0 14px 36px rgba(5, 4, 12, 0.55)',
};

export function DashboardPage() {
  const {
    todayStr,
    sessions,
    sortedSessions,
    settings,
    weeklyGoal,
    subjectSummaries,
    weakestSubject,
    dailyActivity7d,
    consistency,
    smartAlerts,
    gamification,
    prefersReducedMotion,
    navigate,
    updateSettings,
    loadDemoDataset,
  } = useStudy();

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(settings.weeklyGoalHours));
  const [goalError, setGoalError] = useState<string | null>(null);

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateWeeklyGoal(goalDraft);
    if (!res.valid || res.value === undefined) {
      setGoalError(res.error ?? 'Enter a valid weekly target.');
      return;
    }
    setGoalError(null);
    updateSettings({ weeklyGoalHours: res.value });
    setEditingGoal(false);
  };

  const recentSessions = sortedSessions.slice(0, 5);
  const greetingName = settings.studentName ? `, ${settings.studentName}` : '';

  return (
    <div className="space-y-10">
      {/* 01 / SPACIOUS FLOATING LIQUID WELCOME STAGE */}
      <section
        aria-label="Workspace Welcome and Weekly Target"
        className="liquid-glass-strong rounded-[32px] p-6 sm:p-9 lg:p-10 relative overflow-hidden"
      >
        {/* Subtle internal liquid iridescence */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(255,84,112,0.7) 0%, rgba(139,92,246,0.45) 55%, rgba(11,10,18,0) 76%)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tracking-[0.14em] text-[#C8B6FF] uppercase">
              <span className="text-[#FF7A3D]">Overview Observatory</span>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span className="text-[#F5F1E8]/65">{formatEditorialDate(todayStr)}</span>
            </div>

            <h1 className="mt-4 font-display text-[clamp(2.25rem,4.6vw,4.1rem)] font-extrabold leading-[0.95] tracking-[-0.03em] text-[#F5F1E8]">
              Flow into your week{greetingName}.
            </h1>

            <p className="mt-4 max-w-xl text-sm sm:text-base text-[#F5F1E8]/75 leading-relaxed">
              {sessions.length === 0
                ? 'Start your local study ledger by recording a single session. Your 7-day cadence, weakest subject, and smart alerts activate automatically.'
                : weeklyGoal.achieved
                  ? `You cleared your ${formatHours(weeklyGoal.targetHours)} rolling 7-day target with ${formatHours(weeklyGoal.completedHours)} logged across ${consistency.activeDays} active days.`
                  : `You have logged ${formatHours(weeklyGoal.completedHours)} of your ${formatHours(weeklyGoal.targetHours)} rolling 7-day target (${formatHours(weeklyGoal.remainingHours)} remaining).`}
            </p>

            {/* Primary Liquid Action + Inline Goal Editor */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('log')}
                className="liquid-btn inline-flex min-h-[48px] items-center gap-2.5 rounded-full px-6 py-3 font-display text-sm font-extrabold tracking-wide whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Log a Session</span>
              </button>

              {!editingGoal ? (
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(settings.weeklyGoalHours));
                    setGoalError(null);
                    setEditingGoal(true);
                  }}
                  className="liquid-glass inline-flex min-h-[48px] items-center gap-2.5 rounded-full px-5 py-3 font-mono text-xs font-medium text-[#F5F1E8] hover:border-[#D8F078]/60 hover:text-[#D8F078] transition-colors whitespace-nowrap shrink-0"
                >
                  <Target className="h-4 w-4 text-[#D8F078]" />
                  <span className="tabular-nums">
                    Weekly Goal: {formatHours(settings.weeklyGoalHours)}
                  </span>
                </button>
              ) : (
                <form
                  onSubmit={handleSaveGoal}
                  className="flex flex-wrap items-center gap-2 rounded-full border border-[#D8F078]/45 bg-[#121022]/90 p-1.5 pl-4"
                >
                  <label htmlFor="quick-goal-input" className="font-mono text-xs text-[#F5F1E8]/80">
                    Goal (hrs):
                  </label>
                  <input
                    id="quick-goal-input"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="100"
                    value={goalDraft}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    className="w-20 rounded-full border border-white/15 bg-[#0B0A12] px-3 py-1 font-mono text-sm tabular-nums text-[#F5F1E8]"
                  />
                  <button
                    type="submit"
                    className="min-h-[34px] rounded-full bg-[#D8F078] px-4 py-1 font-mono text-xs font-bold text-[#0B0A12] uppercase whitespace-nowrap"
                  >
                    Update
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGoal(false);
                      setGoalError(null);
                    }}
                    className="min-h-[34px] px-2.5 py-1 font-mono text-xs text-[#F5F1E8]/65 hover:text-[#F5F1E8]"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>
            {goalError && (
              <p role="alert" className="mt-2 font-mono text-xs font-medium text-[#FF5470]">
                {goalError}
              </p>
            )}
          </div>

          {/* Glossy Iridescent 3D Liquid Sculpture */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center">
            <LiquidSculpture
              variant="dashboard"
              percent={weeklyGoal.percent}
              activeDays={consistency.activeDays}
              sessionCount={sessions.length}
              reducedMotion={prefersReducedMotion}
            />
          </div>
        </div>

        {/* Fluid Acid Lime & Violet Weekly Goal Track */}
        <div className="relative z-10 mt-8 pt-6 border-t border-white/10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#F5F1E8]/70">
              Rolling 7-Day Goal Track{' '}
              <span className="text-[#F5F1E8]/45 normal-case tracking-normal">
                (today + preceding 6 calendar days)
              </span>
            </span>
            <span className="font-mono text-sm tabular-nums text-[#F5F1E8]">
              <strong className="text-[#D8F078] font-semibold">
                {formatHours(weeklyGoal.completedHours)}
              </strong>{' '}
              / {formatHours(weeklyGoal.targetHours)} · {weeklyGoal.rawPercent}%
            </span>
          </div>
          <div
            className="mt-3 h-3 w-full overflow-hidden rounded-full border border-white/12 bg-[#0B0A12]/70"
            role="progressbar"
            aria-label="Weekly study goal progress"
            aria-valuenow={weeklyGoal.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full transition-[width] duration-700"
              style={{
                width: `${weeklyGoal.percent}%`,
                background:
                  'linear-gradient(90deg, #8B5CF6 0%, #FF5470 48%, #FF7A3D 74%, #D8F078 100%)',
              }}
            />
          </div>
        </div>
      </section>

      {/* FOCUS TIMER WIDGET & STUDY STREAKS 7-DAY CALENDAR */}
      <section
        aria-label="Focus Timer and Study Streaks"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
      >
        <div className="lg:col-span-5">
          <CompactFocusWidget />
        </div>
        <div className="lg:col-span-7">
          <StudyStreaksCard compact />
        </div>
      </section>

      {/* Empty State Onboarding when no sessions exist */}
      {sessions.length === 0 ? (
        <ViewportReveal>
          <div className="space-y-8">
            <section
              aria-label="Getting Started"
              className="liquid-glass rounded-[30px] p-7 sm:p-10"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-6">
                  <p className="font-mono text-xs tracking-[0.14em] text-[#C8B6FF] uppercase">
                    Empty Observatory · Ready for Calibration
                  </p>
                  <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold leading-tight text-[#F5F1E8]">
                    Begin your personal study intelligence ledger
                  </h2>
                  <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#F5F1E8]/72">
                    StudySprint never fabricates analytics. Record your first session to activate
                    rolling 7-day cadence charts, iridescent subject telemetry, weakest-subject
                    diagnostics, and live smart alerts.
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('log')}
                      className="liquid-btn inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 py-2.5 font-display text-sm font-extrabold whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Log First Session</span>
                    </button>
                    <button
                      type="button"
                      onClick={loadDemoDataset}
                      className="liquid-btn-violet inline-flex min-h-[46px] items-center gap-2 rounded-full px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider whitespace-nowrap"
                    >
                      <Database className="h-4 w-4" />
                      <span>Load Labelled Demo Data</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 lg:border-l lg:border-white/10 lg:pl-8 divide-y divide-white/10">
                  <div className="pb-5">
                    <p className="font-mono text-xs text-[#FF7A3D]">01 / RECORD</p>
                    <p className="mt-1 font-display text-lg font-bold text-[#F5F1E8]">
                      Log a real study block
                    </p>
                    <p className="mt-1 text-xs text-[#F5F1E8]/65 leading-relaxed">
                      Date, subject, focused minutes, and honest 1–5 confidence rating.
                    </p>
                  </div>
                  <div className="py-5">
                    <p className="font-mono text-xs text-[#D8F078]">02 / PACE</p>
                    <p className="mt-1 font-display text-lg font-bold text-[#F5F1E8]">
                      Calibrate your weekly target
                    </p>
                    <p className="mt-1 text-xs text-[#F5F1E8]/65 leading-relaxed">
                      Tracks today plus the preceding 6 calendar days while excluding future dates.
                    </p>
                  </div>
                  <div className="pt-5">
                    <p className="font-mono text-xs text-[#C8B6FF]">03 / ADAPT</p>
                    <p className="mt-1 font-display text-lg font-bold text-[#F5F1E8]">
                      Respond to live signals
                    </p>
                    <p className="mt-1 text-xs text-[#F5F1E8]/65 leading-relaxed">
                      Surfaces neglected subjects and lowest-confidence areas automatically.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <SmartInsightsPanel
              alerts={smartAlerts}
              todayStr={todayStr}
              reducedMotion={prefersReducedMotion}
              onNavigate={navigate}
            />
          </div>
        </ViewportReveal>
      ) : (
        <>
          {/* 02 / EXPRESSIVE FLOATING METRIC CONSTELLATION (Asymmetric 5/7 Hybrid) */}
          <section
            aria-label="Key Study Metrics"
            className="grid grid-cols-1 lg:grid-cols-12 gap-5"
          >
            {/* Dominant Left Liquid Metric Chamber */}
            <ParallaxFloat offset={10} className="lg:col-span-5">
              <div className="liquid-glass-coral h-full rounded-[28px] p-6 sm:p-7 flex flex-col justify-between">
                <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.14em] uppercase text-[#F5F1E8]/65">
                  <span>Rolling 7-Day Volume</span>
                  <span className="text-[#FF7A3D]">Primary Metric</span>
                </div>
                <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <p
                    data-testid="metric-weekly-hours"
                    className="font-display text-5xl sm:text-6xl font-extrabold leading-none tracking-[-0.03em] tabular-nums bg-clip-text text-transparent"
                    style={{
                      backgroundImage: 'linear-gradient(125deg, #FF7A3D 0%, #FF5470 72%)',
                    }}
                  >
                    {formatHours(weeklyGoal.completedHours)}
                  </p>
                  <span className="font-mono text-xs text-[#F5F1E8]/65 tabular-nums">
                    {weeklyGoal.completedMinutes} min
                  </span>
                </div>
                <p className="mt-4 font-mono text-xs text-[#F5F1E8]/60">
                  Measured strictly across today + 6 preceding calendar days
                </p>
              </div>
            </ParallaxFloat>

            {/* Right Floating 3-Pod Liquid Cluster */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="liquid-glass-lime rounded-[26px] p-5 sm:p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#F5F1E8]/65">
                    Goal Attainment
                  </p>
                  <LiquidProgressRing
                    percent={weeklyGoal.percent}
                    size={42}
                    strokeWidth={4}
                    color="#D8F078"
                    label=""
                  />
                </div>
                <p
                  data-testid="metric-goal-percent"
                  className="mt-3 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#D8F078]"
                >
                  {weeklyGoal.rawPercent}%
                </p>
                <p className="mt-3 text-xs text-[#F5F1E8]/68 tabular-nums">
                  {weeklyGoal.achieved
                    ? 'Weekly target achieved'
                    : `${formatHours(weeklyGoal.remainingHours)} remaining of ${formatHours(weeklyGoal.targetHours)}`}
                </p>
              </div>

              <div className="liquid-glass rounded-[26px] p-5 sm:p-6 flex flex-col justify-between">
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#F5F1E8]/65">
                  7-Day Cadence
                </p>
                <p
                  data-testid="metric-consistency"
                  className="mt-3 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#F5F1E8]"
                >
                  {consistency.activeDays}
                  <span className="text-xl text-[#F5F1E8]/45">/7</span>
                </p>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-[#D8F078] tabular-nums">
                  {settings.showQuestsAndStreaks ? (
                    <>
                      <Flame className="h-3.5 w-3.5 text-[#FF7A3D] shrink-0" />
                      <span>
                        {gamification.currentStreak}d streak · {consistency.percent}%
                      </span>
                    </>
                  ) : (
                    <span>{consistency.percent}% active days</span>
                  )}
                </p>
              </div>

              <div className="liquid-glass rounded-[26px] p-5 sm:p-6 flex flex-col justify-between">
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#F5F1E8]/65">
                  Subject Matrix
                </p>
                <p
                  data-testid="metric-subjects-count"
                  className="mt-3 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#C8B6FF]"
                >
                  {subjectSummaries.length}
                </p>
                <p className="mt-3 text-xs text-[#F5F1E8]/68 tabular-nums">
                  Across {sessions.length} saved {sessions.length === 1 ? 'session' : 'sessions'}
                </p>
              </div>
            </div>
          </section>

          {/* 03 / DYNAMIC SMART INSIGHTS PANEL */}
          <SmartInsightsPanel
            alerts={smartAlerts}
            todayStr={todayStr}
            reducedMotion={prefersReducedMotion}
            onNavigate={navigate}
          />

          {/* 04 / FLOATING LIQUID DATA OBSERVATORY CHARTS (7/5 Asymmetric Split) */}
          <ViewportReveal direction="up">
            <section
              aria-label="Study Activity and Subject Charts"
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              {/* 7-Day Daily Activity Chart */}
              <div className="lg:col-span-7 liquid-glass rounded-[28px] p-6 sm:p-7">
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#C8B6FF]">
                      Telemetry 01 · Rolling Cadence
                    </p>
                    <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                      Daily Study Activity (Last 7 Days)
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('analytics')}
                    className="inline-flex items-center gap-1 font-mono text-xs text-[#C8B6FF] hover:text-[#F5F1E8] transition-colors whitespace-nowrap"
                  >
                    <span>Full Observatory</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-6 h-[265px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dailyActivity7d}
                      margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="dashTodayGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#FF7A3D" />
                          <stop offset="100%" stopColor="#FF5470" />
                        </linearGradient>
                        <linearGradient id="dashDayGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#C8B6FF" />
                          <stop offset="100%" stopColor="#7C4DFF" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="rgba(245,241,232,0.58)"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="rgba(245,241,232,0.58)"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={false}
                        tickLine={false}
                        unit="h"
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(200,182,255,0.07)' }}
                        contentStyle={LIQUID_TOOLTIP_STYLE}
                        formatter={(value: unknown) => [
                          `${Number(value).toFixed(2)} hrs`,
                          'Study Time',
                        ]}
                      />
                      <Bar
                        dataKey="hours"
                        radius={[10, 10, 4, 4]}
                        isAnimationActive={!prefersReducedMotion}
                      >
                        {dailyActivity7d.map((point) => (
                          <Cell
                            key={point.date}
                            fill={
                              point.date === todayStr
                                ? 'url(#dashTodayGrad)'
                                : 'url(#dashDayGrad)'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 flex items-center gap-5 font-mono text-[11px] text-[#F5F1E8]/60">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full bg-[#FF7A3D]"
                      aria-hidden="true"
                    />
                    Today ({formatDisplayDate(todayStr)})
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full bg-[#C8B6FF]"
                      aria-hidden="true"
                    />
                    Preceding 6 Days
                  </span>
                </div>
              </div>

              {/* Study Time Per Subject Chart */}
              <div className="lg:col-span-5 liquid-glass rounded-[28px] p-6 sm:p-7">
                <div className="border-b border-white/10 pb-4">
                  <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#FF7A3D]">
                    Telemetry 02 · Allocation
                  </p>
                  <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                    Study Time per Subject
                  </h2>
                </div>

                <div className="mt-6 h-[265px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={subjectSummaries}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                    >
                      <CartesianGrid stroke="rgba(255,255,255,0.07)" horizontal={false} />
                      <XAxis
                        type="number"
                        stroke="rgba(245,241,232,0.58)"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={false}
                        tickLine={false}
                        unit="h"
                      />
                      <YAxis
                        type="category"
                        dataKey="subject"
                        width={112}
                        stroke="rgba(245,241,232,0.85)"
                        tick={{ fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(200,182,255,0.07)' }}
                        contentStyle={LIQUID_TOOLTIP_STYLE}
                        formatter={(value: unknown) => [
                          `${Number(value).toFixed(2)} hrs`,
                          'Total Time',
                        ]}
                      />
                      <Bar
                        dataKey="totalHours"
                        radius={[4, 10, 10, 4]}
                        isAnimationActive={!prefersReducedMotion}
                      >
                        {subjectSummaries.map((entry, idx) => (
                          <Cell
                            key={entry.subject}
                            fill={SUBJECT_DATA_COLORS[idx % SUBJECT_DATA_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>
          </ViewportReveal>

          {/* 05 / WEAKEST SUBJECT PRIORITY CHAMBER + RECENT SESSIONS */}
          <ViewportReveal direction="up">
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Weakest Subject Insight */}
              <div className="lg:col-span-5 liquid-glass-coral rounded-[28px] p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.14em] uppercase text-[#FF7A3D]">
                    <span className="flex items-center gap-2">
                      <TrendingDown className="h-4 w-4 text-[#FF5470]" />
                      <span>Weakest Subject</span>
                    </span>
                    <span className="text-[#FF5470]">Priority Review</span>
                  </div>

                  {weakestSubject ? (
                    <div className="mt-5">
                      <p
                        data-testid="weakest-subject-name"
                        className="font-display text-3xl sm:text-4xl font-extrabold leading-tight text-[#F5F1E8]"
                      >
                        {weakestSubject.subjects.map((s) => s.subject).join(' · ')}
                      </p>
                      <p className="mt-2 font-mono text-sm tabular-nums text-[#FF7A3D]">
                        Lowest avg confidence:{' '}
                        {weakestSubject.lowestAverageConfidence.toFixed(2)} / 5.0
                        {weakestSubject.isTie ? ' (tied)' : ''}
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-[#F5F1E8]/72">
                        Calculated from subjects with recorded sessions.{' '}
                        {weakestSubject.primary.subject} has{' '}
                        {weakestSubject.primary.sessionCount}{' '}
                        {weakestSubject.primary.sessionCount === 1 ? 'session' : 'sessions'} (
                        {formatHours(weakestSubject.primary.totalHours)} total).
                      </p>

                      {/* Fluid Confidence Meter Stack */}
                      <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
                        {subjectSummaries.slice(0, 4).map((subj) => (
                          <div key={subj.subject} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[#F5F1E8]/90 truncate pr-2 font-medium">
                                {subj.subject}
                              </span>
                              <span className="font-mono tabular-nums text-[#F5F1E8]/70">
                                {subj.averageConfidence.toFixed(1)}/5
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[#0B0A12]/70 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-[width] duration-500"
                                style={{
                                  width: `${(subj.averageConfidence / 5) * 100}%`,
                                  backgroundColor:
                                    subj.averageConfidence <= 2.5
                                      ? '#FF5470'
                                      : subj.averageConfidence >= 4
                                        ? '#D8F078'
                                        : '#C8B6FF',
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-[#F5F1E8]/65">No recorded subjects yet.</p>
                  )}
                </div>

                {weakestSubject && (
                  <div className="mt-7 pt-5 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() =>
                        navigate('log', { prefillSubject: weakestSubject.primary.subject })
                      }
                      className="liquid-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider"
                    >
                      <span>Schedule {weakestSubject.primary.subject} Review</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Recent Study Sessions Ledger */}
              <div className="lg:col-span-7 liquid-glass rounded-[28px] p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                      <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#C8B6FF]">
                        Ledger · Newest First
                      </p>
                      <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                        Recent Study Sessions
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('history')}
                      className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#FF7A3D] hover:text-[#D8F078] transition-colors whitespace-nowrap"
                    >
                      <span>All {sessions.length} Records</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 divide-y divide-white/10">
                    {recentSessions.map((session) => (
                      <div
                        key={session.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-4"
                      >
                        <div className="min-w-0">
                          <p className="font-display text-base font-bold text-[#F5F1E8] truncate">
                            {session.subject}
                            {session.isDemo && (
                              <span className="ml-2 font-mono text-[10px] font-normal uppercase tracking-wider text-[#C8B6FF]">
                                · Demo
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-[#F5F1E8]/55">
                            {formatDisplayDate(session.date)}
                            {session.notes
                              ? ` · ${session.notes.slice(0, 56)}${session.notes.length > 56 ? '…' : ''}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-5 font-mono text-xs tabular-nums shrink-0">
                          <span className="text-[#F5F1E8] font-semibold">
                            {formatMinutesVerbose(session.durationMinutes)}
                          </span>
                          <span
                            className={
                              session.confidence <= 2
                                ? 'text-[#FF5470]'
                                : session.confidence >= 4
                                  ? 'text-[#D8F078]'
                                  : 'text-[#C8B6FF]'
                            }
                          >
                            Conf {session.confidence}/5
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </ViewportReveal>
        </>
      )}
    </div>
  );
}
