import React from 'react';

interface SoundWaveIndicatorProps {
  active: boolean;
  color?: string;
  compact?: boolean;
}

const DELAYS = ['0ms', '140ms', '280ms', '90ms', '210ms'];

export function SoundWaveIndicator({
  active,
  color = '#D8F078',
  compact = false,
}: SoundWaveIndicatorProps) {
  if (!active) return null;

  return (
    <span
      data-testid="alarm-sound-wave"
      aria-label="Alarm playing"
      role="status"
      className={`inline-flex items-end gap-[3px] shrink-0 ${compact ? 'h-4' : 'h-5'}`}
    >
      {DELAYS.map((delay, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className={`sound-wave-bar rounded-full ${compact ? 'w-[2.5px]' : 'w-[3px]'}`}
          style={{
            backgroundColor: color,
            animationDelay: delay,
          }}
        />
      ))}
    </span>
  );
}
