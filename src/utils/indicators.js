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
    let rsi = [];
    let changes = [];

    // 1. 计算每日涨跌额
    for (let i = 1; i < data.length; i++) {
        const closeCurrent = parseFloat(data[i][2]);
        const closePrev = parseFloat(data[i - 1][2]);
        changes.push(closeCurrent - closePrev);
    }

    // 2. 计算 RSI 序列
    for (let i = 0; i < data.length; i++) {
        if (i < period) {
            rsi.push(null);
            continue;
        }

        // 截取过去 period 天的变动
        let subChanges = changes.slice(i - period, i);
        let gains = subChanges.filter((c) => c > 0).reduce((a, b) => a + b, 0);
        let losses = subChanges
            .filter((c) => c < 0)
            .reduce((a, b) => a + Math.abs(b), 0);

        let avgGain = gains / period;
        let avgLoss = losses / period;

        if (avgLoss === 0) {
            rsi.push(100);
        } else {
            let rs = avgGain / avgLoss;
            rsi.push(100 - 100 / (1 + rs));
        }
    }
    return rsi;
};

/**
 * 计算平滑异同移动平均线 (MACD)
 * 标准参数: 12, 26, 9
 * 返回: { diff:[], dea:[], macd:[] }
 */
export const calculateMACD = (data, short = 12, long = 26, mid = 9) => {
    const closes = data.map((d) => parseFloat(d[2]));
    const emaShort = calcEMA(closes, short);
    const emaLong = calcEMA(closes, long);

    let diff = [];
    let dea = [];
    let macd = [];

    for (let i = 0; i < closes.length; i++) {
        const d = emaShort[i] - emaLong[i];
        diff.push(d);
    }

    dea = calcEMA(diff, mid);

    for (let i = 0; i < closes.length; i++) {
        macd.push((diff[i] - dea[i]) * 2);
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
 * 计算指数移动平均 (EMA) - 辅助函数
 */
const calcEMA = (data, n) => {
    let ema = [];
    let k = 2 / (n + 1);
    // 初值通常取SMA或第一项
    let prevVal = data[0];
    ema.push(prevVal);

    for (let i = 1; i < data.length; i++) {
        const val = data[i] * k + prevVal * (1 - k);
        ema.push(val);
        prevVal = val;
    }
    return ema;
};
