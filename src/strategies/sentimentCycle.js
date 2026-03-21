/**
 * 情绪周期策略 - 量能代理换手率 + 底部/顶部特征
 */

import { calculateMA, calculateMACD } from '@/utils/indicators'
import { parseBar } from '@/utils/parseBar'

/**
 * 情绪周期分析
 * @param {Array} klineData
 * @returns {Object} { phase, signals }
 */
export function analyzeSentimentCycle(klineData) {
  const signals = []
  if (!klineData || klineData.length < 60) {
    return { signals, meta: { phase: 'UNKNOWN' } }
  }

  const len = klineData.length
  const bars = klineData.map(parseBar)
  const lastBar = bars[len - 1]

  // 量能指标
  const vols = bars.map(b => b.vol)
  let avgVol5 = 0, avgVol20 = 0, avgVol60 = 0
  for (let j = len - 5; j < len; j++) avgVol5 += vols[j]
  avgVol5 /= 5
  for (let j = len - 20; j < len; j++) avgVol20 += vols[j]
  avgVol20 /= 20
  for (let j = len - 60; j < len; j++) avgVol60 += vols[j]
  avgVol60 /= 60

  // 20日量能趋势
  let volTrendUp = 0
  for (let j = len - 20; j < len - 1; j++) {
    if (vols[j + 1] > vols[j]) volTrendUp++
  }
  const volTrending = volTrendUp > 10 ? 'RISING' : volTrendUp < 8 ? 'FALLING' : 'FLAT'

  // MA20
  const ma20Arr = calculateMA(klineData, 20)
  const ma20 = ma20Arr[len - 1]

  // MACD
  const macdData = calculateMACD(klineData)
  const macdHist = macdData.macd

  // 年度量能低位（用60日均量近似）
  const volAtYearLow = avgVol20 < avgVol60 * 0.6

  // biasMA5
  const ma5Arr = calculateMA(klineData, 5)
  const ma5 = ma5Arr[len - 1]
  const biasMA5 = ma5 > 0 ? ((lastBar.close - ma5) / ma5) * 100 : 0

  // 底部特征检测 (满足3/5)
  let bottomScore = 0
  if (volAtYearLow) bottomScore++
  if (lastBar.vol < avgVol60 * 0.5) bottomScore++
  if (ma20 && Math.abs(lastBar.close - ma20) / ma20 < 0.02) bottomScore++
  // 无恐慌性下跌：最近5日无单日跌幅>5%
  let noPanic = true
  for (let j = len - 5; j < len; j++) {
    const change = j > 0 ? (bars[j].close - bars[j - 1].close) / bars[j - 1].close : 0
    if (change < -0.05) noPanic = false
  }
  if (noPanic) bottomScore++
  // MACD绿柱缩小
  if (macdHist[len - 1] != null && macdHist[len - 2] != null &&
      macdHist[len - 1] < 0 && macdHist[len - 1] > macdHist[len - 2]) {
    bottomScore++
  }

  // 顶部特征检测 (满足3/5)
  let topScore = 0
  if (avgVol5 > avgVol20 * 2) topScore++
  // 单日量暴增
  if (lastBar.vol > avgVol20 * 3) topScore++
  if (biasMA5 > 8) topScore++
  // MACD顶背驰（简化：红柱缩小）
  if (macdHist[len - 1] != null && macdHist[len - 2] != null &&
      macdHist[len - 1] > 0 && macdHist[len - 1] < macdHist[len - 2]) {
    topScore++
  }
  // 连续放量
  let consecutiveHighVol = 0
  for (let j = len - 3; j < len; j++) {
    if (vols[j] > avgVol20 * 1.5) consecutiveHighVol++
  }
  if (consecutiveHighVol >= 3) topScore++

  let phase = 'NEUTRAL'
  if (bottomScore >= 3) {
    phase = 'BOTTOM'
    signals.push({
      name: 'SENTIMENT_BOTTOM_BUY', direction: 'BUY',
      strength: 0.5 + bottomScore * 0.08,
      detail: `情绪底部(${bottomScore}/5特征,量能${volTrending})`,
    })
  }

  if (topScore >= 3) {
    phase = 'TOP'
    signals.push({
      name: 'SENTIMENT_TOP_SELL', direction: 'SELL',
      strength: 0.5 + topScore * 0.08,
      detail: `情绪顶部(${topScore}/5特征,bias=${biasMA5.toFixed(1)}%)`,
    })
  }

  return {
    signals,
    meta: {
      phase,
      bottomScore,
      topScore,
      volTrending,
      avgVol5,
      avgVol20,
      avgVol60,
    },
  }
}

/**
 * 统一接口
 */
export function collectSignals(klineData) {
  return analyzeSentimentCycle(klineData)
}
