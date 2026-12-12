// Small presentational pieces shared by the tables, cards and detail dialog.
import { deltaTone, formatDeltaBadge, DELTA_BADGE_CLASSES } from "./format";

export const TAG_STYLES = {
  Breakout: "bg-brand-light text-brand-dark border-brand/30",
  "Volume Surge": "bg-gold-light text-gold-dark border-gold/30",
  "Above-Avg Volume": "bg-gold-light/60 text-gold-dark border-gold/20",
  "Big Mover": "bg-down-soft text-down border-down/30",
  Momentum: "bg-up-soft text-up border-up/30",
  Steady: "bg-card-alt text-ink-faint border-line",
};

const ARROWS = { positive: "▲", negative: "▼", neutral: "■" };

export function Logo({ className = "h-8 w-8" }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" className="fill-card-alt" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" className="stroke-line" />
      <path
        d="M6 21l6-6 4 4 9-9"
        fill="none"
        className="stroke-brand"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="10" r="2.2" className="fill-up" />
    </svg>
  );
}

export function ScoreBar({ score }) {
  const value = Math.round(score || 0);
  const color = value > 70 ? "bg-brand" : value > 40 ? "bg-gold" : "bg-ink-faint/50";
  return (
    <div className="flex items-center gap-2">
      <div
        className="w-16 h-1.5 rounded-full bg-card-alt overflow-hidden"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-label="Attention score"
      >
        <div className={`h-full ${color}`} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      <span className="num text-[13px] font-semibold text-ink">{value}</span>
    </div>
  );
}

export function DeltaBadge({ delta, deltaPercent }) {
  const tone = deltaTone(delta);
  if (delta == null) {
    return <span className="text-[12.5px] text-ink-faint">—</span>;
  }
  return (
    <span
      className={`num inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[12px] font-medium whitespace-nowrap ${DELTA_BADGE_CLASSES[tone]}`}
    >
      <span aria-hidden="true" className="text-[8px]">
        {ARROWS[tone]}
      </span>
      {formatDeltaBadge(delta, deltaPercent)}
    </span>
  );
}

export function TagList({ tags }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Signals">
      {(tags || []).map((tag) => (
        <li
          key={tag}
          className={`text-[11px] font-medium rounded-md px-1.5 py-0.5 border whitespace-nowrap ${TAG_STYLES[tag] || TAG_STYLES.Steady}`}
        >
          {tag}
        </li>
      ))}
    </ul>
  );
}

export function StaleChip() {
  return (
    <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-warn bg-warn-soft border border-warn/30 rounded px-1.5 py-0.5">
      stale
    </span>
  );
}
