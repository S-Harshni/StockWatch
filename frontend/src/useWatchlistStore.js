import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { apiFetch, errorMessage, CONNECTION_ERROR, UI_POLL_INTERVAL_MS } from "./api";

// The backend's market cache refreshes every 30s (POLL_INTERVAL_SECONDS in
// backend/app/config.py). Re-reading our own API costs nothing upstream, so
// the UI checks every few seconds to pick up a fresh cycle promptly.
export const POLL_INTERVAL_MS = UI_POLL_INTERVAL_MS;

/**
 * Single source of truth for watchlist data, shared by the Watchlist page
 * and the "Add to watchlist" action on the All Stocks page.
 *
 * The subtler bug this also closes: fetchWatchlist() runs on mount and every
 * POLL_INTERVAL_MS, and in dev, React StrictMode double-invokes effects --
 * so two overlapping /watchlist requests can be in flight at once, and
 * nothing guaranteed they'd *resolve* in the order they were sent. A stale
 * response landing after a fresher one would silently overwrite it. Every
 * network call here is stamped with a monotonically increasing request id;
 * a response is only applied if no newer request has been issued since.
 */
export function useWatchlistStore(token, onUnauthorized) {
  const [stocks, setStocks] = useState([]);
  const [dataStatus, setDataStatus] = useState("live");
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [lastVisitedAt, setLastVisitedAt] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const latestRequestId = useRef(0);

  const authedFetch = useCallback(
    (path, options = {}) => apiFetch(path, { ...options, token }),
    [token]
  );

  const applyPayload = useCallback((data) => {
    setStocks(data.stocks || []);
    setDataStatus(data.data_status);
    setLastSyncedAt(data.last_synced_at);
    setLastVisitedAt(data.last_visited_at);
  }, []);

  const fetchWatchlist = useCallback(async () => {
    const requestId = ++latestRequestId.current;
    try {
      const res = await authedFetch("/watchlist");
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (!res.ok) throw new Error(`Failed to load watchlist (${res.status})`);
      const data = await res.json();
      if (requestId !== latestRequestId.current) return; // superseded by a newer request
      applyPayload(data);
      setError(null);
    } catch (err) {
      if (requestId !== latestRequestId.current) return;
      setError(err instanceof TypeError ? CONNECTION_ERROR : err.message);
    } finally {
      if (requestId === latestRequestId.current) setIsLoading(false);
    }
  }, [authedFetch, onUnauthorized, applyPayload]);

  useEffect(() => {
    fetchWatchlist();
    const interval = setInterval(fetchWatchlist, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchWatchlist]);

  const addSymbol = useCallback(
    async (symbol) => {
      const requestId = ++latestRequestId.current;
      const res = await authedFetch("/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol }),
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (!res.ok) throw new Error(await errorMessage(res, `Couldn't add ${symbol}`));
      const data = await res.json();
      if (requestId === latestRequestId.current) applyPayload(data);
    },
    [authedFetch, applyPayload, onUnauthorized]
  );

  const removeSymbol = useCallback(
    async (symbol) => {
      // Optimistic: the row disappears the instant you click.
      setStocks((prev) => prev.filter((s) => s.symbol !== symbol));
      try {
        const requestId = ++latestRequestId.current;
        const res = await authedFetch(`/watchlist/${encodeURIComponent(symbol)}`, { method: "DELETE" });
        if (!res.ok) throw new Error(`Couldn't remove ${symbol}`);
        const data = await res.json();
        if (requestId === latestRequestId.current) applyPayload(data);
      } catch (err) {
        setError(err.message);
        fetchWatchlist(); // resync from server truth rather than trust the optimistic guess
        throw err;
      }
    },
    [authedFetch, applyPayload, fetchWatchlist]
  );

  // Attention Score drives what deserves a look, so it's always the sort
  // key -- computed once here, shared by every consumer.
  const sortedStocks = useMemo(
    () => [...stocks].sort((a, b) => (b.attention_score || 0) - (a.attention_score || 0)),
    [stocks]
  );

  return {
    stocks: sortedStocks,
    dataStatus,
    lastSyncedAt,
    lastVisitedAt,
    isLoading,
    error,
    setError,
    addSymbol,
    removeSymbol,
    refetch: fetchWatchlist,
  };
}
