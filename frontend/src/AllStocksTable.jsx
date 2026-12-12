import StockTable from "./StockTable";
import { useSortPreference } from "./useSortPreference";
import { sortStocks } from "./sort";
import { PlusIcon, TrashIcon } from "./icons";

const COLUMN_DEFS = [
  { key: "price", label: "Price", locked: true },
  { key: "change", label: "Change (Day)" },
  { key: "volume", label: "Volume" },
  { key: "range", label: "Day Range" },
  { key: "trend", label: "Trend" },
  { key: "attention", label: "Attention" },
  { key: "signals", label: "Signals" },
];

export default function AllStocksTable({ stocks, onAdd, pendingAdd, onRemove, pendingRemoval, onSelect }) {
  const [sortMode, setSortMode] = useSortPreference();

  return (
    <StockTable
      caption="All tracked large-cap stocks, ranked by attention score"
      columnDefs={COLUMN_DEFS}
      stocks={sortStocks(stocks, sortMode)}
      sortMode={sortMode}
      onSortChange={setSortMode}
      onSelect={onSelect}
      actionLabel="Watchlist"
      emptyMessage="No stocks yet. The backend fills this list on its first poll, usually within a few seconds."
      renderAction={(stock) => {
        const base =
          "inline-flex items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-semibold px-3 min-h-[40px] lg:min-h-[32px] transition cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed";
        if (stock.in_watchlist) {
          const busy = pendingRemoval === stock.symbol;
          return (
            <button
              type="button"
              onClick={() => onRemove(stock.symbol)}
              disabled={busy}
              aria-label={`Remove ${stock.symbol} from watchlist`}
              className={`${base} border border-line text-ink-soft hover:text-down hover:border-down/40 hover:bg-down-soft`}
            >
              <TrashIcon className="h-3 w-3" />
              {busy ? "Removing…" : "Remove"}
            </button>
          );
        }
        const busy = pendingAdd === stock.symbol;
        return (
          <button
            type="button"
            onClick={() => onAdd(stock.symbol)}
            disabled={busy}
            aria-label={`Add ${stock.symbol} to watchlist`}
            className={`${base} bg-brand text-on-brand hover:brightness-110`}
          >
            <PlusIcon className="h-3 w-3" />
            {busy ? "Adding…" : "Watch"}
          </button>
        );
      }}
    />
  );
}
