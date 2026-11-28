import { Clock } from "lucide-react";

interface ActionData {
    description: string;
    start_time: string;
    end_time: string;
    steps: { index: number; description: string; timestamp: string }[];
    focus_checks: { index: number; message: string; timestamp: string }[];
}

interface Point {
    x: number;
    y: number;
}

interface TimelineEvent {
    kind: "cap" | "step";
    label: string;
    timestamp: string;
    min: number;
}

interface CheckEvent {
    kind: "check";
    label: string;
    timestamp: string;
    min: number;
}

interface Segment {
    a: TimelineEvent;
    b: TimelineEvent;
    checks: CheckEvent[];
}

const actions: ActionData[] = [
  {
    description: "Finish the exercises of chapters 3 and 2.",
    start_time: "14:00",
    end_time: "16:30",
    steps: [
      { index: 0, description: "finish the exercises of chapter 2", timestamp: "14:15" },
      { index: 1, description: "finish the exercises of chapter 3", timestamp: "15:45" },
    ],
    focus_checks: [
      { index: 0, message: "Nice start. Are you still there?", timestamp: "14:30" },
      { index: 1, message: "Doing great so far. keep focus!", timestamp: "15:00" },
      { index: 2, message: "You got this. one more check in!", timestamp: "15:20" },
      { index: 3, message: "Well done! You crushed this session!", timestamp: "16:15" },
    ],
  },
];

// ---- time <-> pixel helpers -------------------------------------------------

function toMinutes(timestamp: string): number {
  const [h, m] = timestamp.split(":").map(Number);
  return h * 60 + m;
}

function cubicPoint(p0: Point, c1: Point, c2: Point, p3: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt ** 3 * p0.x + 3 * mt ** 2 * t * c1.x + 3 * mt * t ** 2 * c2.x + t ** 3 * p3.x,
    y: mt ** 3 * p0.y + 3 * mt ** 2 * t * c1.y + 3 * mt * t ** 2 * c2.y + t ** 3 * p3.y,
  };
}

const SPINE_X = 26;
const BULGE = 50;
const RAIL_WIDTH = SPINE_X + BULGE + 18;
const PAD_TOP = 26;
const PAD_BOTTOM = 26;
const NODE_GAP = 15;
const CHECK_R = 4.95; // half-diagonal of the 7px rotated square

function buildTimeline(action: ActionData) {
  const startMin = toMinutes(action.start_time);
  const endMin = toMinutes(action.end_time);
  const span = Math.max(endMin - startMin, 1);
  const pxPerMin = Math.max(1.6, Math.min(3, 360 / span));
  const height = PAD_TOP + PAD_BOTTOM + span * pxPerMin;
  const y = (min: number) => PAD_TOP + (min - startMin) * pxPerMin;

  const majors = ([
    {
        kind: "cap",
        label: "Session start",
        timestamp: action.start_time,
        min: startMin
    },
    ...action.steps.map((s) => ({
      kind: "step",
      label: s.description,
      timestamp: s.timestamp,
      min: toMinutes(s.timestamp),
    })),
    {
        kind: "cap",
        label: "Session end",
        timestamp: action.end_time,
        min: endMin
    },
  ] as TimelineEvent[]).sort((a, b) => a.min - b.min);

  const minors: CheckEvent[] = action.focus_checks
    .map((c) => (
        {
            kind: "check" as const,
            label: c.message,
            timestamp: c.timestamp,
            min: toMinutes(c.timestamp)
        }
    ))
    .sort((a, b) => a.min - b.min);

  const segments: Segment[] = majors.slice(0, -1).map((a, i) => {
    const b = majors[i + 1];
    const checks = minors.filter((c) => c.min > a.min && c.min < b.min);
    return { a, b, checks };
  });

  return { height, y, majors, segments };
}

// ---- presentation ------------------------------------------------------------

function ActionTimelineItem({ action }: { action: ActionData }) {
  const { height, y, majors, segments } = buildTimeline(action);
  const topY = y(majors[0].min);
  const bottomY = y(majors[majors.length - 1].min);

  return (
    <article className="ft-card ft-animate overflow-hidden rounded-2xl">
      <header className="space-y-3 px-5 py-4" style={{ borderBottom: "1px solid var(--ft-line)" }}>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <h2 className="ft-title">{action.description}</h2>
          <span className="ft-badge inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1">
            <Clock className="size-3" aria-hidden="true" />
            {action.start_time} – {action.end_time}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <svg width="10" height="10" aria-hidden="true">
              <circle cx="5" cy="5" r="4" className="ft-node-step" />
            </svg>
            <span className="ft-legend">Step</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="10" height="10" aria-hidden="true">
              <rect x="1.5" y="1.5" width="7" height="7" className="ft-node-check" transform="rotate(45 5 5)" />
            </svg>
            <span className="ft-legend">Focus check-in</span>
          </span>
        </div>
      </header>

      <div className="relative px-5 py-5" style={{ minHeight: height }}>
        <svg
          width={RAIL_WIDTH}
          height={height}
          className="absolute left-5 top-5 overflow-visible"
          aria-hidden="true"
        >
          {/* main spine — the step timeline */}
          <line x1={SPINE_X} y1={topY} x2={SPINE_X} y2={bottomY} className="ft-spine" />

          {/* secondary pulse rail — the check-in timeline, embedded between step nodes */}
          {segments
            .filter((s) => s.checks.length > 0)
            .map((seg, i) => {
              const p0 = { x: SPINE_X, y: y(seg.a.min) };
              const p3 = { x: SPINE_X, y: y(seg.b.min) };
              const c1 = { x: SPINE_X + BULGE, y: p0.y + (p3.y - p0.y) * 0.33 };
              const c2 = { x: SPINE_X + BULGE, y: p0.y + (p3.y - p0.y) * 0.66 };
              return (
                <path
                  key={`arc-${i}`}
                  d={`M ${p0.x} ${p0.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p3.x} ${p3.y}`}
                  className="ft-arc"
                />
              );
            })}

          {/* check-in nodes riding the pulse rail */}
          {segments
            .filter((s) => s.checks.length > 0)
            .flatMap((seg, si) => {
              const p0 = { x: SPINE_X, y: y(seg.a.min) };
              const p3 = { x: SPINE_X, y: y(seg.b.min) };
              const c1 = { x: SPINE_X + BULGE, y: p0.y + (p3.y - p0.y) * 0.33 };
              const c2 = { x: SPINE_X + BULGE, y: p0.y + (p3.y - p0.y) * 0.66 };
              const span = seg.b.min - seg.a.min;
              return seg.checks.map((check, ci) => {
                const t = (check.min - seg.a.min) / span;
                const pt = cubicPoint(p0, c1, c2, p3, t);
                return (
                  <rect
                    key={`check-${si}-${ci}`}
                    x={pt.x - 3.5}
                    y={pt.y - 3.5}
                    width="7"
                    height="7"
                    className="ft-node-check"
                    transform={`rotate(45 ${pt.x} ${pt.y})`}
                  />
                );
              });
            })}

          {/* major nodes — session caps and steps */}
          {majors.map((m, i) =>
            m.kind === "step" ? (
              <circle key={`major-${i}`} cx={SPINE_X} cy={y(m.min)} r="6" className="ft-node-step" />
            ) : (
              <circle key={`major-${i}`} cx={SPINE_X} cy={y(m.min)} r="3" className="ft-node-cap" />
            )
          )}
        </svg>

        {/* labels — each anchored to its own node, same coordinate space as the rail */}
        <div className="absolute left-5 right-5 top-5" style={{ height }}>
          {majors.map((m, i) => (
            <div
              key={`label-major-${i}`}
              className="absolute"
              style={{
                top: y(m.min),
                left: SPINE_X + (m.kind === "step" ? 6 : 3) + NODE_GAP,
                right: 0,
                transform: "translateY(-50%)",
                animationDelay: `${i * 40}ms`,
              }}
            >
              {m.kind === "step" ? (
                <div className="flex items-baseline gap-2">
                  <span className="ft-step-time shrink-0">{m.timestamp}</span>
                  <p className="ft-step-text">{m.label}</p>
                </div>
              ) : (
                <p className="ft-cap-text">
                  {m.label} · {m.timestamp}
                </p>
              )}
            </div>
          ))}

          {segments.flatMap((seg, si) => {
            const p0y = y(seg.a.min);
            const p3y = y(seg.b.min);
            const span = seg.b.min - seg.a.min;
            const p0 = { x: SPINE_X, y: p0y };
            const p3 = { x: SPINE_X, y: p3y };
            const c1 = { x: SPINE_X + BULGE, y: p0y + (p3y - p0y) * 0.33 };
            const c2 = { x: SPINE_X + BULGE, y: p0y + (p3y - p0y) * 0.66 };
            return seg.checks.map((check, ci) => {
              const t = (check.min - seg.a.min) / span;
              const pt = cubicPoint(p0, c1, c2, p3, t);
              return (
                <div
                  key={`label-check-${si}-${ci}`}
                  className="absolute"
                  style={{
                    top: pt.y,
                    left: pt.x + CHECK_R + NODE_GAP,
                    right: 0,
                    transform: "translateY(-50%)",
                  }}
                >
                  <div className="flex items-baseline gap-2">
                    <span className="ft-check-time shrink-0">{check.timestamp}</span>
                    <p className="ft-check-text">{check.label}</p>
                  </div>
                </div>
              );
            });
          })}
        </div>
      </div>

      <style>{`
        .ft-card {
          --ft-ink: var(--background);
          --ft-panel: var(--card);
          --ft-line: var(--border);
          --ft-paper: var(--foreground);
          --ft-muted: var(--muted-foreground);
          --ft-muted-2: color-mix(in oklab, var(--muted-foreground) 65%, transparent);
          --ft-mint: #10b981;
          --ft-amber: #f59e0b;
          background: var(--ft-panel);
          border: 1px solid var(--ft-line);
          box-shadow: 0 1px 2px rgb(0 0 0 / 0.05);
        }
        .ft-title {
          color: var(--ft-paper);
          font-weight: 600;
          font-size: 15px;
          letter-spacing: -0.01em;
          line-height: 1.35;
        }
        .ft-badge {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 11px;
          color: var(--ft-muted);
          background: var(--muted);
          border: 1px solid var(--ft-line);
        }
        .ft-legend {
          font-size: 10.5px;
          color: var(--ft-muted-2);
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }
        .ft-step-time {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 10.5px;
          font-weight: 600;
          color: var(--ft-mint);
        }
        .ft-step-text {
          color: var(--ft-paper);
          font-size: 13px;
          font-weight: 500;
          line-height: 1.35;
        }
        .ft-check-time {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 10px;
          font-weight: 500;
          color: var(--ft-amber);
          opacity: 0.85;
        }
        .ft-check-text {
          color: var(--ft-muted);
          font-size: 11.5px;
          font-weight: 400;
          line-height: 1.3;
        }
        .ft-cap-text {
          color: var(--ft-muted-2);
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-weight: 500;
        }
        .ft-spine {
          stroke: var(--ft-line);
          stroke-width: 2;
        }
        .ft-arc {
          stroke: color-mix(in srgb, var(--ft-amber) 45%, transparent);
          stroke-width: 1.5;
          stroke-dasharray: 1.5 5;
          stroke-linecap: round;
          fill: none;
        }
        .ft-node-step {
          fill: var(--ft-panel);
          stroke: var(--ft-mint);
          stroke-width: 2.25;
        }
        .ft-node-cap {
          fill: var(--ft-ink);
          stroke: var(--ft-muted-2);
          stroke-width: 1.5;
        }
        .ft-node-check {
          fill: var(--ft-panel);
          stroke: var(--ft-amber);
          stroke-width: 1.75;
        }
        .ft-animate {
          animation: ft-rise 0.5s ease-out both;
        }
        @keyframes ft-rise {
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .ft-animate {
            animation: none;
          }
        }
      `}</style>
    </article>
  );
}

export function ActionTimeLine() {
  return (
    <div className="max-w-2xl space-y-4 p-6">
      {actions.map((action, i) => (
        <ActionTimelineItem key={i} action={action} />
      ))}
    </div>
  );
}