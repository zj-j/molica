/**
 * 量价形态策略 - 缩量回踩 / 放量突破 / 底部放量
 */

import { calculateMA } from '@/utils/indicators'
import { parseBar } from '@/utils/parseBar'

/**
 * 计算近N日均量
 */
function avgVolume(klineData, endIndex, n) {
  let sum = 0
  let count = 0
  for (let i = Math.max(0, endIndex - n); i < endIndex; i++) {
    sum += parseFloat(klineData[i][5])
    count++
  }
  return count > 0 ? sum / count : 0
}

/**
 * 缩量回踩检测
 * 前提：趋势 BULL 或 STRONG_BULL
 * 当日量 < 5日均量 × 0.7，价格在 MA5 ±1% 或 MA10 ±2%，biasMA5 < 2%
 */
export function detectShrinkPullback(klineData, trendResult) {
  const signals = []
  if (!klineData || klineData.length < 20) return signals

  const { trendStatus, biasMA5, ma5, ma10 } = trendResult
  if (trendStatus !== 'BULL' && trendStatus !== 'STRONG_BULL') return signals

  const i = klineData.length - 1
  const bar = parseBar(klineData[i])
  const avgVol5 = avgVolume(klineData, i, 5)

  const isShrink = bar.vol < avgVol5 * 0.7
  const nearMA5 = ma5 != null && Math.abs(bar.close - ma5) / ma5 < 0.01
  const nearMA10 = ma10 != null && Math.abs(bar.close - ma10) / ma10 < 0.02
  const biasOk = Math.abs(biasMA5) < 2

  if (isShrink && (nearMA5 || nearMA10) && biasOk) {
    signals.push({
      name: 'SHRINK_PULLBACK_BUY', direction: 'BUY',
      strength: 0.65,
      detail: `缩量回踩(vol比=${(bar.vol / avgVol5).toFixed(2)},bias=${biasMA5.toFixed(1)}%)`,
    })
  }

  return signals
}

/**
 * 放量突破检测
 * 价格突破20日最高价，量 > 5日均量 × 2，收盘在日内振幅上方30%
 */
export function detectVolumeBreakout(klineData) {
  const signals = []
  if (!klineData || klineData.length < 25) return signals

  const i = klineData.length - 1
  const bar = parseBar(klineData[i])
  const avgVol5 = avgVolume(klineData, i, 5)

  // 20日最高价
  let high20 = -Infinity
  for (let j = Math.max(0, i - 20); j < i; j++) {
    const h = parseFloat(klineData[j][3])
    if (h > high20) high20 = h
  }

  const isBreakout = bar.close > high20
  const isVolumeHigh = bar.vol > avgVol5 * 2
  const range = bar.high - bar.low
  const upperClose = range > 0 ? (bar.close - bar.low) / range : 0

  if (isBreakout && isVolumeHigh && upperClose > 0.7) {
    signals.push({
      name: 'VOLUME_BREAKOUT_BUY', direction: 'BUY',
      strength: Math.min(bar.vol / (avgVol5 * 4), 1),
      detail: `放量突破(突破${high20.toFixed(2)},量比=${(bar.vol / avgVol5).toFixed(1)})`,
    })
  }

  return signals
}

/**
 * 底部放量检测
 * 趋势 BEAR 或 STRONG_BEAR，20日高点到近期低点跌幅 > 15%
 * 当日量 > 5日均量 × 3，阳线
 */
export function detectBottomVolumeSurge(klineData, trendResult) {
  const signals = []
  if (!klineData || klineData.length < 25) return signals

  const { trendStatus } = trendResult
  if (trendStatus !== 'BEAR' && trendStatus !== 'STRONG_BEAR') return signals

  const i = klineData.length - 1
  const bar = parseBar(klineData[i])
  const avgVol5 = avgVolume(klineData, i, 5)

  // 20日高点
  let high20 = -Infinity
  let low20 = Infinity
  for (let j = Math.max(0, i - 20); j <= i; j++) {
    const h = parseFloat(klineData[j][3])
    const l = parseFloat(klineData[j][4])
    if (h > high20) high20 = h
    if (l < low20) low20 = l
  }

  const decline = high20 > 0 ? (high20 - low20) / high20 : 0
  const isVolumeSurge = bar.vol > avgVol5 * 3
  const isBullCandle = bar.close > bar.open

  if (decline > 0.15 && isVolumeSurge && isBullCandle) {
    signals.push({
      name: 'BOTTOM_VOLUME_BUY', direction: 'BUY',
      strength: Math.min(decline * 2, 0.8),
      detail: `底部放量(跌幅${(decline * 100).toFixed(1)}%,量比=${(bar.vol / avgVol5).toFixed(1)})`,
    })
  }

  return signals
}

/**
 * 放量跌破检测
 * 价格跌破20日最低价，量 > 5日均量 × 1.5，阴线
 */
export function detectVolumeBreakdown(klineData, trendResult) {
  const signals = []
  if (!klineData || klineData.length < 21) return signals

  const i = klineData.length - 1
  const lastBar = parseBar(klineData[i])
  const avgVol5 = avgVolume(klineData, i, 5)

  // 20日最低收盘价
  let twentyDayLow = Infinity
  for (let j = Math.max(0, i - 20); j < i; j++) {
    const c = parseFloat(klineData[j][2])
    if (c < twentyDayLow) twentyDayLow = c
  }

  const isBelowLow = lastBar.close < twentyDayLow
  const isVolumeHigh = lastBar.vol > avgVol5 * 1.5
  const isBearish = lastBar.close < lastBar.open

  if (isBelowLow && isVolumeHigh && isBearish) {
    const volRatio = lastBar.vol / avgVol5
    signals.push({
      name: 'VOLUME_BREAKDOWN_SELL', direction: 'SELL',
      strength: Math.min(lastBar.vol / (avgVol5 * 3), 1),
      detail: `放量跌破(20日低${twentyDayLow.toFixed(2)},量比=${volRatio.toFixed(1)})`,
    })
  }

  return signals
}

/**
 * 统一接口
 */
export function collectSignals(klineData, context) {
  const trendResult = context?.trendResult || {}
  return {
    signals: [
      ...detectShrinkPullback(klineData, trendResult),
      ...detectVolumeBreakout(klineData),
      ...detectBottomVolumeSurge(klineData, trendResult),
      ...detectVolumeBreakdown(klineData, trendResult),
    ],
  }
}
