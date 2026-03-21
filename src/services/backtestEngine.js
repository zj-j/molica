/**
 * Backtest Engine - 策略回测引擎
 *
 * 基于历史K线数据模拟策略执行，输出回测报告。
 * Phase 2: 支持ATR动态止损 + Kelly仓位 + GARCH波动率调整
 */

import { StrategyEngine } from "@/services/strategyEngine";
import { calculateRiskMetrics, calculatePositionSize, RISK_DEFAULT_CONFIG } from "@/services/riskManager";
import { calculateATR, garchEstimate } from "@/utils/indicators";
import {
  approximateChipDistribution,
  detectMoneyFlow,
  calculateSentimentFactor,
} from "@/utils/behavioralFactors";

const DEFAULT_BACKTEST_CONFIG = Object.freeze({
  initialCapital: 0,
  commissionRate: 0.0003,
  stampDutyRate: 0.001,
  slippageRate: 0.001,
  minCommission: 5,
  usePositionSizing: true,
  useATRStops: true,          // Phase 2: 使用ATR动态止损
  useKelly: true,             // Phase 2: 使用Kelly仓位
  useGARCH: true,             // Phase 2: 使用GARCH波动率调整
  useBehavioralFactors: true, // Phase 3: 使用行为因子
});

/**
 * @typedef {Object} BacktestResult
 * @property {Array} trades
 * @property {Array} equityCurve
 * @property {Object} metrics
 * @property {Object} summary
 */

/**
 * 运行回测
 * @param {Array} klineData - 历史K线 [[time, open, close, low, high, vol], ...]
 * @param {Object} [config]
 * @returns {BacktestResult}
 */
export function runBacktest(klineData, config = {}) {
  const cfg = { ...DEFAULT_BACKTEST_CONFIG, ...config };
  const engine = new StrategyEngine();

  let capital = cfg.initialCapital;
  let position = null;
  const trades = [];
  const equityCurve = [];

  // 预计算ATR（Phase 2）
  const atrValues = cfg.useATRStops ? calculateATR(klineData) : null;

  // 预计算GARCH波动率（Phase 2）
  let garchVol = null;
  if (cfg.useGARCH && klineData.length > 30) {
    const closes = klineData.map(d => parseFloat(d[2]));
    const returns = [];
    for (let i = 1; i < closes.length; i++) {
      if (closes[i - 1] > 0) {
        returns.push((closes[i] - closes[i - 1]) / closes[i - 1]);
      }
    }
    const garchResult = garchEstimate(returns);
    garchVol = garchResult.volatility;
  }

  const startIndex = 30;

  for (let i = startIndex; i < klineData.length; i++) {
    const slice = klineData.slice(0, i + 1);
    const bar = klineData[i];
    const time = bar[0];
    const close = parseFloat(bar[2]);

    const holdingValue = position ? position.amount * close : 0;
    equityCurve.push({ time, equity: capital + holdingValue });

    // Phase 3: 注入行为因子
    if (cfg.useBehavioralFactors && i >= 60) {
      const chip = approximateChipDistribution(slice, 60);
      const moneyFlow = detectMoneyFlow(slice, 30);
      const sentiment = calculateSentimentFactor(slice);
      engine.setBehavioralFactors({ chip, moneyFlow, sentiment });
    }

    // 获取策略信号
    const signal = engine.analyze(slice);

    // 当前ATR值
    const currentATR = atrValues ? atrValues[i] : null;

    // GARCH波动率调整系数
    let volMultiplier = 1.0;
    if (garchVol && i > 1 && garchVol[i - 1] != null) {
      // 波动率高于均值 → 缩小仓位
      const avgVol = garchVol.slice(Math.max(0, i - 60), i).filter(v => v != null);
      if (avgVol.length > 0) {
        const meanVol = avgVol.reduce((a, b) => a + b, 0) / avgVol.length;
        if (meanVol > 0) {
          volMultiplier = Math.max(0.3, Math.min(1.5, meanVol / garchVol[i - 1]));
        }
      }
    }

    // 执行交易逻辑
    if (signal.action === "BUY" && !position && capital > 0) {
      const entryPrice = close * (1 + cfg.slippageRate);

      let stopPrice;
      if (cfg.useATRStops && currentATR && currentATR > 0) {
        stopPrice = entryPrice - RISK_DEFAULT_CONFIG.atrStopLossMultiplier * currentATR;
      } else {
        stopPrice = entryPrice * (1 - RISK_DEFAULT_CONFIG.stopLossRate);
      }

      let amount;
      if (cfg.usePositionSizing) {
        const sizing = calculatePositionSize({
          totalCapital: capital,
          entryPrice,
          stopPrice,
          currentHoldings: [],
          tradeHistory: cfg.useKelly ? trades : [],
          volatilityMultiplier: volMultiplier,
        });
        amount = sizing.suggestedAmount;
      } else {
        amount = Math.floor(capital / entryPrice / 100) * 100;
      }

      if (amount >= 100) {
        const cost = amount * entryPrice;
        const commission = Math.max(cost * cfg.commissionRate, cfg.minCommission);
        const totalCost = cost + commission;

        if (totalCost <= capital) {
          capital -= totalCost;
          position = {
            entryPrice, amount, entryTime: time,
            highestPrice: entryPrice,
            entryATR: currentATR,
          };
        }
      }
    } else if (position) {
      if (close > position.highestPrice) {
        position = { ...position, highestPrice: close };
      }

      // Phase 2: ATR动态止损检查
      let shouldExit = false;
      let exitReason = "SIGNAL";

      if (signal.action === "SELL") {
        shouldExit = true;
        exitReason = "SIGNAL";
      } else if (cfg.useATRStops && position.entryATR && position.entryATR > 0) {
        // ATR动态止损
        const atr = position.entryATR;
        const stopPrice = position.entryPrice - RISK_DEFAULT_CONFIG.atrStopLossMultiplier * atr;
        const takeProfitPrice = position.entryPrice + RISK_DEFAULT_CONFIG.atrTakeProfitMultiplier * atr;
        const trailingStop = position.highestPrice - RISK_DEFAULT_CONFIG.atrTrailingMultiplier * atr;
        const pnlRate = (close - position.entryPrice) / position.entryPrice;

        if (close <= stopPrice) {
          shouldExit = true;
          exitReason = "ATR_STOP_LOSS";
        } else if (close >= takeProfitPrice) {
          shouldExit = true;
          exitReason = "ATR_TAKE_PROFIT";
        } else if (close <= trailingStop && pnlRate > 0) {
          shouldExit = true;
          exitReason = "ATR_TRAILING";
        }
      } else {
        // 固定百分比止损（向后兼容）
        const pnlRate = (close - position.entryPrice) / position.entryPrice;
        const drawdownFromHigh = (position.highestPrice - close) / position.highestPrice;

        if (pnlRate <= -RISK_DEFAULT_CONFIG.stopLossRate) {
          shouldExit = true;
          exitReason = "STOP_LOSS";
        } else if (pnlRate >= RISK_DEFAULT_CONFIG.takeProfitRate) {
          shouldExit = true;
          exitReason = "TAKE_PROFIT";
        } else if (drawdownFromHigh >= RISK_DEFAULT_CONFIG.trailingStopRate && pnlRate > 0) {
          shouldExit = true;
          exitReason = "TRAILING_STOP";
        }
      }

      if (shouldExit) {
        const exitPrice = close * (1 - cfg.slippageRate);
        const revenue = position.amount * exitPrice;
        const commission = Math.max(revenue * cfg.commissionRate, cfg.minCommission);
        const stampDuty = revenue * cfg.stampDutyRate;
        const netRevenue = revenue - commission - stampDuty;
        const pnl = netRevenue - position.amount * position.entryPrice;
        const pnlRate = (exitPrice - position.entryPrice) / position.entryPrice;

        trades.push({
          entryTime: position.entryTime,
          exitTime: time,
          entryPrice: position.entryPrice,
          exitPrice,
          amount: position.amount,
          pnl,
          pnlRate,
          exitReason,
          commission: commission * 2 + stampDuty,
        });

        capital += netRevenue;
        position = null;
      }
    }
  }

  // 回测结束时平仓
  if (position && klineData.length > 0) {
    const lastClose = parseFloat(klineData[klineData.length - 1][2]);
    const exitPrice = lastClose;
    const revenue = position.amount * exitPrice;
    const commission = Math.max(revenue * cfg.commissionRate, cfg.minCommission);
    const stampDuty = revenue * cfg.stampDutyRate;
    const netRevenue = revenue - commission - stampDuty;
    const pnl = netRevenue - position.amount * position.entryPrice;
    const pnlRate = (exitPrice - position.entryPrice) / position.entryPrice;

    trades.push({
      entryTime: position.entryTime,
      exitTime: klineData[klineData.length - 1][0],
      entryPrice: position.entryPrice,
      exitPrice,
      amount: position.amount,
      pnl,
      pnlRate,
      exitReason: "END_OF_DATA",
      commission: commission * 2 + stampDuty,
    });

    capital += netRevenue;
  }

  const metrics = calculateRiskMetrics(trades, equityCurve);

  const totalPnl = trades.reduce((s, t) => s + t.pnl, 0);
  const totalCommission = trades.reduce((s, t) => s + t.commission, 0);
  const finalEquity = capital + (position ? position.amount * parseFloat(klineData[klineData.length - 1][2]) : 0);

  const summary = {
    initialCapital: cfg.initialCapital,
    finalEquity,
    totalReturn: (finalEquity - cfg.initialCapital) / cfg.initialCapital,
    totalPnl,
    totalCommission,
    totalTrades: trades.length,
    winRate: metrics.winRate,
    profitFactor: metrics.profitFactor,
    maxDrawdownRate: metrics.maxDrawdownRate,
    sharpeRatio: metrics.sharpeRatio,
    sortinoRatio: metrics.sortinoRatio,
    cvar95: metrics.cvar95,
  };

  return { trades, equityCurve, metrics, summary };
}

export { DEFAULT_BACKTEST_CONFIG };
