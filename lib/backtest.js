function ensureAscending(prices) {
  return [...prices].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
}

function calculateSMA(values, window) {
  const averages = Array(values.length).fill(null);
  let sum = 0;

  for (let index = 0; index < values.length; index += 1) {
    sum += values[index];

    if (index >= window) {
      sum -= values[index - window];
    }

    if (index >= window - 1) {
      averages[index] = sum / window;
    }
  }

  return averages;
}

function calculateEMA(values, window) {
  const ema = Array(values.length).fill(null);
  const multiplier = 2 / (window + 1);
  let sum = 0;

  for (let index = 0; index < values.length; index += 1) {
    const price = values[index];

    if (index < window) {
      sum += price;
      if (index === window - 1) {
        ema[index] = sum / window;
      }
      continue;
    }

    const prevEma = ema[index - 1];
    if (prevEma === null) {
      ema[index] = price;
    } else {
      ema[index] = (price - prevEma) * multiplier + prevEma;
    }
  }

  return ema;
}

function clampWindow(value, fallback) {
  if (Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  return fallback;
}

function runMovingAverageCross(prices, strategy, averageType) {
  const sorted = ensureAscending(prices);
  const closes = sorted.map((bar) => bar.close);

  const shortWindow = clampWindow(strategy.shortWindow, 10);
  const longWindow = clampWindow(strategy.longWindow, 30);

  if (shortWindow >= longWindow) {
    throw new Error("短天數必須小於長天數。");
  }

  if (longWindow > closes.length) {
    throw new Error("資料不足以計算移動平均線。");
  }

  const computeAverage = averageType === "ema" ? calculateEMA : calculateSMA;
  const fast = computeAverage(closes, shortWindow);
  const slow = computeAverage(closes, longWindow);

  let capital = 1;
  let position = null;
  const trades = [];

  for (let index = 1; index < sorted.length; index += 1) {
    const price = closes[index];
    const fastNow = fast[index];
    const slowNow = slow[index];
    const fastPrev = fast[index - 1];
    const slowPrev = slow[index - 1];

    const canEnter =
      fastNow !== null &&
      slowNow !== null &&
      fastPrev !== null &&
      slowPrev !== null &&
      fastPrev <= slowPrev &&
      fastNow > slowNow;

    const canExit =
      position &&
      fastNow !== null &&
      slowNow !== null &&
      fastPrev !== null &&
      slowPrev !== null &&
      fastPrev >= slowPrev &&
      fastNow < slowNow;

    if (!position && canEnter) {
      position = {
        entryPrice: price,
        entryDate: sorted[index].date
      };
      continue;
    }

    if (position && canExit) {
      const exitPrice = price;
      const returnFactor = exitPrice / position.entryPrice;
      capital *= returnFactor;
      trades.push({
        entryDate: position.entryDate,
        exitDate: sorted[index].date,
        entryPrice: position.entryPrice,
        exitPrice,
        profit: returnFactor - 1
      });
      position = null;
    }

    if (position && index === sorted.length - 1) {
      const exitPrice = price;
      const returnFactor = exitPrice / position.entryPrice;
      capital *= returnFactor;
      trades.push({
        entryDate: position.entryDate,
        exitDate: sorted[index].date,
        entryPrice: position.entryPrice,
        exitPrice,
        profit: returnFactor - 1
      });
      position = null;
    }
  }

  const wins = trades.filter((trade) => trade.profit > 0).length;
  const winRate = trades.length ? wins / trades.length : 0;

  return {
    strategy: {
      type: strategy.type,
      shortWindow,
      longWindow
    },
    totalReturn: capital - 1,
    trades,
    winRate,
    samples: sorted.length
  };
}

function runBuyAndHold(prices) {
  const sorted = ensureAscending(prices);
  const closes = sorted.map((bar) => bar.close);

  if (closes.length < 2) {
    throw new Error("資料筆數不足，無法回測。");
  }

  const entryPrice = closes[0];
  const exitPrice = closes[closes.length - 1];
  const returnFactor = exitPrice / entryPrice;

  const trades = [
    {
      entryDate: sorted[0].date,
      exitDate: sorted[sorted.length - 1].date,
      entryPrice,
      exitPrice,
      profit: returnFactor - 1
    }
  ];

  const winRate = trades[0].profit > 0 ? 1 : trades[0].profit < 0 ? 0 : 0;

  return {
    strategy: {
      type: "buyhold"
    },
    totalReturn: returnFactor - 1,
    trades,
    winRate,
    samples: sorted.length
  };
}

export function runBacktest(prices, strategy) {
  if (!Array.isArray(prices) || prices.length === 0) {
    throw new Error("需要價格歷史資料才能回測。");
  }

  if (!strategy || !strategy.type) {
    throw new Error("未指定策略。");
  }

  if (strategy.type === "sma" || strategy.type === "ema") {
    return runMovingAverageCross(prices, strategy, strategy.type);
  }

  if (strategy.type === "buyhold") {
    return runBuyAndHold(prices);
  }

    throw new Error("不支援的策略。");
}
