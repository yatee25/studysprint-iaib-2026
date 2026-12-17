import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PageId, SmartAlert } from '../types/study';

interface SmartInsightsPanelProps {
  alerts: SmartAlert[];
  todayStr: string;
  reducedMotion: boolean;
  onNavigate: (
    page: PageId,
    options?: { prefillSubject?: string; editSessionId?: string | null }
  ) => void;
}

function getAlertVisuals(alert: SmartAlert) {
  const isPositive = alert.severity === 'positive';
  const isHigh = alert.priority === 'high';

  const Icon =
    alert.category === 'date'
      ? isPositive
        ? CheckCircle2
        : CalendarClock
      : alert.category === 'revision'
        ? RefreshCw
        : alert.category === 'goal'
          ? isPositive
            ? CheckCircle2
            : Target
          : alert.id === 'confidence-trend-up'
            ? TrendingUp
            : alert.id === 'confidence-trend-down'
              ? TrendingDown
              : AlertTriangle;

  const accent = isPositive
    ? '#D8F078'
    : alert.severity === 'attention'
      ? isHigh
        ? '#FF5470'
        : '#FF7A3D'
      : '#C8B6FF';

  const priorityLabel = isPositive
    ? 'On Track'
    : isHigh
      ? 'High Priority'
      : alert.priority === 'medium'
        ? 'Medium Priority'
        : 'Insight';

  const categoryLabel =
    alert.category === 'date'
      ? 'Date Signal'
      : alert.category === 'revision'
        ? 'Revision Reminder'
        : alert.category === 'goal'
          ? 'Weekly Target'
          : 'Confidence Insight';

  const surfaceClass = isPositive
    ? 'border-[#D8F078]/26 bg-[#D8F078]/[0.05]'
    : isHigh
      ? 'border-[#FF5470]/32 bg-[#FF5470]/[0.06]'
      : alert.severity === 'attention'
        ? 'border-[#FF7A3D]/28 bg-[#FF7A3D]/[0.05]'
        : 'border-[#C8B6FF]/22 bg-white/[0.03]';

  return { Icon, accent, priorityLabel, categoryLabel, surfaceClass };
}

export function SmartInsightsPanel({
  alerts,
  todayStr,
  reducedMotion,
  onNavigate,
}: SmartInsightsPanelProps) {
  const highCount = alerts.filter((a) => a.priority === 'high').length;

  return (
    <section
      aria-label="Smart Insights"
      data-testid="smart-insights-panel"
      className="liquid-glass-strong rounded-[30px] p-6 sm:p-7 relative overflow-hidden"
    >
      {/* Subtle internal iridescent wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 h-56 w-56 rounded-full opacity-20 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(139,92,246,0.75) 0%, rgba(255,84,112,0.42) 55%, rgba(11,10,18,0) 76%)',
        }}
      />

      {/* Panel Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#C8B6FF]/35 bg-[#8B5CF6]/18 text-[#C8B6FF]"
          >
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#F5F1E8]">
              Smart Insights
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C8B6FF]">
              Dynamic Local Analysis · {todayStr}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
          {highCount > 0 && (
            <span className="rounded-full border border-[#FF5470]/40 bg-[#FF5470]/15 px-3 py-1 text-[#FF7A90] font-semibold">
              {highCount} High Priority
            </span>
          )}
          <span className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-[#F5F1E8]/75">
            {alerts.length} {alerts.length === 1 ? 'Active Alert' : 'Active Alerts'}
          </span>
        </div>
      </div>

      {/* Empty / Insufficient Data Standby */}
      {alerts.length === 0 ? (
        <div
          data-testid="smart-alerts-empty"
          className="relative z-10 mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0B0A12]/50 p-5"
        >
          <div>
            <p className="font-display text-base font-bold text-[#F5F1E8]">
              No active alerts yet
            </p>
            <p className="mt-1 text-sm text-[#F5F1E8]/68 max-w-xl leading-relaxed">
              Smart Insights only compute from your real saved study history. Log your first
              session to activate subject inactivity alerts, rolling 7-day goal tracking, and
              confidence insights.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('log')}
            className="liquid-btn inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 font-display text-xs font-extrabold whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Log First Session</span>
          </button>
        </div>
      ) : (
        <div
          data-testid="smart-alerts-list"
          className="relative z-10 mt-5 space-y-3"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {alerts.map((alert) => {
              const { Icon, accent, priorityLabel, categoryLabel, surfaceClass } =
                getAlertVisuals(alert);

              return (
                <motion.article
                  key={alert.id}
                  layout={!reducedMotion}
                  data-testid="smart-alert-item"
                  data-alert-id={alert.id}
                  data-alert-category={alert.category}
                  data-alert-priority={alert.priority}
                  initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -10, scale: 0.97 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className={`rounded-2xl border p-4 sm:p-5 transition-colors hover:bg-white/[0.05] ${surfaceClass}`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Left: Icon, Category/Priority Pills, Title & Dynamic Message */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border"
                        style={{
                          color: accent,
                          borderColor: `${accent}44`,
                          backgroundColor: `${accent}1A`,
                        }}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
                          <span
                            className="rounded-full px-2.5 py-0.5 font-semibold"
                            style={{
                              color: accent,
                              backgroundColor: `${accent}1E`,
                            }}
                          >
                            {priorityLabel}
                          </span>
                          <span className="text-[#F5F1E8]/55">{categoryLabel}</span>
                          <span aria-hidden="true" className="text-white/20">
                            ·
                          </span>
                          <motion.span
                            key={`${alert.id}-${alert.metricLabel}`}
                            initial={reducedMotion ? false : { opacity: 0.4, y: -2 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2 }}
                            className="font-semibold tabular-nums"
                            style={{ color: accent }}
                          >
                            {alert.metricLabel}
                          </motion.span>
                        </div>

                        <h3 className="mt-2 font-display text-base sm:text-lg font-extrabold text-[#F5F1E8] leading-snug">
                          {alert.title}
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-[#F5F1E8]/76">
                          {alert.message}
                        </p>
                      </div>
                    </div>

                    {/* Right: Contextual Navigation Actions */}
                    <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 lg:shrink-0 pl-13 lg:pl-0">
                      {alert.secondaryAction && (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate(alert.secondaryAction!.page, {
                              prefillSubject: alert.secondaryAction!.prefillSubject,
                            })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs text-[#F5F1E8]/85 hover:border-[#C8B6FF]/60 hover:text-[#F5F1E8] transition-colors whitespace-nowrap"
                        >
                          {alert.secondaryAction.page === 'journal' && (
                            <BookOpen className="h-3.5 w-3.5 text-[#C8B6FF]" />
                          )}
                          <span>{alert.secondaryAction.label}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(alert.action.page, {
                            prefillSubject: alert.action.prefillSubject,
                          })
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-4 py-1.5 font-mono text-xs font-semibold transition-all whitespace-nowrap"
                        style={{
                          color: alert.severity === 'positive' ? '#0B0A12' : '#F5F1E8',
                          borderColor: `${accent}66`,
                          backgroundColor:
                            alert.severity === 'positive' ? '#D8F078' : `${accent}24`,
                        }}
                      >
                        <span>{alert.action.label}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
