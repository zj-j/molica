/**
 * K线形态策略 - 一阳夹三阴
 */

import { parseBar } from '@/utils/parseBar'

/**
 * 一阳夹三阴形态检测
 * 5日形态：
 *   Day1: 大阳线，实体 > 价格2%
 *   Day2-4: 三根小阴/小阳，低点不破Day1开盘价，量逐步缩小(<0.8倍)
 *   Day5: 阳线收盘突破Day1收盘价
 */
export function detectOneYangThreeYin(klineData) {
  const signals = []
  if (!klineData || klineData.length < 6) return signals

  const len = klineData.length
  const d1 = parseBar(klineData[len - 5])
  const d2 = parseBar(klineData[len - 4])
  const d3 = parseBar(klineData[len - 3])
  const d4 = parseBar(klineData[len - 2])
  const d5 = parseBar(klineData[len - 1])

  // Day1: 大阳线
  const d1Body = d1.close - d1.open
  const d1BodyRate = d1.open > 0 ? d1Body / d1.open : 0
  if (d1BodyRate < 0.02) return signals // 实体不够大

  // Day2-4: 小阴/小阳，低点不破Day1开盘价
  const midBars = [d2, d3, d4]
  for (const bar of midBars) {
    if (bar.low < d1.open) return signals // 低点破了Day1开盘价
  }

  // 量逐步缩小
  const volShrink = d3.vol < d2.vol * 0.8 || d4.vol < d3.vol * 0.8
  if (!volShrink && d4.vol >= d2.vol) return signals // 量没有缩

  // Day5: 阳线收盘突破Day1收盘价
  if (d5.close <= d5.open) return signals // 不是阳线
  if (d5.close <= d1.close) return signals // 没突破Day1收盘

  signals.push({
    name: 'ONE_YANG_THREE_YIN', direction: 'BUY',
    strength: 0.65,
    detail: `一阳夹三阴(D1体=${(d1BodyRate * 100).toFixed(1)}%,D5突破${d1.close.toFixed(2)})`,
  })

  return signals
}

/**
 * 锤子线形态检测（底部反转买入信号）
 * 条件：下影线 >= 2x实体，上影线 <= 实体*0.3，实体在K线上30%，前3日下跌趋势
 */
export function detectHammer(klineData) {
  const signals = []
  if (!klineData || klineData.length < 4) return signals

  const len = klineData.length
  const b = parseBar(klineData[len - 1])
  const body = Math.abs(b.close - b.open)
  const range = b.high - b.low
  if (range === 0) return signals

  const upperShadow = b.high - Math.max(b.close, b.open)
  const lowerShadow = Math.min(b.close, b.open) - b.low
  const bodyTop = Math.max(b.close, b.open)

  if (lowerShadow < body * 2) return signals
  if (upperShadow > body * 0.3) return signals
  if ((b.high - bodyTop) / range > 0.3) return signals // 实体须在上30%

  // 前3日收盘依次走低（下跌趋势）
  const prev = [klineData[len - 4], klineData[len - 3], klineData[len - 2]].map(parseBar)
  if (prev[0].close <= prev[1].close || prev[1].close <= prev[2].close) return signals

  signals.push({
    name: 'HAMMER_BUY', direction: 'BUY',
    strength: 0.60,
    detail: `锤子线(下影=${lowerShadow.toFixed(2)},体=${body.toFixed(2)})`,
  })
  return signals
}

/**
 * 看跌吞没形态检测（顶部反转卖出信号）
 * 条件：前阳后阴，后阴完全吞没前阳，前3棒阳线确认上涨趋势
 */
export function detectBearishEngulfing(klineData) {
  const signals = []
  if (!klineData || klineData.length < 3) return signals

  const len = klineData.length
  const prev = parseBar(klineData[len - 2])
  const curr = parseBar(klineData[len - 1])
  const ctx  = parseBar(klineData[len - 3])

  if (prev.close <= prev.open) return signals // 前棒须阳
  if (curr.close >= curr.open) return signals // 当棒须阴
  if (curr.open < prev.close)  return signals // 开盘须>=前收
  if (curr.close > prev.open)  return signals // 收盘须<=前开
  if (ctx.close <= ctx.open)   return signals // 上涨趋势确认

  signals.push({
    name: 'BEARISH_ENGULFING_SELL', direction: 'SELL',
    strength: 0.62,
    detail: `看跌吞没(前阳体=${((prev.close - prev.open) / prev.open * 100).toFixed(1)}%)`,
  })
  return signals
}

/**
 * 早晨之星形态检测（底部反转买入信号）
 * 条件：大阴线 -> 小实体星 -> 大阳线收于大阴线中点以上
 */
export function detectMorningStar(klineData) {
  const signals = []
  if (!klineData || klineData.length < 4) return signals

  const len = klineData.length
  const b3 = parseBar(klineData[len - 3]) // 大阴线
  const b2 = parseBar(klineData[len - 2]) // 小星
  const b1 = parseBar(klineData[len - 1]) // 大阳线

  const b3Body = b3.open - b3.close
  if (b3Body / b3.open < 0.015) return signals         // b3须大阴
  if (b3.close >= b3.open) return signals

  const b2Body = Math.abs(b2.close - b2.open)
  if (b2Body / b2.open >= 0.005) return signals        // b2须小体

  const b1Body = b1.close - b1.open
  if (b1Body / b1.open < 0.015) return signals         // b1须大阳
  if (b1.close <= b3.open - b3Body / 2) return signals // b1须收于b3中点以上

  signals.push({
    name: 'MORNING_STAR_BUY', direction: 'BUY',
    strength: 0.65,
    detail: `早晨之星(阴体=${(b3Body / b3.open * 100).toFixed(1)}%,阳体=${(b1Body / b1.open * 100).toFixed(1)}%)`,
  })
  return signals
}

/**
 * 黄昏之星形态检测（顶部反转卖出信号）
 * 条件：大阳线 -> 小实体星 -> 大阴线收于大阳线中点以下
 */
export function detectEveningStar(klineData) {
  const signals = []
  if (!klineData || klineData.length < 4) return signals

  const len = klineData.length
  const b3 = parseBar(klineData[len - 3]) // 大阳线
  const b2 = parseBar(klineData[len - 2]) // 小星
  const b1 = parseBar(klineData[len - 1]) // 大阴线

  const b3Body = b3.close - b3.open
  if (b3Body / b3.open < 0.015) return signals         // b3须大阳
  if (b3.close <= b3.open) return signals

  const b2Body = Math.abs(b2.close - b2.open)
  if (b2Body / b2.open >= 0.005) return signals        // b2须小体

  const b1Body = b1.open - b1.close
  if (b1Body / b1.open < 0.015) return signals         // b1须大阴
  if (b1.close >= b3.open + b3Body / 2) return signals // b1须收于b3中点以下

  signals.push({
    name: 'EVENING_STAR_SELL', direction: 'SELL',
    strength: 0.65,
    detail: `黄昏之星(阳体=${(b3Body / b3.open * 100).toFixed(1)}%,阴体=${(b1Body / b1.open * 100).toFixed(1)}%)`,
  })
  return signals
}

/**
 * 统一接口
 */
export function collectSignals(klineData, context) {
  return {
    signals: [
      ...detectOneYangThreeYin(klineData),
      ...detectHammer(klineData),
      ...detectBearishEngulfing(klineData),
      ...detectMorningStar(klineData),
      ...detectEveningStar(klineData),
    ],
  }
}
