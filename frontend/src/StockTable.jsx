import ColumnPicker from "./ColumnPicker";
import SortPicker from "./SortPicker";
import Sparkline from "./Sparkline";
import CheckedBadge from "./CheckedBadge";
import { useColumnPrefs } from "./useColumnPrefs";
import { useDragReorder } from "./useDragReorder";
import { GripIcon } from "./icons";
import { formatPrice } from "./format";
import { DeltaBadge, ScoreBar, StaleChip, TagList } from "./ui";

const RIGHT_ALIGNED = new Set(["price", "change", "volume", "range"]);

// Cell renderers shared by the desktop table and the mobile cards.
function renderCell(key, stock, onSelect) {
  switch (key) {
    case "price":
      return <span className="num text-[13.5px] font-semibold text-ink">{formatPrice(stock.current_price)}</span>;
    case "change":
      return <DeltaBadge delta={stock.delta} deltaPercent={stock.delta_percent} />;
    case "volume":
      return <span className="num text-[13px] text-ink-soft">{stock.volume ?? "—"}</span>;
    case "range":
      return (
        <span className="num text-[12px] text-ink-faint whitespace-nowrap">
          {Number(stock.low ?? 0).toFixed(2)} – {Number(stock.high ?? 0).toFixed(2)}
        </span>
      );
    case "trend":
      return <Sparkline points={stock.trend_points} delta={stock.delta} lastUpdated={stock.last_updated} />;
    case "attention":
      return <ScoreBar score={stock.attention_score || 0} />;
    case "signals":
      return <TagList tags={stock.context_tags} />;
    case "lastVisited":
      return <CheckedBadge stock={stock} onOpen={onSelect} />;
    default:
      return null;
  }
}

function SymbolButton({ stock, onSelect }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(stock.symbol);
      }}
      className="font-display font-semibold text-ink text-[14px] hover:text-brand transition-colors cursor-pointer rounded"
      aria-label={`${stock.symbol}: open details`}
    >
      {stock.symbol}
    </button>
  );
}

/**
 * One stock list, rendered as a semantic <table> from 1024px up and as a
 * stack of cards below that. Column visibility/order and sort mode come
 * from the shared pickers. `reorder` (optional) enables row drag handles
 * that also respond to ArrowUp/ArrowDown for keyboard users.
 */
export default function StockTable({
  caption,
  columnDefs,
  stocks,
  sortMode,
  onSortChange,
  onSelect,
  renderAction,
  actionLabel,
  reorder,
  emptyMessage,
}) {
  const allKeys = columnDefs.map((c) => c.key);
  const { visible, setVisible, orderedKeys, reorderColumn } = useColumnPrefs(allKeys);
  const { draggedKey, dragOverKey, startDrag } = useDragReorder(reorder || (() => {}), "data-row-key");

  if (!stocks || stocks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line bg-card/60 p-10 text-center">
        <p className="text-[14px] text-ink-soft">{emptyMessage}</p>
      </div>
    );
  }

  const activeColumns = orderedKeys
    .map((key) => columnDefs.find((c) => c.key === key))
    .filter((col) => col && (col.locked || visible.has(col.key)));

  const moveByKeyboard = (e, index) => {
    if (!reorder) return;
    const delta = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    const target = stocks[index + delta];
    if (!delta || !target) return;
    e.preventDefault();
    reorder(stocks[index].symbol, target.symbol);
    // Keep focus on the moved row's handle after React re-renders.
    requestAnimationFrame(() => document.querySelector(`[data-grip="${stocks[index].symbol}"]`)?.focus());
  };

  const cardColumns = activeColumns.filter((c) => !["price", "change", "attention"].includes(c.key));
  const changeLabel = columnDefs.find((c) => c.key === "change")?.label;

  return (
    <div>
      <div className="flex justify-end items-center gap-2 mb-2">
        <SortPicker value={sortMode} onChange={onSortChange} />
        <ColumnPicker
          columns={orderedKeys.map((key) => columnDefs.find((c) => c.key === key)).filter(Boolean)}
          visible={visible}
          onVisibilityChange={setVisible}
          onReorder={reorderColumn}
        />
      </div>

      {/* Desktop (1024px+): real table semantics */}
      <div className="hidden lg:block rounded-xl border border-line bg-card shadow-card overflow-hidden">
        <div className="relative overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-ink-faint whitespace-nowrap bg-card-alt/50">
                {reorder && (
                  <th scope="col" className="w-8">
                    <span className="sr-only">Reorder</span>
                  </th>
                )}
                <th scope="col" className="px-4 py-3 font-medium">
                  Symbol
                </th>
                {activeColumns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-4 py-3 font-medium ${RIGHT_ALIGNED.has(col.key) ? "text-right" : ""}`}
                  >
                    {col.label}
                  </th>
                ))}
                <th scope="col" className="px-3 py-3">
                  <span className="sr-only">{actionLabel}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((stock, index) => {
                const isDragging = draggedKey === stock.symbol;
                const isDragTarget = dragOverKey === stock.symbol && draggedKey !== stock.symbol;
                return (
                  <tr
                    key={stock.symbol}
                    data-row-key={stock.symbol}
                    onClick={() => onSelect?.(stock.symbol)}
                    className={`border-b last:border-0 hover:bg-card-alt/70 transition-colors group cursor-pointer ${
                      isDragTarget ? "border-t-2 border-t-brand" : "border-line"
                    } ${isDragging ? "opacity-40" : ""}`}
                  >
                    {reorder && (
                      <td className="pl-3 pr-0 py-3">
                        <button
                          type="button"
                          data-grip={stock.symbol}
                          onPointerDown={startDrag(stock.symbol)}
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => moveByKeyboard(e, index)}
                          aria-label={`Reorder ${stock.symbol}: drag, or use arrow up and down keys`}
                          className="h-8 w-6 flex items-center justify-center rounded text-ink-faint/60 group-hover:text-ink-faint cursor-grab active:cursor-grabbing"
                          style={{ touchAction: "none" }}
                        >
                          <GripIcon className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                    <th scope="row" className="px-4 py-3 font-normal whitespace-nowrap">
                      <SymbolButton stock={stock} onSelect={onSelect} />
                      {stock.is_stale && <StaleChip />}
                    </th>
                    {activeColumns.map((col) => (
                      <td key={col.key} className={`px-4 py-3 ${RIGHT_ALIGNED.has(col.key) ? "text-right" : ""}`}>
                        {renderCell(col.key, stock, onSelect)}
                      </td>
                    ))}
                    <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {renderAction(stock)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Phones and tablets: one card per stock */}
      <ul className="lg:hidden grid gap-2.5 sm:grid-cols-2" aria-label={caption}>
        {stocks.map((stock, index) => (
          <li key={stock.symbol} className="rounded-xl border border-line bg-card shadow-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center">
                  <SymbolButton stock={stock} onSelect={onSelect} />
                  {stock.is_stale && <StaleChip />}
                </div>
                <div className="mt-1">{renderCell("price", stock, onSelect)}</div>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                {renderCell("change", stock, onSelect)}
                <span className="sr-only">{changeLabel}</span>
                {renderCell("attention", stock, onSelect)}
              </div>
            </div>

            {cardColumns.length > 0 && (
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
                {cardColumns.map((col) => (
                  <div key={col.key} className={col.key === "signals" || col.key === "lastVisited" ? "col-span-2" : ""}>
                    <dt className="text-[10.5px] uppercase tracking-[0.12em] text-ink-faint mb-0.5">{col.label}</dt>
                    <dd>{renderCell(col.key, stock, onSelect)}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="mt-3 pt-3 border-t border-line flex items-center justify-between gap-2">
              {reorder ? (
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => reorder(stock.symbol, stocks[index - 1].symbol)}
                    aria-label={`Move ${stock.symbol} up`}
                    className="h-11 w-11 rounded-lg border border-line text-ink-soft disabled:opacity-30 cursor-pointer"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={index === stocks.length - 1}
                    onClick={() => reorder(stock.symbol, stocks[index + 1].symbol)}
                    aria-label={`Move ${stock.symbol} down`}
                    className="h-11 w-11 rounded-lg border border-line text-ink-soft disabled:opacity-30 cursor-pointer"
                  >
                    ↓
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelect?.(stock.symbol)}
                  className="text-[13px] font-medium text-brand-dark min-h-[44px] cursor-pointer"
                >
                  Details
                </button>
              )}
              {renderAction(stock, true)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
