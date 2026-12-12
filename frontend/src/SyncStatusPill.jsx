import { useEffect, useState } from "react";
import { formatAgo } from "./format";

const STATUS = {
  live: { label: "Live", dot: "bg-up", classes: "bg-up-soft text-up border-up/30" },
  delayed: { label: "Delayed", dot: "bg-warn", classes: "bg-warn-soft text-warn border-warn/30" },
  cached: { label: "Cached", dot: "bg-down", classes: "bg-down-soft text-down border-down/30" },
};

// Ticks its own clock so the "Xs ago" label stays live without re-rendering
// the rest of the dashboard every second.
export default function SyncStatusPill({ status, lastSyncedAt }) {
  const [, tick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const config = STATUS[status] || STATUS.live;
  const secondsAgo = lastSyncedAt
    ? Math.max(0, Math.floor((Date.now() - new Date(lastSyncedAt).getTime()) / 1000))
    : null;

  return (
    <span
      className={`num inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap ${config.classes}`}
      title={lastSyncedAt ? `Last synced ${new Date(lastSyncedAt).toLocaleString()}` : "No sync yet"}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot} ${status === "live" ? "animate-pulse" : ""}`} />
      {config.label}
      {secondsAgo != null && <span className="opacity-75">· {formatAgo(secondsAgo)}</span>}
    </span>
  );
}
