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

  it("returns MACD crossover stats", () => {
    const result = runBacktest(samplePrices, {
      type: "macd",
      fastWindow: 12,
      slowWindow: 26,
      signalWindow: 9
    });

    expect(result.strategy.type).toBe("macd");
    expect(result.samples).toBe(samplePrices.length);
  });

  it("returns RSI mean reversion stats", () => {
    const result = runBacktest(samplePrices, {
      type: "rsi",
      rsiWindow: 14,
      oversold: 30,
      overbought: 70
    });

    expect(result.strategy.type).toBe("rsi");
    expect(result.samples).toBe(samplePrices.length);
  });

  it("returns Bollinger breakout stats", () => {
    const result = runBacktest(samplePrices, {
      type: "bollinger",
      window: 10,
      stddev: 2
    });

    expect(result.strategy.type).toBe("bollinger");
    expect(result.samples).toBe(samplePrices.length);
  });

  it("throws for unsupported strategy", () => {
    expect(() =>
      runBacktest(samplePrices, { type: "unknown" })
    ).toThrowError("不支援的策略。");
  });
});
