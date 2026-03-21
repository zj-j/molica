import {
    calculateMA,
    calculateMACD,
    calculateBOLL,
    calculateRSI,
    calculateKDJ,
    calculateATR,
    calculateADX,
    zScoreNormalize,
} from "@/utils/indicators";
import { checkStopLoss, adjustSignalByAIRisk } from "@/services/riskManager";
import { runAllStrategies } from "@/strategies";

/**
 * @typedef {Object} KlineItem
 * @property {string} time
 * @property {number} open
 * @property {number} close
 * @property {number} high
 * @property {number} low
 * @property {number} vol
 */

/**
 * @typedef {Object} AnalysisResult
 * @property {'BUY'|'SELL'|'HOLD'} action
 * @property {string} [type]
 * @property {number} [confidence]
 * @property {string} [message]
 * @property {string} [regime]
 * @property {Object} [factors]
 */

/**
 * Strategy Engine for Intraday T+0 Trading
 *
 * Provides real-time Buy/Sell signals based on technical analysis.
 * Phase 1: Z-Score normalization + Bayesian signal combination + Regime detection
 * Phase 3: Multi-factor fusion with behavioral factors
 */

// 贝叶斯信号定义：每个指标的基础准确率
const BASE_SIGNAL_ACCURACY = Object.freeze({
    BOLL_OVERSOLD: 0.58,
    BOLL_OVERBOUGHT: 0.55,
    MACD_GOLD_STRONG: 0.62,
    MACD_GOLD_WEAK: 0.52,
    MACD_DEAD: 0.60,
    KDJ_OVERSOLD_GOLD: 0.58,
    KDJ_GOLD: 0.52,
    KDJ_OVERBOUGHT_DEAD: 0.57,
    KDJ_DEAD: 0.51,
    VOLUME_SPIKE_UP: 0.53,
    VOLUME_SPIKE_DOWN: 0.56,
    // Phase 3 行为因子
    CHIP_SUPPORT: 0.55,
    CHIP_RESISTANCE: 0.54,
    MONEY_FLOW_BUY: 0.57,
    MONEY_FLOW_SELL: 0.56,
    SENTIMENT_BULLISH: 0.53,
    SENTIMENT_BEARISH: 0.54,
    // Phase 4 外部量化策略
    BIAS_SAFE_BUY: 0.60,
    BIAS_DANGER: 0.65,
    TREND_STRONG_BULL: 0.58,
    TREND_BEAR_WARNING: 0.62,
    SHRINK_PULLBACK_BUY: 0.62,
    VOLUME_BREAKOUT_BUY: 0.60,
    BOTTOM_VOLUME_BUY: 0.55,
    ONE_YANG_THREE_YIN: 0.58,
    BOX_SUPPORT_BUY: 0.57,
    BOX_RESISTANCE_SELL: 0.57,
    BOX_BREAKOUT_BUY: 0.60,
    BOX_BREAKDOWN_SELL: 0.60,
    CHAN_FIRST_BUY: 0.60,
    CHAN_SECOND_BUY: 0.58,
    CHAN_THIRD_BUY: 0.55,
    CHAN_TOP_DIVERGENCE: 0.62,
    CHAN_BOTTOM_DIVERGENCE: 0.60,
    WAVE2_BOTTOM_BUY: 0.58,
    WAVE3_BREAKOUT_BUY: 0.55,
    WAVE5_TOP_SELL: 0.57,
    WAVEC_DECLINE_SELL: 0.55,
    SENTIMENT_BOTTOM_BUY: 0.58,
    SENTIMENT_TOP_SELL: 0.60,
    DRAGON_HEAD_BUY: 0.56,
    HAMMER_BUY: 0.58,
    BEARISH_ENGULFING_SELL: 0.60,
    MORNING_STAR_BUY: 0.62,
    EVENING_STAR_SELL: 0.62,
    VOLUME_BREAKDOWN_SELL: 0.58,
    DEATH_CROSS_SELL: 0.63,
});

// Regime 权重调整表
const REGIME_WEIGHT = Object.freeze({
    TRENDING: {
        MACD_GOLD_STRONG: 1.3, MACD_GOLD_WEAK: 1.1, MACD_DEAD: 1.3,
        BOLL_OVERSOLD: 0.7, BOLL_OVERBOUGHT: 0.7,
        KDJ_OVERSOLD_GOLD: 0.9, KDJ_GOLD: 0.9, KDJ_OVERBOUGHT_DEAD: 0.9, KDJ_DEAD: 0.9,
        VOLUME_SPIKE_UP: 1.1, VOLUME_SPIKE_DOWN: 1.1,
        CHIP_SUPPORT: 1.0, CHIP_RESISTANCE: 1.0,
        MONEY_FLOW_BUY: 1.1, MONEY_FLOW_SELL: 1.1,
        SENTIMENT_BULLISH: 1.0, SENTIMENT_BEARISH: 1.0,
        BIAS_SAFE_BUY: 1.2, BIAS_DANGER: 1.1, TREND_STRONG_BULL: 1.3, TREND_BEAR_WARNING: 1.3,
        SHRINK_PULLBACK_BUY: 1.2, VOLUME_BREAKOUT_BUY: 1.3, BOTTOM_VOLUME_BUY: 0.8,
        ONE_YANG_THREE_YIN: 1.1, BOX_SUPPORT_BUY: 0.7, BOX_RESISTANCE_SELL: 0.7,
        BOX_BREAKOUT_BUY: 1.2, BOX_BREAKDOWN_SELL: 1.2,
        CHAN_FIRST_BUY: 1.1, CHAN_SECOND_BUY: 1.1, CHAN_THIRD_BUY: 1.0,
        CHAN_TOP_DIVERGENCE: 1.2, CHAN_BOTTOM_DIVERGENCE: 1.1,
        WAVE2_BOTTOM_BUY: 1.0, WAVE3_BREAKOUT_BUY: 1.2, WAVE5_TOP_SELL: 1.1, WAVEC_DECLINE_SELL: 1.0,
        SENTIMENT_BOTTOM_BUY: 0.8, SENTIMENT_TOP_SELL: 1.1, DRAGON_HEAD_BUY: 1.2,
        HAMMER_BUY: 0.8, BEARISH_ENGULFING_SELL: 1.2, MORNING_STAR_BUY: 1.1, EVENING_STAR_SELL: 1.1,
        VOLUME_BREAKDOWN_SELL: 1.3, DEATH_CROSS_SELL: 1.3,
    },
    RANGING: {
        MACD_GOLD_STRONG: 0.7, MACD_GOLD_WEAK: 0.7, MACD_DEAD: 0.7,
        BOLL_OVERSOLD: 1.3, BOLL_OVERBOUGHT: 1.3,
        KDJ_OVERSOLD_GOLD: 1.2, KDJ_GOLD: 1.1, KDJ_OVERBOUGHT_DEAD: 1.2, KDJ_DEAD: 1.1,
        VOLUME_SPIKE_UP: 0.9, VOLUME_SPIKE_DOWN: 0.9,
        CHIP_SUPPORT: 1.1, CHIP_RESISTANCE: 1.1,
        MONEY_FLOW_BUY: 0.9, MONEY_FLOW_SELL: 0.9,
        SENTIMENT_BULLISH: 0.9, SENTIMENT_BEARISH: 0.9,
        BIAS_SAFE_BUY: 1.1, BIAS_DANGER: 1.3, TREND_STRONG_BULL: 0.7, TREND_BEAR_WARNING: 0.7,
        SHRINK_PULLBACK_BUY: 0.8, VOLUME_BREAKOUT_BUY: 0.8, BOTTOM_VOLUME_BUY: 1.0,
        ONE_YANG_THREE_YIN: 1.0, BOX_SUPPORT_BUY: 1.3, BOX_RESISTANCE_SELL: 1.3,
        BOX_BREAKOUT_BUY: 1.1, BOX_BREAKDOWN_SELL: 1.1,
        CHAN_FIRST_BUY: 0.9, CHAN_SECOND_BUY: 0.9, CHAN_THIRD_BUY: 0.8,
        CHAN_TOP_DIVERGENCE: 0.9, CHAN_BOTTOM_DIVERGENCE: 0.9,
        WAVE2_BOTTOM_BUY: 0.9, WAVE3_BREAKOUT_BUY: 0.8, WAVE5_TOP_SELL: 0.9, WAVEC_DECLINE_SELL: 0.9,
        SENTIMENT_BOTTOM_BUY: 1.1, SENTIMENT_TOP_SELL: 1.1, DRAGON_HEAD_BUY: 0.8,
        HAMMER_BUY: 1.2, BEARISH_ENGULFING_SELL: 0.9, MORNING_STAR_BUY: 1.1, EVENING_STAR_SELL: 1.1,
        VOLUME_BREAKDOWN_SELL: 1.1, DEATH_CROSS_SELL: 0.7,
    },
    NEUTRAL: {
        MACD_GOLD_STRONG: 1.0, MACD_GOLD_WEAK: 1.0, MACD_DEAD: 1.0,
        BOLL_OVERSOLD: 1.0, BOLL_OVERBOUGHT: 1.0,
        KDJ_OVERSOLD_GOLD: 1.0, KDJ_GOLD: 1.0, KDJ_OVERBOUGHT_DEAD: 1.0, KDJ_DEAD: 1.0,
        VOLUME_SPIKE_UP: 1.0, VOLUME_SPIKE_DOWN: 1.0,
        CHIP_SUPPORT: 1.0, CHIP_RESISTANCE: 1.0,
        MONEY_FLOW_BUY: 1.0, MONEY_FLOW_SELL: 1.0,
        SENTIMENT_BULLISH: 1.0, SENTIMENT_BEARISH: 1.0,
        BIAS_SAFE_BUY: 1.0, BIAS_DANGER: 1.0, TREND_STRONG_BULL: 1.0, TREND_BEAR_WARNING: 1.0,
        SHRINK_PULLBACK_BUY: 1.0, VOLUME_BREAKOUT_BUY: 1.0, BOTTOM_VOLUME_BUY: 1.0,
        ONE_YANG_THREE_YIN: 1.0, BOX_SUPPORT_BUY: 1.0, BOX_RESISTANCE_SELL: 1.0,
        BOX_BREAKOUT_BUY: 1.0, BOX_BREAKDOWN_SELL: 1.0,
        CHAN_FIRST_BUY: 1.0, CHAN_SECOND_BUY: 1.0, CHAN_THIRD_BUY: 1.0,
        CHAN_TOP_DIVERGENCE: 1.0, CHAN_BOTTOM_DIVERGENCE: 1.0,
        WAVE2_BOTTOM_BUY: 1.0, WAVE3_BREAKOUT_BUY: 1.0, WAVE5_TOP_SELL: 1.0, WAVEC_DECLINE_SELL: 1.0,
        SENTIMENT_BOTTOM_BUY: 1.0, SENTIMENT_TOP_SELL: 1.0, DRAGON_HEAD_BUY: 1.0,
        HAMMER_BUY: 1.0, BEARISH_ENGULFING_SELL: 1.0, MORNING_STAR_BUY: 1.0, EVENING_STAR_SELL: 1.0,
        VOLUME_BREAKDOWN_SELL: 1.0, DEATH_CROSS_SELL: 1.0,
    },
});

export class StrategyEngine {
    constructor() {
        this._aiRiskCache = null;
        this._behavioralFactors = null;
        this._indicatorCache = null; // { dataLen, macd, boLL, rsi, ma5, ma10, kdj, atr, adxData }
    }

    /**
     * 设置 AI 风险评分（由外部调用注入）
     * @param {Object} aiRisk - { riskScore, riskLevel, riskFactors }
     */
    setAIRisk(aiRisk) {
        this._aiRiskCache = aiRisk;
    }

    /**
     * 设置行为因子（由外部调用注入，Phase 3）
     * @param {Object} factors - { chip, moneyFlow, sentiment }
     */
    setBehavioralFactors(factors) {
        this._behavioralFactors = factors;
    }

    /**
     * 检查持仓止损/止盈
     */
    checkPositionRisk(position, currentPrice, config) {
        return checkStopLoss(position, currentPrice, config);
    }

    /**
     * Analyze current market data and generate signals
     * Phase 1: Bayesian + Regime + Z-Score
     * Phase 3: + Behavioral factors
     */
    analyze(klineData) {
        if (!klineData || !Array.isArray(klineData) || klineData.length < 30) {
            return {
                action: "HOLD", type: "", confidence: 0,
                message: "数据不足 (Need > 30 bars)",
            };
        }

        const lastVol = klineData[klineData.length - 1][5];
        if (lastVol === 0) {
            return {
                action: "HOLD", type: "SUSPENDED", confidence: 0,
                message: "无成交量/停牌",
            };
        }

        const rawTime = String(klineData[klineData.length - 1][0]);
        const timeStr = rawTime.split(" ")[1];

        if (timeStr && !this.isValidTime(timeStr)) {
            return {
                action: "HOLD", type: "MARKET_CLOSE", confidence: 0,
                message: "非策略交易时间",
            };
        }

        const closes = klineData.map((d) => parseFloat(d[2]));
        const vols = klineData.map((d) => parseFloat(d[5]));
        const dataLen = klineData.length;

        let macd, boLL, rsi, ma5, ma10, kdj, atr, adxData;
        try {
            const cache = this._indicatorCache;
            if (cache && cache.dataLen > 0 && dataLen - cache.dataLen <= 2 && dataLen >= cache.dataLen) {
                macd = cache.macd; boLL = cache.boLL; rsi = cache.rsi;
                ma5 = cache.ma5; ma10 = cache.ma10; kdj = cache.kdj;
                atr = cache.atr; adxData = cache.adxData;
            } else {
                macd = calculateMACD(klineData);
                boLL = calculateBOLL(klineData, 20, 2);
                rsi = calculateRSI(klineData, 14);
                ma5 = calculateMA(klineData, 5);
                ma10 = calculateMA(klineData, 10);
                kdj = calculateKDJ(klineData);
                atr = calculateATR(klineData);
                adxData = calculateADX(klineData);
                this._indicatorCache = { dataLen, macd, boLL, rsi, ma5, ma10, kdj, atr, adxData };
            }
        } catch (e) {
            console.warn("Indicator Calc Error", e);
            return { action: "HOLD", message: "指标计算中..." };
        }

        // Regime 检测
        const regime = this.detectRegime(adxData, closes.length - 1);

        // Z-Score 标准化
        const rsiZScores = zScoreNormalize(rsi, 20);
        const macdHistZScores = zScoreNormalize(macd.macd, 20);
        const kdjJZScores = zScoreNormalize(kdj.j, 20);

        // 收集贝叶斯信号
        const signals = this.collectSignals(
            closes, vols, macd, boLL, rsi, ma5, ma10, kdj,
            rsiZScores, macdHistZScores, kdjJZScores
        );

        // 运行外部量化策略
        let strategyMeta = {};
        let activeStrategies = [];
        try {
            const extResult = runAllStrategies(klineData);
            signals.push(...extResult.signals);
            strategyMeta = extResult.strategyMeta;
            activeStrategies = extResult.activeStrategies;
        } catch (e) {
            console.warn("External strategy error", e);
        }

        // 信号冲突仲裁
        const resolvedSignals = this.resolveConflicts(signals);

        // 贝叶斯融合
        let signal = this.bayesianCombine(resolvedSignals, regime);

        // 附加 regime 和 ATR 信息
        const i = closes.length - 1;
        signal.regime = regime;
        signal.atr = atr[i];
        signal.signals = resolvedSignals;
        signal.strategyMeta = strategyMeta;
        signal.activeStrategies = activeStrategies;

        // 附加止损价 (Phase 2)
        if (signal.action === 'BUY') {
            const buySignalsWithStop = signals.filter(s => s.direction === 'BUY' && s.stopPrice != null)
            if (buySignalsWithStop.length > 0) {
                buySignalsWithStop.sort((a, b) => b.strength - a.strength)
                signal.stopPrice = buySignalsWithStop[0].stopPrice
            } else {
                const lastClose = parseFloat(klineData[klineData.length - 1][2])
                if (atr[i] > 0) signal.stopPrice = lastClose - 1.5 * atr[i]
            }
        }

        // AI 风险联动
        if (this._aiRiskCache) {
            signal = adjustSignalByAIRisk(signal, this._aiRiskCache);
        }

        return signal;
    }

    /**
     * 检测市场状态 (Regime)
     * ADX > 25 = TRENDING, ADX < 20 = RANGING, 其他 = NEUTRAL
     */
    detectRegime(adxData, index) {
        const adxVal = adxData.adx[index];
        if (adxVal == null) return 'NEUTRAL';
        if (adxVal > 25) return 'TRENDING';
        if (adxVal < 20) return 'RANGING';
        return 'NEUTRAL';
    }

    /**
     * 收集所有指标的贝叶斯信号
     * 每个信号: { name, direction: 'BUY'|'SELL', strength: 0-1 }
     */
    collectSignals(closes, vols, macd, boLL, rsi, ma5, ma10, kdj,
                   rsiZScores, macdHistZScores, kdjJZScores) {
        const i = closes.length - 1;
        const signals = [];

        // --- BOLL + RSI Z-Score ---
        const price = closes[i];
        const lower = boLL.lower[i];
        const upper = boLL.upper[i];
        const mid = boLL.mid[i];
        const bollValid = upper && lower && mid && (upper - lower) / mid >= 0.005;

        if (bollValid) {
            const rsiZ = rsiZScores[i];
            if (price < lower && rsiZ != null && rsiZ < -1.5) {
                signals.push({
                    name: 'BOLL_OVERSOLD', direction: 'BUY',
                    strength: Math.min(Math.abs(rsiZ) / 3, 1),
                    detail: `BOLL超跌(RSI-Z=${rsiZ?.toFixed(2)})`,
                });
            } else if (price > upper && rsiZ != null && rsiZ > 1.5 && rsiZ < 2.5) {
                signals.push({
                    name: 'BOLL_OVERBOUGHT', direction: 'SELL',
                    strength: Math.min(rsiZ / 3, 1),
                    detail: `BOLL超买(RSI-Z=${rsiZ?.toFixed(2)})`,
                });
            }
        }

        // --- MACD ---
        if (i >= 2 && macd.diff[i] != null && macd.dea[i] != null) {
            const goldCross = macd.diff[i - 1] < macd.dea[i - 1] && macd.diff[i] > macd.dea[i];
            const deadCross = macd.diff[i - 1] > macd.dea[i - 1] && macd.diff[i] < macd.dea[i];
            const isBullishMA = ma5[i] > ma10[i];
            const isBearishMA = ma5[i] < ma10[i];
            const macdZ = macdHistZScores[i];

            if (goldCross && macd.diff[i] > 0 && isBullishMA) {
                signals.push({
                    name: 'MACD_GOLD_STRONG', direction: 'BUY',
                    strength: macdZ != null ? Math.min(Math.abs(macdZ) / 2, 1) : 0.7,
                    detail: 'MACD金叉+多头排列',
                });
            } else if (goldCross && macd.diff[i] <= 0) {
                signals.push({
                    name: 'MACD_GOLD_WEAK', direction: 'BUY',
                    strength: 0.4,
                    detail: 'MACD弱势金叉',
                });
            }
            if (deadCross && isBearishMA) {
                signals.push({
                    name: 'MACD_DEAD', direction: 'SELL',
                    strength: macdZ != null ? Math.min(Math.abs(macdZ) / 2, 1) : 0.7,
                    detail: 'MACD死叉+空头排列',
                });
            }
        }

        // --- KDJ Z-Score ---
        if (kdj && kdj.k[i] != null && kdj.d[i] != null && i >= 1) {
            const kdjGold = kdj.k[i - 1] < kdj.d[i - 1] && kdj.k[i] > kdj.d[i];
            const kdjDead = kdj.k[i - 1] > kdj.d[i - 1] && kdj.k[i] < kdj.d[i];
            const jZ = kdjJZScores[i];

            if (kdjGold && jZ != null && jZ < -1.5) {
                signals.push({
                    name: 'KDJ_OVERSOLD_GOLD', direction: 'BUY',
                    strength: Math.min(Math.abs(jZ) / 3, 1),
                    detail: `KDJ超卖金叉(J-Z=${jZ?.toFixed(2)})`,
                });
            } else if (kdjGold) {
                signals.push({
                    name: 'KDJ_GOLD', direction: 'BUY',
                    strength: 0.4,
                    detail: 'KDJ金叉',
                });
            }
            if (kdjDead && jZ != null && jZ > 1.5) {
                signals.push({
                    name: 'KDJ_OVERBOUGHT_DEAD', direction: 'SELL',
                    strength: Math.min(jZ / 3, 1),
                    detail: `KDJ超买死叉(J-Z=${jZ?.toFixed(2)})`,
                });
            } else if (kdjDead) {
                signals.push({
                    name: 'KDJ_DEAD', direction: 'SELL',
                    strength: 0.4,
                    detail: 'KDJ死叉',
                });
            }
        }

        // --- 量价 ---
        if (i >= 20) {
            let sumVol = 0;
            for (let j = 1; j <= 20; j++) sumVol += vols[i - j];
            const avgVol = sumVol / 20;
            const isSpike = vols[i] > avgVol * 2.5;

            if (isSpike) {
                const change = (closes[i] - closes[i - 1]) / closes[i - 1];
                if (change > 0.005) {
                    signals.push({
                        name: 'VOLUME_SPIKE_UP', direction: 'BUY',
                        strength: Math.min(vols[i] / (avgVol * 5), 1),
                        detail: '放量拉升',
                    });
                } else if (change < -0.005) {
                    signals.push({
                        name: 'VOLUME_SPIKE_DOWN', direction: 'SELL',
                        strength: Math.min(vols[i] / (avgVol * 5), 1),
                        detail: '放量杀跌',
                    });
                }
            }
        }

        // --- Phase 3: 行为因子 ---
        if (this._behavioralFactors) {
            const { chip, moneyFlow, sentiment } = this._behavioralFactors;

            if (chip) {
                if (price <= chip.support && chip.support > 0) {
                    signals.push({
                        name: 'CHIP_SUPPORT', direction: 'BUY',
                        strength: chip.isConcentrated ? 0.7 : 0.5,
                        detail: `筹码支撑(${chip.support.toFixed(2)})`,
                    });
                }
                if (price >= chip.resistance && chip.resistance > 0) {
                    signals.push({
                        name: 'CHIP_RESISTANCE', direction: 'SELL',
                        strength: chip.isConcentrated ? 0.7 : 0.5,
                        detail: `筹码压力(${chip.resistance.toFixed(2)})`,
                    });
                }
            }

            if (moneyFlow) {
                if (moneyFlow.trend === 'BUYING' && moneyFlow.strength > 0.5) {
                    signals.push({
                        name: 'MONEY_FLOW_BUY', direction: 'BUY',
                        strength: moneyFlow.strength,
                        detail: `主力流入(${moneyFlow.strength.toFixed(2)})`,
                    });
                } else if (moneyFlow.trend === 'SELLING' && moneyFlow.strength > 0.5) {
                    signals.push({
                        name: 'MONEY_FLOW_SELL', direction: 'SELL',
                        strength: moneyFlow.strength,
                        detail: `主力流出(${moneyFlow.strength.toFixed(2)})`,
                    });
                }
            }

            if (sentiment) {
                if (sentiment.overallSentiment > 0.6) {
                    signals.push({
                        name: 'SENTIMENT_BULLISH', direction: 'BUY',
                        strength: sentiment.overallSentiment,
                        detail: `情绪偏多(${sentiment.overallSentiment.toFixed(2)})`,
                    });
                } else if (sentiment.overallSentiment < 0.4) {
                    signals.push({
                        name: 'SENTIMENT_BEARISH', direction: 'SELL',
                        strength: 1 - sentiment.overallSentiment,
                        detail: `情绪偏空(${sentiment.overallSentiment.toFixed(2)})`,
                    });
                }
            }
        }

        return signals;
    }

    /**
     * 贝叶斯信号融合
     * 用后验概率替代硬编码阈值
     */
    /**
     * 信号冲突仲裁
     * - 同一策略同时出买卖信号时，保留 strength 更高的
     * - 结构策略(缠论/波浪)与动量策略(龙头)矛盾时，低置信度方加惩罚
     */
    resolveConflicts(signals) {
        const STRUCTURAL = new Set(['CHAN_FIRST_BUY','CHAN_SECOND_BUY','CHAN_THIRD_BUY','CHAN_TOP_DIVERGENCE','CHAN_BOTTOM_DIVERGENCE','WAVE2_BOTTOM_BUY','WAVE3_BREAKOUT_BUY','WAVE5_TOP_SELL','WAVEC_DECLINE_SELL']);
        const MOMENTUM   = new Set(['DRAGON_HEAD_BUY','VOLUME_BREAKOUT_BUY']);

        // 按方向分组
        const buySigs  = signals.filter(s => s.direction === 'BUY');
        const sellSigs = signals.filter(s => s.direction === 'SELL');

        // 检测结构 vs 动量冲突
        const hasStructuralBuy  = buySigs.some(s => STRUCTURAL.has(s.name));
        const hasStructuralSell = sellSigs.some(s => STRUCTURAL.has(s.name));
        const hasMomentumBuy    = buySigs.some(s => MOMENTUM.has(s.name));
        const hasMomentumSell   = sellSigs.some(s => MOMENTUM.has(s.name));

        const structSellVsMomentumBuy = hasStructuralSell && hasMomentumBuy;
        const structBuyVsMomentumSell = hasStructuralBuy  && hasMomentumSell;

        return signals.map(sig => {
            // 同方向内已无冲突，只处理跨方向结构/动量矛盾
            if (structSellVsMomentumBuy && MOMENTUM.has(sig.name) && sig.direction === 'BUY') {
                return { ...sig, strength: sig.strength * 0.6 };
            }
            if (structBuyVsMomentumSell && MOMENTUM.has(sig.name) && sig.direction === 'SELL') {
                return { ...sig, strength: sig.strength * 0.6 };
            }
            return sig;
        });
    }

    bayesianCombine(signals, regime) {
        if (signals.length === 0) {
            return {
                action: 'HOLD', type: 'NEUTRAL', confidence: 0,
                message: '观望中 (Wait)',
                scores: { buy: 0, sell: 0 },
            };
        }

        // 先验概率由 regime 决定
        const priorBuy = regime === 'TRENDING' ? 0.55 : regime === 'RANGING' ? 0.45 : 0.50;
        const priorSell = 1 - priorBuy;

        const regimeWeights = REGIME_WEIGHT[regime] || REGIME_WEIGHT.NEUTRAL;

        // 分离买卖信号
        const buySignals = signals.filter(s => s.direction === 'BUY');
        const sellSignals = signals.filter(s => s.direction === 'SELL');
        let buyPosterior = priorBuy;
        for (const sig of buySignals) {
            const baseAcc = BASE_SIGNAL_ACCURACY[sig.name] || 0.52;
            const weight = regimeWeights[sig.name] || 1.0;
            const adjustedAcc = Math.min(baseAcc * weight, 0.85);
            // 修正贝叶斯更新: strength 作为插值权重而非乘入似然两侧
            // fullPosterior = 完整贝叶斯更新后的后验
            // posterior = prior + strength * (fullPosterior - prior)
            const fullPosterior = (adjustedAcc * buyPosterior) /
                (adjustedAcc * buyPosterior + (1 - adjustedAcc) * (1 - buyPosterior));
            buyPosterior = buyPosterior + sig.strength * (fullPosterior - buyPosterior);
        }

        // 计算卖出后验概率
        let sellPosterior = priorSell;
        for (const sig of sellSignals) {
            const baseAcc = BASE_SIGNAL_ACCURACY[sig.name] || 0.52;
            const weight = regimeWeights[sig.name] || 1.0;
            const adjustedAcc = Math.min(baseAcc * weight, 0.85);
            const fullPosterior = (adjustedAcc * sellPosterior) /
                (adjustedAcc * sellPosterior + (1 - adjustedAcc) * (1 - sellPosterior));
            sellPosterior = sellPosterior + sig.strength * (fullPosterior - sellPosterior);
        }

        const allDetails = signals.map(s => s.detail).join(' | ');

        // 决策阈值: 后验概率 > 0.6 才触发
        const THRESHOLD = 0.6;

        if (buyPosterior > THRESHOLD && buyPosterior > sellPosterior &&
            (buySignals.length >= 2 || (buySignals.length === 1 && buySignals[0].strength >= 0.7 && buyPosterior > 0.7))) {
            return {
                action: 'BUY',
                type: 'BAYESIAN_RESONANCE',
                confidence: Math.min(buyPosterior, 0.95),
                message: `贝叶斯共振买入 [${allDetails}]`,
                scores: { buy: buyPosterior, sell: sellPosterior },
                factors: { buySignals: buySignals.length, sellSignals: sellSignals.length },
            };
        }

        if (sellPosterior > THRESHOLD && sellPosterior > buyPosterior &&
            (sellSignals.length >= 2 || (sellSignals.length === 1 && sellSignals[0].strength >= 0.7 && sellPosterior > 0.7))) {
            return {
                action: 'SELL',
                type: 'BAYESIAN_RESONANCE',
                confidence: Math.min(sellPosterior, 0.95),
                message: `贝叶斯共振卖出 [${allDetails}]`,
                scores: { buy: buyPosterior, sell: sellPosterior },
                factors: { buySignals: buySignals.length, sellSignals: sellSignals.length },
            };
        }

        // 弱信号
        if (signals.length > 0) {
            return {
                action: 'HOLD',
                type: 'WEAK_SIGNAL',
                confidence: 0,
                message: `信号不足 (买${buyPosterior.toFixed(2)}/卖${sellPosterior.toFixed(2)}) [${allDetails}]`,
                scores: { buy: buyPosterior, sell: sellPosterior },
            };
        }

        return {
            action: 'HOLD', type: 'NEUTRAL', confidence: 0,
            message: '观望中 (Wait)',
            scores: { buy: 0, sell: 0 },
        };
    }

    isValidTime(timeStr) {
        if (!timeStr) return false;
        const [h, m] = timeStr.split(":").map(Number);
        const t = h * 100 + m;
        if (t >= 935 && t <= 1130) return true;
        if (t >= 1300 && t <= 1457) return true;
        return false;
    }
}
