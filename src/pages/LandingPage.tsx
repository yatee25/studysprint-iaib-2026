import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowRight, Sparkles } from 'lucide-react';
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { useStudy } from '../context/StudyContext';
import { LiquidBackdrop } from '../components/LiquidBackdrop';
import { LiquidProgressRing, LiquidSculpture } from '../components/LiquidSculpture';
import { ParallaxFloat, ViewportReveal } from '../components/ScrollReveal';

const STORY_CHAPTERS = [
  {
    index: '01',
    tag: 'CENTRAL LEDGER',
    accent: '#FF7A3D',
    title: 'Capture every focus sprint with zero friction.',
    body: 'Log subject, duration, date, and 1–5 confidence in seconds. Strict calendar validation protects your timeline while every dashboard metric, chart, and alert recalculates instantly from local browser storage.',
    metricLabel: 'VALIDATION ENGINE',
    metricValue: '100% LOCAL',
    ringPercent: 86,
    ringColor: '#FF7A3D',
  },
  {
    index: '02',
    tag: 'LIVE OBSERVATORY',
    accent: '#C8B6FF',
    title: 'See your weakest subjects before exams arrive.',
    body: 'Rolling 7-calendar-day analytics isolate low-confidence subjects, measure daily cadence, and surface dynamic date-based alerts whenever a core subject sits unstudied for days.',
    metricLabel: 'WINDOW PRECISION',
    metricValue: '7-DAY ROLLING',
    ringPercent: 72,
    ringColor: '#C8B6FF',
  },
  {
    index: '03',
    tag: 'MOMENTUM & CRAFT',
    accent: '#D8F078',
    title: 'Reflect on Warm Ivory pages and pace sustainably.',
    body: 'Pair analytical clarity with a tactile ivory study journal, healthy daily-capped quests, glossy achievement orbs, and an on-device Sprint Assistant grounded strictly in your saved sessions.',
    metricLabel: 'HEALTHY CAP',
    metricValue: '240 MIN/DAY',
    ringPercent: 94,
    ringColor: '#D8F078',
  },
];

export function LandingPage() {
  const { navigate, sessions, weeklyGoal, consistency, prefersReducedMotion } = useStudy();
  const enterWorkspace = () => navigate('dashboard');

  const heroRef = useRef<HTMLElement | null>(null);
  const storyRef = useRef<HTMLElement | null>(null);
  const [activeStage, setActiveStage] = useState(0);

  // Hero scroll parallax
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroTitleY = useTransform(heroScroll, [0, 1], [0, -48]);
  const heroSculptureY = useTransform(heroScroll, [0, 1], [0, 44]);
  const heroSculptureScale = useTransform(heroScroll, [0, 1], [1, 1.09]);
  const heroOrbitX = useTransform(heroScroll, [0, 1], [0, -36]);

  // Sticky storytelling scroll progress
  const { scrollYProgress: storyScroll } = useScroll({
    target: storyRef,
    offset: ['start start', 'end end'],
  });
  const smoothStory = useSpring(storyScroll, {
    stiffness: 90,
    damping: 26,
    mass: 0.5,
  });

  const stageGlowX = useTransform(smoothStory, [0, 0.5, 1], ['-12%', '10%', '22%']);
  const stageGlowScale = useTransform(smoothStory, [0, 0.5, 1], [0.92, 1.18, 1.04]);
  const stageRibbonRotate = useTransform(smoothStory, [0, 1], [-8, 16]);
  const stageBarWidth = useTransform(smoothStory, [0, 1], ['33%', '100%']);

  useMotionValueEvent(storyScroll, 'change', (latest) => {
    const next = latest < 0.34 ? 0 : latest < 0.68 ? 1 : 2;
    setActiveStage((prev) => (prev === next ? prev : next));
  });

  const currentChapter = STORY_CHAPTERS[activeStage];

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#0B0A12] text-[#F5F1E8]">
      {/* Scroll-driven atmospheric liquid gradients */}
      <LiquidBackdrop />

      {/* Floating Glass Header */}
      <header className="relative z-20 mx-auto max-w-[1260px] px-4 sm:px-8 pt-5">
        <div className="liquid-glass rounded-full px-5 sm:px-7 py-3 flex items-center justify-between gap-6">
          <span className="font-display text-base sm:text-lg font-extrabold tracking-[0.06em] text-[#F5F1E8] whitespace-nowrap shrink-0">
            STUDYSPRINT<span className="text-[#FF7A3D]">.</span>
          </span>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#F5F1E8]/75"
          >
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="hover:text-[#F5F1E8] transition-colors whitespace-nowrap shrink-0"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('analytics')}
              className="hover:text-[#F5F1E8] transition-colors whitespace-nowrap shrink-0"
            >
              Analytics
            </button>
            <button
              type="button"
              onClick={() => navigate('journal')}
              className="hover:text-[#F5F1E8] transition-colors whitespace-nowrap shrink-0"
            >
              Journal
            </button>
            <button
              type="button"
              onClick={() => navigate('history')}
              className="hover:text-[#F5F1E8] transition-colors whitespace-nowrap shrink-0"
            >
              History
            </button>
          </nav>

          <button
            type="button"
            onClick={enterWorkspace}
            className="min-h-[40px] rounded-full border border-[#C8B6FF]/30 bg-white/5 px-4 sm:px-5 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F5F1E8] transition-all hover:border-[#FF7A3D] hover:bg-[#FF7A3D]/15 whitespace-nowrap shrink-0"
          >
            Open Workspace
          </button>
        </div>
      </header>

      {/* SECTION 1: FULL-SCREEN IMMERSIVE LIQUID HERO */}
      <section
        ref={heroRef}
        className="relative z-10 mx-auto max-w-[1260px] px-5 sm:px-8 pt-10 sm:pt-14 pb-16 lg:min-h-[calc(100vh-92px)] flex flex-col justify-center"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-8">
          {/* Oversized Kinetic Editorial Column */}
          <motion.div
            style={prefersReducedMotion ? undefined : { y: heroTitleY }}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 min-w-0 will-change-transform"
          >
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#C8B6FF]/25 bg-[#8B5CF6]/12 px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#C8B6FF]">
              <Sparkles className="h-3.5 w-3.5 text-[#D8F078]" />
              <span>STUDYSPRINT · LIQUID LEARNING OBSERVATORY</span>
            </div>

            <h1 className="mt-6 font-display text-[clamp(2.15rem,4.3vw,3.85rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
              DESIGN YOUR{' '}
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    'linear-gradient(120deg, #FF7A3D 0%, #FF5470 46%, #C8B6FF 96%)',
                }}
              >
                MOMENTUM.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base sm:text-lg leading-relaxed text-[#F5F1E8]/75">
              A fluid personal learning intelligence workspace for ambitious students.
              Record study sessions, reveal subject confidence across rolling 7-day
              windows, and refine your focus in a Warm Ivory study notebook — stored
              privately on your device.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={enterWorkspace}
                className="liquid-btn group inline-flex min-h-[56px] items-center gap-4 rounded-full px-8 py-4 font-display text-sm sm:text-base font-extrabold tracking-wide whitespace-nowrap shrink-0"
              >
                <span>Enter StudySprint</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>

              {sessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => navigate('log')}
                  className="liquid-glass inline-flex min-h-[56px] items-center rounded-full px-6 py-4 font-mono text-xs font-semibold uppercase tracking-wider text-[#F5F1E8] transition-all hover:border-[#D8F078]/50 hover:text-[#D8F078] whitespace-nowrap shrink-0"
                >
                  Log a Session
                </button>
              )}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-wider text-[#F5F1E8]/55">
              <span>Zero Login</span>
              <span className="text-[#FF7A3D]" aria-hidden="true">
                ·
              </span>
              <span>Local Persistence</span>
              <span className="text-[#C8B6FF]" aria-hidden="true">
                ·
              </span>
              <span>Rolling 7-Day Engine</span>
            </div>
          </motion.div>

          {/* Glossy Iridescent 3D Liquid Sculpture Stage */}
          <motion.div
            style={
              prefersReducedMotion
                ? undefined
                : { y: heroSculptureY, scale: heroSculptureScale }
            }
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 relative flex flex-col items-center justify-center will-change-transform"
          >
            {/* Floating Parallax Micro-Badge Top Right */}
            <motion.div
              style={prefersReducedMotion ? undefined : { x: heroOrbitX }}
              className="hidden sm:flex absolute -top-2 right-2 z-10 liquid-glass rounded-2xl px-4 py-2.5 items-center gap-3"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-[#D8F078]" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#F5F1E8]/55">
                  Status
                </p>
                <p className="font-mono text-xs font-semibold text-[#D8F078] tabular-nums">
                  {sessions.length > 0 ? `${weeklyGoal.percent}% GOAL` : 'READY TO LOG'}
                </p>
              </div>
            </motion.div>

            <LiquidSculpture
              variant="hero"
              percent={sessions.length > 0 ? weeklyGoal.percent : 78}
              activeDays={sessions.length > 0 ? consistency.activeDays : 5}
              sessionCount={sessions.length}
              reducedMotion={prefersReducedMotion}
            />

            {/* Floating Bottom Capsule */}
            <div className="liquid-glass rounded-full px-5 py-2.5 flex items-center gap-4 font-mono text-[11px] text-[#F5F1E8]/75">
              <span className="text-[#C8B6FF] uppercase tracking-widest">
                Fluid Core
              </span>
              <span aria-hidden="true" className="text-[#F5F1E8]/25">
                /
              </span>
              <span className="tabular-nums text-[#F5F1E8]">
                {sessions.length > 0
                  ? `${sessions.length} saved ${sessions.length === 1 ? 'session' : 'sessions'}`
                  : 'Private browser ledger'}
              </span>
            </div>
          </motion.div>
        </div>

        {/* Continuous Scroll Cue */}
        <div className="mt-10 lg:mt-14 flex items-center justify-between border-t border-white/10 pt-5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F5F1E8]/50">
          <span className="inline-flex items-center gap-2">
            <ArrowDown className="h-3.5 w-3.5 text-[#FF7A3D]" />
            Scroll to morph the observatory
          </span>
          <span className="hidden sm:inline text-[#C8B6FF]">
            Violet · Coral · Orange · Lime
          </span>
        </div>
      </section>

      {/* SECTION 2: STICKY SCROLL-DRIVEN TRANSFORMATION STORY */}
      <section
        ref={storyRef}
        aria-label="How StudySprint works"
        className="relative z-10 mx-auto max-w-[1260px] px-5 sm:px-8 py-16 lg:py-24"
      >
        <ViewportReveal className="max-w-2xl mb-14">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#C8B6FF]">
            Fluid Architecture · Scroll Experience
          </p>
          <h2 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold leading-[1.02] tracking-tight text-[#F5F1E8]">
            One living engine shaping every study decision.
          </h2>
        </ViewportReveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Scrolling Chapters */}
          <div className="lg:col-span-7 space-y-12 lg:space-y-24">
            {STORY_CHAPTERS.map((chapter, idx) => (
              <ViewportReveal
                key={chapter.index}
                direction={idx % 2 === 0 ? 'left' : 'up'}
              >
                <ParallaxFloat offset={idx === 1 ? 16 : 12}>
                  <article className="liquid-glass rounded-[30px] p-7 sm:p-9 relative overflow-hidden">
                    {/* Ambient corner sheen */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-20 -right-20 h-48 w-48 rounded-full opacity-25 blur-2xl"
                      style={{ background: chapter.accent }}
                    />

                    <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                      <div className="max-w-lg">
                        <p
                          className="font-mono text-xs font-semibold uppercase tracking-[0.16em]"
                          style={{ color: chapter.accent }}
                        >
                          {chapter.index} / {chapter.tag}
                        </p>
                        <h3 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold leading-tight text-[#F5F1E8]">
                          {chapter.title}
                        </h3>
                        <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#F5F1E8]/75">
                          {chapter.body}
                        </p>

                        <div className="mt-6 inline-flex items-center gap-3 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2 font-mono text-[11px] uppercase tracking-wider">
                          <span className="text-[#F5F1E8]/55">{chapter.metricLabel}</span>
                          <span style={{ color: chapter.accent }} className="font-semibold">
                            {chapter.metricValue}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <LiquidProgressRing
                          percent={chapter.ringPercent}
                          size={76}
                          strokeWidth={5}
                          color={chapter.ringColor}
                        />
                      </div>
                    </div>
                  </article>
                </ParallaxFloat>
              </ViewportReveal>
            ))}
          </div>

          {/* Right Sticky Morphing Liquid Core (Desktop sticky, mobile clean inline) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="liquid-glass-strong rounded-[34px] p-7 sm:p-8 relative overflow-hidden">
              {/* Evolving Scroll-Driven Aura inside Sticky Chamber */}
              <motion.div
                aria-hidden="true"
                style={
                  prefersReducedMotion
                    ? undefined
                    : { x: stageGlowX, scale: stageGlowScale }
                }
                className="pointer-events-none absolute -inset-12 opacity-30 blur-3xl will-change-transform"
              >
                <div
                  className="h-full w-full rounded-full transition-colors duration-500"
                  style={{
                    background: `radial-gradient(circle at 50% 45%, ${currentChapter.accent} 0%, rgba(139,92,246,0.45) 45%, rgba(11,10,18,0) 74%)`,
                  }}
                />
              </motion.div>

              <div className="relative z-10">
                <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em]">
                  <span className="text-[#F5F1E8]/60">LIVE MORPH STAGE</span>
                  <span style={{ color: currentChapter.accent }}>
                    {currentChapter.index} / {currentChapter.tag}
                  </span>
                </div>

                {/* Morphing Liquid Sculpture tied directly to scroll progress */}
                <div className="my-5 flex justify-center">
                  <motion.div
                    style={
                      prefersReducedMotion ? undefined : { rotate: stageRibbonRotate }
                    }
                    className="w-full max-w-[300px]"
                  >
                    <LiquidSculpture
                      variant="hero"
                      percent={currentChapter.ringPercent}
                      activeDays={activeStage === 0 ? 4 : activeStage === 1 ? 6 : 7}
                      sessionCount={sessions.length || 5}
                      reducedMotion={prefersReducedMotion}
                      scrollProgress={prefersReducedMotion ? undefined : smoothStory}
                    />
                  </motion.div>
                </div>

                {/* Scroll-linked Progress Bar */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between font-mono text-[11px] text-[#F5F1E8]/70">
                    <span>Transformation Progress</span>
                    <span className="tabular-nums text-[#D8F078]">
                      Phase {activeStage + 1} of 3
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      style={
                        prefersReducedMotion
                          ? { width: '100%' }
                          : { width: stageBarWidth }
                      }
                      className="h-full rounded-full"
                      transition={{ duration: 0.2 }}
                    >
                      <div
                        className="h-full w-full rounded-full"
                        style={{
                          background:
                            'linear-gradient(90deg, #8B5CF6 0%, #FF5470 50%, #D8F078 100%)',
                        }}
                      />
                    </motion.div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={enterWorkspace}
                  className="liquid-btn mt-6 w-full min-h-[48px] rounded-full px-6 py-3 font-display text-sm font-extrabold tracking-wide inline-flex items-center justify-center gap-3"
                >
                  <span>Launch Workspace Now</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: CONTINUOUS FLUID THRESHOLD INTO APP */}
      <section className="relative z-10 mx-auto max-w-[1260px] px-5 sm:px-8 pb-20 pt-6">
        <ViewportReveal direction="scale">
          <div className="liquid-glass-coral rounded-[36px] p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative overflow-hidden">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#D8F078]">
                Ready When You Are · No Sign-Up Required
              </p>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.02] tracking-tight text-[#F5F1E8]">
                Step inside StudySprint and turn study hours into clarity.
              </h2>
            </div>

            <button
              type="button"
              onClick={enterWorkspace}
              className="liquid-btn group inline-flex min-h-[58px] items-center justify-center gap-4 rounded-full px-9 py-4 font-display text-base font-extrabold tracking-wide whitespace-nowrap shrink-0"
            >
              <span>Enter StudySprint</span>
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </ViewportReveal>
      </section>

      {/* Quiet Footer Colophon */}
      <footer className="relative z-10 mx-auto max-w-[1260px] border-t border-white/10 px-5 sm:px-8 py-7 flex flex-wrap items-center justify-between gap-4 font-mono text-xs text-[#F5F1E8]/50">
        <span className="font-display font-bold tracking-wider text-[#F5F1E8]/85">
          STUDYSPRINT<span className="text-[#FF7A3D]">.</span>
        </span>
        <span>Personal Learning Intelligence · Private Local Browser Storage</span>
      </footer>
    </div>
  );
}
