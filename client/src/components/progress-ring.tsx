import { cn } from "@/lib/utils";

/**
 * A small ring for a percentage, in the goal's colour (--g) or the accent.
 * The number sits inside when the ring is big enough to hold it.
 */
export function ProgressRing({
  value,
  size = 28,
  stroke = 3,
  showLabel = false,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  showLabel?: boolean;
  className?: string;
}) {
  const v = Math.min(100, Math.max(0, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${Math.round(v)}% done`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          stroke="color-mix(in oklch, var(--g, var(--primary)) 15%, var(--muted))"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke="var(--g, var(--primary))"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          style={{ transition: "stroke-dashoffset 600ms cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      {showLabel && (
        <span className="tabular absolute text-[11px] font-semibold" style={{ fontSize: Math.max(10, size / 4.2) }}>
          {Math.round(v)}%
        </span>
      )}
    </span>
  );
}
