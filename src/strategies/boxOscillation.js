/**
 * 箱体震荡策略 - 支撑/阻力识别 + 突破检测
 */

import { parseBar } from '@/utils/parseBar'

/**
 * 聚类价格点，找出多次触及的价格簇
 * @param {Array} prices - 价格数组
 * @param {number} tolerance - 容差百分比 (如 0.015 = 1.5%)
 * @param {number} minTouches - 最少触及次数
 * @returns {Array} [{ price, touches }]
 */
function clusterPrices(prices, tolerance, minTouches) {
  if (!prices.length) return []

  const sorted = [...prices].sort((a, b) => a - b)
  const clusters = []
  let clusterStart = 0

  for (let i = 1; i <= sorted.length; i++) {
    const inRange = i < sorted.length &&
      (sorted[i] - sorted[clusterStart]) / sorted[clusterStart] <= tolerance

    if (!inRange) {
      const slice = sorted.slice(clusterStart, i)
      if (slice.length >= minTouches) {
        const avg = slice.reduce((s, v) => s + v, 0) / slice.length
        clusters.push({ price: avg, touches: slice.length })
      }
      clusterStart = i
    }
  }

  return clusters
}

/**
 * 箱体识别
 * @param {Array} klineData - K线数据
 * @param {number} window - 回看窗口 (默认60)
 * @returns {Object|null} { support, resistance, width, position, signals }
 */
export function detectBoxRange(klineData, window = 60) {
  const signals = []
  if (!klineData || klineData.length < window) {
    return { signals, meta: null }
  }

  const len = klineData.length
  const slice = klineData.slice(len - window)
  const bars = slice.map(parseBar)
  const lastBar = bars[bars.length - 1]

  const highs = bars.map(b => b.high)
  const lows = bars.map(b => b.low)

  // 聚类高点和低点
  const resistanceClusters = clusterPrices(highs, 0.015, 2)
  const supportClusters = clusterPrices(lows, 0.015, 2)

  if (!resistanceClusters.length || !supportClusters.length) {
    return { signals, meta: null }
  }

  // 取最强的阻力和支撑
  resistanceClusters.sort((a, b) => b.touches - a.touches)
  supportClusters.sort((a, b) => b.touches - a.touches)

  const resistance = resistanceClusters[0].price
  const support = supportClusters[0].price

  if (resistance <= support) {
    return { signals, meta: null }
  }

  const width = ((resistance - support) / support) * 100
  if (width < 5) {
    return { signals, meta: null } // 箱体太窄
  }

  // 当前价格在箱体中的位置 (0=底部, 1=顶部)
  const position = (lastBar.close - support) / (resistance - support)

  // 5日均量
  let avgVol5 = 0
  for (let j = Math.max(0, bars.length - 6); j < bars.length - 1; j++) {
    avgVol5 += bars[j].vol
  }
  avgVol5 /= Math.min(5, bars.length - 1)

  const meta = {
    support: +support.toFixed(2),
    resistance: +resistance.toFixed(2),
    width: +width.toFixed(1),
    position: +position.toFixed(2),
  }

  // 底部5% = 买入区
  if (position <= 0.05) {
    signals.push({
      name: 'BOX_SUPPORT_BUY', direction: 'BUY',
      strength: 0.6,
      stopPrice: meta.support * 0.99,
      detail: `箱体支撑(${support.toFixed(2)},宽${width.toFixed(1)}%)`,
    })
  }

  // 顶部5% = 卖出区
  if (position >= 0.95) {
    signals.push({
      name: 'BOX_RESISTANCE_SELL', direction: 'SELL',
      strength: 0.6,
      detail: `箱体阻力(${resistance.toFixed(2)},宽${width.toFixed(1)}%)`,
    })
  }

  // 向上突破：收盘 > 阻力 + 量 > 2倍均量
  if (lastBar.close > resistance && lastBar.vol > avgVol5 * 2) {
    signals.push({
      name: 'BOX_BREAKOUT_BUY', direction: 'BUY',
      strength: Math.min(lastBar.vol / (avgVol5 * 4), 1),
      stopPrice: meta.resistance * 0.995,
      detail: `箱体向上突破(阻力${resistance.toFixed(2)},量比=${(lastBar.vol / avgVol5).toFixed(1)})`,
    })
  }

  // 向下突破：收盘 < 支撑 + 放量
  if (lastBar.close < support && lastBar.vol > avgVol5 * 1.5) {
    signals.push({
      name: 'BOX_BREAKDOWN_SELL', direction: 'SELL',
      strength: Math.min(lastBar.vol / (avgVol5 * 3), 1),
      detail: `箱体向下突破(支撑${support.toFixed(2)})`,
    })
  }

  return { signals, meta }
}

/**
 * 统一接口
 */
export function collectSignals(klineData) {
  const result = detectBoxRange(klineData)
  return {
    signals: result.signals,
    meta: result.meta,
  }
}
