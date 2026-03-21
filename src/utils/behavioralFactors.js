/**
 * 行为金融学因子 - A股特色
 *
 * Phase 3:
 * 1. 筹码分布近似 (Volume Profile)
 * 2. 主力资金流检测
 * 3. 情绪传导因子
 */

/**
 * 筹码分布近似 (Volume Profile)
 * 按价格区间统计成交量分布，识别密集成交区
 * @param {Array} klineData - [[time, open, close, high, low, vol], ...]
 * @param {Number} lookback - 回看周期 (默认60)
 * @param {Number} bins - 价格区间数 (默认20)
 * @returns {{ resistance: number, support: number, concentrationZones: Array, isConcentrated: boolean }}
 */
export function approximateChipDistribution(klineData, lookback = 60, bins = 20) {
  const empty = { resistance: 0, support: 0, concentrationZones: [], isConcentrated: false };
  if (!klineData || klineData.length < lookback) return empty;

  const slice = klineData.slice(-lookback);
  const currentPrice = parseFloat(slice[slice.length - 1][2]);

  // 找到价格范围
  let minPrice = Infinity;
  let maxPrice = -Infinity;
  for (const bar of slice) {
    const low = parseFloat(bar[4]);
    const high = parseFloat(bar[3]);
    if (low < minPrice) minPrice = low;
    if (high > maxPrice) maxPrice = high;
  }

  if (maxPrice <= minPrice) return empty;

  const binSize = (maxPrice - minPrice) / bins;
  const volumeProfile = new Array(bins).fill(0);
  const priceLabels = [];

  for (let i = 0; i < bins; i++) {
    priceLabels.push(minPrice + binSize * (i + 0.5));
  }

  // 将每根K线的成交量按价格区间分配
  for (const bar of slice) {
    const open = parseFloat(bar[1]);
    const close = parseFloat(bar[2]);
    const high = parseFloat(bar[3]);
    const low = parseFloat(bar[4]);
    const vol = parseFloat(bar[5]);

    // 简化：将成交量均匀分配到K线覆盖的价格区间
    const barLow = Math.max(low, minPrice);
    const barHigh = Math.min(high, maxPrice);

    const startBin = Math.floor((barLow - minPrice) / binSize);
    const endBin = Math.min(Math.floor((barHigh - minPrice) / binSize), bins - 1);
    const coveredBins = Math.max(endBin - startBin + 1, 1);
    const volPerBin = vol / coveredBins;

    for (let b = Math.max(0, startBin); b <= endBin; b++) {
      volumeProfile[b] += volPerBin;
    }
  }

  // 找到总成交量
  const totalVol = volumeProfile.reduce((a, b) => a + b, 0);
  if (totalVol === 0) return empty;

  // 识别密集成交区 (成交量 > 平均值 * 1.5)
  const avgVol = totalVol / bins;
  const concentrationZones = [];

  for (let i = 0; i < bins; i++) {
    if (volumeProfile[i] > avgVol * 1.5) {
      concentrationZones.push({
        price: priceLabels[i],
        volume: volumeProfile[i],
        ratio: volumeProfile[i] / totalVol,
      });
    }
  }

  // 找到当前价格上方最近的密集区（压力）和下方最近的密集区（支撑）
  let resistance = 0;
  let support = 0;
  let minResistDist = Infinity;
  let minSupportDist = Infinity;

  for (const zone of concentrationZones) {
    const dist = zone.price - currentPrice;
    if (dist > 0 && dist < minResistDist) {
      minResistDist = dist;
      resistance = zone.price;
    } else if (dist < 0 && Math.abs(dist) < minSupportDist) {
      minSupportDist = Math.abs(dist);
      support = zone.price;
    }
  }

  // 筹码集中度：最大密集区成交量占比 > 15%
  const maxZoneRatio = concentrationZones.length > 0
    ? Math.max(...concentrationZones.map(z => z.ratio))
    : 0;
  const isConcentrated = maxZoneRatio > 0.15;

  return { resistance, support, concentrationZones, isConcentrated };
}

/**
 * 主力资金流检测
 * 大单检测 + 累计资金流方向
 * @param {Array} klineData
 * @param {Number} lookback - 回看周期 (默认30)
 * @returns {{ netFlow: number, trend: 'BUYING'|'SELLING'|'NEUTRAL', strength: number }}
 */
export function detectMoneyFlow(klineData, lookback = 30) {
  const neutral = { netFlow: 0, trend: 'NEUTRAL', strength: 0 };
  if (!klineData || klineData.length < lookback + 20) return neutral;

  const slice = klineData.slice(-lookback - 20);

  // 计算20日均量（用于判断大单）
  let volSum = 0;
  for (let i = 0; i < 20; i++) {
    volSum += parseFloat(slice[i][5]);
  }
  const avgVol = volSum / 20;

  if (avgVol <= 0) return neutral;

  // 分析最近 lookback 根K线
  const recentBars = slice.slice(20);
  let netFlow = 0;
  let bigBuyVol = 0;
  let bigSellVol = 0;

  for (const bar of recentBars) {
    const open = parseFloat(bar[1]);
    const close = parseFloat(bar[2]);
    const vol = parseFloat(bar[5]);

    // 大单判定：成交量 > 2倍均量
    const isBigOrder = vol > avgVol * 2;

    if (isBigOrder) {
      if (close > open) {
        // 阳线大单 → 主力买入
        bigBuyVol += vol;
        netFlow += vol;
      } else if (close < open) {
        // 阴线大单 → 主力卖出
        bigSellVol += vol;
        netFlow -= vol;
      }
    }
  }

  const totalBigVol = bigBuyVol + bigSellVol;
  if (totalBigVol === 0) return neutral;

  // 资金流强度 (0-1)
  const strength = Math.min(Math.abs(netFlow) / totalBigVol, 1);

  let trend = 'NEUTRAL';
  if (netFlow > 0 && strength > 0.3) {
    trend = 'BUYING';
  } else if (netFlow < 0 && strength > 0.3) {
    trend = 'SELLING';
  }

  return { netFlow, trend, strength };
}

/**
 * 情绪传导因子
 * 连续阳线/阴线、成交量趋势、振幅收窄
 * @param {Array} klineData
 * @returns {{ momentum: number, participation: number, squeeze: boolean, overallSentiment: number }}
 */
export function calculateSentimentFactor(klineData) {
  const neutral = { momentum: 0.5, participation: 0.5, squeeze: false, overallSentiment: 0.5 };
  if (!klineData || klineData.length < 20) return neutral;

  const recent = klineData.slice(-10);

  // 1. 趋势惯性：连续阳线/阴线计数
  let consecutiveBull = 0;
  let consecutiveBear = 0;
  for (let i = recent.length - 1; i >= 0; i--) {
    const close = parseFloat(recent[i][2]);
    const open = parseFloat(recent[i][1]);
    if (close > open) {
      if (consecutiveBear > 0) break;
      consecutiveBull++;
    } else if (close < open) {
      if (consecutiveBull > 0) break;
      consecutiveBear++;
    } else {
      break;
    }
  }

  // momentum: 0=极度看空, 0.5=中性, 1=极度看多
  let momentum = 0.5;
  if (consecutiveBull > 0) {
    momentum = Math.min(0.5 + consecutiveBull * 0.1, 1);
  } else if (consecutiveBear > 0) {
    momentum = Math.max(0.5 - consecutiveBear * 0.1, 0);
  }

  // 2. 参与度：成交量递增/递减
  const vols = recent.map(bar => parseFloat(bar[5]));
  let volIncreasing = 0;
  let volDecreasing = 0;
  for (let i = 1; i < vols.length; i++) {
    if (vols[i] > vols[i - 1] * 1.05) volIncreasing++;
    else if (vols[i] < vols[i - 1] * 0.95) volDecreasing++;
  }

  // participation: 0=缩量, 0.5=平稳, 1=放量
  let participation = 0.5;
  if (volIncreasing > volDecreasing + 2) {
    participation = Math.min(0.5 + (volIncreasing - volDecreasing) * 0.08, 1);
  } else if (volDecreasing > volIncreasing + 2) {
    participation = Math.max(0.5 - (volDecreasing - volIncreasing) * 0.08, 0);
  }

  // 3. 振幅收窄检测（变盘前兆）
  const amplitudes = recent.map(bar => {
    const high = parseFloat(bar[3]);
    const low = parseFloat(bar[4]);
    const close = parseFloat(bar[2]);
    return close > 0 ? (high - low) / close : 0;
  });

  const firstHalf = amplitudes.slice(0, 5);
  const secondHalf = amplitudes.slice(5);
  const avgFirst = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
  const avgSecond = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

  // 振幅收窄 > 30% 视为变盘前兆
  const squeeze = avgFirst > 0 && (avgSecond / avgFirst) < 0.7;

  // 综合情绪 (0-1)
  const overallSentiment = momentum * 0.5 + participation * 0.3 + (squeeze ? 0.1 : 0) + 0.1 * 0.5;

  return { momentum, participation, squeeze, overallSentiment };
}
