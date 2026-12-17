import React from 'react';
import { motion, MotionValue, useMotionValue, useTransform } from 'motion/react';

interface LiquidSculptureProps {
  percent: number; // 0..100
  activeDays: number; // 0..7
  sessionCount: number;
  reducedMotion?: boolean;
  variant?: 'hero' | 'dashboard';
  scrollProgress?: MotionValue<number>;
}

/**
 * Glossy, iridescent 3D-inspired liquid sculpture crafted in lightweight SVG.
 * Features Fresnel specular highlights, organic morphing contours, floating droplets,
 * and an Acid Lime animated progress ring on the dashboard.
 * When linked to `scrollProgress`, the sculpture morphs scale, tilt, and orbital phase smoothly.
 */
export function LiquidSculpture({
  percent,
  activeDays,
  sessionCount,
  reducedMotion = false,
  variant = 'dashboard',
  scrollProgress,
}: LiquidSculptureProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const ringRadius = 92;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const fallbackProgress = useMotionValue(0);
  const activeProgress = scrollProgress ?? fallbackProgress;

  // Scroll-driven transforms when used in landing page sticky storytelling
  const scrollScale = useTransform(activeProgress, [0, 0.5, 1], [1, 1.12, 0.98]);
  const scrollRotate = useTransform(activeProgress, [0, 1], [0, 28]);
  const scrollInnerRotate = useTransform(activeProgress, [0, 1], [0, -44]);

  const sizeClass =
    variant === 'hero'
      ? 'w-full max-w-[460px] aspect-square'
      : 'w-[208px] h-[208px] sm:w-[232px] sm:h-[232px] shrink-0';

  const idSuffix = variant;

  return (
    <motion.div
      style={
        !reducedMotion && scrollProgress
          ? { scale: scrollScale, rotate: scrollRotate }
          : undefined
      }
      className={`relative flex items-center justify-center select-none will-change-transform ${sizeClass}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 280 280"
        className="w-full h-full overflow-visible"
        role="presentation"
      >
        <defs>
          {/* Main Glossy Iridescent 3D Liquid Sphere Gradient */}
          <radialGradient id={`liq-body-${idSuffix}`} cx="32%" cy="26%" r="74%">
            <stop offset="0%" stopColor="#FFF4EA" stopOpacity="0.95" />
            <stop offset="16%" stopColor="#FF7A3D" stopOpacity="0.96" />
            <stop offset="44%" stopColor="#FF5470" stopOpacity="0.92" />
            <stop offset="72%" stopColor="#7C4DFF" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#120E24" stopOpacity="0.98" />
          </radialGradient>

          {/* Secondary Iridescent Fresnel Rim Light */}
          <linearGradient id={`liq-rim-${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="35%" stopColor="#C8B6FF" stopOpacity="0.82" />
            <stop offset="68%" stopColor="#FF5470" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#D8F078" stopOpacity="0.85" />
          </linearGradient>

          {/* Translucent Specular Glass Reflection Dome */}
          <linearGradient id={`liq-gloss-${idSuffix}`} x1="15%" y1="0%" x2="65%" y2="85%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.78" />
            <stop offset="42%" stopColor="#FFE4F2" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          {/* Liquid Chrome Droplet Gradient */}
          <radialGradient id={`liq-drop-${idSuffix}`} cx="32%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="38%" stopColor="#C8B6FF" stopOpacity="0.9" />
            <stop offset="85%" stopColor="#7C4DFF" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#1B1536" stopOpacity="0.95" />
          </radialGradient>

          {/* Soft Ambient Under-Glow */}
          <radialGradient id={`liq-halo-${idSuffix}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#FF5470" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#0B0A12" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Atmospheric halo behind sculpture */}
        <circle cx="140" cy="140" r="128" fill={`url(#liq-halo-${idSuffix})`} />

        {/* Outer iridescent glass orbital ring */}
        <ellipse
          cx="140"
          cy="140"
          rx="122"
          ry="48"
          fill="none"
          stroke={`url(#liq-rim-${idSuffix})`}
          strokeWidth="1.4"
          strokeOpacity="0.55"
          transform="rotate(-24 140 140)"
          className={reducedMotion ? '' : 'animate-slow-orbit'}
          style={{ transformOrigin: '140px 140px' }}
        />

        {/* Progress Track Ring */}
        <circle
          cx="140"
          cy="140"
          r={ringRadius}
          fill="none"
          stroke="rgba(200,182,255,0.16)"
          strokeWidth="3"
        />

        {/* Animated Acid Lime / Liquid Orange Progress Arc */}
        <circle
          cx="140"
          cy="140"
          r={ringRadius}
          fill="none"
          stroke={clamped >= 100 || variant === 'dashboard' ? '#D8F078' : '#C8B6FF'}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={variant === 'hero' ? circumference * 0.24 : dashOffset}
          transform="rotate(-90 140 140)"
          style={{
            transition: 'stroke-dashoffset 650ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />

        {/* Sculptural Organic Glossy 3D Liquid Core */}
        <motion.g
          style={
            !reducedMotion && scrollInnerRotate
              ? { rotate: scrollInnerRotate, transformOrigin: '140px 140px' }
              : { transformOrigin: '140px 140px' }
          }
          className={reducedMotion ? '' : 'animate-gentle-float'}
        >
          {/* Main morphing iridescent body */}
          <path
            d="M140 62 C184 58, 214 92, 210 138 C206 184, 174 218, 132 214 C90 210, 64 176, 68 132 C72 88, 96 66, 140 62 Z"
            fill={`url(#liq-body-${idSuffix})`}
            stroke={`url(#liq-rim-${idSuffix})`}
            strokeWidth="1.8"
          />

          {/* Internal fluid caustic wave ribbon */}
          <path
            d="M84 146 C104 114, 152 108, 194 134 C172 174, 122 186, 84 146 Z"
            fill="rgba(200, 182, 255, 0.24)"
          />

          {/* Top-left glossy glass specular highlight */}
          <ellipse
            cx="116"
            cy="102"
            rx="38"
            ry="20"
            fill={`url(#liq-gloss-${idSuffix})`}
            transform="rotate(-28 116 102)"
          />

          {/* Secondary pinpoint catchlight */}
          <circle cx="96" cy="96" r="6.5" fill="rgba(255,255,255,0.72)" />

          {/* Lower Acid Lime caustic bounce light */}
          <ellipse
            cx="166"
            cy="182"
            rx="24"
            ry="9"
            fill="rgba(216,240,120,0.34)"
            transform="rotate(-24 166 182)"
          />
        </motion.g>

        {/* Floating Satellite Glossy Droplets */}
        <circle cx="232" cy="94" r="9" fill={`url(#liq-drop-${idSuffix})`} />
        <circle cx="229" cy="91" r="2.5" fill="rgba(255,255,255,0.85)" />

        <circle cx="52" cy="188" r="6.5" fill="#FF7A3D" fillOpacity="0.92" />
        <circle cx="50" cy="186" r="2" fill="rgba(255,255,255,0.8)" />

        <circle cx="206" cy="216" r="5" fill="#D8F078" fillOpacity="0.9" />

        {/* 7-day cadence perimeter beads */}
        {Array.from({ length: 7 }).map((_, i) => {
          const angle = (-90 + i * (360 / 7)) * (Math.PI / 180);
          const cx = 140 + Math.cos(angle) * 112;
          const cy = 140 + Math.sin(angle) * 112;
          const active = variant === 'hero' ? i < 5 : i < activeDays;
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={active ? 4.2 : 2.2}
              fill={active ? '#D8F078' : 'rgba(200,182,255,0.28)'}
            />
          );
        })}

        {/* High-contrast frosted dark glass center readout on Dashboard */}
        {variant === 'dashboard' && (
          <g>
            <circle
              cx="140"
              cy="140"
              r="46"
              fill="rgba(11,10,18,0.76)"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.2"
            />
            <text
              x="140"
              y="138"
              textAnchor="middle"
              fill="#D8F078"
              fontFamily="JetBrains Mono, monospace"
              fontSize="26"
              fontWeight="600"
            >
              {clamped}%
            </text>
            <text
              x="140"
              y="156"
              textAnchor="middle"
              fill="#F5F1E8"
              fontFamily="JetBrains Mono, monospace"
              fontSize="9.5"
              letterSpacing="0.06em"
            >
              {sessionCount === 0 ? 'STANDBY' : `${activeDays}/7 DAYS`}
            </text>
          </g>
        )}
      </svg>
    </motion.div>
  );
}

/**
 * Glossy 3D Iridescent Collectible Orb for Achievements on Goals & Quests page.
 */
export function GlossyTrophyOrb({
  unlocked,
  seed = 0,
  reducedMotion = false,
}: {
  unlocked: boolean;
  seed?: number;
  reducedMotion?: boolean;
}) {
  const palettes = [
    { c1: '#FFF2E6', c2: '#FF7A3D', c3: '#FF5470', c4: '#7C4DFF' },
    { c1: '#F7FFE0', c2: '#D8F078', c3: '#8B5CF6', c4: '#231651' },
    { c1: '#F4EEFF', c2: '#C8B6FF', c3: '#FF5470', c4: '#2D1445' },
  ];
  const p = palettes[seed % palettes.length];
  const gid = `orb-${seed}-${unlocked ? 'on' : 'off'}`;

  return (
    <div className="relative h-14 w-14 shrink-0" aria-hidden="true">
      {unlocked && !reducedMotion && (
        <span className="pointer-events-none absolute inset-0 rounded-full border border-[#D8F078]/60 animate-celebration" />
      )}
      <svg viewBox="0 0 64 64" className="h-full w-full overflow-visible">
        <defs>
          <radialGradient id={gid} cx="32%" cy="28%" r="72%">
            {unlocked ? (
              <>
                <stop offset="0%" stopColor={p.c1} />
                <stop offset="28%" stopColor={p.c2} />
                <stop offset="68%" stopColor={p.c3} />
                <stop offset="100%" stopColor={p.c4} />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="rgba(200,182,255,0.22)" />
                <stop offset="55%" stopColor="rgba(30,26,48,0.85)" />
                <stop offset="100%" stopColor="rgba(11,10,18,0.95)" />
              </>
            )}
          </radialGradient>
        </defs>
        <circle
          cx="32"
          cy="32"
          r="24"
          fill={`url(#${gid})`}
          stroke={unlocked ? 'rgba(255,255,255,0.45)' : 'rgba(200,182,255,0.18)'}
          strokeWidth="1.2"
        />
        <ellipse
          cx="25"
          cy="22"
          rx="9"
          ry="5"
          fill={unlocked ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.16)'}
          transform="rotate(-26 25 22)"
        />
        {unlocked && (
          <ellipse
            cx="32"
            cy="32"
            rx="29"
            ry="11"
            fill="none"
            stroke="rgba(216,240,120,0.65)"
            strokeWidth="1.2"
            transform="rotate(-18 32 32)"
          />
        )}
      </svg>
    </div>
  );
}

/**
 * Animated SVG Progress Ring for Quests and Dashboard metrics.
 */
export function LiquidProgressRing({
  percent,
  size = 64,
  strokeWidth = 5,
  color = '#D8F078',
  label,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth * 2) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(200,182,255,0.16)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <span className="absolute font-mono text-xs font-semibold tabular-nums text-[#F5F1E8]">
        {label ?? `${clamped}%`}
      </span>
    </div>
  );
}
