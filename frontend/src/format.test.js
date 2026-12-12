import { describe, expect, it } from "vitest";
import { deltaTone, formatAgo, formatDeltaBadge, formatPrice } from "./format";
import { sortStocks } from "./sort";

describe("format", () => {
  it("formats signed deltas with percent", () => {
    expect(formatDeltaBadge(1.234, 0.5)).toBe("+$1.23 (+0.50%)");
    expect(formatDeltaBadge(-2, -1.25)).toBe("-$2.00 (-1.25%)");
    expect(formatDeltaBadge(null, null)).toBe("—");
  });

  it("classifies tone", () => {
    expect(deltaTone(0)).toBe("neutral");
    expect(deltaTone(null)).toBe("neutral");
    expect(deltaTone(0.01)).toBe("positive");
    expect(deltaTone(-3)).toBe("negative");
  });

  it("formats relative times", () => {
    expect(formatAgo(2)).toBe("just now");
    expect(formatAgo(45)).toBe("45s ago");
    expect(formatAgo(125)).toBe("2m ago");
    expect(formatAgo(7200)).toBe("2h ago");
    expect(formatAgo(200000)).toBe("2d ago");
  });

  it("formats prices", () => {
    expect(formatPrice(12)).toBe("$12.00");
    expect(formatPrice(null)).toBe("—");
  });
});

describe("sortStocks", () => {
  const stocks = [
    { symbol: "B", attention_score: 10, delta_percent: null, current_price: 5 },
    { symbol: "A", attention_score: 50, delta_percent: -2, current_price: 9 },
    { symbol: "C", attention_score: 30, delta_percent: 4, current_price: 1 },
  ];
  const symbols = (list) => list.map((s) => s.symbol);

  it("defaults to attention score, descending", () => {
    expect(symbols(sortStocks(stocks, "unknown"))).toEqual(["A", "C", "B"]);
  });

  it("sinks missing values to the bottom in both directions", () => {
    expect(symbols(sortStocks(stocks, "profit_desc"))).toEqual(["C", "A", "B"]);
    expect(symbols(sortStocks(stocks, "profit_asc"))).toEqual(["A", "C", "B"]);
  });

  it("sorts by name and price", () => {
    expect(symbols(sortStocks(stocks, "name_asc"))).toEqual(["A", "B", "C"]);
    expect(symbols(sortStocks(stocks, "price_asc"))).toEqual(["C", "B", "A"]);
  });

  it("does not mutate its input", () => {
    const copy = [...stocks];
    sortStocks(stocks, "name_desc");
    expect(stocks).toEqual(copy);
  });
});
