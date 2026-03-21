/**
 * Risk Manager - 风险管理核心模块
 *
 * 职责：
 * 1. 止损/止盈引擎 (P0) — Phase 2: ATR动态止损
 * 2. 仓位管理 (P0) — Phase 2: Kelly公式
 * 3. 风险度量 (P1) — Phase 2: CVaR + Sortino
 * 4. AI风险联动 (P2)
 */

// ============================================================
// 常量配置
// ============================================================

const DEFAULT_CONFIG = Object.freeze({
  // 止损/止盈
  stopLossRate: 0.03,
  takeProfitRate: 0.05,
  trailingStopRate: 0.02,
  partialProfitRate: 0.03,
  partialProfitRatio: 0.5,

  // ATR动态止损倍数 (Phase 2)
  atrStopLossMultiplier: 2.0,
  atrTakeProfitMultiplier: 3.0,
  atrTrailingMultiplier: 1.5,

  // 仓位管理
  maxRiskPerTrade: 0.02,
  maxPositionRate: 0.3,
  maxTotalExposure: 0.8,
  maxCorrelatedRate: 0.5,

  // Kelly公式 (Phase 2)
  kellyMinTrades: 20,
  kellyFraction: 0.5,       // Half-Kelly

  // 风险度量
  riskFreeRate: 0.025,
  varConfidence: 0.95,
  maxDrawdownAlert: 0.1,
});

// ============================================================
// 1. 止损/止盈引擎 (Phase 2: ATR动态止损)
// ============================================================

/**
 * @typedef {Object} StopLossResult
 * @property {'EXIT_STOP_LOSS'|'EXIT_TAKE_PROFIT'|'EXIT_TRAILING'|'EXIT_PARTIAL'|'HOLD'} action
 * @property {string} reason
 * @property {number} [exitRatio]
 * @property {number} [triggerPrice]
 */

/**
 * 检查持仓是否触发止损/止盈
 * Phase 2: 当提供 atr 参数时使用 ATR 动态止损，否则保持固定百分比
 * @param {Object} position - { code, cost, amount, highestPrice? }
 * @param {number} currentPrice
 * @param {Object} [config] - 可包含 atr 字段
 * @returns {StopLossResult}
 */
export function checkStopLoss(position, currentPrice, config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const { cost, highestPrice } = position;

  if (!cost || cost <= 0 || !currentPrice || currentPrice <= 0) {
    return { action: 'HOLD', reason: '数据无效' };
  }

  const pnlRate = (currentPrice - cost) / cost;
  const atr = cfg.atr;

  // ATR动态模式
  if (atr && atr > 0) {
    const stopPrice = cost - cfg.atrStopLossMultiplier * atr;
    const takeProfitPrice = cost + cfg.atrTakeProfitMultiplier * atr;

    // 1. ATR止损
    if (currentPrice <= stopPrice) {
      return {
        action: 'EXIT_STOP_LOSS',
        reason: `ATR动态止损 (价格 ${currentPrice.toFixed(2)} <= 止损 ${stopPrice.toFixed(2)}, ATR=${atr.toFixed(3)})`,
        exitRatio: 1,
        triggerPrice: currentPrice,
      };
    }

    // 2. ATR移动止损
    if (highestPrice && highestPrice > cost) {
      const trailingStop = highestPrice - cfg.atrTrailingMultiplier * atr;
      if (currentPrice <= trailingStop && pnlRate > 0) {
        return {
          action: 'EXIT_TRAILING',
          reason: `ATR移动止损 (从高点 ${highestPrice.toFixed(2)} 回撤, 止损线 ${trailingStop.toFixed(2)})`,
          exitRatio: 1,
          triggerPrice: currentPrice,
        };
      }
    }

    // 3. 分批止盈 (ATR 2倍处)
    const partialTarget = cost + cfg.atrStopLossMultiplier * atr;
    if (currentPrice >= partialTarget && currentPrice < takeProfitPrice) {
      return {
        action: 'EXIT_PARTIAL',
        reason: `ATR分批止盈 (盈利 ${(pnlRate * 100).toFixed(2)}%, 建议减仓 ${(cfg.partialProfitRatio * 100).toFixed(0)}%)`,
        exitRatio: cfg.partialProfitRatio,
        triggerPrice: currentPrice,
      };
    }

    // 4. ATR止盈
    if (currentPrice >= takeProfitPrice) {
      return {
        action: 'EXIT_TAKE_PROFIT',
        reason: `ATR止盈 (价格 ${currentPrice.toFixed(2)} >= 目标 ${takeProfitPrice.toFixed(2)})`,
        exitRatio: 1,
        triggerPrice: currentPrice,
      };
    }

    return { action: 'HOLD', reason: `ATR持仓正常 (止损${stopPrice.toFixed(2)}/止盈${takeProfitPrice.toFixed(2)})` };
  }

  // 固定百分比模式（向后兼容）
  if (pnlRate <= -cfg.stopLossRate) {
    return {
      action: 'EXIT_STOP_LOSS',
      reason: `触发固定止损 (亏损 ${(pnlRate * 100).toFixed(2)}%, 阈值 -${(cfg.stopLossRate * 100).toFixed(1)}%)`,
      exitRatio: 1,
      triggerPrice: currentPrice,
    };
  }

  if (highestPrice && highestPrice > cost) {
    const drawdownFromHigh = (highestPrice - currentPrice) / highestPrice;
    if (drawdownFromHigh >= cfg.trailingStopRate && pnlRate > 0) {
      return {
        action: 'EXIT_TRAILING',
        reason: `移动止损 (从高点 ${highestPrice.toFixed(2)} 回撤 ${(drawdownFromHigh * 100).toFixed(2)}%)`,
        exitRatio: 1,
        triggerPrice: currentPrice,
      };
    }
  }

  if (pnlRate >= cfg.partialProfitRate && pnlRate < cfg.takeProfitRate) {
    return {
      action: 'EXIT_PARTIAL',
      reason: `分批止盈 (盈利 ${(pnlRate * 100).toFixed(2)}%, 建议减仓 ${(cfg.partialProfitRatio * 100).toFixed(0)}%)`,
      exitRatio: cfg.partialProfitRatio,
      triggerPrice: currentPrice,
    };
  }

  if (pnlRate >= cfg.takeProfitRate) {
    return {
      action: 'EXIT_TAKE_PROFIT',
      reason: `触发止盈 (盈利 ${(pnlRate * 100).toFixed(2)}%, 目标 ${(cfg.takeProfitRate * 100).toFixed(1)}%)`,
      exitRatio: 1,
      triggerPrice: currentPrice,
    };
  }

  return { action: 'HOLD', reason: '持仓正常' };
}

// ============================================================
// 2. 仓位管理系统 (Phase 2: Kelly公式)
// ============================================================

/**
 * @typedef {Object} PositionSizeResult
 * @property {number} suggestedAmount
 * @property {number} suggestedValue
 * @property {number} riskAmount
 * @property {string} reason
 * @property {string} [method] - 'KELLY' | 'FIXED_RISK'
 */

/**
 * Kelly公式计算最优仓位比例
 * @param {Array} tradeHistory - 历史交易记录 [{ pnl, pnlRate }]
 * @param {number} entryPrice - 入场价
 * @param {number} stopPrice - 止损价
 * @param {number} totalCapital - 总资金
 * @param {Object} [config]
 * @returns {{ kellyFraction: number, suggestedRate: number, winRate: number, profitLossRatio: number }}
 */
export function calculateKellyPosition(tradeHistory, entryPrice, stopPrice, totalCapital, config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };

  if (!tradeHistory || tradeHistory.length < cfg.kellyMinTrades) {
    return { kellyFraction: 0, suggestedRate: 0, winRate: 0, profitLossRatio: 0, fallback: true };
  }

  const wins = tradeHistory.filter(t => t.pnl > 0);
  const losses = tradeHistory.filter(t => t.pnl < 0);

  const p = wins.length / tradeHistory.length; // 胜率
  const q = 1 - p;

  const avgWin = wins.length > 0
    ? wins.reduce((s, t) => s + Math.abs(t.pnlRate || t.pnl / totalCapital), 0) / wins.length
    : 0;
  const avgLoss = losses.length > 0
    ? losses.reduce((s, t) => s + Math.abs(t.pnlRate || t.pnl / totalCapital), 0) / losses.length
    : 0;

  if (avgLoss === 0) {
    return { kellyFraction: 0, suggestedRate: 0, winRate: p, profitLossRatio: Infinity, fallback: true };
  }

  const b = avgWin / avgLoss; // 盈亏比
  const kelly = (p * b - q) / b;

  // Half-Kelly 降低波动
  const halfKelly = Math.max(0, kelly * cfg.kellyFraction);

  // 上限约束
  const suggestedRate = Math.min(halfKelly, cfg.maxPositionRate);

  return {
    kellyFraction: kelly,
    suggestedRate,
    winRate: p,
    profitLossRatio: b,
    fallback: false,
  };
}

/**
 * 基于风险计算建议仓位 (Phase 2: 优先使用Kelly)
 */
export function calculatePositionSize({
  totalCapital,
  entryPrice,
  stopPrice,
  currentHoldings = [],
  tradeHistory = [],
  volatilityMultiplier = 1.0,
  config = {},
}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };

  if (!totalCapital || totalCapital <= 0 || !entryPrice || entryPrice <= 0) {
    return { suggestedAmount: 0, suggestedValue: 0, riskAmount: 0, reason: '参数无效' };
  }

  const currentExposure = currentHoldings.reduce(
    (sum, h) => sum + (h.price || h.cost) * h.amount, 0,
  );
  const currentExposureRate = currentExposure / totalCapital;

  if (currentExposureRate >= cfg.maxTotalExposure) {
    return {
      suggestedAmount: 0, suggestedValue: 0, riskAmount: 0,
      reason: `总仓位已达上限 (${(currentExposureRate * 100).toFixed(1)}% >= ${(cfg.maxTotalExposure * 100).toFixed(0)}%)`,
    };
  }

  let method = 'FIXED_RISK';
  let positionRate;

  // 尝试 Kelly 公式
  const kelly = calculateKellyPosition(tradeHistory, entryPrice, stopPrice, totalCapital, config);
  if (!kelly.fallback && kelly.suggestedRate > 0) {
    positionRate = kelly.suggestedRate * volatilityMultiplier;
    method = 'KELLY';
  }

  if (method === 'KELLY') {
    const maxPositionValue = Math.min(
      totalCapital * positionRate,
      totalCapital * cfg.maxPositionRate,
      (cfg.maxTotalExposure * totalCapital) - currentExposure,
    );
    const suggestedAmount = Math.max(0, Math.floor(maxPositionValue / entryPrice / 100) * 100);
    const suggestedValue = suggestedAmount * entryPrice;
    const riskPerShare = stopPrice ? Math.abs(entryPrice - stopPrice) : entryPrice * cfg.stopLossRate;
    const riskAmount = suggestedAmount * riskPerShare;

    return {
      suggestedAmount, suggestedValue, riskAmount, method,
      reason: suggestedAmount > 0
        ? `Kelly建议 ${suggestedAmount} 股 (f*=${(kelly.kellyFraction * 100).toFixed(1)}%, 半Kelly=${(positionRate * 100).toFixed(1)}%)`
        : '资金不足或风险过高',
    };
  }

  // Fallback: 固定比例风险模型
  const maxRiskAmount = totalCapital * cfg.maxRiskPerTrade;
  const riskPerShare = stopPrice
    ? Math.abs(entryPrice - stopPrice)
    : entryPrice * cfg.stopLossRate;

  if (riskPerShare <= 0) {
    return { suggestedAmount: 0, suggestedValue: 0, riskAmount: 0, reason: '止损价设置异常' };
  }

  let maxShares = Math.floor(maxRiskAmount / riskPerShare);
  const maxPositionValue = totalCapital * cfg.maxPositionRate;
  maxShares = Math.min(maxShares, Math.floor(maxPositionValue / entryPrice));
  const remainingCapacity = (cfg.maxTotalExposure * totalCapital) - currentExposure;
  maxShares = Math.min(maxShares, Math.floor(remainingCapacity / entryPrice));

  // 波动率调整
  maxShares = Math.floor(maxShares * volatilityMultiplier);

  const suggestedAmount = Math.max(0, Math.floor(maxShares / 100) * 100);
  const suggestedValue = suggestedAmount * entryPrice;
  const riskAmount = suggestedAmount * riskPerShare;

  return {
    suggestedAmount, suggestedValue, riskAmount, method,
    reason: suggestedAmount > 0
      ? `建议 ${suggestedAmount} 股 (风险 ¥${riskAmount.toFixed(0)}, 占比 ${((suggestedValue / totalCapital) * 100).toFixed(1)}%)`
      : '资金不足或风险过高',
  };
}

/**
 * 检查持仓集中度
 */
export function checkConcentration(holdings, totalCapital, config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const warnings = [];

  for (const h of holdings) {
    const value = (h.price || h.cost) * h.amount;
    const rate = value / totalCapital;
    if (rate > cfg.maxPositionRate) {
      warnings.push({
        code: h.code,
        issue: `${h.name || h.code} 仓位 ${(rate * 100).toFixed(1)}% 超过上限 ${(cfg.maxPositionRate * 100).toFixed(0)}%`,
      });
    }
  }

  const sectorMap = {};
  for (const h of holdings) {
    const sector = h.sector || 'unknown';
    const value = (h.price || h.cost) * h.amount;
    sectorMap[sector] = (sectorMap[sector] || 0) + value;
  }
  for (const [sector, value] of Object.entries(sectorMap)) {
    const rate = value / totalCapital;
    if (sector !== 'unknown' && rate > cfg.maxCorrelatedRate) {
      warnings.push({
        code: sector,
        issue: `板块 ${sector} 仓位 ${(rate * 100).toFixed(1)}% 超过上限 ${(cfg.maxCorrelatedRate * 100).toFixed(0)}%`,
      });
    }
  }

  return warnings;
}

// ============================================================
// 3. 风险度量指标 (Phase 2: CVaR + Sortino)
// ============================================================

/**
 * 计算 CVaR (条件风险价值 / Expected Shortfall)
 * @param {Array} returns - 收益率序列
 * @param {number} confidence - 置信度 (默认0.95)
 * @returns {number} CVaR值 (正数表示损失)
 */
export function calculateCVaR(returns, confidence = 0.95) {
  if (!returns || returns.length < 10) return 0;

  const sorted = [...returns].sort((a, b) => a - b);
  const cutoffIndex = Math.floor((1 - confidence) * sorted.length);

  if (cutoffIndex <= 0) return Math.abs(sorted[0]);

  // CVaR = 超过VaR阈值的平均损失
  const tailLosses = sorted.slice(0, cutoffIndex);
  const cvar = Math.abs(tailLosses.reduce((s, r) => s + r, 0) / tailLosses.length);

  return cvar;
}

/**
 * 计算 Sortino Ratio (只计算下行波动率)
 * @param {Array} equityCurve - [{ time, equity }]
 * @param {number} riskFreeRate - 年化无风险利率
 * @returns {number}
 */
export function calculateSortinoRatio(equityCurve, riskFreeRate = 0.025) {
  const returns = calcDailyReturns(equityCurve);
  if (returns.length < 5) return 0;

  const dailyRf = riskFreeRate / 252;
  const excessReturns = returns.map(r => r - dailyRf);
  const mean = excessReturns.reduce((s, r) => s + r, 0) / excessReturns.length;

  // 只计算下行偏差
  const downsideReturns = excessReturns.filter(r => r < 0);
  if (downsideReturns.length === 0) return mean > 0 ? Infinity : 0;

  const downsideVariance = downsideReturns.reduce((s, r) => s + r * r, 0) / downsideReturns.length;
  const downsideStd = Math.sqrt(downsideVariance);

  return downsideStd > 0 ? (mean / downsideStd) * Math.sqrt(252) : 0;
}

/**
 * 计算交易记录的风险度量指标 (Phase 2: 增加 CVaR + Sortino)
 */
export function calculateRiskMetrics(tradeHistory = [], equityCurve = [], config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };

  const closedTrades = tradeHistory.filter((t) => t.pnl !== undefined);
  const wins = closedTrades.filter((t) => t.pnl > 0);
  const losses = closedTrades.filter((t) => t.pnl < 0);
  const winRate = closedTrades.length > 0 ? wins.length / closedTrades.length : 0;

  const avgWin = wins.length > 0
    ? wins.reduce((s, t) => s + t.pnl, 0) / wins.length : 0;
  const avgLoss = losses.length > 0
    ? Math.abs(losses.reduce((s, t) => s + t.pnl, 0) / losses.length) : 0;
  const profitFactor = avgLoss > 0 ? avgWin / avgLoss : avgWin > 0 ? Infinity : 0;

  const { maxDrawdown, maxDrawdownRate } = calcMaxDrawdown(equityCurve);
  const sharpeRatio = calcSharpeRatio(equityCurve, cfg.riskFreeRate);
  const sortinoRatio = calculateSortinoRatio(equityCurve, cfg.riskFreeRate);

  const dailyReturns = calcDailyReturns(equityCurve);
  const var95 = calcHistoricalVaR(dailyReturns, cfg.varConfidence);
  const cvar95 = calculateCVaR(dailyReturns, cfg.varConfidence);

  let maxConsecutiveLosses = 0;
  let currentStreak = 0;
  for (const t of closedTrades) {
    if (t.pnl < 0) {
      currentStreak++;
      maxConsecutiveLosses = Math.max(maxConsecutiveLosses, currentStreak);
    } else {
      currentStreak = 0;
    }
  }

  return {
    totalTrades: closedTrades.length,
    winRate,
    profitFactor,
    avgWin,
    avgLoss,
    maxDrawdown,
    maxDrawdownRate,
    sharpeRatio,
    sortinoRatio,
    var95,
    cvar95,
    maxConsecutiveLosses,
    isDrawdownAlert: maxDrawdownRate >= cfg.maxDrawdownAlert,
  };
}

// ============================================================
// 4. AI 风险评分联动
// ============================================================

export function adjustSignalByAIRisk(signal, aiRisk) {
  if (!aiRisk || !signal || signal.action === 'HOLD') return signal;

  const { riskScore = 50 } = aiRisk;
  let adjustedConfidence = signal.confidence || 0;
  let riskNote = '';

  // 乖离率风险降权
  const biasMA5 = signal.strategyMeta?.trendClassifier?.biasMA5;
  if (typeof biasMA5 === 'number' && Math.abs(biasMA5) > 5 && signal.action === 'BUY') {
    adjustedConfidence *= 0.7;
    riskNote += ` [乖离${biasMA5.toFixed(1)}%降权]`;
  }

  if (signal.action === 'BUY') {
    if (riskScore > 70) {
      adjustedConfidence *= 0.5;
      riskNote = ' [AI高风险降权]';
    } else if (riskScore > 55) {
      adjustedConfidence *= 0.8;
      riskNote = ' [AI中风险降权]';
    } else if (riskScore < 30) {
      adjustedConfidence = Math.min(adjustedConfidence * 1.1, 0.95);
      riskNote = ' [AI低风险增权]';
    }
  } else if (signal.action === 'SELL') {
    if (riskScore > 70) {
      adjustedConfidence = Math.min(adjustedConfidence * 1.2, 0.95);
      riskNote = ' [AI高风险增权]';
    }
  }

  if (signal.action === 'BUY' && riskScore > 80) {
    return {
      ...signal,
      action: 'HOLD',
      confidence: 0,
      message: `AI风险过高(${riskScore}), 买入信号被过滤`,
      filteredByRisk: true,
    };
  }

  return {
    ...signal,
    confidence: Math.round(adjustedConfidence * 100) / 100,
    message: (signal.message || '') + riskNote,
    aiRiskScore: riskScore,
  };
}

// ============================================================
// 内部辅助函数
// ============================================================

function calcMaxDrawdown(equityCurve) {
  if (!equityCurve || equityCurve.length < 2) {
    return { maxDrawdown: 0, maxDrawdownRate: 0 };
  }

  let peak = equityCurve[0].equity;
  let maxDD = 0;
  let maxDDRate = 0;

  for (const point of equityCurve) {
    if (point.equity > peak) peak = point.equity;
    const dd = peak - point.equity;
    const ddRate = peak > 0 ? dd / peak : 0;
    if (ddRate > maxDDRate) {
      maxDD = dd;
      maxDDRate = ddRate;
    }
  }

  return { maxDrawdown: maxDD, maxDrawdownRate: maxDDRate };
}

function calcDailyReturns(equityCurve) {
  if (!equityCurve || equityCurve.length < 2) return [];
  const returns = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const prev = equityCurve[i - 1].equity;
    if (prev > 0) {
      returns.push((equityCurve[i].equity - prev) / prev);
    }
  }
  return returns;
}

function calcSharpeRatio(equityCurve, riskFreeRate = 0.025) {
  const returns = calcDailyReturns(equityCurve);
  if (returns.length < 5) return 0;

  const dailyRf = riskFreeRate / 252;
  const excessReturns = returns.map((r) => r - dailyRf);
  const mean = excessReturns.reduce((s, r) => s + r, 0) / excessReturns.length;
  const variance =
    excessReturns.reduce((s, r) => s + Math.pow(r - mean, 2), 0) /
    (excessReturns.length - 1);
  const std = Math.sqrt(variance);

  return std > 0 ? (mean / std) * Math.sqrt(252) : 0;
}

function calcHistoricalVaR(returns, confidence = 0.95) {
  if (!returns || returns.length < 10) return 0;
  const sorted = [...returns].sort((a, b) => a - b);
  const index = Math.floor((1 - confidence) * sorted.length);
  return Math.abs(sorted[index] || 0);
}

// ============================================================
// 导出配置（供 UI 使用）
// ============================================================

export { DEFAULT_CONFIG as RISK_DEFAULT_CONFIG };
