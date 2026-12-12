import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Sparkline from "./Sparkline";
import { CloseIcon, PlusIcon, TrashIcon, ExternalLinkIcon } from "./icons";
import { deltaTone, formatDeltaBadge, formatPrice, formatWhen, DELTA_BADGE_CLASSES } from "./format";
import { apiFetch, errorMessage, CONNECTION_ERROR } from "./api";
import { TagList, StaleChip } from "./ui";
import { useFocusTrap } from "./useFocusTrap";

function Stat({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10.5px] uppercase tracking-[0.12em] text-ink-faint mb-0.5">{label}</dt>
      <dd className="num text-[14px] font-medium text-ink truncate">{value}</dd>
    </div>
  );
}

function SectionHeading({ children }) {
  return (
    <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint mb-3">{children}</h3>
  );
}

// Finnhub reports market cap and shares outstanding in millions.
function formatMarketCap(millions) {
  if (millions == null) return null;
  const value = millions * 1e6;
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`;
  return `$${value.toFixed(0)}`;
}

function formatShares(millions) {
  if (millions == null) return null;
  if (millions >= 1000) return `${(millions / 1000).toFixed(2)}B`;
  return `${millions.toFixed(1)}M`;
}

function formatNewsDate(unixSeconds) {
  if (!unixSeconds) return null;
  return new Date(unixSeconds * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function NewsItem({ item }) {
  const meta = `${item.source}${formatNewsDate(item.datetime) ? ` · ${formatNewsDate(item.datetime)}` : ""}`;
  const body = (
    <>
      <p className="text-[13px] font-medium text-ink leading-snug mb-1">{item.headline}</p>
      <p className="text-[11.5px] text-ink-faint">{meta}</p>
    </>
  );
  // Demo-mode headlines have no URL: render them as plain text, not a link to nowhere.
  if (!item.url) {
    return <div className="rounded-lg border border-line p-3">{body}</div>;
  }
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-lg border border-line hover:border-brand/40 hover:bg-card-alt p-3 transition-colors"
    >
      {body}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

// Fetches its own detail payload on open (GET /stocks/:symbol), which both
// reads the delta since this symbol was last opened *and* checkpoints "now"
// as the new baseline server-side. Company insights load in parallel and
// are best-effort: a failure there hides that section only.
export default function StockDetailModal({
  symbol,
  token,
  onClose,
  onUnauthorized,
  onSelectSymbol,
  inWatchlist,
  onAdd,
  onRemove,
  pendingWatchlistAction,
}) {
  const [detail, setDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [insights, setInsights] = useState(null);
  const dialogRef = useFocusTrap(onClose);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setDetail(null);
    setInsights(null);

    (async () => {
      try {
        const res = await apiFetch(`/stocks/${encodeURIComponent(symbol)}`, { token });
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (!res.ok) throw new Error(await errorMessage(res, `Couldn't load ${symbol}`));
        const data = await res.json();
        if (!cancelled) setDetail(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof TypeError ? CONNECTION_ERROR : err.message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    (async () => {
      try {
        const res = await apiFetch(`/stocks/${encodeURIComponent(symbol)}/insights`, { token });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setInsights(data);
      } catch {
        // best-effort: that section just won't render
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [symbol, token, onUnauthorized]);

  const tone = detail ? deltaTone(detail.delta) : "neutral";
  const marketCap = insights ? formatMarketCap(insights.market_cap) : null;
  const shares = insights ? formatShares(insights.shares_outstanding) : null;
  const titleId = "stock-detail-title";

  return (
    <motion.div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-card shadow-2xl border border-line max-h-[90vh] sm:max-h-[85vh] overflow-y-auto outline-none"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      >
        <div className="sticky top-0 z-10 bg-card/95 backdrop-blur border-b border-line px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {insights?.logo && (
              <img
                src={insights.logo}
                alt={`${insights.name || symbol} logo`}
                className="h-9 w-9 rounded-lg object-contain bg-card-alt border border-line shrink-0"
              />
            )}
            <div className="min-w-0">
              <h2 id={titleId} className="font-display text-[17px] font-semibold text-ink tracking-tight truncate">
                {insights?.name || symbol}
              </h2>
              <p className="num text-[11.5px] text-ink-faint tracking-wide">
                {symbol}
                {insights?.exchange ? ` · ${insights.exchange}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="h-10 w-10 rounded-full flex items-center justify-center text-ink-faint hover:text-ink hover:bg-card-alt transition-colors cursor-pointer shrink-0"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-5">
          {isLoading && (
            <div className="animate-pulse flex flex-col gap-3" aria-busy="true">
              <span className="sr-only">Loading {symbol}…</span>
              <div className="h-8 w-32 rounded bg-card-alt" />
              <div className="h-4 w-48 rounded bg-card-alt" />
              <div className="h-24 rounded bg-card-alt" />
            </div>
          )}

          {!isLoading && error && (
            <p role="alert" className="text-[13px] text-down bg-down-soft border border-down/30 rounded-lg px-3 py-2.5">
              {error}
            </p>
          )}

          {!isLoading && detail && (
            <>
              <div className="flex items-end justify-between gap-4 mb-1">
                <span className="num text-[30px] font-semibold text-ink leading-none">{formatPrice(detail.current_price)}</span>
                {detail.is_stale && <StaleChip />}
              </div>

              <p className="text-[13px] text-ink-soft mb-5">
                {detail.last_viewed_at ? (
                  <>
                    Since you last opened this on{" "}
                    <span className="font-medium text-ink">{formatWhen(detail.last_viewed_at)}</span>:{" "}
                    <span
                      className={`num inline-flex items-center rounded-md border px-1.5 py-0.5 text-[12px] font-medium ${DELTA_BADGE_CLASSES[tone]}`}
                    >
                      {formatDeltaBadge(detail.delta, detail.delta_percent)}
                    </span>
                  </>
                ) : (
                  "First time you've opened this stock. Next time you'll see what changed since now."
                )}
              </p>

              <div className="mb-5 rounded-lg border border-line bg-paper/60 p-3 overflow-hidden">
                <Sparkline
                  points={detail.trend_points}
                  delta={detail.delta}
                  lastUpdated={detail.last_updated}
                  width={420}
                  height={70}
                />
              </div>

              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-5">
                <Stat label="Open" value={formatPrice(detail.open)} />
                <Stat label="High" value={formatPrice(detail.high)} />
                <Stat label="Low" value={formatPrice(detail.low)} />
                <Stat label="Prev Close" value={formatPrice(detail.prev_close)} />
                <Stat label="Volume (est.)" value={detail.volume ?? "—"} />
                <Stat label="Attention" value={Math.round(detail.attention_score || 0)} />
              </dl>

              {detail.context_tags?.length > 0 && (
                <div className="mb-6">
                  <TagList tags={detail.context_tags} />
                </div>
              )}

              {insights && (insights.industry || insights.exchange || marketCap) && (
                <section className="mb-6 pt-5 border-t border-line">
                  <SectionHeading>About {insights.name || symbol}</SectionHeading>
                  <dl className="grid grid-cols-2 gap-4 mb-4">
                    <Stat label="Industry" value={insights.industry || "—"} />
                    <Stat label="Exchange" value={insights.exchange || "—"} />
                    <Stat label="Country" value={insights.country || "—"} />
                    <Stat label="IPO Date" value={insights.ipo || "—"} />
                    <Stat label="Market Cap" value={marketCap || "—"} />
                    <Stat label="Shares Out." value={shares || "—"} />
                  </dl>
                  {insights.website && (
                    <a
                      href={insights.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-dark hover:underline"
                    >
                      Visit website
                      <ExternalLinkIcon className="h-3 w-3" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  )}
                </section>
              )}

              {insights?.peers?.length > 0 && (
                <section className="mb-6">
                  <SectionHeading>Related Companies</SectionHeading>
                  <div className="flex flex-wrap gap-1.5">
                    {insights.peers.map((peer) => (
                      <button
                        type="button"
                        key={peer}
                        onClick={() => onSelectSymbol?.(peer)}
                        aria-label={`Open ${peer}`}
                        className="num rounded-md border border-line hover:border-brand/40 hover:bg-brand-light text-[12.5px] text-ink-soft hover:text-brand-dark px-2.5 min-h-[32px] transition-colors cursor-pointer"
                      >
                        {peer}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {insights?.news?.length > 0 && (
                <section className="mb-6">
                  <SectionHeading>Recent News</SectionHeading>
                  <div className="flex flex-col gap-2.5">
                    {insights.news.map((item, i) => (
                      <NewsItem key={item.url || `${item.headline}-${i}`} item={item} />
                    ))}
                  </div>
                </section>
              )}

              {inWatchlist ? (
                <button
                  type="button"
                  onClick={() => onRemove(symbol)}
                  disabled={pendingWatchlistAction}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-down/30 bg-down-soft hover:brightness-110 disabled:opacity-40 text-down text-[13.5px] font-semibold min-h-[44px] transition cursor-pointer"
                >
                  <TrashIcon className="h-4 w-4" />
                  {pendingWatchlistAction ? "Removing…" : "Remove from watchlist"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onAdd(symbol)}
                  disabled={pendingWatchlistAction}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand hover:brightness-110 disabled:opacity-40 text-on-brand text-[13.5px] font-semibold min-h-[44px] transition cursor-pointer"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  {pendingWatchlistAction ? "Adding…" : "Add to watchlist"}
                </button>
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
