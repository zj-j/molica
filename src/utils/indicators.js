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
  for(let i = 1; i < data.length; i++) {
    const closeCurrent = parseFloat(data[i][2]);
    const closePrev = parseFloat(data[i-1][2]);
    changes.push(closeCurrent - closePrev);
  }

  // 2. 计算 RSI 序列
  for(let i = 0; i < data.length; i++) {
    if (i < period) {
      rsi.push(null);
      continue;
    }

    // 截取过去 period 天的变动
    let subChanges = changes.slice(i - period, i);
    let gains = subChanges.filter(c => c > 0).reduce((a, b) => a + b, 0);
    let losses = subChanges.filter(c => c < 0).reduce((a, b) => a + Math.abs(b), 0);

    let avgGain = gains / period;
    let avgLoss = losses / period;

    if (avgLoss === 0) {
      rsi.push(100);
    } else {
      let rs = avgGain / avgLoss;
      rsi.push(100 - (100 / (1 + rs)));
    }
  }
  return rsi;
};
