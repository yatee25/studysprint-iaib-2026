import React from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { useStudy } from '../context/StudyContext';

/**
 * Scroll-linked atmospheric fluid light backdrop.
 * Large iridescent liquid shapes shift position, scale, and color emphasis
 * continuously as the user scrolls through the page.
 * Renders a serene static composition when reduced motion is preferred.
 */
export function LiquidBackdrop() {
  const { prefersReducedMotion } = useStudy();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 75,
    damping: 26,
    mass: 0.6,
  });

  // Parallax & scale transforms driven directly by scroll progress
  const violetY = useTransform(smoothProgress, [0, 1], ['-6%', '22%']);
  const violetX = useTransform(smoothProgress, [0, 1], ['0%', '-12%']);
  const violetScale = useTransform(smoothProgress, [0, 0.5, 1], [1, 1.18, 0.96]);

  const coralY = useTransform(smoothProgress, [0, 1], ['12%', '-18%']);
  const coralX = useTransform(smoothProgress, [0, 1], ['0%', '14%']);
  const coralScale = useTransform(smoothProgress, [0, 0.5, 1], [0.95, 1.15, 1.24]);

  const limeOpacity = useTransform(smoothProgress, [0, 0.45, 1], [0.07, 0.14, 0.2]);
  const limeY = useTransform(smoothProgress, [0, 1], ['28%', '-10%']);

  if (prefersReducedMotion) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden liquid-mesh"
      >
        <div
          className="absolute -top-44 right-[-10%] h-[560px] w-[560px] rounded-full opacity-22"
          style={{
            background:
              'radial-gradient(circle, rgba(139,92,246,0.52) 0%, rgba(255,84,112,0.22) 48%, rgba(11,10,18,0) 74%)',
          }}
        />
        <div
          className="absolute bottom-[-200px] left-[-8%] h-[520px] w-[520px] rounded-full opacity-18"
          style={{
            background:
              'radial-gradient(circle, rgba(255,122,61,0.48) 0%, rgba(200,182,255,0.2) 52%, rgba(11,10,18,0) 74%)',
          }}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden liquid-mesh"
    >
      {/* Electric Violet -> Iridescent Lavender Upper Fluid Pool */}
      <motion.div
        style={{ y: violetY, x: violetX, scale: violetScale }}
        className="absolute -top-44 right-[-8%] h-[620px] w-[620px] opacity-28 blur-3xl will-change-transform animate-liquid-morph"
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              'radial-gradient(circle at 38% 36%, rgba(139,92,246,0.72) 0%, rgba(200,182,255,0.34) 45%, rgba(11,10,18,0) 72%)',
          }}
        />
      </motion.div>

      {/* Hot Coral -> Liquid Orange Counter-Parallax Pool */}
      <motion.div
        style={{ y: coralY, x: coralX, scale: coralScale }}
        className="absolute top-[36%] left-[-12%] h-[560px] w-[560px] opacity-24 blur-3xl will-change-transform"
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              'radial-gradient(circle at 58% 45%, rgba(255,84,112,0.62) 0%, rgba(255,122,61,0.38) 46%, rgba(11,10,18,0) 74%)',
          }}
        />
      </motion.div>

      {/* Acid Lime Subtle Lower Horizon Wash that emerges as you scroll deeper */}
      <motion.div
        style={{ y: limeY, opacity: limeOpacity }}
        className="absolute bottom-[-220px] right-[14%] h-[480px] w-[580px] blur-3xl will-change-transform"
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(216,240,120,0.52) 0%, rgba(139,92,246,0.22) 55%, rgba(11,10,18,0) 76%)',
          }}
        />
      </motion.div>
    </div>
  );
}
