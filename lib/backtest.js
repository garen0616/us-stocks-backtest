function ensureAscending(prices) {
  return [...prices].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
}

function clampWindow(value, fallback) {
  if (Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  return fallback;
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

function calculateRSI(values, window) {
  const rsi = Array(values.length).fill(null);
  if (window <= 1 || values.length <= window) {
    return rsi;
  }

  let gainSum = 0;
  let lossSum = 0;

  for (let index = 1; index <= window; index += 1) {
    const change = values[index] - values[index - 1];
    gainSum += Math.max(change, 0);
    lossSum += Math.max(-change, 0);
  }

  let avgGain = gainSum / window;
  let avgLoss = lossSum / window;
  rsi[window] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let index = window + 1; index < values.length; index += 1) {
    const change = values[index] - values[index - 1];
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);

    avgGain = (avgGain * (window - 1) + gain) / window;
    avgLoss = (avgLoss * (window - 1) + loss) / window;

    if (avgLoss === 0) {
      rsi[index] = 100;
    } else {
      const rs = avgGain / avgLoss;
      rsi[index] = 100 - 100 / (1 + rs);
    }
  }

  return rsi;
}

function calculateMACD(values, fastWindow, slowWindow, signalWindow) {
  const fast = calculateEMA(values, fastWindow);
  const slow = calculateEMA(values, slowWindow);
  const macdLine = Array(values.length).fill(null);

  for (let index = 0; index < values.length; index += 1) {
    if (fast[index] !== null && slow[index] !== null) {
      macdLine[index] = fast[index] - slow[index];
    }
  }

  const seed = macdLine.map((value) => (value === null ? 0 : value));
  const signalSeed = calculateEMA(seed, signalWindow);
  const signalLine = signalSeed.map((value, index) =>
    macdLine[index] === null ? null : value
  );

  return { macdLine, signalLine };
}

function calculateBollinger(values, window, stdMultiplier) {
  const middle = calculateSMA(values, window);
  const upper = Array(values.length).fill(null);
  const lower = Array(values.length).fill(null);

  for (let index = window - 1; index < values.length; index += 1) {
    if (middle[index] === null) {
      continue;
    }
    const slice = values.slice(index - window + 1, index + 1);
    const mean = middle[index];
    const variance =
      slice.reduce((sum, value) => sum + (value - mean) ** 2, 0) / window;
    const deviation = Math.sqrt(variance);
    upper[index] = mean + stdMultiplier * deviation;
    lower[index] = mean - stdMultiplier * deviation;
  }

  return { middle, upper, lower };
}

function closePosition(capital, trades, position, exitPrice, exitDate) {
  if (!position) {
    return capital;
  }
  if (position.entryPrice <= 0) {
    return capital;
  }
  const returnFactor = exitPrice / position.entryPrice;
  capital *= returnFactor;
  trades.push({
    entryDate: position.entryDate,
    exitDate,
    entryPrice: position.entryPrice,
    exitPrice,
    profit: returnFactor - 1
  });
  return capital;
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
      capital = closePosition(capital, trades, position, price, sorted[index].date);
      position = null;
    }

    if (position && index === sorted.length - 1) {
      capital = closePosition(capital, trades, position, price, sorted[index].date);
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
  if (entryPrice <= 0) {
    throw new Error("價格資料異常，無法回測。");
  }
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

function runMacd(prices, strategy) {
  const sorted = ensureAscending(prices);
  const closes = sorted.map((bar) => bar.close);

  const fastWindow = clampWindow(strategy.fastWindow, 12);
  const slowWindow = clampWindow(strategy.slowWindow, 26);
  const signalWindow = clampWindow(strategy.signalWindow, 9);

  if (fastWindow >= slowWindow) {
    throw new Error("快線週期需小於慢線週期。");
  }

  if (slowWindow > closes.length) {
    throw new Error("資料不足以計算 MACD。");
  }

  const { macdLine, signalLine } = calculateMACD(
    closes,
    fastWindow,
    slowWindow,
    signalWindow
  );

  let capital = 1;
  let position = null;
  const trades = [];

  for (let index = 1; index < sorted.length; index += 1) {
    const macdNow = macdLine[index];
    const signalNow = signalLine[index];
    const macdPrev = macdLine[index - 1];
    const signalPrev = signalLine[index - 1];
    const price = closes[index];

    const canEnter =
      macdPrev !== null &&
      signalPrev !== null &&
      macdNow !== null &&
      signalNow !== null &&
      macdPrev <= signalPrev &&
      macdNow > signalNow;

    const canExit =
      position &&
      macdPrev !== null &&
      signalPrev !== null &&
      macdNow !== null &&
      signalNow !== null &&
      macdPrev >= signalPrev &&
      macdNow < signalNow;

    if (!position && canEnter) {
      position = {
        entryPrice: price,
        entryDate: sorted[index].date
      };
      continue;
    }

    if (position && canExit) {
      capital = closePosition(capital, trades, position, price, sorted[index].date);
      position = null;
    }

    if (position && index === sorted.length - 1) {
      capital = closePosition(capital, trades, position, price, sorted[index].date);
      position = null;
    }
  }

  const wins = trades.filter((trade) => trade.profit > 0).length;
  const winRate = trades.length ? wins / trades.length : 0;

  return {
    strategy: {
      type: "macd",
      fastWindow,
      slowWindow,
      signalWindow
    },
    totalReturn: capital - 1,
    trades,
    winRate,
    samples: sorted.length
  };
}

function runRsiMeanReversion(prices, strategy) {
  const sorted = ensureAscending(prices);
  const closes = sorted.map((bar) => bar.close);

  const rsiWindow = clampWindow(strategy.rsiWindow, 14);
  const oversold =
    Number.isFinite(strategy.oversold) && strategy.oversold > 0
      ? strategy.oversold
      : 30;
  const overbought =
    Number.isFinite(strategy.overbought) && strategy.overbought > oversold
      ? strategy.overbought
      : Math.max(oversold + 10, 70);

  if (rsiWindow + 1 > closes.length) {
    throw new Error("資料不足以計算 RSI。");
  }

  const rsi = calculateRSI(closes, rsiWindow);

  let capital = 1;
  let position = null;
  const trades = [];

  for (let index = rsiWindow; index < sorted.length; index += 1) {
    const value = rsi[index];
    if (value === null) {
      continue;
    }

    if (!position && value <= oversold) {
      position = {
        entryPrice: closes[index],
        entryDate: sorted[index].date
      };
      continue;
    }

    if (position && value >= overbought) {
      capital = closePosition(
        capital,
        trades,
        position,
        closes[index],
        sorted[index].date
      );
      position = null;
    }

    if (position && index === sorted.length - 1) {
      capital = closePosition(
        capital,
        trades,
        position,
        closes[index],
        sorted[index].date
      );
      position = null;
    }
  }

  const wins = trades.filter((trade) => trade.profit > 0).length;
  const winRate = trades.length ? wins / trades.length : 0;

  return {
    strategy: {
      type: "rsi",
      rsiWindow,
      oversold,
      overbought
    },
    totalReturn: capital - 1,
    trades,
    winRate,
    samples: sorted.length
  };
}

function runBollingerBreakout(prices, strategy) {
  const sorted = ensureAscending(prices);
  const closes = sorted.map((bar) => bar.close);

  const window = clampWindow(strategy.window, 20);
  const stddev =
    Number.isFinite(strategy.stddev) && strategy.stddev > 0 ? strategy.stddev : 2;

  if (window > closes.length) {
    throw new Error("資料不足以計算布林通道。");
  }

  const { middle, upper } = calculateBollinger(closes, window, stddev);

  let capital = 1;
  let position = null;
  const trades = [];

  for (let index = window - 1; index < sorted.length; index += 1) {
    const price = closes[index];
    const upperBand = upper[index];
    const middleBand = middle[index];
    if (upperBand === null || middleBand === null) {
      continue;
    }

    if (!position && price > upperBand) {
      position = {
        entryPrice: price,
        entryDate: sorted[index].date
      };
      continue;
    }

    if (position && price < middleBand) {
      capital = closePosition(capital, trades, position, price, sorted[index].date);
      position = null;
    }

    if (position && index === sorted.length - 1) {
      capital = closePosition(capital, trades, position, price, sorted[index].date);
      position = null;
    }
  }

  const wins = trades.filter((trade) => trade.profit > 0).length;
  const winRate = trades.length ? wins / trades.length : 0;

  return {
    strategy: {
      type: "bollinger",
      window,
      stddev
    },
    totalReturn: capital - 1,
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

  if (strategy.type === "macd") {
    return runMacd(prices, strategy);
  }

  if (strategy.type === "rsi") {
    return runRsiMeanReversion(prices, strategy);
  }

  if (strategy.type === "bollinger") {
    return runBollingerBreakout(prices, strategy);
  }

  throw new Error("不支援的策略。");
}
