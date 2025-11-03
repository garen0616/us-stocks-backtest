import YahooFinance from "yahoo-finance2";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const yahooFinance = new YahooFinance();

export async function fetchQuote(symbol) {
  try {
    const quote = await yahooFinance.quote(
      symbol,
      {},
      { validateResult: false }
    );

    if (!quote || typeof quote.regularMarketPrice !== "number") {
      throw new Error("無法取得該股票的即時報價。");
    }

    const timestamp =
      quote.regularMarketTime instanceof Date
        ? quote.regularMarketTime
        : new Date();

    return {
      symbol: quote.symbol ?? symbol.toUpperCase(),
      price: quote.regularMarketPrice,
      timestamp: timestamp.toISOString()
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(error.message);
    }
    throw new Error("報價查詢失敗。");
  }
}

export async function fetchHistory(
  symbol,
  { startDate, endDate, days = 365 } = {}
) {
  const period2 = endDate ? new Date(endDate) : new Date();
  const period1 = startDate
    ? new Date(startDate)
    : new Date(period2.getTime() - days * ONE_DAY_MS);

  if (Number.isNaN(period1.getTime()) || Number.isNaN(period2.getTime())) {
    throw new Error("日期格式不正確。");
  }

  if (period1 >= period2) {
    throw new Error("開始日期必須早於結束日期。");
  }

  try {
    const rows = await yahooFinance.historical(
      symbol,
      {
        period1,
        period2,
        interval: "1d"
      },
      { validateResult: false }
    );

    if (!rows || rows.length === 0) {
      throw new Error("查無指定日期區間的歷史資料。");
    }

    const series = rows
      .filter((row) => typeof row.close === "number")
      .map((row) => ({
        date: (row.date instanceof Date ? row.date : new Date(row.date)).toISOString(),
        close: row.close
      }));

    if (!series.length) {
      throw new Error("查無指定日期區間的歷史資料。");
    }

    return series;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(error.message);
    }
    throw new Error("歷史資料查詢失敗。");
  }
}
