interface TimerRingProps {
  progress: number;
  phase: string;
}

export default function TimerRing({ progress, phase }: TimerRingProps) {
  const size = 260;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference * (1 - progress);

  const activeColor = 'var(--color-primary)';

  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        fill="none" stroke="var(--color-ring-bg)" strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        fill="none" stroke={phase === 'idle' ? 'var(--color-ring-bg)' : activeColor}
        strokeWidth={strokeWidth} strokeLinecap="round"
        strokeDasharray={circumference} strokeDashoffset={offset}
        className="timer-ring"
      />
    </svg>
  );
}
