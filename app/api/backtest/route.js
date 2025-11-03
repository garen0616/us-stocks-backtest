import { NextResponse } from "next/server";

import { fetchHistory } from "@/lib/yahoo";
import { runBacktest } from "@/lib/backtest";

const DEFAULT_DAYS = 365;

const STRATEGIES = new Set(["sma", "ema", "buyhold"]);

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

    const normalizedStrategy =
      strategy.type === "sma" || strategy.type === "ema"
        ? {
            type: strategy.type,
            shortWindow: Number(strategy.shortWindow),
            longWindow: Number(strategy.longWindow)
          }
        : { type: "buyhold" };

    const result = runBacktest(history, normalizedStrategy);

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error.message ?? "Backtest failed." },
      { status: 400 }
    );
  }
}
