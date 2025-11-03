"use client";

import { useMemo, useState } from "react";

const defaultSymbol = "AAPL";

const formatNumber = (value, options = {}) =>
  new Intl.NumberFormat("zh-TW", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    ...options
  }).format(value);

const STRATEGY_OPTIONS = [
  { value: "sma", label: "簡單移動平均 (SMA)" },
  { value: "ema", label: "指數移動平均 (EMA)" },
  { value: "buyhold", label: "買進持有 (Buy & Hold)" }
];

function getDefaultDates() {
  const today = new Date();
  const pastYear = new Date();
  pastYear.setDate(today.getDate() - 365);
  const toInputValue = (date) => date.toISOString().slice(0, 10);
  return {
    start: toInputValue(pastYear),
    end: toInputValue(today)
  };
}

export default function HomePage() {
  const defaults = useMemo(getDefaultDates, []);
  const [symbol, setSymbol] = useState(defaultSymbol);
  const [strategyType, setStrategyType] = useState("sma");
  const [shortWindow, setShortWindow] = useState(10);
  const [longWindow, setLongWindow] = useState(30);
  const [startDate, setStartDate] = useState(defaults.start);
  const [endDate, setEndDate] = useState(defaults.end);
  const [quoteState, setQuoteState] = useState({
    loading: false,
    data: null,
    error: null
  });
  const [backtestState, setBacktestState] = useState({
    loading: false,
    data: null,
    error: null
  });

  const handleQuoteLookup = async (event) => {
    event.preventDefault();
    const nextSymbol = symbol.trim().toUpperCase();
    if (!nextSymbol) {
      setQuoteState({ loading: false, data: null, error: "請輸入股票代號。" });
      return;
    }

    setQuoteState({ loading: true, data: null, error: null });

    try {
      const response = await fetch(`/api/quote/${encodeURIComponent(nextSymbol)}`);
      const payload = await response.json();

      if (!response.ok || payload.error) {
        throw new Error(payload.error ?? "報價查詢失敗。");
      }

      setQuoteState({ loading: false, data: payload, error: null });
    } catch (error) {
      setQuoteState({
        loading: false,
        data: null,
        error: error.message ?? "報價查詢失敗。"
      });
    }
  };

  const handleBacktest = async (event) => {
    event.preventDefault();
    const nextSymbol = symbol.trim().toUpperCase();
    if (!nextSymbol) {
      setBacktestState({ loading: false, data: null, error: "請輸入股票代號。" });
      return;
    }

    setBacktestState({ loading: true, data: null, error: null });

    try {
      const payload = {
        symbol: nextSymbol,
        startDate,
        endDate,
        strategy: {
          type: strategyType
        }
      };

      if (strategyType === "sma" || strategyType === "ema") {
        payload.strategy.shortWindow = Number(shortWindow);
        payload.strategy.longWindow = Number(longWindow);
      }

      const response = await fetch("/api/backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const result = await response.json();
      if (!response.ok || result.error) {
        throw new Error(result.error ?? "回測失敗。");
      }

      setBacktestState({ loading: false, data: result, error: null });
    } catch (error) {
      setBacktestState({
        loading: false,
        data: null,
        error: error.message ?? "回測失敗。"
      });
    }
  };

  const shouldShowWindows = strategyType === "sma" || strategyType === "ema";

  return (
    <main className="max-w-4xl mx-auto px-6 py-12 space-y-12">
      <header className="text-center space-y-3">
        <h1 className="text-4xl font-semibold tracking-tight">美股策略回測器</h1>
        <p className="text-slate-300">
          查詢即時報價，並以不同策略回測自訂期間的交易績效。
        </p>
      </header>

      <section className="grid gap-8 md:grid-cols-2">
        <article className="bg-slate-900/60 border border-slate-800/60 rounded-xl p-6 shadow-lg shadow-slate-950/50">
          <h2 className="text-xl font-semibold mb-4">即時報價</h2>
          <form onSubmit={handleQuoteLookup} className="space-y-4">
            <label className="block">
              <span className="text-sm text-slate-300">股票代號</span>
              <input
                type="text"
                value={symbol}
                onChange={(event) => setSymbol(event.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                placeholder="AAPL"
              />
            </label>
            <button
              type="submit"
              disabled={quoteState.loading}
              className="w-full rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
            >
              {quoteState.loading ? "查詢中…" : "查詢最新股價"}
            </button>
          </form>
          <div className="mt-6 space-y-2 text-sm">
            {quoteState.error && (
              <p className="text-rose-400 font-medium">{quoteState.error}</p>
            )}
            {quoteState.data && (
              <div className="space-y-1">
                <p className="text-lg font-semibold">{quoteState.data.symbol}</p>
                <p className="text-slate-300">
                  最新價格：
                  <span className="font-semibold">
                    ${formatNumber(quoteState.data.price, { minimumFractionDigits: 2 })}
                  </span>
                </p>
                <p className="text-slate-400 text-xs">
                  更新時間：{new Date(quoteState.data.timestamp).toLocaleString("zh-TW")}
                </p>
              </div>
            )}
          </div>
        </article>

        <article className="bg-slate-900/60 border border-slate-800/60 rounded-xl p-6 shadow-lg shadow-slate-950/50">
          <h2 className="text-xl font-semibold mb-4">策略回測</h2>
          <form onSubmit={handleBacktest} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm text-slate-300">開始日期</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </label>
              <label className="block">
                <span className="text-sm text-slate-300">結束日期</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-sm text-slate-300">策略</span>
              <select
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                value={strategyType}
                onChange={(event) => setStrategyType(event.target.value)}
              >
                {STRATEGY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {shouldShowWindows && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm text-slate-300">短天數</span>
                  <input
                    type="number"
                    min={2}
                    value={shortWindow}
                    onChange={(event) => setShortWindow(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </label>
                <label className="block">
                  <span className="text-sm text-slate-300">長天數</span>
                  <input
                    type="number"
                    min={3}
                    value={longWindow}
                    onChange={(event) => setLongWindow(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={backtestState.loading}
              className="w-full rounded-lg bg-emerald-500 px-4 py-2 font-medium text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
            >
              {backtestState.loading ? "計算中…" : "開始回測"}
            </button>
          </form>

          <div className="mt-6 space-y-2 text-sm">
            {backtestState.error && (
              <p className="text-rose-400 font-medium">{backtestState.error}</p>
            )}
            {backtestState.data && (
              <div className="space-y-2">
                <p className="font-semibold">
                  總報酬率：
                  <span className="text-emerald-400">
                    {formatNumber(backtestState.data.totalReturn * 100)}%
                  </span>
                </p>
                <p>交易次數：{backtestState.data.trades.length}</p>
                <p>
                  勝率：
                  {backtestState.data.trades.length
                    ? `${formatNumber(backtestState.data.winRate * 100)}%`
                    : "0.00%"}
                </p>
                <p>資料筆數：{backtestState.data.samples}</p>
              </div>
            )}
          </div>
        </article>
      </section>
    </main>
  );
}
