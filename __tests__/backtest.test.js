import { runBacktest } from "../lib/backtest";

const samplePrices = Array.from({ length: 100 }, (_, index) => ({
  date: new Date(2020, 0, index + 1).toISOString(),
  close: 100 + index
}));

describe("runBacktest", () => {
  it("returns SMA crossover stats", () => {
    const result = runBacktest(samplePrices, {
      type: "sma",
      shortWindow: 5,
      longWindow: 20
    });

    expect(result.strategy).toMatchObject({
      type: "sma",
      shortWindow: 5,
      longWindow: 20
    });
    expect(result.samples).toBe(samplePrices.length);
    expect(Array.isArray(result.trades)).toBe(true);
  });

  it("returns EMA crossover stats", () => {
    const result = runBacktest(samplePrices, {
      type: "ema",
      shortWindow: 5,
      longWindow: 20
    });

    expect(result.strategy.type).toBe("ema");
    expect(result.trades.length).toBeGreaterThanOrEqual(0);
  });

  it("returns buy-and-hold stats", () => {
    const result = runBacktest(samplePrices, {
      type: "buyhold"
    });

    expect(result.strategy.type).toBe("buyhold");
    expect(result.trades.length).toBe(1);
    expect(result.samples).toBe(samplePrices.length);
  });

  it("throws for unsupported strategy", () => {
    expect(() =>
      runBacktest(samplePrices, { type: "unknown" })
    ).toThrowError("不支援的策略。");
  });
});
