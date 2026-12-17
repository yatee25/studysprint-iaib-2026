import React, { useEffect, useMemo, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { useStudy } from '../context/StudyContext';
import { ViewportReveal } from '../components/ScrollReveal';
import { formatHours, formatMinutesVerbose, getDailyActivityLast7Days } from '../utils/analytics';
import { formatDisplayDate } from '../utils/dates';

// Liquid Motion Data Palette: Iridescent Lavender, Hot Coral, Acid Lime, Electric Violet, Liquid Orange
const SUBJECT_PALETTE = ['#C8B6FF', '#FF5470', '#D8F078', '#8B5CF6', '#FF7A3D', '#A78BFA'];

const LIQUID_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(15, 13, 28, 0.94)',
  border: '1px solid rgba(200, 182, 255, 0.28)',
  borderRadius: '14px',
  color: '#F5F1E8',
  fontSize: '12px',
  fontFamily: 'JetBrains Mono',
  boxShadow: '0 14px 36px rgba(5, 4, 12, 0.55)',
};

export function AnalyticsPage() {
  const {
    todayStr,
    sessions,
    sortedSessions,
    subjectSummaries,
    weakestSubject,
    prefersReducedMotion,
    prefillSubject,
    clearPrefillSubject,
    navigate,
  } = useStudy();

  const [selectedSubject, setSelectedSubject] = useState<string | null>(prefillSubject || null);

  useEffect(() => {
    if (prefillSubject) {
      setSelectedSubject(prefillSubject);
      clearPrefillSubject();
    }
  }, [prefillSubject, clearPrefillSubject]);

  const activeSubject = useMemo(() => {
    if (!selectedSubject) return null;
    const match = subjectSummaries.find(
      (s) => s.subject.toLowerCase() === selectedSubject.toLowerCase()
    );
    return match ? match.subject : null;
  }, [selectedSubject, subjectSummaries]);

  const filteredSessions = useMemo(() => {
    if (!activeSubject) return sortedSessions;
    return sortedSessions.filter(
      (s) => s.subject.toLowerCase() === activeSubject.toLowerCase()
    );
  }, [sortedSessions, activeSubject]);

  const dailySeries = useMemo(
    () => getDailyActivityLast7Days(filteredSessions, todayStr),
    [filteredSessions, todayStr]
  );

  const scatterData = useMemo(
    () =>
      filteredSessions.map((s) => ({
        durationMinutes: s.durationMinutes,
        confidence: s.confidence,
        subject: s.subject,
        date: s.date,
      })),
    [filteredSessions]
  );

  const activeSummary = activeSubject
    ? subjectSummaries.find((s) => s.subject === activeSubject) ?? null
    : null;

  return (
    <div className="space-y-9">
      {/* Liquid Editorial Masthead */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end border-b border-white/10 pb-7">
        <div className="lg:col-span-9">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#C8B6FF] uppercase">
            Data Observatory · Interactive Liquid Telemetry
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
            Learning Analytics
          </h1>
          <p className="mt-3 text-sm text-[#F5F1E8]/72 max-w-2xl leading-relaxed">
            Inspect subject hours, rolling 7-day cadence, confidence averages, time
            distribution, and duration-versus-confidence scatter. Select any subject to
            cross-filter downstream charts.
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

      {sessions.length === 0 ? (
        <section className="liquid-glass rounded-[30px] p-9 sm:p-11">
          <p className="font-mono text-xs tracking-[0.14em] uppercase text-[#C8B6FF]">
            Insufficient Telemetry
          </p>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-[#F5F1E8]">
            Not enough data to render charts yet
          </h2>
          <p className="mt-2 text-sm text-[#F5F1E8]/68 max-w-lg leading-relaxed">
            Analytics are calculated exclusively from your recorded sessions. Log at least
            one study session to unlock per-subject hours, 7-day activity, and confidence
            comparisons.
          </p>
          <button
            type="button"
            onClick={() => navigate('log')}
            className="liquid-btn mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 py-2.5 font-display text-sm font-extrabold"
          >
            <Plus className="h-4 w-4" />
            <span>Log Your First Session</span>
          </button>
        </section>
      ) : (
        <>
          {/* Subject Cross-Filter Strip */}
          <section aria-label="Filter Analytics by Subject" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] tracking-[0.14em] text-[#F5F1E8]/55 uppercase">
                Subject Cross-Filter
              </span>
              {activeSubject && (
                <button
                  type="button"
                  onClick={() => setSelectedSubject(null)}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#FF7A3D] hover:text-[#D8F078] transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>

            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Select subject filter"
            >
              <button
                type="button"
                onClick={() => setSelectedSubject(null)}
                aria-pressed={activeSubject === null}
                className={`min-h-[38px] rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-all whitespace-nowrap ${
                  activeSubject === null
                    ? 'liquid-btn-violet'
                    : 'liquid-glass text-[#F5F1E8]/75 hover:border-[#C8B6FF]/50 hover:text-[#F5F1E8]'
                }`}
              >
                All Subjects ({subjectSummaries.length})
              </button>
              {subjectSummaries.map((subj) => {
                const isSelected = activeSubject === subj.subject;
                return (
                  <button
                    key={subj.subject}
                    type="button"
                    onClick={() =>
                      setSelectedSubject(isSelected ? null : subj.subject)
                    }
                    aria-pressed={isSelected}
                    className={`min-h-[38px] rounded-full px-4 py-1.5 font-mono text-xs transition-all whitespace-nowrap ${
                      isSelected
                        ? 'liquid-btn font-bold'
                        : 'liquid-glass text-[#F5F1E8]/75 hover:border-[#C8B6FF]/50 hover:text-[#F5F1E8]'
                    }`}
                  >
                    {subj.subject} · {formatHours(subj.totalHours)}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Focused Subject Telemetry Banner */}
          {activeSummary && (
            <section className="liquid-glass-strong rounded-[24px] p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 sm:divide-x sm:divide-white/10">
              <div>
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#C8B6FF]">
                  Focused Subject
                </p>
                <p className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                  {activeSummary.subject}
                </p>
              </div>
              <div className="sm:pl-4">
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#F5F1E8]/55">
                  Total Recorded
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#F5F1E8]">
                  {formatHours(activeSummary.totalHours)} ({activeSummary.sessionCount}x)
                </p>
              </div>
              <div className="sm:pl-4">
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#F5F1E8]/55">
                  Avg Confidence
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#D8F078]">
                  {activeSummary.averageConfidence.toFixed(2)} / 5
                </p>
              </div>
              <div className="sm:pl-4">
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#F5F1E8]/55">
                  Last Studied
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#F5F1E8]">
                  {formatDisplayDate(activeSummary.lastStudiedDate)}
                </p>
              </div>
            </section>
          )}

          {/* Asymmetric Row 1: 7 cols Hours per Subject + 5 cols Daily Activity */}
          <ViewportReveal direction="up">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-7 liquid-glass rounded-[28px] p-6 sm:p-7">
                <div className="border-b border-white/10 pb-4">
                  <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#C8B6FF]">
                    Chart 01 · Click Bar to Filter
                  </p>
                  <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                    Study Hours per Subject
                  </h2>
                </div>
                <div className="mt-6 h-[290px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={subjectSummaries}
                      margin={{ top: 8, right: 12, left: -14, bottom: 44 }}
                    >
                      <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
                      <XAxis
                        dataKey="subject"
                        stroke="rgba(245,241,232,0.68)"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={false}
                        tickLine={false}
                        interval={0}
                        angle={subjectSummaries.length > 4 ? -18 : 0}
                        textAnchor={subjectSummaries.length > 4 ? 'end' : 'middle'}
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
                        formatter={(val: unknown) => [`${Number(val).toFixed(2)} hrs`, 'Hours']}
                      />
                      <Bar
                        dataKey="totalHours"
                        radius={[10, 10, 4, 4]}
                        isAnimationActive={!prefersReducedMotion}
                        onClick={(entry) => {
                          const payload = (entry as unknown as { payload?: { subject?: string } })?.payload;
                          const subj = payload?.subject;
                          if (typeof subj === 'string') {
                            setSelectedSubject((prev) => (prev === subj ? null : subj));
                          }
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        {subjectSummaries.map((entry, i) => {
                          const dimmed = activeSubject && activeSubject !== entry.subject;
                          return (
                            <Cell
                              key={entry.subject}
                              fill={SUBJECT_PALETTE[i % SUBJECT_PALETTE.length]}
                              fillOpacity={dimmed ? 0.25 : 1}
                            />
                          );
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="lg:col-span-5 liquid-glass rounded-[28px] p-6 sm:p-7">
                <div className="border-b border-white/10 pb-4">
                  <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#FF7A3D]">
                    Chart 02 · Rolling 7 Days
                  </p>
                  <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                    Daily Study Activity
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-[#F5F1E8]/55">
                    {activeSubject ? `Filtered to ${activeSubject}` : 'Today + preceding 6 calendar days'}
                  </p>
                </div>
                <div className="mt-6 h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={dailySeries}
                      margin={{ top: 10, right: 12, left: -14, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="dailyHoursLiquid" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#FF5470" stopOpacity={0.55} />
                          <stop offset="55%" stopColor="#8B5CF6" stopOpacity={0.28} />
                          <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="rgba(245,241,232,0.62)"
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
                        contentStyle={LIQUID_TOOLTIP_STYLE}
                        formatter={(val: unknown) => [`${Number(val).toFixed(2)} hrs`, 'Logged']}
                      />
                      <Area
                        type="monotone"
                        dataKey="hours"
                        stroke="#FF7A3D"
                        strokeWidth={2.8}
                        fill="url(#dailyHoursLiquid)"
                        isAnimationActive={!prefersReducedMotion}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
          </ViewportReveal>

          {/* Asymmetric Row 2: 5 cols Distribution + 7 cols Confidence */}
          <ViewportReveal direction="up">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-5 liquid-glass rounded-[28px] p-6 sm:p-7">
                <div className="border-b border-white/10 pb-4">
                  <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#C8B6FF]">
                    Chart 03 · Share of Hours
                  </p>
                  <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                    Subject Distribution
                  </h2>
                </div>

                <div className="mt-4 h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={subjectSummaries}
                        dataKey="totalMinutes"
                        nameKey="subject"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={86}
                        paddingAngle={3}
                        cornerRadius={6}
                        isAnimationActive={!prefersReducedMotion}
                      >
                        {subjectSummaries.map((entry, idx) => (
                          <Cell
                            key={entry.subject}
                            fill={SUBJECT_PALETTE[idx % SUBJECT_PALETTE.length]}
                            fillOpacity={
                              activeSubject && activeSubject !== entry.subject ? 0.25 : 1
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={LIQUID_TOOLTIP_STYLE}
                        formatter={(val: unknown) => [
                          formatMinutesVerbose(Number(val)),
                          'Total Time',
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                  {subjectSummaries.slice(0, 5).map((entry, idx) => (
                    <div
                      key={entry.subject}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: SUBJECT_PALETTE[idx % SUBJECT_PALETTE.length],
                          }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-[#F5F1E8]/85">{entry.subject}</span>
                      </div>
                      <span className="font-mono tabular-nums text-[#F5F1E8]/68 shrink-0">
                        {entry.sharePercent}% · {formatHours(entry.totalHours)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="lg:col-span-7 liquid-glass rounded-[28px] p-6 sm:p-7">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-4">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#D8F078]">
                      Chart 04 · Mastery Index
                    </p>
                    <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                      Average Confidence by Subject
                    </h2>
                  </div>
                  {weakestSubject && (
                    <span className="font-mono text-xs text-[#FF7A3D]">
                      Lowest: {weakestSubject.primary.subject} (
                      {weakestSubject.lowestAverageConfidence.toFixed(1)}/5)
                    </span>
                  )}
                </div>

                <div className="mt-6 h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={subjectSummaries}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 6, bottom: 0 }}
                    >
                      <CartesianGrid stroke="rgba(255,255,255,0.07)" horizontal={false} />
                      <XAxis
                        type="number"
                        domain={[0, 5]}
                        ticks={[1, 2, 3, 4, 5]}
                        stroke="rgba(245,241,232,0.58)"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="subject"
                        width={116}
                        stroke="rgba(245,241,232,0.85)"
                        tick={{ fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(200,182,255,0.07)' }}
                        contentStyle={LIQUID_TOOLTIP_STYLE}
                        formatter={(val: unknown) => [
                          `${Number(val).toFixed(2)} / 5.0`,
                          'Avg Confidence',
                        ]}
                      />
                      <Bar
                        dataKey="averageConfidence"
                        radius={[4, 10, 10, 4]}
                        isAnimationActive={!prefersReducedMotion}
                      >
                        {subjectSummaries.map((entry) => (
                          <Cell
                            key={entry.subject}
                            fill={
                              entry.averageConfidence <= 2.5
                                ? '#FF5470'
                                : entry.averageConfidence >= 4
                                  ? '#D8F078'
                                  : '#C8B6FF'
                            }
                            fillOpacity={
                              activeSubject && activeSubject !== entry.subject ? 0.3 : 1
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
          </ViewportReveal>

          {/* Row 3: Time Studied vs Confidence Scatter */}
          <ViewportReveal direction="up">
            <section className="liquid-glass rounded-[28px] p-6 sm:p-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-4">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#C8B6FF]">
                    Chart 05 · Correlation Plot
                  </p>
                  <h2 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8]">
                    Session Duration vs. Recorded Confidence
                  </h2>
                </div>
                <span className="font-mono text-xs text-[#F5F1E8]/55 tabular-nums">
                  {scatterData.length} {scatterData.length === 1 ? 'record' : 'records'}
                </span>
              </div>

              {scatterData.length < 3 ? (
                <div className="mt-5 rounded-2xl border border-white/10 bg-[#0B0A12]/55 p-6 text-sm text-[#F5F1E8]/70">
                  Log at least 3 sessions{activeSubject ? ` in ${activeSubject}` : ''} to view
                  a meaningful duration-versus-confidence scatter distribution. StudySprint does
                  not fabricate trendlines from sparse data.
                </div>
              ) : (
                <div className="mt-6 h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 12, right: 16, left: -10, bottom: 6 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                      <XAxis
                        type="number"
                        dataKey="durationMinutes"
                        name="Duration"
                        unit="m"
                        stroke="rgba(245,241,232,0.62)"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      />
                      <YAxis
                        type="number"
                        dataKey="confidence"
                        name="Confidence"
                        domain={[1, 5]}
                        ticks={[1, 2, 3, 4, 5]}
                        stroke="rgba(245,241,232,0.62)"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      />
                      <ZAxis range={[95, 145]} />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3', stroke: 'rgba(200,182,255,0.4)' }}
                        contentStyle={LIQUID_TOOLTIP_STYLE}
                        formatter={(value: unknown, name: unknown) => [
                          name === 'Duration' ? `${value} min` : `${value}/5`,
                          String(name),
                        ]}
                      />
                      <Scatter
                        data={scatterData}
                        fill="#C8B6FF"
                        isAnimationActive={!prefersReducedMotion}
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </ViewportReveal>
        </>
      )}
    </div>
  );
}
