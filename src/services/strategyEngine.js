import {
    calculateMA,
    calculateMACD,
    calculateBOLL,
    calculateRSI,
} from "@/utils/indicators";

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
 */

/**
 * Strategy Engine for Intraday T+0 Trading
 *
 * Provides real-time Buy/Sell signals based on technical analysis of minutely data.
 * Designed for Chinese A-share trading rules (T+1 but "T+0" via holding inventory).
 */

export class StrategyEngine {
    constructor() {
        this.cache = new Map(); // Cache analysis to avoid jitter
    }

    /**
     * Analyze current market data and generate signals
     * @param {Array<Array<string|number>>} klineData - Standardized data [[time, open, close, low, high, vol], ...]
     * @returns {AnalysisResult}
     */
    analyze(klineData) {
        // 5. Edge Case: Empty or Insufficient Data
        if (!klineData || !Array.isArray(klineData) || klineData.length < 30) {
            return {
                action: "HOLD",
                type: "",
                confidence: 0,
                message: "数据不足 (Need > 30 bars)",
            };
        }

        // 5. Edge Case: Check for suspension (Volume is 0 for recent bars)
        const lastVol = klineData[klineData.length - 1][5];
        if (lastVol === 0) {
            return {
                action: "HOLD",
                type: "SUSPENDED",
                confidence: 0,
                message: "无成交量/停牌",
            };
        }

        const timeStr =
            String(klineData[klineData.length - 1][0]).split(" ")[1] ||
            String(klineData[klineData.length - 1][0]);

        // 1. Time Filter (9:30 - 14:57)
        if (!this.isValidTime(timeStr)) {
            return {
                action: "HOLD",
                type: "MARKET_CLOSE",
                confidence: 0,
                message: "非策略交易时间",
            };
        }

        // Format Data for Indicators
        const closes = klineData.map((d) => parseFloat(d[2]));
        // If data is Min-Line (Time Sharing), High/Low might be same as Close.
        // We use High/Low if available (index 3/4), else fallback to close.
        // const highs = klineData.map(d => parseFloat(d[3] || d[2]));
        // const lows = klineData.map(d => parseFloat(d[4] || d[2]));
        const vols = klineData.map((d) => parseFloat(d[5]));

        // Calculate Indicators
        // Use try-catch to be robust against malformed data
        let macd, boLL, rsi, ma5, ma10;
        try {
            macd = calculateMACD(klineData); // Expects klineData with close at index 2
            boLL = calculateBOLL(klineData, 20, 2);
            rsi = calculateRSI(klineData, 14); // Standard RSI 14
            ma5 = calculateMA(klineData, 5);
            ma10 = calculateMA(klineData, 10);
        } catch (e) {
            console.warn("Indicator Calc Error", e);
            return { action: "HOLD", message: "指标计算中..." };
        }

        // --- Strategy 1: Bollinger Band Reversion (Scalping) ---
        const sig1 = this.checkBollingerReversion(closes, boLL, rsi);
        if (sig1.action !== "HOLD") return sig1;

        // --- Strategy 2: MACD Momentum + MA Trend ---
        const sig2 = this.checkMACDTrend(closes, macd, ma5, ma10);
        if (sig2.action !== "HOLD") return sig2;

        // --- Strategy 3: Volume Breakout (VPA) ---
        const sig3 = this.checkVolumeBreakout(closes, vols);
        if (sig3.action !== "HOLD") return sig3;

        return {
            action: "HOLD",
            type: "NEUTRAL",
            confidence: 0,
            message: "观望中 (Wait)",
        };
    }

    isValidTime(timeStr) {
        // Format HH:mm
        if (!timeStr) return false;
        const [h, m] = timeStr.split(":").map(Number);
        const t = h * 100 + m; // 930

        // 9:35 - 11:30 (Skip first 5 mins for stability)
        // 13:00 - 14:57 (Allowed timeframe)
        if (t >= 935 && t <= 1130) return true;
        if (t >= 1300 && t <= 1457) return true;
        return false;
    }

    checkBollingerReversion(closes, boll, rsi) {
        const i = closes.length - 1;
        const price = closes[i];
        const lower = boll.lower[i];
        const upper = boll.upper[i];
        const rsiVal = rsi[i];

        // 计算当前涨幅 (近似计算: (Current - Prev) / Prev)
        // 注意：这里使用的是分钟收盘价，更准确应该用日涨幅，但如果分钟线暴拉也符合逻辑
        // const prevPrice = closes[i - 1] || price;
        // const changeRate = (price - prevPrice) / prevPrice;

        // Buy Condition: Price < Lower Band AND RSI < 30 (Oversold)
        if (price < lower && rsiVal < 30) {
            return {
                action: "BUY",
                type: "BOLL_REVERSION",
                confidence: 0.85,
                message: `超跌反弹信号 (价破下轨, RSI=${rsiVal.toFixed(1)})`,
            };
        }

        // Sell Condition: Price > Upper Band AND RSI > 70 (Overbought)
        // FIX: 只要不是极速拉升（接近涨停逻辑），才提示回调
        // 如果此分钟涨幅巨大，或者整体处于高位但没回落，可能是板上
        // 这里简单做一个处理：如果RSI极高(>85)且紧贴上轨，可能是主升浪，先不做空
        if (price > upper && rsiVal > 70 && rsiVal < 85) {
            return {
                action: "SELL",
                type: "BOLL_REVERSION",
                confidence: 0.85,
                message: `超买回调信号 (价破上轨, RSI=${rsiVal.toFixed(1)})`,
            };
        } else if (price > upper && rsiVal >= 85) {
            // 极强状态，不发卖出信号，可能是板
            return {
                action: "HOLD",
                type: "SUPER_MOMENTUM",
                confidence: 0.9,
                message: "趋势极强 (疑似板上/主升浪)",
            };
        }

        return { action: "HOLD" };
    }

    checkMACDTrend(closes, macd, ma5, ma10) {
        const i = closes.length - 1;
        if (i < 2) return { action: "HOLD" };

        // MACD Data: diff, dea, macd(bar)
        const currDiff = macd.diff[i];
        // const currDea = macd.dea[i];

        // MA Trend
        const isBullishMA = ma5[i] > ma10[i];
        const isBearishMA = ma5[i] < ma10[i];

        // Buy: MACD Gold Cross (Diff crosses Dea upward) + Bullish MA
        // Logic: Diff was below Dea, now above. Or Bar turns positive.
        const goldCross =
            macd.diff[i - 1] < macd.dea[i - 1] && macd.diff[i] > macd.dea[i];

        // Stronger Buy: Zero Axis Kick (Diff > 0 and Gold Cross)
        if (goldCross && currDiff > 0 && isBullishMA) {
            return {
                action: "BUY",
                type: "MACD_TREND",
                confidence: 0.9,
                message: "趋势共振 (MACD金叉 + 多头排列)",
            };
        }

        // Weak Buy (Rebound): Gold Cross below zero
        if (goldCross && currDiff <= 0) {
            return {
                action: "BUY",
                type: "MACD_REBOUND",
                confidence: 0.6,
                message: "底部反弹 (弱势金叉)",
            };
        }

        // Sell: Dead Cross
        const deadCross =
            macd.diff[i - 1] > macd.dea[i - 1] && macd.diff[i] < macd.dea[i];
        if (deadCross && isBearishMA) {
            return {
                action: "SELL",
                type: "MACD_TREND",
                confidence: 0.9,
                message: "顶部确立 (MACD死叉 + 空头排列)",
            };
        }

        return { action: "HOLD" };
    }

    checkVolumeBreakout(closes, vols) {
        const i = closes.length - 1;
        if (i < 20) return { action: "HOLD" };

        const currVol = vols[i];
        // Calculate Avg Vol of last 20
        let sumVol = 0;
        for (let j = 1; j <= 20; j++) sumVol += vols[i - j];
        const avgVol = sumVol / 20;

        // Condition: Volume > 2.5x Avg
        const isSpike = currVol > avgVol * 2.5;
        if (!isSpike) return { action: "HOLD" };

        const currClose = closes[i];
        const prevClose = closes[i - 1];
        const change = (currClose - prevClose) / prevClose;

        // Buy: Huge Vol + Price Up > 0.5% in 1 min
        if (change > 0.005) {
            return {
                action: "BUY",
                type: "VOL_BREAKOUT",
                confidence: 0.75,
                message: "放量拉升主力异动",
            };
        }

        // Sell: Huge Vol + Price Down < -0.5%
        if (change < -0.005) {
            return {
                action: "SELL",
                type: "VOL_BREAKOUT",
                confidence: 0.8,
                message: "放量杀跌恐慌盘",
            };
        }

        return { action: "HOLD" };
    }
}
