/**
 * 计算移动平均线 (MA)
 * @param {Array} data K线数据 [[date, open, close...], ...]
 * @param {Number} dayCount 周期 (5, 10, 20)
 */
export const calculateMA = (data, dayCount) => {
    let result = [];
    for (let i = 0, len = data.length; i < len; i++) {
        if (i < dayCount - 1) {
            result.push(null);
            continue;
        }
        let sum = 0;
        // data[x][2] 假设是收盘价
        for (let j = 0; j < dayCount; j++) {
            sum += parseFloat(data[i - j][2]);
        }
        result.push(sum / dayCount);
    }
    return result;
};

/**
 * 计算相对强弱指标 (RSI) - 14日标准
 */
export const calculateRSI = (data, period = 14) => {
    const rsi = new Array(data.length).fill(null);
    if (data.length <= period) return rsi;

    // 1. 首个 avgGain / avgLoss 用 SMA 初始化（Wilder 标准做法）
    let sumGain = 0;
    let sumLoss = 0;
    for (let i = 1; i <= period; i++) {
        const change = parseFloat(data[i][2]) - parseFloat(data[i - 1][2]);
        if (change > 0) sumGain += change;
        else sumLoss += Math.abs(change);
    }
    let avgGain = sumGain / period;
    let avgLoss = sumLoss / period;
    rsi[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

    // 2. 后续用 Wilder 平滑（等价于 EMA alpha=1/period）
    for (let i = period + 1; i < data.length; i++) {
        const change = parseFloat(data[i][2]) - parseFloat(data[i - 1][2]);
        const gain = change > 0 ? change : 0;
        const loss = change < 0 ? Math.abs(change) : 0;
        avgGain = (avgGain * (period - 1) + gain) / period;
        avgLoss = (avgLoss * (period - 1) + loss) / period;
        rsi[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }

    return rsi;
};

/**
 * 计算平滑异同移动平均线 (MACD)
 * 标准参数: 12, 26, 9
 * 返回: { diff:[], dea:[], macd:[] }
 */
export const calculateMACD = (data, short = 12, long = 26, mid = 9) => {
    const len = data.length;
    const closes = data.map((d) => parseFloat(d[2]));
    const emaShort = calcEMA(closes, short);
    const emaLong = calcEMA(closes, long);

    // diff 只在 emaLong 有效（从 long-1 开始）后才有意义
    const diff = new Array(len).fill(null);
    for (let i = long - 1; i < len; i++) {
        diff[i] = emaShort[i] - emaLong[i];
    }

    // 只把有效的 diff 值传给 calcEMA 计算 DEA
    const validDiff = diff.slice(long - 1); // 去掉前面的 null
    const validDea = calcEMA(validDiff, mid);

    // 还原回完整长度
    const dea = new Array(len).fill(null);
    for (let i = 0; i < validDea.length; i++) {
        dea[long - 1 + i] = validDea[i];
    }

    const macd = new Array(len).fill(null);
    for (let i = long - 1; i < len; i++) {
        if (diff[i] != null && dea[i] != null) {
            macd[i] = (diff[i] - dea[i]) * 2;
        }
    }

    return { diff, dea, macd };
};

/**
 * 计算布林带 (Bollinger Bands)
 * 标准参数: N=20, P=2
 * 返回: { upper:[], mid:[], lower:[] }
 */
export const calculateBOLL = (data, n = 20, p = 2) => {
    const ma = calculateMA(data, n);
    const closes = data.map((d) => parseFloat(d[2]));
    let upper = [],
        mid = [],
        lower = [];

    for (let i = 0; i < closes.length; i++) {
        if (i < n - 1) {
            upper.push(null);
            mid.push(null);
            lower.push(null);
            continue;
        }

        // 计算标准差
        let sumSq = 0;
        const avg = ma[i];
        for (let j = 0; j < n; j++) {
            sumSq += Math.pow(closes[i - j] - avg, 2);
        }
        const stdDev = Math.sqrt(sumSq / n);

        mid.push(avg);
        upper.push(avg + p * stdDev);
        lower.push(avg - p * stdDev);
    }
    return { upper, mid, lower };
};

/**
 * 计算 KDJ 指标
 * 标准参数: N=9, M1=3, M2=3
 * 返回: { k:[], d:[], j:[] }
 */
export const calculateKDJ = (data, n = 9, m1 = 3, m2 = 3) => {
    let k = [];
    let d = [];
    let j = [];

    let prevK = 50;
    let prevD = 50;

    for (let i = 0; i < data.length; i++) {
        const close = parseFloat(data[i][2]);
        let lowestLow = parseFloat(data[i][4]); // Low is index 4 (standardized in StockTerminal)
        let highestHigh = parseFloat(data[i][3]); // High is index 3

        // Find Lowest Low and Highest High in past N days
        if (i >= n - 1) {
            for (let x = 0; x < n; x++) {
                const subLow = parseFloat(data[i - x][4]);
                const subHigh = parseFloat(data[i - x][3]);
                if (subLow < lowestLow) lowestLow = subLow;
                if (subHigh > highestHigh) highestHigh = subHigh;
            }
        } else {
            // Less than N days, just calculate with what we have
            for (let x = 0; x <= i; x++) {
                const subLow = parseFloat(data[i - x][4]);
                const subHigh = parseFloat(data[i - x][3]);
                if (subLow < lowestLow) lowestLow = subLow;
                if (subHigh > highestHigh) highestHigh = subHigh;
            }
        }

        let rsv = 0;
        if (highestHigh - lowestLow === 0) {
            rsv = 50; // Flat
        } else {
            rsv = ((close - lowestLow) / (highestHigh - lowestLow)) * 100;
        }

        // SMA for K and D
        // K = (1 * RSV + (M1 - 1) * PrevK) / M1
        // D = (1 * K   + (M2 - 1) * PrevD) / M2
        const currK = (rsv + (m1 - 1) * prevK) / m1;
        const currD = (currK + (m2 - 1) * prevD) / m2;
        const currJ = 3 * currK - 2 * currD;

        k.push(currK);
        d.push(currD);
        j.push(currJ);

        prevK = currK;
        prevD = currD;
    }

    return { k, d, j };
};

/**
 * 计算平均真实波幅 (ATR - Average True Range)
 * @param {Array} data K线数据 [[date, open, close, high, low, vol], ...]
 * @param {Number} period 周期 (默认14)
 * @returns {Array} ATR值数组
 */
export const calculateATR = (data, period = 14) => {
    const atr = new Array(data.length).fill(null);
    if (data.length < period + 1) return atr;

    const trValues = [];

    // 计算 True Range
    for (let i = 1; i < data.length; i++) {
        const high = parseFloat(data[i][3]);
        const low = parseFloat(data[i][4]);
        const prevClose = parseFloat(data[i - 1][2]);

        const tr = Math.max(
            high - low,
            Math.abs(high - prevClose),
            Math.abs(low - prevClose)
        );
        trValues.push(tr);
    }

    // 首个ATR用SMA初始化
    let sum = 0;
    for (let i = 0; i < period; i++) {
        sum += trValues[i];
    }
    let prevATR = sum / period;
    atr[period] = prevATR;

    // 后续用Wilder平滑
    for (let i = period + 1; i < data.length; i++) {
        const currentATR = (prevATR * (period - 1) + trValues[i - 1]) / period;
        atr[i] = currentATR;
        prevATR = currentATR;
    }

    return atr;
};

/**
 * 计算平均趋向指标 (ADX - Average Directional Index)
 * @param {Array} data K线数据
 * @param {Number} period 周期 (默认14)
 * @returns {Object} { adx: [], diPlus: [], diMinus: [] }
 */
export const calculateADX = (data, period = 14) => {
    const len = data.length;
    const adx = new Array(len).fill(null);
    const diPlus = new Array(len).fill(null);
    const diMinus = new Array(len).fill(null);

    if (len < period * 2) return { adx, diPlus, diMinus };

    const trValues = [];
    const plusDM = [];
    const minusDM = [];

    // 计算 TR, +DM, -DM
    for (let i = 1; i < len; i++) {
        const high = parseFloat(data[i][3]);
        const low = parseFloat(data[i][4]);
        const prevHigh = parseFloat(data[i - 1][3]);
        const prevLow = parseFloat(data[i - 1][4]);
        const prevClose = parseFloat(data[i - 1][2]);

        // True Range
        const tr = Math.max(
            high - low,
            Math.abs(high - prevClose),
            Math.abs(low - prevClose)
        );
        trValues.push(tr);

        // Directional Movement
        const upMove = high - prevHigh;
        const downMove = prevLow - low;

        plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
        minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
    }

    // 平滑 TR, +DM, -DM (Wilder平滑)
    let smoothTR = trValues.slice(0, period).reduce((a, b) => a + b, 0);
    let smoothPlusDM = plusDM.slice(0, period).reduce((a, b) => a + b, 0);
    let smoothMinusDM = minusDM.slice(0, period).reduce((a, b) => a + b, 0);

    const smoothedTR = [smoothTR];
    const smoothedPlusDM = [smoothPlusDM];
    const smoothedMinusDM = [smoothMinusDM];

    for (let i = period; i < trValues.length; i++) {
        smoothTR = smoothTR - smoothTR / period + trValues[i];
        smoothPlusDM = smoothPlusDM - smoothPlusDM / period + plusDM[i];
        smoothMinusDM = smoothMinusDM - smoothMinusDM / period + minusDM[i];

        smoothedTR.push(smoothTR);
        smoothedPlusDM.push(smoothPlusDM);
        smoothedMinusDM.push(smoothMinusDM);
    }

    // 计算 +DI, -DI
    const diPlusValues = [];
    const diMinusValues = [];

    for (let i = 0; i < smoothedTR.length; i++) {
        const idx = period + i;
        const plus = smoothedTR[i] > 0 ? (smoothedPlusDM[i] / smoothedTR[i]) * 100 : 0;
        const minus = smoothedTR[i] > 0 ? (smoothedMinusDM[i] / smoothedTR[i]) * 100 : 0;

        diPlus[idx] = plus;
        diMinus[idx] = minus;
        diPlusValues.push(plus);
        diMinusValues.push(minus);
    }

    // 计算 DX
    const dxValues = [];
    for (let i = 0; i < diPlusValues.length; i++) {
        const sum = diPlusValues[i] + diMinusValues[i];
        const dx = sum > 0 ? (Math.abs(diPlusValues[i] - diMinusValues[i]) / sum) * 100 : 0;
        dxValues.push(dx);
    }

    // 计算 ADX (DX的平滑)
    if (dxValues.length >= period) {
        let adxSum = dxValues.slice(0, period).reduce((a, b) => a + b, 0);
        let prevADX = adxSum / period;
        adx[period * 2 - 1] = prevADX;

        for (let i = period; i < dxValues.length; i++) {
            const currentADX = (prevADX * (period - 1) + dxValues[i]) / period;
            adx[period + i] = currentADX;
            prevADX = currentADX;
        }
    }

    return { adx, diPlus, diMinus };
};

/**
 * Z-Score 标准化
 * @param {Array} values 数值数组
 * @param {Number} lookback 回看周期 (默认20)
 * @returns {Array} z-score标准化后的数组
 */
export const zScoreNormalize = (values, lookback = 20) => {
    const result = new Array(values.length).fill(null);

    for (let i = lookback - 1; i < values.length; i++) {
        const slice = values.slice(i - lookback + 1, i + 1).filter(v => v != null);

        if (slice.length < lookback) {
            continue;
        }

        const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
        const variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / slice.length;
        const std = Math.sqrt(variance);

        if (std > 0 && values[i] != null) {
            result[i] = (values[i] - mean) / std;
        }
    }

    return result;
};

/**
 * GARCH(1,1) 波动率估计
 * @param {Array} returns 收益率序列
 * @param {Number} alpha ARCH系数 (默认0.1)
 * @param {Number} beta GARCH系数 (默认0.85)
 * @returns {Object} { volatility: [], forecast: number }
 */
export const garchEstimate = (returns, alpha = 0.1, beta = 0.85) => {
    const volatility = new Array(returns.length).fill(null);

    if (returns.length < 10) {
        return { volatility, forecast: 0 };
    }

    // 初始方差用历史方差
    const omega = 0.00001; // 长期方差水平
    let variance = returns.slice(0, 10).reduce((sum, r) => sum + r * r, 0) / 10;
    volatility[0] = Math.sqrt(variance);

    // GARCH递推
    for (let i = 1; i < returns.length; i++) {
        const prevReturn = returns[i - 1];
        variance = omega + alpha * prevReturn * prevReturn + beta * variance;
        volatility[i] = Math.sqrt(variance);
    }

    // 预测未来5期
    const forecast = Math.sqrt(variance);

    return { volatility, forecast };
};

/**
 * 计算乖离率 (Bias Rate)
 * @param {number} close - 收盘价
 * @param {number} maValue - 均线值
 * @returns {number} 乖离率百分比
 */
export const calculateBiasRate = (close, maValue) => {
  if (!maValue || maValue <= 0) return 0;
  return ((close - maValue) / maValue) * 100;
};

/**
 * MACD背驰检测 - 比较两段MACD柱面积
 * @param {Array} macdHist - MACD柱状图数组
 * @param {number} startA - 第一段起始索引
 * @param {number} endA - 第一段结束索引
 * @param {number} startB - 第二段起始索引
 * @param {number} endB - 第二段结束索引
 * @returns {boolean} true表示第二段面积小于第一段（背驰）
 */
export const detectMACDDivergence = (macdHist, startA, endA, startB, endB) => {
  if (!macdHist || endA >= macdHist.length || endB >= macdHist.length) return false;

  let areaA = 0;
  for (let i = startA; i <= endA; i++) {
    if (macdHist[i] != null) areaA += Math.abs(macdHist[i]);
  }

  let areaB = 0;
  for (let i = startB; i <= endB; i++) {
    if (macdHist[i] != null) areaB += Math.abs(macdHist[i]);
  }

  return areaB < areaA * 0.8;
};

/**
 * 计算指数移动平均 (EMA) - 辅助函数
 */
const calcEMA = (data, n) => {
    const ema = new Array(data.length).fill(null);
    if (data.length < n) return ema;

    const k = 2 / (n + 1);

    // 用前 N 个点的 SMA 作为初值（比直接取第一个点更准确）
    let sum = 0;
    for (let i = 0; i < n; i++) sum += data[i];
    let prevVal = sum / n;
    ema[n - 1] = prevVal;

    for (let i = n; i < data.length; i++) {
        const val = data[i] * k + prevVal * (1 - k);
        ema[i] = val;
        prevVal = val;
    }
    return ema;
};
