import { NextResponse } from "next/server";

import { fetchHistory } from "@/lib/yahoo";
import { runBacktest } from "@/lib/backtest";

const DEFAULT_DAYS = 365;

const STRATEGIES = new Set(["sma", "ema", "buyhold", "macd", "rsi", "bollinger"]);

const toNumberOrUndefined = (value) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

export async function POST(request) {
  let payload;

  try {
    payload = await request.json();
  } catch (error) {
    return NextResponse.json(
      { error: "請確認請求主體為合法的 JSON。" },
      { status: 400 }
    );
  }

  const symbol = payload?.symbol?.toString().trim().toUpperCase();
  const strategy = payload?.strategy;
  const startDate = payload?.startDate;
  const endDate = payload?.endDate;

  if (!symbol) {
    return NextResponse.json({ error: "請輸入股票代號。" }, { status: 400 });
  }

  if (!strategy || !STRATEGIES.has(strategy.type)) {
    return NextResponse.json({ error: "不支援的策略。" }, { status: 400 });
  }

  try {
    const today = new Date();
    const fallbackStart = new Date(today.getTime() - DEFAULT_DAYS * 24 * 60 * 60 * 1000);

    const history = await fetchHistory(symbol, {
      startDate: startDate ?? fallbackStart.toISOString(),
      endDate: endDate ?? today.toISOString()
    });

    let normalizedStrategy;
    switch (strategy.type) {
      case "sma":
      case "ema":
        normalizedStrategy = {
          type: strategy.type,
          shortWindow: toNumberOrUndefined(strategy.shortWindow),
          longWindow: toNumberOrUndefined(strategy.longWindow)
        };
        break;
      case "macd":
        normalizedStrategy = {
          type: "macd",
          fastWindow: toNumberOrUndefined(strategy.fastWindow),
          slowWindow: toNumberOrUndefined(strategy.slowWindow),
          signalWindow: toNumberOrUndefined(strategy.signalWindow)
        };
        break;
      case "rsi":
        normalizedStrategy = {
          type: "rsi",
          rsiWindow: toNumberOrUndefined(strategy.rsiWindow),
          oversold: toNumberOrUndefined(strategy.oversold),
          overbought: toNumberOrUndefined(strategy.overbought)
        };
        break;
      case "bollinger":
        normalizedStrategy = {
          type: "bollinger",
          window: toNumberOrUndefined(strategy.window),
          stddev: toNumberOrUndefined(strategy.stddev)
        };
        break;
      case "buyhold":
        normalizedStrategy = { type: "buyhold" };
        break;
      default:
        normalizedStrategy = { type: "buyhold" };
    }

    const result = runBacktest(history, normalizedStrategy);

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error.message ?? "回測失敗。" },
      { status: 400 }
    );
  }
}
