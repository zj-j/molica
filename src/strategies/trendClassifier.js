/**
 * 趋势分级策略 - 7级趋势状态 + 乖离率
 *
 * 移植自 daily_stock_analysis 的 TrendStatus 枚举和 _analyze_trend + _calculate_bias 逻辑
 */

import { calculateMA } from '@/utils/indicators'

export const TREND_STATUS = Object.freeze({
  STRONG_BULL: 'STRONG_BULL',
  BULL: 'BULL',
  WEAK_BULL: 'WEAK_BULL',
  CONSOLIDATION: 'CONSOLIDATION',
  WEAK_BEAR: 'WEAK_BEAR',
  BEAR: 'BEAR',
  STRONG_BEAR: 'STRONG_BEAR',
})

const TREND_LABELS = Object.freeze({
  STRONG_BULL: '强势多头',
  BULL: '多头',
  WEAK_BULL: '弱多头',
  CONSOLIDATION: '盘整',
  WEAK_BEAR: '弱空头',
  BEAR: '空头',
  STRONG_BEAR: '强势空头',
})

/**
 * 计算乖离率
 * @param {number} close - 收盘价
 * @param {number} maValue - 均线值
 * @returns {number} 乖离率百分比
 */
function calculateBiasRate(close, maValue) {
  if (!maValue || maValue <= 0) return 0
  return ((close - maValue) / maValue) * 100
}

/**
 * 7级趋势分级
 * @param {Array} klineData - K线数据 [[date, open, close, high, low, vol], ...]
 * @returns {Object} { trendStatus, trendLabel, trendStrength, biasMA5, biasMA10, biasMA20, ma5, ma10, ma20, ma60 }
 */
export function classifyTrend(klineData) {
  if (!klineData || klineData.length < 60) {
    return {
      trendStatus: TREND_STATUS.CONSOLIDATION,
      trendLabel: TREND_LABELS.CONSOLIDATION,
      trendStrength: 0,
      biasMA5: 0, biasMA10: 0, biasMA20: 0,
      ma5: null, ma10: null, ma20: null, ma60: null,
    }
  }

  const ma5Arr = calculateMA(klineData, 5)
  const ma10Arr = calculateMA(klineData, 10)
  const ma20Arr = calculateMA(klineData, 20)
  const ma60Arr = calculateMA(klineData, 60)

  const i = klineData.length - 1
  const close = parseFloat(klineData[i][2])
  const ma5 = ma5Arr[i]
  const ma10 = ma10Arr[i]
  const ma20 = ma20Arr[i]
  const ma60 = ma60Arr[i]

  const biasMA5 = calculateBiasRate(close, ma5)
  const biasMA10 = calculateBiasRate(close, ma10)
  const biasMA20 = calculateBiasRate(close, ma20)

  // 均线排列判断
  const bullAlign = ma5 > ma10 && ma10 > ma20  // 多头排列
  const bearAlign = ma5 < ma10 && ma10 < ma20  // 空头排列

  // 均线间距（用于判断强弱）
  const spread510 = ma10 > 0 ? Math.abs(ma5 - ma10) / ma10 * 100 : 0
  const spread1020 = ma20 > 0 ? Math.abs(ma10 - ma20) / ma20 * 100 : 0

  // 价格相对MA20位置
  const aboveMA20 = close > ma20
  const aboveMA60 = ma60 != null && close > ma60

  let trendStatus
  let trendStrength = 0

  if (bullAlign) {
    // 多头排列：判断强弱
    if (spread510 > 1.5 && spread1020 > 1.5 && aboveMA60) {
      trendStatus = TREND_STATUS.STRONG_BULL
      trendStrength = 1.0
    } else if (spread510 > 0.5 || spread1020 > 0.5) {
      trendStatus = TREND_STATUS.BULL
      trendStrength = 0.7
    } else {
      trendStatus = TREND_STATUS.WEAK_BULL
      trendStrength = 0.4
    }
  } else if (bearAlign) {
    // 空头排列：判断强弱
    if (spread510 > 1.5 && spread1020 > 1.5 && !aboveMA60) {
      trendStatus = TREND_STATUS.STRONG_BEAR
      trendStrength = -1.0
    } else if (spread510 > 0.5 || spread1020 > 0.5) {
      trendStatus = TREND_STATUS.BEAR
      trendStrength = -0.7
    } else {
      trendStatus = TREND_STATUS.WEAK_BEAR
      trendStrength = -0.4
    }
  } else {
    // 非标准排列 → 盘整，但根据价格位置微调
    if (aboveMA20 && aboveMA60) {
      trendStatus = TREND_STATUS.WEAK_BULL
      trendStrength = 0.2
    } else if (!aboveMA20 && !aboveMA60) {
      trendStatus = TREND_STATUS.WEAK_BEAR
      trendStrength = -0.2
    } else {
      trendStatus = TREND_STATUS.CONSOLIDATION
      trendStrength = 0
    }
  }

  return {
    trendStatus,
    trendLabel: TREND_LABELS[trendStatus],
    trendStrength,
    biasMA5, biasMA10, biasMA20,
    ma5, ma10, ma20, ma60,
  }
}

/**
 * 收集趋势策略的贝叶斯信号
 * @param {Object} trendResult - classifyTrend() 的返回值
 * @returns {Array} 信号数组 [{ name, direction, strength, detail }]
 */
export function collectTrendSignals(trendResult) {
  const signals = []
  const { trendStatus, biasMA5, trendStrength } = trendResult

  // BIAS_SAFE_BUY: 乖离率 < 2% 且趋势为 BULL+
  if (Math.abs(biasMA5) < 2 && (trendStatus === TREND_STATUS.BULL || trendStatus === TREND_STATUS.STRONG_BULL)) {
    signals.push({
      name: 'BIAS_SAFE_BUY', direction: 'BUY',
      strength: 0.6 + Math.abs(trendStrength) * 0.3,
      stopPrice: trendResult.ma20 * 0.985,
      detail: `乖离安全买入(bias=${biasMA5.toFixed(1)}%,${trendResult.trendLabel})`,
    })
  }

  // BIAS_DANGER: 乖离率 > 5%（防追高）
  if (biasMA5 > 5) {
    signals.push({
      name: 'BIAS_DANGER', direction: 'SELL',
      strength: Math.min(biasMA5 / 10, 1),
      detail: `乖离过大(bias=${biasMA5.toFixed(1)}%,防追高)`,
    })
  }

  // TREND_STRONG_BULL: 强势多头
  if (trendStatus === TREND_STATUS.STRONG_BULL) {
    signals.push({
      name: 'TREND_STRONG_BULL', direction: 'BUY',
      strength: 0.8,
      stopPrice: trendResult.ma20 * 0.985,
      detail: '强势多头排列',
    })
  }

  // TREND_BEAR_WARNING: 空头排列
  if (trendStatus === TREND_STATUS.BEAR || trendStatus === TREND_STATUS.STRONG_BEAR) {
    signals.push({
      name: 'TREND_BEAR_WARNING', direction: 'SELL',
      strength: Math.abs(trendStrength),
      detail: `${trendResult.trendLabel}排列`,
    })
  }

  return signals
}

/**
 * 统一接口：收集所有信号
 */
export function collectSignals(klineData) {
  const trendResult = classifyTrend(klineData)
  const signals = collectTrendSignals(trendResult)

  // Death cross detection: MA5 crosses below MA10
  if (klineData && klineData.length >= 12) {
    const ma5Arr = calculateMA(klineData, 5)
    const ma10Arr = calculateMA(klineData, 10)
    const len = klineData.length
    const curMa5 = ma5Arr[len - 1]
    const curMa10 = ma10Arr[len - 1]
    const prevMa5 = ma5Arr[len - 2]
    const prevMa10 = ma10Arr[len - 2]

    if (curMa5 != null && curMa10 != null && prevMa5 != null && prevMa10 != null) {
      if (prevMa5 >= prevMa10 && curMa5 < curMa10) {
        signals.push({
          name: 'DEATH_CROSS_SELL', direction: 'SELL',
          strength: 0.65 + Math.abs(trendResult.trendStrength) * 0.2,
          detail: `均线死叉(MA5=${curMa5.toFixed(2)}下穿MA10=${curMa10.toFixed(2)})`,
        })
      }
    }
  }

  return {
    signals,
    meta: trendResult,
  }
}
