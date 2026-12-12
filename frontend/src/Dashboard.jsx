import { useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import WatchlistTable from "./WatchlistTable";
import AllStocksTable from "./AllStocksTable";
import StockDetailModal from "./StockDetailModal";
import SyncStatusPill from "./SyncStatusPill";
import NotifierButton from "./NotifierButton";
import AmbientBackground from "./AmbientBackground";
import ThemeToggle from "./ThemeToggle";
import { Logo, DeltaBadge } from "./ui";
import { formatPrice, formatWhen } from "./format";
import { useApiHealth } from "./useApiHealth";
import { useWatchlistStore } from "./useWatchlistStore";
import { useStockUniverse } from "./useStockUniverse";
import { useNotificationPermission } from "./useNotificationPermission";
import { useAlertsEnabled } from "./useAlertsEnabled";
import { useStockAlerts } from "./useStockAlerts";
import { PlusIcon, LogoutIcon } from "./icons";

const TABS = [
  { key: "all", label: "All Stocks" },
  { key: "watchlist", label: "My Watchlist" },
];

function TableSkeleton() {
  return (
    <div className="rounded-xl border border-line bg-card shadow-card overflow-hidden" aria-busy="true">
      <span className="sr-only">Loading stocks…</span>
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="flex items-center gap-4 px-5 py-4 border-b border-line last:border-0 animate-pulse">
          <div className="h-3.5 w-14 rounded bg-card-alt" />
          <div className="h-3.5 w-16 rounded bg-card-alt ml-auto" />
          <div className="h-3.5 w-20 rounded bg-card-alt hidden sm:block" />
          <div className="h-6 w-24 rounded bg-card-alt hidden sm:block" />
          <div className="h-3.5 w-10 rounded bg-card-alt" />
        </div>
      ))}
    </div>
  );
}

function PulseTile({ label, children, className = "" }) {
  return (
    <div className={`rounded-xl border border-line bg-card/90 backdrop-blur shadow-card p-4 min-w-0 ${className}`}>
      <p className="text-[11px] uppercase tracking-[0.14em] text-ink-faint mb-2">{label}</p>
      {children}
    </div>
  );
}

// A bento strip of facts derived from the live watchlist payload: nothing
// here is invented, each tile is a reduction over store.stocks.
function MarketPulse({ stocks, lastVisitedAt, demoMode, onSelect }) {
  const top = stocks[0];
  const mover = useMemo(
    () =>
      stocks
        .filter((s) => s.delta_percent != null && s.delta_percent !== 0)
        .reduce((best, s) => (!best || Math.abs(s.delta_percent) > Math.abs(best.delta_percent) ? s : best), null),
    [stocks]
  );
  const flagged = stocks.filter((s) => (s.context_tags || []).some((t) => t !== "Steady")).length;

  return (
    <section aria-label="Watchlist summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
      <PulseTile label="Top attention" className="col-span-2 lg:col-span-1">
        {top ? (
          <button
            type="button"
            onClick={() => onSelect(top.symbol)}
            className="text-left w-full cursor-pointer group"
            aria-label={`Open ${top.symbol}, attention score ${Math.round(top.attention_score)}`}
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="font-display text-[22px] font-semibold text-ink group-hover:text-brand transition-colors">
                {top.symbol}
              </span>
              <span className="num text-[22px] font-semibold text-brand">{Math.round(top.attention_score)}</span>
            </span>
            <span className="num block text-[12.5px] text-ink-soft mt-0.5">{formatPrice(top.current_price)}</span>
          </button>
        ) : (
          <p className="text-[13px] text-ink-faint">Add a stock to see a ranking.</p>
        )}
      </PulseTile>

      <PulseTile label="Biggest move since last visit" className="col-span-2 lg:col-span-1">
        {mover ? (
          <button
            type="button"
            onClick={() => onSelect(mover.symbol)}
            className="text-left w-full cursor-pointer group"
            aria-label={`Open ${mover.symbol}`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="font-display text-[22px] font-semibold text-ink group-hover:text-brand transition-colors">
                {mover.symbol}
              </span>
              <DeltaBadge delta={mover.delta} deltaPercent={mover.delta_percent} />
            </span>
          </button>
        ) : (
          <p className="text-[13px] text-ink-soft">Baseline saved at login. Moves appear after the next poll.</p>
        )}
      </PulseTile>

      <PulseTile label="Flagged">
        <p className="num text-[22px] font-semibold text-ink">
          {flagged}
          <span className="text-ink-faint text-[14px]"> / {stocks.length}</span>
        </p>
        <p className="text-[12px] text-ink-faint">with a non-steady signal</p>
      </PulseTile>

      <PulseTile label="Last visit">
        <p className="text-[13.5px] font-medium text-ink">{lastVisitedAt ? formatWhen(lastVisitedAt) : "First visit"}</p>
        <p className="text-[12px] text-ink-faint mt-0.5">{demoMode ? "Simulated market data" : "Finnhub quotes"}</p>
      </PulseTile>
    </section>
  );
}

export default function Dashboard({ token, userId, isGuest, onLogout, theme, toggleTheme }) {
  const health = useApiHealth(true);
  const demoMode = health.demoMode;

  const store = useWatchlistStore(token, onLogout);
  const universe = useStockUniverse(token, onLogout);
  const { permission, requestPermission, isSupported } = useNotificationPermission();
  const [alertsEnabled, toggleAlerts] = useAlertsEnabled();
  const alertsActive = permission === "granted" && alertsEnabled;
  useStockAlerts(store.stocks, alertsActive);

  const [newSymbol, setNewSymbol] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState(null);
  const [pendingRemoval, setPendingRemoval] = useState(null);
  const [pendingAdd, setPendingAdd] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [selectedSymbol, setSelectedSymbol] = useState(null);
  const tabRefs = useRef({});

  const handleAddSymbol = async (e) => {
    e.preventDefault();
    const symbol = newSymbol.trim().toUpperCase();
    if (!symbol) return;
    // Same rule as the backend's SYMBOL_PATTERN, checked here to skip a round trip.
    if (!/^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol)) {
      setAddError("That doesn't look like a ticker. Use letters, digits, '.' or '-', e.g. AAPL or BRK.B.");
      return;
    }

    setIsAdding(true);
    setAddError(null);
    try {
      await store.addSymbol(symbol);
      setNewSymbol("");
      universe.refetch();
    } catch (err) {
      setAddError(err.message);
    } finally {
      setIsAdding(false);
    }
  };

  const handleAddFromUniverse = async (symbol) => {
    setPendingAdd(symbol);
    try {
      await store.addSymbol(symbol);
      universe.refetch();
    } catch (err) {
      store.setError(err.message);
    } finally {
      setPendingAdd(null);
    }
  };

  const handleRemoveSymbol = async (symbol) => {
    setPendingRemoval(symbol);
    try {
      await store.removeSymbol(symbol);
      universe.refetch();
    } catch {
      // store.error already carries the message for the banner below
    } finally {
      setPendingRemoval(null);
    }
  };

  const onTabKeyDown = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const index = TABS.findIndex((t) => t.key === activeTab);
    const next = TABS[(index + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
    setActiveTab(next.key);
    tabRefs.current[next.key]?.focus();
  };

  const isStale = store.dataStatus === "delayed" || store.dataStatus === "cached";
  const loadError = store.error || universe.error;

  return (
    <div className="min-h-screen">
      <AmbientBackground />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-md focus:bg-brand focus:text-on-brand focus:px-3 focus:py-2"
      >
        Skip to content
      </a>

      {isStale && (
        <div
          role="status"
          className="sticky top-0 z-50 bg-warn-soft border-b border-warn/40 text-warn text-[13px] font-medium text-center py-2 px-4"
        >
          {store.dataStatus === "cached"
            ? "Market data stream delayed. Showing the last cached snapshot."
            : "Market data stream delayed. Some tickers may be a few minutes behind."}
        </div>
      )}

      <header className="sticky top-0 z-40 bg-paper/85 backdrop-blur border-b border-line">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-2.5 shrink-0">
            <Logo className="h-8 w-8" />
            <span className="font-display text-[17px] font-semibold tracking-tight text-ink">StockWatch</span>
            {demoMode && (
              <span
                title="No FINNHUB_API_KEY configured on the server: prices, profiles and news are simulated."
                className="num text-[10.5px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border border-warn/40 bg-warn-soft text-warn"
              >
                Demo data
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <SyncStatusPill status={store.dataStatus} lastSyncedAt={store.lastSyncedAt} />
            <NotifierButton
              permission={permission}
              isSupported={isSupported}
              enabled={alertsEnabled}
              onEnable={requestPermission}
              onToggle={toggleAlerts}
            />
            <span
              className="num inline-flex items-center gap-1.5 rounded-full bg-card-alt border border-line px-2.5 py-1 text-[12px] text-ink-soft max-w-[180px]"
              title={isGuest ? "Temporary guest session" : "Signed in as"}
            >
              {isGuest && <span className="font-sans font-semibold text-brand-dark">Guest</span>}
              <span className="truncate">{userId}</span>
            </span>
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
              className="h-9 w-9 rounded-full flex items-center justify-center text-ink-faint hover:text-ink hover:bg-card-alt transition-colors cursor-pointer shrink-0"
            >
              <LogoutIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="max-w-6xl mx-auto px-4 sm:px-5 py-6">
        {loadError && (
          <div role="alert" className="mb-5 rounded-lg border border-down/30 bg-down-soft text-down text-[13px] px-4 py-3">
            {loadError}
          </div>
        )}

        <h1 className="sr-only">Your StockWatch dashboard</h1>

        {!store.isLoading && (
          <MarketPulse
            stocks={store.stocks}
            lastVisitedAt={store.lastVisitedAt}
            demoMode={demoMode}
            onSelect={setSelectedSymbol}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div
            role="tablist"
            aria-label="Stock lists"
            className="inline-flex items-center rounded-lg border border-line bg-card p-1 gap-1"
          >
            {TABS.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => (tabRefs.current[tab.key] = el)}
                  role="tab"
                  id={`tab-${tab.key}`}
                  aria-selected={selected}
                  aria-controls={`panel-${tab.key}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.key)}
                  onKeyDown={onTabKeyDown}
                  className={`rounded-md px-3.5 min-h-[36px] text-[13px] font-semibold transition-colors cursor-pointer ${
                    selected ? "bg-brand text-on-brand" : "text-ink-soft hover:text-ink hover:bg-card-alt"
                  }`}
                >
                  {tab.label}
                  {tab.key === "watchlist" && (
                    <span className={`num ml-1.5 text-[11px] ${selected ? "opacity-80" : "text-ink-faint"}`}>
                      {store.stocks.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeTab === "watchlist" && (
            <form onSubmit={handleAddSymbol} className="flex items-center gap-2 w-full sm:w-auto">
              <label htmlFor="add-symbol" className="sr-only">
                Ticker symbol to add
              </label>
              <div className="relative flex-1 sm:w-48">
                <PlusIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-faint" />
                <input
                  id="add-symbol"
                  type="text"
                  value={newSymbol}
                  onChange={(e) => setNewSymbol(e.target.value.toUpperCase())}
                  placeholder="Ticker, e.g. GOOGL"
                  maxLength={10}
                  aria-invalid={Boolean(addError)}
                  aria-describedby={addError ? "add-error" : undefined}
                  className="num w-full rounded-lg bg-card border border-line text-[14px] pl-8 pr-3 min-h-[40px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 transition-shadow"
                />
              </div>
              <button
                type="submit"
                disabled={isAdding || !newSymbol.trim()}
                className="rounded-lg bg-brand hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-on-brand text-[13px] font-semibold px-4 min-h-[40px] transition cursor-pointer whitespace-nowrap"
              >
                {isAdding ? "Adding…" : "Add"}
              </button>
            </form>
          )}
        </div>
        {addError && activeTab === "watchlist" && (
          <p id="add-error" role="alert" className="text-[12.5px] text-down -mt-2 mb-3">
            {addError}
          </p>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            role="tabpanel"
            id={`panel-${activeTab}`}
            aria-labelledby={`tab-${activeTab}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {activeTab === "watchlist" ? (
              store.isLoading ? (
                <TableSkeleton />
              ) : (
                <WatchlistTable
                  stocks={store.stocks}
                  onRemove={handleRemoveSymbol}
                  pendingRemoval={pendingRemoval}
                  onSelect={setSelectedSymbol}
                />
              )
            ) : universe.isLoading ? (
              <TableSkeleton />
            ) : (
              <AllStocksTable
                stocks={universe.stocks}
                onAdd={handleAddFromUniverse}
                pendingAdd={pendingAdd}
                onRemove={handleRemoveSymbol}
                pendingRemoval={pendingRemoval}
                onSelect={setSelectedSymbol}
              />
            )}
          </motion.div>
        </AnimatePresence>

        <footer className="mt-10 pt-5 border-t border-line text-[12px] text-ink-faint flex flex-wrap gap-x-4 gap-y-1 justify-between">
          <span>
            Prices {demoMode ? "are simulated (demo mode)" : "from Finnhub"}. Volume, RVOL and Attention Score are
            estimates; see the README.
          </span>
          <span>Not investment advice.</span>
        </footer>
      </main>

      <AnimatePresence>
        {selectedSymbol && (
          <StockDetailModal
            key="detail-modal"
            symbol={selectedSymbol}
            token={token}
            onClose={() => setSelectedSymbol(null)}
            onUnauthorized={onLogout}
            onSelectSymbol={setSelectedSymbol}
            inWatchlist={store.stocks.some((s) => s.symbol === selectedSymbol)}
            onAdd={handleAddFromUniverse}
            onRemove={handleRemoveSymbol}
            pendingWatchlistAction={pendingAdd === selectedSymbol || pendingRemoval === selectedSymbol}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
