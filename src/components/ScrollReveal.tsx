import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { useStudy } from '../context/StudyContext';

/**
 * Scroll-linked parallax floating container.
 * Subtly shifts a floating widget vertically relative to viewport scroll progress
 * without ever clipping, overlapping controls, or hurting scroll responsiveness.
 */
export function ParallaxFloat({
  children,
  offset = 18,
  className = '',
}: {
  children: React.ReactNode;
  offset?: number;
  className?: string;
}) {
  const { prefersReducedMotion } = useStudy();
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }} className="will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Viewport-triggered scroll reveal (uses IntersectionObserver via Framer Motion whileInView).
 * Supports directional slide + settle for headings, progress tracks, and charts.
 */
export function ViewportReveal({
  children,
  direction = 'up',
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  direction?: 'up' | 'left' | 'right' | 'scale';
  delay?: number;
  className?: string;
}) {
  const { prefersReducedMotion } = useStudy();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const initial =
    direction === 'left'
      ? { opacity: 0, x: -24 }
      : direction === 'right'
        ? { opacity: 0, x: 24 }
        : direction === 'scale'
          ? { opacity: 0, scale: 0.96, y: 14 }
          : { opacity: 0, y: 20 };

  return (
    <motion.div
      initial={initial}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
