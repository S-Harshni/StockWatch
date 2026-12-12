import StockTable from "./StockTable";
import { useWatchlistOrder } from "./useWatchlistOrder";
import { useSortPreference } from "./useSortPreference";
import { sortStocks } from "./sort";
import { TrashIcon } from "./icons";

// `locked` columns can't be hidden via the picker, but can be reordered.
const COLUMN_DEFS = [
  { key: "price", label: "Price", locked: true },
  { key: "change", label: "Since Last Visit" },
  { key: "volume", label: "Volume" },
  { key: "range", label: "Day Range" },
  { key: "trend", label: "Trend" },
  { key: "attention", label: "Attention" },
  { key: "signals", label: "Signals" },
  { key: "lastVisited", label: "Last Checked", locked: true },
];

export default function WatchlistTable({ stocks, onRemove, pendingRemoval, onSelect }) {
  const [sortMode, setSortMode] = useSortPreference();
  const [orderedStocks, reorderRow, resetRowOrder] = useWatchlistOrder(sortStocks(stocks, sortMode));

  // Picking a new sort re-arranges the table even after manual drags.
  const handleSortChange = (nextMode) => {
    setSortMode(nextMode);
    resetRowOrder();
  };

  return (
    <StockTable
      caption="Your watchlist, compared with your last visit"
      columnDefs={COLUMN_DEFS}
      stocks={orderedStocks}
      sortMode={sortMode}
      onSortChange={handleSortChange}
      onSelect={onSelect}
      reorder={reorderRow}
      actionLabel="Remove"
      emptyMessage="Your watchlist is empty. Add a ticker above, or add one from All Stocks."
      renderAction={(stock, wide) => {
        const isRemoving = pendingRemoval === stock.symbol;
        return (
          <button
            type="button"
            onClick={() => onRemove(stock.symbol)}
            disabled={isRemoving}
            title={`Remove ${stock.symbol}`}
            aria-label={`Remove ${stock.symbol} from watchlist`}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg text-ink-faint hover:text-down hover:bg-down-soft disabled:opacity-40 transition-colors cursor-pointer ${
              wide ? "min-h-[44px] px-3 border border-line text-[13px] font-medium" : "h-9 w-9"
            }`}
          >
            <TrashIcon className="h-4 w-4" />
            {wide && (isRemoving ? "Removing…" : "Remove")}
          </button>
        );
      }}
    />
  );
}
