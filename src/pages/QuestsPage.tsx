import React from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { GlossyTrophyOrb, LiquidProgressRing } from '../components/LiquidSculpture';
import { ViewportReveal } from '../components/ScrollReveal';
import { StudyStreaksCard } from '../components/StudyStreaksCard';

export function QuestsPage() {
  const { gamification, prefersReducedMotion, navigate } = useStudy();

  return (
    <div className="space-y-10">
      {/* Liquid Editorial Masthead */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end border-b border-white/10 pb-7">
        <div className="lg:col-span-9">
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#D8F078] uppercase">
            Study RPG · Balanced Pacing Architecture
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
            Goals &amp; Quests
          </h1>
          <p className="mt-3 text-sm text-[#F5F1E8]/72 max-w-2xl leading-relaxed">
            Earn consistent XP for showing up and clearing weekly goals. Daily XP caps at{' '}
            {gamification.healthyDailyCapMinutes / 60} hours/day so unhealthy cramming is
            never rewarded.
          </p>
        </div>

        <div className="lg:col-span-3 flex lg:justify-end">
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="liquid-glass min-h-[42px] rounded-full px-5 py-2 font-mono text-xs text-[#F5F1E8]/85 hover:border-[#D8F078]/60 hover:text-[#D8F078] transition-colors whitespace-nowrap"
          >
            Configure Goal &amp; Visibility
          </button>
        </div>
      </div>

      {/* Floating Rank & Cadence Chambers */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 liquid-glass-strong rounded-[30px] p-6 sm:p-8 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] tracking-[0.16em] text-[#C8B6FF] uppercase">
                Study Rank
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#F5F1E8]">
                Level {gamification.level} · {gamification.levelTitle}
              </h2>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#D8F078]">
                {gamification.totalXp} XP
              </p>
            </div>

            <LiquidProgressRing
              percent={gamification.levelProgressPercent}
              size={84}
              strokeWidth={6}
              color="#D8F078"
              label={`L${gamification.level}`}
            />
          </div>

          <div className="mt-6">
            <div className="flex justify-between font-mono text-xs text-[#F5F1E8]/65 tabular-nums">
              <span>{gamification.xpIntoLevel} XP into level</span>
              <span>{gamification.xpForNextLevel} XP to level up</span>
            </div>
            <div
              className="mt-2.5 h-3 w-full overflow-hidden rounded-full border border-white/12 bg-[#0B0A12]/70"
              role="progressbar"
              aria-label="Level XP progress"
              aria-valuenow={gamification.levelProgressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${gamification.levelProgressPercent}%`,
                  background: 'linear-gradient(90deg, #8B5CF6 0%, #D8F078 100%)',
                }}
              />
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2.5 text-xs text-[#F5F1E8]/70 pt-4 border-t border-white/10">
            <ShieldCheck className="h-4 w-4 text-[#D8F078] shrink-0 mt-0.5" />
            <span>
              Healthy study pacing: 1 XP per 2 credited minutes (+25 XP daily cadence),
              capped at {gamification.healthyDailyCapMinutes} min/day.
            </span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <StudyStreaksCard />
        </div>
      </section>

      {/* Rolling 7-Day Quests */}
      <ViewportReveal direction="up">
        <section aria-label="Weekly Quests" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-extrabold text-[#F5F1E8]">
              Rolling 7-Day Quests
            </h2>
            <span className="font-mono text-xs text-[#D8F078]">
              {gamification.quests.filter((q) => q.completed).length}/
              {gamification.quests.length} completed
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {gamification.quests.map((quest, idx) => {
              const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100));
              return (
                <article
                  key={quest.id}
                  className={`rounded-[26px] p-6 transition-all ${
                    quest.completed ? 'liquid-glass-lime' : 'liquid-glass'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#C8B6FF]">
                        Quest 0{idx + 1}
                      </p>
                      <h3 className="mt-1 font-display text-xl font-extrabold text-[#F5F1E8] flex items-center gap-2">
                        <span>{quest.title}</span>
                        {quest.completed && (
                          <CheckCircle2
                            className="h-4 w-4 text-[#D8F078] shrink-0"
                            aria-label="Quest completed"
                          />
                        )}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#F5F1E8]/72">{quest.description}</p>
                    </div>

                    <LiquidProgressRing
                      percent={pct}
                      size={58}
                      strokeWidth={4.5}
                      color={quest.completed ? '#D8F078' : '#FF7A3D'}
                    />
                  </div>

                  <div className="mt-5 flex items-center justify-between font-mono text-xs text-[#F5F1E8]/70 tabular-nums border-t border-white/10 pt-3.5">
                    <span>
                      {quest.progress} / {quest.target} {quest.unit}
                    </span>
                    <span className="text-[#D8F078] font-semibold">
                      +{quest.xpReward} XP · {quest.completed ? 'Completed' : `${pct}%`}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </ViewportReveal>

      {/* Glossy Collectible Achievements */}
      <ViewportReveal direction="up">
        <section aria-label="Achievements" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-extrabold text-[#F5F1E8]">
              Milestones &amp; Achievements
            </h2>
            <span className="font-mono text-xs text-[#C8B6FF]">
              {gamification.achievements.filter((a) => a.unlocked).length}/
              {gamification.achievements.length} unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {gamification.achievements.map((ach, idx) => (
              <div
                key={ach.id}
                className={`rounded-[26px] p-5 flex items-start gap-4 transition-all ${
                  ach.unlocked
                    ? 'liquid-glass-lime'
                    : 'liquid-glass opacity-75'
                }`}
              >
                <GlossyTrophyOrb
                  unlocked={ach.unlocked}
                  seed={idx}
                  reducedMotion={prefersReducedMotion}
                />
                <div className="min-w-0">
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
                      ach.unlocked ? 'text-[#D8F078] font-semibold' : 'text-[#F5F1E8]/45'
                    }`}
                  >
                    {ach.unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#F5F1E8] leading-snug">
                    {ach.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#F5F1E8]/70">
                    {ach.description}
                  </p>
                  <p className="mt-2.5 font-mono text-[11px] text-[#C8B6FF]/80">
                    Criteria: {ach.requirement}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </ViewportReveal>
    </div>
  );
}
